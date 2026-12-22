# Audit UX/UI de Ma Réno

_Décembre 2026 · mise à jour : stratégie par appareil (mode chantier sur téléphone) · application web Vite + TypeScript · 24 constats : 3 bloquants, 13 importants, 8 de confort. Version mise en page : [index.html](index.html)._

## Synthèse

Ma Réno est riche et souvent juste : le plan au centimètre, la 3D qui se construit en moins d'une seconde, la frise qui rejoue le chantier, le budget par lot et surtout le dossier d'urbanisme guidé forment une proposition rare. Les textes sont en bon français, les erreurs sont traduites, la plupart des suppressions s'annulent.

Le problème n'est pas le manque de fonctions mais leur exposition : tout est montré, tout de suite, au même niveau. Le débutant est accueilli par un écran de connexion qu'il ne peut pas utiliser, l'exemple remplace sa propre maison, son premier tracé donne une « Pièce 1 » grise au milieu d'une fiche technique, et sur téléphone le plan n'occupe que la moitié de l'écran, sans aide. L'habitué, lui, est freiné par des repères faux (onglet actif, deux avancements contradictoires) et par un budget et un planning enfermés dans 440 px à côté d'une 3D identique.

Les trois chantiers qui changent le plus l'expérience : (1) un premier quart d'heure guidé (accueil sans mur, exemple séparé, « Quelle pièce est-ce ? », liste « Vos premiers pas ») ; (2) une stratégie par appareil : mode chantier sur téléphone (onglets en bas, plan en lecture seule, photos, dépenses, mesures), conception sur tablette et ordinateur ; (3) un socle de système visuel et d'accessibilité (contrastes, composants, focus, vocabulaire). Les cinq victoires rapides en fin de rapport se font en quelques jours. Mise à jour : le propriétaire du produit a décidé que le téléphone devient un « mode chantier » avec plan en lecture seule ; la section « Stratégie par appareil » détaille ce choix.

### Ce qui marche déjà

- Le dossier d'urbanisme : questions simples, valeurs « Je ne sais pas », verdict clair (« Il vous faut : Déclaration préalable »), pièces à joindre reliées au plan.
- La maison d'exemple, très complète, qui montre toute la promesse en un clic.
- Le collage des pièces aux murs voisins, les dimensions éditables au centimètre, les surfaces calculées.
- Les messages d'erreur traduits en français courant et l'annulation de la plupart des actions.
- Le tableau de bord « 3 chantiers en cours · Ensuite : … » et la frise qui rejoue le chantier.
- Des performances perçues correctes : maison vide prête en 0,2 s, 3D construite en moins d'une seconde avec un écran d'attente animé.

## Méthode

