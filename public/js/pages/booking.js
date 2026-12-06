import { api } from '../api.js';
import { initLayout, getCurrentUser, openAuthModal, showToast, escapeHtml, getInitials, formatDT } from '../ui.js';

initLayout('search');

const qs = new URLSearchParams(window.location.search);
let tutorId = qs.get('tutor') || 'tut-yasmine';
let preSubject = qs.get('subject');
let preMode = qs.get('mode') || 'online';
const prePack = qs.get('pack') === '1';

let tutorData = null;
let appliedReferral = '';

const subjectSelect = document.getElementById('book-subject');
const modeSelect = document.getElementById('book-mode');
const placeGroup = document.getElementById('place-group');
const placeInput = document.getElementById('book-place');
const startsAtInput = document.getElementById('book-starts-at');
const referralInput = document.getElementById('book-referral');
const packCheckbox = document.getElementById('book-pack');
const creditWrap = document.getElementById('use-credit-wrap');
const creditCheckbox = document.getElementById('book-use-credit');
const creditLabel = document.getElementById('use-credit-label');
const breakdownEl = document.getElementById('price-breakdown');
const onlineFeeNote = document.getElementById('online-fee-note');
const errorEl = document.getElementById('booking-error');
const payBtn = document.getElementById('pay-btn');

function getDuration() {
  return Number(document.querySelector('input[name="duration_min"]:checked')?.value || 60);
}

function updateSummary() {
  if (!tutorData) return;
  const dur = getDuration();
  const basePrice = Math.round(((tutorData.hourly_rate * dur) / 60) * 100) / 100;
  let total = basePrice;
  let discountLabel = '';

  if (creditCheckbox.checked) {
    total = 0;
    discountLabel = 'Crédit Pack 5+1 utilisé (-100 %)';
  } else if (appliedReferral) {
    total = 0;
    discountLabel = `Parrainage ${appliedReferral} (-100 %)`;
  } else if (packCheckbox.checked) {
    total = Math.round(basePrice * 5 * 100) / 100;
    discountLabel = 'Pack 5+1 (5 payées + 1 offerte)';
  }

  const commission = Math.round(total * 0.2 * 100) / 100;
  const tutorShare = Math.round((total - commission) * 100) / 100;
  const onlineFee = Math.round(total * 0.03 * 100) / 100;

  breakdownEl.innerHTML = `
    <div class="flex justify-between">
      <span class="text-muted">Tarif tuteur (${formatDT(tutorData.hourly_rate)}/h × ${dur} min)</span>
      <span class="tabular-nums" style="font-weight:600">${formatDT(basePrice)}</span>
    </div>
    ${discountLabel ? `<div class="flex justify-between" style="color:var(--color-success)"><span>${escapeHtml(discountLabel)}</span><span class="tabular-nums" style="font-weight:600">${formatDT(total)}</span></div>` : ''}
    <div class="flex justify-between" style="padding-top:8px;border-top:1px solid var(--color-border);">
      <span>Part tuteur (80 %)</span>
      <span class="tabular-nums" style="font-weight:600">${formatDT(tutorShare)}</span>
    </div>
    <div class="flex justify-between">
      <span>Commission StudyMate (20 %)</span>
      <span class="tabular-nums" style="font-weight:600">${formatDT(commission)}</span>
    </div>
    <div class="flex justify-between" style="padding-top:10px;border-top:1px solid var(--color-border);font-size:18px;font-weight:700;">
      <span>Total à payer</span>
      <span class="tabular-nums" style="color:var(--color-primary-hover)">${formatDT(total)}</span>
    </div>
  `;

  onlineFeeNote.textContent =
    total > 0 ? ` Frais de paiement en ligne estimés à titre indicatif : ~${formatDT(onlineFee)} (~3 %).` : '';
}

