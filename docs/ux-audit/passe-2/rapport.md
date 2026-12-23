# Audit UX/UI de Ma Réno — deuxième passe

_Décembre 2026 · après les vagues 1 à 3 (commits cfba373 à 2da14ff) · 30 points vérifiés : 16 résolus, 12 partiellement résolus, 0 non résolus, 2 régressions · 21 nouveaux constats. Version mise en page : [index.html](index.html)._

## Synthèse

Les trois vagues ont réellement changé l'application. Le premier quart d'heure est désormais guidé de bout en bout : accueil sans mur de connexion, maison d'exemple en bac à sable, « Comment voulez-vous commencer ? », bulle « Quelle pièce est-ce ? », messages d'encouragement, puis « Que voulez-vous faire en premier ? » qui remplit planning et budget. Nous avons tracé trois pièces, posé une porte et une fenêtre, visité la maison et créé un premier chantier en moins de cinq minutes, sans aide extérieure. Le mode chantier du téléphone (Chantier · Plan · Tâches · Dépenses · Plus) est convaincant, et la boucle « mesure notée sur le chantier, revue sur grand écran » fonctionne avec un aperçu en pointillés très clair. Au-dessus de 1100 px, le budget et le planning pleine largeur sont un vrai outil de pilotage.

Restent deux familles de problèmes. D'abord des régressions introduites par les vagues, faciles à corriger mais visibles : le Dossier est vide sur téléphone, la barre d'outils du plan déborde après une page pleine largeur, le thème sombre rend le bandeau de l'exemple illisible, et « Créer une maison » affiche un faux « Tâche créée ». Ensuite des fragilités de fond qui touchent la confiance : des pièces peuvent se superposer sans avertissement (et l'application félicite), la même maison affiche quatre surfaces différentes selon l'écran, les messages d'action couvrent l'action suivante, et entre 861 et 1099 px (donc la plupart des iPad) on retrouve l'ancien budget enfermé à côté d'une 3D.

Note globale : 5/10 avant la feuille de route, 7,5/10 aujourd'hui. Avec la vague A (une semaine), l'application passerait à 8 ; les vagues B et C visent 8,5.

