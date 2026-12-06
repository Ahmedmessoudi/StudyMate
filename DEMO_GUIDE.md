# Guide de Démonstration StudyMate (3 minutes — 2 fenêtres côte à côte)

Ce guide t'accompagne étape par étape pour présenter **StudyMate** de bout en bout (**Choisir → Réserver → Appeler → Noter → Recommander**), en utilisant **deux fenêtres en parallèle** : une côté **Étudiant** et une côté **Tuteur**.

---

## 0. Préparation avant la présentation (1 minute)

### 1) Démarrer le serveur
Dans le terminal, à la racine du projet :

```bash
# Optionnel : réinitialiser les données de démo propres avant le pitch
npm run seed -- --force

# Lancer l'application
npm start
```

L'application est accessible sur `http://localhost:3000`.

### 2) Ouvrir les 2 fenêtres côte à côte (très important)
Comme le profil démo est enregistré dans `localStorage`, **utilise deux sessions navigateur isolées** pour éviter qu'un changement de rôle dans une fenêtre n'écrase l'autre :

- **Fenêtre 1 (Gauche — Côté Étudiant)** : ouvre une **fenêtre normale** sur `http://localhost:3000`
  - Profil actif par défaut : **Lina Ayari (L2)** (vérifie la pilule en haut à droite).
- **Fenêtre 2 (Droite — Côté Tuteur)** : ouvre une **fenêtre de navigation privée (Incognito)** (`Ctrl + Shift + N` sur Chrome/Edge) sur `http://localhost:3000/tutor-dashboard.html`
  - Clique sur le bouton **« Yasmine Ben Salah »** (ou sur la pilule en haut à droite → onglet *Tuteur* → *Yasmine Ben Salah*).

> **Astuce présentation :** si tu testes l'appel vidéo **Jitsi Meet** avec les deux fenêtres sur le même ordinateur, coupe le micro d'une des deux fenêtres dans Jitsi pour éviter l'écho audio.

---

## 1. Page d'accueil — Proposition de valeur (20 s)

**Où :** Fenêtre 1 (Étudiant) → `http://localhost:3000/index.html`

- Présente le positionnement : *« Un tuteur étudiant qualifié en moins de 10 minutes, à moitié prix. »*
- Montre le comparatif : **80 à 130 DT/h** (cours particulier classique) contre **dès 25 DT/h** sur StudyMate.
- Montre les chiffres clés déjà acquis en phase pilote : **42 inscrits**, **12 acomptes de 15 DT**, objectif note moyenne **4,5/5**.
- Clique sur **« Trouver un tuteur »**.

---

## 2. Recherche & Score de matching (30 s)

**Où :** Fenêtre 1 (Étudiant) → `/search.html`

1. Sélectionne exactement :
   - **Catégorie** : `Mathématiques`
   - **Matière** : `Analyse`
   - **Niveau** : `Licence 2 (L2)`
   - **Format** : `En ligne (appel vidéo)`
   - **Créneau** : `Maintenant (< 10 min)`
2. Montre la liste triée automatiquement par **score de matching (0–100 %)** :
   - **Yasmine Ben Salah** apparaît en tête (ex. `Match 94 %`) avec sa note **spécifique à la matière Analyse**, le badge **✓ Vérifié (relevé de notes)** et le badge **Disponible maintenant (3 min)**.
3. Fais défiler un instant jusqu'au bloc **« Recommandés pour toi »** (recommandation personnalisée avec justification courte).
4. Clique sur **« Réserver »** sur la carte de **Yasmine Ben Salah**.

---

## 3. Réservation & Paiement simulé 20 % / 80 % (30 s)

**Où :** Fenêtre 1 (Étudiant) → `/booking.html`

1. Choisis la durée **60 min** (tarif : **30 DT**).
2. Montre la transparence financière dans le récapitulatif :
   - **Part tuteur (80 %)** : `24 DT`
   - **Commission StudyMate (20 %)** : `6 DT`
   - Frais estimatifs de paiement en ligne (~3 %) : `0,90 DT` (à titre indicatif)
3. *(Optionnel pour montrer le modèle économique)* :
   - Tu peux cocher **Pack 5+1** (5 séances payées = 6 séances) ou tester le code parrainage **`BIENVENUE`** (1re séance offerte), puis décocher pour rester sur un paiement standard à 30 DT.
4. Clique sur **« Payer dans l'application (simulé) »**.
5. Une fois l'encart vert **« Séance confirmée »** affiché, clique sur **« Rejoindre la salle de séance »**.

---

## 4. Salle d'appel & Collaboration en direct à 2 fenêtres (45 s)

**Où :** Fenêtre 1 (Étudiant) + Fenêtre 2 (Tuteur) en parallèle

1. **Fenêtre 1 (Étudiant)** : tu arrives dans la salle de séance sombre (`/call.html?session=...`).
   - Clique sur **« Rejoindre l'appel vidéo »** → la salle Jitsi Meet privée (`studymate-ses-...`) se lance avec le nom **Lina Ayari**, sans écran de pré-jointure superflu.
   - Le statut passe à **« En attente de l'autre participant »** et le **minuteur (60:00)** démarre (alerte visuelle prévue sous les 5 dernières minutes).
2. **Fenêtre 2 (Tuteur — Yasmine)** : actualise `/tutor-dashboard.html` (`F5`).
   - Montre que la nouvelle séance de **Lina Ayari en Analyse** apparaît immédiatement dans **« Séances et demandes »** et que les **revenus 30j (80 % net)** ont augmenté de **+24 DT**.
   - Clique sur **« Rejoindre l'appel »** dans la fenêtre Tuteur, puis sur **« Rejoindre l'appel vidéo »**.
   - Les deux participants sont maintenant connectés : le statut passe à **« En cours (2/2 présents) »**.
