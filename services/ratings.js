import db from '../db/database.js';

const BAYESIAN_M = 5;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Calcule la moyenne bayésienne d'un tuteur dans une matière :
 * note_ajustée = (v / (v + m)) * R + (m / (v + m)) * C
 */
export function computeBayesianRating(rawAvg, reviewCount, globalSubjectAvg, m = BAYESIAN_M) {
  if (!reviewCount || reviewCount <= 0) return 0;
  const v = Number(reviewCount);
  const R = Number(rawAvg);
  const C = Number(globalSubjectAvg) || 4.2;
  return round2((v / (v + m)) * R + (m / (v + m)) * C);
}

/**
 * Retourne la moyenne globale C par matière (avis étudiants uniquement).
 */
export function getSubjectGlobalAverages() {
  const globalRow = db
    .prepare("SELECT AVG(overall) AS avg_all FROM reviews WHERE author_role = 'student'")
    .get();
  const fallback = globalRow?.avg_all ? Number(globalRow.avg_all) : 4.2;

  const rows = db
    .prepare(`
      SELECT s.id AS subject_id, AVG(r.overall) AS avg_score, COUNT(r.id) AS cnt
      FROM subjects s
      LEFT JOIN reviews r ON r.subject_id = s.id AND r.author_role = 'student'
      GROUP BY s.id
    `)
    .all();

  const map = new Map();
  for (const row of rows) {
    map.set(row.subject_id, row.avg_score ? round2(row.avg_score) : round2(fallback));
  }
  return { map, fallback: round2(fallback) };
}

/**
 * Retourne la note brute, bayésienne et le nombre d'avis d'un tuteur pour une matière donnée.
 */
export function getTutorSubjectRating(tutorId, subjectId) {
  const { map, fallback } = getSubjectGlobalAverages();
  const row = db
    .prepare(`
      SELECT COUNT(*) AS v, AVG(overall) AS R
      FROM reviews
      WHERE tutor_id = ? AND subject_id = ? AND author_role = 'student'
    `)
    .get(tutorId, subjectId);

  const v = row?.v || 0;
  const R = row?.R ? round2(row.R) : 0;
  const C = map.get(Number(subjectId)) ?? fallback;
  const bayesian = computeBayesianRating(R, v, C);

  return {
    review_count: v,
    raw_avg: R,
    bayesian_avg: bayesian,
    global_subject_avg: C,
  };
}

/**
 * Agrégation complète des notes d'un tuteur (global, par matière, par catégorie, critères et derniers avis).
 */
