import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';

import db from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { searchAndMatchTutors, getTutorRepeatRate } from './services/matching.js';
import { getTutorProfileRatings, getRankings } from './services/ratings.js';
import { getStudentRecommendations, getTutorRecommendations } from './services/recommendations.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialisation et seed automatique de SQLite si la base est vide
seedDatabase({ force: false });

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json({ limit: '256kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

const STATUS_ALIASES = {
  en_attente: 'pending',
  confirmée: 'confirmed',
  confirmee: 'confirmed',
  en_cours: 'in_progress',
  terminée: 'completed',
  terminee: 'completed',
  refusée: 'refused',
  refusee: 'refused',
  annulée: 'cancelled',
  annulee: 'cancelled',
};

function normalizeStatus(status) {
  if (!status) return null;
  const lower = String(status).trim().toLowerCase();
  return STATUS_ALIASES[lower] || lower;
}

// ---------------------------------------------------------------------------
// GET /api/users — Profils de démonstration (étudiants + tuteurs)
// ---------------------------------------------------------------------------
app.get('/api/users', (req, res) => {
  const students = db
    .prepare("SELECT id, name, role, level, avatar_color, pack_credits, referral_code FROM users WHERE role = 'student' ORDER BY name")
    .all();

  const tutors = db
    .prepare(`
      SELECT u.id, u.name, u.role, u.level, u.avatar_color,
             t.studies_level, t.hourly_rate, t.verified, t.available_now
      FROM users u
      JOIN tutors t ON t.user_id = u.id
      WHERE u.role = 'tutor'
      ORDER BY u.name
    `)
    .all();

  res.json({ students, tutors });
});

// ---------------------------------------------------------------------------
// GET /api/categories — Catégories et matières
// ---------------------------------------------------------------------------
app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT id, name, slug, color FROM categories ORDER BY id').all();
  const subjects = db
    .prepare('SELECT id, category_id, name, complementary_subject_name FROM subjects ORDER BY id')
    .all();

  const grouped = categories.map((cat) => ({
    ...cat,
    subjects: subjects.filter((s) => s.category_id === cat.id),
  }));

  res.json(grouped);
});

// ---------------------------------------------------------------------------
// GET /api/tutors — Recherche et matching
// ---------------------------------------------------------------------------
app.get('/api/tutors', (req, res) => {
  const { subject, level, mode, slot = 'now', startsAt } = req.query;

  const allowedLevels = ['L1', 'L2', 'L3'];
  if (level && !allowedLevels.includes(String(level))) {
    return res.status(400).json({ error: 'Niveau invalide (L1, L2 ou L3 attendu).' });
  }
  const allowedModes = ['online', 'in_person'];
  if (mode && !allowedModes.includes(String(mode))) {
    return res.status(400).json({ error: 'Mode invalide (online ou in_person attendu).' });
  }

  const tutors = searchAndMatchTutors({
    subject: subject || null,
    level: level || null,
    mode: mode || null,
    slot: slot || 'now',
    startsAt: startsAt || null,
  });

  res.json({ tutors, count: tutors.length });
});