3. **Test du bloc-notes partagé en direct** :
   - Dans la **Fenêtre 2 (Tuteur)**, écris une note dans le **Bloc-notes partagé** (ex. `Rappel : critère de d'Alembert + exercice 3 page 4`).
   - Attends jusqu'à **5 secondes** (polling automatique) : la note apparaît dans la **Fenêtre 1 (Étudiant)** sans recharger la page !

> **Si le réseau ou un pare-feu bloque Jitsi pendant la démo :** la salle affiche automatiquement un écran de secours propre avec un bouton pour ouvrir la salle dans un nouvel onglet, et le minuteur + bloc-notes partagé continuent de fonctionner normalement.

---

## 5. Fin de séance, Notation 4 critères & Recommandations (40 s)

**Où :** Fenêtre 1 (Étudiant) puis Fenêtre 2 (Tuteur)

1. Dans la **Fenêtre 1 (Étudiant)**, clique sur **« Terminer la séance »** (bouton rouge en haut à droite).
   - Tu es redirigé automatiquement vers `/rating.html?session=...`.
2. Note **Yasmine Ben Salah** sur les **4 critères** (Clarté, Pédagogie et patience, Ponctualité, Utilité pour l'examen), sélectionne 2 tags (ex. *« Très clair »*, *« Bon avant un examen »*), ajoute un court commentaire et clique sur **« Envoyer mon avis »**.
3. Montre immédiatement le bloc **« Prochaine séance conseillée »** généré côté serveur :
   - **Réserver une 2e séance avec Yasmine** (car notée ≥ 4/5 → sert l'objectif de 40 % de rétention).
   - **Découvrir : Algèbre linéaire** (matière complémentaire après *Analyse*).
   - **Passer au Pack 5+1 (1 séance offerte)** (car l'étudiant a ≥ 2 séances).
4. **Côté Fenêtre 2 (Tuteur)** : reviens ou actualise `/tutor-dashboard.html`.
   - Sur la séance terminée avec Lina, clique sur **« Noter l'étudiant »** pour montrer que **le tuteur peut aussi évaluer l'étudiant** (ponctualité, préparation, tags *« Ponctuel »*, *« Bien préparé »*).

---

## 6. Classements & Moyenne bayésienne (20 s)

**Où :** Fenêtre 1 → `/rankings.html`

1. Filtre sur **Mathématiques** → **Analyse**.
2. Explique l'algorithme anti-biais :
   - **Yasmine Ben Salah** (nombreux avis) reste **#1** devant **Rami Chaabane** (1 seul avis à `5,00/5`) grâce à la **moyenne bayésienne** ($m = 5$).
3. Montre en bas de page le bloc **« Meilleurs de chaque catégorie (Top 3) »** pour Mathématiques, Comptabilité et Programmation.
4. Clique sur le nom d'un tuteur (ex. *Yasmine Ben Salah*) pour montrer son **profil détaillé** (`/tutor.html`) avec répartition 5★–1★, notes par matière et par catégorie.

---

## 7. Espace Tuteur & Conseils intelligents (20 s)

**Où :** Fenêtre 2 (Tuteur) → `/tutor-dashboard.html`

1. Montre :
   - Le toggle **« Disponible maintenant (< 10 min) »** et la grille des **créneaux hebdomadaires**.
   - Les demandes **En attente** (ex. *Karim Belhaj*) avec les boutons **Accepter / Refuser**.
2. Bascule brièvement sur le profil tuteur **Aziz Jaziri** (via le sélecteur de profil en haut à droite) :
   - Montre le bloc **« Conseils pour toi »** qui détecte automatiquement son point faible (*Ponctualité ~3,4/5 : pense à rejoindre l'appel 2 minutes avant le début*) et les matières à forte demande (*Python*).

---

## 8. Tableau de bord Fondateurs — Indicateurs clés (20 s)

**Où :** Fenêtre 1 ou 2 → `/admin.html`

Montre les **3 jauges du Lean Canvas** et la rentabilité :
- **Séances / mois** vs objectif **200 séances**
- **Taux de réservation d'une 2e séance** vs objectif **40 %**
- **Note moyenne globale** vs objectif **≥ 4,5/5**
- **Revenu StudyMate (commission 20 %)**, clients actifs vs seuil de rentabilité (**~60 clients / 1 700 DT de coûts mensuels**) et graphiques **Chart.js** (séances par semaine et par catégorie).

---

## Aide-mémoire rapide des comptes de démo

| Rôle | Nom | Particularité pour la démo |
|---|---|---|
| **Étudiant** | **Lina Ayari (L2)** | Profil principal par défaut, séance `ses-live-demo` prête avec Yasmine |
| **Étudiant** | **Youssef Miled (L1)** | Possède 1 crédit Pack 5+1 + séance en cours avec Mehdi |
| **Étudiant** | **Mariem Oueslati (L3)** | Code parrainage `MARIEM30` |
| **Tuteur** | **Yasmine Ben Salah** | Top tuteur Maths (30 DT/h), demande en attente de Karim à accepter/refuser |
| **Tuteur** | **Aziz Jaziri** | Profil idéal pour montrer le conseil automatique sur la *Ponctualité* |
| **Tuteur** | **Rami Chaabane** | 1 seul avis `5/5` en Analyse (illustre l'effet de la moyenne bayésienne) |
| **Tuteur** | **Mehdi Trabelsi** | Top tuteur Programmation (Python, Algo, SQL) |
| **Tuteur** | **Sarra Gharbi** | Top tutrice Comptabilité & Fiscalité |
