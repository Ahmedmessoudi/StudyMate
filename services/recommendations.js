import db from '../db/database.js';
import { getRankings, getTutorProfileRatings } from './ratings.js';
import { searchAndMatchTutors } from './matching.js';

/**
 * Blocs 1, 2 et 3 des recommandations côté étudiant :
 * 1. « Recommandés pour vous »
 * 2. « Meilleurs de la catégorie »
 * 3. « Prochaine séance conseillée »
 */
export function getStudentRecommendations(studentId, { subjectId = null, level = null, lastSessionId = null } = {}) {
  const student = db.prepare('SELECT * FROM users WHERE id = ?').get(studentId);

  // Récupérer la dernière séance de l'étudiant pour contextualiser les recommandations
  const lastSession = lastSessionId
    ? db
        .prepare(`
          SELECT ses.*, s.name AS subject_name, s.category_id, s.complementary_subject_name,
                 u.name AS tutor_name, r.overall AS student_rating
          FROM sessions ses
          JOIN subjects s ON s.id = ses.subject_id
          JOIN users u ON u.id = ses.tutor_id
          LEFT JOIN reviews r ON r.session_id = ses.id AND r.author_role = 'student'
          WHERE ses.id = ?
        `)
        .get(lastSessionId)
    : db
        .prepare(`
          SELECT ses.*, s.name AS subject_name, s.category_id, s.complementary_subject_name,
                 u.name AS tutor_name, r.overall AS student_rating
          FROM sessions ses
          JOIN subjects s ON s.id = ses.subject_id
          JOIN users u ON u.id = ses.tutor_id
          LEFT JOIN reviews r ON r.session_id = ses.id AND r.author_role = 'student'
          WHERE ses.student_id = ?
          ORDER BY ses.created_at DESC
          LIMIT 1
        `)
        .get(studentId);

  const effectiveSubjectId = subjectId ? Number(subjectId) : lastSession?.subject_id || null;
  const effectiveLevel = level || student?.level || 'L2';

  // Tuteurs déjà bien notés par cet étudiant (>= 4/5)
  const likedTutorRows = db
    .prepare(`
      SELECT tutor_id, MAX(overall) AS best_given, COUNT(*) AS sessions_together
      FROM reviews
      WHERE student_id = ? AND author_role = 'student' AND overall >= 4
      GROUP BY tutor_id
    `)
    .all(studentId);
  const likedMap = new Map(likedTutorRows.map((r) => [r.tutor_id, r]));

  // --- Bloc 1 : Recommandés pour vous ---
  const candidates = searchAndMatchTutors({
    subject: effectiveSubjectId,
    level: effectiveLevel,
    slot: 'now',
  });

  const recommendedForYou = candidates
    .map((t) => {
      const liked = likedMap.get(t.id);
      let personalScore = t.match_score;
      let reason = '';

      if (liked) {
        personalScore += 8;
        reason = `Recommandé car : tu l’as noté ${liked.best_given}/5${t.available_now ? ', disponible maintenant' : ''}`;
      } else if (t.subject_name && t.subject_rating > 0) {
        reason = `Recommandé car : ${t.subject_rating}/5 en ${t.subject_name}${t.available_now ? ', disponible maintenant' : ''}`;
      } else {
        reason = `Recommandé car : réponse en ${t.response_minutes} min, ${t.hourly_rate} DT/h`;
      }

      return {
        ...t,
        personal_score: personalScore,
        reason,
      };
    })
    .sort((a, b) => b.personal_score - a.personal_score)
    .slice(0, 3);

  // --- Bloc 2 : Meilleurs de la catégorie (Top 3 par catégorie selon note ajustée) ---
  const categories = db.prepare('SELECT * FROM categories ORDER BY id').all();
  const bestInCategory = categories.map((cat) => {
    const top3 = getRankings({ categoryId: cat.id })
      .slice(0, 3)
      .map((t) => ({
        ...t,
        reason: `Top ${cat.name} : ${t.bayesian_avg}/5 ajustée (${t.review_count} avis)`,
      }));
    return {
      category_id: cat.id,
      category_name: cat.name,
      category_color: cat.color,
      tutors: top3,
    };
  });

  // --- Bloc 3 : Prochaine séance conseillée ---
  const completedCountRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM sessions WHERE student_id = ? AND status IN ('completed', 'confirmed', 'in_progress')")
    .get(studentId);
  const totalStudentSessions = completedCountRow?.cnt || 0;

  const nextSessionAdvice = [];

  if (lastSession) {
    // 3a. Reprise d'une 2e séance avec le même tuteur si noté >= 4
    if ((lastSession.student_rating || 0) >= 4) {
      nextSessionAdvice.push({
        type: 'repeat_tutor',
        title: `Réserver une 2e séance avec ${lastSession.tutor_name}`,
        reason: `Tu as noté ${lastSession.tutor_name} ${lastSession.student_rating}/5 en ${lastSession.subject_name}. Enchaîner une 2e séance consolide les acquis avant l’examen.`,
        action_label: 'Réserver à nouveau',
        action_url: `/booking.html?tutor=${encodeURIComponent(lastSession.tutor_id)}&subject=${encodeURIComponent(lastSession.subject_id)}`,
      });
    }

    // 3b. Matière complémentaire (ex. Analyse -> Algèbre linéaire, Python -> Algorithmique)
    if (lastSession.complementary_subject_name) {
      const compSubject = db
        .prepare('SELECT * FROM subjects WHERE name = ?')
        .get(lastSession.complementary_subject_name);
      if (compSubject) {
        nextSessionAdvice.push({
          type: 'complementary_subject',
          title: `Découvrir : ${compSubject.name}`,
          reason: `Après ${lastSession.subject_name}, les étudiants révisent souvent ${compSubject.name} pour sécuriser tout le semestre.`,
          action_label: `Voir les tuteurs en ${compSubject.name}`,
          action_url: `/search.html?subject=${encodeURIComponent(compSubject.id)}&level=${encodeURIComponent(effectiveLevel)}`,
        });
      }
    }
  } else {
    // Fallback si nouvel étudiant sans historique
    const defaultSub = db.prepare("SELECT * FROM subjects WHERE name = 'Analyse'").get();
    if (defaultSub) {
      nextSessionAdvice.push({
        type: 'first_session',
        title: `Commencer en ${defaultSub.name}`,
        reason: `Matière la plus demandée en ${effectiveLevel} cette semaine : trouve un tuteur en moins de 10 minutes.`,
        action_label: 'Chercher un tuteur',
        action_url: `/search.html?subject=${encodeURIComponent(defaultSub.id)}&level=${encodeURIComponent(effectiveLevel)}`,
      });
    }
  }

  // 3c. Suggestion Pack 5+1 si l'étudiant a fait >= 2 séances
  if (totalStudentSessions >= 2) {
    nextSessionAdvice.push({
      type: 'pack_5_plus_1',
      title: 'Passer au Pack 5+1 (1 séance offerte)',
      reason: `Tu as déjà ${totalStudentSessions} séances sur StudyMate ! Le pack 5+1 te fait économiser 16 % sur tes prochaines révisions.`,
      action_label: 'Activer le pack 5+1',
      action_url: `/booking.html?pack=1${lastSession ? `&tutor=${encodeURIComponent(lastSession.tutor_id)}&subject=${encodeURIComponent(lastSession.subject_id)}` : ''}`,
    });
  }

  return {
    student: student ? { id: student.id, name: student.name, level: student.level, pack_credits: student.pack_credits } : null,
    recommended_for_you: recommendedForYou,
    best_in_category: bestInCategory,
    next_session_advice: nextSessionAdvice,
  };
}

