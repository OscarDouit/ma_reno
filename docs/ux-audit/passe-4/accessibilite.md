# Passe 4 · Accessibilité

_Rôle 6 du panel (`AUDITEURS.md`). Commit audité : **13703f5**. 23 décembre 2026._

## En bref

**Note : 6 / 10** (7 à la passe 3). Ce n'est pas une régression : les noms, le contraste des textes et la création d'une pièce au clavier ont progressé. La note baisse parce que cette passe a rempli des formulaires entiers au clavier et zoomé l'écran, ce que les précédentes n'avaient pas fait.

Les contrôles automatiques sont presque tous verts. L'usage réel au clavier, lui, ne tient pas : **dès qu'on valide un champ ou qu'on appuie sur un bouton du panneau, le focus disparaît** et il faut repartir du haut.

Constats : **1 bloquant, 7 importants, 8 de confort, 2 d'excellence.**

Trois priorités :

1. **A1** : garder le focus quand le panneau et les barres se redessinent.
2. **A2** : ne plus déplacer ni supprimer une pièce quand le focus est ailleurs que sur le plan.
3. **A4** : rendre le plan, le planning et le budget utilisables à 200 et 400 %.

## Méthode et limites

- Application construite avec une adresse de base fictive (`https://base.exemple.invalid`). Un premier build normal avait été fait, puis effacé et refait : son serveur local a été arrêté sans qu'aucune page y soit ouverte. Pendant les parcours, tout hôte extérieur était bloqué ; aucune requête n'en a visé un.
- axe-core 4.14.1, installé hors du dépôt, règles WCAG 2.0 à 2.2 A et AA et bonnes pratiques : 31 écrans ou états, en clair et en sombre (20 sur ordinateur, 11 sur téléphone).
- Playwright et Chromium : clavier seul, arbre d'accessibilité du navigateur, fenêtres de 720 × 450 et 360 × 225 px (équivalent d'un écran 1440 × 900 zoomé à 200 et 400 %), 320 × 640, espacement de texte WCAG 1.4.12, quatre simulations de vision des couleurs, animations réduites, couleurs forcées (le contraste élevé de Windows), iPhone 13 et iPad simulés.
- **Non fait** : essai avec un vrai lecteur d'écran (NVDA, VoiceOver, TalkBack), avec des personnes concernées, examen des PDF produits, écrans de connexion et de partage. Ce que « dit » un lecteur d'écran est déduit de l'arbre d'accessibilité.
- Sauf mention « déduit du code », chaque constat est **vu en vrai**.

## Points des passes précédentes liés à ce rôle

| Constat | Statut | Ce qui a été vérifié |
|---|---|---|
| P4 Échap quitte la page | corrigé | Menu ⋯ ouvert sur Dossier et Budget, Échap : on reste sur la page, focus rendu au bouton |
| P5 Pièce au clavier | corrigé pour les pièces | Du départ : 15 tabulations jusqu'à « entrer les dimensions au clavier », puis 400, 350, Entrée ([capture](captures/accessibilite/13-piece-au-clavier.png)). Portes, fenêtres et murs restent impossibles (A3) |
| P6 Barre du haut à 1000 px | corrigé | Rien de coupé à 1000 px |
| P7 Fenêtres en pavés noirs | corrigé | Vitrages lisibles en sombre |
| P13 Noms accessibles | corrigé | Nom de la maison annoncé, lien retour « Mes maisons » |

## À garder

- **Focus visible partout** : contour orange net sur les arrêts parcourus à l'ordinateur. Seule exception relevée : un arrêt à l'intérieur du champ « Date de naissance » du Dossier.
- **Contraste des textes** : une seule erreur axe-core sur 62 contrôles d'écran (A14).
- **Menu ⋯, listes de choix, bulles « ? » et pastille** : ouverture, flèches, Échap et retour du focus corrects.
- **Animations réduites respectées** : aucune animation en cours sur Maison, Plan, Planning et Dossier, 3D immobile au repos.
- **Le plan se lit sans couleur** : nom et surface dans chaque pièce, murs très contrastés ([capture](captures/accessibilite/11-plan-sans-couleur.png)).
- **Visite 3D au clavier** : elle avance aux flèches, Échap en sort.
- **Aucun défilement horizontal de la page**, même à 320 px de large.
- **Annuler toujours présent dans l'en-tête**, et message qui attend tant qu'on le survole ou que le focus y est.

