# Passe 4 · Designer d'interaction (fluidité)

_Commit audité : `13703f5` · 23 décembre 2026 · captures dans [captures/interaction/](captures/interaction/)_

## Synthèse

**Note : 6,5 / 10 pour la fluidité.** L'application répond vite et ses outils de dessin sont bien pensés. Mais les gestes ne sont pas encore sûrs : on ne peut pas y renoncer en route, « Annuler » n'annule pas toujours ce qu'il annonce, et un déplacement banal peut rendre une maison impossible à rouvrir.

16 constats : **1 bloquant, 9 importants, 4 de confort, 2 d'excellence.**

Trois priorités :

1. **I1** : une pièce déplacée de 1 cm sur sa voisine peut bloquer la maison pour de bon. À corriger avant tout le reste.
2. **I4, I5, I6** : rendre l'annulation fiable (Échap pendant un geste, bouton « Annuler » du message, flèches regroupées).
3. **I2, I3** : les portes et fenêtres suivent leur pièce, et un doigt sur la tablette fait défiler le plan au lieu de déplacer une pièce.

## Méthode et limites

- Parcours réels avec Playwright et Chromium : ordinateur 1440 × 900 (et 1000 à 1920 px pour les barres), tablette tactile simulée 1194 × 834, iPhone 13 simulé. Maison d'exemple, et maisons neuves créées sur l'appareil. Séries de captures, pas de vidéo.
- **Vu en vrai** : constaté à l'écran ou mesuré dans le navigateur. **Déduit du code** : lu, non reproduit.
- Construction avec une adresse Supabase fictive. Un premier build normal avait été lancé avant cette consigne. Rejoué avec les hôtes externes bloqués, le parcours de l'exemple n'a tenté aucune requête externe, et l'adresse de production n'apparaissait pas dans le build fictif.
- Non testé : vrai iPad, vrai stylet, compte connecté, carte graphique réelle. Le code traite le stylet comme un doigt (déduit : seul `pointerType === 'mouse'` trace un cadre de sélection).

## Ce qui est excellent, à garder

- **Le plan suit la main.** Traitement d'un mouvement : 1,7 ms en médiane et 5,4 ms au pire pour déplacer une pièce. Il s'agit du temps JavaScript sur la maison d'exemple, hors affichage.
- **Les onglets sont immédiats** : 23 à 35 ms pour Plan, Planning et Budget. Le Dossier demande 343 ms. La 3D demande 350 à 534 ms en rendu logiciel, avec un message d'attente.
- **Tracer une pièce** : murs et cotes en direct, puis « Quelle pièce est-ce ? » au bon endroit ([26](captures/interaction/26-premier-trace.png)).
- **Tracer un mur** : longueur en direct, valeur tapée au clavier puis Entrée ([25](captures/interaction/25-tracer-mur.png)).
- **Zoom** sous le curseur et pincement à deux doigts ; le pincement seul ne modifie rien.
- **Le message d'action** reste 9 s et attend tant que la souris est dessus. « Annuler » est présent dans l'en-tête sur tous les écrans.
- **La visite** : consigne unique, mini-plan, vue vers les fenêtres ([24](captures/interaction/24-visite.png)).

## Notes par écran

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Plan, ordinateur | 6 | I1, I2, I4 à I6 ; barre Mur visible ; distances affichées pendant la pose |
| Plan, tablette | 5 | Un doigt fait défiler, on déplace seulement ce qui est sélectionné ; « Affichage » jamais couvert |
| Maison 3D et visite | 7 | Transitions entre niveaux et vue éclatée ; 3D dégagée sur téléphone |
| Planning et tâche | 6 | Barres déplaçables ; retour à la même ligne ; « Terminé » sans effet caché sur le payé |
| Budget | 7,5 | Une ligne de lot ouvre ses tâches ; position gardée |
| Dossier | 7 | Confirmation discrète à chaque réponse ; position gardée ; réponses supposées signalées (P11) |
| Téléphone, Chantier et Tâches | 6,5 | Décocher rend l'état d'origine ; la ligne reste visible ; geste retour |
| Téléphone, Dépenses | 7,5 | Brouillon gardé quand on change d'onglet |