export function getTutorProfileRatings(tutorId) {
  const { map: globalMap, fallback } = getSubjectGlobalAverages();

  const overallRow = db
    .prepare(`
      SELECT
        COUNT(*) AS total_reviews,
        AVG(overall) AS raw_avg,
        AVG(clarity) AS avg_clarity,
        AVG(pedagogy) AS avg_pedagogy,
        AVG(punctuality) AS avg_punctuality,
        AVG(usefulness) AS avg_usefulness
      FROM reviews
      WHERE tutor_id = ? AND author_role = 'student'
    `)
    .get(tutorId);

  // Répartition 5★ à 1★ (arrondie à l'étoile la plus proche)
  const distRows = db
    .prepare(`
      SELECT CAST(ROUND(overall) AS INTEGER) AS star, COUNT(*) AS cnt
      FROM reviews
      WHERE tutor_id = ? AND author_role = 'student'
      GROUP BY CAST(ROUND(overall) AS INTEGER)
    `)
    .all(tutorId);

  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const d of distRows) {
    const s = Math.min(5, Math.max(1, d.star));
    distribution[s] = (distribution[s] || 0) + d.cnt;
  }

  // Par matière enseignée par ce tuteur
  const subjectRows = db
    .prepare(`
      SELECT
        s.id AS subject_id,
        s.name AS subject_name,
        c.id AS category_id,
        c.name AS category_name,
        c.color AS category_color,
        COUNT(r.id) AS review_count,
        AVG(r.overall) AS raw_avg
      FROM tutor_subjects ts
      JOIN subjects s ON s.id = ts.subject_id
      JOIN categories c ON c.id = s.category_id
      LEFT JOIN reviews r
        ON r.tutor_id = ts.tutor_id AND r.subject_id = ts.subject_id AND r.author_role = 'student'
      WHERE ts.tutor_id = ?
      GROUP BY s.id
      ORDER BY review_count DESC, raw_avg DESC
    `)
    .all(tutorId);

  const bySubject = subjectRows.map((row) => {
    const C = globalMap.get(row.subject_id) ?? fallback;
    const raw = row.raw_avg ? round2(row.raw_avg) : 0;
    return {
      subject_id: row.subject_id,
      subject_name: row.subject_name,
      category_id: row.category_id,
      category_name: row.category_name,
      category_color: row.category_color,
      review_count: row.review_count,
      raw_avg: raw,
      bayesian_avg: computeBayesianRating(raw, row.review_count, C),
      global_subject_avg: C,
    };
  });

  // Par catégorie
  const catRows = db
    .prepare(`
      SELECT
        c.id AS category_id,
        c.name AS category_name,
        c.color AS category_color,
        COUNT(r.id) AS review_count,
        AVG(r.overall) AS raw_avg
      FROM categories c
      JOIN subjects s ON s.category_id = c.id
      JOIN tutor_subjects ts ON ts.subject_id = s.id AND ts.tutor_id = ?
      LEFT JOIN reviews r
        ON r.tutor_id = ts.tutor_id AND r.subject_id = s.id AND r.author_role = 'student'
      GROUP BY c.id
      ORDER BY review_count DESC
    `)
    .all(tutorId);

  const byCategory = catRows.map((c) => ({
    category_id: c.category_id,
    category_name: c.category_name,
    category_color: c.category_color,
    review_count: c.review_count,
    raw_avg: c.raw_avg ? round2(c.raw_avg) : 0,
  }));

  // Derniers avis
  const reviewsRaw = db
    .prepare(`
      SELECT
        r.id, r.overall, r.clarity, r.pedagogy, r.punctuality, r.usefulness,
        r.comment, r.tags, r.created_at,
        u.id AS student_id, u.name AS student_name, u.level AS student_level, u.avatar_color AS student_avatar_color,
        s.name AS subject_name, c.name AS category_name, c.color AS category_color
      FROM reviews r
      JOIN users u ON u.id = r.student_id
      JOIN subjects s ON s.id = r.subject_id
      JOIN categories c ON c.id = s.category_id
      WHERE r.tutor_id = ? AND r.author_role = 'student'
      ORDER BY r.created_at DESC
      LIMIT 20
    `)
    .all(tutorId);

  const recentReviews = reviewsRaw.map((rev) => {
    let parsedTags = [];
    try {
      parsedTags = JSON.parse(rev.tags || '[]');
    } catch {
      parsedTags = [];
    }
    return { ...rev, tags: parsedTags };
  });

  return {
    overall: {
      total_reviews: overallRow?.total_reviews || 0,
      raw_avg: overallRow?.raw_avg ? round2(overallRow.raw_avg) : 0,
      criteria: {
        clarity: overallRow?.avg_clarity ? round2(overallRow.avg_clarity) : 0,
        pedagogy: overallRow?.avg_pedagogy ? round2(overallRow.avg_pedagogy) : 0,
        punctuality: overallRow?.avg_punctuality ? round2(overallRow.avg_punctuality) : 0,
        usefulness: overallRow?.avg_usefulness ? round2(overallRow.avg_usefulness) : 0,
      },
      distribution,
    },
    by_subject: bySubject,
    by_category: byCategory,
    recent_reviews: recentReviews,
  };
}

/**
 * Classement des tuteurs filtrable par catégorie et/ou matière, trié par moyenne bayésienne.
 */
