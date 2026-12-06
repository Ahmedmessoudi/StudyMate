# PROMPT : Générer le prototype de l'application StudyMate

> Copie tout ce document dans l'outil de génération de code de ton choix (Claude, Claude Code, ChatGPT, Cursor, etc.).

---

## 1. Rôle

Tu es un développeur full-stack senior et un designer UI/UX. Tu dois générer un **prototype fonctionnel, complet et prêt à lancer** de l'application web **StudyMate**, en respectant strictement les consignes ci-dessous. Fournis **tous les fichiers en entier** (pas de « … », pas de code tronqué), avec l'arborescence et les commandes pour lancer le projet.

## 2. Contexte du projet

**StudyMate** est une plateforme EdTech tunisienne de **soutien scolaire entre étudiants** (« le Uber du soutien scolaire entre étudiants »).

- **Problème principal** : trouver une aide fiable, rapide et peu chère juste avant un examen. Le cours particulier coûte 80 à 130 DT/h, avec des horaires fixes et aucun suivi.
- **Proposition de valeur** : un tuteur étudiant qualifié en moins de 10 minutes, à moitié prix.
- **Clients (côté demande)** : étudiants de licence (L1 à L3) en maths, comptabilité, programmation. Ils décident, réservent et paient eux-mêmes (ou via leurs parents).
- **Tuteurs (côté offre)** : étudiants de master et doctorants en quête de revenu complémentaire, validés sur relevés de notes.
- **Séances** : 30 à 60 minutes, **en ligne (appel) ou en présentiel**, dès 25 DT/h.
- **Modèle économique** : commission de 20 % par séance (ex. 6 DT sur 30 DT, 24 DT pour le tuteur) ; Premium 30 DT/mois (séances prioritaires et fiches de révision) ; packs 5+1 (5 séances achetées, 1 offerte) ; parrainage (1re séance offerte pour parrain et filleul).
- **Indicateurs clés** : 200 séances/mois à 3 mois, 40 % de réservation d'une 2e séance, note moyenne ≥ 4,5/5. Déjà acquis : 42 inscrits, 12 acomptes de 15 DT.

## 3. Objectif du prototype

Une application **simple et démontrable en 3 minutes** qui présente la marche de la solution, de bout en bout :

**Choisir → Réserver → Appeler → Noter → Recevoir des recommandations**

Ce n'est pas un produit final : le paiement est **simulé**, l'authentification est **simplifiée**, mais le parcours doit être réaliste et fluide.

## 4. Fonctionnalités à implémenter

### 4.1 Page d'accueil (landing)
- Hero avec la proposition de valeur : « Un tuteur étudiant qualifié en moins de 10 minutes, à moitié prix. »
- Comparatif de prix : cours particulier 80 à 130 DT/h contre StudyMate dès 25 DT/h.
- Les 3 étapes : Choisir, Réserver, Progresser.
- Chiffres clés animés (42 inscrits, 12 acomptes, note moyenne 4,5/5).
- Boutons d'appel à l'action : « Trouver un tuteur » et « Devenir tuteur ».

### 4.2 Connexion simplifiée (démo)
- Choix du rôle : **Étudiant** ou **Tuteur**, sélection d'un profil de démonstration (pas de vrai mot de passe).
- Le rôle choisi est conservé dans `localStorage`.

### 4.3 Recherche et matching (côté étudiant)
- Formulaire : **catégorie → matière → niveau (L1/L2/L3) → créneau** (« maintenant » ou date/heure) → mode (en ligne / présentiel).
- Liste de tuteurs triés par **score de matching** (voir 6.3), avec : photo (avatar généré), nom, niveau d'études, note moyenne **dans la matière demandée**, nombre d'avis, prix/h, badge « Disponible maintenant » (réponse < 10 min), badge « Vérifié (relevé de notes) ».
- Bouton « Réserver ».

### 4.4 Réservation et paiement simulé
- Récapitulatif : tuteur, matière, durée (30 / 45 / 60 min), mode, prix total.
- Détail de la répartition : **20 % StudyMate / 80 % tuteur**, plus ~3 % de frais de paiement en ligne affichés à titre indicatif.
- Options : code de parrainage, pack 5+1.
- Bouton « Payer dans l'application » : paiement **simulé** (animation + confirmation).
- Création de la séance au statut `confirmée`.