- Application construite (npm ci, npm run build) et servie en local (vite preview, port 4173). Sans serveur Supabase : parcours sans compte et maison locale (?m=local), maison d'exemple chargée depuis une maison vide.
- Écrans connectés (Mes maisons avec compte, partage, Administration) : réponses du serveur simulées dans le navigateur de test, avec des noms et adresses fictifs (exemple.fr). Aucun fichier de l'application n'a été modifié.
- Captures Playwright/Chromium à 1440 × 900 (ordinateur) et 390 × 844 (téléphone), facteur 1 ; 3D rendue par SwiftShader. Test clavier (touche Tab), mesures de contraste WCAG calculées sur les couleurs du code, lecture de src/account/gate.ts, src/app/*.ts et des feuilles de style.
- Gravité — Bloquant : empêche un débutant de réussir ou lui fait perdre son travail. Important : ralentit, trompe ou exclut une partie du public. Confort : finition, cohérence. Effort — S : moins de 2 jours, M : 3 à 8 jours, L : plus de 2 semaines.

## Les constats en un coup d'œil

| # | Gravité | Constat | Effort |
|---|---|---|---|
| 1 | Bloquant | Le premier écran est un mur de connexion, alors que presque personne n'a de compte | S |
| 2 | Bloquant | « Voir l'exemple » remplace la maison de l'utilisateur et fait disparaître « Nouvelle maison » | M |
| 3 | Bloquant | Sur téléphone, l'application expose toute la conception, et dessiner y est presque impossible | L |
| 4 | Important | Navigation principale illisible sur téléphone | M |
| 5 | Important | La première pièce tracée tombe dans une fiche technique au lieu d'un moment gratifiant | M |
| 6 | Important | Maison vide : trop de chemins et de concepts dès la première seconde | M |
| 7 | Important | La sauvegarde est invisible, et un texte affirme un partage qui n'existe pas | S |
| 8 | Important | Barre d'outils du plan : outils sans nom, groupes peu parlants | M |
| 9 | Important | Vocabulaire de métier non expliqué | M |
| 10 | Important | Les messages d'action masquent l'interface et disparaissent trop vite | S |
| 11 | Important | Repères de navigation faux : l'onglet « Maison » s'allume quand on ouvre une tâche du planning | S |
| 12 | Important | Deux mesures d'avancement qui se contredisent | M |
| 13 | Important | Planning et Budget sont enfermés dans un panneau étroit à côté d'une 3D identique | L |
| 14 | Important | Contrastes insuffisants : texte blanc sur orange et orange sur blanc | S |
| 15 | Important | Fenêtres (dialogues) : le focus clavier s'échappe vers l'application derrière | S |
| 16 | Important | Partage : rôles incompréhensibles et retrait d'un membre sans confirmation | M |
| 17 | Confort | Fiche tâche : titre coupé, boutons sur deux lignes, champs en double | S |
| 18 | Confort | « Mes maisons » : appel à la connexion répété, état vide sans explication | S |
| 19 | Confort | Système visuel incohérent : trois styles de bouton principal, quatre styles de lien | M |
| 20 | Confort | Les aides « i » se replient en 6 secondes et disparaissent sur téléphone | S |
| 21 | Confort | Visite 3D : aucun mode d'emploi visible | M |
| 22 | Confort | Administration : actions de même poids, en-tête cassé sur téléphone | S |
| 23 | Confort | Dossier d'urbanisme : sigles et couleurs hors système | S |
| 24 | Confort | Le menu du compte est caché derrière le nom de la maison | S |

## Bloquants

### 1. Le premier écran est un mur de connexion, alors que presque personne n'a de compte

- **Gravité** : Bloquant · **Effort** : S
- **Écran** : Premier lancement (localStorage vierge) — ordinateur et téléphone

**Ce qu'on voit**

Le titre est « Connexion », le bouton orange plein est « Se connecter », puis une phrase dit que les comptes sont ouverts sur invitation. « Continuer sans compte » n'arrive qu'en bas, en bouton secondaire, après un séparateur « ou ». Derrière la fenêtre, l'application vide est visible (en-tête « Ma maison », onglets, animation « Chargement de… » coupée).

![Avant — Le premier écran est un mur de connexion, alors que presque personne n'a de compte](avant-01-connexion.png)

**Pourquoi c'est un problème**

L'action principale ne correspond pas à la situation de la majorité (pas d'invitation). Le débutant comprend « il me faut un compte que je ne peux pas avoir » et repart : c'est la première fuite du tunnel. Rien n'explique non plus ce que fait l'application (proposition de valeur absente). Principes : action principale = tâche la plus fréquente, divulgation progressive (le compte quand il apporte quelque chose : sauvegarde, partage).

**Recommandation**

Remplacer l'écran par un accueil : une phrase de promesse, trois bénéfices illustrés, bouton principal « Commencer ma maison », bouton secondaire « Visiter la maison d'exemple », puis « J'ai déjà un compte · Se connecter » en troisième niveau. Ne plus afficher l'application derrière (fond plein). Garder l'écran de connexion actuel tel quel derrière « J'ai déjà un compte » et pour les liens d'invitation.

**Maquette après** : [mockup-01-accueil-sans-mur.html](mockup-01-accueil-sans-mur.html)

![Après — Accueil sans mur](apres-01-accueil-sans-mur.png)

**Fichiers concernés** : src/account/gate.ts (start, loginScreen), src/account/account.css, index.html

### 2. « Voir l'exemple » remplace la maison de l'utilisateur et fait disparaître « Nouvelle maison »

- **Gravité** : Bloquant · **Effort** : M
- **Écran** : Maison vide → Voir l'exemple, puis « Mes maisons » sans compte

**Ce qu'on voit**

Sans compte, il n'existe qu'une maison locale. Cliquer « Voir l'exemple » charge la « Maison de 1920 (exemple) » dans cette maison même. De retour sur « Mes maisons », il ne reste que la carte de l'exemple : la carte « Nouvelle maison » n'est plus proposée (condition email || !dev dans homeScreen). Le seul moyen de recommencer est « ⋯ › Effacer de cet appareil… ».

![Avant — « Voir l'exemple » remplace la maison de l'utilisateur et fait disparaître « Nouvelle maison »](avant-02-exemple-ecrase.png)

**Pourquoi c'est un problème**

L'exemple est la meilleure porte d'entrée pour un débutant, mais il lui coûte sa propre maison : soit il dessine par-dessus l'exemple (et mélange tout), soit il doit trouver un menu caché et une action destructrice pour commencer. Le seul retour arrière est le « Annuler » d'un message de 5 secondes. Principes : contrôle et liberté de l'utilisateur, prévention des erreurs, exploration sans risque.

**Recommandation**

Faire de l'exemple une maison à part, en lecture seule ou « bac à sable » non enregistré (identifiant dédié, données régénérées à chaque ouverture), avec un bandeau permanent « Vous visitez un exemple · Créer ma maison ». Sur « Mes maisons », toujours afficher : ma ou mes maisons, la carte « Exemple » et la carte « Nouvelle maison ». À terme, autoriser plusieurs maisons locales (local-<id>).

**Maquette après** : [mockup-02-mes-maisons-exemple.html](mockup-02-mes-maisons-exemple.html)

![Après — Mes maisons + exemple](apres-02-mes-maisons-exemple.png)

**Fichiers concernés** : src/account/gate.ts (homeScreen, localSummary, card), src/app/nav.ts (loadSample), src/app/panels.ts (data-sample), src/platform/idb.ts

### 3. Sur téléphone, l'application expose toute la conception, et dessiner y est presque impossible

- **Gravité** : Bloquant · **Effort** : L
- **Écran** : Plan, tâche, dossier — téléphone 390 × 844

**Ce qu'on voit**

Le panneau du bas occupe plus de la moitié de l'écran ; la grille utile fait environ 45 % de la hauteur. La barre d'outils compte 11 icônes de 40 px sans libellé, posée à cheval sur le panneau. Dès qu'une pièce est sélectionnée, le panneau remonte et le message « Pièce créée · Annuler » recouvre les champs. Les aides de dessin sont masquées sous 420 px de large (.hint{display:none}). La fiche tâche (dates, budget, lot, devis, échéancier) et le dossier Cerfa complet s'affichent tels quels, avec des champs coupés (« Démolition des cloisons et dép », « Nous-mêmes + benn »).

![Avant — Sur téléphone, l'application expose toute la conception, et dessiner y est presque impossible](avant-05-plan-mobile.png)

![Avant — Sur téléphone, l'application expose toute la conception, et dessiner y est presque impossible](avant-27-telephone-conception.png)

**Pourquoi c'est un problème**

Le téléphone n'est pas l'outil de la conception (précision, quantité d'informations), mais c'est l'outil du chantier : on y est debout, avec un mètre, un artisan, un ticket de caisse. Aujourd'hui il ne fait bien ni l'un ni l'autre : la conception y est pénible et source d'erreurs (un glissement du doigt déplace un mur), et les gestes de chantier (cocher, photographier, noter une dépense ou une mesure) sont noyés dans les formulaires.

**Recommandation**

Appliquer la décision du propriétaire du produit : sur téléphone, un « mode chantier » (voir la section Stratégie par appareil). Le plan y est en lecture seule (consulter, zoomer, lire les cotes) ; toucher une cote permet de « Noter la mesure réelle » (valeur, photo facultative) sans changer le plan. Ouvrir une fonction de conception (toiture, murs, Cerfa, budget détaillé) affiche un écran « Ceci se prépare sur un grand écran » avec envoi du lien, code QR et consultation. Réafficher les aides sur téléphone.

**Maquette après** : [mockup-21-telephone-plan-mesure.html](mockup-21-telephone-plan-mesure.html)

![Après — Plan en lecture seule et Noter une mesure (téléphone)](apres-21-telephone-plan-mesure.png)

**Fichiers concernés** : src/styles.css (blocs @media max-width 860 et 420), src/app/tools.ts (toolsUI), src/app/panels.ts (sheet), src/app/plan.ts, src/app/hint.ts, nouveau module de détection d'appareil

## Importants

### 4. Navigation principale illisible sur téléphone

- **Gravité** : Important · **Effort** : M
- **Écran** : En-tête de toutes les vues d'une maison, téléphone

**Ce qu'on voit**

Les cinq onglets tiennent dans l'en-tête à côté du retour et du logo : « Maison PlanningBudget Dossier » se touchent, sans espace visible ; le nom de la maison est masqué (.brand span{display:none}) ; sur « Mes maisons » connecté, « Administration » devient une roue dentée sans libellé.

![Avant — Navigation principale illisible sur téléphone](avant-03-onglets-mobile.png)

**Pourquoi c'est un problème**

La navigation globale est le repère n° 1 (« où suis-je, où puis-je aller ? »). Des libellés collés se lisent comme un seul mot, et sans le nom de la maison, rien ne dit dans quelle maison on travaille quand on en a plusieurs.

**Recommandation**

Sur téléphone, passer à une barre d'onglets fixe en bas, propre au mode chantier : Chantier · Plan (lecture) · Tâches · Dépenses · Plus (3D, dossier en lecture, partage, compte) ; 5 cibles d'au moins 56 px, icône + libellé. Garder en haut : retour, nom de la maison, état de sauvegarde, Annuler et un menu ⋯. Sur tablette et ordinateur, garder les onglets en haut, avec une icône, et renommer « Maison » en « Maison 3D ».

**Maquette après** : [mockup-03-onglets-mobile.html](mockup-03-onglets-mobile.html)

![Après — Onglets mobiles](apres-03-onglets-mobile.png)

**Fichiers concernés** : index.html (header, nav), src/styles.css (header, @media 860), src/app/nav.ts, src/app/boot.ts

### 5. La première pièce tracée tombe dans une fiche technique au lieu d'un moment gratifiant

- **Gravité** : Important · **Effort** : M
- **Écran** : Plan, juste après avoir tracé la première pièce

**Ce qu'on voit**

La pièce s'appelle « Pièce 1 », de type « Autre », en gris. Le panneau s'ouvre sur un bouton « Sélectionner plusieurs », puis « Statut : Conservée », « Type : Autre », « État actuel : À rénover » (en rouge), largeur, profondeur, position, hauteur, plafond, trois surfaces, quantités, estimation… Le seul retour est un message « Pièce créée ».

![Avant — La première pièce tracée tombe dans une fiche technique au lieu d'un moment gratifiant](avant-04-premiere-piece.png)

**Pourquoi c'est un problème**

C'est le moment clé du parcours débutant : il vient de réussir son premier geste. Il doit être confirmé et orienté vers la suite. À la place, la pièce est anonyme et grise, la couleur ne vient qu'après avoir trouvé le menu « Type », et le rouge « À rénover » ressemble à une erreur. Le bouton « Sélectionner plusieurs » placé en tête n'a aucun sens à ce stade.

**Recommandation**

Après le tracé, ouvrir une petite bulle ancrée à la pièce : « Quelle pièce est-ce ? » avec des pastilles colorées (Séjour, Cuisine, Chambre, Salle de bain, WC, Entrée, Bureau, Autre…), le nom rempli automatiquement et « Valider ». Puis un encouragement : « Bravo ! Tracez la pièce voisine : elle se collera au mur commun. » Dans la fiche : nom, dimensions en mètres, une question « Que prévoyez-vous dans cette pièce ? » (Rien / Rafraîchir / Rénover / Créer), et le reste replié sous « Plus de détails ». Déplacer « Sélectionner plusieurs » dans la barre d'outils.

**Maquette après** : [mockup-04-premiere-piece.html](mockup-04-premiere-piece.html)

![Après — Première pièce](apres-04-premiere-piece.png)

**Fichiers concernés** : src/app/rooms.ts, src/app/panels.ts (vue room), src/app/select.ts, src/app/ref.ts (TYPES)

### 6. Maison vide : trop de chemins et de concepts dès la première seconde

- **Gravité** : Important · **Effort** : M
- **Écran** : Première ouverture d'une maison, puis rez-de-chaussée vide

**Ce qu'on voit**

Les mêmes boutons « Créer le rez-de-chaussée / Voir l'exemple » apparaissent deux fois (au centre et dans le panneau, où le bouton passe sur deux lignes). Une fois le niveau créé, le panneau d'un niveau vide propose « Tracer une pièce », « Tracer des cloisons », « Façades sur mesure », « Fiche de la maison », « Importer un plan », « Plans en PDF », « Façades · enduit », « Vérification », « Réglages de niveau et unité », « Niveaux », « Raccourcis ». La barre du haut affiche Pièces/Électricité/Plomberie, Existant/Projet, Affichage, + Étage, Toit, + Sous-sol.

![Avant — Maison vide : trop de chemins et de concepts dès la première seconde](avant-06-niveau-vide.png)

**Pourquoi c'est un problème**

Loi de Hick : plus il y a de choix équivalents, plus la décision est lente, et un débutant ne sait pas lequel est le bon. Trois façons de dessiner (pièce, cloisons, façades sur mesure) sans indication de celle à préférer créent de l'hésitation. Les doublons de boutons diluent l'action principale.

**Recommandation**

Un écran « Comment voulez-vous commencer ? » avec une option recommandée (Dessiner pièce par pièce) et deux alternatives (Importer un plan, Voir l'exemple). Dans le panneau, une liste « Vos premiers pas » de 5 étapes cochées automatiquement (tracer une pièce, les pièces voisines, portes et fenêtres, voir en 3D, noter un premier chantier). Masquer façades, vérification, réglages et calques tant qu'il n'y a aucune pièce.

**Maquette après** : [mockup-06-demarrage-guide.html](mockup-06-demarrage-guide.html)

![Après — Démarrage guidé](apres-06-demarrage-guide.png)

**Fichiers concernés** : src/app/panels.ts (emptyUI, vue home l.58-59), src/app/tools.ts

### 7. La sauvegarde est invisible, et un texte affirme un partage qui n'existe pas

- **Gravité** : Important · **Effort** : S
- **Écran** : Toutes les vues d'une maison (mode sans compte)

**Ce qu'on voit**

Aucun indicateur d'enregistrement dans l'en-tête. Le panneau d'accueil d'une maison sans compte dit : « Tout ce que vous saisissez est enregistré et visible par les personnes avec qui vous partagez cette page » ; or sans compte rien n'est partagé, et tout n'existe que dans ce navigateur. Les erreurs d'enregistrement n'apparaissent que dans un message temporaire.

![Avant — La sauvegarde est invisible, et un texte affirme un partage qui n'existe pas](avant-07-sauvegarde.png)

**Pourquoi c'est un problème**

Visibilité de l'état du système : sans repère, le débutant n'ose pas fermer l'onglet ou, pire, croit sa maison sauvegardée en ligne alors qu'un nettoyage du navigateur l'effacera. La phrase fausse mine la confiance (et inquiète : « qui voit ma maison ? »).

**Recommandation**

Ajouter à côté du nom de la maison une pastille d'état : « Enregistré sur cet appareil · à l'instant », « Enregistrement… », « Hors ligne · N modifications en attente », « Non enregistré · Réessayer ». Au clic, expliquer où sont les données, avec « Télécharger une copie » et « J'ai un compte ». Adapter la phrase du panneau au mode (local / partagé).

**Maquette après** : [mockup-07-sauvegarde.html](mockup-07-sauvegarde.html)

![Après — Sauvegarde](apres-07-sauvegarde.png)

**Fichiers concernés** : src/app/save.ts (flush, toast), src/app/panels.ts (l.59), index.html (header), src/styles.css

### 8. Barre d'outils du plan : outils sans nom, groupes peu parlants

- **Gravité** : Important · **Effort** : M
- **Écran** : Plan, ordinateur 1440 × 900

**Ce qu'on voit**

En bas : Sélection, Main (icône seule), « DESSIN » : Tracer une pièce, Mur, puis trois icônes seules (mètre, cote, calque) ; « ÉLÉMENTS » : Porte, Fenêtre, puis deux icônes seules (escalier, poutre). Le nom n'apparaît qu'au survol (attribut title), jamais au toucher. Les libellés disparaissent un à un quand la place manque (classe nolbl).

![Avant — Barre d'outils du plan : outils sans nom, groupes peu parlants](avant-08-barre-outils.png)

**Pourquoi c'est un problème**

Une icône de mètre ruban, une double flèche et une pile de calques ne disent rien à un débutant, et l'habitué perd du temps à survoler. Le regroupement « Dessin / Éléments » range le calque (import d'image) avec les outils de dessin et l'escalier avec les portes.

**Recommandation**

Libellés toujours visibles sur ordinateur, regroupés par intention : Sélection/Déplacer · Dessiner (Pièce, Mur, Escalier) · Poser (Porte, Fenêtre, Poutre/poteau) · Mesurer ▾ (Mètre, Cote, avec une phrase et le raccourci clavier) · Décalquer un plan · Annuler/Rétablir visibles. Sur petite largeur, replier d'abord dans un menu « Plus » plutôt que d'effacer les libellés.

**Maquette après** : [mockup-08-barre-outils.html](mockup-08-barre-outils.html)

![Après — Barre d'outils](apres-08-barre-outils.png)

**Fichiers concernés** : src/app/tools.ts (IC, toolsUI, logique nolbl), src/styles.css (.tz-dock, .grp)

### 9. Vocabulaire de métier non expliqué

- **Gravité** : Important · **Effort** : M
- **Écran** : Fiche pièce, barre du plan, dossier

**Ce qu'on voit**

« Existant / Projet », « Statut : Conservée » à côté de « État actuel : À rénover », « Cloison / Porteur », « Lot », « Cote », « IPN », « Surface nette / Habitable / De plancher », « Plafond : Plat », « Emprise au sol », « PLU », « DPC1… DPC8 ». Statut et état actuel sont deux menus distincts pour une même question : que fait-on de cette pièce ?

![Avant — Vocabulaire de métier non expliqué](avant-09-vocabulaire.png)

**Pourquoi c'est un problème**

Correspondance avec le monde réel : l'application parle comme un maître d'œuvre. Le débutant ne sait pas qu'« Existant » veut dire « la maison aujourd'hui » ni qu'un statut « Conservée » peut coexister avec « À rénover ». Il hésite, ou choisit au hasard, et les calculs (dossier de mairie, budget) deviennent faux.

**Recommandation**

Renommer en langage courant avec le terme métier en second : « Aujourd'hui (existant) / Après travaux (projet) », « Que prévoyez-vous ? Rien / Rafraîchir / Rénover / Créer / Démolir » (fusion statut + état), « Mur porteur (soutient la maison) / Cloison ». Ajouter une bulle « ? » à côté de chaque terme technique, et un petit glossaire accessible depuis le menu ⋯.

**Maquette après** : [mockup-04-premiere-piece.html](mockup-04-premiere-piece.html)

![Après — Première pièce](apres-04-premiere-piece.png)

**Fichiers concernés** : src/app/panels.ts (vue room), src/app/ref.ts, src/app/tools.ts (Existant/Projet), src/app/phase.ts, src/app/dossier.ts

### 10. Les messages d'action masquent l'interface et disparaissent trop vite

- **Gravité** : Important · **Effort** : S
- **Écran** : Plan après une action, ordinateur et téléphone

**Ce qu'on voit**

Sur ordinateur, le message noir « Niveau ajouté · Annuler » apparaît en haut du plan, exactement sur la barre Existant/Projet et Affichage. Sur téléphone, il recouvre les champs de la fiche (Type, Largeur). Il se ferme après 5 secondes ; c'est le seul « Annuler » visible (Ctrl+Z existe mais n'est indiqué nulle part).

![Avant — Les messages d'action masquent l'interface et disparaissent trop vite](avant-10-toast.png)

**Pourquoi c'est un problème**

Un message qui cache des commandes empêche d'enchaîner, et 5 secondes ne suffisent pas pour lire, comprendre et décider d'annuler (WCAG 2.2.1 recommande de laisser le temps). Sans bouton Annuler permanent, l'utilisateur ne sait pas qu'il peut revenir en arrière plus tard.

**Recommandation**

Placer le message en bas à gauche de la zone de plan (au-dessus du bandeau sur téléphone), 8 à 10 secondes, pause au survol et au focus. Ajouter des boutons Annuler/Rétablir permanents dans l'en-tête ou la barre d'outils, avec le raccourci affiché dans l'infobulle (Ctrl+Z / ⌘Z).

**Maquette après** : pas de maquette (changement de comportement, décrit ci-dessus).

**Fichiers concernés** : src/styles.css (#toast l.252-257), src/app/save.ts (toast, undo)

### 11. Repères de navigation faux : l'onglet « Maison » s'allume quand on ouvre une tâche du planning

- **Gravité** : Important · **Effort** : S
- **Écran** : Planning → clic sur une tâche

**Ce qu'on voit**

Depuis l'onglet Planning, ouvrir « Démolition des cloisons… » souligne l'onglet « Maison ». Le lien de retour dit « ‹ Planning ». Dans « Suivi des travaux », on lit « ‹ Planning » puis « Planning » puis le titre.

![Avant — Repères de navigation faux : l'onglet « Maison » s'allume quand on ouvre une tâche du planning](avant-11-onglet-actif.png)

**Pourquoi c'est un problème**

L'utilisateur perd sa position : il croit avoir changé de section. Le doublon « Planning / Planning » ajoute du bruit. Principe : cohérence et visibilité de l'état.

**Recommandation**

Garder l'onglet de la section d'origine actif pour toutes les vues filles (tâche, suivi, paiements). Remplacer le surtitre + retour par un fil d'Ariane cliquable : « Planning › Démolition des cloisons ».

**Maquette après** : [mockup-12-avancement.html](mockup-12-avancement.html)

![Après — Avancement](apres-12-avancement.png)

**Fichiers concernés** : src/app/loader.ts (navCur), src/app/nav.ts (go, backTo), src/app/panels.ts (back, rendu des vues)

### 12. Deux mesures d'avancement qui se contredisent

- **Gravité** : Important · **Effort** : M
- **Écran** : Planning (exemple)

**Ce qu'on voit**

Le grand encart noir du planning annonce « Suivi des travaux · 0 / 16 éléments terminés » alors que la liste juste en dessous montre 4 tâches « Fait » et que la carte de la maison dit « 4 tâches terminées sur 16 ». En l'ouvrant, on découvre qu'il s'agit de 16 portes et fenêtres à remplacer, pas des tâches.

![Avant — Deux mesures d'avancement qui se contredisent](avant-12-suivi.png)

**Pourquoi c'est un problème**

Deux chiffres « sur 16 » différents pour le même mot « travaux » : l'utilisateur ne sait plus lequel croire. L'encart le plus visible est le moins utile au débutant (suivi pièce par pièce destiné à l'artisan).

**Recommandation**

L'encart principal mesure les tâches (« 4 tâches terminées sur 16 », barre terminées / en cours). Le suivi élément par élément devient une ligne secondaire nommée « Suivi des ouvrages posés (portes, fenêtres, murs, poutres) · 0 / 16 posés ».

**Maquette après** : [mockup-12-avancement.html](mockup-12-avancement.html)

![Après — Avancement](apres-12-avancement.png)

**Fichiers concernés** : src/app/panels.ts (boardBtn l.203, vue planning), src/app/wf.ts

### 13. Planning et Budget sont enfermés dans un panneau étroit à côté d'une 3D identique

- **Gravité** : Important · **Effort** : L
- **Écran** : Onglets Maison, Planning, Budget — ordinateur

**Ce qu'on voit**

Sur 1440 px, la même vue 3D occupe 1000 px pour Maison, Planning et Budget ; budget et paiements tiennent dans une colonne de 440 px, où les lignes de paiement passent sur 3 lignes. L'onglet Dossier, lui, utilise toute la largeur : la mise en page change d'un onglet à l'autre.

![Avant — Planning et Budget sont enfermés dans un panneau étroit à côté d'une 3D identique](avant-13-budget-etroit.png)

**Pourquoi c'est un problème**

L'habitué qui suit son budget ou compare des devis a besoin de colonnes, de tris et d'une vue d'ensemble ; une 3D statique n'aide pas à décider d'un paiement. Pour le débutant, trois onglets qui montrent la même image donnent l'impression que rien ne change.

**Recommandation**

Sur ordinateur, afficher Budget et Planning en pleine largeur comme le Dossier : rangée d'indicateurs (enveloppe, payé, reste, imprévus, libre), tableau par lot, paiements à venir avec retards, export tableur ; la 3D devient une vignette liée (survol d'un lot = pièces surlignées). Pour le planning, une vraie frise (diagramme de Gantt) en largeur.

**Maquette après** : [mockup-13-budget-large.html](mockup-13-budget-large.html)

![Après — Budget large](apres-13-budget-large.png)

**Fichiers concernés** : src/app/nav.ts (VIEWS), src/app/panels.ts, src/app/pay.ts (budgetBlocks), src/app/frise.ts, src/styles.css

### 14. Contrastes insuffisants : texte blanc sur orange et orange sur blanc

- **Gravité** : Important · **Effort** : S
- **Écran** : Boutons principaux, liens d'action, avertissements — partout

**Ce qu'on voit**

Texte blanc sur l'orange #ff5b1f (« Se connecter », « Créer le rez-de-chaussée ») : 3,1 : 1. Liens orange sur blanc (« + Étage », « Ajouter un devis », « Façades ») : 3,1 : 1, et 2,8 : 1 sur le fond crème. Avertissements #e08a00 : 2,7 : 1 ; icônes de niveau #b9b6ae : 2,0 : 1.

![Avant — Contrastes insuffisants : texte blanc sur orange et orange sur blanc](avant-14-contraste.png)

**Pourquoi c'est un problème**

WCAG 1.4.3 exige 4,5 : 1 pour le texte courant. Un public large comprend des seniors et des personnes malvoyantes, et l'application s'utilise aussi dehors sur un téléphone, en plein soleil.

**Recommandation**

Garder #ff5b1f comme couleur de marque pour les fonds et les marques, mais écrire en encre #16171b sur les boutons orange (5,8 : 1). Créer un jeton --acc-texte #c2410c pour les liens et textes d'action (5,2 : 1 sur blanc, 4,7 : 1 sur crème). Remplacer #e08a00 en texte par #8a4b0c, #b9b6ae par --mute.

**Maquette après** : [mockup-14-contraste.html](mockup-14-contraste.html)

![Après — Contrastes](apres-14-contraste.png)

**Fichiers concernés** : src/styles.css (:root, .b.p, liens), src/account/account.css

### 15. Fenêtres (dialogues) : le focus clavier s'échappe vers l'application derrière

- **Gravité** : Important · **Effort** : S
- **Écran** : Connexion, partage, menu du compte

**Ce qu'on voit**

Test clavier sur l'écran de connexion : après « Continuer sans compte », la touche Tab envoie le focus sur « Mes maisons », « Ma maison » et « Plan » de l'application grisée en arrière-plan, alors que la fenêtre est déclarée aria-modal. À la fermeture, le focus n'est pas rendu à l'élément d'origine.

![Avant — Fenêtres (dialogues) : le focus clavier s'échappe vers l'application derrière](avant-15-focus.png)

**Pourquoi c'est un problème**

Les personnes qui naviguent au clavier ou avec un lecteur d'écran se retrouvent dans une page inerte et invisible. WCAG 2.4.3 (ordre du focus) et pratique ARIA des dialogues modaux.

**Recommandation**

Rendre l'arrière-plan inerte (attribut inert sur #app) tant qu'un écran de compte est ouvert, piéger Tab dans la fenêtre, rendre le focus à l'élément déclencheur à la fermeture, et donner à chaque fenêtre un aria-labelledby sur son titre.

**Maquette après** : pas de maquette (changement de comportement, décrit ci-dessus).

**Fichiers concernés** : src/account/gate.ts (show, hide), index.html

### 16. Partage : rôles incompréhensibles et retrait d'un membre sans confirmation

- **Gravité** : Important · **Effort** : M
- **Écran** : Mes maisons → Partager (compte connecté)

**Ce qu'on voit**

Le rôle se choisit dans une liste déroulante dont le texte est coupé : « Artisan — consulte tout, met à jo… ». Deux chemins (« Partager » par e-mail, « Ou créer un lien d'invitation ») sans dire lequel choisir. Dans « Membres », « Retirer » supprime l'accès immédiatement, sans confirmation ni annulation (members() dans gate.ts).

![Avant — Partage : rôles incompréhensibles et retrait d'un membre sans confirmation](avant-16-partage.png)

**Pourquoi c'est un problème**

Donner un accès à un artisan ou à un proche est une décision de confiance : il faut voir ce que le rôle permet avant de l'accorder. Une action irréversible qui touche une autre personne doit être confirmée (prévention des erreurs).

**Recommandation**

Remplacer la liste par trois cartes radio (Co-propriétaire, Artisan, Lecteur) avec ce que chacun peut et ne peut pas faire, et un exemple de personne. Un seul bouton principal « Envoyer l'invitation par e-mail », le lien en option secondaire. « Retirer » ouvre une confirmation dans la ligne, avec le nom de la personne.

**Maquette après** : [mockup-16-partage.html](mockup-16-partage.html)

![Après — Partage](apres-16-partage.png)

**Fichiers concernés** : src/account/gate.ts (shareScreen, members), src/account/session.ts (ROLES), src/account/account.css

## Confort

### 17. Fiche tâche : titre coupé, boutons sur deux lignes, champs en double

- **Gravité** : Confort · **Effort** : S
- **Écran** : Planning → une tâche

**Ce qu'on voit**

Le titre « Démolition des cloisons et dépose des sols » est un champ d'une ligne coupé à « Démolition des cloisons ( ». « Créer l'échéancier type » et « Ajouter un paiement » passent sur deux lignes. « Déjà payé (€) » se saisit à la main alors que des paiements cochables existent plus bas. Les montants s'affichent sans séparateur (« 4500 »).

![Avant — Fiche tâche : titre coupé, boutons sur deux lignes, champs en double](avant-17-tache.png)

**Pourquoi c'est un problème**

Lisibilité et cohérence des données : deux sources pour le même montant finissent par diverger.

**Recommandation**

Titre multiligne (textarea auto-ajustée), fil d'Ariane, résumé Prévu / Payé / Reste calculé depuis les paiements, montants formatés (4 500 €), boutons à libellé court (« Échéancier type », « + Paiement »).

**Maquette après** : [mockup-12-avancement.html](mockup-12-avancement.html)

![Après — Avancement](apres-12-avancement.png)

**Fichiers concernés** : src/app/panels.ts (vue task), src/app/pay.ts (taskBlocks)

### 18. « Mes maisons » : appel à la connexion répété, état vide sans explication

- **Gravité** : Confort · **Effort** : S
- **Écran** : Mes maisons, sans compte

**Ce qu'on voit**

« Se connecter » apparaît deux fois (en-tête et bandeau), le bandeau jaune fait deux lignes de texte. La carte « Nouvelle maison » est un grand cadre vide avec un « + » dans un coin. Le menu d'une carte est un « ⋯ » discret.

![Avant — « Mes maisons » : appel à la connexion répété, état vide sans explication](avant-18-accueil.png)

**Pourquoi c'est un problème**

L'écran pousse vers une action que la plupart ne peuvent pas faire, et ne dit pas ce qu'on obtient en créant une maison.

**Recommandation**

Un seul « J'ai un compte » dans l'en-tête, un rappel de sauvegarde court en bas, une carte « Nouvelle maison » avec bouton explicite et promesse (« environ 2 minutes pour la première pièce »), un bouton d'action principal sur chaque carte (« Continuer le plan »).

**Maquette après** : [mockup-02-mes-maisons-exemple.html](mockup-02-mes-maisons-exemple.html)

![Après — Mes maisons + exemple](apres-02-mes-maisons-exemple.png)

**Fichiers concernés** : src/account/gate.ts (homeScreen, card), src/account/account.css

### 19. Système visuel incohérent : trois styles de bouton principal, quatre styles de lien

- **Gravité** : Confort · **Effort** : M
- **Écran** : Toute l'application

**Ce qu'on voit**

Le noir plein sert à la fois d'état choisi (Pièces, Existant, Sélection, Terminé) et de bouton d'action (« Tout » du zoom). L'orange plein sert au bouton principal, l'orange texte aux liens (« + Étage », « Ajouter un devis »), le noir souligné à d'autres liens (« Mot de passe oublié ? »). Le Dossier introduit un bleu (#2e6bd6) absent ailleurs, et des pastilles rouges « À faire » qui ressemblent à des erreurs. Tailles de texte de 11 à 54 px environ, sans échelle définie.

![Avant — Système visuel incohérent : trois styles de bouton principal, quatre styles de lien](avant-19-systeme.png)

**Pourquoi c'est un problème**

Un système cohérent apprend à l'utilisateur ce qui est cliquable et ce qui est important ; chaque exception l'oblige à réapprendre. Pour l'équipe, l'absence de composants nommés ralentit chaque nouvel écran.

**Recommandation**

Fixer un mini-système : 4 boutons (primaire, secondaire, tertiaire, danger), 1 contrôle segmenté pour tous les choix exclusifs, 5 statuts (texte + couleur + forme), 1 style de lien, une échelle typographique (40/26/18/15/13) et d'espacements (4 à 48), icônes avec libellé. Documenter ces jetons en tête de styles.css.

**Maquette après** : [mockup-19-systeme-visuel.html](mockup-19-systeme-visuel.html)

![Après — Système visuel](apres-19-systeme-visuel.png)

**Fichiers concernés** : src/styles.css (.b, .grp, .big, liens), src/app/dossier.ts, src/account/account.css

### 20. Les aides « i » se replient en 6 secondes et disparaissent sur téléphone

- **Gravité** : Confort · **Effort** : S
- **Écran** : Plan, aide en bas de la vue

**Ce qu'on voit**

La consigne (« Glissez pour tracer une pièce… ») s'affiche 6 secondes (OPEN_MS) puis se range dans un petit rond « i ». Sous 420 px de large, elle est entièrement masquée. Aucune aide globale ni visite guidée.

![Avant — Les aides « i » se replient en 6 secondes et disparaissent sur téléphone](avant-20-aide.png)

**Pourquoi c'est un problème**

Un débutant lit lentement et agit pendant qu'il lit ; une aide qui disparaît avant l'action est perdue. Le « i » seul est peu découvrable.

**Recommandation**

Garder l'aide ouverte jusqu'à ce que l'action qu'elle décrit soit réussie une fois (première pièce tracée, première porte posée), puis la replier. La relier à la liste « Vos premiers pas ». Afficher les aides sur téléphone, au-dessus des outils.

**Maquette après** : [mockup-04-premiere-piece.html](mockup-04-premiere-piece.html)

![Après — Première pièce](apres-04-premiere-piece.png)

**Fichiers concernés** : src/app/hint.ts (OPEN_MS, hintBox), src/styles.css (@media max-width:420px .hint)

### 21. Visite 3D : aucun mode d'emploi visible

- **Gravité** : Confort · **Effort** : M
- **Écran** : Maison → Visite

**Ce qu'on voit**

La barre affiche « Visite · Séjour · − + · Quitter » ; l'aide est repliée dans un « i ». Rien n'indique comment avancer, tourner ou changer de pièce. Le panneau de droite continue d'afficher le tableau de bord du chantier, sans lien avec la pièce visitée.

![Avant — Visite 3D : aucun mode d'emploi visible](avant-21-visite.png)

**Pourquoi c'est un problème**

La visite est l'effet « waouh » qui récompense le dessin ; si l'on ne sait pas bouger, il tombe à plat.

**Recommandation**

À l'entrée, un calque d'aide de 3 secondes (« Glissez pour regarder · Flèches ou Z Q S D pour avancer · Touchez une porte pour changer de pièce »), un mini-plan cliquable dans un coin, et le panneau de droite qui affiche la fiche de la pièce visitée (travaux prévus, finitions).

**Maquette après** : pas de maquette (changement de comportement, décrit ci-dessus).

**Fichiers concernés** : src/app/walk.ts (walkBar), src/app/hint.ts, src/app/panels.ts

### 22. Administration : actions de même poids, en-tête cassé sur téléphone

- **Gravité** : Confort · **Effort** : S
- **Écran** : Administration (?admin), compte administrateur

**Ce qu'on voit**

Chaque compte propose « Renvoyer · Modifier · Suspendre · Supprimer » en liens de même taille ; seul « Supprimer » est orange. Sur téléphone, « ← Mes maisons » passe sur deux lignes et touche le logo. Pas de recherche ni de filtre par statut, alors que la liste va grandir.

![Avant — Administration : actions de même poids, en-tête cassé sur téléphone](avant-22-admin.png)

**Pourquoi c'est un problème**

Les actions destructrices doivent être séparées visuellement des actions courantes. Une liste d'invitations doit permettre de retrouver vite une personne.

**Recommandation**

Une action principale par ligne selon le statut (Renvoyer pour une invitation, Modifier sinon) et un menu ⋯ pour Suspendre/Supprimer ; champ de recherche et filtres (Invitation envoyée, Actif, Suspendu) ; en-tête mobile réduit à une flèche retour.

**Maquette après** : pas de maquette (changement de comportement, décrit ci-dessus).

**Fichiers concernés** : src/account/gate.ts (adminScreen, usersList), src/account/account.css

### 23. Dossier d'urbanisme : sigles et couleurs hors système

- **Gravité** : Confort · **Effort** : S
- **Écran** : Dossier → Démarche et pièces à joindre

**Ce qu'on voit**

Le verdict « Il vous faut : Déclaration préalable » est un grand bloc bleu, seule occurrence de cette couleur. Les pièces portent des sigles (DPC1, DPC4…) non expliqués, en rouge « À faire ». Les étapes 5 et 7 sont cochées alors que l'étape 1 ne l'est pas, sans explication. Le texte d'introduction parle de « maquette en mode Existant et Projet ».

![Avant — Dossier d'urbanisme : sigles et couleurs hors système](avant-23-dossier.png)

**Pourquoi c'est un problème**

Ce parcours est l'un des plus anxiogènes pour un débutant (démarches administratives) ; c'est aussi l'un des plus réussis de l'application. Il mérite d'être aligné sur le reste et débarrassé du jargon restant.

**Recommandation**

Verdict en carte encre ou jaune, avec « Pourquoi ? » dépliable ; sigles accompagnés d'une phrase (« DPC1 · Plan de situation : où se trouve le terrain ») ; statuts neutres (À préparer / Prêt) ; étapes cochées expliquées (« fait automatiquement d'après votre plan »).

**Maquette après** : [mockup-19-systeme-visuel.html](mockup-19-systeme-visuel.html)

![Après — Système visuel](apres-19-systeme-visuel.png)

**Fichiers concernés** : src/app/dossier.ts, src/app/cerfa.ts, src/app/urba.ts, src/styles.css

### 24. Le menu du compte est caché derrière le nom de la maison

- **Gravité** : Confort · **Effort** : S
- **Écran** : En-tête d'une maison → clic sur le nom

**Ce qu'on voit**

Le nom de la maison est un bouton (#brand) qui ouvre « Sur cet appareil » (sans compte) ou le partage et les membres (connecté). Rien ne signale qu'il est cliquable.

![Avant — Le menu du compte est caché derrière le nom de la maison](avant-24-menu-compte.png)

**Pourquoi c'est un problème**

Fonction cachée = fonction inexistante pour la plupart des utilisateurs : le partage depuis une maison n'est pas découvert.

**Recommandation**

Un bouton « Partager » explicite dans l'en-tête quand il y a un compte, et un menu ⋯ (compte, impression, réglages, raccourcis) ; le nom de la maison peut ouvrir un renommage direct.

**Maquette après** : [mockup-03-onglets-mobile.html](mockup-03-onglets-mobile.html)

![Après — Onglets mobiles](apres-03-onglets-mobile.png)

**Fichiers concernés** : src/app/boot.ts (#brand), index.html, src/account/gate.ts (accountMenu)

## Stratégie par appareil

Décision du propriétaire du produit : l'application est trop grosse et trop technique pour le téléphone. Le téléphone devient un « mode chantier » ; la conception (plan, murs, ouvertures, toiture, Cerfa, budget détaillé) se fait sur tablette tactile (iPad) et ordinateur. Sur téléphone, le plan est en lecture seule, complété par la fonction « Noter une mesure ».

Notre avis : la répartition est saine et correspond aux usages (on conçoit assis, on suit le chantier debout). Elle simplifie fortement le téléphone, qui n'a plus à porter les 13 outils de dessin. Deux conditions pour qu'elle ne perde personne : (1) l'utilisateur qui n'a qu'un téléphone doit pouvoir découvrir l'application (exemple, visite 3D) et être guidé vers un grand écran ; (2) passer d'un appareil à l'autre suppose que la maison soit la même partout, donc un compte et une synchronisation : sans compte, la maison n'existe que dans un navigateur et « M'envoyer le lien » n'emporte pas les données. Il faut soit ouvrir plus largement les comptes, soit proposer un transfert (export / import ou code de transfert).

### Quelles fonctions sur quel appareil

| Fonction | Téléphone (mode chantier) | Tablette (iPad) | Ordinateur |
|---|---|---|---|
| Voir le tableau de bord du chantier (aujourd'hui, retards) | Oui — écran d'accueil | Oui | Oui |
| Cocher une tâche, changer son état | Oui — sur la ligne, avec annulation | Oui | Oui |
| Prendre et classer des photos | Oui — appareil photo direct | Oui | Import de fichiers |
| Noter une dépense (montant, chantier, ticket) | Oui | Oui | Oui |
| Voir le plan, zoomer, lire les cotes | Oui — lecture seule | Oui | Oui |
| Noter une mesure réelle sur une cote | Oui — le plan ne change pas | Revue : Appliquer / Ignorer | Revue : Appliquer / Ignorer |
| Voir la maison en 3D, visite à hauteur d'yeux | Oui — lecture | Oui | Oui |
| Contacter un artisan, partager la maison | Oui | Oui | Oui |
| Dessiner pièces, murs, portes et fenêtres, escaliers | Non — écran « grand écran » | Oui — tactile, outils libellés | Oui — souris et clavier, raccourcis |
| Toiture, façades, électricité et plomberie (saisie) | Non — consultation | Oui | Oui |
| Créer et planifier les tâches, devis, échéanciers | Non — consultation | Oui | Oui |
| Budget détaillé (enveloppe, lots, export) | Résumé seulement | Oui | Oui — pleine largeur |
| Dossier d'urbanisme et Cerfa | Consultation de l'état et des pièces | Oui | Oui — impression, PDF |
| Administration des comptes | Non | Oui | Oui |

### Seuils d'écran

- Téléphone : plus petit côté de l'écran < 600 px (min(largeur, hauteur)), quel que soit le sens. Un téléphone en paysage reste un téléphone : on ne débloque pas la conception en tournant l'appareil.
- Tablette : plus petit côté ≥ 600 px et pointeur principal tactile (media query pointer: coarse). iPad portrait 1024 × 1366 et paysage 1366 × 1024, iPad mini 744 × 1133, tablettes Android.
- Ordinateur : pointeur fin (pointer: fine) et largeur ≥ 1024 px. Un ordinateur à fenêtre étroite garde la conception mais passe en mise en page compacte (panneau repliable comme sur tablette portrait).
- Pas de détection par le nom de l'appareil (user agent) : les iPad récents se présentent comme des Mac. Toujours laisser une sortie (« Afficher quand même la version complète ») dans le menu ⋯ pour les cas limites, et la mémoriser.

### Navigation sur téléphone et accès à une fonction de conception

- Barre d'onglets en bas : Chantier · Plan · Tâches · Dépenses · Plus. « Plus » regroupe Maison 3D, Dossier (lecture), Budget (résumé), Partager, Compte, Aide.
- En-tête : retour, nom de la maison, état de sauvegarde, et un bouton contextuel (partager, annuler).
- Trois gestes en un toucher depuis l'accueil Chantier : Photo, Dépense, Mesure.
- Ouvrir une fonction de conception (lien partagé vers la toiture, bouton « Modifier », notification) affiche un écran plein : « Ceci se prépare sur un grand écran », avec « M'envoyer le lien par e-mail », « Afficher un code QR à scanner » et « Voir en 3D / consulter ». Jamais de page cassée ni de formulaire coupé.
- Plan en lecture seule : un bandeau discret « Pour modifier le plan, ouvrez la maison sur tablette ou ordinateur · M'envoyer le lien ». Aucun geste ne peut déplacer un mur par erreur.

### Noter une mesure

- Sur téléphone : toucher une cote → feuille « Noter la mesure réelle » : valeur sur le plan, valeur mesurée, écart calculé, photo du mètre facultative, « Enregistrer la mesure ». Le plan ne change pas.
- Sur tablette et ordinateur : bandeau « 1 mesure relevée sur le chantier · par qui, quand ». La revue montre l'écart (3,50 m → 3,42 m, −8 cm), l'effet sur le plan en pointillés (mur décalé, pièces voisines, surfaces et quantités recalculées) et deux boutons : « Appliquer au plan » (annulable) ou « Ignorer » (la mesure reste dans l'historique de la pièce).
- Les mesures relevées alimentent aussi le dossier (cotes vérifiées) et servent de preuve en cas de litige avec un artisan.

### Avant

![Avant — téléphone : tableau de bord, fiche tâche et dossier Cerfa complets](avant-27-telephone-conception.png)

![Avant — iPad portrait 1024 × 1366 : plan limité à 584 px, menu des niveaux sur le plan](avant-25-ipad-portrait.png)

![Avant — iPad paysage 1366 × 1024](avant-26-ipad-paysage.png)

### Après

**Mode chantier (téléphone)** — [mockup-20-mode-chantier.html](mockup-20-mode-chantier.html)

![Après — Mode chantier (téléphone)](apres-20-mode-chantier.png)

**Plan en lecture seule et Noter une mesure (téléphone)** — [mockup-21-telephone-plan-mesure.html](mockup-21-telephone-plan-mesure.html)

![Après — Plan en lecture seule et Noter une mesure (téléphone)](apres-21-telephone-plan-mesure.png)

**Conception sur iPad portrait** — [mockup-22-ipad-portrait.html](mockup-22-ipad-portrait.html)

![Après — Conception sur iPad portrait](apres-22-ipad-portrait.png)

**Revue des mesures sur iPad paysage** — [mockup-23-ipad-paysage-mesure.html](mockup-23-ipad-paysage-mesure.html)

![Après — Revue des mesures sur iPad paysage](apres-23-ipad-paysage-mesure.png)

## Le parcours débutant idéal

Objectif : une maison visible en 3D en moins de 10 minutes, sans avoir lu d'aide.

1. **Accueil (30 s)** — Sur téléphone, l'accueil propose d'abord l'exemple et le lien « Continuer sur ordinateur ou tablette ». Une promesse claire, trois bénéfices. Bouton principal « Commencer ma maison », secondaire « Visiter l'exemple », « J'ai un compte » en retrait. Aucun formulaire.
2. **Nommer la maison (15 s)** — Une seule question : « Comment s'appelle cette maison ? » (exemple : Maison de Saint-Malo), avec en option « Quel type de projet ? » (rafraîchir, rénover, agrandir) pour adapter les conseils.
3. **Choisir sa façon de commencer (10 s)** — « Dessiner pièce par pièce » (recommandé), « Importer un plan », « Voir l'exemple ». La liste « Vos premiers pas » (0/5) apparaît dans le panneau.
4. **Première pièce (1 min, sur tablette ou ordinateur)** — Le rez-de-chaussée est créé automatiquement. Aide visible : « Glissez sur la grille pour tracer votre séjour ». Au relâchement : bulle « Quelle pièce est-ce ? » → Séjour ; la pièce prend sa couleur, son nom, sa surface. Message : « Bravo ! Tracez la pièce voisine : elle se collera au mur commun. » Étape 1/5 cochée.
5. **Deux ou trois pièces de plus (3 min)** — Collage automatique, cotes en mètres, Annuler toujours visible. Après la troisième pièce : « Votre rez-de-chaussée fait 48 m². Ajoutez portes et fenêtres en touchant un mur. »
6. **Premier résultat gratifiant (30 s)** — Bouton « Voir ma maison en 3D » mis en avant : la maison se construit, puis proposition « Visiter à hauteur d'yeux » avec l'aide de déplacement. C'est le moment « waouh » : le dessin devient une maison.
7. **Premier chantier (2 min)** — « Que voulez-vous faire en premier ? » → choix d'un lot (peinture, sols, électricité…) et de pièces ; date et budget approximatifs. Planning et budget se remplissent ; la carte de la maison affiche « 1 chantier prévu ».
8. **Garder, partager, passer au chantier** — Sur téléphone, la même maison s'ouvre en mode chantier (photos, tâches, dépenses, mesures). Pastille « Enregistré sur cet appareil » toujours visible ; à la fin de la liste, rappel doux : « Pour retrouver votre maison sur votre téléphone ou la montrer à un artisan, demandez un accès » ou « Connectez-vous ».

## Feuille de route en trois vagues

### Vague 1 — Ne plus perdre de débutants (2 à 3 semaines)

- Accueil sans mur de connexion (constat 1).
- Exemple séparé et « Nouvelle maison » toujours disponible (constat 2).
- Indicateur de sauvegarde et texte corrigé (constat 7).
- Contrastes et focus des fenêtres (constats 14 et 15).
- Messages d'action mieux placés, Annuler permanent (constat 10).
- Onglet actif et fil d'Ariane (constat 11) ; confirmation du retrait d'un membre (constat 16).

### Vague 2 — Un premier quart d'heure guidé et un vrai mode téléphone (4 à 6 semaines)

- Démarrage « Comment voulez-vous commencer ? » et liste « Vos premiers pas » (constat 6).
- Bulle « Quelle pièce est-ce ? », fiche pièce simplifiée, vocabulaire fusionné (constats 5 et 9).
- Aides persistantes jusqu'à réussite, visibles sur téléphone (constat 20).
- Mode chantier sur téléphone : onglets en bas, plan en lecture seule, Noter une mesure, écran « grand écran requis » (constats 3 et 4, section Stratégie par appareil).
- Barre d'outils libellée et regroupée (constat 8).

### Vague 3 — Pilotage pour les habitués et socle de design (6 à 8 semaines)

- Budget et planning en pleine largeur sur ordinateur, frise de Gantt, export tableur (constat 13) ; conception tactile sur tablette (maquette 22) et revue des mesures relevées (maquette 23).
- Avancement unifié et suivi des ouvrages renommé (constat 12) ; fiche tâche (constat 17).
- Mini-système de composants documenté et appliqué (constat 19) ; dossier aligné (constat 23).
- Visite 3D guidée (constat 21), administration (constat 22), partage par cartes de rôle (constat 16), menu ⋯ (constat 24).

## Cinq victoires rapides

1. **Inverser les boutons du premier écran.** « Continuer sans compte » devient le bouton principal, renommé « Commencer ma maison » ; « Se connecter » passe en secondaire. Quelques lignes dans loginScreen (gate.ts).
2. **Écrire en encre sur les boutons orange.** Une règle CSS (.b.p{color:var(--ink)}) et un jeton --acc-texte #c2410c pour les liens : tous les contrastes passent au-dessus de 4,5 : 1.
3. **Dire la vérité sur la sauvegarde.** Remplacer la phrase « visible par les personnes avec qui vous partagez cette page » en mode sans compte, et ajouter la pastille « Enregistré sur cet appareil » à côté du nom.
4. **Garder l'onglet de la section d'origine allumé.** Quand on ouvre une tâche depuis Planning, l'onglet Planning reste actif (navCur / rendu des vues).
5. **Laisser les aides à l'écran.** Supprimer .hint{display:none} sous 420 px et ne replier l'aide qu'après la première réussite de l'action décrite (hint.ts).

## Fichiers de ce dossier

- `avant-XX-sujet.png` : captures de l'application actuelle.
- `mockup-XX-sujet.html` : maquettes autonomes (CSS intégré), à ouvrir dans un navigateur.
- `apres-XX-sujet.png` : rendu des maquettes.
- `index.html` : ce rapport mis en page, avant/après côte à côte.