## Constats

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| I1 | **Bloquant** | S | Une pièce décalée sur sa voisine fige le plan, puis la maison ne se rouvre plus | Vu |
| I2 | Important | M | Portes et fenêtres ne suivent pas la pièce déplacée ou agrandie | Vu |
| I3 | Important | S | Tablette : un doigt posé sur une pièce la déplace | Vu (simulé) |
| I4 | Important | S | Échap n'interrompt pas un glisser ni un tracé | Vu |
| I5 | Important | S | Le bouton « Annuler » du message peut annuler une autre action | Vu |
| I6 | Important | S | Chaque appui sur une flèche compte pour une annulation | Vu |
| I7 | Important | S | « Terminé » passe la tâche en payée sans le dire, et revenir en arrière ne le corrige pas | Vu |
| I8 | Important | S | Téléphone : décocher une tâche ne rend pas son état d'origine | Vu |
| I9 | Important | S | Des boutons du plan sont cachés sous d'autres panneaux aux largeurs courantes | Vu |
| I10 | Important | M | On perd sa place : retour en haut de liste, geste retour, brouillon effacé | Vu |
| I11 | Confort | S | Valeurs et poses impossibles acceptées ou corrigées en silence | Vu |
| I12 | Confort | M | Les vues sautent : recadrage au relâchement, aucune transition | Vu |
| I13 | Confort | S | Presque aucun retour au survol, aucun à l'appui | Vu |
| I14 | Confort | S | Annuler et Rétablir ne disent pas ce qu'ils font | Vu |
| I15 | Excellence | M | Le magnétisme agit sans se montrer, et la pose n'affiche pas les distances | Vu et code |
| I16 | Excellence | M | Le planning et l'import ne se manipulent pas directement | Vu |

### I1. Une pièce décalée sur sa voisine bloque la maison

**Ce qu'on voit.** Maison neuve : Séjour, Cuisine à droite, Chambre dessous. La Chambre est sélectionnée, puis déplacée vers le haut d'un seul appui sur la flèche (1 cm). Une erreur survient (`Cannot read properties of undefined (reading 'u')`), le plan ne se redessine plus. Le décalage est pourtant enregistré.

Au rechargement, **le plan est vide, le panneau reste en chargement et aucun onglet n'affiche son contenu**, alors que la pastille dit « Enregistré sur cet appareil ». L'historique est vide : plus rien à annuler. Même résultat à la souris.

![Maison impossible à rouvrir](captures/interaction/09-maison-impossible-a-rouvrir.png)

Dans l'exemple, glisser le Bureau vers le Séjour produit 10 erreurs en 160 px : la pièce reste figée sous la souris ([05](captures/interaction/05-glisser-fige.png)). Sur 20 essais à la flèche (5 pièces, 4 directions), 6 plantent dès le premier centimètre.

**Pourquoi.** Geste ordinaire, perte d'accès à toute la maison. Dans nos essais, Ctrl+Z avant de recharger a tout réparé, mais rien ne l'indique. Tout chevauchement ne plante pas : décaler la Chambre vers la gauche, ou garder deux pièces superposées au tracé, n'a pas produit d'erreur.

**Cause (code).** `src/app/thick.ts`, `build`, fonction `joinable(p, s)` : elle vérifie `p` mais pas `s`. Quand le contour extérieur ne se referme plus, le tronçon suivant est absent et `s.u` échoue.

**Recommandation.**
- Tester `s` dans `joinable`, et couvrir le cas par un test unitaire (trois pièces, 1 cm de chevauchement).
- Protéger l'affichage : si le calcul des murs échoue, dessiner les pièces sans épaisseur et proposer « Annuler la dernière modification ».
- Au relâchement d'un déplacement, proposer « Coller contre / Garder / Annuler », comme au tracé (`askOverlap`). Aujourd'hui, ce choix n'apparaît qu'au tracé.

**Fichiers** : `src/app/thick.ts`, `src/app/plan.ts` (`endDrag`), `src/app/nav.ts` (flèches), `src/app/overlap.ts`.

### I2. Portes et fenêtres ne suivent pas leur pièce

