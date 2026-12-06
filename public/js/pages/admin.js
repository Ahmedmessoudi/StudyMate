import { api } from '../api.js';
import { initLayout, formatDT, escapeHtml } from '../ui.js';

initLayout('admin');

function renderGaugeCard({ title, currentLabel, targetLabel, pct, color }) {
  const clamped = Math.min(100, Math.max(0, Math.round(pct)));
  return `
    <div class="card">
      <div class="text-sm text-muted">${escapeHtml(title)}</div>
      <div class="flex items-baseline justify-between mt-2 mb-3">
        <span class="tabular-nums" style="font-size:30px;font-weight:700;">${escapeHtml(currentLabel)}</span>
        <span class="text-xs text-muted tabular-nums">Objectif : ${escapeHtml(targetLabel)}</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${clamped}%;background-color:${escapeHtml(color)};"></div>
      </div>
      <div class="text-xs text-muted mt-2 tabular-nums">${clamped} % de l’objectif atteint</div>
    </div>
  `;
}

async function init() {
  try {
    const data = await api.getKpis();
    const { targets, current, acquired_baseline, weekly_sessions, by_category } = data;

    document.getElementById('baseline-badge').textContent =
      `Déjà acquis : ${acquired_baseline.signups} inscrits · ${acquired_baseline.deposits} acomptes de ${acquired_baseline.deposit_unit_dt} DT`;

    document.getElementById('lean-gauges').innerHTML = [
      renderGaugeCard({
        title: 'Séances / mois (30 derniers jours)',
        currentLabel: `${current.sessions_30d}`,
        targetLabel: `${targets.sessions_monthly} séances`,
        pct: (current.sessions_30d / targets.sessions_monthly) * 100,
        color: '#4F46E5',
      }),
      renderGaugeCard({
        title: 'Taux de réservation d’une 2e séance',
        currentLabel: `${current.repeat_rate_pct} %`,
        targetLabel: `${targets.repeat_rate_pct} %`,
        pct: (current.repeat_rate_pct / targets.repeat_rate_pct) * 100,
        color: '#14B8A6',
      }),
      renderGaugeCard({
        title: 'Note moyenne globale',
        currentLabel: `${current.avg_rating}/5`,
        targetLabel: `≥ ${targets.avg_rating}/5`,
        pct: (current.avg_rating / 5) * 100,
        color: '#FBBF24',
      }),
    ].join('');

    const breakevenPct = Math.min(100, Math.round((current.active_students / targets.breakeven_clients) * 100));

    document.getElementById('finance-kpis').innerHTML = `
      <div class="card">
        <div class="text-xs text-muted">Revenu StudyMate (commission 20 % sur 30j)</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;color:var(--color-primary-hover);">${formatDT(current.studymate_commission_30d)}</div>
        <div class="text-xs text-muted mt-2">Volume brut 30j : ${formatDT(current.gross_revenue_30d)} · Total cumulé : ${formatDT(current.studymate_commission_total)}</div>
      </div>
      <div class="card">
        <div class="text-xs text-muted">Clients actifs vs Seuil de rentabilité</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;">${current.active_students} <span class="text-sm text-muted">/ ${targets.breakeven_clients} clients</span></div>
        <div class="progress-track mt-2"><div class="progress-fill" style="width:${breakevenPct}%;background:#16A34A;"></div></div>
        <div class="text-xs text-muted mt-2">Couverture coûts mensuels (~${targets.monthly_costs_dt} DT)</div>
      </div>
      <div class="card">
        <div class="text-xs text-muted">Avis vérifiés collectés</div>
        <div class="tabular-nums mt-2" style="font-size:28px;font-weight:700;">${current.review_count}</div>
        <div class="text-xs text-muted mt-2">Étudiants avec ≥ 2 séances : ${current.repeat_students} / ${current.active_students}</div>
      </div>
    `;

    if (typeof window.Chart === 'function') {
      new window.Chart(document.getElementById('weekly-chart'), {
        type: 'bar',
        data: {
          labels: weekly_sessions.map((w) => w.week_start || w.week_key),
          datasets: [
            {
              label: 'Séances',
              data: weekly_sessions.map((w) => w.session_count),
              backgroundColor: '#4F46E5',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        },
      });

      new window.Chart(document.getElementById('category-chart'), {
        type: 'doughnut',
        data: {
          labels: by_category.map((c) => c.category_name),
          datasets: [
            {
              data: by_category.map((c) => c.session_count),
              backgroundColor: by_category.map((c) => c.category_color),
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
        },
      });
    }
  } catch (err) {
    document.getElementById('lean-gauges').innerHTML = `<div class="card" style="color:var(--color-error)">${escapeHtml(err.message)}</div>`;
  }
}

init();
