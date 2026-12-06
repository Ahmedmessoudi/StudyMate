import { api } from '../api.js';
import { initLayout, renderStarsReadonly, getCurrentUser, escapeHtml, getInitials, formatDT } from '../ui.js';

initLayout('rankings');

const catSelect = document.getElementById('rank-category');
const subSelect = document.getElementById('rank-subject');
const tbody = document.getElementById('rankings-tbody');
const bestCatEl = document.getElementById('best-by-category');

let categories = [];

function populateSubjects() {
  const catId = catSelect.value;
  const subjects = catId
    ? categories.find((c) => String(c.id) === String(catId))?.subjects || []
    : categories.flatMap((c) => c.subjects);

  subSelect.innerHTML = `<option value="">Toutes les matières</option>` +
    subjects.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
}

async function loadRankings() {
  tbody.innerHTML = `<tr><td colspan="7" style="padding:20px;"><div class="skeleton" style="height:40px"></div></td></tr>`;

  try {
    const { rankings } = await api.getRankings({
      category: catSelect.value,
      subject: subSelect.value,
    });

    if (rankings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="padding:24px;text-align:center;" class="text-muted">Aucun tuteur dans cette sélection.</td></tr>`;
      return;
    }

    tbody.innerHTML = rankings
      .map(
        (t, idx) => `
      <tr style="border-bottom:1px solid var(--color-border);">
        <td style="padding:12px 8px;font-weight:700;" class="tabular-nums">#${idx + 1}</td>
        <td style="padding:12px 8px;">
          <div class="flex items-center gap-3">
            <span class="avatar avatar-sm" style="background-color:${escapeHtml(t.avatar_color)}">${escapeHtml(getInitials(t.name))}</span>
            <div>
              <a href="/tutor.html?id=${encodeURIComponent(t.id)}" style="font-weight:600">${escapeHtml(t.name)}</a>
              <div class="text-xs text-muted">${escapeHtml(t.studies_level)}</div>
            </div>
          </div>
        </td>
        <td style="padding:12px 8px;">
          <div class="flex items-center gap-2">
            ${renderStarsReadonly(t.bayesian_avg)}
            <strong class="tabular-nums" style="color:var(--color-primary-hover)">${t.bayesian_avg > 0 ? t.bayesian_avg.toFixed(2).replace('.', ',') : '—'}</strong>
          </div>
        </td>
        <td style="padding:12px 8px;" class="tabular-nums text-sm">${t.raw_avg > 0 ? `${t.raw_avg.toFixed(2).replace('.', ',')}/5` : '—'}</td>
        <td style="padding:12px 8px;" class="tabular-nums text-sm">${t.review_count}</td>
        <td style="padding:12px 8px;" class="tabular-nums text-sm">${formatDT(t.hourly_rate)}/h</td>
        <td style="padding:12px 8px;text-align:right;">
          <a href="/booking.html?tutor=${encodeURIComponent(t.id)}&subject=${encodeURIComponent(subSelect.value || t.subject_id || t.subjects?.[0]?.id || '')}" class="btn btn-secondary btn-sm">Réserver</a>
        </td>
      </tr>
    `
      )
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="padding:20px;color:var(--color-error)">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function loadBestInCategory() {
  const user = getCurrentUser();
  const studentId = user.role === 'student' ? user.id : 'stu-lina';
  try {
    const data = await api.getStudentRecommendations(studentId);
    const blocks = data.best_in_category || [];
    bestCatEl.innerHTML = blocks
      .map(
        (cat) => `
      <div class="card">
        <span class="badge mb-3" style="background:${escapeHtml(cat.category_color)}18;color:${escapeHtml(cat.category_color)}">${escapeHtml(cat.category_name)}</span>
        <div class="grid gap-3 mt-2">
          ${cat.tutors
            .map(
              (t, i) => `
            <div style="padding:10px 12px;border-radius:10px;background:var(--color-bg);border:1px solid var(--color-border);">
              <div class="flex items-center justify-between gap-2">
                <a href="/tutor.html?id=${encodeURIComponent(t.id)}" style="font-weight:700">#${i + 1} ${escapeHtml(t.name)}</a>
                <span class="badge badge-primary tabular-nums">${t.bayesian_avg}/5</span>
              </div>
              <p class="text-xs text-muted mt-1">${escapeHtml(t.reason)}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  } catch {
    bestCatEl.innerHTML = '';
  }
}

async function init() {
  categories = await api.getCategories();
  catSelect.innerHTML = `<option value="">Toutes les catégories</option>` +
    categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

  populateSubjects();
  catSelect.addEventListener('change', () => {
    populateSubjects();
    loadRankings();
  });
  subSelect.addEventListener('change', loadRankings);

  await Promise.all([loadRankings(), loadBestInCategory()]);
}

init();