**Ce qu'on voit.** Le Bureau est glissé de 90 px : sa fenêtre reste au milieu de la pièce, sa porte-fenêtre et sa porte flottent. Même chose en agrandissant le Séjour par la gauche : la fenêtre se retrouve à l'intérieur.

![Ouvertures laissées sur place](captures/interaction/02-glisser-piece.png)
![Fenêtre restée dans le séjour](captures/interaction/06-redimensionner.png)

**Pourquoi.** L'utilisateur doit tout reposer à la main. S'il ne le voit pas, la 3D et le dossier de mairie partent d'un plan faux.

**Recommandation.** Rattacher chaque ouverture au mur qui la porte pendant le geste. Au relâchement, la déplacer avec ce mur dans la même annulation. Pour un mur commun, garder l'ouverture côté voisin et le dire : « 1 porte n'a plus de mur : la supprimer / la garder ». La revue des mesures sait déjà faire suivre les ouvertures (suivi, vague 3) : reprendre cette logique.

**Fichiers** : `src/app/plan.ts` (`endDrag`, modes `move` et `resize`), `src/app/openings.ts`, `src/app/measfx.ts`.

### I3. Sur tablette, un doigt sur une pièce la déplace

**Ce qu'on voit.** Un doigt glissé sur la Terrasse, non sélectionnée, la sélectionne et la déplace dans le même geste. À la souris, le même geste trace un cadre et ne bouge rien. Un appui qui dérive de 13 px suffit à la déplacer ; à 7 px, rien ne bouge. Un geste interrompu par le système (`touchcancel`) est enregistré au lieu d'être abandonné.

![Terrasse déplacée au doigt](captures/interaction/12-tablette-glisser-doigt.png)

**Pourquoi.** Glisser un doigt sert d'abord à se déplacer dans le plan. Quand les pièces remplissent l'écran, chaque tentative risque d'abîmer le plan, et peut déclencher I1.

**Recommandation.** Un doigt sur une pièce non sélectionnée fait défiler. Un appui sélectionne. Seule une pièce déjà sélectionnée se glisse, après 10 px. `pointercancel` rétablit la position de départ.

**Fichiers** : `src/app/plan.ts` (`pointerdown`, `pUp` partagé avec `pointercancel`).

### I4. Échap n'interrompt pas un geste

**Ce qu'on voit.** Pendant le glisser du Bureau, Échap ferme la fiche mais la pièce reste collée à la souris ; au relâchement, « Pièce déplacée ». Pendant un tracé, Échap quitte l'outil, puis la pièce est créée quand même et la bulle « Quelle pièce est-ce ? » s'ouvre.

**Pourquoi.** Échap est le renoncement universel (Figma, Floorplanner). Ici il échoue au moment où on en a besoin.

**Recommandation.** Dans le gestionnaire clavier, si `V.drag` existe : abandonner, redessiner l'état d'origine, garder la sélection.

**Fichiers** : `src/app/nav.ts` (branches Échap), `src/app/plan.ts`.

### I5. « Annuler » peut annuler autre chose que ce qu'il annonce

**Ce qu'on voit.** Terrasse supprimée : « Pièce supprimée · Annuler ». On sélectionne la Cuisine et on la décale à la flèche. Le message n'a pas changé. Un clic sur « Annuler » remet la Cuisine en place ; **la Terrasse ne revient pas**.

![Le message parle encore de la suppression](captures/interaction/04-message-annuler-trompeur.png)

**Pourquoi.** Le bouton promet une réparation précise et n'en fait pas une. Un déplacement à la flèche ne remplace pas le message.

**Recommandation.** Lier le message à son entrée d'historique. Dès qu'une autre action est enregistrée, fermer le message ou le remplacer.

**Fichiers** : `src/app/save.ts` (`commit`, `toast`, `undo`).

### I6. Une flèche, une annulation

**Ce qu'on voit.** Cinq appuis sur Maj + flèche demandent cinq Ctrl+Z. L'historique garde 80 actions : après une suppression puis 82 appuis, 80 annulations étaient possibles et la pièce supprimée n'était plus récupérable.