export function getRankings({ categoryId = null, subjectId = null } = {}) {
  const { map: globalMap, fallback } = getSubjectGlobalAverages();

  if (subjectId) {
    const rows = db
      .prepare(`
        SELECT
          u.id, u.name, u.avatar_color,
          t.studies_level, t.hourly_rate, t.verified, t.available_now, t.response_minutes,
          s.id AS subject_id, s.name AS subject_name,
          c.id AS category_id, c.name AS category_name, c.color AS category_color,
          COUNT(r.id) AS review_count,
          AVG(r.overall) AS raw_avg
        FROM tutors t
        JOIN users u ON u.id = t.user_id
        JOIN tutor_subjects ts ON ts.tutor_id = t.user_id
        JOIN subjects s ON s.id = ts.subject_id
        JOIN categories c ON c.id = s.category_id
        LEFT JOIN reviews r
          ON r.tutor_id = t.user_id AND r.subject_id = s.id AND r.author_role = 'student'
        WHERE s.id = ?
        GROUP BY t.user_id, s.id
      `)
      .all(Number(subjectId));

    const C = globalMap.get(Number(subjectId)) ?? fallback;
    return rows
      .map((row) => {
        const raw = row.raw_avg ? round2(row.raw_avg) : 0;
        const bayesian = computeBayesianRating(raw, row.review_count, C);
        return {
          ...row,
          raw_avg: raw,
          bayesian_avg: bayesian,
          global_avg: C,
        };
      })
      .sort((a, b) => b.bayesian_avg - a.bayesian_avg || b.review_count - a.review_count || b.raw_avg - a.raw_avg);
  }

  // Classement par catégorie ou global (agrégé sur les matières de la catégorie)
  const params = [];
  let whereCat = '';
  if (categoryId) {
    whereCat = 'WHERE c.id = ?';
    params.push(Number(categoryId));
  }

  const rows = db
    .prepare(`
      SELECT
        u.id, u.name, u.avatar_color,
        t.studies_level, t.hourly_rate, t.verified, t.available_now, t.response_minutes,
        COUNT(r.id) AS review_count,
        AVG(r.overall) AS raw_avg
      FROM tutors t
      JOIN users u ON u.id = t.user_id
      JOIN tutor_subjects ts ON ts.tutor_id = t.user_id
      JOIN subjects s ON s.id = ts.subject_id
      JOIN categories c ON c.id = s.category_id
      LEFT JOIN reviews r
        ON r.tutor_id = t.user_id AND r.subject_id = s.id AND r.author_role = 'student'
      ${whereCat}
      GROUP BY t.user_id
    `)
    .all(...params);

  // Moyenne globale C sur le périmètre (catégorie ou plateforme)
  const scopeAvgRow = categoryId
    ? db
        .prepare(`
          SELECT AVG(r.overall) AS avg_scope
          FROM reviews r
          JOIN subjects s ON s.id = r.subject_id
          WHERE s.category_id = ? AND r.author_role = 'student'
        `)
        .get(Number(categoryId))
    : db.prepare("SELECT AVG(overall) AS avg_scope FROM reviews WHERE author_role = 'student'").get();

  const C = scopeAvgRow?.avg_scope ? round2(scopeAvgRow.avg_scope) : fallback;

  // Récupérer les matières de chaque tuteur pour l'affichage
  const subStmt = db.prepare(`
    SELECT s.id, s.name, c.name AS category_name, c.color AS category_color
    FROM tutor_subjects ts
    JOIN subjects s ON s.id = ts.subject_id
    JOIN categories c ON c.id = s.category_id
    WHERE ts.tutor_id = ?
  `);

  return rows
    .map((row) => {
      const raw = row.raw_avg ? round2(row.raw_avg) : 0;
      const bayesian = computeBayesianRating(raw, row.review_count, C);
      return {
        ...row,
        raw_avg: raw,
        bayesian_avg: bayesian,
        global_avg: C,
        subjects: subStmt.all(row.id),
      };
    })
    .sort((a, b) => b.bayesian_avg - a.bayesian_avg || b.review_count - a.review_count || b.raw_avg - a.raw_avg);
}