| | Avant la feuille de route | Aujourd'hui |
|---|---|---|
| Note globale | 5 / 10 | 7,5 / 10 |
| Débutant (premier quart d'heure) | 4 / 10 | 8 / 10 |
| Téléphone (chantier) | 3 / 10 | 7 / 10 (8 sans le Dossier vide) |
| Tablette et fenêtres étroites | 5 / 10 | 6 / 10 |
| Habitué sur ordinateur (pilotage) | 6 / 10 | 8 / 10 |
| Accessibilité | 5 / 10 | 7 / 10 (thème clair) · 5 / 10 (sombre) |

## Méthode

- Construction : `npm ci`, `npm run build`, `npx vite preview --port 4173` (pas de `vite dev`). Aucun fichier de l'application modifié, aucune connexion à un compte ni au site de production.
- Parcours Playwright/Chromium (3D par SwiftShader) : ordinateur 1440 × 900, fenêtres de 1280, 1100, 1000 et 900 px, iPad 10,2 pouces (810 × 1080 et 1080 × 810), iPad Pro 11 (834 × 1194 et 1194 × 834), iPhone 13 (390 × 844). Captures à deviceScaleFactor 2.
- Parcours suivis : accueil → Commencer ma maison → type de projet → 3 pièces → porte et fenêtre → 3D et visite → « Que voulez-vous faire en premier ? » → planning, budget, dossier ; maison d'exemple (?m=exemple) ; téléphone : chantier, tâches, dépense, mesure d'une cote puis revue sur ordinateur ; menu ⋯, renommage, thème sombre ; Mes maisons avec deux maisons locales et l'exemple.
- Mesures : contrastes WCAG calculés sur les couleurs rendues (thèmes clair et sombre), tailles des cibles tactiles, parcours clavier (Tab, Échap, flèches), console du navigateur.
- Partage et administration : audités en lisant src/account/gate.ts et account.css, marqués « non testé en vrai ».
- Noms fictifs uniquement (Maison des Lilas, adresse@exemple.fr).

## Vérification des constats du premier audit

| # | Constat | Statut | Preuve | Commentaire |
|---|---|---|---|---|
| 1 | Accueil sans mur de connexion | **résolu** | [p2-01-accueil.png](p2-01-accueil.png) | Promesse, trois bénéfices, « Commencer ma maison » en principal, fond plein. Sur téléphone, la promesse et le logo passent sous le formulaire (N21). |
| 2 | Exemple séparé, « Nouvelle maison » toujours là | **résolu** | [p2-31-mes-maisons.png](p2-31-mes-maisons.png) | ?m=exemple en bac à sable, bandeau permanent, carte « Nouvelle maison » toujours présente. Bandeau illisible en thème sombre (N2). |
| 3 | Téléphone : mode chantier | **partiellement résolu** | [p2-25-tel-dossier-vide.png](p2-25-tel-dossier-vide.png) | Chantier, tâches, dépenses, photo et mesure fonctionnent bien. Mais le Dossier est vide sur téléphone (N1), le plan devient illisible dès que la fiche s'ouvre et montre des poignées d'édition en lecture seule (N10). |
| 4 | Onglets en bas sur téléphone | **partiellement résolu** | [p2-23-tel-chantier.png](p2-23-tel-chantier.png) | Barre Chantier · Plan · Tâches · Dépenses · Plus réussie. Reste : nom de maison tronqué (« Maison de 192… »), absent sur iPad portrait ; « Maison » n'est pas devenu « Maison 3D » sur grand écran (N15). |
| 5 | Première pièce : « Quelle pièce est-ce ? » | **résolu** | [p2-03-premiere-piece.png](p2-03-premiere-piece.png) | Bulle ancrée, nom automatique, encouragement, fiche simplifiée. Le type est demandé deux fois (bulle et fiche) ; « Ajouter une porte ou une fenêtre » passe sur deux lignes. |
| 6 | Démarrage guidé | **partiellement résolu** | [p2-02-depart-niveau-ajoute.png](p2-02-depart-niveau-ajoute.png) | « Comment voulez-vous commencer ? » et « Vos premiers pas » existent, mais trois entrées coexistent, « Autres façons de commencer » (cloisons, façades sur mesure) et + Étage / Toit / + Sous-sol restent visibles à vide, et un message « Niveau ajouté · Annuler » apparaît sans que l'utilisateur ait rien ajouté (N14). |
| 7 | Sauvegarde visible | **résolu** | [p2-34-pastille-sauvegarde.png](p2-34-pastille-sauvegarde.png) | Pastille, fenêtre explicative, Télécharger une copie. Entre 861 et 1180 px la pastille n'est plus qu'un point sans texte (N15). |
| 8 | Barre d'outils libellée | **régression** | [p2-15-barre-outils-debordement.png](p2-15-barre-outils-debordement.png) | Libellés et groupes corrects à 1440 px au premier affichage. Mais en revenant au plan depuis une page pleine largeur, la barre ne se replie plus : « Mesurer » et « Décalquer » passent sous le zoom et « Plus » disparaît. Sous 1100 px, Dessiner et Poser perdent leurs libellés (N3). |
| 9 | Vocabulaire expliqué | **partiellement résolu** | [p2-06-fenetre-message-et-statut.png](p2-06-fenetre-message-et-statut.png) | Pièces : « Que prévoyez-vous ? » réussi, glossaire présent. Portes et fenêtres gardent « Statut : Conservée », la visite affiche « État de départ : À rénover », la 3D « À rénover » à côté de « Pas de travaux » (N12). |
| 10 | Messages d'action, Annuler permanent | **partiellement résolu** | [p2-04-trois-pieces-message.png](p2-04-trois-pieces-message.png) | Annuler/Rétablir dans l'en-tête : fait. Mais les messages couvrent la sous-barre des fenêtres, le champ Enveloppe et la pièce qu'on vient de tracer, restent d'un onglet à l'autre, et « Annuler » est rogné sur les messages longs (N6). |
| 11 | Onglet actif juste, fil d'Ariane | **résolu** | [p2-14-tache.png](p2-14-tache.png) | Planning reste allumé sur une tâche ; fil d'Ariane « Planning › tâche ». |
| 12 | Avancement unifié | **résolu** | [p2-13-exemple-planning.png](p2-13-exemple-planning.png) | Encart principal en tâches. La ligne « Suivi des ouvrages posés 0 / 16 » contredit encore les 4 tâches terminées de l'exemple (N17). |
| 13 | Planning et budget pleine largeur | **partiellement résolu** | [p2-17-fenetre-1000-budget.png](p2-17-fenetre-1000-budget.png) | Très réussi au-dessus de 1100 px (indicateurs, tableau par lot, frise, vignette). En dessous (portables 13 pouces en fenêtre, iPad 10,2 pouces en paysage à 1080 px, tous les iPad en portrait), on retrouve le panneau étroit à côté d'une 3D, avec un second design de budget (N7). |
| 14 | Contrastes | **régression** | [p2-20-sombre-bandeau-exemple.png](p2-20-sombre-bandeau-exemple.png) | Thème clair : tous les textes mesurés passent 4,5:1. Thème sombre (automatique selon le système) : bandeau de l'exemple à 1,1:1, retards de paiement à 3,1:1, message de vérification à 3,5:1 (N2). |
| 15 | Focus enfermé dans les fenêtres | **résolu** | [p2-03-premiere-piece.png](p2-03-premiere-piece.png) | Le focus entre dans la bulle et les fenêtres de compte ; Échap ferme. Le menu ⋯ (role=menu) ne se parcourt pas aux flèches (N19). |
| 16a | Confirmation du retrait d'un membre | **résolu (non testé en vrai)** | — | Lu dans gate.ts : confirmation dans la ligne avec l'adresse, focus sur « Retirer ». Le changement de rôle, lui, s'applique sans confirmation. |
| 16b | Partage : cartes de rôle | **partiellement résolu (non testé en vrai)** | — | Cartes et bouton unique présents (gate.ts). Mais la promesse « Artisan : ne modifie ni le plan ni le budget » n'est pas appliquée côté interface (seul le Lecteur est en lecture seule), et partager avec une personne sans compte mène à une impasse (N11). |
| 17 | Fiche tâche | **partiellement résolu** | [p2-14-tache.png](p2-14-tache.png) | Titre multiligne, résumé Prévu / Payé / Reste, fil d'Ariane : fait. Résumé affiché deux fois (haut et bas des paiements), montant saisi non formaté (« 6200 »). |
| 18 | « Mes maisons » | **résolu** | [p2-31-mes-maisons.png](p2-31-mes-maisons.png) | Un seul « J'ai un compte », carte Nouvelle maison, bouton par carte. Finitions : cadre orange sur le titre à l'ouverture, trois boutons orange concurrents (N16). |
| 19 | Système visuel unifié | **partiellement résolu** | [p2-03-premiere-piece.png](p2-03-premiere-piece.png) | Jetons et boutons unifiés. Restent : « Supprimer cette pièce » en orange (et non dans la couleur danger), étiquette « TOITURE » bleue dans le Dossier, deux mises en page du budget, bandeaux d'exemple de trois largeurs différentes. |
| 20 | Aides persistantes | **résolu** | [p2-04-trois-pieces-message.png](p2-04-trois-pieces-message.png) | L'aide reste jusqu'à la réussite, puis se replie en pastille « i » ; visible sur tablette et téléphone. |
| 21 | Visite 3D guidée | **résolu** | [p2-08-visite.png](p2-08-visite.png) | Mode d'emploi, mini-plan, panneau qui suit la pièce. Consigne affichée deux fois, bouton « Visiter cette pièce à hauteur d'yeux » proposé pendant la visite (N20). |
| 22 | Administration | **résolu (non testé en vrai)** | — | Lu dans gate.ts : action principale selon le statut, menu ⋯, recherche, filtres, suppression confirmée. Un message d'erreur cite « ADMIN_EMAILS, sur Vercel » (jargon technique). |
| 23 | Dossier d'urbanisme aligné | **partiellement résolu** | [p2-25-tel-dossier-vide.png](p2-25-tel-dossier-vide.png) | Sur ordinateur : verdict, « Pourquoi ? », étapes expliquées, réussi. L'étiquette bleue « TOITURE » subsiste ; sur téléphone le dossier est illisible (N1). |
| 24 | Menu du compte | **résolu** | [p2-33-menu-plus.png](p2-33-menu-plus.png) | Menu ⋯ complet (renommer, compte, PDF, copie, lexique, thème), renommage en touchant le nom, bouton Partager (code). |
| — | Revue des mesures relevées | **résolu** | [p2-30-ordi-revue-mesure.png](p2-30-ordi-revue-mesure.png) | Bandeau, effet en pointillés, Appliquer / Ignorer. Les surfaces annoncées (Séjour 12,4 → 11,9 m²) ne correspondent pas à celles du plan (12,2 m²) (N5). |
| — | Vignette du budget | **résolu** | [p2-12-exemple-budget-vignette.png](p2-12-exemple-budget-vignette.png) | Survoler un lot allume ses pièces. Génère des erreurs console à chaque ouverture (N13). |
| — | Écran « grand écran » sur téléphone | **partiellement résolu** | [p2-24-tel-plan-lecture.png](p2-24-tel-plan-lecture.png) | « M'envoyer le lien » présent sur le plan ; le code QR n'apparaît pas dans le parcours testé. « Continuer sur ordinateur ou tablette » ouvre un e-mail sans le dire (N21). |
| — | Parcours débutant idéal | **résolu** | [p2-09-premier-chantier.png](p2-09-premier-chantier.png) | Type de projet, message après la 3e pièce, « Que voulez-vous faire en premier ? » : tout fonctionne de bout en bout en moins de 5 minutes. |
| — | Fenêtre d'ordinateur étroite | **partiellement résolu** | [p2-16-fenetre-1000-plan.png](p2-16-fenetre-1000-plan.png) | En-tête sur une ligne : fait. À 1000 px la légende chevauche « Aujourd'hui / Après travaux », le sélecteur de niveaux recouvre le plan, les outils perdent leurs libellés (N3, N7). |

## Nouveaux constats

Gravité — Bloquant : empêche de réussir ou fait croire à une perte. Important : trompe, ralentit ou exclut une partie du public. Confort : finition. Effort — S : moins de 2 jours, M : 3 à 8 jours, L : plus de 2 semaines.

| N | Gravité | Constat | Fréquence | Effort |
|---|---|---|---|---|
| N1 | Bloquant | Le Dossier de mairie est vide sur téléphone | Toujours (téléphone, Plus › Dossier de mairie) | S |
| N2 | Important | Thème sombre : bandeau de l'exemple illisible et rouges trop pâles | Tous les utilisateurs en mode sombre système (thème « Auto » par défaut) | S |
| N3 | Important | Barre d'outils du plan : débordement après une page pleine largeur, libellés perdus sous 1100 px | Souvent (chaque retour au plan depuis une tâche ; toutes les fenêtres < 1100 px) | S |
| N4 | Important | Pièces superposées acceptées sans avertissement | Fréquent chez les débutants (tracé imprécis, vue qui se recadre après la première pièce) | M |
| N5 | Important | Des surfaces différentes pour la même maison selon l'écran | Toujours | S |
| N6 | Important | Les messages d'action masquent ce qu'on fait ensuite | Très fréquent (chaque action) | S |
| N7 | Important | Entre 861 et 1099 px et sur iPad, le budget et le planning restent dans un panneau étroit | Fréquent (portables en fenêtre partagée, iPad 10,2 pouces, tous les iPad en portrait) | M |
| N8 | Important | Budget sans enveloppe : fausse alerte « Dépassement » en rouge | Toujours tant que l'enveloppe n'est pas saisie (donc chez tous les débutants) | S |
| N9 | Important | « Créer une maison » affiche « Tâche créée » : collision d'attributs entre l'accueil et l'application | Toujours (Mes maisons › Créer une maison) | S |
| N10 | Important | Plan du téléphone illisible dès que la fiche s'ouvre | À chaque mesure notée | M |
| N11 | Important | Partage : rôle Artisan non appliqué et impasse pour une personne sans compte (non testé en vrai) | À chaque partage | M |
| N12 | Confort | Vocabulaire non terminé : portes, fenêtres, visite et 3D | Fréquent | S |
| N13 | Confort | Erreurs console à chaque ouverture du budget et sur téléphone | Toujours | S |
| N14 | Confort | Écran de départ : trois portes d'entrée et un message incompréhensible | À chaque nouvelle maison | S |
| N15 | Confort | En-tête : nom de maison tronqué ou absent, petites cibles tactiles | Téléphone et tablette | S |
| N16 | Confort | Mes maisons : finitions | À chaque retour | S |
| N17 | Confort | Planning : textes et repères trompeurs | Fréquent | S |
| N18 | Confort | Dépense arrondie à l'euro | À chaque ticket | S |
| N19 | Confort | Menu ⋯ et fenêtres : clavier incomplet | Utilisateurs clavier et lecteurs d'écran | S |
| N20 | Confort | 3D et visite : premières secondes | À la première visite | S |
| N21 | Confort | Accueil sur téléphone : promesse cachée, bouton qui ouvre un e-mail | Premier lancement sur téléphone | S |

### N1. Le Dossier de mairie est vide sur téléphone

- **Gravité** : Bloquant · **Fréquence** : Toujours (téléphone, Plus › Dossier de mairie) · **Effort** : S

**Ce qu'on voit**

Ouvert depuis « Plus › Dossier de mairie · en consultation », l'écran est blanc. Sur une maison locale, seule une bande de 62 px apparaît avec « ← maquette » coupé et le stepper ; dans l'exemple, rien sous le bandeau. Le contenu existe (5 600 px de haut) mais il est enfermé dans le panneau .sheet de 62 px de haut (overflow:auto) : la mise en page « dos » de l'ordinateur est appliquée sans la règle téléphone.

![Avant — N1](p2-25-tel-dossier-vide.png)

**Pourquoi c'est un problème**

C'est une promesse explicite du mode chantier (« État du dossier, en consultation ») et la question qu'on pose au téléphone devant la mairie ou l'artisan : « Où en est mon dossier ? ». Un écran blanc fait croire à une panne ou à une perte de données.

**Recommandation**

Sur téléphone, afficher une vue de consultation propre : verdict en carte (« Il vous faut : Déclaration préalable »), avancement « 2 / 8 étapes », liste des pièces à joindre avec leur état, et un bouton « Préparer sur grand écran » (lien / code QR). Techniquement : dans @media du mode téléphone, rendre .app.dos .sheet en pleine hauteur (flex:1, height:auto) et masquer le stepper horizontal. Ajouter un test Playwright iPhone qui vérifie qu'un texte du dossier est visible.

**Maquette** : [mockup-01-dossier-telephone.html](mockup-01-dossier-telephone.html)

![Après — N1](apres-01-dossier-telephone.png)

**Fichiers concernés** : src/styles.css (.app.dos, bloc téléphone), src/app/dossier.ts, src/app/phone.ts

### N2. Thème sombre : bandeau de l'exemple illisible et rouges trop pâles

- **Gravité** : Important · **Fréquence** : Tous les utilisateurs en mode sombre système (thème « Auto » par défaut) · **Effort** : S

**Ce qu'on voit**

Le bandeau jaune « Maison d'exemple · essayez tout : rien n'est gardé » garde son fond clair #fff6d6 mais prend le texte clair du thème sombre (#eceae4) : contraste 1,1:1, le texte disparaît. Les lignes « en retard » du budget sont à 3,1:1, « Aucun élément mal placé » à 3,5:1.

![Avant — N2](p2-20-sombre-bandeau-exemple.png)
![Avant — N2](p2-21-sombre-budget.png)

**Pourquoi c'est un problème**

Le thème « Auto » suit le système : une grande partie des visiteurs de l'exemple (la porte d'entrée des débutants) arrive en sombre et ne lit pas la phrase qui les rassure. Les retards de paiement, information critique, deviennent difficiles à lire.