**Recommandation.** Regrouper les appuis rapprochés (moins de 800 ms, même élément) en une seule entrée « Pièce déplacée ». Même règle pour les ouvertures, escaliers et appareils.

**Fichiers** : `src/app/save.ts` (`commit`), `src/app/nav.ts`.

### I7. « Terminé » change aussi le montant payé

**Ce qu'on voit.** Tâche « Peinture de toute la maison » : prévu 3 500 €, payé 0 €. Un clic sur « Terminé » affiche **payé 3 500 €, reste 0 €**, avec pour seul message « Statut mis à jour ». Un clic sur « À faire » ne rétablit pas le payé. Sur téléphone, cocher la tâche ne change pas le payé (déduit du code).

**Pourquoi.** Un travail fini n'est pas forcément payé. Le budget devient faux sans que personne ne l'ait demandé.

**Recommandation.** Ne changer que le statut, puis proposer : « Tâche terminée. Marquer 3 500 € comme payés ? ». Même comportement sur téléphone.

**Fichiers** : `src/app/nav.ts` (`data-st`, `data-cyc`), `src/app/phone.ts` (`data-pchk`).

### I8. Téléphone : décocher ne rend pas l'état d'origine

**Ce qu'on voit.** « Électricité étage » est « À faire ». Cochée, elle disparaît aussitôt vers « Terminées », hors de l'écran. Décochée, elle arrive dans « **En cours** ». Le bouton « Annuler » du message reste la bonne sortie pendant 9 s.

![La tâche cochée a quitté la liste](captures/interaction/17-tel-coche.png)

**Pourquoi.** Avec des gants, une case se touche par erreur. La corriger de façon naturelle fausse le planning.

**Recommandation.** Mémoriser l'état précédent et le rendre. Garder la ligne cochée en place 2 s environ, puis la replier doucement.

**Fichiers** : `src/app/phone.ts` (`data-pchk`, `vTasks`).

### I9. Boutons cachés sous d'autres panneaux

**Ce qu'on voit.** Maison d'exemple :

| Largeur | Bouton couvert |
|---|---|
| 1000 px | outil Mur : « Mur porteur », « ? » |
| 1080 px | outil Mur : « ? » |
| 1194 et 1240 px | « Affichage », sous la légende |
| 1280 et 1440 px | outil Mur : « Cloison » et « Mur porteur », sous la liste des niveaux |
| 1680 et 1920 px | aucun |

![Choix du type de mur caché](captures/interaction/25-tracer-mur.png)
![Affichage caché sous la légende](captures/interaction/21-tablette-barre.png)

**Pourquoi.** 1280 et 1440 px sont des largeurs courantes d'ordinateur portable. On trace une cloison sans voir qu'un mur porteur était possible. P6 est réglé de 861 à 1180 px, mais le problème s'est déplacé au-dessus. Dans une maison neuve à 1440 px, les choix restent accessibles.

**Recommandation.** Placer les options du mur au-dessus de la barre du bas, comme les modèles de portes et fenêtres. Compter la légende dans la largeur disponible de la barre du haut. Étendre le test « tout bouton est cliquable » à ces largeurs.

**Fichiers** : `src/app/tools.ts` (`wk`, `foldTop`, `planLeg`), `src/styles.css` (`.tz-lvl`, `.pleg`).

### I10. On perd sa place

**Ce qu'on voit.**
- Planning défilé à 854 px, tâche ouverte, retour : la page repart de 0. Même chose sur téléphone (708 px, puis 0).
- Ouvrir une tâche ne change pas l'adresse. « Précédent » du navigateur quitte le planning au lieu de fermer la tâche ; dans notre essai, il a mené à l'onglet Maison.
- Sur téléphone, changer d'onglet n'entre pas dans l'historique : le geste retour a quitté l'application.
- Dépense en cours (120 €, « Raccords ») : un passage par Plan et la saisie est effacée, sans avertissement.

**Pourquoi.** On perd le fil à chaque aller-retour. Sur Android, le geste retour est le premier réflexe.

**Recommandation.** Mémoriser le défilement par écran. Ajouter une entrée d'historique pour tâche, fiche et onglet du téléphone. Garder le brouillon de dépense jusqu'à l'envoi ou l'abandon explicite.