## Notes par écran

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Accueil et Mes maisons | 9 | Titres sans saut de niveau (h1 puis h3) dans Mes maisons |
| Écran de départ | 7,5 | Focus posé sur le premier choix après « Commencer », barre de progression nommée |
| Plan | 4,5 | Focus conservé, portes et murs au clavier, raccourcis limités au plan, zoom 200 % utilisable |
| Maison (3D) | 6 | 3D nommée, rotation et zoom par boutons, boutons de statut qui nomment la tâche |
| Visite | 7,5 | Focus posé dans la barre de visite à l'entrée |
| Planning | 6 | État de chaque tâche écrit et annoncé, barres à 3:1, lots en titres, reflux à 400 % |
| Fiche tâche | 4,5 | Focus conservé après chaque champ, titre h2 |
| Budget | 6 | Boutons de paiement nommés, bords visibles, tableau relié à son titre |
| Dossier | 5,5 | Focus conservé, remplissage automatique, planches agrandies au clavier, étapes nommées |
| Téléphone | 7,5 | Focus conservé après « Marquer terminée », cibles de 44 px partout, étapes du dossier nommées |

## Mesures et objectifs

| Mesure | Aujourd'hui | Objectif |
|---|---|---|
| Tabulations pour créer une tâche avec titre, budget et durée | 24 | 6 au plus |
| Actions testées sur ordinateur qui perdent le focus | 20 sur 24 | 0 |
| Tabulations avant d'atteindre le panneau du Plan | 41 | 2 (lien d'évitement) |
| Hauteur utile du panneau à 400 % (225 px de haut) | 95 px | toute la page |
| Contraste du bord des champs, clair et sombre | 1,26 et 1,34 | 3 |
| Contraste du focus sur blanc, grille, fond doux | 3,10 · 2,87 · 2,79 | 3 partout |
| Règles WCAG axe-core en erreur, tous écrans | 6 | 0 |
| Critères RGAA conformes sur les 5 écrans | 52 % | 100 % |

Le compte de 24 actions porte sur les boutons et champs essayés un par un ; il n'est pas exhaustif.

## Constats

| N° | Gravité | Effort | Constat | WCAG |
|---|---|---|---|---|
| A1 | Bloquant | M | Le focus disparaît après chaque champ validé et chaque bouton du panneau | 2.4.3, 3.2.2 |
| A2 | Important | S | Flèches et Retour arrière modifient la pièce même quand le focus est ailleurs | bonne pratique |
| A3 | Important | M | Portes, fenêtres, murs et escaliers impossibles à poser au clavier | 2.1.1 |
| A4 | Important | M | À 200 % le plan est illisible, à 400 % les barres se superposent | 1.4.4, 1.4.10 |
| A5 | Important | S | Planning : l'état et le retard ne sont que dans l'aspect de la barre | 1.4.1, 1.1.1 |
| A6 | Important | S | Boutons identiques : « Marquer comme payé » huit fois, « Statut : En cours » sans la tâche | 2.4.6, 4.1.2 |
| A7 | Important | S | Bords des champs, ronds de paiement et barres trop pâles | 1.4.11 |
| A8 | Important | S | Raccourcis d'une seule lettre actifs partout sur le Plan, sans réglage ; Espace neutralisé | 2.1.4, 2.1.1 |
| A9 | Confort | S | Contraste élevé de Windows : barres de la frise et outil choisi invisibles | 1.4.11 |
| A10 | Confort | S | Dossier : planches non agrandissables au clavier, étapes sans nom, pas de remplissage automatique | 2.1.1, 2.4.4, 1.3.5 |
| A11 | Confort | S | Même titre de page partout, pas de lien d'évitement, pas de h1 | 2.4.1, 2.4.2 |
| A12 | Confort | M | 3D sans nom, rotation et zoom impossibles sans souris ni doigt | 1.1.1, 2.1.1 |
| A13 | Confort | S | Fenêtre « Ajouter une pièce » : le focus en sort, l'erreur n'est pas reliée au champ | 2.4.3, 3.3.1 |
| A14 | Confort | S | Sombre : vert à 3,67:1 dans « Quelle pièce est-ce ? » | 1.4.3 |
| A15 | Confort | S | Petits écarts ARIA, tableaux et listes | 1.3.1, 4.1.2 |
| A16 | Confort | S | Téléphone : quelques cibles de 18 à 38 px | recommandation 44 px |
| A17 | Excellence | M | Décrire la maison en texte pour qui ne voit pas le plan | |
| A18 | Excellence | S | Mettre ces contrôles dans les tests du dépôt | |

### A1. Le focus disparaît après chaque champ validé et chaque bouton du panneau

