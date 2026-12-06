import { api } from '../api.js';
import { initLayout, getCurrentUser, setCurrentUser, showToast, escapeHtml, formatDateFR } from '../ui.js';

initLayout('call');

const qs = new URLSearchParams(window.location.search);
let sessionId = qs.get('session');

let sessionData = null;
let jitsiApi = null;
let pollTimer = null;
let countdownTimer = null;
let remainingSeconds = 0;
let lastTypedAt = 0;
let notesDebounce = null;
let fiveMinAlerted = false;

const stateBadge = document.getElementById('call-state-badge');
const callTitle = document.getElementById('call-title');
const timerBadge = document.getElementById('session-timer');
const timerDisplay = document.getElementById('timer-display');
const timerAlert = document.getElementById('timer-alert');
const endBtn = document.getElementById('end-session-btn');
const accessGate = document.getElementById('call-access-gate');
const workspace = document.getElementById('call-workspace');
const onlineStage = document.getElementById('online-stage');
const inpersonStage = document.getElementById('inperson-stage');
const prejoinPanel = document.getElementById('prejoin-panel');
const jitsiContainer = document.getElementById('jitsi-container');
const jitsiFallback = document.getElementById('jitsi-fallback');
const joinBtn = document.getElementById('join-call-btn');
const placeInput = document.getElementById('meeting-place-input');
const notesTextarea = document.getElementById('shared-notes');
const notesStatus = document.getElementById('notes-sync-status');

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function updateStateUI(ses) {
  if (ses.status === 'completed') {
    stateBadge.className = 'badge badge-neutral';
    stateBadge.textContent = 'Terminée';
  } else if (ses.status === 'in_progress' && ses.student_joined && ses.tutor_joined) {
    stateBadge.className = 'badge badge-success';
    stateBadge.textContent = 'En cours (2/2 présents)';
  } else if (ses.student_joined || ses.tutor_joined) {
    stateBadge.className = 'badge badge-warning';
    stateBadge.textContent = 'En attente de l’autre participant';
  } else {
    stateBadge.className = 'badge badge-primary';
    stateBadge.textContent = 'Confirmée · Prête à démarrer';
  }
}

function startCountdown(durationMin) {
  if (countdownTimer) return;
  remainingSeconds = durationMin * 60;
  timerDisplay.textContent = formatMMSS(remainingSeconds);

  countdownTimer = setInterval(() => {
    if (remainingSeconds > 0) remainingSeconds -= 1;
    timerDisplay.textContent = formatMMSS(remainingSeconds);

    if (remainingSeconds <= 300 && remainingSeconds > 0) {
      timerBadge.classList.add('warning');
      timerAlert.style.display = 'block';
      if (!fiveMinAlerted) {
        fiveMinAlerted = true;
        showToast('Il reste 5 minutes sur ta séance.', 'warning');
      }
    }
  }, 1000);
}

function launchJitsi(ses, currentUser) {
  prejoinPanel.style.display = 'none';

  if (typeof window.JitsiMeetExternalAPI !== 'function') {
    jitsiFallback.style.display = 'block';
    jitsiFallback.innerHTML = `
      <h3>Appel Jitsi Meet (${escapeHtml(ses.room_name)})</h3>
      <p class="text-sm mt-2">Le script externe Jitsi Meet n'a pas pu être chargé dans ce navigateur (mode hors-ligne ou bloqueur).</p>
      <a href="https://meet.jit.si/${encodeURIComponent(ses.room_name)}" target="_blank" rel="noopener" class="btn btn-accent mt-4">
        Ouvrir la salle dans un nouvel onglet
      </a>
    `;
    return;
  }

  jitsiContainer.style.display = 'block';
  try {
    jitsiApi = new window.JitsiMeetExternalAPI('meet.jit.si', {
      roomName: ses.room_name,
      parentNode: jitsiContainer,
      width: '100%',
      height: 520,
      userInfo: {
        displayName: currentUser.name,
      },
      configOverwrite: {
        prejoinPageEnabled: false,
        startWithAudioMuted: false,
        disableDeepLinking: true,
      },
      interfaceConfigOverwrite: {
        SHOW_JITSI_WATERMARK: false,
        SHOW_WATERMARK_FOR_GUESTS: false,
        SHOW_BRAND_WATERMARK: false,
      },
    });
  } catch (err) {
    jitsiContainer.style.display = 'none';
    jitsiFallback.style.display = 'block';
    jitsiFallback.innerHTML = `<p class="text-sm">Erreur d'initialisation Jitsi : ${escapeHtml(err.message)}</p>`;
  }
}

