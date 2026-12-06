import { api } from './api.js';

const STORAGE_KEY = 'studymate_demo_user';

const DEFAULT_USER = {
  id: 'stu-lina',
  name: 'Lina Ayari',
  role: 'student',
  level: 'L2',
  avatar_color: '#4F46E5',
};

/**
 * Échappe les caractères HTML pour prévenir toute faille XSS dans les avis/notes.
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getInitials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function formatDT(amount) {
  const num = Number(amount) || 0;
  return `${num.toFixed(num % 1 === 0 ? 0 : 2).replace('.', ',')} DT`;
}

export function formatDateFR(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function statusBadge(status) {
  const map = {
    pending: { label: 'En attente', cls: 'badge-warning' },
    confirmed: { label: 'Confirmée', cls: 'badge-primary' },
    in_progress: { label: 'En cours', cls: 'badge-success' },
    completed: { label: 'Terminée', cls: 'badge-neutral' },
    refused: { label: 'Refusée', cls: 'badge-error' },
    cancelled: { label: 'Annulée', cls: 'badge-error' },
  };
  const info = map[status] || { label: escapeHtml(status), cls: 'badge-neutral' };
  return `<span class="badge ${info.cls}">${info.label}</span>`;
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.role) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_USER));
  return DEFAULT_USER;
}

export function setCurrentUser(user) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent('studymate:user-changed', { detail: user }));
}

export function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3600);
}

/**
 * Logo inline SVG StudyMate (bulle de dialogue + chapeau de diplômé).
 */
export function logoHtml() {
  return `
    <a href="/index.html" class="logo" aria-label="Accueil StudyMate">
      <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M6 10C6 6.68629 8.68629 4 12 4H26C29.3137 4 32 6.68629 32 10V21C32 24.3137 29.3137 27 26 27H15L8 32V27C6.89543 27 6 26.1046 6 25V10Z" fill="#EEF2FF" stroke="#4338CA" stroke-width="2"/>
        <path d="M19 10L11 14L19 18L27 14L19 10Z" fill="#4338CA"/>
        <path d="M14 16V20C14 21.6569 16.2386 23 19 23C21.7614 23 24 21.6569 24 20V16" stroke="#14B8A6" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <span><span class="logo-study">Study</span><span class="logo-mate">Mate</span></span>
    </a>
  `;
}

/**
 * Étoiles en lecture seule avec demi-étoiles.
 */
