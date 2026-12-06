import db, { initSchema } from './database.js';
import { nanoid } from 'nanoid';

/**
 * Génère une date ISO relative à maintenant (en jours et heures).
 */
function relativeDate(daysOffset, hour = 16, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/**
 * Remplit la base SQLite avec des données de démonstration réalistes (Tunisie)
 * si la base est vide (ou si force = true).
 */
export function seedDatabase({ force = false } = {}) {
  initSchema();

  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (!force && existingUsers.cnt > 0) {
    return { seeded: false, reason: 'already_populated' };
  }

  const runSeed = db.transaction(() => {
    if (force) {
      db.exec(`
        DELETE FROM payments;
        DELETE FROM reviews;
        DELETE FROM sessions;
        DELETE FROM availabilities;
        DELETE FROM tutor_subjects;
        DELETE FROM tutors;
        DELETE FROM subjects;
        DELETE FROM categories;
        DELETE FROM users;
      `);
    }

    // 1. Catégories et matières (taxonomie officielle du prototype)
    const insertCat = db.prepare('INSERT INTO categories (name, slug, color) VALUES (?, ?, ?)');
    const catMathsId = insertCat.run('Mathématiques', 'mathematiques', '#6366F1').lastInsertRowid;
    const catComptaId = insertCat.run('Comptabilité', 'comptabilite', '#0EA5E9').lastInsertRowid;
    const catProgId = insertCat.run('Programmation', 'programmation', '#10B981').lastInsertRowid;

    const insertSubject = db.prepare(
      'INSERT INTO subjects (category_id, name, complementary_subject_name) VALUES (?, ?, ?)'
    );

    const subjectIds = {
      analyse: Number(insertSubject.run(catMathsId, 'Analyse', 'Algèbre linéaire').lastInsertRowid),
      algebre: Number(insertSubject.run(catMathsId, 'Algèbre linéaire', 'Probabilités et statistiques').lastInsertRowid),
      probas: Number(insertSubject.run(catMathsId, 'Probabilités et statistiques', 'Analyse').lastInsertRowid),
      comptaGen: Number(insertSubject.run(catComptaId, 'Comptabilité générale', 'Comptabilité analytique').lastInsertRowid),
      comptaAna: Number(insertSubject.run(catComptaId, 'Comptabilité analytique', 'Fiscalité').lastInsertRowid),
      fiscalite: Number(insertSubject.run(catComptaId, 'Fiscalité', 'Comptabilité générale').lastInsertRowid),
      python: Number(insertSubject.run(catProgId, 'Python', 'Algorithmique').lastInsertRowid),
      algo: Number(insertSubject.run(catProgId, 'Algorithmique', 'SQL et bases de données').lastInsertRowid),
      sql: Number(insertSubject.run(catProgId, 'SQL et bases de données', 'Python').lastInsertRowid),
    };

    // 2. Étudiants de démonstration (5 étudiants L1 à L3)
    const insertUser = db.prepare(`
      INSERT INTO users (id, name, role, level, avatar_color, pack_credits, referral_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const students = [
      { id: 'stu-lina', name: 'Lina Ayari', level: 'L2', color: '#4F46E5', credits: 0, ref: 'LINA25' },
      { id: 'stu-youssef', name: 'Youssef Miled', level: 'L1', color: '#0EA5E9', credits: 1, ref: 'YOUSSEF10' },
      { id: 'stu-mariem', name: 'Mariem Oueslati', level: 'L3', color: '#10B981', credits: 2, ref: 'MARIEM30' },
      { id: 'stu-karim', name: 'Karim Belhaj', level: 'L2', color: '#F97316', credits: 0, ref: 'KARIM20' },
      { id: 'stu-ons', name: 'Ons Chebbi', level: 'L1', color: '#8B5CF6', credits: 0, ref: 'ONS15' },
    ];

    for (const s of students) {
      insertUser.run(s.id, s.name, 'student', s.level, s.color, s.credits, s.ref, relativeDate(-45));
    }

    // 3. Tuteurs de démonstration (9 tuteurs M1/M2/Doctorants avec profils variés)
    const insertTutor = db.prepare(`
      INSERT INTO tutors (user_id, studies_level, hourly_rate, verified, available_now, response_minutes, bio, levels_covered, modes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTutorSub = db.prepare('INSERT INTO tutor_subjects (tutor_id, subject_id) VALUES (?, ?)');
    const insertAvail = db.prepare(
      'INSERT INTO availabilities (tutor_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)'
    );

    const tutors = [
      {
        id: 'tut-yasmine',
        name: 'Yasmine Ben Salah',
        studies_level: 'M2 Mathématiques Appliquées (FST)',
        hourly_rate: 30,
        verified: 1,
        available_now: 1,
        response_minutes: 3,
        color: '#4F46E5',
        bio: 'Major de promotion en licence, j’aide les L1-L3 à maîtriser les séries, intégrales et espaces vectoriels avec des fiches d’annales corrigées.',
        levels_covered: 'L1,L2,L3',
        modes: 'online,in_person',
        subjects: [subjectIds.analyse, subjectIds.algebre, subjectIds.probas],
      },
      {
        id: 'tut-mehdi',
        name: 'Mehdi Trabelsi',
        studies_level: 'Doctorant Informatique (ENSI)',
        hourly_rate: 35,
        verified: 1,
        available_now: 1,
        response_minutes: 4,
        color: '#10B981',
        bio: 'Assistant vacataire et doctorant en IA. Séances orientées pratique sur Python, structures de données, complexité et requêtes SQL.',
        levels_covered: 'L1,L2,L3',
        modes: 'online,in_person',
        subjects: [subjectIds.python, subjectIds.algo, subjectIds.sql],
      },
      {
        id: 'tut-sarra',
        name: 'Sarra Gharbi',
        studies_level: 'M2 Expertise Comptable (ISCAE)',
        hourly_rate: 30,
        verified: 1,
        available_now: 1,
        response_minutes: 5,
        color: '#0EA5E9',
        bio: 'Préparation aux DS et examens de comptabilité générale, coûts complets et TVA tunisienne. Méthode pas-à-pas sur cas réels.',
        levels_covered: 'L1,L2,L3',
        modes: 'online,in_person',
        subjects: [subjectIds.comptaGen, subjectIds.comptaAna, subjectIds.fiscalite],
      },
      {
        id: 'tut-aziz',
        name: 'Aziz Jaziri',
        studies_level: 'M1 Data Science (INSAT)',
        hourly_rate: 25,
        verified: 1,
        available_now: 1,
        response_minutes: 6,
        color: '#6366F1',
        bio: 'Pédagogue et patient, j’explique l’analyse et l’algorithmique simplement pour débloquer tes TD avant le partiel.',
        levels_covered: 'L1,L2',
        modes: 'online',
        subjects: [subjectIds.analyse, subjectIds.python, subjectIds.algo],
      },
      {
        id: 'tut-nourhene',
        name: 'Nourhene Mansouri',
        studies_level: 'M2 Finance & Contrôle (IHEC Carthage)',
        hourly_rate: 40,
        verified: 1,
        available_now: 0,
        response_minutes: 7,
        color: '#0284C7',
        bio: 'Spécialiste des bilans, écritures d’inventaire et liasses fiscales. 100 % focus sur les sujets d’examens IHEC et FSEG.',
        levels_covered: 'L2,L3',
        modes: 'online,in_person',
        subjects: [subjectIds.comptaAna, subjectIds.fiscalite],
      },
      {
        id: 'tut-skander',
        name: 'Skander Bouazizi',
        studies_level: 'M1 Génie Logiciel (ESPRIT)',
        hourly_rate: 28,
        verified: 1,
        available_now: 1,
        response_minutes: 8,
        color: '#14B8A6',
        bio: 'Développeur et tuteur pair-à-pair : débogage en direct, modélisation Merise/UML et requêtes SQL avancées.',
        levels_covered: 'L1,L2,L3',
        modes: 'online',
        subjects: [subjectIds.sql, subjectIds.python],
      },
      {
        id: 'tut-ines',
        name: 'Ines Khelifi',
        studies_level: 'Doctorante Statistique (IPEIT / FST)',
        hourly_rate: 45,
        verified: 1,
        available_now: 0,
        response_minutes: 9,
        color: '#8B5CF6',
        bio: 'Ancienne prépa, je t’aide à structurer tes démonstrations en analyse, lois de probabilité et tests d’hypothèses.',
        levels_covered: 'L1,L2,L3',
        modes: 'online,in_person',
        subjects: [subjectIds.probas, subjectIds.analyse, subjectIds.algebre],
      },
      {
        id: 'tut-rami',
        name: 'Rami Chaabane',
        studies_level: 'M1 Mathématiques (FSM Monastir)',
        hourly_rate: 25,
        verified: 0,
        available_now: 1,
        response_minutes: 5,
        color: '#F59E0B',
        bio: 'Nouveau sur StudyMate ! Je propose des révisions express de dernière minute en analyse et algèbre à tarif étudiant.',
        levels_covered: 'L1,L2',
        modes: 'online',
        subjects: [subjectIds.analyse, subjectIds.algebre],
      },
      {
        id: 'tut-amira',
        name: 'Amira Haddad',
        studies_level: 'M2 Comptabilité & Audit (FSEG Tunis)',
        hourly_rate: 32,
        verified: 1,
        available_now: 0,
        response_minutes: 6,
        color: '#EC4899',
        bio: 'Relevés validés avec mention Très Bien. Accompagnement clair pour comprendre les amortissements et la comptabilité analytique.',
        levels_covered: 'L1,L2',
        modes: 'online,in_person',
        subjects: [subjectIds.comptaGen, subjectIds.comptaAna],
      },
    ];

    for (const t of tutors) {
      insertUser.run(t.id, t.name, 'tutor', t.studies_level, t.color, 0, null, relativeDate(-60));
      insertTutor.run(
        t.id,
        t.studies_level,
        t.hourly_rate,
        t.verified,
        t.available_now,
        t.response_minutes,
        t.bio,
        t.levels_covered,
        t.modes
      );
      for (const sid of t.subjects) {
        insertTutorSub.run(t.id, sid);
      }
      // Créneaux hebdomadaires par défaut (lundi à samedi)
      for (const wd of [1, 2, 3, 4, 5, 6]) {
        insertAvail.run(t.id, wd, '14:00', '18:00');
        insertAvail.run(t.id, wd, '18:00', '21:00');
      }
    }

    // 4. Séances passées, en cours et à venir (~36 séances sur 5 semaines)
    const insertSession = db.prepare(`
      INSERT INTO sessions (
        id, student_id, tutor_id, subject_id, mode, duration_min,
        price, commission, status, room_name, notes, meeting_place,
        student_joined, tutor_joined, starts_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertPayment = db.prepare(`
      INSERT INTO payments (id, session_id, amount, commission, tutor_amount, online_fee_estimate, discount_type, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertReview = db.prepare(`
      INSERT INTO reviews (
        id, session_id, student_id, tutor_id, subject_id, author_role,
        clarity, pedagogy, punctuality, usefulness, overall, comment, tags, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const reviewSeeds = [
      // Yasmine (beaucoup d'avis excellents -> top bayésien en Analyse & Algèbre)
      { tut: 'tut-yasmine', stu: 'stu-lina', sub: subjectIds.analyse, days: -28, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Explications limpides sur les séries numériques, j’ai validé mon DS !', tags: ['Très clair', 'Bon avant un examen', 'À l\'heure'] },
      { tut: 'tut-yasmine', stu: 'stu-karim', sub: subjectIds.analyse, days: -24, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Méthode super efficace pour les intégrales généralisées.', tags: ['Très clair', 'Exercices ciblés'] },
      { tut: 'tut-yasmine', stu: 'stu-youssef', sub: subjectIds.analyse, days: -20, dur: 45, c: 5, p: 5, po: 4, u: 5, com: 'Patiente et structurée, fiches récap envoyées dans le bloc-notes.', tags: ['Patient', 'Bon avant un examen'] },
      { tut: 'tut-yasmine', stu: 'stu-mariem', sub: subjectIds.analyse, days: -15, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Meilleure tutrice de maths sur la plateforme.', tags: ['Très clair', 'À l\'heure'] },
      { tut: 'tut-yasmine', stu: 'stu-ons', sub: subjectIds.analyse, days: -11, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'On a refait tout le TD en 1h, top !', tags: ['Exercices ciblés', 'À l\'heure'] },
      { tut: 'tut-yasmine', stu: 'stu-lina', sub: subjectIds.analyse, days: -6, dur: 60, c: 5, p: 5, po: 5, u: 5, com: '2e séance avec Yasmine : toujours aussi claire avant l’examen.', tags: ['Très clair', 'Bon avant un examen'] },
      { tut: 'tut-yasmine', stu: 'stu-karim', sub: subjectIds.algebre, days: -18, dur: 60, c: 5, p: 5, po: 5, u: 4, com: 'Diagonalisation enfin comprise en 45 min.', tags: ['Très clair', 'Méthode efficace'] },
      { tut: 'tut-yasmine', stu: 'stu-mariem', sub: subjectIds.algebre, days: -9, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Très bons réflexes pour les matrices.', tags: ['Bon avant un examen'] },
      { tut: 'tut-yasmine', stu: 'stu-ons', sub: subjectIds.probas, days: -4, dur: 45, c: 4, p: 5, po: 5, u: 5, com: 'Clair sur les variables aléatoires continues.', tags: ['Patient', 'À l\'heure'] },

      // Rami (1 seul avis 5.0 en Analyse -> démontre la moyenne bayésienne qui le place sous Yasmine !)
      { tut: 'tut-rami', stu: 'stu-youssef', sub: subjectIds.analyse, days: -3, dur: 30, c: 5, p: 5, po: 5, u: 5, com: 'Rapide et sympa pour un blocage ponctuel.', tags: ['Très clair', 'À l\'heure'] },

      // Aziz (plusieurs avis en Analyse & Python, avec une ponctualité légèrement plus faible pour montrer les conseils tuteur)
      { tut: 'tut-aziz', stu: 'stu-karim', sub: subjectIds.analyse, days: -25, dur: 60, c: 5, p: 5, po: 3, u: 4, com: 'Très bonnes explications, arrivé avec 6 minutes de retard.', tags: ['Très clair', 'Patient'] },
      { tut: 'tut-aziz', stu: 'stu-ons', sub: subjectIds.analyse, days: -19, dur: 45, c: 4, p: 5, po: 4, u: 4, com: 'Aide précieuse sur les développements limités.', tags: ['Patient', 'Exercices ciblés'] },
      { tut: 'tut-aziz', stu: 'stu-youssef', sub: subjectIds.analyse, days: -12, dur: 60, c: 4, p: 4, po: 3, u: 5, com: 'Super utile pour l’examen, petit retard au démarrage.', tags: ['Bon avant un examen'] },
      { tut: 'tut-aziz', stu: 'stu-lina', sub: subjectIds.python, days: -14, dur: 60, c: 5, p: 5, po: 4, u: 4, com: 'M’a débloquée sur les dictionnaires et fichiers JSON.', tags: ['Patient', 'Très clair'] },
      { tut: 'tut-aziz', stu: 'stu-karim', sub: subjectIds.algo, days: -5, dur: 45, c: 4, p: 5, po: 3, u: 4, com: 'Récursivité bien expliquée.', tags: ['Patient'] },

      // Ines (excellente en Probas et Analyse)
      { tut: 'tut-ines', stu: 'stu-mariem', sub: subjectIds.probas, days: -26, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Rigueur impeccable sur les estimateurs et tests.', tags: ['Très clair', 'Bon avant un examen'] },
      { tut: 'tut-ines', stu: 'stu-lina', sub: subjectIds.probas, days: -17, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Exercices types d’examen très bien choisis.', tags: ['Exercices ciblés', 'À l\'heure'] },
      { tut: 'tut-ines', stu: 'stu-mariem', sub: subjectIds.probas, days: -7, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Toujours au top, 2e séance parfaite.', tags: ['Très clair', 'Bon avant un examen'] },
      { tut: 'tut-ines', stu: 'stu-karim', sub: subjectIds.analyse, days: -21, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Niveau prépa, va droit au but.', tags: ['Méthode efficace', 'À l\'heure'] },
      { tut: 'tut-ines', stu: 'stu-ons', sub: subjectIds.algebre, days: -10, dur: 60, c: 4, p: 4, po: 5, u: 5, com: 'Bon rappel sur les applications linéaires.', tags: ['À l\'heure'] },

      // Mehdi (top Programmation : Python, Algo, SQL)
      { tut: 'tut-mehdi', stu: 'stu-youssef', sub: subjectIds.python, days: -27, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'On a codé ensemble tout le TP, super pédagogique !', tags: ['Très clair', 'Patient', 'À l\'heure'] },
      { tut: 'tut-mehdi', stu: 'stu-lina', sub: subjectIds.python, days: -22, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Programmation orientée objet devenue évidente.', tags: ['Très clair', 'Méthode efficace'] },
      { tut: 'tut-mehdi', stu: 'stu-karim', sub: subjectIds.python, days: -16, dur: 45, c: 5, p: 5, po: 4, u: 5, com: 'Très efficace avant le TP noté.', tags: ['Bon avant un examen'] },
      { tut: 'tut-mehdi', stu: 'stu-mariem', sub: subjectIds.python, days: -8, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Explications claires et astuces de débogage.', tags: ['Très clair', 'À l\'heure'] },
      { tut: 'tut-mehdi', stu: 'stu-youssef', sub: subjectIds.python, days: -3, dur: 60, c: 5, p: 5, po: 5, u: 5, com: '2e séance pour préparer le projet final, parfait.', tags: ['Patient', 'Bon avant un examen'] },
      { tut: 'tut-mehdi', stu: 'stu-ons', sub: subjectIds.algo, days: -19, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Arbres binaires et tri rapide expliqués avec schémas.', tags: ['Très clair', 'Exercices ciblés'] },
      { tut: 'tut-mehdi', stu: 'stu-karim', sub: subjectIds.algo, days: -11, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Complexité asymptotique enfin comprise.', tags: ['Bon avant un examen', 'À l\'heure'] },
      { tut: 'tut-mehdi', stu: 'stu-mariem', sub: subjectIds.sql, days: -6, dur: 45, c: 5, p: 5, po: 5, u: 4, com: 'Jointures multiples et sous-requêtes maîtrisées.', tags: ['Très clair'] },

      // Skander (SQL & Python)
      { tut: 'tut-skander', stu: 'stu-karim', sub: subjectIds.sql, days: -23, dur: 60, c: 5, p: 5, po: 4, u: 5, com: 'Super cas pratique sur GROUP BY et HAVING.', tags: ['Exercices ciblés', 'Patient'] },
      { tut: 'tut-skander', stu: 'stu-lina', sub: subjectIds.sql, days: -13, dur: 45, c: 4, p: 5, po: 4, u: 5, com: 'M’a aidée à corriger mon schéma relationnel.', tags: ['Patient', 'Bon avant un examen'] },
      { tut: 'tut-skander', stu: 'stu-ons', sub: subjectIds.sql, days: -5, dur: 60, c: 5, p: 4, po: 5, u: 4, com: 'Rapide et concret.', tags: ['À l\'heure'] },
      { tut: 'tut-skander', stu: 'stu-youssef', sub: subjectIds.python, days: -9, dur: 30, c: 4, p: 4, po: 4, u: 4, com: 'Bon dépannage sur les boucles.', tags: ['Patient'] },

      // Sarra (top Comptabilité générale, analytique, fiscalité)
      { tut: 'tut-sarra', stu: 'stu-ons', sub: subjectIds.comptaGen, days: -26, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Écritures comptables et TVA expliquées sans stress.', tags: ['Très clair', 'Patient', 'À l\'heure'] },
      { tut: 'tut-sarra', stu: 'stu-lina', sub: subjectIds.comptaGen, days: -20, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'J’ai eu 16/20 à mon DS de compta !', tags: ['Bon avant un examen', 'Très clair'] },
      { tut: 'tut-sarra', stu: 'stu-mariem', sub: subjectIds.comptaGen, days: -14, dur: 60, c: 5, p: 5, po: 5, u: 4, com: 'Très bonne pédagogie sur le bilan.', tags: ['Patient', 'À l\'heure'] },
      { tut: 'tut-sarra', stu: 'stu-ons', sub: subjectIds.comptaGen, days: -7, dur: 60, c: 5, p: 5, po: 5, u: 5, com: '2e séance avant le partiel, merci Sarra !', tags: ['Bon avant un examen'] },
      { tut: 'tut-sarra', stu: 'stu-karim', sub: subjectIds.comptaAna, days: -17, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Tableau de répartition des charges indirectes nickel.', tags: ['Méthode efficace', 'À l\'heure'] },
      { tut: 'tut-sarra', stu: 'stu-mariem', sub: subjectIds.fiscalite, days: -4, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Calcul de l’IS et retenues à la source très clairs.', tags: ['Très clair', 'Bon avant un examen'] },

      // Nourhene (Compta analytique & Fiscalité)
      { tut: 'tut-nourhene', stu: 'stu-mariem', sub: subjectIds.fiscalite, days: -24, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Maîtrise parfaite de la fiscalité tunisienne.', tags: ['Bon avant un examen', 'À l\'heure'] },
      { tut: 'tut-nourhene', stu: 'stu-karim', sub: subjectIds.fiscalite, days: -15, dur: 60, c: 4, p: 4, po: 5, u: 5, com: 'Sujets d’examen corrigés point par point.', tags: ['Exercices ciblés'] },
      { tut: 'tut-nourhene', stu: 'stu-lina', sub: subjectIds.comptaAna, days: -8, dur: 45, c: 5, p: 4, po: 4, u: 5, com: 'Seuil de rentabilité clair et rapide.', tags: ['Méthode efficace'] },

      // Amira (Compta générale & analytique)
      { tut: 'tut-amira', stu: 'stu-youssef', sub: subjectIds.comptaGen, days: -22, dur: 60, c: 4, p: 5, po: 4, u: 4, com: 'Très douce et encourageante pour les débutants L1.', tags: ['Patient'] },
      { tut: 'tut-amira', stu: 'stu-ons', sub: subjectIds.comptaGen, days: -12, dur: 45, c: 5, p: 4, po: 5, u: 4, com: 'Amortissements dégressifs bien expliqués.', tags: ['Très clair', 'À l\'heure'] },
      { tut: 'tut-amira', stu: 'stu-karim', sub: subjectIds.comptaAna, days: -6, dur: 60, c: 4, p: 5, po: 4, u: 5, com: 'Bonne révision de la méthode ABC.', tags: ['Patient', 'Exercices ciblés'] },
    ];

    // Ajouter encore ~22 avis synthétiques crédibles pour atteindre ~66 avis variés
    const extraReviews = [
      { tut: 'tut-yasmine', stu: 'stu-youssef', sub: subjectIds.algebre, days: -25, dur: 45, c: 5, p: 5, po: 5, u: 5, com: 'Espaces vectoriels expliqués avec des exemples visuels.', tags: ['Très clair'] },
      { tut: 'tut-yasmine', stu: 'stu-lina', sub: subjectIds.algebre, days: -16, dur: 60, c: 5, p: 5, po: 4, u: 5, com: 'Parfait pour préparer le partiel d’algèbre.', tags: ['Bon avant un examen'] },
      { tut: 'tut-yasmine', stu: 'stu-karim', sub: subjectIds.probas, days: -14, dur: 60, c: 4, p: 5, po: 5, u: 5, com: 'Loi normale et théorème central limite bien posés.', tags: ['Patient', 'À l\'heure'] },
      { tut: 'tut-mehdi', stu: 'stu-lina', sub: subjectIds.algo, days: -23, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Programmation dynamique enfin claire !', tags: ['Très clair', 'Bon avant un examen'] },
      { tut: 'tut-mehdi', stu: 'stu-youssef', sub: subjectIds.algo, days: -14, dur: 45, c: 5, p: 4, po: 5, u: 5, com: 'Bon rythme, exercices progressifs.', tags: ['Exercices ciblés'] },
      { tut: 'tut-mehdi', stu: 'stu-karim', sub: subjectIds.sql, days: -20, dur: 60, c: 5, p: 5, po: 4, u: 5, com: 'Normalisation 1NF/2NF/3NF super nette.', tags: ['Très clair'] },
      { tut: 'tut-sarra', stu: 'stu-karim', sub: subjectIds.comptaGen, days: -21, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Rapprochement bancaire maîtrisé en une séance.', tags: ['Méthode efficace', 'À l\'heure'] },
      { tut: 'tut-sarra', stu: 'stu-youssef', sub: subjectIds.comptaAna, days: -13, dur: 45, c: 4, p: 5, po: 5, u: 5, com: 'Coûts marginaux très bien expliqués.', tags: ['Patient'] },
      { tut: 'tut-sarra', stu: 'stu-lina', sub: subjectIds.fiscalite, days: -10, dur: 60, c: 5, p: 5, po: 4, u: 5, com: 'Déclaration mensuelle expliquée simplement.', tags: ['Très clair'] },
      { tut: 'tut-aziz', stu: 'stu-youssef', sub: subjectIds.python, days: -21, dur: 45, c: 4, p: 5, po: 3, u: 4, com: 'Patience infinie pour revoir les bases, un peu en retard.', tags: ['Patient'] },
      { tut: 'tut-aziz', stu: 'stu-ons', sub: subjectIds.python, days: -8, dur: 60, c: 5, p: 4, po: 4, u: 4, com: 'Manipulation de listes et boucles imbriquées OK.', tags: ['Exercices ciblés'] },
      { tut: 'tut-aziz', stu: 'stu-mariem', sub: subjectIds.algo, days: -17, dur: 60, c: 4, p: 4, po: 3, u: 5, com: 'Bon sur les graphes, connexion démarrée tard.', tags: ['Bon avant un examen'] },
      { tut: 'tut-skander', stu: 'stu-mariem', sub: subjectIds.sql, days: -18, dur: 60, c: 5, p: 4, po: 4, u: 5, com: 'Triggers et vues SQL bien illustrés.', tags: ['Exercices ciblés'] },
      { tut: 'tut-skander', stu: 'stu-karim', sub: subjectIds.python, days: -12, dur: 45, c: 4, p: 5, po: 4, u: 4, com: 'Aide pratique pour mon mini-projet Flask.', tags: ['Patient'] },
      { tut: 'tut-ines', stu: 'stu-lina', sub: subjectIds.analyse, days: -15, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Séries de Fourier et convergence normale très claires.', tags: ['Très clair', 'À l\'heure'] },
      { tut: 'tut-ines', stu: 'stu-youssef', sub: subjectIds.algebre, days: -19, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Réduction des endomorphismes sans faute.', tags: ['Bon avant un examen'] },
      { tut: 'tut-ines', stu: 'stu-karim', sub: subjectIds.probas, days: -2, dur: 60, c: 5, p: 5, po: 5, u: 5, com: 'Parfait pour la dernière ligne droite avant l’exam.', tags: ['Bon avant un examen', 'À l\'heure'] },
      { tut: 'tut-nourhene', stu: 'stu-ons', sub: subjectIds.comptaAna, days: -16, dur: 60, c: 5, p: 4, po: 5, u: 5, com: 'Méthode des sections homogènes maîtrisée.', tags: ['Méthode efficace'] },
      { tut: 'tut-nourhene', stu: 'stu-mariem', sub: subjectIds.comptaAna, days: -5, dur: 60, c: 5, p: 5, po: 5, u: 5, com: '2e séance très productive sur les écarts sur coûts.', tags: ['Bon avant un examen', 'À l\'heure'] },
      { tut: 'tut-amira', stu: 'stu-lina', sub: subjectIds.comptaGen, days: -18, dur: 60, c: 4, p: 5, po: 4, u: 4, com: 'Provisions et régularisations bien revues.', tags: ['Patient'] },
      { tut: 'tut-amira', stu: 'stu-mariem', sub: subjectIds.comptaAna, days: -9, dur: 45, c: 4, p: 4, po: 5, u: 5, com: 'Clair et structuré.', tags: ['À l\'heure'] },
      { tut: 'tut-rami', stu: 'stu-ons', sub: subjectIds.algebre, days: -2, dur: 45, c: 5, p: 4, po: 5, u: 4, com: 'Très bon calcul matriciel pour le prix !', tags: ['Très clair'] },
    ];

    const allCompleted = [...reviewSeeds, ...extraReviews];
    const tutorRateMap = Object.fromEntries(tutors.map((t) => [t.id, t.hourly_rate]));

    for (let i = 0; i < allCompleted.length; i++) {
      const r = allCompleted[i];
      const sessionId = `ses-seed-${String(i + 1).padStart(3, '0')}`;
      const rate = tutorRateMap[r.tut];
      const price = Math.round((rate * r.dur) / 60 * 100) / 100;
      const commission = Math.round(price * 0.2 * 100) / 100;
      const tutorAmount = Math.round((price - commission) * 100) / 100;
      const startsAt = relativeDate(r.days, 15 + (i % 4), 0);
      const roomName = `studymate-${sessionId}-${nanoid(6)}`;

      insertSession.run(
        sessionId,
        r.stu,
        r.tut,
        r.sub,
        i % 4 === 0 ? 'in_person' : 'online',
        r.dur,
        price,
        commission,
        'completed',
        roomName,
        'Plan de révision : exercices d’annales + points clés du cours.',
        i % 4 === 0 ? 'Bibliothèque universitaire El Manar' : '',
        1,
        1,
        startsAt,
        startsAt
      );

      insertPayment.run(
        `pay-seed-${String(i + 1).padStart(3, '0')}`,
        sessionId,
        price,
        commission,
        tutorAmount,
        Math.round(price * 0.03 * 100) / 100,
        'none',
        'paid',
        startsAt
      );

      const overall = Math.round(((r.c + r.p + r.po + r.u) / 4) * 100) / 100;
      insertReview.run(
        `rev-seed-${String(i + 1).padStart(3, '0')}`,
        sessionId,
        r.stu,
        r.tut,
        r.sub,
        'student',
        r.c,
        r.p,
        r.po,
        r.u,
        overall,
        r.com,
        JSON.stringify(r.tags),
        startsAt
      );
    }

    // 5. Quelques séances actives (confirmée, en cours, en attente) pour la démo immédiate
    const activeSessions = [
      {
        id: 'ses-live-demo',
        stu: 'stu-lina',
        tut: 'tut-yasmine',
        sub: subjectIds.analyse,
        mode: 'online',
        dur: 60,
        status: 'confirmed',
        days: 0,
        hour: 18,
        notes: 'Objectif : revoir les critères de convergence des séries de Bertrand et 2 exercices d’examen 2025.',
        place: '',
        sJoined: 0,
        tJoined: 0,
      },
      {
        id: 'ses-inprogress-demo',
        stu: 'stu-youssef',
        tut: 'tut-mehdi',
        sub: subjectIds.python,
        mode: 'online',
        dur: 45,
        status: 'in_progress',
        days: 0,
        hour: 17,
        notes: 'Exercice en cours : récursivité et lecture CSV en Python.\nTODO: tester les cas limites sur liste vide.',
        place: '',
        sJoined: 1,
        tJoined: 1,
      },
      {
        id: 'ses-pending-demo',
        stu: 'stu-karim',
        tut: 'tut-yasmine',
        sub: subjectIds.algebre,
        mode: 'in_person',
        dur: 60,
        status: 'pending',
        days: 1,
        hour: 15,
        notes: 'Demande de séance sur la réduction de Jordan avant le DS de vendredi.',
        place: 'Campus FST — Salle de travail B2',
        sJoined: 0,
        tJoined: 0,
      },
      {
        id: 'ses-upcoming-compta',
        stu: 'stu-ons',
        tut: 'tut-sarra',
        mode: 'online',
        sub: subjectIds.comptaGen,
        dur: 45,
        status: 'confirmed',
        days: 1,
        hour: 19,
        notes: 'Préparation écritures d’inventaire et provisions.',
        place: '',
        sJoined: 0,
        tJoined: 0,
      },
    ];

    for (const s of activeSessions) {
      const rate = tutorRateMap[s.tut];
      const price = Math.round((rate * s.dur) / 60 * 100) / 100;
      const commission = Math.round(price * 0.2 * 100) / 100;
      const tutorAmount = Math.round((price - commission) * 100) / 100;
      const startsAt = relativeDate(s.days, s.hour, 0);

      insertSession.run(
        s.id,
        s.stu,
        s.tut,
        s.sub,
        s.mode,
        s.dur,
        price,
        commission,
        s.status,
        `studymate-${s.id}-${nanoid(6)}`,
        s.notes,
        s.place,
        s.sJoined,
        s.tJoined,
        startsAt,
        relativeDate(0, 12, 0)
      );

      insertPayment.run(
        `pay-${s.id}`,
        s.id,
        price,
        commission,
        tutorAmount,
        Math.round(price * 0.03 * 100) / 100,
        'none',
        'paid',
        relativeDate(0, 12, 0)
      );
    }
  });

  runSeed();
  return { seeded: true };
}

// Exécution directe via `npm run seed`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  const force = process.argv.includes('--force');
  const res = seedDatabase({ force });
  console.log('Seed StudyMate:', res);
}