async function resolveSessionId() {
  if (sessionId) return sessionId;
  const user = getCurrentUser();
  const params = user.role === 'tutor' ? { tutor_id: user.id } : { student_id: user.id };
  const { sessions } = await api.getSessions(params);
  const candidate = sessions.find((s) => s.status === 'in_progress' || s.status === 'confirmed') || sessions[0];
  if (candidate) return candidate.id;
  // Fallback sur la séance démo
  return 'ses-live-demo';
}

async function pollSession() {
  if (!sessionId) return;
  try {
    const { session } = await api.getSession(sessionId);
    sessionData = session;
    updateStateUI(session);

    // Synchroniser les notes seulement si l'utilisateur n'est pas en train de taper
    if (Date.now() - lastTypedAt > 2500 && notesTextarea.value !== session.notes) {
      notesTextarea.value = session.notes || '';
    }
    if (session.mode === 'in_person' && document.activeElement !== placeInput) {
      placeInput.value = session.meeting_place || '';
    }

    if (session.status === 'completed') {
      clearInterval(pollTimer);
      clearInterval(countdownTimer);
    }
  } catch {
    // ignore transient poll error
  }
}

async function init() {
  try {
    sessionId = await resolveSessionId();
    const { session } = await api.getSession(sessionId);
    sessionData = session;
  } catch (err) {
    accessGate.style.display = 'block';
    accessGate.innerHTML = `<h3>Séance introuvable</h3><p class="text-sm text-muted mt-2">${escapeHtml(err.message)}</p><a href="/search.html" class="btn btn-primary mt-4">Trouver un tuteur</a>`;
    return;
  }

  const currentUser = getCurrentUser();
  const isStudentParticipant = currentUser.id === sessionData.student_id;
  const isTutorParticipant = currentUser.id === sessionData.tutor_id;
  const isParticipant = isStudentParticipant || isTutorParticipant;

  callTitle.textContent = `${sessionData.subject_name} · ${sessionData.duration_min} min`;
  updateStateUI(sessionData);

  // Vérification stricte de participation (§6.2 : seuls les deux participants accèdent à Rejoindre)
  if (!isParticipant) {
    accessGate.style.display = 'block';
    accessGate.innerHTML = `
      <h3>Accès réservé aux participants de cette séance</h3>
      <p class="text-sm text-muted mt-2">
        Tu es actuellement connecté en tant que <strong>${escapeHtml(currentUser.name)}</strong>.
        Seuls <strong>${escapeHtml(sessionData.student_name)}</strong> (étudiant) et <strong>${escapeHtml(sessionData.tutor_name)}</strong> (tuteur) peuvent rejoindre cette salle.
      </p>
      <div class="flex flex-wrap gap-2 mt-4">
        <button type="button" id="switch-to-student" class="btn btn-primary btn-sm">Basculer sur ${escapeHtml(sessionData.student_name)}</button>
        <button type="button" id="switch-to-tutor" class="btn btn-accent btn-sm">Basculer sur ${escapeHtml(sessionData.tutor_name)}</button>
      </div>
    `;
    document.getElementById('switch-to-student').addEventListener('click', () => {
      setCurrentUser({
        id: sessionData.student_id,
        name: sessionData.student_name,
        role: 'student',
        level: sessionData.student_level,
        avatar_color: sessionData.student_avatar_color,
      });
      window.location.reload();
    });
    document.getElementById('switch-to-tutor').addEventListener('click', () => {
      setCurrentUser({
        id: sessionData.tutor_id,
        name: sessionData.tutor_name,
        role: 'tutor',
        level: sessionData.tutor_studies_level,
        avatar_color: sessionData.tutor_avatar_color,
      });
      window.location.reload();
    });
    return;
  }

  workspace.style.display = 'grid';
  endBtn.style.display = sessionData.status === 'completed' ? 'none' : 'inline-flex';
  startCountdown(sessionData.duration_min);

  // Infos panneau latéral
  document.getElementById('session-info-box').innerHTML = `
    <div class="flex justify-between"><span class="text-muted">Matière</span><strong>${escapeHtml(sessionData.subject_name)}</strong></div>
    <div class="flex justify-between"><span class="text-muted">Étudiant</span><strong>${escapeHtml(sessionData.student_name)} (${escapeHtml(sessionData.student_level)})</strong></div>
    <div class="flex justify-between"><span class="text-muted">Tuteur</span><strong>${escapeHtml(sessionData.tutor_name)}</strong></div>
    <div class="flex justify-between"><span class="text-muted">Format</span><strong>${sessionData.mode === 'online' ? 'En ligne (Jitsi)' : 'Présentiel'}</strong></div>
    <div class="flex justify-between"><span class="text-muted">Début prévu</span><span>${formatDateFR(sessionData.starts_at)}</span></div>
  `;

  notesTextarea.value = sessionData.notes || '';

  if (sessionData.mode === 'online') {
    onlineStage.style.display = 'flex';
    document.getElementById('room-code-label').textContent = `Salle privée : ${sessionData.room_name}`;

    joinBtn.addEventListener('click', async () => {
      const roleKey = isTutorParticipant ? 'tutor' : 'student';
      try {
        const res = await api.updateSession(sessionData.id, { participant_joined: roleKey });
        sessionData = { ...sessionData, ...res.session };
        updateStateUI(sessionData);
      } catch {
        // continuer l'ouverture
      }
      launchJitsi(sessionData, currentUser);
    });
  } else {
    inpersonStage.style.display = 'block';
    placeInput.value = sessionData.meeting_place || '';
    document.getElementById('save-place-btn').addEventListener('click', async () => {
      try {
        await api.updateSession(sessionData.id, { meeting_place: placeInput.value.trim() });
        showToast('Lieu de rendez-vous enregistré', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // Bloc-notes partagé (sauvegarde debounced + polling 5s)
  notesTextarea.addEventListener('input', () => {
    lastTypedAt = Date.now();
    notesStatus.textContent = 'Enregistrement...';
    clearTimeout(notesDebounce);
    notesDebounce = setTimeout(async () => {
      try {
        await api.updateSession(sessionData.id, { notes: notesTextarea.value });
        notesStatus.textContent = 'Synchronisé ✓';
      } catch {
        notesStatus.textContent = 'Erreur de synchro';
      }
    }, 550);
  });

  // Bouton Terminer la séance
  endBtn.addEventListener('click', async () => {
    endBtn.disabled = true;
    try {
      await api.updateSession(sessionData.id, {
        status: 'completed',
        notes: notesTextarea.value,
      });
      if (jitsiApi && typeof jitsiApi.dispose === 'function') {
        jitsiApi.dispose();
      }
      showToast('Séance terminée ! Place à la notation.', 'success');
      window.location.href = `/rating.html?session=${encodeURIComponent(sessionData.id)}`;
    } catch (err) {
      showToast(err.message, 'error');
      endBtn.disabled = false;
    }
  });

  pollTimer = setInterval(pollSession, 5000);
}

init();