**Recommandation**

Donner au bandeau des couleurs propres au thème sombre (fond #3a3220, texte #fff1c7, ≥ 7:1) ou forcer color: var(--ink-on-yellow). Ajouter au jeu de jetons --bad-on-dark (#ff8a80) et --ok-on-dark. Ajouter un contrôle automatique (le script de contraste utilisé pour cet audit) sur les deux thèmes.

**Fichiers concernés** : src/styles.css (bloc [data-theme=dark] / prefers-color-scheme), src/app/panels.ts (bandeau exemple)

### N3. Barre d'outils du plan : débordement après une page pleine largeur, libellés perdus sous 1100 px

- **Gravité** : Important · **Fréquence** : Souvent (chaque retour au plan depuis une tâche ; toutes les fenêtres < 1100 px) · **Effort** : S

**Ce qu'on voit**

À 1440 px, après avoir ouvert une tâche en pleine page puis cliqué « Plan », la barre affiche Poutre / poteau, puis « Mesurer » et « Décalquer un plan » passent sous la colonne de zoom et sous le panneau (texte « RE… », « les… » visible) ; le bouton « Plus » a disparu. À 1000 px et sur iPad paysage, Dessiner et Poser ne montrent plus que des icônes (Pièce, Mur, Porte, Fenêtre sans nom). Quand « Plusieurs » apparaît (dès la première pièce), « Escalier » quitte le groupe Dessiner : un outil change de place sous la souris.

![Avant — N3](p2-15-barre-outils-debordement.png)
![Avant — N3](p2-16-fenetre-1000-plan.png)
![Avant — N3](p2-19-ipad-paysage-plan.png)

**Pourquoi c'est un problème**

La recommandation du premier audit était explicite : replier dans « Plus » plutôt qu'effacer les libellés. Le débordement rend la mesure et le décalque inaccessibles sans recharger la page. Un outil qui se déplace casse la mémoire spatiale.

**Recommandation**

Recalculer le repli à chaque affichage du plan (ResizeObserver sur #tools plutôt qu'une mesure faite quand le plan est caché). Ordre de repli fixe : d'abord Poutre/poteau, Escalier, Décalquer, Mesurer vers « Plus », jamais les libellés de Pièce, Mur, Porte, Fenêtre. Réserver la place de « Plusieurs » dès le départ (bouton grisé) pour que rien ne bouge.

**Maquette** : [mockup-02-barre-outils.html](mockup-02-barre-outils.html)

![Après — N3](apres-02-barre-outils.png)

**Fichiers concernés** : src/app/tools.ts (toolsUI, repli), src/styles.css (.tools)

### N4. Pièces superposées acceptées sans avertissement

- **Gravité** : Important · **Fréquence** : Fréquent chez les débutants (tracé imprécis, vue qui se recadre après la première pièce) · **Effort** : M

**Ce qu'on voit**

Tracer une chambre qui chevauche le séjour est accepté sans un mot : les deux pièces se recouvrent, l'étiquette « Séjour » disparaît sous la chambre, et l'application félicite : « Bravo ! Ajoutez maintenant portes et fenêtres… (2/5) ». La surface du niveau additionne les deux pièces. En plus, la vue se recadre automatiquement après la première pièce : là où l'on voulait tracer à côté, on trace dessus.

![Avant — N4](p2-05-pieces-superposees.png)

**Pourquoi c'est un problème**

Prévention des erreurs : une maison ne peut pas avoir deux pièces au même endroit. L'erreur se propage silencieusement au budget (surfaces de peinture, sols), à la 3D et surtout au dossier de mairie (surface de plancher fausse).

**Recommandation**

Pendant le tracé, colorer en rouge hachuré la zone qui chevauche et afficher « Chevauche le Séjour ». Au relâchement, proposer trois choix : « Coller contre le Séjour » (recommandé, ajuste automatiquement), « Garder quand même » (mezzanine, alcôve), « Annuler ». Ne pas valider l'étape « pièces voisines » tant qu'il y a un chevauchement. Ne recadrer la vue qu'à la demande (bouton « Tout »), ou seulement si la pièce sort de l'écran.

**Maquette** : [mockup-03-pieces-superposees.html](mockup-03-pieces-superposees.html)

![Après — N4](apres-03-pieces-superposees.png)

**Fichiers concernés** : src/app/rooms.ts, src/app/plan.ts (tracé, recadrage), src/app/steps.ts, src/app/rules.ts (vérification)

### N5. Des surfaces différentes pour la même maison selon l'écran

- **Gravité** : Important · **Fréquence** : Toujours · **Effort** : S

**Ce qu'on voit**

Pour la même maison de trois pièces : message « Votre rez-de-chaussée fait 21 m² », panneau « 3 pièces · 20,7 m² », carte de Mes maisons « 21,1 m² », Dossier « Surface de plancher 21,1 m² ». Pour le Séjour : 12,2 m² sur le plan, « Séjour : 12,4 → 11,9 m² » dans la revue de mesure ; Cuisine 4,4 m² sur le plan, « 4,5 → 4,9 m² » dans la revue.

![Avant — N5](p2-04-trois-pieces-message.png)
![Avant — N5](p2-30-ordi-revue-mesure.png)
![Avant — N5](p2-31-mes-maisons.png)

**Pourquoi c'est un problème**

Chaque écran calcule juste selon sa définition (habitable, plancher, au nu des murs), mais sans le dire. Pour un débutant, des chiffres qui changent signifient « l'application se trompe » ; pour la revue de mesure, il ne peut pas vérifier l'effet annoncé.

**Recommandation**

Une seule surface de référence affichée partout sans qualificatif : la surface habitable, au dixième. La surface de plancher n'apparaît que dans le Dossier, toujours nommée. La revue de mesure part de la valeur affichée sur le plan. Ajouter « ? » à côté du chiffre de la carte Mes maisons.

**Fichiers concernés** : src/app/derive.ts (area), src/app/surfaces.ts, src/app/measfx.ts, src/account/gate.ts (localSummary), src/app/roomask.ts

### N6. Les messages d'action masquent ce qu'on fait ensuite

- **Gravité** : Important · **Fréquence** : Très fréquent (chaque action) · **Effort** : S

**Ce qu'on voit**

Placé en bas à gauche, le message couvre : le début de la sous-barre des types de fenêtre (« Fenêtre 2 vantaux » caché juste après sa pose), le champ « Enveloppe totale » du budget (l'action demandée par le titre « Fixez votre enveloppe »), le bas de la pièce tout juste tracée. Il suit l'utilisateur d'un onglet à l'autre (« Peinture · Séjour est au planning » encore affiché sur le Dossier). Les messages longs rognent « Annuler ». Après « Commencer le dessin », « Niveau ajouté · Annuler » propose d'annuler quelque chose que l'utilisateur n'a pas fait.

![Avant — N6](p2-06-fenetre-message-et-statut.png)
![Avant — N6](p2-10-budget-sans-enveloppe.png)
![Avant — N6](p2-04-trois-pieces-message.png)
![Avant — N6](p2-02-depart-niveau-ajoute.png)

**Pourquoi c'est un problème**

Le premier audit demandait de déplacer les messages ; ils sont désormais au-dessus de zones actives. Un « Annuler » ambigu ou rogné fait douter de ce qui sera défait.

**Recommandation**

Ancrer les messages au-dessus de la barre d'outils, centrés sur la zone de travail, et les remonter automatiquement au-dessus de toute sous-barre ouverte ; en pages pleine largeur, en bas à droite. Les fermer au changement d'onglet. Largeur max 420 px avec « Annuler » sur sa propre colonne (jamais rogné). Ne pas afficher de message pour une action implicite (création du niveau au démarrage). Messages de guidage (« Bravo… ») sans « Annuler ».

**Maquette** : [mockup-04-messages.html](mockup-04-messages.html)

![Après — N6](apres-04-messages.png)

**Fichiers concernés** : src/app/save.ts (toast), src/styles.css (#toast), src/app/nav.ts

### N7. Entre 861 et 1099 px et sur iPad, le budget et le planning restent dans un panneau étroit

- **Gravité** : Important · **Fréquence** : Fréquent (portables en fenêtre partagée, iPad 10,2 pouces, tous les iPad en portrait) · **Effort** : M

**Ce qu'on voit**

La pleine largeur ne s'active qu'à partir de 1100 px. À 1000 px, sur iPad 10,2 pouces paysage (1080 px) et sur tous les iPad portrait, Budget et Planning reviennent à l'ancien design : 3D à gauche (identique à l'onglet Maison), panneau de 440 px, deuxième mise en page du budget (barre empilée, « Enveloppe totale 0 »). À 1000 px, la barre de la 3D est coupée (« Plomberie » tronqué) ; sur le plan, la légende recouvre « Après travaux » et le sélecteur de niveaux masque une partie du dessin.

![Avant — N7](p2-17-fenetre-1000-budget.png)
![Avant — N7](p2-18-ipad-portrait-budget.png)
![Avant — N7](p2-16-fenetre-1000-plan.png)

**Pourquoi c'est un problème**

La tablette est l'appareil désigné pour la conception et le pilotage. Deux designs du même écran selon la largeur doublent la maintenance et désorientent celui qui passe de l'ordinateur à la tablette.

**Recommandation**

Abaisser le seuil de la pleine largeur à 768 px : sous 1100 px, une colonne (indicateurs en 2 × 3, tableau par lot, puis paiements), vignette repliable. Supprimer l'ancien rendu du budget. Sur le plan, replier la légende en bouton « Légende » dès que la barre du haut et elle se touchent (comme déjà fait sur iPad portrait), et réduire le sélecteur de niveaux en menu « RDC ▾ » sous 1100 px.

**Maquette** : [mockup-05-budget-tablette.html](mockup-05-budget-tablette.html)

![Après — N7](apres-05-budget-tablette.png)

**Fichiers concernés** : src/app/wide.ts, src/app/panels.ts (vue budget), src/styles.css (media 861–1180), src/app/display.ts (légende)

### N8. Budget sans enveloppe : fausse alerte « Dépassement » en rouge

- **Gravité** : Important · **Fréquence** : Toujours tant que l'enveloppe n'est pas saisie (donc chez tous les débutants) · **Effort** : S

**Ce qu'on voit**

Avec une seule tâche de 3 000 € et aucune enveloppe, la cinquième carte s'intitule « Dépassement » et affiche 3 300 € en rouge. Le titre dit « Fixez votre enveloppe » et la carte « à fixer ci-dessous », mais le champ est sous le tableau, couvert par le message d'action.

![Avant — N8](p2-10-budget-sans-enveloppe.png)

**Pourquoi c'est un problème**

Le rouge et le mot « Dépassement » annoncent une mauvaise nouvelle qui n'existe pas. L'action utile (saisir l'enveloppe) est loin de l'endroit où on la demande.

**Recommandation**

Sans enveloppe, remplacer la carte par « Enveloppe : à fixer » avec un champ directement dans la carte (« Votre budget total : ____ € » + Valider). Le mot « Dépassement » n'apparaît que lorsque le prévu + imprévus dépasse une enveloppe saisie.

**Fichiers concernés** : src/app/wide.ts (indicateurs du budget)

### N9. « Créer une maison » affiche « Tâche créée » : collision d'attributs entre l'accueil et l'application

- **Gravité** : Important · **Fréquence** : Toujours (Mes maisons › Créer une maison) · **Effort** : S

**Ce qu'on voit**

Sur Mes maisons, le bouton « Créer une maison » porte l'attribut data-new. L'écouteur global de l'application (nav.ts, document.addEventListener('click')) intercepte aussi [data-new] et exécute « Nouvelle tâche » : le message « Tâche créée · Annuler » apparaît derrière la fenêtre « Nouvelle maison ». Dans nos essais la tâche n'a pas été enregistrée, mais d'autres attributs sont partagés : data-wipe (Effacer de cet appareil), data-del (Supprimer…), data-back.

![Avant — N9](p2-32-nouvelle-maison-tache-fantome.png)

**Pourquoi c'est un problème**

Message mensonger, et risque d'action fantôme sur la maison chargée derrière (ouvrir une confirmation d'effacement de l'application au lieu de celle de la carte, par exemple).

**Recommandation**

Ignorer dans l'écouteur global tout clic venant de l'écran de compte (if (e.target.closest('.gate')) return) et préfixer les attributs du compte (data-g-new, data-g-wipe…). Ajouter un test : cliquer « Créer une maison » ne doit afficher aucun message.

**Fichiers concernés** : src/app/nav.ts (écouteur de clic global), src/account/gate.ts

### N10. Plan du téléphone illisible dès que la fiche s'ouvre

- **Gravité** : Important · **Fréquence** : À chaque mesure notée · **Effort** : M

**Ce qu'on voit**

En touchant une pièce pour noter une mesure, la fiche monte sur la moitié basse mais le plan ne se recadre pas : la maison de trois pièces fait 80 px de large, les noms « Séjour », « Cuisine », « Chambre » se chevauchent, la cote surlignée en orange déborde sur les voisines. Sur le plan en lecture seule, les ronds gris des portes (poignées d'édition) restent affichés. La mesure compare « 3,90 m » au champ « Mesuré (cm) » : deux unités.

![Avant — N10](p2-27-tel-mesure.png)
![Avant — N10](p2-24-tel-plan-lecture.png)

**Pourquoi c'est un problème**

Sur le chantier, on vérifie qu'on mesure le bon mur. Un plan miniature et des poignées qui invitent à déplacer une porte en lecture seule sèment le doute.

**Recommandation**

Recadrer automatiquement sur la pièce touchée dans la partie visible au-dessus de la fiche (zoom limité à 3×) et masquer les étiquettes des autres pièces. Masquer les poignées en lecture seule. Saisie dans l'unité affichée (m) avec « 3,72 » et rappel « soit 372 cm ».

**Fichiers concernés** : src/app/phone.ts, src/app/plan.ts (zoom), src/app/openings.ts (poignées)

### N11. Partage : rôle Artisan non appliqué et impasse pour une personne sans compte (non testé en vrai)

- **Gravité** : Important · **Fréquence** : À chaque partage · **Effort** : M

**Ce qu'on voit**

Lecture de gate.ts et boot.ts (aucune connexion faite). La carte « Artisan » promet « Ne modifie ni le plan ni le budget », mais l'interface ne passe en lecture seule que pour le Lecteur (S.ro = role === 'lecteur') : un artisan voit tous les outils de modification (à confirmer côté règles Supabase). La carte « Lecteur » dit « Voit le plan, la 3D et le planning » alors que le budget lui est aussi visible (exemple donné : « un futur acheteur »). Partager avec une adresse sans compte répond « Demandez un accès pour cette personne, puis partagez à nouveau » sans dire à qui ; l'option lien précise « Elle doit déjà avoir un compte ». Changer le rôle d'un membre s'applique sans confirmation.


**Pourquoi c'est un problème**

Le partage avec l'artisan est la promesse du compte. Une promesse de droits non tenue est un risque de confiance (et de données : budget visible par un acheteur).

**Recommandation**

Appliquer les rôles dans l'interface : Artisan = tâches (statut, photos, dépenses) modifiables, plan et budget en lecture ; Lecteur = budget masqué ou carte qui le dit. Pour une adresse sans compte : bouton « Demander un accès pour elle » qui prévient l'administrateur, et file d'attente visible dans Membres (« invitation en attente d'un compte »). Confirmer un changement de rôle qui retire des droits.

**Fichiers concernés** : src/account/gate.ts (RDET, shareScreen, members), src/app/boot.ts (S.ro), api/share.ts, règles Supabase

### N12. Vocabulaire non terminé : portes, fenêtres, visite et 3D

- **Gravité** : Confort · **Fréquence** : Fréquent · **Effort** : S

**Ce qu'on voit**

Portes et fenêtres : « Statut : Conservée » (pastille grise peu contrastée). 3D : chaque pièce « À rénover » alors que la légende dit « Pas de travaux 3 ». Visite : « État de départ : À rénover ». « Supprimer cette porte » mais « Supprimer cette ouverture » pour une fenêtre.

![Avant — N12](p2-06-fenetre-message-et-statut.png)
![Avant — N12](p2-07-3d-premiere-vue.png)
![Avant — N12](p2-08-visite.png)

**Pourquoi c'est un problème**

Le premier audit avait fusionné statut et état pour les pièces ; les autres objets parlent encore l'ancienne langue, et deux mots contradictoires côte à côte (« À rénover » / « Pas de travaux ») perdent le débutant.

**Recommandation**

Appliquer « Que prévoyez-vous ? » (Rien / Remplacer / Créer / Supprimer) aux portes et fenêtres. Sous le nom des pièces en 3D et en visite, afficher le choix du plan (« Rénover · aucune tâche encore ») et rapprocher la légende : « Travaux prévus, pas encore planifiés ».

**Fichiers concernés** : src/app/openings.ts, src/app/panels.ts, src/app/walk.ts, src/app/gloss.ts

### N13. Erreurs console à chaque ouverture du budget et sur téléphone

- **Gravité** : Confort · **Fréquence** : Toujours · **Effort** : S

**Ce qu'on voit**

À l'ouverture de Budget (ordinateur) et de l'exemple sur téléphone : une trentaine d'erreurs « <svg> attribute viewBox: A negative value is not valid », idem pour pattern, rect et circle (r = −0,5). Le plan SVG est redessiné alors que sa zone mesure 0 px.

![Avant — N13](p2-12-exemple-budget-vignette.png)

**Pourquoi c'est un problème**

Sans effet visible aujourd'hui, mais ces erreurs masquent les vraies dans la console et dans un futur outil de suivi des erreurs ; elles signalent un rendu inutile (coût sur tablette).

**Recommandation**

Ne pas redessiner le plan quand #stage est caché ou de taille nulle (garde if (!w || !h) return), et redessiner au premier affichage.

**Fichiers concernés** : src/app/plan.ts (rendu, viewBox)

### N14. Écran de départ : trois portes d'entrée et un message incompréhensible

- **Gravité** : Confort · **Fréquence** : À chaque nouvelle maison · **Effort** : S

**Ce qu'on voit**

« Votre projet (facultatif) Rafraîchir Rénover Agrandir » est posé au-dessus du titre « Comment voulez-vous commencer ? », alors que la question a déjà été posée dans « Nouvelle maison ». Le panneau propose en même temps « Vos premiers pas », puis, une fois dans le dessin, « Autres façons de commencer » (cloisons, façades sur mesure) et les boutons + Étage, Toit, + Sous-sol. Choisir un projet affiche « Les conseils s'adaptent » sans dire lesquels.

![Avant — N14](p2-02-depart-niveau-ajoute.png)

**Pourquoi c'est un problème**

Le premier audit visait un seul chemin évident ; il en reste trois visibles simultanément, et un message « Niveau ajouté · Annuler » qui n'a pas de sens pour le débutant.

**Recommandation**

Ne poser le type de projet qu'une fois (création), puis l'afficher en rappel discret sous le titre. Masquer « Autres façons de commencer » et Toit / + Étage / + Sous-sol jusqu'à la 3e pièce. Créer le niveau sans message. Dire ce qui s'adapte (« Pour une rénovation, nous proposerons démolition, électricité, isolation »).

**Fichiers concernés** : src/app/panels.ts (vStart, écran de départ), src/app/first.ts, src/app/nav.ts

### N15. En-tête : nom de maison tronqué ou absent, petites cibles tactiles

- **Gravité** : Confort · **Fréquence** : Téléphone et tablette · **Effort** : S

**Ce qu'on voit**

Téléphone : « Maison de 192… » (l'année disparaît). iPad portrait et fenêtres ≤ 1100 px : le nom n'est plus affiché du tout, seul reste un crayon ✎ isolé, et la pastille d'enregistrement n'est qu'un point coloré. Sur iPad (tactile) : retour 32 × 40 px, Annuler 34 × 34, « ? » 22 × 22, « i » 22 × 22, « Masquer » 24 px de haut.

![Avant — N15](p2-23-tel-chantier.png)
![Avant — N15](p2-18-ipad-portrait-budget.png)

**Pourquoi c'est un problème**

Avec plusieurs maisons, savoir dans laquelle on travaille est essentiel. Les cibles de moins de 44 px ratent souvent au doigt.

**Recommandation**

Toujours afficher le nom (2 lignes autorisées ou troncature au milieu : « Maison de… exemple) »). Sur tactile, zones de toucher de 44 px minimum (padding invisible autour des icônes). Pastille : texte court « Enregistré » jusqu'à 900 px.

**Fichiers concernés** : index.html (header), src/styles.css (header, @media pointer:coarse)

### N16. Mes maisons : finitions

- **Gravité** : Confort · **Fréquence** : À chaque retour · **Effort** : S

**Ce qu'on voit**

Le titre « Mes maisons » s'affiche entouré d'un cadre orange (focus programmatique visible). Chaque carte a un bouton orange plein, plus « Créer une maison » : trois actions principales. La première maison s'appelle « Ma maison » sans qu'on ait proposé de la nommer. Avec deux maisons, la carte « Nouvelle maison » passe sous la ligne de flottaison. Aucune date « modifiée il y a… » pour les maisons locales. La fenêtre « Nouvelle maison » s'ouvre devant l'application à moitié chargée (en-tête de l'ancienne maison, animation de chargement).

![Avant — N16](p2-31-mes-maisons.png)
![Avant — N16](p2-32-nouvelle-maison-tache-fantome.png)

**Pourquoi c'est un problème**

Effet de finition, mais c'est l'écran de retour de tous les habitués.

**Recommandation**

Focus sur le titre sans contour (tabindex=-1 + :focus:not(:focus-visible)). Bouton principal uniquement sur la maison la plus récente, « Ouvrir » en secondaire sur les autres. Proposer le nom dans « Comment voulez-vous commencer ? ». Afficher « modifiée hier ». Fond plein derrière « Nouvelle maison ».

**Fichiers concernés** : src/account/gate.ts (homeScreen, card, localCreateScreen), src/account/account.css

### N17. Planning : textes et repères trompeurs

- **Gravité** : Confort · **Fréquence** : Fréquent · **Effort** : S

**Ce qu'on voit**

Une seule tâche qui commence dans deux semaines : « Encore 4 semaines de chantier ». Mois de la frise : « Sept. 2026, Oct., … avr., Mai » (« avr. » en minuscule). Barre d'avancement orange puis jaune sans légende. « Suivi des ouvrages posés 0 / 16 » alors que « Fenêtres double vitrage RDC » est terminée.

![Avant — N17](p2-11-planning-premier.png)
![Avant — N17](p2-13-exemple-planning.png)

**Pourquoi c'est un problème**

Le titre du planning est la phrase la plus lue ; elle doit être juste.

**Recommandation**

« Début dans 2 semaines · 2 semaines de chantier » tant que rien n'a commencé. Capitaliser tous les mois. Légende « terminées · en cours » sous la barre. Cocher automatiquement les ouvrages liés à une tâche terminée, ou retirer la ligne tant qu'elle n'est pas suivie.

**Fichiers concernés** : src/app/wide.ts, src/app/frise.ts, src/app/panels.ts

### N18. Dépense arrondie à l'euro

- **Gravité** : Confort · **Fréquence** : À chaque ticket · **Effort** : S

**Ce qu'on voit**

Saisir 48,90 € affiche « Dépense notée · 49 € », « Payé 49 € » ; le champ affiche pourtant « 0,00 € » comme modèle.

![Avant — N18](p2-29-tel-depense-arrondie.png)

**Pourquoi c'est un problème**

Un ticket de magasin se rapproche au centime ; l'arrondi fait croire à une erreur de saisie.

**Recommandation**

Afficher les centimes quand ils existent (48,90 €), garder l'arrondi pour les totaux de plus de 1 000 €.

**Fichiers concernés** : src/app/phone.ts, fonction de format des montants (state.ts)

### N19. Menu ⋯ et fenêtres : clavier incomplet

- **Gravité** : Confort · **Fréquence** : Utilisateurs clavier et lecteurs d'écran · **Effort** : S

**Ce qu'on voit**

Le menu ⋯ est annoncé role=menu mais les flèches ne déplacent pas le focus. La fenêtre de la pastille d'enregistrement laisse partir le focus dans l'en-tête après quelques Tab.

![Avant — N19](p2-33-menu-plus.png)

**Pourquoi c'est un problème**

Un role=menu promet le comportement clavier d'un menu ; sans lui, le lecteur d'écran trompe l'utilisateur.

**Recommandation**

Flèches haut/bas, Début/Fin, lettre initiale dans le menu ; ou retirer role=menu et garder une simple liste de boutons. Fermer la fenêtre de la pastille quand le focus la quitte.

**Fichiers concernés** : src/app/hmenu.ts, src/app/save.ts

### N20. 3D et visite : premières secondes

- **Gravité** : Confort · **Fréquence** : À la première visite · **Effort** : S

**Ce qu'on voit**

Première ouverture de la 3D : un grand toit noir recouvre tout, alors que la consigne dit « Touchez une pièce de la maquette ». En visite, la caméra fait face à un mur nu ; la consigne est affichée deux fois (calque central et bandeau du bas) ; le panneau propose « Visiter cette pièce à hauteur d'yeux » alors qu'on y est. Sur téléphone, barres et légende couvrent environ 70 % de la 3D.

![Avant — N20](p2-07-3d-premiere-vue.png)
![Avant — N20](p2-08-visite.png)
![Avant — N20](p2-26-tel-3d.png)

**Pourquoi c'est un problème**

La 3D est le moment « waouh » du parcours ; elle doit montrer les pièces qu'on vient de dessiner.

**Recommandation**

Ouvrir la 3D toit masqué (ou en vue éclatée) tant qu'aucune toiture n'a été dessinée. Placer la caméra de visite face à la fenêtre ou à la porte principale. Masquer le bandeau d'aide tant que le calque est affiché. Sur téléphone, replier légende et frise en un bouton.

**Fichiers concernés** : src/app/scene3d.ts, src/app/walk.ts, src/app/panels.ts

### N21. Accueil sur téléphone : promesse cachée, bouton qui ouvre un e-mail

- **Gravité** : Confort · **Fréquence** : Premier lancement sur téléphone · **Effort** : S

**Ce qu'on voit**

Le premier écran commence par « Bienvenue ! » ; le logo, la promesse et les trois étapes sont sous le formulaire. « Continuer sur ordinateur ou tablette » ouvre l'application de messagerie (mailto:) sans le dire.

![Avant — N21](p2-22-tel-accueil.png)

**Pourquoi c'est un problème**

Sans promesse, l'utilisateur ne sait pas ce qu'est Ma Réno ; un bouton qui ouvre une autre application surprend.

**Recommandation**

Mettre logo et promesse en une ligne au-dessus de « Bienvenue ». Renommer le bouton « M'envoyer le lien par e-mail » avec une icône d'enveloppe.

**Fichiers concernés** : src/account/gate.ts (welcomeScreen), src/account/account.css

## Feuille de route proposée

### Vague A — Réparer (1 semaine)

Ce qui casse ou trompe aujourd'hui.

- N1 · Le Dossier de mairie est vide sur téléphone (S)
- N9 · « Créer une maison » affiche « Tâche créée » : collision d'attributs entre l'accueil et l'application (S)
- N2 · Thème sombre : bandeau de l'exemple illisible et rouges trop pâles (S)
- N3 · Barre d'outils du plan : débordement après une page pleine largeur, libellés perdus sous 1100 px (S)
- N13 · Erreurs console à chaque ouverture du budget et sur téléphone (S)
- N8 · Budget sans enveloppe : fausse alerte « Dépassement » en rouge (S)

### Vague B — Fiabiliser le plan (2 semaines)

Les chiffres et le dessin doivent être justes.

- N4 · Pièces superposées acceptées sans avertissement (M)
- N5 · Des surfaces différentes pour la même maison selon l'écran (S)
- N6 · Les messages d'action masquent ce qu'on fait ensuite (S)
- N10 · Plan du téléphone illisible dès que la fiche s'ouvre (M)

### Vague C — Une seule mise en page par écran (2 à 3 semaines)

Tablette et fenêtres étroites traitées comme l'ordinateur.

- N7 · Entre 861 et 1099 px et sur iPad, le budget et le planning restent dans un panneau étroit (M)
- N15 · En-tête : nom de maison tronqué ou absent, petites cibles tactiles (S)
- N12 · Vocabulaire non terminé : portes, fenêtres, visite et 3D (S)
- N14 · Écran de départ : trois portes d'entrée et un message incompréhensible (S)

### Vague D — Finitions et partage (2 semaines, dont vérification en ligne)

À mener avec un compte de test.

- N11 · Partage : rôle Artisan non appliqué et impasse pour une personne sans compte (non testé en vrai) (M)
- N16 · Mes maisons : finitions (S)
- N17 · Planning : textes et repères trompeurs (S)
- N18 · Dépense arrondie à l'euro (S)
- N19 · Menu ⋯ et fenêtres : clavier incomplet (S)
- N20 · 3D et visite : premières secondes (S)
- N21 · Accueil sur téléphone : promesse cachée, bouton qui ouvre un e-mail (S)

Pour chaque vague : ajouter les parcours de cet audit en tests Playwright (iPhone, iPad 810 px, 1000 px, 1440 px, thème sombre) avec un contrôle « zéro erreur console » et un contrôle de contraste, pour que la troisième passe ne retrouve pas de régression.

## Fichiers de ce dossier

- `p2-NN-sujet.png` : captures de l'application (facteur 2).
- `mockup-0N-sujet.html` : maquettes autonomes des 5 constats prioritaires ; `apres-0N-sujet.png` : leur rendu.
- `index.html` : ce rapport mis en page.
