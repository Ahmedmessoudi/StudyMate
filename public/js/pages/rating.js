import { api } from '../api.js';
import { initLayout, getCurrentUser, renderInteractiveStars, showToast, escapeHtml } from '../ui.js';

initLayout('search');

const qs = new URLSearchParams(window.location.search);
let sessionId = qs.get('session');

const headingEl = document.getElementById('rating-heading');
const subtitleEl = document.getElementById('rating-subtitle');
const criteriaContainer = document.getElementById('criteria-container');
const tagsContainer = document.getElementById('tags-container');
const commentInput = document.getElementById('rating-comment');
const commentCounter = document.getElementById('comment-counter');
const errorEl = document.getElementById('rating-error');
const ratingForm = document.getElementById('rating-form');
const recsSection = document.getElementById('post-rating-recommendations');
const adviceGrid = document.getElementById('next-advice-grid');

const STUDENT_TAGS = ['Très clair', 'Bon avant un examen', "À l'heure", 'Patient', 'Exercices ciblés', 'Méthode efficace'];
const TUTOR_TAGS = ['Ponctuel', 'Bien préparé', 'Motivé', 'Questions précises'];

let sessionData = null;
let authorRole = 'student';
const selectedTags = new Set();

function renderCriteria(role) {
  const criteria =
    role === 'tutor'
      ? [
          { name: 'punctuality', label: 'Ponctualité de l’étudiant' },
          { name: 'pedagogy', label: 'Préparation et implication' },
          { name: 'clarity', label: 'Clarté des questions posées' },
          { name: 'usefulness', label: 'Progression durant la séance' },
        ]
      : [
          { name: 'clarity', label: '1. Clarté des explications' },
          { name: 'pedagogy', label: '2. Pédagogie et patience' },
          { name: 'punctuality', label: '3. Ponctualité' },
          { name: 'usefulness', label: '4. Utilité pour l’examen (efficacité)' },
        ];

  criteriaContainer.innerHTML = criteria
    .map(
      (c) => `
    <div class="flex flex-wrap items-center justify-between gap-3" style="padding:12px 14px;border-radius:10px;border:1px solid var(--color-border);background:var(--color-bg);">
      <span style="font-weight:600">${escapeHtml(c.label)}</span>
      ${renderInteractiveStars(c.name, 5)}
    </div>
  `
    )
    .join('');
}

function renderTags(role) {
  const list = role === 'tutor' ? TUTOR_TAGS : STUDENT_TAGS;
  tagsContainer.innerHTML = list
    .map((tag) => `<button type="button" class="tag-chip" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`)
    .join('');

  tagsContainer.querySelectorAll('.tag-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.tag;
      if (selectedTags.has(val)) {
        selectedTags.delete(val);
        btn.classList.remove('selected');
      } else {
        selectedTags.add(val);
        btn.classList.add('selected');
      }
    });
  });
}

async function loadPostRatingRecommendations() {
  try {
    const data = await api.getStudentRecommendations(sessionData.student_id, {
      subject_id: sessionData.subject_id,
      last_session_id: sessionData.id,
    });

    const advice = data.next_session_advice || [];
    adviceGrid.innerHTML = advice
      .map(
        (item) => `
      <div class="card card-interactive flex flex-col justify-between gap-3" style="display:flex;flex-direction:column;">
        <div>
          <span class="badge ${item.type === 'pack_5_plus_1' ? 'badge-accent' : 'badge-primary'} mb-2">
            ${item.type === 'repeat_tutor' ? 'Objectif 2e séance' : item.type === 'pack_5_plus_1' ? 'Offre Pack 5+1' : 'Matière complémentaire'}
          </span>
          <h3>${escapeHtml(item.title)}</h3>
          <p class="text-sm text-muted mt-2">${escapeHtml(item.reason)}</p>
        </div>
        <div>
          <a href="${escapeHtml(item.action_url)}" class="btn btn-primary btn-sm mt-2">${escapeHtml(item.action_label)} →</a>
        </div>
      </div>
    `
      )
      .join('');

    recsSection.style.display = 'block';
    recsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function init() {
  const currentUser = getCurrentUser();
  if (!sessionId) {
    const params = currentUser.role === 'tutor' ? { tutor_id: currentUser.id } : { student_id: currentUser.id };
    const { sessions } = await api.getSessions(params);
    sessionId = sessions[0]?.id || 'ses-live-demo';
  }

  try {
    const { session, reviews } = await api.getSession(sessionId);
    sessionData = session;
    authorRole = currentUser.id === session.tutor_id ? 'tutor' : 'student';

    if (authorRole === 'tutor') {
      headingEl.textContent = `Noter ${session.student_name}`;
      subtitleEl.textContent = `Séance de ${session.subject_name} (${session.duration_min} min) — Ton retour aide l'étudiant à mieux préparer ses séances.`;
    } else {
      headingEl.textContent = `Noter ${session.tutor_name}`;
      subtitleEl.textContent = `Séance de ${session.subject_name} (${session.duration_min} min) — Ta note alimente la moyenne bayésienne et le matching.`;
    }

    renderCriteria(authorRole);
    renderTags(authorRole);

    const alreadyRated = reviews.some((r) => r.author_role === authorRole);
    if (alreadyRated) {
      ratingForm.innerHTML = `
        <div class="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3>Merci ! Tu as déjà noté cette séance.</h3>
            <p class="text-sm text-muted mt-1">Voici nos recommandations pour la suite de ton parcours.</p>
          </div>
          <a href="/tutor.html?id=${encodeURIComponent(session.tutor_id)}" class="btn btn-secondary btn-sm">Voir le profil de ${escapeHtml(session.tutor_name)}</a>
        </div>
      `;
      if (authorRole === 'student') await loadPostRatingRecommendations();
    }
  } catch (err) {
    errorEl.textContent = err.message;
  }

  commentInput.addEventListener('input', () => {
    commentCounter.textContent = `${commentInput.value.length} / 280`;
  });

  ratingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    const submitBtn = document.getElementById('submit-rating-btn');
    submitBtn.disabled = true;

    const getVal = (name) => Number(document.querySelector(`input[name="${name}"]:checked`)?.value || 5);

    try {
      await api.createReview({
        session_id: sessionData.id,
        author_role: authorRole,
        clarity: getVal('clarity'),
        pedagogy: getVal('pedagogy'),
        punctuality: getVal('punctuality'),
        usefulness: getVal('usefulness'),
        comment: commentInput.value.trim(),
        tags: Array.from(selectedTags),
      });

      showToast('Avis enregistré avec succès !', 'success');
      ratingForm.innerHTML = `
        <div class="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3>Merci pour ton évaluation !</h3>
            <p class="text-sm text-muted mt-1">La note du tuteur en ${escapeHtml(sessionData.subject_name)} a été mise à jour.</p>
          </div>
          <a href="/tutor.html?id=${encodeURIComponent(sessionData.tutor_id)}" class="btn btn-secondary btn-sm">Voir le profil mis à jour</a>
        </div>
      `;

      if (authorRole === 'student') {
        await loadPostRatingRecommendations();
      }
    } catch (err) {
      errorEl.textContent = err.message;
      submitBtn.disabled = false;
    }
  });
}

init();
