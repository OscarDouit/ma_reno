# Passe 6 : tracer le plan

24 décembre 2026, commit audité 3259c59, ordinateur (1440 × 900) et tablette tactile simulée (1180 × 820). Demande d'Oscar : « ça n'est pas intuitif, pas fluide, on ne sait pas où cliquer ». Aucun code de l'app n'est modifié.

**Note du tracé : 5/10.** Tracer un premier rectangle est facile. La suite ne l'est pas : corriger une mesure, coller une voisine, loger un placard ou finir une cloison donnent un résultat faux ou un message. Les passes précédentes ont corrigé des défauts un par un ; la cause est dans la façon de dessiner.

## La cause

1. **Le plan ne garde pas les mesures relevées.** Une pièce est dessinée jusqu'à l'axe du mur commun. On tape 443 cm, la fiche annonce ensuite « 438 cm entre murs ». Or on mesure toujours entre les murs.
2. **Deux pièces voisines ne partagent pas vraiment leur mur.** Agrandir l'une monte sur l'autre, la réduire ouvre un trou. L'app demande alors à la personne de réparer.
3. **Le même geste fait des choses différentes** selon l'outil, l'élément choisi et quelques pixels.

Le rythme d'affichage n'est pas en cause : sur la maison d'exemple, processeur ralenti 4 fois, 17 ms par image au survol et en déplaçant une pièce.

## Épreuve : un relevé à la main de 9 pièces, environ 145 m²

Saisi avec « Pièce par dimensions », la voie la plus exacte de l'app actuelle :

- les neuf surfaces finissent sous celles du relevé (22,3 m² au lieu de 22,9 ; 32,8 au lieu de 33,5 ; 8,7 au lieu de 9) ;
- à droite ou à gauche, les pièces s'alignent toujours en haut ; les profondeurs différentes donnent des décrochés du mauvais côté ;
- chaque pièce demande d'ouvrir une fenêtre, d'y choisir le côté puis la voisine dans deux listes, et de répondre à la bulle du type.

Le mur en biais, l'escalier et les ouvertures du relevé n'ont pas été essayés dans l'app actuelle.

## Constats

Tous vus en vrai, sauf mention.

| N° | Gravité | Effort | Ce qu'on voit | Recommandation | Fichiers |
|---|---|---|---|---|---|
| T1 | Bloquant | M | Taper une largeur plus grande fait monter la pièce sur sa voisine ([capture](captures/t2-largeur-tapee-chevauche.png)). « Coller contre » annule la mesure qu'on vient de taper. | La suite de la maison se décale ; les mesures des voisines ne changent pas. | panels.ts, overlap.ts |
| T2 | Bloquant | L | La mesure tapée n'est pas celle entre murs, et la surface baisse quand on dessine la voisine (14,1 puis 14 m²). | Stocker et montrer les mesures intérieures ; les murs remplissent l'espace entre les pièces et absorbent les écarts du relevé. | thick.ts, derive.ts, geom.ts |
| T3 | Bloquant | S | Une cloison tirée d'un mur à l'autre ne se termine pas. Le clic suivant, ailleurs, trace un mur en travers et coupe la pièce ([capture](captures/t5-cloison-qui-continue.png)). Cause lue dans le code : l'arrivée sur un côté de pièce ne porte pas la marque qui arrête la chaîne. | Finir le tracé dès qu'il rejoint un mur ou un côté de pièce. | walls.ts (`wSnap`, `addWall`) |
| T4 | Important | M | Sur le mur commun, la poignée carrée ouvre un trou ou un chevauchement ([trou](captures/t3-poignee-ouvre-un-trou.png), [chevauchement](captures/t2-poignee-chevauche.png)). Le même mur saisi juste à côté déplace bien les deux pièces. | Un seul geste : saisir un mur déplace le mur. Retirer les poignées de côté. | plan.ts, walls.ts |
| T5 | Important | M | Un placard tracé dans une pièce est refusé : « Garder quand même » ou « Annuler » ([capture](captures/t4-placard-refuse.png)). | Tracer dans une pièce y loge un placard, un escalier, un WC. | overlap.ts, plan.ts |
| T6 | Important | S | Après chaque tracé, une grande bulle couvre la pièce dessinée et ses voisines ([capture](captures/t1-bulle-cache-la-piece.png)). | Mesures et type dans une barre en bas, sans rien couvrir ni bloquer. | roomask.ts |
| T7 | Important | M | Pendant et après le tracé, on ne peut pas taper la mesure sur le plan ; la souris donne 443 × 319 cm. | Curseur dans la largeur dès le relâchement : 4,21, Tab, 5,45, Entrée. Pas de 5 cm à la souris. | plan.ts, kbroom.ts |
| T8 | Important | M | Pour la pièce suivante, il faut viser le bord intérieur du mur noir. En partant de son bord extérieur, on obtient un mur double. | Aimanter depuis toute l'épaisseur du mur. Bouton « + » sur chaque côté libre, ou flèche du clavier. | plan.ts (`mag`, `edges`) |
| T9 | Important | S | Glisser une pièce non choisie ne la bouge pas et ne dit rien ([capture](captures/t6-glisser-sans-effet.png)). Un simple clic avec l'outil Pièce ne fait rien non plus. | Une seule règle : glisser trace, glisser un mur le déplace, cliquer choisit. | plan.ts |
| T10 | Confort | S | Avec l'outil Porte au milieu d'une pièce, aucun aperçu ([capture](captures/t7-porte-sans-apercu.png)) ; il faut trouver le mur. | L'aperçu suit le mur le plus proche, avec les distances aux deux coins. | openings.ts |
| T11 | Confort | M | Sélection, Déplacer, Plusieurs, Pièce, Mur, Porte, Fenêtre, Plus : la personne choisit un mode avant d'agir. | Pièce, Cloison, Porte, Fenêtre, Passage. Une cloison se pose en un clic. Le reste dans « Plus ». | tools.ts |
| T12 | Confort | S | « Pièce par dimensions » aligne toujours les voisines de côté en haut. | « Aligner en bas », retenu pour les suivantes. | kbroom.ts (`placeRect`) |

