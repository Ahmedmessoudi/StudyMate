import { api } from '../api.js';
import {
  initLayout,
  getCurrentUser,
  setCurrentUser,
  showToast,
  escapeHtml,
  formatDT,
  formatDateFR,
  statusBadge,
} from '../ui.js';

initLayout('tutor-dashboard');

const switchBanner = document.getElementById('tutor-switch-banner');
const titleEl = document.getElementById('dash-title');
const subtitleEl = document.getElementById('dash-subtitle');
const availableToggle = document.getElementById('toggle-available-now');
const kpiGrid = document.getElementById('tutor-kpi-grid');
const sessionsList = document.getElementById('tutor-sessions-list');
const tipsList = document.getElementById('tutor-tips-list');
const availGrid = document.getElementById('availability-grid');
const subjectRatingsEl = document.getElementById('tutor-subject-ratings');
const recentReviewsEl = document.getElementById('tutor-recent-reviews');

const DAYS = [
  { wd: 1, label: 'Lundi' },
  { wd: 2, label: 'Mardi' },
  { wd: 3, label: 'Mercredi' },
  { wd: 4, label: 'Jeudi' },
  { wd: 5, label: 'Vendredi' },
  { wd: 6, label: 'Samedi' },
];
const SLOTS = [
  { start: '10:00', end: '13:00', label: '10h–13h' },
  { start: '14:00', end: '18:00', label: '14h–18h' },
  { start: '18:00', end: '21:00', label: '18h–21h' },
];

let activeTutorId = null;

async function ensureTutorContext() {
  const user = getCurrentUser();
  if (user.role === 'tutor') {
    switchBanner.style.display = 'none';
    return user.id;
  }

  // Si l'utilisateur est en rôle étudiant, afficher un sélecteur rapide de tuteur démo
  const { tutors } = await api.getUsers();
  switchBanner.style.display = 'flex';
  switchBanner.style.alignItems = 'center';
  switchBanner.style.justifyContent = 'space-between';
  switchBanner.style.flexWrap = 'wrap';
  switchBanner.style.gap = '12px';
  switchBanner.innerHTML = `
    <div>
      <strong>Aperçu espace tuteur (profil actif : ${escapeHtml(user.name)})</strong>
      <p class="text-sm text-muted">Bascule sur un compte tuteur pour gérer ses séances et voir ses conseils.</p>
    </div>
    <div class="flex gap-2 flex-wrap">
      <button type="button" class="btn btn-primary btn-sm" data-quick-tutor="tut-yasmine">Yasmine Ben Salah</button>
      <button type="button" class="btn btn-secondary btn-sm" data-quick-tutor="tut-aziz">Aziz Jaziri (conseil ponctualité)</button>
      <button type="button" class="btn btn-secondary btn-sm" data-quick-tutor="tut-mehdi">Mehdi Trabelsi</button>
    </div>
  `;

  switchBanner.querySelectorAll('[data-quick-tutor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = tutors.find((t) => t.id === btn.dataset.quickTutor);
      if (!picked) return;
      setCurrentUser({
        id: picked.id,
        name: picked.name,
        role: 'tutor',
        level: picked.studies_level,
        avatar_color: picked.avatar_color,
      });
      initLayout('tutor-dashboard');
      loadDashboard(picked.id);
    });
  });

  return 'tut-yasmine';
}

function renderAvailabilityCheckboxes(currentSlots) {
  const activeSet = new Set(currentSlots.map((s) => `${s.weekday}-${s.start_time}`));
  availGrid.innerHTML = DAYS.map(
    (day) => `
    <div class="flex flex-wrap items-center justify-between gap-2" style="padding:8px 12px;border:1px solid var(--color-border);border-radius:8px;">
      <strong class="text-sm" style="min-width:86px;">${day.label}</strong>
      <div class="flex flex-wrap gap-3">
        ${SLOTS.map((slot) => {
          const key = `${day.wd}-${slot.start}`;
          const checked = activeSet.has(key) ? 'checked' : '';
          return `
            <label class="flex items-center gap-1 text-sm" style="cursor:pointer;">
              <input type="checkbox" data-wd="${day.wd}" data-start="${slot.start}" data-end="${slot.end}" ${checked}>
              <span>${slot.label}</span>
            </label>
          `;
        }).join('')}
      </div>
    </div>
  `
  ).join('');
}

