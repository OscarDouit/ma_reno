# Passe 5 · Navigation sur ordinateur

_24 décembre 2026 · commit audité : c525b8d (main, vagues 1 à 5) · le premier des deux experts du parcours utilisateur. Le téléphone et les rôles : [navigation-telephone.md](navigation-telephone.md)._

## En bref

**Note : 6,5/10 pour la navigation.** Les cinq onglets sont clairs, on sait presque toujours où l'on est, et une tâche s'ouvre et se referme très bien. Mais cette qualité s'arrête aux tâches : partout ailleurs, « Précédent » fait sortir de l'onglet, recharger la page fait perdre sa place, et trois commandes échouent ou ramènent au mauvais endroit.

**15 constats** : 0 bloquant, 9 importants, 5 de confort, 1 piste d'excellence. Aucun parcours essayé n'a fait perdre de travail.

**Trois priorités**

1. **NO1, NO2, NO3** : réparer ce qui trompe, c'est-à-dire « Toit » qui se quitte en deux clics, le menu ⋯ sans effet et « Situer la maison » qui ne revient jamais au Dossier. Effort S chacun.
2. **NO4, NO5, NO6** : toujours retrouver sa place, avec une adresse par écran. « Précédent », le rechargement et « Continuer » en découlent.
3. **NO7, NO8** : relier le plan et les travaux dans les deux sens, et montrer l'état du chantier dès l'ouverture.

## Méthode et limites

