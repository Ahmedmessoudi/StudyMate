# StudyMate — Plateforme EdTech de soutien scolaire entre étudiants (Tunisie)

> **« Le Uber du soutien scolaire entre étudiants »** : un tuteur étudiant qualifié en moins de 10 minutes, à moitié prix.

---

## 1. Idée générale de l'application

### Le problème
En Tunisie, trouver une aide fiable, rapide et abordable juste avant un DS ou un examen universitaire reste difficile : les cours particuliers classiques coûtent **80 à 130 DT/h**, imposent des horaires rigides et n'offrent aucun suivi.

### La solution StudyMate
**StudyMate** met en relation instantanée :
- **Côté demande (Étudiants L1 à L3)** : des étudiants en **Mathématiques**, **Comptabilité** et **Programmation** qui réservent et paient des séances ciblées de **30, 45 ou 60 minutes**, en ligne (appel vidéo intégré) ou en présentiel, **dès 25 DT/h**.
- **Côté offre (Tuteurs Master & Doctorants)** : des étudiants avancés, **vérifiés sur relevés de notes**, qui génèrent un revenu complémentaire flexible.

### Modèle économique et traction pilote
- **Commission plateforme** : **20 %** par séance (ex. sur 30 DT : 6 DT pour StudyMate, 24 DT pour le tuteur ; frais indicatifs de paiement en ligne ~3 %).
- **Fidélisation** : **Pack 5+1** (5 séances achetées = 1 séance offerte) et **parrainage** (1re séance offerte via code promo, ex. `BIENVENUE`).
- **Objectifs Lean Canvas (à 3 mois)** : **200 séances/mois**, **40 % de taux de 2e séance**, **note moyenne ≥ 4,5/5**, seuil de rentabilité autour de **60 clients / 200 séances** (~1 700 DT de coûts mensuels).
- **Traction initiale intégrée** : 42 inscrits et 12 acomptes de 15 DT déjà acquis.

---

## 2. Parcours de bout en bout

**Choisir → Réserver → Appeler → Noter → Recommander**

1. **Choisir** : filtrage par catégorie, matière, niveau (`L1`/`L2`/`L3`), format (`en ligne` / `présentiel`) et créneau (`Maintenant < 10 min` ou date précise), trié par **score de matching**.
2. **Réserver** : choix de durée (`30`/`45`/`60` min), application optionnelle d'un code parrainage ou Pack 5+1, affichage de la répartition **80 % / 20 %** et paiement simulé.
3. **Appeler** : salle de séance dédiée avec **Jitsi Meet (IFrame API)**, minuteur avec alerte à 5 minutes de la fin, **bloc-notes partagé** synchronisé toutes les 5 secondes, ou point de rendez-vous en présentiel.
4. **Noter (double sens)** : l'étudiant note le tuteur sur **4 critères** (*Clarté*, *Pédagogie*, *Ponctualité*, *Utilité pour l'examen*) + tags + commentaire ; le tuteur peut également noter l'étudiant (*Ponctualité*, *Préparation*).
5. **Recommander & Piloter** : suggestions automatiques de 2e séance / matière complémentaire / Pack 5+1 pour l'étudiant, conseils d'amélioration pour le tuteur, et tableau de bord **Indicateurs clés** pour les fondateurs.

---

## 3. Structure du projet

