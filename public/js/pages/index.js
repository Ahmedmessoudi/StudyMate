import { api } from '../api.js';
import { initLayout, openAuthModal, getCurrentUser, escapeHtml, statusBadge, formatDateFR } from '../ui.js';

initLayout('index');

// Bouton "Devenir tuteur" -> ouvre le sélecteur démo sur l'onglet Tuteur
document.getElementById('cta-become-tutor')?.addEventListener('click', () => {
  openAuthModal('tutor');
});

// Animation des chiffres clés
function animateCounters() {
  document.querySelectorAll('[data-counter]').forEach((el) => {
    const target = parseFloat(el.dataset.counter);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const duration = 700;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const val = target * (1 - Math.pow(1 - progress, 3));
      el.textContent = val.toFixed(decimals).replace('.', ',') + suffix;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}
animateCounters();

// Raccourci vers la prochaine séance active de l'utilisateur courant
async function loadActiveShortcut() {
  const user = getCurrentUser();
  const container = document.getElementById('active-session-shortcut');
  if (!container) return;

  try {
    const params = user.role === 'tutor' ? { tutor_id: user.id } : { student_id: user.id };
    const { sessions } = await api.getSessions(params);
    const active = sessions.find((s) => s.status === 'confirmed' || s.status === 'in_progress');
    if (!active) return;

    container.innerHTML = `
      <div style="padding:12px 14px;border-radius:10px;background:var(--color-accent-light);border:1px solid #99F6E4;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <div class="text-xs" style="font-weight:700;color:#0F766E;">SÉANCE PRÊTE POUR ${escapeHtml(user.name.toUpperCase())}</div>
          <div class="text-sm" style="font-weight:600">${escapeHtml(active.subject_name)} · ${escapeHtml(user.role === 'tutor' ? active.student_name : active.tutor_name)}</div>
          <div class="text-xs text-muted">${formatDateFR(active.starts_at)} ${statusBadge(active.status)}</div>
        </div>
        <a href="/call.html?session=${encodeURIComponent(active.id)}" class="btn btn-accent btn-sm">Rejoindre l'appel</a>
      </div>
    `;
  } catch {
    // silencieux sur la landing
  }
}

// Charger les 3 catégories et matières
async function loadCategories() {
  const target = document.getElementById('landing-categories');
  if (!target) return;
  try {
    const categories = await api.getCategories();
    target.innerHTML = categories
      .map(
        (cat) => `
      <div class="card">
        <span class="badge mb-3" style="background:${escapeHtml(cat.color)}18;color:${escapeHtml(cat.color)}">${escapeHtml(cat.name)}</span>
        <div class="grid gap-2 mt-2">
          ${cat.subjects
            .map(
              (sub) => `
            <a href="/search.html?category=${encodeURIComponent(cat.id)}&subject=${encodeURIComponent(sub.id)}" class="btn btn-ghost btn-sm" style="justify-content:space-between;border:1px solid var(--color-border);">
              <span>${escapeHtml(sub.name)}</span>
              <span style="color:var(--color-primary)">→</span>
            </a>
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    target.innerHTML = `<p class="text-sm text-muted">Impossible de charger les matières : ${escapeHtml(err.message)}</p>`;
  }
}

loadActiveShortcut();
loadCategories();
window.addEventListener('studymate:user-changed', loadActiveShortcut);