**Fichiers** : `src/app/nav.ts` (`go`, `backTo`), `src/app/phone.ts` (`go`, `vExp`).

### I11. Valeurs et poses impossibles

**Ce qu'on voit.**
- Largeur vide, 0 ou −3 : la pièce passe à 50 cm, avec « Pièce modifiée ».
- Largeur 99999 : acceptée, pièce de 2 999,7 m², plan illisible ([23](captures/interaction/23-saisie-invalide.png)).
- Une fenêtre posée sur une autre est acceptée sans remarque ([30](captures/interaction/30-fenetres-superposees.png)).
- Un tracé trop petit disparaît sans explication.

**Recommandation.** Champ vide ou nul : remettre l'ancienne valeur. Au-delà de 50 m, limite déjà utilisée par « Pièce par dimensions », message sous le champ. Fenêtre sur fenêtre : fantôme rouge et pose refusée, ou glissée à côté. Tracé trop petit : « Glissez plus loin : 50 cm au minimum ».

**Fichiers** : `src/app/panels.ts` (champs `data-rf`), `src/app/openings.ts`, `src/app/rules.ts`, `src/app/plan.ts`.

### I12. Les vues sautent

**Ce qu'on voit.** Quand une pièce déplacée dépasse du cadre, tout le plan se recadre au relâchement : la pièce posée n'est plus sous la souris. Aucune transition ni animation n'a été détectée pour les onglets, les niveaux, la vue éclatée ([20](captures/interaction/20-eclatee.png)) ou les menus. En 3D, l'orbite n'a pas d'inertie (déduit du code : `enableDamping=false`).

**Recommandation.** Ne jamais recadrer après un geste (`holdView` existe pour le tracé). Animer sur 180 à 250 ms l'écartement des étages, le changement de niveau et « Voir tout ». Respecter `prefers-reduced-motion`.

**Fichiers** : `src/app/plan.ts`, `src/app/scene3d.ts`, `src/styles.css`.

### I13. Peu de retour au survol, aucun à l'appui

**Ce qu'on voit.** Sur 12 composants testés, 3 réagissent au survol (niveaux, menu ⋯, lignes du planning) et aucun à l'appui. Rien au survol pour les onglets, les outils, le zoom, Annuler, les boutons principal et secondaire. Survoler une pièce ne la met pas en évidence.

**Recommandation.** Deux règles communes : fond `--soft` au survol, léger enfoncement à l'appui (moins de 100 ms). Au survol d'une pièce, d'un mur ou d'une ouverture : contour fin orange.

**Fichiers** : `src/styles.css`, `src/app/plan.ts`.

### I14. Annuler sans savoir quoi

**Ce qu'on voit.** Annuler ferme le message et n'en affiche pas d'autre. Depuis Budget, on peut annuler une modification du plan sans qu'aucun texte ne le dise. L'infobulle reste « Annuler (Ctrl+Z) ». Une réponse du Dossier s'annule bien, mais rien ne confirme son enregistrement.

**Recommandation.** Garder le libellé de chaque action : infobulle « Annuler : Pièce déplacée », puis message « Annulé : Pièce déplacée · Rétablir ». Si l'action concerne un autre écran, ajouter « Voir ».

**Fichiers** : `src/app/save.ts` (`hist`, `undo`, `redo`, `histUi`).

### I15. Un magnétisme invisible

**Ce qu'on voit.** Les pièces s'accrochent aux voisines (déduit du code : `edges`, `snapMove`), mais aucune ligne ne montre à quoi. Les lignes d'alignement n'existent que pour les ouvertures, escaliers et poutres, sur les repères et les cotes. Le fantôme d'une fenêtre n'affiche pas sa distance aux angles ([07](captures/interaction/07-fantome-porte.png)) : il faut poser, puis corriger dans la fiche.

**Recommandation.** Trait orange et « aligné sur Séjour » pendant l'accrochage. Pendant la pose, les deux distances aux angles, modifiables au clavier comme la longueur d'un mur.

**Fichiers** : `src/app/align.ts`, `src/app/plan.ts`, `src/app/openings.ts`.

### I16. Le planning et l'import ne se manipulent pas directement

