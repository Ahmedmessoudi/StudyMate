# StudyMate — Prototype EdTech (Tunisie)

Prototype fonctionnel du « Uber du soutien scolaire entre étudiants » en Tunisie : **Choisir → Réserver → Appeler → Noter → Recevoir des recommandations**.

## Prérequis
- **Node.js 18+** (testé avec Node 24)
- **npm**

## Installation et lancement

```bash
npm install
npm start
# puis ouvrir http://localhost:3000
```

La base SQLite (`db/studymate.db`) est créée et peuplée automatiquement au premier démarrage. Pour réinitialiser les données de démonstration :

```bash
npm run seed -- --force
```

Variable d'environnement optionnelle :
- `PORT` (défaut : `3000`)

## Comptes de démonstration (sans mot de passe)

Le bouton en haut à droite de la barre de navigation permet de basculer à tout moment entre :
- **Étudiants (L1–L3)** : *Lina Ayari (L2)*, *Youssef Miled (L1)*, *Mariem Oueslati (L3)*, *Karim Belhaj (L2)*, *Ons Chebbi (L1)*
- **Tuteurs (Master / Doctorants)** : *Yasmine Ben Salah*, *Mehdi Trabelsi*, *Sarra Gharbi*, *Aziz Jaziri* (inclut un exemple de conseil ponctualité), *Ines Khelifi*, *Rami Chaabane* (1 seul avis pour illustrer la moyenne bayésienne), etc.

## Scénario de démonstration en 3 minutes

1. Sur la page d'accueil (`/`), cliquer sur **« Trouver un tuteur »**.
2. Choisir **Mathématiques → Analyse → L2 → Maintenant → En ligne**.
3. Observer la liste triée par **score de matching** (0–100) avec les notes spécifiques à la matière **Analyse**.
4. Cliquer sur **« Réserver »**, choisir la durée (30/45/60 min), tester éventuellement le code **`BIENVENUE`** ou le **Pack 5+1**, observer la répartition **20 % StudyMate / 80 % tuteur** (+ ~3 % indicatif), puis cliquer sur **« Payer dans l'application »**.
5. Ouvrir la **salle de séance** (`/call.html?session=...`) : appel vidéo **Jitsi Meet**, minuteur avec alerte à 5 minutes et **bloc-notes partagé** synchronisé toutes les 5 secondes.
6. Cliquer sur **« Terminer la séance »**, puis noter le tuteur sur les **4 critères** avec commentaire et tags.
7. Consulter les **recommandations personnalisées** générées après notation (2e séance avec le tuteur, matière complémentaire, pack 5+1).
8. Basculer sur un profil **tuteur** (`/tutor-dashboard.html`) pour voir les revenus nets (80 %), accepter/refuser des séances, gérer les disponibilités et lire les **conseils d'amélioration**.
9. Ouvrir **Indicateurs clés** (`/admin.html`) pour suivre les 3 jauges du Lean Canvas (200 séances/mois, 40 % de 2e séance, note ≥ 4,5/5) et la rentabilité.

## Éléments simulés ou simplifiés (limites connues)
- **Authentification** : sélecteur de profil démo stocké dans `localStorage`, sans mot de passe ni JWT.
- **Paiement** : simulation visuelle et enregistrement en base SQLite (aucune passerelle Flouci / Konnect / carte bancaire réelle).
- **Temps réel** : polling HTTP toutes les 5 secondes sur la salle de séance au lieu de WebSockets.
- **Appel vidéo** : intégration client via l'IFrame publique `meet.jit.si` (nécessite une connexion Internet pour charger le flux vidéo ; un écran de secours s'affiche sinon).
