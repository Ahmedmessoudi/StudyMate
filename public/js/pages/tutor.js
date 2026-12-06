import { api } from '../api.js';
import { initLayout, renderStarsReadonly, escapeHtml, getInitials, formatDT, formatDateFR } from '../ui.js';

initLayout('search');

const qs = new URLSearchParams(window.location.search);
const tutorId = qs.get('id') || 'tut-yasmine';
const root = document.getElementById('tutor-profile-root');

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

async function init() {
  try {
    const t = await api.getTutor(tutorId);
    const { overall, by_subject, by_category, recent_reviews } = t.ratings;
    const totalReviews = overall.total_reviews || 0;

    const distBars = [5, 4, 3, 2, 1]
      .map((star) => {
        const count = overall.distribution[star] || 0;
        const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
        return `
          <div class="dist-row">
            <span class="tabular-nums">${star} ★</span>
            <div class="dist-track"><div class="dist-fill" style="width:${pct}%"></div></div>
            <span class="text-muted tabular-nums" style="text-align:right">${count}</span>
          </div>
        `;
      })
      .join('');

    const subjectRows = by_subject
      .map(
        (s) => `
      <div class="flex items-center justify-between flex-wrap gap-2" style="padding:12px;border:1px solid var(--color-border);border-radius:10px;">
        <div>
          <span class="badge" style="background:${escapeHtml(s.category_color)}18;color:${escapeHtml(s.category_color)}">${escapeHtml(s.category_name)}</span>
          <div style="font-weight:700;margin-top:4px">${escapeHtml(s.subject_name)}</div>
        </div>
        <div class="flex items-center gap-3">
          <div style="text-align:right">
            <div class="tabular-nums" style="font-weight:700">${s.raw_avg > 0 ? `${s.raw_avg}/5` : 'Aucun avis'}</div>
            <div class="text-xs text-muted tabular-nums">Note ajustée : ${s.bayesian_avg}/5 (${s.review_count} avis)</div>
          </div>
          <a href="/booking.html?tutor=${encodeURIComponent(t.id)}&subject=${encodeURIComponent(s.subject_id)}" class="btn btn-primary btn-sm">Réserver</a>
        </div>
      </div>
    `
      )
      .join('');

    const categoryRows = by_category
      .map(
        (c) => `
      <div class="flex items-center justify-between" style="padding:10px 12px;border-radius:8px;background:var(--color-bg);">
        <span style="font-weight:600;color:${escapeHtml(c.category_color)}">${escapeHtml(c.category_name)}</span>
        <span class="tabular-nums text-sm"><strong>${c.raw_avg > 0 ? `${c.raw_avg}/5` : '—'}</strong> (${c.review_count} avis)</span>
      </div>
    `
      )
      .join('');

    const reviewsHtml = recent_reviews.length
      ? recent_reviews
          .map(
            (r) => `
        <article class="card">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-2">
              <span class="avatar avatar-sm" style="background-color:${escapeHtml(r.student_avatar_color)}">${escapeHtml(getInitials(r.student_name))}</span>
              <div>
                <strong>${escapeHtml(r.student_name)}</strong>
                <span class="text-xs text-muted">(${escapeHtml(r.student_level)}) · ${escapeHtml(r.subject_name)}</span>
              </div>
            </div>
            <div class="flex items-center gap-2">
              ${renderStarsReadonly(r.overall)}
              <span class="text-sm tabular-nums" style="font-weight:700">${r.overall}/5</span>
            </div>
          </div>
          ${r.comment ? `<p class="text-sm mt-3">${escapeHtml(r.comment)}</p>` : ''}
          <div class="flex flex-wrap gap-2 mt-3">
            ${(r.tags || []).map((tag) => `<span class="badge badge-neutral">${escapeHtml(tag)}</span>`).join('')}
            <span class="text-xs text-muted" style="margin-left:auto">${formatDateFR(r.created_at)}</span>
          </div>
        </article>
      `
          )
          .join('')
      : '<div class="empty-state">Aucun avis pour ce tuteur pour le moment.</div>';

    root.innerHTML = `
      <div class="card mb-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-center gap-4">
            <span class="avatar avatar-lg" style="background-color:${escapeHtml(t.avatar_color)}">${escapeHtml(getInitials(t.name))}</span>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h1 style="font-size:28px;line-height:34px;">${escapeHtml(t.name)}</h1>
                ${t.verified ? '<span class="badge badge-accent">✓ Vérifié (relevé de notes)</span>' : ''}
                ${t.available_now ? '<span class="badge badge-success"><span class="dot-live"></span> Disponible maintenant</span>' : ''}
              </div>
              <p class="text-muted mt-1">${escapeHtml(t.studies_level)} · Niveaux : ${escapeHtml(t.levels_covered.join(', '))}</p>
              <p class="text-sm mt-3" style="max-width:660px;">${escapeHtml(t.bio)}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <div class="tabular-nums" style="font-size:28px;font-weight:700;color:var(--color-primary-hover);">${formatDT(t.hourly_rate)}<span class="text-sm text-muted">/h</span></div>
            <div class="text-xs text-muted mt-1">Réponse moyenne : ~${t.response_minutes} min · Retour étudiants : ${t.repeat_rate} %</div>
            <a href="/booking.html?tutor=${encodeURIComponent(t.id)}&subject=${encodeURIComponent(by_subject[0]?.subject_id || '')}" class="btn btn-primary mt-3">Réserver une séance</a>
          </div>
        </div>
      </div>

      <div class="grid grid-2 gap-6 mb-6">
        <!-- Synthèse notes & répartition -->
        <div class="card">
          <h3>Évaluations globales</h3>
          <div class="flex items-center gap-4 mt-4 mb-4">
            <div class="tabular-nums" style="font-size:42px;font-weight:700;line-height:1;">${overall.raw_avg > 0 ? overall.raw_avg.toFixed(2).replace('.', ',') : '—'}</div>
            <div>
              ${renderStarsReadonly(overall.raw_avg)}
              <div class="text-sm text-muted mt-1">${totalReviews} avis vérifiés</div>
            </div>
          </div>
          <div class="grid gap-2">${distBars}</div>
          <div class="grid grid-2 gap-2 mt-4 pt-4 text-sm" style="border-top:1px solid var(--color-border);">
            <div>Clarté : <strong class="tabular-nums">${overall.criteria.clarity || '—'}/5</strong></div>
            <div>Pédagogie : <strong class="tabular-nums">${overall.criteria.pedagogy || '—'}/5</strong></div>
            <div>Ponctualité : <strong class="tabular-nums">${overall.criteria.punctuality || '—'}/5</strong></div>
            <div>Utilité exam : <strong class="tabular-nums">${overall.criteria.usefulness || '—'}/5</strong></div>
          </div>
        </div>

        <!-- Notes par matière et catégorie -->
        <div class="card flex flex-col gap-4" style="display:flex;flex-direction:column;">
          <div>
            <h3>Notes par matière</h3>
            <div class="grid gap-2 mt-3">${subjectRows}</div>
          </div>
          <div>
            <h3 style="font-size:16px;">Moyenne par catégorie</h3>
            <div class="grid gap-2 mt-2">${categoryRows}</div>
          </div>
        </div>
      </div>

      <section class="mb-6">
        <h2 class="mb-4" style="font-size:22px;">Derniers avis des étudiants</h2>
        <div class="grid gap-3">${reviewsHtml}</div>
      </section>

      <section class="card">
        <h3 class="mb-2">Créneaux habituels de disponibilité</h3>
        <div class="flex flex-wrap gap-2 mt-3">
          ${t.availabilities
            .map((a) => `<span class="badge badge-neutral">${WEEKDAYS[a.weekday]} ${a.start_time}–${a.end_time}</span>`)
            .join('')}
        </div>
      </section>
    `;
  } catch (err) {
    root.innerHTML = `<div class="card" style="color:var(--color-error)">${escapeHtml(err.message)}</div>`;
  }
}

init();
