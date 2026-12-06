import db from '../db/database.js';
import { computeBayesianRating, getSubjectGlobalAverages } from './ratings.js';

/**
 * Calcule le taux de retour étudiants d'un tuteur (part des étudiants ayant réservé >= 2 séances).
 */
export function getTutorRepeatRate(tutorId) {
  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS total_students,
        SUM(CASE WHEN cnt >= 2 THEN 1 ELSE 0 END) AS repeat_students
      FROM (
        SELECT student_id, COUNT(*) AS cnt
        FROM sessions
        WHERE tutor_id = ? AND status IN ('confirmed', 'in_progress', 'completed')
        GROUP BY student_id
      )
    `)
    .get(tutorId);

  if (!row || !row.total_students) return 0;
  return row.repeat_students / row.total_students;
}

/**
 * Recherche et trie les tuteurs selon le score de matching (0 à 100) :
 * score = 45 * (note_ajustée_matière / 5)
 *       + 20 * disponibilité_immédiate
 *       + 15 * (1 - min(temps_réponse, 10) / 10)
 *       + 10 * correspondance_niveau
 *       + 10 * taux_retour_étudiants
 */
export function searchAndMatchTutors({
  subject = null,
  level = null,
  mode = null,
  slot = 'now',
  startsAt = null,
} = {}) {
  const { map: globalMap, fallback } = getSubjectGlobalAverages();

  // Résoudre l'id de la matière si un nom ou un id est fourni
  let subjectRow = null;
  if (subject) {
    if (/^\d+$/.test(String(subject))) {
      subjectRow = db.prepare('SELECT * FROM subjects WHERE id = ?').get(Number(subject));
    } else {
      subjectRow = db.prepare('SELECT * FROM subjects WHERE LOWER(name) = LOWER(?)').get(String(subject));
    }
  }

  let query = `
    SELECT DISTINCT
      u.id, u.name, u.avatar_color,
      t.studies_level, t.hourly_rate, t.verified, t.available_now,
      t.response_minutes, t.bio, t.levels_covered, t.modes
    FROM tutors t
    JOIN users u ON u.id = t.user_id
  `;
  const params = [];

  if (subjectRow) {
    query += ' JOIN tutor_subjects ts ON ts.tutor_id = t.user_id WHERE ts.subject_id = ?';
    params.push(subjectRow.id);
  }

  const tutors = db.prepare(query).all(...params);

  // Filtrer par mode si demandé (ex: 'online' ou 'in_person')
  const filtered = tutors.filter((t) => {
    if (mode && !t.modes.split(',').includes(mode)) {
      return false;
    }
    return true;
  });

  // Vérifier si le créneau demandé correspond aux disponibilités hebdomadaires
  let requestedWeekday = null;
  let requestedTime = null;
  if (slot !== 'now' && startsAt) {
    const dt = new Date(startsAt);
    if (!Number.isNaN(dt.getTime())) {
      requestedWeekday = dt.getDay();
      requestedTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
  }

  const availStmt = db.prepare('SELECT weekday, start_time, end_time FROM availabilities WHERE tutor_id = ?');
  const subStmt = db.prepare(`
    SELECT s.id, s.name, c.name AS category_name, c.color AS category_color
    FROM tutor_subjects ts
    JOIN subjects s ON s.id = ts.subject_id
    JOIN categories c ON c.id = s.category_id
    WHERE ts.tutor_id = ?
  `);

  const results = filtered.map((t) => {
    // 1. Note ajustée dans la matière demandée (ou moyenne globale du tuteur si pas de matière)
    let ratingRow;
    let C = fallback;
    if (subjectRow) {
      ratingRow = db
        .prepare(`
          SELECT COUNT(*) AS v, AVG(overall) AS R
          FROM reviews
          WHERE tutor_id = ? AND subject_id = ? AND author_role = 'student'
        `)
        .get(t.user_id || t.id, subjectRow.id);
      C = globalMap.get(subjectRow.id) ?? fallback;
    } else {
      ratingRow = db
        .prepare(`
          SELECT COUNT(*) AS v, AVG(overall) AS R
          FROM reviews
          WHERE tutor_id = ? AND author_role = 'student'
        `)
        .get(t.id);
    }

    const reviewCount = ratingRow?.v || 0;
    const rawRating = ratingRow?.R ? Math.round(ratingRow.R * 100) / 100 : 0;
    const adjustedRating = computeBayesianRating(rawRating, reviewCount, C);

    // 2. Disponibilité immédiate ou créneau
    let availabilityFactor = 0;
    if (slot === 'now') {
      availabilityFactor = t.available_now ? 1 : 0.15;
    } else if (requestedWeekday !== null && requestedTime) {
      const avails = availStmt.all(t.id);
      const matchesSlot = avails.some(
        (a) => a.weekday === requestedWeekday && requestedTime >= a.start_time && requestedTime <= a.end_time
      );
      availabilityFactor = matchesSlot ? 1 : t.available_now ? 0.6 : 0.3;
    } else {
      availabilityFactor = t.available_now ? 1 : 0.65;
    }

    // 3. Temps de réponse (capped à 10 min)
    const responseFactor = 1 - Math.min(Number(t.response_minutes) || 10, 10) / 10;

    // 4. Correspondance niveau (L1 / L2 / L3)
    const levelsList = t.levels_covered.split(',');
    const levelMatch = !level || levelsList.includes(level) ? 1 : 0;

    // 5. Taux de retour étudiants
    const repeatRate = getTutorRepeatRate(t.id);

    const scoreRaw =
      45 * (adjustedRating / 5) +
      20 * availabilityFactor +
      15 * responseFactor +
      10 * levelMatch +
      10 * repeatRate;

    const matchScore = Math.max(0, Math.min(100, Math.round(scoreRaw)));

    return {
      id: t.id,
      name: t.name,
      avatar_color: t.avatar_color,
      studies_level: t.studies_level,
      hourly_rate: t.hourly_rate,
      verified: Boolean(t.verified),
      available_now: Boolean(t.available_now),
      response_minutes: t.response_minutes,
      bio: t.bio,
      levels_covered: levelsList,
      modes: t.modes.split(','),
      subjects: subStmt.all(t.id),
      subject_id: subjectRow ? subjectRow.id : null,
      subject_name: subjectRow ? subjectRow.name : null,
      subject_rating: rawRating,
      subject_bayesian_rating: adjustedRating,
      subject_review_count: reviewCount,
      repeat_rate: Math.round(repeatRate * 100),
      match_score: matchScore,
      match_breakdown: {
        rating_pts: Math.round(45 * (adjustedRating / 5)),
        availability_pts: Math.round(20 * availabilityFactor),
        response_pts: Math.round(15 * responseFactor),
        level_pts: Math.round(10 * levelMatch),
        repeat_pts: Math.round(10 * repeatRate),
      },
    };
  });

  // Si un créneau "maintenant" est strictement demandé, on privilégie d'abord les scores les plus hauts
  return results.sort((a, b) => b.match_score - a.match_score || b.subject_bayesian_rating - a.subject_bayesian_rating);
}