```text
studyMate/
├── package.json                  # Dépendances (express, better-sqlite3, cors, nanoid) et scripts
├── server.js                     # Serveur Express, endpoints REST/JSON et fichiers statiques
├── README.md                     # Documentation générale du projet
├── DEMO_GUIDE.md                 # Guide pas-à-pas pour présenter la démo en 3 min (2 fenêtres)
├── PROMPT_Prototype_StudyMate.md # Cahier des charges initial du prototype
│
├── db/
│   ├── database.js               # Connexion SQLite (WAL, clés étrangères) et initialisation
│   ├── schema.sql                # Schéma relationnel (users, tutors, subjects, sessions, reviews, payments...)
│   ├── seed.js                   # Données de démo tunisiennes (9 tuteurs, 5 étudiants, 66+ avis)
│   └── studymate.db              # Base SQLite locale générée automatiquement au démarrage
│
├── services/
│   ├── matching.js               # Algorithme de score de matching (0 à 100)
│   ├── ratings.js                # Agrégation des notes par matière/catégorie et moyenne bayésienne
│   └── recommendations.js        # Moteur des 4 blocs de recommandations (étudiant & tuteur)
│
└── public/                       # Frontend statique (HTML5 + CSS3 + JS ES Modules, sans build)
    ├── index.html                # Page d'accueil (proposition de valeur, comparatif, chiffres clés)
    ├── search.html               # Recherche multicritère, matching et « Recommandés pour toi »
    ├── booking.html              # Réservation, répartition 20 % / 80 % et paiement simulé
    ├── call.html                 # Salle de séance (Jitsi Meet, minuteur, bloc-notes partagé)
    ├── rating.html               # Notation post-séance et « Prochaine séance conseillée »
    ├── tutor.html                # Profil public du tuteur (répartition 5★–1★, notes par matière)
    ├── rankings.html             # Classements filtrables par catégorie/matière (moyenne bayésienne)
    ├── tutor-dashboard.html      # Espace tuteur (revenus 80 %, disponibilités, conseils)
    ├── admin.html                # Vue Fondateurs (jauges Lean Canvas et graphiques Chart.js)
    ├── css/
    │   ├── tokens.css            # Variables CSS (palette Indigo/Teal, typographie Inter, grilles)
    │   ├── base.css              # Reset mobile-first, conteneur fluide et grilles utilitaires
    │   └── components.css        # Boutons, cartes, étoiles accessibles, modales, toasts, salle d'appel
    └── js/
        ├── api.js                # Client fetch REST centralisé
        ├── ui.js                 # Navbar, logo SVG, modale de profil démo (localStorage), helpers XSS
        └── pages/                # Contrôleurs JS dédiés (1 module par page HTML)
            ├── index.js
            ├── search.js
            ├── booking.js
            ├── call.js
            ├── rating.js
            ├── tutor.js
            ├── rankings.js
            ├── tutor-dashboard.js
            └── admin.js
```

---

## 4. Stack technique & Logique métier

| Couche | Choix technique | Rôle |
|---|---|---|
| **Backend** | Node.js 18+ & Express | API REST/JSON et service des pages statiques |
| **Base de données** | SQLite via `better-sqlite3` | Stockage local zéro-config, requêtes SQL paramétrées, seed automatique |
| **Frontend** | HTML5, CSS3 (variables), JS vanilla (ES Modules) | Aucune étape de compilation (`npm start` immédiat) |
| **Vidéo & Temps réel** | Jitsi Meet IFrame API + polling HTTP (5 s) | Visioconférence sans serveur de signalisation |
| **UI & Visualisation** | Google Fonts (`Inter`), Lucide (CDN), Chart.js (CDN) | Design EdTech accessible et graphiques fondateurs |

### Algorithmes clés (côté serveur)
- **Score de matching (`services/matching.js`)** sur 100 points :
  - `45 %` note ajustée dans la matière demandée
  - `20 %` disponibilité immédiate / créneau
  - `15 %` réactivité (`temps_réponse ≤ 10 min`)
  - `10 %` correspondance de niveau (`L1`/`L2`/`L3`)
  - `10 %` taux de retour étudiants (réservations ≥ 2 séances)
- **Moyenne bayésienne (`services/ratings.js`)** avec seuil $m = 5$ :
  $$\text{note\_ajustée} = \frac{v}{v + 5} \cdot R + \frac{5}{v + 5} \cdot C$$
  Empêche un tuteur avec un seul avis `5/5` de dépasser un tuteur confirmé ayant de nombreux avis.
- **Taxonomie des matières** :
  - **Mathématiques** : *Analyse*, *Algèbre linéaire*, *Probabilités et statistiques*
  - **Comptabilité** : *Comptabilité générale*, *Comptabilité analytique*, *Fiscalité*
  - **Programmation** : *Python*, *Algorithmique*, *SQL et bases de données*