**Ce qu'on voit.** Glisser une barre du planning ne fait rien ([13](captures/interaction/13-planning.png)) : il faut ouvrir la tâche et changer la date. Déposer un fichier sur le plan n'est pas pris en charge. Cliquer un lot du budget ne mène pas à ses tâches.

**Recommandation.** Glisser une barre pour déplacer, son bord pour allonger, dates en direct, Échap pour renoncer. Zone « Déposez votre plan ici ». Un lot ouvre ses tâches.

**Fichiers** : `src/app/wide.ts`, `src/app/calque.ts`.

## Constats des passes précédentes, côté interaction

| N° | État | Preuve |
|---|---|---|
| P4 Échap quitte la page | **Corrigé** | Dossier, Budget et Planning gardés après Échap sur la pastille |
| P6 Barre du haut masquée | **Partiel** | Rien de couvert à 1000, 1080 et 1180 px ; « Affichage » couvert à 1194 et 1240 px (I9) |
| P7 Fenêtres noires en sombre | **Corrigé** | Contour et traits clairs visibles à 1440 px |
| P11 Dossier sans données | **Ouvert** | « Détecté d'après l'emplacement » et « 2 pans 40° » sans maison située ([31](captures/interaction/31-dossier.png)) |
| P16 Finitions | **Partiel** | Bascule sans « Annuler », raccourcis complétés, message en haut à 1000 px ; bandeau de l'exemple toujours de largeur variable |
| N4 Pièces superposées | **Régression ou cas manqué** | Bien traité au tracé ; un déplacement peut planter (I1) |
| N19 Fenêtre de la pastille | **Partiel** | Le focus y entre ; elle reste ouverte après deux tabulations dans l'exemple |
| N20 3D et visite | **Partiel** | La visite regarde les fenêtres ; sur téléphone, barres et fiche couvrent encore la 3D ([28](captures/interaction/28-tel-3d.png)) |

## Micro-interactions à ajouter, par effet ressenti

| Rang | Micro-interaction | Effort |
|---|---|---|
| 1 | Échap pendant un glisser : la pièce revient à sa place en 150 ms | S |
| 2 | Contour orange au survol de tout élément sélectionnable du plan | S |
| 3 | Trait d'alignement et petit « clic » visuel quand une pièce s'accroche | M |
| 4 | Distances aux angles pendant la pose d'une porte ou d'une fenêtre | M |
| 5 | Enfoncement à l'appui sur tous les boutons | S |
| 6 | Téléphone : la case se remplit, le titre se barre, puis la ligne se replie | S |
| 7 | « Annulé : Pièce déplacée · Rétablir », avec l'élément qui clignote une fois | S |
| 8 | Étages qui s'écartent en 250 ms dans la vue éclatée | M |
| 9 | Barre du planning soulevée au glisser, avec les nouvelles dates | M |
| 10 | Position d'origine en pointillés pendant un déplacement | S |
| 11 | Montant payé qui défile jusqu'à sa nouvelle valeur | S |
| 12 | Légère inertie de l'orbite 3D | S |
| 13 | Zone de dépôt qui s'allume quand un fichier survole le plan | S |
| 14 | Coche brève à côté d'une réponse enregistrée dans le Dossier | S |

Toutes doivent disparaître ou devenir instantanées avec « animations réduites ».

## Ordre proposé

Les notes attendues sont des estimations.

| Vague | Contenu | Note attendue |
|---|---|---|
| 1. Gestes sûrs | I1, puis I4, I5, I6, I3 | 7,5 |
| 2. Résultats justes | I2, I7, I8, I9, I11 | 8,5 |
| 3. Continuité | I10, I12, I13, I14 | 9 |
| 4. Manipulation directe | I15, I16 et le reste des micro-interactions | 9,5 |

Tests à ajouter dans `e2e/` : trois pièces et flèche vers le haut, puis rechargement ; Échap pendant un glisser ; suppression, flèche, puis « Annuler » du message ; un doigt sur une pièce non sélectionnée ; « Terminé » sans effet sur le payé ; tout bouton du plan cliquable de 861 à 1920 px, outil Mur compris.