**Bloquant · M · vu en vrai**

**Ce qu'on voit.** Fiche d'une tâche, on modifie l'intitulé, Tab : la valeur est enregistrée, mais le champ suivant n'a pas le focus. Plus rien ne l'a. La tabulation suivante repart du haut du panneau. Même chose dans le Dossier (prénom, puis Tab), dans la fiche d'une pièce (largeur, puis Tab), après « Terminé », « Porte », « Électricité », « Zoomer », « Marquer comme payé », et sur téléphone après avoir coché une tâche.

Créer une tâche avec titre, budget et durée demande **24 tabulations**. Le formulaire du Dossier compte plus de 15 champs, et le focus se perd aussi à chaque champ modifié.

![Avant : le focus est dans l'intitulé](captures/accessibilite/01-saisie-avant.png)
![Après Tab : plus aucun focus](captures/accessibilite/02-saisie-apres-tab-focus-perdu.png)

**Pourquoi.** Une personne au clavier perd sa place à chaque champ. Une personne au lecteur d'écran est renvoyée en haut sans explication. C'est bloquant pour elles : les formulaires sont théoriquement utilisables, en pratique on abandonne. Les habitués qui enchaînent les champs avec Tab sont touchés aussi.

**Cause.** `sheet()` et `toolsUI()` remplacent tout le contenu (`innerHTML`). `safeSheet()` protège la saisie en cours, mais pas les boutons ni le passage d'un champ enregistré au suivant.

**Recommandation.** Avant le remplacement, retenir une clé stable de l'élément actif (identifiant, ou attribut `data-*` et sa valeur) et la position du curseur ; après, redonner le focus au même élément. Si l'élément n'existe plus, viser le titre de la nouvelle vue (`tabindex="-1"`). Un seul utilitaire, appelé par `sheet()` et `toolsUI()`, suffit.

**Fichiers** : `src/app/panels.ts` (254 à 330), `src/app/tools.ts`, `src/app/phone.ts`.

### A2. Flèches et Retour arrière modifient la pièce même quand le focus est ailleurs

**Important · S · vu en vrai**

**Ce qu'on voit.** WC sélectionnés, focus sur « Voir en 3D » : 30 appuis sur Flèche bas, pour faire défiler le panneau, descendent les WC de 30 cm, **sans aucun message**. Le plan est faussé ([capture](captures/accessibilite/03-fleches-deplacent-la-piece.png)). Avec le focus sur l'onglet « Budget », Retour arrière supprime la pièce ([capture](captures/accessibilite/04-retour-arriere-supprime-la-piece.png)). Reproduit sur les WC et la Cuisine ; un essai sur le Séjour n'a rien déplacé, sans que la raison soit établie.

**Pourquoi.** Les flèches servent à défiler et à lire. Une cote fausse part ensuite dans les surfaces, les quantités et le dossier.

**Recommandation.** N'écouter ces touches que si le focus est sur le plan, ou sur rien juste après un clic sur le plan. Rendre le plan focalisable (`tabindex="0"`). Afficher « Pièce déplacée de 30 cm · Annuler ».

**Fichiers** : `src/app/nav.ts` (125 à 170).

### A3. Portes, fenêtres, murs et escaliers impossibles à poser au clavier

**Important · M · vu en vrai pour les portes, déduit du code pour les autres**

**Ce qu'on voit.** Touche D : l'outil Porte s'active et l'aide dit « Touchez un mur ». Entrée, Espace et les flèches ne posent rien : aucune ouverture créée ([capture](captures/accessibilite/15-porte-impossible-au-clavier.png)). Le bouton « Ajouter une porte ou une fenêtre » de la fiche active le même outil. Les ouvertures existantes ne figurent pas non plus dans la fiche de la pièce : on ne peut donc pas les sélectionner sans souris.

**Pourquoi.** P5 a ouvert la porte, mais la deuxième étape du parcours reste fermée.

**Recommandation.** Reprendre le modèle de « Pièce par dimensions » : mur (haut, droite, bas, gauche), type, largeur, distance au coin. Lister les ouvertures dans la fiche de la pièce. Utile à tous ceux qui ont déjà leurs cotes.

**Fichiers** : `src/app/kbroom.ts` (modèle), `src/app/openings.ts`, `src/app/panels.ts` (158).

### A4. À 200 % le plan est illisible, à 400 % les barres se superposent

**Important · M · vu en vrai**

**Ce qu'on voit.** Écran 1440 × 900 à 200 % : la maison fait moins de 50 px de large, sous les barres. À 400 %, les barres du plan se recouvrent, l'en-tête garde 53 px, et le panneau n'a plus que 95 px de haut. Planning et Budget reviennent à la vue 3D réduite avec ce même panneau. Le Dossier, lui, se réorganise bien.

![Plan à 200 %](captures/accessibilite/05-zoom-200-plan.png)
![Plan à 400 %](captures/accessibilite/06-zoom-400-plan.png)
![Budget à 400 %](captures/accessibilite/07-zoom-400-budget.png)

**Pourquoi.** Le zoom est l'aide la plus utilisée par les personnes malvoyantes. Un dessin peut demander deux défilements ; un budget ou un planning, non.

**Recommandation.** Sous 500 px de haut : une seule colonne qui défile, sans zone fixe, barres repliées dans « Plus ». Planning et Budget en pleine page quelle que soit la largeur, comme le Dossier.

**Fichiers** : `src/app/wide.ts` (`isWide`), `src/styles.css` (règles `max-width:860px`, plus une règle `max-height`), `src/app/tools.ts`.

### A5. Planning : l'état et le retard ne sont que dans l'aspect de la barre

**Important · S · vu en vrai**

**Ce qu'on voit.** Plein, hachuré, pâle ou bordé de rouge : l'état n'est écrit nulle part dans la ligne. Le bouton s'annonce « Électricité RDC (mise aux normes) Élec Moreau · 9 nov. → 7 déc. », sans « en cours » ni « en retard ». En vision deutéranope, le contour rouge devient brun et se confond avec le bord de la barre ([frise](captures/accessibilite/09-frise-etats.png), [deutéranopie](captures/accessibilite/12-frise-deuteranopie.png)).

**Recommandation.** Écrire l'état après les dates : « En cours · en retard ». Ajouter « ! » au bout de la barre en retard. Le système visuel du projet demande déjà « texte + couleur + forme ».

**Fichiers** : `src/app/wide.ts` (`vPlanningWide`, fonction `bar`).

### A6. Boutons identiques qui ne disent pas sur quoi ils agissent

**Important · S · vu en vrai**

**Ce qu'on voit.** Budget : huit boutons nommés « Marquer comme payé », par leur infobulle seulement. Maison : « Statut : En cours. Toucher pour changer » pour chaque tâche. Le téléphone fait déjà bien : « Marquer terminée : Électricité RDC ».

**Recommandation.** « Marquer comme payé : Situation de travaux, Élec Moreau, 2 480 € » et « Électricité RDC : en cours. Changer le statut ».

**Fichiers** : `src/app/pay.ts` (79, 100), `src/app/panels.ts` (50).

### A7. Bords des champs, ronds de paiement et barres trop pâles

**Important · S · mesuré**

| Élément | Contraste | Minimum |
|---|---|---|
| Bord des champs et ronds de paiement, clair | 1,26 | 3 |
| Bord des champs, sombre | 1,34 | 3 |
| Barre Électricité sur blanc | 1,83 | 3 |
| Barres Sols, Plomberie, Isolation, Menuiseries, Démolition | 2,03 à 2,56 | 3 |
| Barres Chauffage, Peinture | 2,93 et 2,96 | 3 |
| Contour du focus sur la grille et les fonds doux | 2,87 et 2,79 | 3 |

En sombre, toutes les barres passent (5,86 et plus). [Champs](captures/accessibilite/18-champs-peu-visibles.png), [paiements](captures/accessibilite/19-paiements-et-focus.png).

**Recommandation.** Un jeton `--field` pour les bords de champs (#85878f en clair, #6b6e78 en sombre, soit 3,6:1 environ), sans toucher aux filets décoratifs. Un contour foncé de 1,5 px autour des barres en clair. Un focus en `--acc-t` (#c2410c) sur fond clair.

**Fichiers** : `src/styles.css` (22 à 30, 202, 400), `src/app/ref.ts` (8).

### A8. Raccourcis d'une seule lettre actifs partout, sans réglage

**Important · S · vu en vrai**

**Ce qu'on voit.** Sur le Plan, focus sur l'onglet « Budget » : D change d'outil, E passe à l'électricité, A ouvre une fenêtre. Rien ne permet de les couper. Et si la souris est posée sur le plan, **Espace n'active plus le bouton qui a le focus** : l'onglet Budget ne s'ouvre pas.

**Pourquoi.** WCAG 2.1.4, niveau A. En dictée vocale, un mot mal reconnu déclenche plusieurs outils.

**Recommandation.** Limiter les lettres au focus sur le plan (même correction que A2) ou ajouter « Raccourcis à une touche : oui / non » dans le menu ⋯. Pour Espace, ne jamais l'intercepter quand un bouton a le focus.

**Fichiers** : `src/app/nav.ts` (131, 138), `src/app/kbroom.ts`.

### A9. Contraste élevé de Windows : barres et outil choisi invisibles

**Confort · S · vu en vrai (simulation)**

La frise est vide ([capture](captures/accessibilite/08-contraste-force-frise-vide.png)) et rien ne distingue « Sélection » ou « Pièces » des autres boutons ([capture](captures/accessibilite/10-contraste-force-plan.png)). Les fonds colorés sont retirés par le système.

**Recommandation.** Un bloc `@media (forced-colors: active)` : bordure `CanvasText` sur `.gb`, `.wbar i` et les barres d'avancement, fond `Highlight` sur `[aria-pressed=true]`.

**Fichiers** : `src/styles.css`.

### A10. Dossier : trois finitions

**Confort · S · vu en vrai**

- Les planches s'agrandissent d'un clic, mais ce sont de simples blocs : ni focus, ni rôle, ni nom.
- Sur téléphone et fenêtre étroite, les étapes terminées sont des liens vides : seule la coche, masquée aux lecteurs d'écran, est affichée ([capture](captures/accessibilite/16-telephone-etapes-sans-nom.png)).
- Nom, prénom, naissance, téléphone, e-mail et adresse n'ont pas d'`autocomplete` : le navigateur ne peut pas les remplir de façon fiable.

**Recommandation.** Un vrai bouton « Agrandir la planche 1 » ; `aria-label="Étape 5 : Aspect extérieur, terminée"` ; `given-name`, `family-name`, `bday`, `tel`, `email`, `postal-code`, `address-level2`. Regrouper identité, adresse et terrain dans des `fieldset`.

**Fichiers** : `src/app/dossier.ts` (155, 185 à 218), `src/app/cerfa.ts`, `src/styles.css` (604 à 622).

### A11. Même titre de page partout, pas de lien d'évitement

**Confort · S · vu en vrai**

L'onglet du navigateur dit « Ma Réno » sur les 31 écrans : l'historique et les lecteurs d'écran ne distinguent rien. Il faut 41 tabulations pour passer de l'en-tête au panneau du Plan. Dans une maison, le premier titre est un h2.

**Recommandation.** `document.title = "Budget · Maison des Lilas · Ma Réno"` dans `go()`. Un lien « Aller au panneau » en tête, visible au focus. Le nom de la maison ou de la vue en h1.

**Fichiers** : `src/app/nav.ts` (`go`), `index.html`.

### A12. 3D sans nom, rotation et zoom sans équivalent

**Confort · M · vu en vrai**

Hors visite, les flèches, + et − ne font rien et aucun bouton ne tourne ni ne zoome. Le rendu 3D est exposé sans nom. L'essentiel (pièces et états) se trouve dans le panneau, d'où la gravité limitée.

**Recommandation.** `role="img"` et « Maison en 3D : 4 niveaux, 7 pièces en travaux ». Deux boutons de rotation, deux de zoom, et les flèches quand la 3D a le focus.

**Fichiers** : `src/app/scene3d.ts`, `src/app/tools.ts` (145).

### A13. Fenêtre « Ajouter une pièce par ses dimensions »

**Confort · S · vu en vrai**

Elle se déclare modale, mais Tab en sort et atteint l'en-tête derrière. Avec « 4,00 » tapé pour 4 m, le message (« entre 50 et 5000 cm ») est clair, mais il n'est pas relié au champ, ne dit pas lequel est faux, et le focus reste sur l'autre champ.

**Recommandation.** Reprendre l'arrière-plan inerte des fenêtres de compte (`syncInert`). `aria-invalid` et `aria-describedby` sur le champ fautif, focus dessus. Si la valeur ressemble à des mètres, proposer « Vouliez-vous dire 400 cm ? ».

**Fichiers** : `src/app/kbroom.ts` (32 à 63), `src/account/gate.ts` (19).

### A14. Sombre : vert à 3,67:1

**Confort · S · mesuré (axe-core)**

« ✓ Première pièce tracée » est en #15803d écrit en dur sur fond sombre ([capture](captures/accessibilite/14-sombre-vert-illisible.png)). Le contrôle de contraste du dépôt ne passe pas sur cette bulle. `.okb` utilise le même vert en dur (déduit du code).

**Recommandation.** `var(--ok)` pour les textes, et ajouter la bulle au contrôle automatique.

**Fichiers** : `src/styles.css` (265, 740), `e2e/exemple.spec.ts`.

### A15. Petits écarts ARIA, tableaux et listes

**Confort · S · vu en vrai**

- Menu ⋯, thème : `aria-pressed` interdit sur `menuitemradio` ; `aria-checked` suffit (`src/app/hmenu.ts`).
- « Vos premiers pas » : barre de progression sans nom (`src/app/steps.ts`, 31).
- Légende et mini-plans : `aria-label` sur un `div` sans rôle (`src/app/tools.ts`, `src/app/wide.ts`).
- Écran de départ : le nom annoncé des étapes ne reprend pas mot pour mot le texte affiché. Téléphone, 3D : la légende défile mais n'est pas atteignable au clavier (axe-core).
- Budget : lignes du tableau focalisables sans rôle ni action annoncée ; en-têtes sans `scope`.
- Pièces, tâches et paiements : pas de listes, donc pas de « 1 sur 8 » annoncé ; lots de la frise en paragraphes au lieu de titres.
- Défilements doux non coupés quand les animations sont réduites (`src/app/dossier.ts`, `src/app/hmenu.ts`) : déduit du code.
- Espacement de texte agrandi : la légende couvre le bouton « Affichage ».

### A16. Téléphone : quelques cibles sous 44 px

**Confort · S · mesuré (iPhone 13 simulé)**

« M'envoyer le lien » : 99 × 18 px. Pastille d'enregistrement : 30 × 30. Nom de la maison : 34 de haut. Niveau « RDC » : 65 × 36. Choix de la tâche dans « Noter une dépense » : 38 de haut. Boutons de zoom : 44 × 40. Tout le reste atteint 44 px, zones étendues comprises.

**Recommandation.** Priorité aux choix de tâche dans la dépense, utilisés avec des gants : 48 px.

**Fichiers** : `src/styles.css` (`.rqp`, `.svst`, `.lnk`).

### A17. Décrire la maison en texte

**Excellence · M**

Le plan s'annonce « Rez-de-chaussée, 6 pièces ». Aller plus loin : une vue « Décrire ce niveau », générée depuis les données. « Séjour, 5 m sur 4,50 m, au nord-ouest. À l'est, la cuisine. Deux fenêtres, une porte vers l'entrée. » Elle servirait aussi à relire un plan, à l'imprimer pour un artisan et à repérer un oubli.

### A18. Garder ces acquis par des tests

**Excellence · S**

Trois tests Playwright suffisent : axe-core sur les écrans de ce rapport ; « après chaque action du panneau, le focus n'est jamais sur `body` » ; « 30 flèches sur un bouton ne changent pas la position de la pièce ».

## Grille RGAA des 5 écrans principaux

Référentiel : **RGAA 4.1.2**, 106 critères. Le RGAA 5, fondé sur les WCAG 2.2, était annoncé pour décembre 2026 et son décret pour 2027 ([Blog du Modérateur](https://www.blogdumoderateur.com/accessibilite-numerique-version-5-rgaa/)) : il faudra refaire la grille à sa sortie. Écrans testés sur ordinateur, maison d'exemple, avec leurs états courants (fenêtre étroite, sombre, fiche ouverte).

**C** conforme · **NC** non conforme · **NA** non applicable · **NT** non testé.

| | Plan | Maison (3D) | Planning | Budget | Dossier |
|---|:-:|:-:|:-:|:-:|:-:|
| Conformes | 40 | 41 | 34 | 41 | 40 |
| Non conformes | 16 | 12 | 10 | 12 | 10 |
| Non applicables | 47 | 51 | 60 | 51 | 51 |
| Non testés | 3 | 2 | 2 | 2 | 5 |
| **Taux (conformes / applicables testés)** | **71 %** | **77 %** | **77 %** | **77 %** | **80 %** |

Sur l'ensemble des cinq écrans, un critère est conforme s'il l'est partout où il s'applique : 32 conformes, 30 non conformes, soit **52 %**.

Cette grille est une auto-évaluation par outil et parcours scénarisés. Elle ne remplace pas un audit de conformité et ne peut pas servir seule de déclaration d'accessibilité.

| Critère | Plan | Maison (3D) | Planning | Budget | Dossier | Preuve ou remarque |
|---|:-:|:-:|:-:|:-:|:-:|---|
| **1. Images** | | | | | | |
| 1.1 Alternative des images | NA | NA | NA | **NC** | **NC** | Mini-plans du budget et planches du dossier : dessins sans alternative |
| 1.2 Images décoratives ignorées | C | **NC** | C | C | C | Maison : 2 pictogrammes de légende exposés sans nom |
| 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **2. Cadres** | | | | | | |
| 2.1, 2.2 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **3. Couleurs** | | | | | | |
| 3.1 Pas d'information par la couleur seule | C | C | **NC** | C | C | Planning : le retard d'une barre est signalé par un contour rouge seulement |
| 3.2 Contraste des textes | **NC** | C | C | C | C | Plan : bulle « Quelle pièce est-ce ? » en sombre, vert à 3,67:1 |
| 3.3 Contraste des composants et graphiques | **NC** | C | **NC** | **NC** | **NC** | Bord des champs 1,26:1 ; barres de la frise jusqu'à 1,83:1 ; ronds de paiement 1,26:1 |
| **4. Multimédia** | | | | | | |
| 4.8 Alternative du média non temporel | NA | **NC** | NA | NA | NA | Le rendu 3D n'a ni nom ni alternative reliée |
| 4.12 Média non temporel au clavier et au pointeur | NA | **NC** | NA | NA | NA | Rotation et zoom de la 3D sans équivalent au clavier (la visite, elle, en a un) |
| 4.13 Média compatible avec les aides techniques | NA | **NC** | NA | NA | NA | Idem 4.8 |
| 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.9, 4.10, 4.11 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **5. Tableaux** | | | | | | |
| 5.4 Titre relié au tableau | **NC** | NA | NA | **NC** | NA | Le titre visible n'est pas relié au tableau |
| 5.5 Titre de tableau pertinent | C | NA | NA | C | NA |  |
| 5.6 En-têtes déclarés | **NC** | NA | NA | **NC** | NA | En-têtes de ligne en cellules simples |
| 5.7 Cellules reliées aux en-têtes | **NC** | NA | NA | **NC** | NA | Aucun attribut scope |
| 5.1, 5.2, 5.3, 5.8 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **6. Liens** | | | | | | |
| 6.1 Liens explicites | C | C | C | C | C |  |
| 6.2 Liens avec intitulé | C | C | C | C | **NC** | Fenêtre étroite et téléphone : étapes terminées sans intitulé |
| **7. Scripts** | | | | | | |
| 7.1 Scripts compatibles avec les aides techniques | **NC** | C | C | **NC** | **NC** | Plan : ouvertures non annoncées ; Budget : lignes focalisables sans rôle ; Dossier : planches cliquables sans rôle |
| 7.3 Scripts utilisables au clavier et au pointeur | **NC** | **NC** | C | C | **NC** | Plan : portes, fenêtres, murs ; Maison : rotation 3D ; Dossier : agrandir une planche |
| 7.4 Changements de contexte maîtrisés | C | C | C | C | C |  |
| 7.5 Messages de statut restitués | C | C | C | C | C | Message en role=status |
| 7.2 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **8. Éléments obligatoires** | | | | | | |
| 8.1 Type de document | C | C | C | C | C |  |
| 8.2 Code valide | NT | NT | NT | NT | NT | Aucun identifiant en double ; validité complète non passée au validateur |
| 8.3 Langue par défaut | C | C | C | C | C |  |
| 8.4 Code de langue pertinent | C | C | C | C | C |  |
| 8.5 Titre de page présent | C | C | C | C | C |  |
| 8.6 Titre de page pertinent | **NC** | **NC** | **NC** | **NC** | **NC** | « Ma Réno » partout |
| 8.9 Balises non détournées | C | C | C | C | C |  |
| 8.7, 8.8, 8.10 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **9. Structuration de l’information** | | | | | | |
| 9.1 Titres | C | C | **NC** | C | C | Planning : les lots de la frise ne sont pas des titres. Aucun h1 dans l'app (conseillé) |
| 9.2 Structure du document | C | C | C | C | C |  |
| 9.3 Listes | **NC** | **NC** | **NC** | **NC** | C | Pièces, tâches et paiements ne sont pas des listes |
| 9.4 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **10. Présentation de l’information** | | | | | | |
| 10.1 Présentation par feuilles de styles | C | C | C | C | C |  |
| 10.2 Contenu présent sans styles | C | C | C | C | C | Déduit du code |
| 10.3 Compréhensible sans styles | C | C | C | C | C | Déduit du code |
| 10.4 Texte lisible à 200 % | **NC** | C | C | C | C | À 200 %, le plan devient un timbre illisible |
| 10.5 Couleurs de fond et de texte déclarées | C | C | C | C | C |  |
| 10.6 Liens visibles dans le texte | C | C | C | C | C |  |
| 10.7 Focus visible | C | C | C | C | C | Contour rogné en haut et en bas sur les onglets |
| 10.8 Contenus cachés ignorés | C | C | C | C | C |  |
| 10.9 Pas d'information par la forme seule | C | C | **NC** | C | C | Planning : l'état n'est donné que par la texture de la barre |
| 10.10 Mise en œuvre pertinente de 10.9 | C | C | **NC** | C | C | Idem 10.9 |
| 10.11 Pas de perte à 320 px de large ou 256 px de haut | **NC** | **NC** | **NC** | **NC** | C | À 400 %, barres superposées et panneau de 95 px |
| 10.12 Espacement du texte modifiable | **NC** | C | C | C | C | La légende couvre « Affichage » |
| 10.13 Contenus au survol ou au focus maîtrisables | C | C | C | C | C |  |
| 10.14 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **11. Formulaires** | | | | | | |
| 11.1 Champs avec étiquette | C | C | NA | C | C |  |
| 11.2 Étiquettes pertinentes | C | C | NA | C | C |  |
| 11.4 Étiquette accolée au champ | C | C | NA | C | C |  |
| 11.5 Champs de même nature regroupés | C | NA | NA | C | **NC** | Identité, adresse et terrain non regroupés (ni fieldset ni role=group) |
| 11.9 Intitulé des boutons pertinent | C | **NC** | C | **NC** | C | « Toucher pour changer » et « Marquer comme payé » ne disent pas quoi |
| 11.10 Contrôle de saisie pertinent | **NC** | NA | NA | NA | NT | Erreur non reliée au champ, pas d'aria-invalid |
| 11.11 Suggestions de correction | C | NA | NA | NA | NT |  |
| 11.12 Données modifiables ou récupérables | C | C | C | C | C | Annuler et Rétablir partout |
| 11.13 Remplissage automatique | NA | NA | NA | NA | **NC** | Nom, naissance, téléphone, e-mail, adresse sans autocomplete |
| 11.3, 11.6, 11.7, 11.8 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **12. Navigation** | | | | | | |
| 12.2 Menus à la même place | C | C | C | C | C |  |
| 12.6 Zones atteignables ou évitables | C | C | C | C | C |  |
| 12.7 Lien d'évitement | **NC** | **NC** | **NC** | **NC** | **NC** | Pas de lien d'évitement ; 41 tabulations avant le panneau du Plan |
| 12.8 Ordre de tabulation cohérent | **NC** | **NC** | **NC** | **NC** | **NC** | Le focus est perdu après chaque action (A1) |
| 12.9 Pas de piège au clavier | C | C | C | C | C |  |
| 12.10 Raccourcis à une touche maîtrisables | **NC** | C | NA | NA | NA | Plan : une quinzaine de touches seules, sans réglage |
| 12.11 Contenus additionnels atteignables au clavier | C | C | C | C | C |  |
| 12.1, 12.3, 12.4, 12.5 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |
| **13. Consultation** | | | | | | |
| 13.1 Limites de temps | C | C | C | C | C | Message de 9 s, suspendu au focus ; Annuler reste dans l'en-tête |
| 13.2 Pas de fenêtre ouverte d'office | C | C | C | C | C |  |
| 13.3 Documents téléchargés accessibles | NT | NA | NA | NA | NT | PDF produits non examinés |
| 13.7 Pas de flash | C | C | C | C | C |  |
| 13.8 Contenus en mouvement maîtrisables | NA | C | NA | NA | NA | La lecture de la frise s'arrête d'un second appui |
| 13.9 Portrait et paysage | C | C | C | C | C |  |
| 13.10 Alternative aux gestes complexes | C | **NC** | NA | NA | NA | 3D : pas de bouton de zoom hors visite |
| 13.11 Action au pointeur annulable | NT | NT | NT | NT | NT |  |
| 13.4, 13.5, 13.6, 13.12 | NA | NA | NA | NA | NA | Sans objet sur ces écrans |

## Ordre conseillé

| Vague | Contenu | Effort | Note attendue |
|---|---|---|---|
| 1 | A1, A2, A8 : focus gardé, touches limitées au plan | M | 7,5 |
| 2 | A5, A6, A7, A14, A15 : états écrits, noms, contrastes | S | 8,5 |
| 3 | A3, A4 : ouvertures au clavier, zoom 200 et 400 % | M | 9 |
| 4 | A9 à A13, A16 à A18, essai avec de vrais utilisateurs de lecteur d'écran | M | 9,5 |
