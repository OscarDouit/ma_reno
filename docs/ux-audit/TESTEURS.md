# Testeurs en conditions réelles — Ma Réno

Pas un audit d'écrans : des personnes qui **font leur projet** dans l'application, de bout en bout, à la souris, et qui notent ce qui casse.

## Règles communes

- Pilotez l'application dans un vrai navigateur (Playwright, `npm run build` puis `npx vite preview`), **avec la souris et le clavier comme un humain** : pas d'appel direct au code, pas d'écriture dans le stockage.
- **Après chaque geste**, regardez le résultat : capture du plan, puis de la **Maison 3D**, et du budget/planning si le geste les touche. Un geste « réussi » dont la 3D est fausse est un bug.
- **Enchaînez et revenez en arrière** : modifier → déplacer → supprimer → annuler → refaire → recharger la page. Les bugs vivent dans les enchaînements, pas dans le premier geste.
- Quand quelque chose résiste (impossible à sélectionner, à supprimer, à déplacer), **insistez comme un vrai utilisateur** : autre outil, clic droit, touche Suppr, panneau de droite… puis notez combien d'essais il a fallu.
- Données fictives uniquement (noms et adresses inventés, e-mails en exemple.fr).

## Format d'un signalement

```
### [Bloquant | Gênant | Détail] Titre court
Testeur : … · Écran : Plan / 3D / Planning / Budget / Dossier
Étapes : 1. … 2. … 3. …
Attendu : …
Obtenu : … (captures avant/après : chemin)
Contournement trouvé : … (ou « aucun »)
```

Un signalement sans étapes reproductibles ne compte pas. Rejouez chaque bug une seconde fois sur une maison neuve avant de le noter.

## Les testeurs

### 1. Camille — refait son plan à partir d'un relevé
Mission : reproduire **son vrai rez-de-chaussée**, relevé à la main : `docs/ux-audit/plans/camille-rdc.webp`, cotes transcrites dans `docs/ux-audit/plans/camille-rdc.md` (9 pièces, mur en biais, escalier avec placard, 9 ouvertures dont un **passage sans porte**). Les surfaces affichées doivent retomber sur celles du croquis. Puis ajouter un grenier avec une **ouverture sans fenêtre**.
Doit essayer : changer l'épaisseur d'un côté puis déplacer/redimensionner la pièce ; supprimer une pièce au milieu, puis en bord, puis la dernière ; fusionner/scinder ; importer un plan de fond et décalquer ; corriger une cote au clavier. Vérifier la 3D après chaque étape (angles, trous, murs qui flottent ou dépassent).

### 2. Thomas — visualise avant / après
Mission : sur la maison de Camille, préparer le projet : abattre une cloison, ouvrir un mur porteur (linteau ou IPN), créer une extension, ajouter un étage sous combles avec escalier.
Doit essayer : basculer « Aujourd'hui / Après travaux » à chaque modification ; Vue éclatée, Toit, Visite à hauteur d'yeux ; vérifier que ce qui est démoli disparaît et que ce qui est créé apparaît, dans le plan **et** la 3D **et** les plans PDF.

### 3. Sarah — planifie et budgète
Mission : transformer le projet de Thomas en chantier : tâches par lot (démolition, maçonnerie, électricité, plomberie, isolation, finitions), dates, dépendances, artisans, devis, paiements.
Doit essayer : décaler une tâche et voir les suivantes bouger ; supprimer une pièce qui a des tâches ; changer un statut de pièce (« Rénover » → « Rien ») et vérifier le budget ; exporter l'agenda ; partager avec un artisan en lecture.

### 4. Hugo — électricité et plomberie
Mission : équiper la maison : tableau (mono puis **triphasé**), circuits, prises, éclairage ; plomberie (PER, **multicouche**, cuivre), points d'eau, évacuations.
Doit essayer : déplacer une pièce équipée (les équipements suivent-ils ?), supprimer un mur qui porte des prises, changer de matériau de tuyau et vérifier la liste de matériel et la 3D.

### 5. Léa — au téléphone sur le chantier
Mission : sur un téléphone (viewport 390 × 844, tactile), consulter le plan, relever une cote, cocher des tâches, ajouter une photo et une note, sans clavier physique.
Doit essayer : pincer/zoomer, sélectionner un petit élément au doigt, annuler une erreur, retrouver ce qui a été saisi sur ordinateur.

## Rendu attendu

Un fichier `docs/ux-audit/TESTS-REELS.md` : par testeur, son parcours en quelques lignes, puis ses signalements triés (Bloquant d'abord), et en fin de document **les 10 bugs à corriger en priorité**. Chaque bug corrigé ensuite reçoit un test de parcours (`e2e/`) qui rejoue ses étapes.
