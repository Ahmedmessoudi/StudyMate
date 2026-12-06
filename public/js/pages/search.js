import { api } from '../api.js';
import { initLayout, renderTutorCard, getCurrentUser, escapeHtml, getInitials, formatDT } from '../ui.js';

initLayout('search');

const categorySelect = document.getElementById('filter-category');
const subjectSelect = document.getElementById('filter-subject');
const levelSelect = document.getElementById('filter-level');
const modeSelect = document.getElementById('filter-mode');
const datetimeInput = document.getElementById('filter-datetime');
const slotRadios = document.querySelectorAll('input[name="slot"]');
const resultsEl = document.getElementById('tutors-results');
const resultsTitle = document.getElementById('results-title');
const resultsCount = document.getElementById('results-count');
const recommendedEl = document.getElementById('recommended-list');

let categoriesData = [];

function populateSubjects(categoryId, preselectSubjectId = null) {
  const cat = categoriesData.find((c) => String(c.id) === String(categoryId));
  const subjects = cat ? cat.subjects : categoriesData.flatMap((c) => c.subjects);
  subjectSelect.innerHTML = subjects
    .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
    .join('');

  if (preselectSubjectId && subjects.some((s) => String(s.id) === String(preselectSubjectId))) {
    subjectSelect.value = String(preselectSubjectId);
  }
}

async function runSearch() {
  resultsEl.innerHTML = `
    <div class="card skeleton" style="height:210px"></div>
    <div class="card skeleton" style="height:210px"></div>
  `;

  const slot = document.querySelector('input[name="slot"]:checked')?.value || 'now';
  const subjectId = subjectSelect.value;
  const level = levelSelect.value;
  const mode = modeSelect.value;
  const startsAt = slot === 'custom' ? datetimeInput.value : '';

  try {
    const { tutors } = await api.searchTutors({
      subject: subjectId,
      level,
      mode,
      slot,
      startsAt,
    });

    const subjectName = subjectSelect.options[subjectSelect.selectedIndex]?.text || '';
    resultsTitle.textContent = subjectName ? `Tuteurs en ${subjectName} (${level})` : 'Tuteurs disponibles';
    resultsCount.textContent = `${tutors.length} tuteur${tutors.length > 1 ? 's' : ''} trié${tutors.length > 1 ? 's' : ''} par score de matching`;

    if (tutors.length === 0) {
      resultsEl.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <h3>Aucun tuteur disponible</h3>
          <p class="text-sm text-muted mt-2">Aucun tuteur ne correspond à ces filtres pour ce créneau : essaie un autre créneau ou passe sur « En ligne ».</p>
          <button type="button" id="reset-filters-btn" class="btn btn-secondary btn-sm mt-4">Voir tous les tuteurs en ligne</button>
        </div>
      `;
      document.getElementById('reset-filters-btn')?.addEventListener('click', () => {
        modeSelect.value = '';
        runSearch();
      });
    } else {
      resultsEl.innerHTML = tutors.map((t) => renderTutorCard(t, { subjectId, level, mode })).join('');
    }

    loadRecommendations(subjectId, level);
  } catch (err) {
    resultsEl.innerHTML = `<div class="card" style="grid-column:1/-1;color:var(--color-error)">${escapeHtml(err.message)}</div>`;
  }
}

async function loadRecommendations(subjectId, level) {
  const user = getCurrentUser();
  const studentId = user.role === 'student' ? user.id : 'stu-lina';
  try {
    const data = await api.getStudentRecommendations(studentId, { subject_id: subjectId, level });
    const recs = data.recommended_for_you || [];
    if (recs.length === 0) {
      recommendedEl.innerHTML = '<p class="text-sm text-muted">Aucune recommandation disponible pour le moment.</p>';
      return;
    }

    recommendedEl.innerHTML = recs
      .map(
        (t) => `
      <div class="card card-interactive flex flex-col justify-between gap-3" style="display:flex;flex-direction:column;">
        <div>
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="avatar avatar-sm" style="background-color:${escapeHtml(t.avatar_color)}">${escapeHtml(getInitials(t.name))}</span>
              <a href="/tutor.html?id=${encodeURIComponent(t.id)}" style="font-weight:700">${escapeHtml(t.name)}</a>
            </div>
            <span class="badge badge-match">Match ${t.match_score} %</span>
          </div>
          <p class="text-sm mt-3" style="color:var(--color-primary-hover);font-weight:500;">${escapeHtml(t.reason)}</p>
        </div>
        <div class="flex items-center justify-between mt-2">
          <span class="text-sm tabular-nums" style="font-weight:700">${formatDT(t.hourly_rate)}/h</span>
          <a href="/booking.html?tutor=${encodeURIComponent(t.id)}&subject=${encodeURIComponent(subjectId || t.subjects?.[0]?.id || '')}&level=${encodeURIComponent(level)}" class="btn btn-secondary btn-sm">Réserver</a>
        </div>
      </div>
    `
      )
      .join('');
  } catch {
    recommendedEl.innerHTML = '';
  }
}

async function init() {
  const qs = new URLSearchParams(window.location.search);
  const paramCat = qs.get('category');
  const paramSub = qs.get('subject');
  const paramLevel = qs.get('level');

  const currentUser = getCurrentUser();
  if (paramLevel && ['L1', 'L2', 'L3'].includes(paramLevel)) {
    levelSelect.value = paramLevel;
  } else if (currentUser.role === 'student' && ['L1', 'L2', 'L3'].includes(currentUser.level)) {
    levelSelect.value = currentUser.level;
  }

  categoriesData = await api.getCategories();
  categorySelect.innerHTML = categoriesData
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
    .join('');

  // Si une matière est passée en URL, sélectionner sa catégorie
  if (paramSub) {
    const foundCat = categoriesData.find((c) => c.subjects.some((s) => String(s.id) === String(paramSub)));
    if (foundCat) categorySelect.value = String(foundCat.id);
  } else if (paramCat) {
    categorySelect.value = String(paramCat);
  }

  populateSubjects(categorySelect.value, paramSub);

  categorySelect.addEventListener('change', () => {
    populateSubjects(categorySelect.value);
    runSearch();
  });
  subjectSelect.addEventListener('change', runSearch);
  levelSelect.addEventListener('change', runSearch);
  modeSelect.addEventListener('change', runSearch);

  slotRadios.forEach((r) => {
    r.addEventListener('change', () => {
      const isCustom = r.value === 'custom' && r.checked;
      datetimeInput.style.display = isCustom ? 'inline-block' : 'none';
      if (isCustom && !datetimeInput.value) {
        const soon = new Date(Date.now() + 2 * 3600 * 1000);
        datetimeInput.value = soon.toISOString().slice(0, 16);
      }
      runSearch();
    });
  });

  document.getElementById('search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch();
  });

  await runSearch();
}

init();