// ---------------------------------------------------------------------------
// GET /api/tutors/:id — Profil complet du tuteur + notes par matière/catégorie
// ---------------------------------------------------------------------------
app.get('/api/tutors/:id', (req, res) => {
  const tutor = db
    .prepare(`
      SELECT u.id, u.name, u.avatar_color, u.created_at,
             t.studies_level, t.hourly_rate, t.verified, t.available_now,
             t.response_minutes, t.bio, t.levels_covered, t.modes
      FROM tutors t
      JOIN users u ON u.id = t.user_id
      WHERE t.user_id = ?
    `)
    .get(req.params.id);

  if (!tutor) {
    return res.status(404).json({ error: 'Tuteur introuvable.' });
  }

  const availabilities = db
    .prepare('SELECT id, weekday, start_time, end_time FROM availabilities WHERE tutor_id = ? ORDER BY weekday, start_time')
    .all(tutor.id);

  const ratings = getTutorProfileRatings(tutor.id);
  const repeatRate = Math.round(getTutorRepeatRate(tutor.id) * 100);

  res.json({
    ...tutor,
    verified: Boolean(tutor.verified),
    available_now: Boolean(tutor.available_now),
    levels_covered: tutor.levels_covered.split(','),
    modes: tutor.modes.split(','),
    repeat_rate: repeatRate,
    availabilities,
    ratings,
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/tutors/:id/availability — Disponibilité immédiate et créneaux
// ---------------------------------------------------------------------------
app.patch('/api/tutors/:id/availability', (req, res) => {
  const tutorId = req.params.id;
  const existing = db.prepare('SELECT user_id FROM tutors WHERE user_id = ?').get(tutorId);
  if (!existing) {
    return res.status(404).json({ error: 'Tuteur introuvable.' });
  }

  const { available_now, availabilities } = req.body || {};

  const updateTx = db.transaction(() => {
    if (typeof available_now === 'boolean') {
      db.prepare('UPDATE tutors SET available_now = ? WHERE user_id = ?').run(available_now ? 1 : 0, tutorId);
    }

    if (Array.isArray(availabilities)) {
      db.prepare('DELETE FROM availabilities WHERE tutor_id = ?').run(tutorId);
      const insertStmt = db.prepare(
        'INSERT INTO availabilities (tutor_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)'
      );
      for (const slot of availabilities) {
        const wd = Number(slot.weekday);
        if (Number.isInteger(wd) && wd >= 0 && wd <= 6 && slot.start_time && slot.end_time) {
          insertStmt.run(tutorId, wd, String(slot.start_time).slice(0, 5), String(slot.end_time).slice(0, 5));
        }
      }
    }
  });

  updateTx();

  const updatedTutor = db.prepare('SELECT available_now FROM tutors WHERE user_id = ?').get(tutorId);
  const updatedSlots = db
    .prepare('SELECT id, weekday, start_time, end_time FROM availabilities WHERE tutor_id = ? ORDER BY weekday, start_time')
    .all(tutorId);

  res.json({
    tutor_id: tutorId,
    available_now: Boolean(updatedTutor.available_now),
    availabilities: updatedSlots,
  });
});

// ---------------------------------------------------------------------------
// GET /api/sessions — Liste filtrée des séances
// ---------------------------------------------------------------------------
app.get('/api/sessions', (req, res) => {
  const { student_id, tutor_id, status } = req.query;
  const conditions = [];
  const params = [];

  if (student_id) {
    conditions.push('ses.student_id = ?');
    params.push(student_id);
  }
  if (tutor_id) {
    conditions.push('ses.tutor_id = ?');
    params.push(tutor_id);
  }
  if (status) {
    const normalized = normalizeStatus(status);
    conditions.push('ses.status = ?');
    params.push(normalized);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(`
      SELECT
        ses.*,
        stu.name AS student_name, stu.level AS student_level, stu.avatar_color AS student_avatar_color,
        tut.name AS tutor_name, tut.avatar_color AS tutor_avatar_color,
        t.studies_level AS tutor_studies_level, t.hourly_rate AS tutor_hourly_rate,
        sub.name AS subject_name,
        cat.id AS category_id, cat.name AS category_name, cat.color AS category_color,
        pay.amount AS paid_amount, pay.tutor_amount, pay.discount_type, pay.online_fee_estimate,
        (SELECT COUNT(*) FROM reviews r WHERE r.session_id = ses.id AND r.author_role = 'student') AS student_reviewed,
        (SELECT COUNT(*) FROM reviews r WHERE r.session_id = ses.id AND r.author_role = 'tutor') AS tutor_reviewed
      FROM sessions ses
      JOIN users stu ON stu.id = ses.student_id
      JOIN users tut ON tut.id = ses.tutor_id
      JOIN tutors t ON t.user_id = ses.tutor_id
      JOIN subjects sub ON sub.id = ses.subject_id
      JOIN categories cat ON cat.id = sub.category_id
      LEFT JOIN payments pay ON pay.session_id = ses.id
      ${whereClause}
      ORDER BY ses.starts_at DESC, ses.created_at DESC
    `)
    .all(...params);

  res.json({ sessions: rows });
});

// ---------------------------------------------------------------------------
// POST /api/sessions — Créer une réservation + paiement simulé
// ---------------------------------------------------------------------------
app.post('/api/sessions', (req, res) => {
  const {
    student_id,
    tutor_id,
    subject_id,
    mode = 'online',
    duration_min = 60,
    starts_at,
    meeting_place = '',
    referral_code = '',
    use_pack_5_plus_1 = false,
    use_existing_credit = false,
  } = req.body || {};

  // Validation stricte côté serveur
  const student = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'student'").get(student_id);
  if (!student) {
    return res.status(400).json({ error: 'Étudiant invalide ou introuvable.' });
  }

  const tutor = db
    .prepare('SELECT u.id, u.name, t.hourly_rate FROM users u JOIN tutors t ON t.user_id = u.id WHERE u.id = ?')
    .get(tutor_id);
  if (!tutor) {
    return res.status(400).json({ error: 'Tuteur invalide ou introuvable.' });
  }

  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(Number(subject_id));
  if (!subject) {
    return res.status(400).json({ error: 'Matière invalide.' });
  }

  const dur = Number(duration_min);
  if (![30, 45, 60].includes(dur)) {
    return res.status(400).json({ error: 'La durée doit être 30, 45 ou 60 minutes.' });
  }

  if (!['online', 'in_person'].includes(mode)) {
    return res.status(400).json({ error: 'Mode de séance invalide (online ou in_person).' });
  }

  const basePrice = round2((tutor.hourly_rate * dur) / 60);
  let amountPaid = basePrice;
  let discountType = 'none';
  let paymentStatus = 'paid';
  let creditsAdded = 0;

  const normalizedRef = String(referral_code || '').trim().toUpperCase();
  const existingStudentSessions = db
    .prepare("SELECT COUNT(*) AS cnt FROM sessions WHERE student_id = ? AND status != 'cancelled'")
    .get(student.id).cnt;

  if (use_existing_credit && student.pack_credits > 0) {
    amountPaid = 0;
    discountType = 'pack_credit';
    paymentStatus = 'free_credit';
  } else if (normalizedRef) {
    // Codes de parrainage acceptés pour la démo : BIENVENUE, STUDYMATE, ou code d'un autre étudiant
    const otherReferrer = db
      .prepare("SELECT id FROM users WHERE UPPER(referral_code) = ? AND id != ?")
      .get(normalizedRef, student.id);

    if (['BIENVENUE', 'STUDYMATE', 'PARRAIN1'].includes(normalizedRef) || otherReferrer) {
      if (existingStudentSessions === 0 || normalizedRef === 'BIENVENUE') {
        amountPaid = 0;
        discountType = 'referral';
        paymentStatus = 'free_credit';
      }
    } else {
      return res.status(400).json({ error: 'Code de parrainage non reconnu (essaie BIENVENUE ou MARIEM30).' });
    }
  } else if (use_pack_5_plus_1) {
    // Pack 5+1 : l'étudiant paie 5 séances et reçoit 5 crédits supplémentaires (6 séances au total)
    amountPaid = round2(basePrice * 5);
    discountType = 'pack_5_plus_1';
    creditsAdded = 5;
  }

  const commission = round2(amountPaid * 0.2);
  const tutorAmount = round2(amountPaid - commission);
  const onlineFeeEstimate = round2(amountPaid * 0.03);

  const sessionId = `ses-${nanoid(8)}`;
  const roomName = `studymate-${sessionId}-${nanoid(6)}`;
  const effectiveStartsAt = starts_at || new Date().toISOString();
  const safePlace = String(meeting_place || '').slice(0, 160);

  const createTx = db.transaction(() => {
    db.prepare(`
      INSERT INTO sessions (
        id, student_id, tutor_id, subject_id, mode, duration_min,
        price, commission, status, room_name, notes, meeting_place, starts_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, '', ?, ?)
    `).run(
      sessionId,
      student.id,
      tutor.id,
      subject.id,
      mode,
      dur,
      amountPaid,
      commission,
      roomName,
      safePlace,
      effectiveStartsAt
    );

    db.prepare(`
      INSERT INTO payments (
        id, session_id, amount, commission, tutor_amount, online_fee_estimate, discount_type, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(`pay-${nanoid(8)}`, sessionId, amountPaid, commission, tutorAmount, onlineFeeEstimate, discountType, paymentStatus);

    if (use_existing_credit && student.pack_credits > 0 && discountType === 'pack_credit') {
      db.prepare('UPDATE users SET pack_credits = pack_credits - 1 WHERE id = ?').run(student.id);
    } else if (creditsAdded > 0) {
      db.prepare('UPDATE users SET pack_credits = pack_credits + ? WHERE id = ?').run(creditsAdded, student.id);
    }
  });

  createTx();

  const created = db
    .prepare(`
      SELECT ses.*, sub.name AS subject_name, tut.name AS tutor_name, stu.name AS student_name
      FROM sessions ses
      JOIN subjects sub ON sub.id = ses.subject_id
      JOIN users tut ON tut.id = ses.tutor_id
      JOIN users stu ON stu.id = ses.student_id
      WHERE ses.id = ?
    `)
    .get(sessionId);

  res.status(201).json({
    session: created,
    payment: {
      base_price: basePrice,
      amount: amountPaid,
      commission,
      tutor_amount: tutorAmount,
      online_fee_estimate: onlineFeeEstimate,
      discount_type: discountType,
      credits_added: creditsAdded,
      status: paymentStatus,
    },
  });
});

// ---------------------------------------------------------------------------
// GET /api/sessions/:id — Détail d'une séance (room_name, statut, notes)
// ---------------------------------------------------------------------------
app.get('/api/sessions/:id', (req, res) => {
  const session = db
    .prepare(`
      SELECT
        ses.*,
        stu.name AS student_name, stu.level AS student_level, stu.avatar_color AS student_avatar_color,
        tut.name AS tutor_name, tut.avatar_color AS tutor_avatar_color,
        t.studies_level AS tutor_studies_level, t.hourly_rate AS tutor_hourly_rate,
        sub.name AS subject_name, sub.complementary_subject_name,
        cat.id AS category_id, cat.name AS category_name, cat.color AS category_color,
        pay.amount AS paid_amount, pay.tutor_amount, pay.online_fee_estimate, pay.discount_type
      FROM sessions ses
      JOIN users stu ON stu.id = ses.student_id
      JOIN users tut ON tut.id = ses.tutor_id
      JOIN tutors t ON t.user_id = ses.tutor_id
      JOIN subjects sub ON sub.id = ses.subject_id
      JOIN categories cat ON cat.id = sub.category_id
      LEFT JOIN payments pay ON pay.session_id = ses.id
      WHERE ses.id = ?
    `)
    .get(req.params.id);

  if (!session) {
    return res.status(404).json({ error: 'Séance introuvable.' });
  }

  const reviews = db
    .prepare('SELECT id, author_role, overall, comment, tags, created_at FROM reviews WHERE session_id = ?')
    .all(session.id);

  res.json({ session, reviews });
});

// ---------------------------------------------------------------------------
// PATCH /api/sessions/:id — Mettre à jour statut, notes partagées, lieu ou présence
// ---------------------------------------------------------------------------
app.patch('/api/sessions/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Séance introuvable.' });
  }

  const { status, notes, meeting_place, participant_joined } = req.body || {};
  const allowedStatuses = ['pending', 'confirmed', 'in_progress', 'completed', 'refused', 'cancelled'];

  let nextStatus = existing.status;
  if (status !== undefined) {
    const normalized = normalizeStatus(status);
    if (!allowedStatuses.includes(normalized)) {
      return res.status(400).json({ error: 'Statut de séance invalide.' });
    }
    nextStatus = normalized;
  }

  const nextNotes = notes !== undefined ? String(notes).slice(0, 8000) : existing.notes;
  const nextPlace = meeting_place !== undefined ? String(meeting_place).slice(0, 160) : existing.meeting_place;
  let studentJoined = existing.student_joined;
  let tutorJoined = existing.tutor_joined;

  if (participant_joined === 'student') {
    studentJoined = 1;
    if (nextStatus === 'confirmed') nextStatus = 'in_progress';
  } else if (participant_joined === 'tutor') {
    tutorJoined = 1;
    if (nextStatus === 'confirmed') nextStatus = 'in_progress';
  }

  db.prepare(`
    UPDATE sessions
    SET status = ?, notes = ?, meeting_place = ?, student_joined = ?, tutor_joined = ?
    WHERE id = ?
  `).run(nextStatus, nextNotes, nextPlace, studentJoined, tutorJoined, existing.id);

  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(existing.id);
  res.json({ session: updated });
});

// ---------------------------------------------------------------------------
// POST /api/reviews — Noter une séance (4 critères + commentaire + tags)
// ---------------------------------------------------------------------------
app.post('/api/reviews', (req, res) => {
  const {
    session_id,
    author_role = 'student',
    clarity,
    pedagogy,
    punctuality,
    usefulness,
    comment = '',
    tags = [],
  } = req.body || {};

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session_id);
  if (!session) {
    return res.status(404).json({ error: 'Séance introuvable.' });
  }

  if (!['student', 'tutor'].includes(author_role)) {
    return res.status(400).json({ error: 'Rôle auteur invalide (student ou tutor).' });
  }

  // Validation des notes (entiers entre 1 et 5)
  const scores = [clarity, pedagogy, punctuality, usefulness].map((v) => Number(v));
  if (scores.some((n) => !Number.isInteger(n) || n < 1 || n > 5)) {
    return res.status(400).json({ error: 'Toutes les notes doivent être des entiers entre 1 et 5.' });
  }

  const cleanComment = String(comment || '').trim().slice(0, 280);
  const cleanTags = Array.isArray(tags)
    ? tags
        .map((t) => String(t).trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const existingReview = db
    .prepare('SELECT id FROM reviews WHERE session_id = ? AND author_role = ?')
    .get(session.id, author_role);

  if (existingReview) {
    return res.status(409).json({ error: 'Tu as déjà noté cette séance.' });
  }

  const overall = round2(scores.reduce((a, b) => a + b, 0) / 4);
  const reviewId = `rev-${nanoid(8)}`;

  const insertTx = db.transaction(() => {
    db.prepare(`
      INSERT INTO reviews (
        id, session_id, student_id, tutor_id, subject_id, author_role,
        clarity, pedagogy, punctuality, usefulness, overall, comment, tags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reviewId,
      session.id,
      session.student_id,
      session.tutor_id,
      session.subject_id,
      author_role,
      scores[0],
      scores[1],
      scores[2],
      scores[3],
      overall,
      cleanComment,
      JSON.stringify(cleanTags)
    );

    if (session.status !== 'completed') {
      db.prepare("UPDATE sessions SET status = 'completed' WHERE id = ?").run(session.id);
    }
  });

  insertTx();

  const created = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId);
  res.status(201).json({
    review: {
      ...created,
      tags: cleanTags,
    },
  });
});

// ---------------------------------------------------------------------------
// GET /api/rankings — Classement par catégorie / matière (moyenne bayésienne)
// ---------------------------------------------------------------------------
app.get('/api/rankings', (req, res) => {
  const { category, subject } = req.query;
  const rankings = getRankings({
    categoryId: category || null,
    subjectId: subject || null,
  });
  res.json({ rankings });
});

// ---------------------------------------------------------------------------
// GET /api/recommendations/student/:id — Blocs 1, 2 et 3
// ---------------------------------------------------------------------------
app.get('/api/recommendations/student/:id', (req, res) => {
  const { subject_id, level, last_session_id } = req.query;
  const result = getStudentRecommendations(req.params.id, {
    subjectId: subject_id || null,
    level: level || null,
    lastSessionId: last_session_id || null,
  });
  res.json(result);
});

// ---------------------------------------------------------------------------
// GET /api/recommendations/tutor/:id — Bloc 4 (Conseils pour le tuteur)
// ---------------------------------------------------------------------------
app.get('/api/recommendations/tutor/:id', (req, res) => {
  const tips = getTutorRecommendations(req.params.id);
  if (!tips) {
    return res.status(404).json({ error: 'Tuteur introuvable.' });
  }
  res.json({ tutor_id: req.params.id, tips });
});

// ---------------------------------------------------------------------------
// GET /api/kpis — Indicateurs clés Lean Canvas (vue fondateurs)
// ---------------------------------------------------------------------------
app.get('/api/kpis', (req, res) => {
  // Séances sur les 30 derniers jours (hors annulées/refusées)
  const monthStats = db
    .prepare(`
      SELECT
        COUNT(*) AS sessions_30d,
        COALESCE(SUM(price), 0) AS gross_revenue_30d,
        COALESCE(SUM(commission), 0) AS commission_30d
      FROM sessions
      WHERE status IN ('confirmed', 'in_progress', 'completed')
        AND datetime(starts_at) >= datetime('now', '-30 days')
    `)
    .get();

  const totalStats = db
    .prepare(`
      SELECT
        COUNT(*) AS total_sessions,
        COALESCE(SUM(price), 0) AS total_gross,
        COALESCE(SUM(commission), 0) AS total_commission
      FROM sessions
      WHERE status IN ('confirmed', 'in_progress', 'completed')
    `)
    .get();

  // Taux de réservation d'une 2e séance (étudiants avec >= 2 séances / étudiants actifs)
  const repeatRow = db
    .prepare(`
      SELECT
        COUNT(*) AS active_students,
        SUM(CASE WHEN cnt >= 2 THEN 1 ELSE 0 END) AS repeat_students
      FROM (
        SELECT student_id, COUNT(*) AS cnt
        FROM sessions
        WHERE status IN ('confirmed', 'in_progress', 'completed')
        GROUP BY student_id
      )
    `)
    .get();

  const activeStudents = repeatRow?.active_students || 0;
  const repeatStudents = repeatRow?.repeat_students || 0;
  const repeatRatePct = activeStudents > 0 ? Math.round((repeatStudents / activeStudents) * 100) : 0;

  // Note moyenne globale (objectif >= 4.5)
  const ratingRow = db
    .prepare("SELECT AVG(overall) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE author_role = 'student'")
    .get();
  const avgRating = ratingRow?.avg_rating ? round2(ratingRow.avg_rating) : 0;

  // Séances par semaine (6 dernières semaines)
  const weeklyRows = db
    .prepare(`
      SELECT
        strftime('%Y-W%W', starts_at) AS week_key,
        MIN(date(starts_at)) AS week_start,
        COUNT(*) AS session_count,
        COALESCE(SUM(commission), 0) AS commission_dt
      FROM sessions
      WHERE status IN ('confirmed', 'in_progress', 'completed')
        AND datetime(starts_at) >= datetime('now', '-42 days')
      GROUP BY strftime('%Y-W%W', starts_at)
      ORDER BY week_key ASC
    `)
    .all();

  // Répartition par catégorie
  const categoryRows = db
    .prepare(`
      SELECT
        cat.name AS category_name,
        cat.color AS category_color,
        COUNT(ses.id) AS session_count,
        COALESCE(SUM(ses.price), 0) AS gross_dt
      FROM categories cat
      LEFT JOIN subjects sub ON sub.category_id = cat.id
      LEFT JOIN sessions ses ON ses.subject_id = sub.id AND ses.status IN ('confirmed', 'in_progress', 'completed')
      GROUP BY cat.id
      ORDER BY session_count DESC
    `)
    .all();

  res.json({
    targets: {
      sessions_monthly: 200,
      repeat_rate_pct: 40,
      avg_rating: 4.5,
      breakeven_clients: 60,
      monthly_costs_dt: 1700,
    },
    current: {
      sessions_30d: monthStats.sessions_30d,
      total_sessions: totalStats.total_sessions,
      repeat_rate_pct: repeatRatePct,
      repeat_students: repeatStudents,
      active_students: activeStudents,
      avg_rating: avgRating,
      review_count: ratingRow?.review_count || 0,
      studymate_commission_30d: round2(monthStats.commission_30d),
      studymate_commission_total: round2(totalStats.total_commission),
      gross_revenue_30d: round2(monthStats.gross_revenue_30d),
    },
    acquired_baseline: {
      signups: 42,
      deposits: 12,
      deposit_unit_dt: 15,
    },
    weekly_sessions: weeklyRows,
    by_category: categoryRows,
  });
});

// Fallback 404 pour /api/*
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint API introuvable.' });
});

app.listen(PORT, () => {
  console.log(`StudyMate démarré sur http://localhost:${PORT}`);
});