/**
 * Bloc 4 des recommandations côté tuteur : « Conseils pour le tuteur ».
 * Identifie les critères les plus faibles et les matières où la demande dépasse l'offre.
 */
export function getTutorRecommendations(tutorId) {
  const tutor = db
    .prepare(`
      SELECT u.id, u.name, t.*
      FROM tutors t
      JOIN users u ON u.id = t.user_id
      WHERE t.user_id = ?
    `)
    .get(tutorId);

  if (!tutor) return null;

  const ratings = getTutorProfileRatings(tutorId);
  const { criteria, total_reviews } = ratings.overall;
  const tips = [];

  // 1. Analyse des critères les plus faibles
  if (total_reviews > 0) {
    const criteriaMeta = [
      {
        key: 'punctuality',
        label: 'Ponctualité',
        value: criteria.punctuality,
        advice: 'pense à rejoindre l’appel 2 minutes avant le début de la séance et préviens si tu as un imprévu.',
      },
      {
        key: 'clarity',
        label: 'Clarté des explications',
        value: criteria.clarity,
        advice: 'commence la séance par un résumé du plan en 3 points et utilise le bloc-notes partagé pour les formules clés.',
      },
      {
        key: 'pedagogy',
        label: 'Pédagogie et patience',
        value: criteria.pedagogy,
        advice: 'fais reformuler l’étudiant à mi-séance avec un mini-exercice d’application.',
      },
      {
        key: 'usefulness',
        label: 'Utilité pour l’examen',
        value: criteria.usefulness,
        advice: 'termine les 10 dernières minutes sur un sujet type DS/examen chronométré.',
      },
    ].sort((a, b) => a.value - b.value);

    const weakest = criteriaMeta[0];
    if (weakest.value < 4.5) {
      tips.push({
        type: 'criterion',
        severity: weakest.value < 4.0 ? 'warning' : 'info',
        title: `Améliorer ton score en ${weakest.label} (${weakest.value}/5)`,
        reason: `${weakest.label} ${weakest.value}/5 : ${weakest.advice}`,
      });
    } else {
      tips.push({
        type: 'criterion',
        severity: 'success',
        title: `Excellente régularité (${weakest.label} à ${weakest.value}/5)`,
        reason: 'Tes 4 critères dépassent 4,5/5 ! Continue à partager une fiche récap dans le bloc-notes en fin de séance.',
      });
    }
  } else {
    tips.push({
      type: 'onboarding',
      severity: 'info',
      title: 'Décroche tes 5 premiers avis',
      reason: 'Active « Disponible maintenant » le soir (18h–21h) pour apparaître en tête des recherches de dernière minute.',
    });
  }

  // 2. Matières où la demande dépasse l'offre (ratio séances / tuteurs)
  const demandRows = db
    .prepare(`
      SELECT
        s.id, s.name, c.name AS category_name,
        COUNT(DISTINCT ses.id) AS session_count,
        COUNT(DISTINCT ts.tutor_id) AS tutor_count
      FROM subjects s
      JOIN categories c ON c.id = s.category_id
      LEFT JOIN sessions ses ON ses.subject_id = s.id
      LEFT JOIN tutor_subjects ts ON ts.subject_id = s.id
      GROUP BY s.id
      ORDER BY (CAST(COUNT(DISTINCT ses.id) AS REAL) / MAX(1, COUNT(DISTINCT ts.tutor_id))) DESC
    `)
    .all();

  const tutorSubjectIds = new Set(ratings.by_subject.map((s) => s.subject_id));
  const highDemandOwn = demandRows.find((d) => tutorSubjectIds.has(d.id));
  const highDemandMissing = demandRows.find((d) => !tutorSubjectIds.has(d.id));

  if (highDemandOwn) {
    tips.push({
      type: 'demand_own',
      severity: 'info',
      title: `Forte demande en ${highDemandOwn.name}`,
      reason: `${highDemandOwn.session_count} séances demandées pour ${highDemandOwn.tutor_count} tuteurs actifs en ${highDemandOwn.name}. Ouvre des créneaux de 30–60 min ce week-end.`,
    });
  }

  if (highDemandMissing) {
    tips.push({
      type: 'demand_expand',
      severity: 'info',
      title: `Opportunité : ajoute ${highDemandMissing.name} à ton profil`,
      reason: `Demande élevée (${highDemandMissing.session_count} séances pour ${highDemandMissing.tutor_count} tuteurs). Si tu as validé cette matière, elle peut augmenter tes revenus de 25 %.`,
    });
  }

  // 3. Conseil disponibilité immédiate
  if (!tutor.available_now) {
    tips.push({
      type: 'availability',
      severity: 'warning',
      title: 'Active « Disponible maintenant »',
      reason: 'Les tuteurs disponibles immédiatement gagnent +20 points sur le score de matching et reçoivent 2× plus de réservations express.',
    });
  }

  return tips;
}