export function renderStarsReadonly(rating) {
  const val = Number(rating) || 0;
  let html = `<span class="stars-display" aria-label="${val} sur 5 étoiles">`;
  for (let i = 1; i <= 5; i++) {
    if (val >= i - 0.25) {
      html += `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    } else if (val >= i - 0.75) {
      html += `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="half-${i}"><stop offset="50%" stop-color="#FBBF24"/><stop offset="50%" stop-color="#E2E8F0"/></linearGradient></defs><path fill="url(#half-${i})" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    } else {
      html += `<svg width="16" height="16" viewBox="0 0 24 24" fill="#E2E8F0" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    }
  }
  html += `</span>`;
  return html;
}

/**
 * Composant étoiles interactif accessible au clavier (radios cachés).
 */
export function renderInteractiveStars(name, defaultVal = 5) {
  let html = `<div class="star-rating-group" role="radiogroup" aria-label="Note sur 5">`;
  for (let i = 5; i >= 1; i--) {
    const id = `${name}-${i}`;
    const checked = i === defaultVal ? 'checked' : '';
    html += `
      <input type="radio" id="${id}" name="${name}" value="${i}" ${checked}>
      <label for="${id}" title="${i} étoile${i > 1 ? 's' : ''}">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        </svg>
        <span class="sr-only">${i} étoiles</span>
      </label>
    `;
  }
  html += `</div>`;
  return html;
}

/**
 * Carte tuteur réutilisable.
 */
export function renderTutorCard(tutor, { subjectId = '', level = '', mode = '' } = {}) {
  const effectiveSubjectId = subjectId || tutor.subject_id || (tutor.subjects?.[0]?.id ?? '');
  const ratingVal = tutor.subject_rating || tutor.raw_avg || 0;
  const reviewCount = tutor.subject_review_count ?? tutor.review_count ?? 0;

  const bookingUrl = `/booking.html?tutor=${encodeURIComponent(tutor.id)}&subject=${encodeURIComponent(effectiveSubjectId)}${level ? `&level=${encodeURIComponent(level)}` : ''}${mode ? `&mode=${encodeURIComponent(mode)}` : ''}`;
  const profileUrl = `/tutor.html?id=${encodeURIComponent(tutor.id)}`;

  const subjectBadges = (tutor.subjects || [])
    .slice(0, 3)
    .map(
      (s) =>
        `<span class="badge" style="background:${escapeHtml(s.category_color)}18;color:${escapeHtml(s.category_color)}">${escapeHtml(s.name)}</span>`
    )
    .join('');

  return `
    <article class="card card-interactive tutor-card">
      <div>
        <div class="tutor-card-header">
          <div class="tutor-card-identity">
            <a href="${profileUrl}" class="avatar avatar-md" style="background-color:${escapeHtml(tutor.avatar_color || '#4F46E5')}" aria-label="Profil de ${escapeHtml(tutor.name)}">
              ${escapeHtml(getInitials(tutor.name))}
            </a>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <a href="${profileUrl}" style="font-weight:700;font-size:17px">${escapeHtml(tutor.name)}</a>
                ${tutor.verified ? `<span class="badge badge-accent" title="Relevés de notes vérifiés">✓ Vérifié</span>` : ''}
              </div>
              <p class="text-sm text-muted">${escapeHtml(tutor.studies_level)}</p>
            </div>
          </div>
          ${tutor.match_score !== undefined ? `<span class="badge badge-match">Match ${tutor.match_score} %</span>` : ''}
        </div>

        <div class="flex flex-wrap gap-2 mt-3">
          ${tutor.available_now ? `<span class="badge badge-success"><span class="dot-live"></span> Disponible maintenant (${tutor.response_minutes} min)</span>` : `<span class="badge badge-neutral">Réponse ~${tutor.response_minutes} min</span>`}
          ${subjectBadges}
        </div>

        <p class="text-sm text-muted mt-3" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
          ${escapeHtml(tutor.bio || '')}
        </p>

        <div class="flex items-center gap-2 mt-3">
          ${renderStarsReadonly(ratingVal)}
          <span class="text-sm tabular-nums" style="font-weight:700">${ratingVal > 0 ? ratingVal.toFixed(1).replace('.', ',') : 'Nouveau'}</span>
          <span class="text-sm text-muted tabular-nums">
            (${reviewCount} avis${tutor.subject_name ? ` en ${escapeHtml(tutor.subject_name)}` : ''})
          </span>
        </div>
      </div>

      <div class="tutor-card-footer">
        <div>
          <span class="tabular-nums" style="font-size:20px;font-weight:700;color:var(--color-primary-hover)">${formatDT(tutor.hourly_rate)}</span>
          <span class="text-xs text-muted">/ heure</span>
        </div>
        <div class="flex gap-2">
          <a href="${profileUrl}" class="btn btn-ghost btn-sm">Profil</a>
          <a href="${bookingUrl}" class="btn btn-primary btn-sm">Réserver</a>
        </div>
      </div>
    </article>
  `;
}

/**
 * Initialise la barre de navigation, la modale de connexion démo et la nav mobile.
 */
export function initLayout(activePage = '') {
  const user = getCurrentUser();
  const header = document.getElementById('site-header');
  if (header) {
    header.className = 'navbar';
    header.innerHTML = `
      <div class="container navbar-inner">
        ${logoHtml()}
        <nav class="nav-links" aria-label="Navigation principale">
          <a href="/search.html" class="nav-link ${activePage === 'search' ? 'active' : ''}">Trouver un tuteur</a>
          <a href="/rankings.html" class="nav-link ${activePage === 'rankings' ? 'active' : ''}">Classements</a>
          <a href="/tutor-dashboard.html" class="nav-link ${activePage === 'tutor-dashboard' ? 'active' : ''}">Espace tuteur</a>
          <a href="/admin.html" class="nav-link ${activePage === 'admin' ? 'active' : ''}">Indicateurs clés</a>
        </nav>
        <div class="flex items-center gap-2">
          <button type="button" id="open-auth-modal" class="profile-pill" aria-label="Changer de profil démo">
            <span class="avatar avatar-sm" style="background-color:${escapeHtml(user.avatar_color)}">${escapeHtml(getInitials(user.name))}</span>
            <span>${escapeHtml(user.name.split(' ')[0])}</span>
            <span class="badge ${user.role === 'tutor' ? 'badge-accent' : 'badge-primary'}">${user.role === 'tutor' ? 'Tuteur' : escapeHtml(user.level || 'Étudiant')}</span>
          </button>
        </div>
      </div>
    `;
  }

  // Footer
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'footer';
    footer.innerHTML = `
      <div class="container footer-inner">
        <div>
          <strong style="color:#FFFFFF">StudyMate Tunisie</strong>
          <p class="text-sm" style="color:#94A3B8">Le soutien scolaire entre étudiants, en moins de 10 minutes.</p>
        </div>
        <div class="flex flex-wrap gap-4 text-sm" style="color:#CBD5E1">
          <a href="/search.html">Rechercher</a>
          <a href="/rankings.html">Classements</a>
          <a href="/tutor-dashboard.html">Espace tuteur</a>
          <a href="/admin.html">Vue fondateurs</a>
        </div>
      </div>
    `;
  }

  // Navigation basse mobile
  if (!document.body.classList.contains('call-page') && !document.getElementById('mobile-bottom-nav')) {
    const mobileNav = document.createElement('nav');
    mobileNav.id = 'mobile-bottom-nav';
    mobileNav.className = 'mobile-bottom-nav';
    mobileNav.setAttribute('aria-label', 'Navigation mobile');
    mobileNav.innerHTML = `
      <a href="/index.html" class="mobile-nav-item ${activePage === 'index' ? 'active' : ''}">Accueil</a>
      <a href="/search.html" class="mobile-nav-item ${activePage === 'search' ? 'active' : ''}">Tuteurs</a>
      <a href="/rankings.html" class="mobile-nav-item ${activePage === 'rankings' ? 'active' : ''}">Classements</a>
      <a href="/tutor-dashboard.html" class="mobile-nav-item ${activePage === 'tutor-dashboard' ? 'active' : ''}">Tuteur</a>
      <a href="/admin.html" class="mobile-nav-item ${activePage === 'admin' ? 'active' : ''}">KPIs</a>
    `;
    document.body.appendChild(mobileNav);
  }

  // Modale de connexion simplifiée (démo)
  ensureAuthModal(activePage);
  const openBtn = document.getElementById('open-auth-modal');
  if (openBtn) {
    openBtn.addEventListener('click', () => openAuthModal());
  }

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

let cachedUsers = null;

async function ensureAuthModal(activePage) {
  if (document.getElementById('auth-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'auth-modal';
  modal.className = 'modal-backdrop hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'auth-modal-title');
  modal.innerHTML = `
    <div class="modal-panel">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h3 id="auth-modal-title">Connexion simplifiée (Démo)</h3>
          <p class="text-sm text-muted">Choisis ton rôle et un profil pour tester le parcours complet.</p>
        </div>
        <button type="button" id="close-auth-modal" class="btn btn-ghost btn-sm" aria-label="Fermer">✕</button>
      </div>
      <div class="flex gap-2 mb-4" role="tablist">
        <button type="button" class="btn btn-primary btn-sm" data-role-tab="student">Étudiant (L1–L3)</button>
        <button type="button" class="btn btn-ghost btn-sm" data-role-tab="tutor">Tuteur (Master / Doc)</button>
      </div>
      <div id="auth-profiles-list" class="grid gap-2"></div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
  modal.querySelector('#close-auth-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  const tabs = modal.querySelectorAll('[data-role-tab]');
  let selectedRole = getCurrentUser().role || 'student';

  const renderRoleList = async () => {
    tabs.forEach((btn) => {
      const active = btn.dataset.roleTab === selectedRole;
      btn.className = `btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`;
    });

    const listEl = modal.querySelector('#auth-profiles-list');
    listEl.innerHTML = '<div class="skeleton" style="height:64px"></div>';

    if (!cachedUsers) {
      cachedUsers = await api.getUsers();
    }

    const list = selectedRole === 'tutor' ? cachedUsers.tutors : cachedUsers.students;
    const current = getCurrentUser();

    listEl.innerHTML = list
      .map(
        (u) => `
      <button type="button" class="card card-interactive flex items-center justify-between" data-pick-user="${escapeHtml(u.id)}" style="padding:12px 16px;text-align:left;cursor:pointer;width:100%;${u.id === current.id ? 'border-color:var(--color-primary);background:var(--color-primary-light);' : ''}">
        <div class="flex items-center gap-3">
          <span class="avatar avatar-md" style="background-color:${escapeHtml(u.avatar_color)}">${escapeHtml(getInitials(u.name))}</span>
          <div>
            <div style="font-weight:600">${escapeHtml(u.name)}</div>
            <div class="text-xs text-muted">${escapeHtml(u.role === 'tutor' ? `${u.studies_level} · ${u.hourly_rate} DT/h` : `Licence ${u.level}`)}</div>
          </div>
        </div>
        ${u.id === current.id ? '<span class="badge badge-primary">Actif</span>' : '<span class="text-sm" style="color:var(--color-primary);font-weight:600">Choisir →</span>'}
      </button>
    `
      )
      .join('');

    listEl.querySelectorAll('[data-pick-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = list.find((item) => item.id === btn.dataset.pickUser);
        if (!picked) return;
        setCurrentUser({
          id: picked.id,
          name: picked.name,
          role: picked.role,
          level: picked.level,
          avatar_color: picked.avatar_color,
        });
        modal.classList.add('hidden');
        showToast(`Connecté en tant que ${picked.name}`, 'success');
        initLayout(activePage);
        // Si on passe en tuteur depuis l'accueil, proposer ou rediriger si déjà sur dashboard
        if (picked.role === 'tutor' && activePage === 'search') {
          window.location.href = '/tutor-dashboard.html';
        }
      });
    });
  };

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRole = btn.dataset.roleTab;
      renderRoleList();
    });
  });

  modal._renderRoleList = renderRoleList;
}

export function openAuthModal(preferredRole = null) {
  const modal = document.getElementById('auth-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  if (preferredRole) {
    const tabBtn = modal.querySelector(`[data-role-tab="${preferredRole}"]`);
    if (tabBtn) tabBtn.click();
    return;
  }
  if (typeof modal._renderRoleList === 'function') {
    modal._renderRoleList();
  }
}