async function loadDashboard(tutorId) {
  activeTutorId = tutorId;
  try {
    const [tutor, { sessions }, tipsData] = await Promise.all([
      api.getTutor(tutorId),
      api.getSessions({ tutor_id: tutorId }),
      api.getTutorRecommendations(tutorId),
    ]);

    titleEl.textContent = `Espace de ${tutor.name}`;
    subtitleEl.textContent = `${tutor.studies_level} · Tarif ${formatDT(tutor.hourly_rate)}/h · Répétition ${tutor.repeat_rate} %`;
    availableToggle.checked = Boolean(tutor.available_now);

    // Revenus du mois (80 % après commission)
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 3600 * 1000;
    const validSessions = sessions.filter((s) => ['confirmed', 'in_progress', 'completed'].includes(s.status));
    const monthlyNet = validSessions
      .filter((s) => now - new Date(s.starts_at).getTime() <= thirtyDaysMs)
      .reduce((acc, s) => acc + Number(s.tutor_amount ?? s.price * 0.8), 0);

    const upcomingCount = sessions.filter((s) => ['pending', 'confirmed', 'in_progress'].includes(s.status)).length;
    const completedCount = sessions.filter((s) => s.status === 'completed').length;
    const avgOverall = tutor.ratings?.overall?.raw_avg || 0;

    kpiGrid.innerHTML = `
      <div class="card">
        <div class="text-xs text-muted">Revenus 30j (80 % net)</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;color:var(--color-primary-hover);">${formatDT(monthlyNet)}</div>
      </div>
      <div class="card">
        <div class="text-xs text-muted">Séances à venir / en cours</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;">${upcomingCount}</div>
      </div>
      <div class="card">
        <div class="text-xs text-muted">Séances terminées</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;">${completedCount}</div>
      </div>
      <div class="card">
        <div class="text-xs text-muted">Note moyenne globale</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;color:#D97706;">${avgOverall > 0 ? `${avgOverall}/5` : '—'}</div>
      </div>
    `;

    // Séances (demandes en attente en haut, puis confirmées/en cours, puis récentes terminées)
    const orderedSessions = [
      ...sessions.filter((s) => s.status === 'pending'),
      ...sessions.filter((s) => s.status === 'in_progress' || s.status === 'confirmed'),
      ...sessions.filter((s) => s.status === 'completed').slice(0, 4),
    ];

    sessionsList.innerHTML = orderedSessions.length
      ? orderedSessions
          .map(
            (s) => `
        <div style="padding:12px;border:1px solid var(--color-border);border-radius:10px;">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <strong>${escapeHtml(s.subject_name)}</strong> · ${escapeHtml(s.student_name)} (${escapeHtml(s.student_level)})
              <div class="text-xs text-muted">${formatDateFR(s.starts_at)} · ${s.duration_min} min · ${s.mode === 'online' ? 'En ligne' : 'Présentiel'}</div>
            </div>
            ${statusBadge(s.status)}
          </div>
          <div class="flex flex-wrap gap-2 mt-3">
            ${s.status === 'pending' ? `
              <button type="button" class="btn btn-primary btn-sm" data-accept-session="${escapeHtml(s.id)}">Accepter</button>
              <button type="button" class="btn btn-ghost btn-sm" data-refuse-session="${escapeHtml(s.id)}">Refuser</button>
            ` : ''}
            ${s.status === 'confirmed' || s.status === 'in_progress' ? `
              <a href="/call.html?session=${encodeURIComponent(s.id)}" class="btn btn-accent btn-sm">Rejoindre l'appel</a>
            ` : ''}
            ${s.status === 'completed' && !s.tutor_reviewed ? `
              <a href="/rating.html?session=${encodeURIComponent(s.id)}" class="btn btn-secondary btn-sm">Noter l'étudiant</a>
            ` : ''}
          </div>
        </div>
      `
          )
          .join('')
      : '<div class="empty-state">Aucune séance enregistrée pour le moment.</div>';

    // Actions Accepter / Refuser
    sessionsList.querySelectorAll('[data-accept-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.updateSession(btn.dataset.acceptSession, { status: 'confirmed' });
        showToast('Demande acceptée !', 'success');
        loadDashboard(activeTutorId);
      });
    });
    sessionsList.querySelectorAll('[data-refuse-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.updateSession(btn.dataset.refuseSession, { status: 'refused' });
        showToast('Demande refusée.', 'warning');
        loadDashboard(activeTutorId);
      });
    });

    // Conseils pour le tuteur (Bloc 4)
    const tips = tipsData.tips || [];
    tipsList.innerHTML = tips
      .map((tip) => {
        const badgeCls =
          tip.severity === 'warning' ? 'badge-warning' : tip.severity === 'success' ? 'badge-success' : 'badge-primary';
        return `
          <div style="padding:12px 14px;border-radius:10px;background:var(--color-bg);border:1px solid var(--color-border);">
            <span class="badge ${badgeCls} mb-2">${escapeHtml(tip.title)}</span>
            <p class="text-sm text-muted">${escapeHtml(tip.reason)}</p>
          </div>
        `;
      })
      .join('');

    // Disponibilités
    renderAvailabilityCheckboxes(tutor.availabilities || []);

    // Notes par matière & derniers avis
    subjectRatingsEl.innerHTML = (tutor.ratings?.by_subject || [])
      .map(
        (s) => `
      <div class="flex items-center justify-between text-sm" style="padding:8px 12px;background:var(--color-bg);border-radius:8px;">
        <strong>${escapeHtml(s.subject_name)}</strong>
        <span class="tabular-nums">${s.raw_avg > 0 ? `${s.raw_avg}/5` : '—'} (${s.review_count} avis)</span>
      </div>
    `
      )
      .join('');

    recentReviewsEl.innerHTML = (tutor.ratings?.recent_reviews || [])
      .slice(0, 3)
      .map(
        (r) => `
      <div style="padding:10px 12px;border:1px solid var(--color-border);border-radius:8px;">
        <div class="flex justify-between text-xs text-muted">
          <span>${escapeHtml(r.student_name)} · ${escapeHtml(r.subject_name)}</span>
          <strong class="tabular-nums">${r.overall}/5</strong>
        </div>
        ${r.comment ? `<p class="text-sm mt-1">${escapeHtml(r.comment)}</p>` : ''}
      </div>
    `
      )
      .join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

availableToggle.addEventListener('change', async () => {
  if (!activeTutorId) return;
  try {
    await api.updateTutorAvailability(activeTutorId, { available_now: availableToggle.checked });
    showToast(
      availableToggle.checked ? 'Tu es maintenant visible comme Disponible maintenant !' : 'Statut immédiat désactivé.',
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('save-availability-btn').addEventListener('click', async () => {
  if (!activeTutorId) return;
  const checked = Array.from(availGrid.querySelectorAll('input[type="checkbox"]:checked')).map((cb) => ({
    weekday: Number(cb.dataset.wd),
    start_time: cb.dataset.start,
    end_time: cb.dataset.end,
  }));
  try {
    await api.updateTutorAvailability(activeTutorId, { availabilities: checked });
    showToast('Créneaux enregistrés !', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function init() {
  const tutorId = await ensureTutorContext();
  await loadDashboard(tutorId);
}

window.addEventListener('studymate:user-changed', async () => {
  const tutorId = await ensureTutorContext();
  await loadDashboard(tutorId);
});

init();