### Endpoints API principaux

| Méthode & Route | Description |
|---|---|
| `GET /api/users` | Liste des profils démo (étudiants et tuteurs) |
| `GET /api/categories` | Catégories et matières |
| `GET /api/tutors?subject=&level=&mode=&slot=` | Tuteurs filtrés et triés par score de matching |
| `GET /api/tutors/:id` | Profil complet, disponibilités et notes par matière/catégorie |
| `PATCH /api/tutors/:id/availability` | Mise à jour du statut immédiat et des créneaux hebdomadaires |
| `GET /api/sessions` / `POST /api/sessions` | Liste des séances ou création d'une réservation (paiement simulé) |
| `GET /api/sessions/:id` / `PATCH /api/sessions/:id` | Détails de séance, statut, présence, lieu et bloc-notes partagé |
| `POST /api/reviews` | Enregistrement d'un avis (4 critères `1..5`, tags, commentaire ≤ 280 car.) |
| `GET /api/rankings?category=&subject=` | Classements triés par moyenne bayésienne |
| `GET /api/recommendations/student/:id` | Blocs 1, 2 et 3 (*Recommandés*, *Top catégorie*, *Prochaine séance*) |
| `GET /api/recommendations/tutor/:id` | Bloc 4 (*Conseils d'amélioration et matières demandées*) |
| `GET /api/kpis` | Indicateurs Lean Canvas et séries temporelles pour `/admin.html` |

---

## 5. Installation et lancement

### Prérequis
- **Node.js 18+** (testé avec Node.js 24)
- **npm**

### Commandes

```bash
# 1. Installer les dépendances
npm install

# 2. Lancer le serveur (la base SQLite est créée et peuplée automatiquement)
npm start
# → Ouvrir http://localhost:3000
```

Commandes utiles :
- `npm run seed -- --force` : réinitialise complètement la base de démonstration.
- `PORT=4000 npm start` : démarre le serveur sur un autre port (défaut : `3000`).

---

## 6. Comptes et scénario de démonstration

Un sélecteur de profil sans mot de passe est disponible en haut à droite de la barre de navigation (stocké dans `localStorage`) :
- **Étudiants** : *Lina Ayari (L2)*, *Youssef Miled (L1)*, *Mariem Oueslati (L3, code `MARIEM30`)*, *Karim Belhaj (L2)*, *Ons Chebbi (L1)*
- **Tuteurs** : *Yasmine Ben Salah*, *Mehdi Trabelsi*, *Sarra Gharbi*, *Aziz Jaziri* (illustre les conseils sur la ponctualité), *Rami Chaabane* (1 seul avis pour illustrer la moyenne bayésienne), *Ines Khelifi*, *Nourhene Mansouri*, *Skander Bouazizi*, *Amira Haddad*.

Pour dérouler une démonstration complète en **3 minutes avec 2 fenêtres côte à côte** (Étudiant + Tuteur), consulte le guide dédié : **[DEMO_GUIDE.md](file:///c:/Users/AHMED/OneDrive/Desktop/studyMate/DEMO_GUIDE.md)**.

---

## 7. Éléments simulés ou simplifiés (limites du prototype)

- **Authentification** : sélecteur de profil démo dans `localStorage` sans mot de passe, session serveur ni JWT.
- **Paiement** : simulation de transaction côté backend et animation côté client (aucune intégration Konnect, Flouci ou carte bancaire réelle).
- **Temps réel** : rafraîchissement par polling HTTP toutes les 5 secondes dans la salle d'appel au lieu de WebSockets.
- **Visioconférence** : s'appuie sur l'instance publique `meet.jit.si` (nécessite une connexion Internet ; un mode de secours s'affiche si le script externe est bloqué).
- **Accès admin** : la page `/admin.html` est directement accessible sans contrôle d'accès administrateur pour faciliter la démonstration.