## À garder

Les murs créés tout seuls, l'aimantation au mur voisin, la création de pièce quand des murs se referment, le mur commun qui déplace les deux pièces, l'annulation de chaque geste, le calque d'un plan importé.

## Comparaison

D'après leurs aides en ligne, lues le 24 décembre 2026 ; ces applications n'ont pas été essayées ici.

| Application | Façon de dessiner | À reprendre | À éviter |
|---|---|---|---|
| [Sweet Home 3D](https://www.sweethome3d.com/fr/guide-de-lutilisateur-de-sweet-home-3d/) | Mur par mur : un clic par angle, Entrée pour taper la longueur, double-clic pour finir. Double-clic dans un espace fermé pour créer la pièce. | Taper la longueur en traçant ; angles tous les 15° | Murs d'abord, pièces ensuite : deux étapes pour un relevé pièce par pièce |
| [Floorplanner](https://cdn.floorplanner.com/static/brochures/Floorplanner+editor+manual+version+050718.pdf) (manuel de 2018) | Pièce ou mur en glissant. Un clic sur la mesure intérieure, on tape, une flèche dit quel mur bouge. | Mesure intérieure modifiable sur le plan | Icônes sans nom |
| [Homestyler](https://www.homestyler.com/forum/view/1486264945836707841) | Pièce : on tape longueur et largeur, Tab passe de l'une à l'autre. Choix entre l'axe et le bord intérieur du mur. | Tab entre les deux mesures | Demander de choisir entre axe et bord |
| [Planner 5D](https://support.planner5d.com/en/articles/15934552-how-to-create-partition-walls) | Pièce toute faite ou crayon. | Cloison d'un mur à l'autre | Sur mobile, la cloison demande de couper un mur en quatre |
| [Magicplan](https://help.magicplan.app/assemble-your-rooms-to-a-floor-plan) | Pièces séparées, glissées l'une contre l'autre. Une mesure tapée [se verrouille](https://help.magicplan.app/change-dimensions-of-your-floor-plan). | La mesure relevée fait foi | Chevauchement possible |
| [RoomSketcher](https://help.roomsketcher.com/hc/en-us/articles/360000202509) | Mur par mur, longueur dans un champ. | Longueur affichée au survol | Réglage impossible sur un mur en biais relié |
| [Houzz Pro](https://pro.houzz.com/pro-help/r/how-to-create-accurate-wall-lengths-angles-and-connections) | Mur par mur ; on tape la longueur puis on choisit le bout qui bouge. | Voir l'effet avant de valider | Mesure à l'axe du mur |
| [Room Planner](https://www.chiefarchitect.com/products/room-planner/help/modifying-walls.html) | Des pièces qui fusionnent leurs murs en se touchant. | Taper la distance entre deux murs | |

**Choix proposé :** partir des pièces, pas des murs, parce qu'un relevé se fait pièce par pièce. Y ajouter la saisie au clavier de Homestyler et la mesure qui fait foi de Magicplan. Dans ces aides, nous n'avons pas vu l'enchaînement « deux mesures, une flèche, deux mesures ».

## La façon proposée

1. Glisser n'importe où trace une pièce ; le curseur attend sa largeur.
2. 4,21, Tab, 5,45, Entrée. En mètres ou en centimètres.
3. Une flèche, ou le rond « + », ajoute la voisine de ce côté.
4. Glisser un mur déplace le mur ; les deux pièces suivent, leurs mesures s'affichent.
5. Glisser dans une pièce y loge un placard ou un escalier.
6. Cliquer un mur propose porte, fenêtre ou passage.
7. « Couper un coin » fait un mur en biais.
8. Aucune question bloquante : deux pièces ne peuvent pas se chevaucher.

La maquette fonctionne à la souris, au clavier et au doigt. Six pièces du relevé y ont été entrées avec un glisser et 65 touches, chacune à sa mesure exacte. Limites : un seul coin coupé par pièce, un seul niveau, pas d'import de plan. Elle n'est pas dans le dépôt, car elle contient un relevé réel.

## Rien ne se perd

Complété après la remarque d'Oscar : la première maquette ne montrait ni murs porteurs, ni murs sans pièce, ni épaisseurs, ni accroches.

| Dans l'app aujourd'hui | Dans la nouvelle façon de dessiner |
|---|---|
| Mur trait par trait, cloison ou porteur | Outil Murs : glisser pour un mur seul, ou point par point ; longueur tapée puis Entrée ou une flèche. Le tracé s'arrête en touchant un mur |
| Mur sans pièce | Il reste libre. De bord à bord, il coupe la pièce. Dès que des murs, quels qu'ils soient (tracés, cloisons, porteurs, façades), ferment un espace, il devient une pièce, de n'importe quelle forme |
| Type d'un mur déjà là | Clic sur le mur, puis Cloison ou Mur porteur (hachuré) |
| Épaisseur | Une par mur : cloison, porteur, façade. Les mesures intérieures ne changent pas, les pièces voisines se décalent. « Pareil pour toutes les façades » |
| Accroches | Sur tout mur, dès le survol : une face, le centre ou l'autre face, nommées avant le clic (Tab passe de l'une à l'autre). Au bout d'un mur : centré dans la continuité, ou au ras d'une face, avec un aperçu. Bouts, milieux, angles de pièce et de façade, faces des murs, alignements, repères, droit et 45°. Le nom de l'accroche s'affiche ; Maj ou le bouton Accroches les coupe |
| Place d'un mur | Vides de part et d'autre, entre faces, affichés et modifiables |
| Déplacer un mur ou un bout | Glisser ; ce qui le touche suit |
| Poutre, poteau | Outil Murs ; au-dessus d'une ouverture dans un porteur, un bouton pose la poutre |
| Réunir deux pièces | Supprimer leur mur ; « Remettre le mur » revient en arrière |
| Garder, démolir, construire | Sur chaque mur, en jaune et en rouge |
| Modèles de portes et de fenêtres, allège, sens | Au moment de poser, puis dans le menu flottant |
| Escalier | Outil Escalier, ou glisser dans une pièce |
| Cote, Mètre et repères | Outil Mesurer |
| Plusieurs éléments | Maj + clic, Maj + cadre, ou « En choisir plusieurs » au doigt |
| Dupliquer, pièce extérieure, couper en deux | Panneau de la pièce, bouton Plus |

**Où vivent les réglages** (demande d'Oscar) : les outils sont en colonne à gauche. Les réglages de dessin sont dans un petit menu flottant, posé sur le plan et jamais dans le volet de droite. Son titre et son contenu suivent l'outil ou l'élément choisi ; sans rien à régler, il disparaît. Il se place dans un coin libre et s'écarte de l'élément choisi. Pendant un geste ou entre deux clics d'un tracé, il devient transparent et laisse passer la souris. On le déplace par son titre, il garde alors sa place, et « Replacer » le remet en placement automatique. « Réduire » n'en laisse que le titre. Les choix secondaires (modèle, usage, travaux d'un mur) y sont repliés. Sur téléphone et tablette, il se range sous le plan.

**Présentation des menus** (demande d'Oscar) : un choix par ligne, son logo à gauche, les noms alignés, le choix en cours coché. Un logo partout où il en existe un : portes vues de dessus comme sur le plan, fenêtres vues de face, pièces sur leur couleur, actions, travaux. La même grille sert à tous les menus et au volet de droite. Un seul repli ouvert à la fois, pour que le menu reste court. Au téléphone, deux colonnes alignées.

**Le volet de droite** ne contient plus aucun réglage de dessin : la surface de la maison et la liste des pièces, ou, pour la pièce choisie, ce qui est prévu, les travaux et les notes. Il se cache avec « Infos ». Dans l'app, les réglages de dessin du volet actuel passeraient donc dans le menu flottant.

**Alignement** : au bout d'un mur, la face du nouveau mur se pose au ras de la face de l'ancien, pas son axe. Essayé avec quatre couples d'épaisseurs, dans les quatre sens, au centre et au ras de chaque face.

Non refait dans la maquette, à garder tel quel dans l'app : niveaux et transparence, toit et rampants, Aujourd'hui / Après travaux, décalque d'un plan, électricité, plomberie, vitrage, volets et teintes, fiche de la pièce, contrôle des règles, affichage, légende, unités, impression, 3D et visite.

Restent plus simples que dans l'app : la forme libre n'a pas de mesures largeur et profondeur, et un cadre de sélection prend tout ce qu'il touche, quel que soit son sens.

## Ordre des corrections

| Étape | Contenu | Risque |
|---|---|---|
| 1. Ne plus casser le plan | T3, T1, T4, T8 | Faible |
| 2. Dessiner au clavier et sans bulle | T6, T7, T12, T9 | Moyen |
| 3. Mesures entre murs | T2, avec conversion des maisons déjà dessinées | Fort : surfaces, budget, 3D et dossier en dépendent |
| 4. Loger, couper, poser | T5, T10, T11, coin coupé | Moyen |

T2 est la plus importante pour un relevé à la main, et la plus délicate. À tester sur des copies de maisons existantes avant toute mise en ligne.