### 4.5 **Appel entre étudiants (call)**
- Page « Salle de séance » accessible depuis la séance confirmée (bouton « Rejoindre l'appel »).
- **Appel vidéo/audio en temps réel** entre l'étudiant et le tuteur, intégré dans la page :
  - Utiliser **Jitsi Meet via l'IFrame API** (`https://meet.jit.si/external_api.js`), avec un nom de salle unique et non devinable par séance, ex. `studymate-<sessionId>-<random>`.
  - Aucune installation côté serveur et aucun serveur de signalisation à écrire.
- Autour de l'appel, afficher :
  - un **minuteur de séance** (compte à rebours selon la durée réservée, alerte à 5 minutes de la fin) ;
  - un panneau « Infos séance » (matière, tuteur/étudiant, niveau) ;
  - un **bloc-notes partagé simple** (textarea sauvegardé côté serveur, polling toutes les 5 s) ;
  - un bouton « Terminer la séance » qui ferme l'appel, passe la séance à `terminée` et redirige vers la page de notation.
- Si la séance est en présentiel : afficher à la place le lieu de rendez-vous (champ texte) et un minuteur.
- Gérer les états : « En attente de l'autre participant », « En cours », « Terminée ».

### 4.6 **Notation (rating) par catégorie et par matière**
Après chaque séance, l'étudiant note le tuteur ; le tuteur peut aussi noter l'étudiant (ponctualité, préparation).

**Taxonomie (seed) :**

| Catégorie | Matières |
|---|---|
| Mathématiques | Analyse, Algèbre linéaire, Probabilités et statistiques |
| Comptabilité | Comptabilité générale, Comptabilité analytique, Fiscalité |
| Programmation | Python, Algorithmique, SQL et bases de données |

**Critères notés de 1 à 5 étoiles (sur chaque séance) :**
1. Clarté des explications
2. Pédagogie et patience
3. Ponctualité
4. Utilité pour l'examen (efficacité)

Plus : **note globale** (moyenne des critères), **commentaire** (optionnel, 280 caractères) et **tags** (ex. « Très clair », « Bon avant un examen », « À l'heure »).

**Agrégation à afficher :**
- Sur le profil du tuteur : note moyenne **par matière** et **par catégorie**, répartition 1 à 5 étoiles, nombre d'avis, et derniers avis.
- Page « Classements » : meilleurs tuteurs par catégorie et par matière (filtrable).
- Pour éviter qu'un tuteur à 1 seul avis soit en tête, utiliser une **moyenne bayésienne** :
  `note_ajustée = (v / (v + m)) * R + (m / (v + m)) * C` avec `R` = moyenne du tuteur dans la matière, `v` = nombre d'avis, `m` = 5 (seuil), `C` = moyenne globale de la matière.

### 4.7 **Recommandations**
Implémenter ces 4 blocs de recommandations, calculés côté backend à partir des notes et de l'historique :

1. **« Recommandés pour vous »** (étudiant) : meilleurs tuteurs selon la matière et le niveau recherchés, l'historique de l'étudiant (tuteurs déjà bien notés par lui) et les disponibilités.
2. **« Meilleurs de la catégorie »** : top 3 tuteurs par catégorie selon la note ajustée.
3. **« Prochaine séance conseillée »** (après notation) : suggérer une matière complémentaire (ex. après Analyse → Algèbre linéaire ; après Python → Algorithmique), un pack 5+1 si l'étudiant a fait 2 séances, ou la réservation d'une 2e séance avec le même tuteur s'il l'a noté ≥ 4. Objectif métier : atteindre 40 % de réservations d'une 2e séance.
4. **« Conseils pour le tuteur »** (côté tuteur) : à partir de ses critères les plus faibles (ex. « Ponctualité 3,6/5 : pensez à rejoindre l'appel 2 minutes avant »), et les matières où la demande dépasse l'offre.

Chaque recommandation affiche une **raison courte** (« Recommandé car : 4,9/5 en Analyse, disponible maintenant »).

### 4.8 Espace tuteur
- Tableau de bord : revenus du mois (80 % après commission), séances à venir, séances terminées, note moyenne par matière.
- Gestion des disponibilités : grille simple jour/créneau à cocher, bouton « Disponible maintenant ».
- Acceptation ou refus d'une demande de séance.
- Blocs « Conseils pour le tuteur » (voir 4.7).

### 4.9 Tableau de bord « Indicateurs clés » (vue fondateurs)
Page admin simple qui reprend les **3 indicateurs du Lean Canvas** avec jauge de progression vers l'objectif :
- Séances/mois (objectif 200).
- Taux de 2e séance (objectif 40 %).
- Note moyenne (objectif ≥ 4,5).

Plus : revenu StudyMate (commission 20 %), nombre de clients actifs (seuil de rentabilité ≈ 60 clients/200 séances pour ≈ 1 700 DT de coûts mensuels), et un graphique des séances par semaine.

## 5. Stack technique (simple et légère)

Choisis volontairement **peu de dépendances** : le prototype doit démarrer avec `npm install && npm start`.

| Couche | Technologie | Pourquoi |
|---|---|---|
| Frontend | **HTML5 + CSS3 (variables CSS) + JavaScript vanilla (ES modules)**. Option : **Alpine.js** (CDN, 15 Ko) pour la réactivité | Aucun build, aucune étape de compilation |
| Icônes | **Lucide** (CDN, SVG) | Légères et cohérentes |
| Graphiques | **Chart.js** (CDN) | Uniquement pour le tableau de bord |
| Backend | **Node.js 18+ avec Express** | Minimal, très répandu |
| Base de données | **SQLite via `better-sqlite3`** (fichier local) | Aucune installation de serveur, seed automatique au démarrage |
| Appel vidéo | **Jitsi Meet IFrame API** (CDN) | Appel temps réel sans serveur de signalisation |
| Données temps réel | **Polling simple** (`fetch` toutes les 5 s) | Pas de WebSocket nécessaire |

**Dépendances npm autorisées uniquement :** `express`, `better-sqlite3`, `cors`, `nanoid`. Pas de framework frontend lourd (React, Angular, etc.), pas d'ORM, pas de TypeScript.

### Arborescence attendue
```
studymate/
├── package.json
├── README.md
├── server.js                 # Express + routes API + service des fichiers statiques
├── db/
│   ├── schema.sql            # Tables
│   ├── seed.js               # Données de démo (tuteurs, étudiants, avis, séances)
│   └── database.js           # Connexion SQLite
├── services/
│   ├── matching.js           # Score de matching
│   ├── ratings.js            # Agrégation et moyenne bayésienne
│   └── recommendations.js    # Les 4 blocs de recommandations
└── public/
    ├── index.html            # Landing
    ├── search.html           # Recherche et matching
    ├── booking.html          # Réservation et paiement simulé
    ├── call.html             # Salle de séance (appel)
    ├── rating.html           # Notation
    ├── tutor.html            # Profil tuteur (notes par matière)
    ├── rankings.html         # Classements par catégorie/matière
    ├── tutor-dashboard.html  # Espace tuteur
    ├── admin.html            # Indicateurs clés
    ├── css/
    │   ├── tokens.css        # Variables (palette, typographie, espacements)
    │   ├── base.css          # Reset et styles de base
    │   └── components.css    # Boutons, cartes, badges, formulaires, étoiles…
    └── js/
        ├── api.js            # Fonctions fetch
        ├── ui.js             # Composants UI réutilisables (étoiles, toasts, modales)
        └── pages/*.js        # Un script par page
```

### Schéma de base de données (minimum)
- `users(id, name, role, level, avatar_color, created_at)`
- `tutors(user_id, studies_level, hourly_rate, verified, available_now, response_minutes, bio)`
- `categories(id, name)` · `subjects(id, category_id, name)`
- `tutor_subjects(tutor_id, subject_id)`
- `availabilities(tutor_id, weekday, start_time, end_time)`
- `sessions(id, student_id, tutor_id, subject_id, mode, duration_min, price, commission, status, room_name, notes, starts_at, created_at)`
- `reviews(id, session_id, student_id, tutor_id, subject_id, clarity, pedagogy, punctuality, usefulness, overall, comment, tags, created_at)`
- `payments(id, session_id, amount, commission, tutor_amount, status)`

### Endpoints API (REST/JSON)
```
GET  /api/categories                       # catégories et matières
GET  /api/tutors?subject=&level=&mode=     # tuteurs triés par score de matching
GET  /api/tutors/:id                       # profil, notes par matière et catégorie, avis
POST /api/sessions                         # créer une réservation (paiement simulé)
GET  /api/sessions/:id                     # détail (room_name, statut, notes)
PATCH /api/sessions/:id                    # statut, notes partagées
POST /api/reviews                          # noter une séance
GET  /api/rankings?category=&subject=      # classement (note ajustée)
GET  /api/recommendations/student/:id      # blocs 1, 2 et 3
GET  /api/recommendations/tutor/:id        # bloc 4
GET  /api/kpis                             # indicateurs du Lean Canvas
```

## 6. Logique métier

### 6.1 Commission
`commission = round(price * 0.20, 2)` ; `tutor_amount = price - commission`.
Prix de séance = `hourly_rate * durée / 60`.

### 6.2 Appel
Le nom de salle Jitsi est généré à la création de la séance, stocké dans `sessions.room_name`, et seuls les deux participants voient le bouton « Rejoindre ». Utiliser `displayName` (nom de l'utilisateur), désactiver l'écran de pré-jointure inutile et masquer la marque Jitsi dans les options de l'interface quand c'est possible.

### 6.3 Score de matching (0 à 100)
```
score = 45 * (note_ajustée_matière / 5)
      + 20 * disponibilité_immédiate        (1 si disponible maintenant, sinon selon créneau)
      + 15 * (1 - min(temps_réponse, 10) / 10)
      + 10 * correspondance_niveau          (1 si le tuteur couvre le niveau demandé)
      + 10 * taux_retour_étudiants          (part des étudiants qui reprennent une 2e séance)
```
Afficher le score sous forme de badge « Match 92 % ».

### 6.4 Données de démonstration (seed)
- 8 à 10 tuteurs avec des prénoms tunisiens réalistes, 2 à 3 matières chacun, tarifs entre 25 et 45 DT/h, notes variées (certains avec peu d'avis pour montrer la moyenne bayésienne).
- 5 étudiants de démonstration (L1 à L3).
- 60 à 80 avis répartis sur les matières, avec commentaires et tags crédibles.
- Quelques séances à venir, terminées et en cours.

## 7. Design system

### 7.1 Direction artistique
Style **EdTech professionnel, moderne, rassurant et jeune** : beaucoup d'espace blanc, cartes arrondies, ombres douces, une couleur principale forte et un accent chaleureux. Inspiration : Linear, Notion, Duolingo (pour la douceur). Pas de dégradés criards, pas de surcharge d'animations.

### 7.2 Palette (à déclarer dans `tokens.css` en variables CSS)

| Rôle | Nom | Hex |
|---|---|---|
| Primaire | Indigo 600 | `#4F46E5` |
| Primaire (survol) | Indigo 700 | `#4338CA` |
| Primaire (fond léger) | Indigo 50 | `#EEF2FF` |
| Secondaire / accent | Teal 500 | `#14B8A6` |
| Accent (fond léger) | Teal 50 | `#F0FDFA` |
| Étoiles / notes | Amber 400 | `#FBBF24` |
| Succès | Green 600 | `#16A34A` |
| Alerte | Orange 500 | `#F97316` |
| Erreur | Red 600 | `#DC2626` |
| Fond de page | Slate 50 | `#F8FAFC` |
| Surface (cartes) | Blanc | `#FFFFFF` |
| Bordure | Slate 200 | `#E2E8F0` |
| Texte principal | Slate 900 | `#0F172A` |
| Texte secondaire | Slate 500 | `#64748B` |
| Barre de navigation sombre / footer | Slate 900 | `#0F172A` |

Couleurs par catégorie (pastilles et badges) :
- Mathématiques : `#6366F1` (indigo)
- Comptabilité : `#0EA5E9` (bleu ciel)
- Programmation : `#10B981` (émeraude)

Respecter un **contraste WCAG AA** minimum pour tous les textes.

### 7.3 Typographie
- Police : **Inter** (Google Fonts, poids 400, 500, 600, 700), repli : `system-ui, -apple-system, "Segoe UI", sans-serif`.
- Échelle : H1 40/48 px (700) · H2 30/38 px (700) · H3 22/30 px (600) · corps 16/24 px (400) · petit texte 14/20 px · légende 12/16 px.
- Chiffres clés en `font-variant-numeric: tabular-nums`.

### 7.4 Espacements, formes et effets
- Grille d'espacement de **8 px** (4, 8, 12, 16, 24, 32, 48, 64).
- Rayons : 8 px (champs et boutons), 16 px (cartes), 999 px (badges et avatars).
- Ombres : `--shadow-sm: 0 1px 2px rgba(15,23,42,.06)` · `--shadow-md: 0 4px 12px rgba(15,23,42,.08)` · `--shadow-lg: 0 12px 32px rgba(15,23,42,.12)`.
- Transitions : `150ms ease` (survols), `250ms ease` (ouverture de modales).
- Largeur max du contenu : 1120 px, centré.

### 7.5 Composants à styliser
- **Boutons** : primaire (indigo plein), secondaire (contour indigo), accent (teal), fantôme ; état `:hover`, `:focus-visible` (anneau indigo 3 px), `:disabled`.
- **Cartes tuteur** : avatar, nom, badges (Vérifié, Disponible maintenant, Match %), étoiles, prix, bouton Réserver.
- **Étoiles de notation** : composant interactif accessible au clavier (radio cachés) et version lecture seule avec demi-étoiles.
- **Barres de répartition** des notes (5★ à 1★).
- **Badges** : pilules colorées par catégorie.
- **Champs de formulaire** : labels visibles, erreurs inline, sélecteurs stylisés.
- **Toasts** de confirmation, **modales** simples, **skeletons** de chargement.
- **Barre de navigation** collante (logo StudyMate, liens, sélecteur de rôle/profil de démo).
- **Salle d'appel** : écran sombre (`#0F172A`), vidéo centrale arrondie, panneau latéral clair, minuteur bien visible.

### 7.6 Responsive et accessibilité
- **Mobile first** (la cible est étudiante : usage mobile dominant), points de rupture 640 / 1024 px.
- Navigation basse sur mobile pour les écrans clés.
- Attributs ARIA, ordre de tabulation logique, `alt` sur les images, respect de `prefers-reduced-motion`.

### 7.7 Identité
Logo textuel « **StudyMate** » (« Study » en indigo 700, « Mate » en teal 500) avec une icône de bulle de dialogue + chapeau de diplômé (SVG inline simple). Ton de voix : **tutoiement, clair, encourageant**. Interface en **français**, devise **DT**.

## 8. Exigences de qualité

- Code **propre, commenté en français** aux endroits clés, fonctions courtes, noms explicites.
- Requêtes SQL **paramétrées** (aucune concaténation) et échappement du contenu des avis/notes pour éviter les XSS.
- Validation des entrées côté serveur (notes entre 1 et 5, durée ∈ {30, 45, 60}, etc.).
- Messages d'erreur clairs et états vides soignés (« Aucun tuteur disponible : essaie un autre créneau »).
- Aucun secret en dur ; port configurable via `PORT` (défaut 3000).
- Un **README.md** avec : prérequis, installation, lancement, comptes de démo, scénario de démonstration en 3 minutes, limites connues du prototype.

## 9. Scénario de démonstration à rendre possible

1. Sur la landing, cliquer sur « Trouver un tuteur ».
2. Choisir Mathématiques → Analyse → L2 → « Maintenant » → En ligne.
3. Voir la liste triée avec les scores de matching et les notes **dans la matière Analyse**.
4. Réserver avec un tuteur et payer (simulation) : voir la répartition 20 % / 80 %.
5. Ouvrir la salle de séance : appel Jitsi, minuteur et bloc-notes partagé.
6. Terminer la séance, puis noter selon 4 critères, avec un commentaire et des tags.
7. Voir les **recommandations** (prochaine séance conseillée, pack 5+1).
8. Basculer en rôle tuteur : revenus, avis reçus et conseils d'amélioration.
9. Ouvrir la page Indicateurs clés : séances, taux de 2e séance, note moyenne.

## 10. Format de sortie attendu

1. Un bref résumé des choix techniques (5 lignes maximum).
2. L'arborescence finale.
3. **Le contenu complet de chaque fichier**, dans l'ordre : `package.json`, `db/*`, `services/*`, `server.js`, `public/css/*`, `public/js/*`, pages HTML.
4. Les commandes de lancement :
   ```bash
   npm install
   npm start
   # puis ouvrir http://localhost:3000
   ```
5. La liste des éléments simulés ou simplifiés, pour la transparence lors de la présentation.

**Ne pose pas de questions : fais des hypothèses raisonnables, indique-les, et livre le prototype complet.**