- Parcours joués avec Playwright et Chromium, 1440 × 900, sur une maison neuve de l'appareil, sur la maison d'exemple, et sur une copie de l'exemple enregistrée sur l'appareil (l'exemple se régénère à chaque rechargement et fausserait la mesure). Mise en page de la fiche tâche vérifiée aussi à 1024 et 1920 px.
- Débutant : accueil, première pièce, seconde pièce, porte, 3D, planning, budget, dossier. Habitué : reprendre, retrouver une tâche, aller du plan aux travaux et retour, compléter le dossier.
- Jamais la production, aucun compte réel : construction avec une adresse fictive. Les maisons en ligne n'ont pas été rejouées ici.
- **Vu en vrai** : constaté à l'écran. **Déduit du code** : lu, non reproduit. Les notes et les gains attendus sont un jugement d'expert, pas une mesure auprès d'utilisateurs.
- Scripts : `audit-passe-5/navigation-ordinateur/` dans les fichiers du projet.

## Ce qui est excellent, à garder

- **La tâche** : « Précédent » la ferme, « Suivant » la rouvre, Échap aussi la ferme, et le planning revient à la même hauteur.
- **Le fil d'Ariane juste** : une tâche ouverte depuis le Bureau affiche « Bureau › Démolition… » et ramène au Bureau.
- **La pièce suit** : une pièce choisie dans le plan reste choisie dans la 3D, et « Modifier sur le plan » fait le chemin inverse.
- **Le zoom du plan** est conservé après un passage par un autre onglet.
- **Les titres de page** nomment l'écran puis la maison : utile dans les onglets et l'historique du navigateur.
- **« Annulé : Bureau à rafraîchir · Rétablir »**, même depuis un autre onglet : on sait ce qui vient de changer.
- **L'écran de départ** : une question, trois chemins, un seul recommandé ([capture](captures/navigation-ordinateur/01-depart.png)).

## Le test des 13 vues

Chaque vue ouverte après un passage par un autre onglet, puis « Précédent ». Le rechargement a été mesuré séparément sur 6 cas.

| Vue | « Précédent » | Attendu |
|---|---|---|
| Tâche | **ferme la tâche** | oui |
| Pièce (plan) · Pièce (3D) | sort vers l'onglet d'avant | fermer la pièce |
| Quantités et estimation | sort du Budget | revenir au Budget |
| Suivi des poses | sort du Planning | revenir au Planning |
| Fiche de la maison · Plans en PDF · Plan de fond | sort du Plan | revenir au Plan |
| Les mots du bâtiment | sort de l'onglet | revenir à l'écran lu |
| Visite 3D | sort de la 3D | quitter la visite |
| Électricité · Étage · Toit | sort du Plan | normal pour un réglage de vue, sauf pour Toit |

| Rechargement (F5) depuis | On retrouve |
|---|---|
| Planning | le Planning : correct |
| Une tâche | le Planning, tâche fermée |
| Quantités | le Budget |
| Une pièce | le Plan, pièce fermée |
| L'étage | le rez-de-chaussée |
| Le calque Électricité | le calque Pièces |

## Le coût des trajets

| Trajet | Aujourd'hui | Objectif | Constat |
|---|---|---|---|
| Reprendre là où l'on s'était arrêté, depuis « Mes maisons » | « Continuer », puis tout le chemin à refaire | 1 clic | NO5 |
| Quitter le plan de toiture | 2 clics sur le même niveau | 1 | NO1 |
| Du Dossier au cadastre, puis retour au Dossier | 2 retours qui n'y mènent pas, puis l'onglet | 1 retour | NO3 |
| D'une tâche au plan de sa pièce | 3 clics (Plan, niveau, pièce), de mémoire | 1 | NO7 |
| D'une pièce du plan à ses travaux | « Voir en 3D », puis défiler | 0, visibles sur place | NO7 |
| Savoir ce qui est en retard à l'ouverture | 1 clic, sur un onglet nommé « Maison 3D » | 0 | NO8 |
| Retrouver « Peinture de toute la maison » dans le planning | défiler : la ligne est à 1 600 px, l'écran en montre 847 | taper 3 lettres | NO15 |
| De l'exemple à sa première pièce | 3 clics, dont l'accueil une seconde fois | 2 | NO12 |

## Constats

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| NO1 | Important | S | Le plan de toiture ne se quitte qu'au second clic | Vu |
| NO2 | Important | S | « Plans en PDF » et « Raccourcis » du menu ⋯ peuvent rester sans effet | Vu |
| NO3 | Important | S | « Situer la maison » ne ramène jamais au Dossier | Vu |
| NO4 | Important | M | « Précédent » et le rechargement ne connaissent que les onglets et les tâches | Vu |
| NO5 | Important | S | « Continuer » ne continue pas : toujours le plan du rez-de-chaussée | Vu |
| NO6 | Important | S | Première session : recharger fait sortir de la maison | Vu |
| NO7 | Important | M | Le plan et les travaux s'ignorent | Vu |
| NO8 | Important | M | Le tableau de bord du chantier est caché dans « Maison 3D » | Vu |
| NO9 | Important | S | Le guide du débutant disparaît au moment où il sert | Vu |
| NO10 | Confort | S | Le retour et les onglets font perdre la hauteur de lecture | Vu |
| NO11 | Confort | S | Le niveau choisi ne suit pas entre le plan et la 3D | Vu |
| NO12 | Confort | S | Sortie de l'exemple : « Créer ma maison » ramène à la case départ | Vu |
| NO13 | Confort | S | Fiche tâche : niveaux et « Supprimer » hors de la colonne | Vu |
| NO14 | Confort | S | Recliquer sur « Plan » ne ramène pas à la vue d'ensemble | Vu |
| NO15 | Excellence | M | Aller partout au clavier (complète Q78) | Vu |

### NO1. Le plan de toiture ne se quitte qu'au second clic

- **Important · effort S** · Vu en vrai, cause déduite du code

**Ce qu'on voit.** Plan, « Toit », puis « Rez-de-chaussée » : la légende change, mais la toiture reste affichée et « Toit » reste allumé. Il faut cliquer une seconde fois sur le même niveau. Aucun bouton de retour, et Échap n'en sort pas.

![NO1](captures/navigation-ordinateur/07-toit-apres-un-clic.png)

**Pourquoi c'est un problème.** Le débutant croit que l'app ne répond pas, ou qu'il a perdu ses pièces sous le toit.

**Recommandation**

- Quitter le mode toiture avant de redessiner, dès le premier clic. Aujourd'hui, l'état change après le dessin, sans nouveau dessin.
- Ajouter « Plan › Toiture » en tête du panneau et faire sortir avec Échap.
- Test : Toit, un clic sur un niveau, le plan de ce niveau s'affiche.

**Fichiers** : src/app/roofui.ts:418, src/app/tools.ts:224

### NO2. « Plans en PDF » et « Raccourcis » du menu ⋯ peuvent rester sans effet

- **Important · effort S** · Vu avec Électricité (les deux commandes) et Toit (« Plans en PDF ») ; déduit pour Plomberie

**Ce qu'on voit.** Si le calque Électricité est resté ouvert, « Plans en PDF » choisi depuis le Budget mène au panneau Électricité. « Raccourcis clavier et souris » aussi. Aucun message.

![NO2](captures/navigation-ordinateur/08-menu-sans-effet-electricite.png)

**Pourquoi c'est un problème.** La commande semble en panne, et rien ne relie l'échec à un calque ouvert plus tôt.

**Recommandation**

- Ouvrir directement la vue PDF, au lieu de cliquer par programme sur un bouton du panneau, absent de ces calques.
- Montrer les raccourcis dans une fenêtre, par-dessus l'écran en cours, ouverte aussi par la touche « ? ».

**Fichiers** : src/app/hmenu.ts:86-87

### NO3. « Situer la maison » ne ramène jamais au Dossier

- **Important · effort S** · Vu en vrai

**Ce qu'on voit.** Dossier, « Situer la maison → » : l'écran du cadastre propose « ‹ Plans en PDF ». Un clic mène aux plans en PDF, le suivant au Plan, alors que l'adresse indique encore `#dossier`. « Dessiner la toiture → » n'offre aucun retour non plus, mais là « Précédent » fonctionne.

![NO3](captures/navigation-ordinateur/09-situer-depuis-dossier.png)

**Pourquoi c'est un problème.** Le Dossier demande de sortir pour se compléter. La personne pressée perd son étape en plein formulaire de 6 448 px de haut.

**Recommandation**

- Retenir l'origine, comme pour une tâche : « Dossier › Situation et cadastre ».
- Au retour, rouvrir la même étape à la même hauteur.
- Même règle pour la toiture : « ‹ Retour au dossier ».

**Fichiers** : src/app/nav.ts:51, src/app/site.ts:275, src/app/panels.ts (vue `site`), src/app/roofui.ts:417

### NO4. « Précédent » et le rechargement ne connaissent que les onglets et les tâches

- **Important · effort M** · Vu en vrai sur 13 vues · complète Q17, corrigé seulement pour les tâches

**Ce qu'on voit.** Budget, « Quantités et estimation », « Précédent » : on quitte le Budget. Même chose pour neuf écrans (tableau plus haut). Recharger referme la tâche, la pièce, le niveau et le calque. L'adresse d'une tâche ouverte est `#planning` : l'ouvrir ailleurs montre le planning, pas la tâche.

**Pourquoi c'est un problème.** « Précédent » ferme une tâche mais pas une pièce : la personne n'ose plus s'en servir. Et impossible d'envoyer « regarde cette tâche » à son conjoint.

**Recommandation**

- Une adresse par écran : `#planning/tache/…`, `#budget/quantites`, `#plan/etage/cuisine`, `#dossier/3`.
- Une entrée d'historique par écran. Remplacer l'entrée en cours pour le niveau et le calque, sinon « Précédent » devient interminable.
- « Copier le lien » sur une tâche, dans une maison en ligne.
- Une seule règle avec le téléphone (NT7).

**Fichiers** : src/app/nav.ts:47, src/app/retour-bureau.ts, src/app/boot.ts:15-18

### NO5. « Continuer » ne continue pas

- **Important · effort S** · Vu en vrai

**Ce qu'on voit.** On quitte le Budget par « Mes maisons », puis « Continuer » : c'est le plan du rez-de-chaussée qui s'ouvre. « Précédent », lui, ramène bien au Budget.

![NO5](captures/navigation-ordinateur/06-continuer-rouvre-le-plan.png)

**Pourquoi c'est un problème.** Le bouton promet une reprise. Avec 30 minutes le soir, chaque ouverture commence par refaire le chemin.

**Recommandation**

- Retenir, par maison et par appareil, l'onglet, le niveau et la fiche ; les rouvrir.
- Sur la carte : « Continuer · Budget ».
- Au-delà de quelques jours, ouvrir plutôt le résumé (NO8) avec un lien « Reprendre : Cuisine, à l'étage ».

**Fichiers** : src/account/gate.ts:117-125, src/app/boot.ts:18

### NO6. Première session : recharger fait sortir de la maison

- **Important · effort S** · Vu en vrai, cause lue dans le code

**Ce qu'on voit.** « Commencer ma maison » ouvre la maison sans changer l'adresse, qui reste `/`. Après deux pièces dessinées, F5 mène à « Mes maisons ». Si rien n'est encore dessiné, la liste dit « Créez votre première maison ». Et « Précédent », juste après « Commencer », quitte le site.

![NO6](captures/navigation-ordinateur/04-recharge-premiere-session.png)

**Pourquoi c'est un problème.** Les pièces sont bien là, mais la première réaction est « j'ai tout perdu ». Le premier quart d'heure est le plus fragile.

**Recommandation**

- Passer à `?m=local` dès « Commencer ma maison », avec une entrée d'historique : F5 reste sur place, « Précédent » revient à l'accueil.

**Fichiers** : src/account/gate.ts:318, 368-372

### NO7. Le plan et les travaux s'ignorent

- **Important · effort M** · Vu en vrai

**Ce qu'on voit.** Sur le plan, la fiche du Bureau ne mentionne aucune tâche, alors qu'il y en a six : on ne les voit que dans la 3D. À l'inverse, dans une tâche, les pièces sont des cases à cocher, sans lien vers le plan. Sous « Commence après », la tâche citée ne s'ouvre pas.

![NO7](captures/navigation-ordinateur/11-piece-sans-travaux.png)

**Pourquoi c'est un problème.** Le lien entre plan, travaux et budget est la force de Ma Réno (passe 4). Ici, il existe dans les données mais pas dans la navigation.

**Recommandation**

- Fiche de pièce du plan : « Travaux · 2 terminées sur 6 », la liste, « Ajouter une tâche ». Reprendre le bloc de la fiche 3D.
- Tâche : un mini-plan avec ses pièces allumées, comme dans le Budget. Un clic ouvre la pièce, les cases restent sous « Modifier ».
- Rendre cliquable le nom de chaque tâche sous « Commence après ».

**Fichiers** : src/app/panels.ts:165-193, 227-250, src/app/liens.ts

### NO8. Le tableau de bord du chantier est caché dans « Maison 3D »

- **Important · effort M** · Vu en vrai

**Ce qu'on voit.** Tâches en cours, retards, suite du chantier et argent payé n'ont qu'un seul écran commun : le panneau de l'onglet « Maison 3D ». Une maison dont le chantier est lancé s'ouvre pourtant sur le plan du rez-de-chaussée, qui ne signale aucun des 2 retards ni des 6 paiements dus.

![NO8](captures/navigation-ordinateur/13-tableau-de-bord-dans-la-3d.png)

**Pourquoi c'est un problème.** Le nom de l'onglet ne laisse pas deviner ce contenu. Une fois le plan dessiné, la question de chaque ouverture devient « où en est-on ? ».

**Recommandation**

- Dès la première tâche, un onglet « Chantier » en tête, du même nom qu'au téléphone : à faire cette semaine, retards, prochains paiements, dernière pièce ouverte. Chaque ligne mène à son objet.
- La 3D garde ce qui la concerne : pièces, visite, date affichée.
- À trancher par Oscar, car cela ajoute un sixième onglet. Solution minimale : ce même résumé en tête du panneau du Plan.

**Fichiers** : src/app/panels.ts:207-217, src/app/nav.ts:36, index.html (nav)

### NO9. Le guide du débutant disparaît au moment où il sert

- **Important · effort S** · Vu en vrai

**Ce qu'on voit.** « Vos premiers pas » n'existe que dans la vue d'ensemble du Plan. Dès la première pièce, sa fiche prend la place du guide. Après deux pièces, une porte et la 3D (étape 4), l'étape 5 « Noter une première tâche » n'est affichée nulle part tant qu'on ne revient pas au Plan.

![NO9](captures/navigation-ordinateur/03-3d-sans-guide.png)

**Pourquoi c'est un problème.** Un message d'encouragement (1/5) aide au début, puis s'efface. Le chemin s'arrête à la 3D, juste avant ce qui fait revenir : planning et budget.

**Recommandation**

- Une ligne fixe en haut du panneau, sur tous les écrans tant que le guide n'est pas fini : « 4 sur 5 · Noter une première tâche → ».
- En 3D : « Votre maison est debout. Que voulez-vous faire en premier ? » mène à l'étape 5.

**Fichiers** : src/app/steps.ts, src/app/panels.ts:207 (vHome), 315 (en-tête du panneau)

### NO10. Le retour et les onglets font perdre la hauteur de lecture

- **Confort · effort S** · Vu en vrai

**Ce qu'on voit.** Dossier ou Budget défilé, lexique ouvert puis « Retour » : la page repart du haut. Même chose après « Quantités » ou un aller-retour par les onglets. Le bouton « Précédent » du navigateur, lui, rend la hauteur (2 000 px mesurés dans le Dossier).

**Pourquoi c'est un problème.** Lire la définition d'un mot coûte la place dans un dossier haut de plus de sept écrans.

**Recommandation**

- Se servir de `reprendre()` pour tous les retours et les onglets. Un second clic sur l'onglet courant remonte en haut.
- Ouvrir le lexique par-dessus la page, sans la quitter.

**Fichiers** : src/app/nav.ts:43-68, src/app/retour-bureau.ts:20

### NO11. Le niveau choisi ne suit pas entre le plan et la 3D

- **Confort · effort S** · Vu en vrai

**Ce qu'on voit.** « Étage » sur le plan, puis 3D : « Toute la maison ». « Combles » en 3D, puis Plan : on retrouve l'étage. Une pièce choisie, elle, suit bien.

**Pourquoi c'est un problème.** On travaille un niveau à la fois ; il faut le rechoisir à chaque passage.

**Recommandation**

- De la 3D vers le plan : ouvrir le niveau isolé.
- Du plan vers la 3D : garder toute la maison, mais mettre en évidence le niveau et cadrer dessus.

**Fichiers** : src/app/nav.ts:45, src/app/scene3d.ts

### NO12. Sortie de l'exemple : « Créer ma maison » ramène à la case départ

- **Confort · effort S** · Vu en vrai

**Ce qu'on voit.** Nouveau visiteur : l'exemple, « Créer ma maison », puis à nouveau l'accueil, où il faut toucher « Commencer ma maison ». Avec une maison « Chez nous » déjà nommée, le même bouton mène à « Mes maisons ».

![NO12](captures/navigation-ordinateur/14-exemple-creer-ma-maison.png)

**Pourquoi c'est un problème.** Le bouton demande deux fois la même décision, au moment où l'envie est la plus forte.

**Recommandation**

- Sans maison : ouvrir directement l'écran « Comment voulez-vous commencer ? ».
- Avec une maison : « Revenir à Chez nous ».

**Fichiers** : src/app/panels.ts:75 (bandeau), src/account/gate.ts:368

### NO13. Fiche tâche : niveaux et « Supprimer » hors de la colonne

- **Confort · effort S** · Vu à 1024, 1440 et 1920 px, cause probable lue dans les styles

**Ce qu'on voit.** Les titres « Sous-sol », « Étage »… et « Supprimer cette tâche » sont collés au bord gauche (32 px), loin de la colonne centrée (340 px à 1440).

![NO13](captures/navigation-ordinateur/12-tache-pieces-et-alignement.png)

**Pourquoi c'est un problème.** Le nom du niveau ne se rattache plus à ses pièces, et la page semble cassée.

**Recommandation**

- Une marge écrite dans l'élément semble l'emporter sur le centrage de la feuille de style : ne régler que le haut et le bas.

**Fichiers** : src/app/panels.ts:245-250, src/styles.css:862-863

### NO14. Recliquer sur « Plan » ne ramène pas à la vue d'ensemble

- **Confort · effort S** · Vu en vrai

**Ce qu'on voit.** Dans Toit ou Électricité, un clic sur l'onglet « Plan » ne change rien. Après un détour par le Budget, on retrouve aussi la toiture au lieu de ses pièces. Planning et Budget proposent en outre « Voir la maison en 3D », qui double l'onglet voisin.

**Pourquoi c'est un problème.** L'onglet courant est la sortie de secours habituelle. Ici, elle ne répond pas.

**Recommandation**

- Un clic sur l'onglet courant ramène à sa vue d'ensemble : pièces, niveau en cours, haut de page.
- Remplacer « Voir la maison en 3D » par un lien qui apporte quelque chose, comme « Voir le chantier avancer », avec la frise de dates lancée.

**Fichiers** : src/app/nav.ts:37-49, src/app/wide.ts

### NO15. Aller partout au clavier

- **Excellence · effort M** · Vu en vrai · complète Q78, déjà prévu

**Ce qu'on voit.** Aucun champ de recherche ni filtre dans le planning, et Ctrl+K ne fait rien. Le planning mesure 1 912 px, le Dossier 6 448 px, pour 847 px visibles.

**Pourquoi c'est un problème.** [Linear](https://linear.app/docs/search) et [Notion](https://www.notion.com/fr/help/search) placent la recherche au centre de la navigation. Avec 16 pièces et 16 tâches, c'est déjà utile ici.

**Recommandation**

- Ctrl+K : pièces, tâches, artisans, écrans et actions dans une seule liste, avec les derniers ouverts en premier.
- Une loupe visible dans l'en-tête : la plupart des particuliers ne devineront pas le raccourci.
- À faire après NO4 : chaque résultat est une adresse.

**Fichiers** : nouveau module, src/app/nav.ts, src/app/hmenu.ts

## Notes par écran, côté navigation

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Accueil et écran de départ | 7,5 | Adresse de la maison dès le premier clic (NO6), sortie de l'exemple directe (NO12) |
| Mes maisons | 7,5 | « Continuer » qui reprend vraiment (NO5) |
| Plan | 6 | Sortir de Toit en un clic (NO1), travaux dans la fiche de pièce (NO7), retours complets (NO4) |
| Maison 3D et visite | 7 | « Précédent » quitte la visite (NO4), niveau partagé (NO11), rôle clair (NO8) |
| Planning et tâche | 7,5 | Pièces et tâches liées cliquables (NO7), lien de tâche (NO4), recherche (NO15) |
| Budget | 7 | Retour depuis Quantités à la même hauteur (NO4, NO10) |
| Dossier | 5,5 | Retour au dossier après chaque détour (NO3), étape et hauteur gardées (NO10) |
| Menu ⋯ | 6 | Des commandes qui marchent partout (NO2) |

## Ce que serait une navigation parfaite

Six règles, à vérifier par des tests automatiques :

1. **Chaque écran a une adresse.** Recharger ou partager le lien redonne le même écran.
2. **« Précédent » défait le dernier pas**, jamais deux.
3. **Le lien de retour nomme l'endroit d'où l'on vient**, et y ramène à la même hauteur.
4. **Tout nom est une porte** : une pièce, une tâche ou un artisan cités s'ouvrent d'un clic.
5. **L'app rouvre là où l'on était**, ou montre ce qui presse.
6. **L'onglet courant ramène toujours à sa vue d'ensemble.**

## Ordre conseillé

| Étape | Constats | Effort | Note attendue |
|---|---|---|---|
| A. Réparer ce qui trompe | NO1, NO2, NO3, NO5, NO6, NO9, NO13 | S chacun | 7,5 |
| B. Toujours retrouver sa place | NO4, NO10, NO11, NO12, NO14, avec NT7 au téléphone | M, puis S | 8,5 |
| C. Tout relier | NO7, NO8, NO15 | M chacun | 9,5 |

Le dernier demi-point demande de regarder de vraies personnes s'en servir : cinq particuliers, une heure chacun, sans aide.

## Constats précédents revérifiés

| N° | Sujet | État |
|---|---|---|
| 11 | Onglet actif et fil d'Ariane | Corrigé, sauf Situation et cadastre (NO3) |
| P4 | Échap ne quitte plus Planning, Budget, Dossier | Corrigé (Budget et Dossier rejoués ; dans le Planning, Échap ferme bien une tâche ouverte) |
| N16 | Un seul « Continuer » dans Mes maisons | Corrigé, mais il ne reprend pas la place (NO5) |
| Q17 | Garder sa place | Partiel : tâches seulement (NO4, NO10) |
| Q67 | Titre par écran | Corrigé |
| Q78 | Recherche et Ctrl+K | À faire, comme prévu (NO15) |