async function init() {
  // Définir date par défaut = maintenant
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  startsAtInput.value = now.toISOString().slice(0, 16);

  if (prePack) packCheckbox.checked = true;
  if (preMode === 'in_person' || preMode === 'online') {
    modeSelect.value = preMode;
    placeGroup.style.display = preMode === 'in_person' ? 'flex' : 'none';
  }

  try {
    tutorData = await api.getTutor(tutorId);
    const headerEl = document.getElementById('booking-tutor-header');
    headerEl.innerHTML = `
      <span class="avatar avatar-md" style="background-color:${escapeHtml(tutorData.avatar_color)}">${escapeHtml(getInitials(tutorData.name))}</span>
      <div>
        <div style="font-weight:700">${escapeHtml(tutorData.name)}</div>
        <div class="text-xs text-muted">${escapeHtml(tutorData.studies_level)} · ${formatDT(tutorData.hourly_rate)}/h</div>
      </div>
    `;

    const subjects = tutorData.ratings?.by_subject || [];
    subjectSelect.innerHTML = subjects
      .map((s) => `<option value="${s.subject_id}">${escapeHtml(s.subject_name)}</option>`)
      .join('');
    if (preSubject && subjects.some((s) => String(s.subject_id) === String(preSubject))) {
      subjectSelect.value = String(preSubject);
    }

    // Crédits pack de l'étudiant connecté
    const current = getCurrentUser();
    if (current.role === 'student') {
      const { students } = await api.getUsers();
      const me = students.find((s) => s.id === current.id);
      if (me && me.pack_credits > 0) {
        creditWrap.style.display = 'flex';
        creditLabel.textContent = `Utiliser 1 crédit de mon pack (${me.pack_credits} restant${me.pack_credits > 1 ? 's' : ''})`;
      }
    }

    updateSummary();
  } catch (err) {
    errorEl.textContent = err.message;
  }

  // Gestion interactive durée
  document.querySelectorAll('input[name="duration_min"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document.querySelectorAll('input[name="duration_min"]').forEach((r) => {
        r.closest('label').classList.toggle('selected', r.checked);
      });
      updateSummary();
    });
  });

  modeSelect.addEventListener('change', () => {
    placeGroup.style.display = modeSelect.value === 'in_person' ? 'flex' : 'none';
  });

  packCheckbox.addEventListener('change', () => {
    if (packCheckbox.checked) creditCheckbox.checked = false;
    updateSummary();
  });
  creditCheckbox.addEventListener('change', () => {
    if (creditCheckbox.checked) packCheckbox.checked = false;
    updateSummary();
  });

  document.getElementById('apply-referral-btn').addEventListener('click', () => {
    const code = referralInput.value.trim().toUpperCase();
    if (!code) {
      appliedReferral = '';
      updateSummary();
      return;
    }
    appliedReferral = code;
    packCheckbox.checked = false;
    creditCheckbox.checked = false;
    showToast(`Code « ${code} » appliqué pour vérification`, 'success');
    updateSummary();
  });

  payBtn.addEventListener('click', handlePayment);
}

async function handlePayment() {
  errorEl.textContent = '';
  const user = getCurrentUser();
  if (user.role !== 'student') {
    showToast('Bascule sur un profil étudiant pour réserver une séance.', 'warning');
    openAuthModal('student');
    return;
  }

  payBtn.disabled = true;
  payBtn.textContent = 'Paiement sécurisé en cours...';

  try {
    // Simulation courte d'animation de paiement (900 ms)
    await new Promise((resolve) => setTimeout(resolve, 900));

    const payload = {
      student_id: user.id,
      tutor_id: tutorId,
      subject_id: Number(subjectSelect.value),
      mode: modeSelect.value,
      duration_min: getDuration(),
      starts_at: startsAtInput.value ? new Date(startsAtInput.value).toISOString() : new Date().toISOString(),
      meeting_place: placeInput.value.trim(),
      referral_code: appliedReferral,
      use_pack_5_plus_1: packCheckbox.checked,
      use_existing_credit: creditCheckbox.checked,
    };

    const res = await api.createSession(payload);
    showToast('Paiement simulé validé ! Séance confirmée.', 'success');

    const confirmBox = document.getElementById('booking-confirmation');
    const summaryEl = document.getElementById('confirm-summary');
    const joinLink = document.getElementById('join-call-link');

    summaryEl.textContent = `Séance de ${res.session.subject_name} avec ${res.session.tutor_name} (${res.session.duration_min} min) confirmée. Salle : ${res.session.room_name}.`;
    joinLink.href = `/call.html?session=${encodeURIComponent(res.session.id)}`;
    confirmBox.style.display = 'block';
    payBtn.textContent = 'Payé ✓';
  } catch (err) {
    errorEl.textContent = err.message;
    payBtn.disabled = false;
    payBtn.textContent = 'Payer dans l\'application (simulé)';
  }
}

init();
