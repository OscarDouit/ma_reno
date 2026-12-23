# Designer produit : Ma Réno face aux meilleures applications

_Passe 4, rôle 1. Commit audité : 13703f5. 23 décembre 2026._

## En bref

**Note produit : 8/10.** Ma Réno est la seule application de notre comparaison qui relie le plan, les quantités, le budget, le planning et le dossier de mairie d'une même maison, pour un particulier. C'est un vrai avantage. Il n'est pas encore exploité là où il compterait le plus : le **planning**, qui dessine des barres mais ne connaît pas l'ordre d'un chantier.

| Tâche | Note | Face aux références | Ce qu'il faudrait pour 10/10 |
|---|---|---|---|
| Dessiner | 8 | Au niveau pour un relevé simple ; derrière pour la capture (scan) | Relevé guidé pièce par pièce au téléphone, gabarits de meubles |
| Voir en 3D | 8,5 | Devant pour les réseaux et l'avancement ; derrière pour la décoration | Voir et vérifier un mur ouvert avant le placo ; ne pas courir après le rendu photo |
| Planifier | 5,5 | Nettement derrière Houzz Pro et Notion | Ordre des corps de métier, décalage en chaîne, barres à glisser |
| Suivre le budget | 8,5 | Devant pour un particulier | Métré proposé au bon moment, devis relus avec le plan, scénarios |
| Préparer la mairie | 8,5 | Devant : le cerfa est prérempli | Des façades avant / après réellement différentes |
| Suivre au téléphone | 7 | Clair, mais moins complet que les applications de terrain | Photo en un geste, réserve ou tâche créée sur place, lien artisan |

**15 constats** : 0 bloquant, 8 importants, 5 de confort, 2 d'excellence.

**Trois priorités**

1. **DP1 et DP2** : un planning qui connaît l'ordre des travaux et décale la suite.
2. **DP5** : des planches « avant / après » qui montrent ce qui change.
3. **DP6 et DP8** : le téléphone et l'artisan sans friction (photo directe, lien sans compte).

## Méthode et limites

- **Ma Réno, vu en vrai** : maison d'exemple et maison neuve, 1440 × 900 et iPhone 13 simulé (Playwright, 3D logicielle). PDF du dossier et cerfa téléchargés et ouverts.
- **Concurrents, non testés en vrai** : jugés d'après leurs pages publiques, fiches de magasins d'applications et avis, consultés le 23 décembre 2026 (sources en fin de rapport), complétés par notre connaissance. Ce qui vient de notre seule connaissance est marqué ◇. Leurs prix et fonctions changent.
- « Aucun ne le fait » veut dire : nous ne l'avons trouvé sur aucune des pages consultées pour ces applications.
- **Production** : un premier build normal a été servi mais jamais ouvert dans un navigateur (une seule requête d'en-tête vers localhost). Il a été refait avec l'adresse fictive avant tout parcours. Aucune requête vers la production ; les scripts bloquaient tout hôte externe.
- **Non vérifiés** : détection de plan par IA, cadastre, partage avec un vrai compte. Les deux premiers dépendent de services externes, le troisième d'un compte.

## Comparaison par grande tâche

### 1. Dessiner la maison · 8/10

![Plan](captures/designer-produit/01-dessiner-plan.png)

| | |
|---|---|
| **Le flux de Ma Réno** | Glisser un rectangle, nommer la pièce dans une bulle, la suivante se colle. Ou taper les dimensions (touche A). Ou décalquer une photo ou un PDF. |
| **Ce qu'ils font mieux** | **Magicplan** crée le plan avec l'appareil photo ou le LiDAR, et lit plus de 20 télémètres Bluetooth. **Houzz Pro** scanne aussi une pièce, même sans connexion. **Planner 5D** reconnaît un plan importé (10 crédits, de 10 minutes à 24 heures). **Floorplanner** et **Homestyler** meublent avec des centaines de milliers d'objets. |
| **Ce que Ma Réno fait mieux** | « Aujourd'hui / Après travaux » sur le même plan. Mur porteur ou cloison expliqué. Pièces superposées détectées et corrigées. Surfaces habitable et de plancher au sens français. Tout cela dans le navigateur, sans compte. |
| **Ce qu'aucun ne fait** | Relier chaque pièce à une intention (rafraîchir, rénover, créer, démolir) qui sert ensuite au budget et à la mairie. |

**À garder absolument** : la bulle « Quelle pièce est-ce ? » et le collage automatique.

### 2. Voir en 3D · 8,5/10

![Réseau électrique en 3D](captures/designer-produit/02-3d-electricite.png)

| | |
|---|---|
| **Le flux de Ma Réno** | Un onglet, la maison entière, vue éclatée, réseaux, frise du temps, visite à hauteur d'yeux. |
| **Ce qu'ils font mieux** | **Homestyler** annonce des panoramas jusqu'en 12K et **Floorplanner** des rendus 8K. Leurs catalogues font rêver. |
| **Ce que Ma Réno fait mieux** | Électricité et plomberie visibles étage par étage, circuits, travaux en cours signalés par un panneau, chantier rejouable dans le temps. |
| **Ce qu'aucun ne fait** | Se promener dans sa maison **et** lire pour chaque pièce ses tâches, leurs dates et leur état. |

**Avis** : ne pas concurrencer le rendu photo. La 3D de Ma Réno sert à comprendre et décider.

### 3. Planifier · 5,5/10

![Planning](captures/designer-produit/03-planning.png)

| | |
|---|---|
| **Le flux de Ma Réno** | Une frise par lot, très lisible. Chaque date se change dans la fiche de la tâche. |
| **Ce qu'ils font mieux** | **Houzz Pro** a des dépendances entre tâches, trois vues (Gantt, calendrier, liste) et crée un planning à partir d'un devis. **Notion** décale les tâches liées, avec ou sans maintien de l'écart, en évitant les week-ends. **Obat** prévient les équipes d'un changement et se relie à Google Agenda. **Things** comprend une date tapée en toutes lettres et montre les événements du calendrier dans « Aujourd'hui ». |
| **Ce que Ma Réno fait mieux** | Une phrase claire (« Encore 20 semaines de chantier »), le vocabulaire du particulier, les tâches reliées aux pièces et à la 3D. |
| **Ce qu'aucun ne fait** | Déduire l'ordre et la durée des travaux du plan de la maison. **Ma Réno a toutes les données pour le faire, mais ne le fait pas non plus.** |

### 4. Suivre le budget · 8,5/10

![Quantités et estimation](captures/designer-produit/06-metre-estimation.png)

| | |
|---|---|
| **Le flux de Ma Réno** | Enveloppe, imprévus, devis comparés, échéancier par artisan, aides. Et un métré tiré du plan : 455,7 m² de murs à peindre, 63 480 € « par des artisans », 27 553 € « moi-même ». |
| **Ce qu'ils font mieux** | **Obat** chiffre un devis dicté depuis le chantier avec 30 000 ouvrages. **Tolteck** gère devis, situations et TVA. **Houzz Pro** compare estimé et réel, et extrait des quantités d'un plan par IA. **Magicplan** chiffre depuis le plan (89,99 $ par mois). |
| **Ce que Ma Réno fait mieux** | Tout est vu du côté de celui qui paie. Le choix « Artisan / Moi » par lot et par ligne est remarquable, comme le rappel sur la perte des aides. |
| **Ce qu'aucun ne fait** | Donner à un particulier le métré de sa maison, le partage artisan / soi-même et les paiements au même endroit. |

### 5. Préparer la mairie · 8,5/10

![Dossier](captures/designer-produit/07-dossier.png)

| | |
|---|---|
| **Le flux de Ma Réno** | Huit étapes qui se cochent seules, un verdict expliqué, les pièces DPC utiles, les planches PDF et le cerfa 16702 prérempli. |
| **Ce qu'ils font mieux** | **Cedreo** (hors liste, mais la vraie référence ici) produit plan de masse, coupes, façades et insertion pour les professionnels, avec un rendu plus abouti ◇. |
| **Ce que Ma Réno fait mieux** | Il dit **s'il faut** une autorisation, et pourquoi. Il remplit le cerfa : la page de Cedreo n'en parle pas. |
| **Ce qu'aucun ne fait** | Aucune des sept références métier de la mission (Magicplan, Planner 5D, Floorplanner, Homestyler, Houzz Pro, Obat, Tolteck) ne présente de dossier de mairie pour un particulier. |

### 6. Suivre le chantier au téléphone · 7/10

![Chantier au téléphone](captures/designer-produit/11-tel-chantier.png)

| | |
|---|---|
| **Le flux de Ma Réno** | « Sur le chantier aujourd'hui » : photo, dépense, mesure, puis les tâches en cours. |
| **Ce qu'ils font mieux** | **Houzz Pro** tient un journal de chantier (photos, météo, heures) et le partage au client. **Magicplan** attache photos et notes au plan. **Obat** envoie des notifications et prend la dictée. |
| **Ce que Ma Réno fait mieux** | Pas de menu à apprendre, gros boutons, mots simples. Une mesure relevée est proposée au plan, avec son effet. |
| **Ce qu'aucun ne fait** | Une mesure prise au téléphone qui montre son effet sur les pièces voisines avant d'être appliquée. |

### Face aux références de fluidité

| Référence | Ce qu'on peut en apprendre | Où en est Ma Réno |
|---|---|---|
| **Linear** | Un menu de commandes exécute toute action en quelques touches | Bons raccourcis à une lettre, aucune recherche : Ctrl+K ne fait rien (DP14) |
| **Notion** | Trois règles de décalage claires pour les tâches liées | Aucune (DP2) |
| **Figma** | Manipulation directe : on tire ce qu'on voit, à plusieurs ◇ | Excellent sur le plan, absent de la frise (DP3) |
| **Things** | Saisie sans formulaire, liste « Aujourd'hui » | Bon « aujourd'hui » au téléphone ; créer une tâche passe par une longue fiche, et reste impossible au téléphone (DP6) |

## Constats

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| DP1 | Important | S | Le métré reporté crée toutes les tâches le même jour | Vu en vrai et code |
| DP2 | Important | M | Un retard ne décale rien et n'alerte pas | Vu en vrai |
| DP3 | Important | M | Les barres de la frise ne se glissent pas | Vu en vrai |
| DP4 | Important | S | « Rénover » est coché sans question posée, et chiffre le budget | Vu en vrai et code |
| DP5 | Important | M | Façades « avant » et « après » identiques, pièce notée « Prête » | Vu en vrai |
| DP6 | Important | M | Au téléphone, une photo exige une tâche ; aucune tâche ne se crée | Vu en vrai et code |
| DP7 | Important | L | Pas de relevé guidé de la maison au téléphone | Vu en vrai |
| DP8 | Important | M | L'artisan doit avoir un compte sur invitation | Déduit du code |
| DP9 | Confort | S | Bouton principal du métré décalé de 308 px | Vu en vrai et mesuré |
| DP10 | Confort | S | Le métré, meilleur atout, est caché | Vu en vrai |
| DP11 | Confort | M | Aucun meuble pour vérifier qu'une pièce fonctionne | Vu en vrai et code |
| DP12 | Confort | S | L'import de plan ne dit pas que la détection existe | Vu en vrai et code |
| DP13 | Confort | S | Pas d'export vers l'agenda | Déduit du code |
| DP14 | Excellence | M | Pas de recherche ni de menu de commandes | Vu en vrai |
| DP15 | Excellence | M | La 3D ne garde pas la mémoire des murs ouverts | Déduit du code |

### DP1. Le métré reporté crée toutes les tâches le même jour

**Important · S · vu en vrai**

- **Ce qu'on voit** : trois pièces, « Estimer », « Reporter dans le budget ». Isolation, sols et peinture vont tous du 23 décembre au 6 janvier. Le planning titre « Encore 2 semaines de chantier ». Le message dit « 3 tâches du budget mises à jour », sans parler de planning.
- **Pourquoi** : on ne peint pas pendant qu'on pose l'isolant. Le débutant reçoit un planning faux, avec un titre affirmatif, commençant aujourd'hui.
- **Recommandation** : enchaîner les lots dans l'ordre du chantier (démolition, structure, toit, menuiseries, réseaux, isolation et placo, sols, peinture), avec une durée tirée des quantités. À défaut, laisser les tâches « à planifier », sans date. Message : « 3 tâches ajoutées au budget et au planning. Vérifier les dates ».
- **Fichiers** : `src/app/qty.ts` (`toBudget` : `d: today, w: 2` pour chaque lot).

![Tout en même temps](captures/designer-produit/10-planning-tout-en-meme-temps.png)

### DP2. Un retard ne décale rien et n'alerte pas

**Important · M · vu en vrai**

- **Ce qu'on voit** : « Électricité étage » passe de 3 à 10 semaines, donc jusqu'au 22 mars. « Placo et bandes » reste du 15 février au 15 mars. Aucun message.
- **Pourquoi** : le retard est l'événement le plus courant d'un chantier. C'est là qu'on a besoin d'aide : qui prévenir, quoi décaler, quelle nouvelle fin.
- **Recommandation** : un lien « après » entre tâches, proposé par défaut selon les lots. Au changement, montrer l'effet avant de l'appliquer : « Décaler la suite » ou « Garder les dates ». Voir l'idée 1.
- **Fichiers** : `src/app/wide.ts` (frise), `src/app/nav.ts`, `src/app/panels.ts` (fiche), modèle des tâches.

![Un retard sans effet](captures/designer-produit/04-planning-retard-sans-effet.png)

### DP3. Les barres de la frise ne se glissent pas

**Important · M · vu en vrai**

- **Ce qu'on voit** : tirer la barre « Pompe à chaleur » ouvre la fiche. La date n'a pas changé.
- **Pourquoi** : sur le plan, tout se tire et se corrige à la main. Sur la frise, on s'attend au même geste ; il échoue et fait changer de page.
- **Recommandation** : glisser pour déplacer (par jour ou semaine), tirer le bord pour la durée, date affichée pendant le geste, Échap et Annuler. Flèches au clavier.
- **Fichiers** : `src/app/wide.ts:76`, `src/styles.css`.

### DP4. « Rénover » est coché sans question posée, et chiffre le budget

**Important · S · vu en vrai**

- **Ce qu'on voit** : chaque pièce tracée affiche « Rénover · Gros travaux » déjà choisi. Trois pièces suffisent à annoncer 11 017 € de travaux que personne n'a demandés. La 3D dit pourtant « Pas de travaux planifiés ».
- **Pourquoi** : une supposition est présentée comme une réponse, puis devient un montant. La confiance dans les chiffres en dépend. Vérifié aussi avec le projet « Rafraîchir » : la pièce est quand même cochée « Rénover ».
- **Recommandation** : aucun choix coché au départ, ou un choix repris du type de projet et marqué « supposé ». Dans l'estimation : « 3 pièces supposées à rénover : confirmer ».
- **Fichiers** : `src/app/plan.ts:175`, `src/app/calque.ts:99` et `:147`, `src/app/kbroom.ts:60`, `src/app/qty.ts`.

![Rénover coché d'office](captures/designer-produit/08-trois-pieces-renover-coche.png)

### DP5. Façades « avant » et « après » identiques, pièce notée « Prête »

**Important · M · vu en vrai**

- **Ce qu'on voit** : le dossier de l'exemple annonce 7 menuiseries à remplacer et une pièce DPC4 « Prête ». Dans le PDF, les dessins de l'« État existant » et de l'« État projeté » sont identiques au pixel près. Rien ne montre ce qui est remplacé.
- **Pourquoi** : la mairie compare ces deux planches. Sans repère ni matériau, elle peut demander un complément. L'étiquette « Prête » rassure à tort.
- **Recommandation** : numéroter les menuiseries changées sur la planche projetée, avec un tableau « repère, matériau, couleur, découpage, avant / après ». Tant que matériau et teinte sont « Non précisé », afficher « À compléter ».
- **Fichiers** : `src/app/print.ts`, `src/app/elev.ts`, `src/app/dossier.ts:87`.

![DPC4 avant et après](captures/designer-produit/17-dpc4-avant-apres-identiques.png)

### DP6. Au téléphone, une photo exige une tâche ; aucune tâche ne se crée

**Important · M · vu en vrai**

- **Ce qu'on voit** : le premier bouton du Chantier, « Photo », ouvre la liste des tâches avec le message « Choisissez la tâche, puis « Prendre une photo » ». Sans tâche, l'application refuse la photo (déduit du code). L'onglet Tâches renvoie à la tablette pour créer une tâche.
- **Pourquoi** : sur place, on voit d'abord, on classe ensuite. Un défaut remarqué (« prise oubliée derrière la porte ») n'a nulle part où aller.
- **Recommandation** : « Photo » ouvre l'appareil tout de suite. Puis une seule question : « C'est où ? », avec les pièces et la tâche en cours proposées, et « Plus tard ». Ajouter « À reprendre » : photo, pièce, une phrase dictée ou tapée. Cela devient une tâche à compléter.
- **Fichiers** : `src/app/phone.ts:227-250` (`pickPhoto`), `vTasks`.

![Photo : choisir d'abord une tâche](captures/designer-produit/12-tel-photo.png)

### DP7. Pas de relevé guidé de la maison au téléphone

**Important · L · vu en vrai**

- **Ce qu'on voit** : le plan est en lecture seule. On ne mesure que des pièces déjà dessinées sur grand écran.
- **Pourquoi** : la maison se mesure sur place, le plus souvent téléphone en main. Magicplan et Houzz Pro gagnent cette première heure. Un scan LiDAR dépend du matériel ; le web n'y a pas simplement accès sur iPhone ◇.
- **Recommandation** : ne pas viser le scan. Proposer un relevé guidé : nom de la pièce, largeur, profondeur, hauteur, photo, « et la pièce à côté, à droite ou en face ? ». Le grand écran assemble. Cela réutilise la création par dimensions et la revue des mesures.
- **Fichiers** : `src/app/phone.ts`, `src/app/kbroom.ts`.

### DP8. L'artisan doit avoir un compte sur invitation

**Important · M · déduit du code**

- **Ce qu'on voit** : le partage passe par un e-mail et un compte. Une adresse sans compte ne peut être ajoutée que par un administrateur (README, `api/share.ts`).
- **Pourquoi** : un électricien appelé pour trois jours ne créera pas de compte. Sans lui, dates et avancement restent la saisie d'une seule personne. Houzz Pro donne aux sous-traitants un tableau de bord ; Obat est leur propre outil.
- **Recommandation** : un lien par artisan, limité à sa tâche, qui expire et se révoque. Voir l'idée 3.
- **Fichiers** : `api/share.ts`, `src/account/gate.ts`, `supabase/migrations/`.

### DP9. Bouton principal du métré décalé de 308 px

**Confort · S · vu en vrai** (1440 px, exemple et maison neuve)

- **Ce qu'on voit** : « Reporter dans le budget » commence à 32 px du bord, le reste de la page à 340 px. Il déborde à gauche et paraît cassé.
- **Pourquoi** : c'est l'action principale de la page la plus originale de l'application.
- **Recommandation** : lui rendre les mêmes marges que les autres blocs. Cause mesurée : le bouton est en `inline-block`, donc les marges automatiques qui centrent la page ne s'appliquent pas. `display:block` suffit.
- **Fichiers** : `src/styles.css:189` et `:860-861`, `src/app/qty.ts:208`.

![Bouton décalé](captures/designer-produit/09-report-metre.png)

### DP10. Le métré, meilleur atout, est caché

**Confort · S · vu en vrai**

- **Ce qu'on voit** : il faut ouvrir Budget puis « Estimer d'après les quantités de la maquette », sous le tableau. Les cinq premiers pas n'en parlent pas. Une maison dessinée affiche « 0 € » partout.
- **Pourquoi** : « combien ça va coûter ? » est la première question d'un propriétaire. Ma Réno sait y répondre dès la troisième pièce.
- **Recommandation** : une fois les intentions confirmées (DP4), annoncer « Première estimation : de 9 000 à 13 000 € » dans le Budget vide et sur la fiche Maison. Toujours une fourchette. Dire « plan » plutôt que « maquette ».
- **Fichiers** : `src/app/wide.ts:36`, `src/app/steps.ts`, `src/app/panels.ts:244`.

### DP11. Aucun meuble pour vérifier qu'une pièce fonctionne

**Confort · M · vu en vrai et code**

- **Ce qu'on voit** : on pose sanitaires et appareils, mais ni lit, ni table, ni canapé.
- **Pourquoi** : « le lit de 160 passe-t-il avec la porte ? » décide d'une cloison. Magicplan, Planner 5D, Floorplanner et Homestyler proposent tous des objets à poser.
- **Recommandation** : douze gabarits à plat, aux dimensions courantes, avec la zone de passage. Pas de catalogue, pas de décoration.
- **Fichiers** : `src/app/items.ts`, `src/app/tools.ts`.

### DP12. L'import de plan ne dit pas que la détection existe

**Confort · S · vu en vrai et code**

- **Ce qu'on voit** : sans compte, l'écran « Partir d'un plan existant » parle seulement de retracer les pièces. Dans le code, la détection par IA apparaît une fois connecté.
- **Pourquoi** : c'est une fonction que Planner 5D fait payer, et la personne ne sait pas qu'elle existe.
- **Recommandation** : une ligne : « Avec un compte, les pièces peuvent être repérées automatiquement. »
- **Fichiers** : `src/app/calque.ts:120-140`.

### DP13. Pas d'export vers l'agenda

**Confort · S · déduit du code** (aucun fichier agenda dans `src/` ni `api/`)

- **Pourquoi** : la date où l'artisan vient doit être dans l'agenda de la famille.
- **Recommandation** : « Ajouter à mon agenda » sur chaque tâche et chaque échéance (fichier .ics), puis un abonnement avec un compte.
- **Fichiers** : `src/app/wide.ts`, `src/app/panels.ts`, `src/app/pay.ts`.

### DP14. Pas de recherche ni de menu de commandes

**Excellence · M · vu en vrai** (Ctrl+K sans effet)

- **Pourquoi** : 16 tâches, 16 pièces et des dizaines d'actions justifient un accès direct. C'est la signature de Linear.
- **Recommandation** : Ctrl+K ou ⌘K : « cuisine », « Élec Moreau », « nouvelle dépense », « imprimer ». Le même champ, en tête du menu « Plus », sert au téléphone.
- **Fichiers** : `src/app/hmenu.ts`, `src/app/nav.ts`.

### DP15. La 3D ne garde pas la mémoire des murs ouverts

**Excellence · M · déduit du code** (les photos sont rangées dans les tâches, sans pièce ni mur)

- **Pourquoi** : Ma Réno connaît déjà le tracé des câbles et des tuyaux. Il manque la preuve : la photo du mur avant fermeture.
- **Recommandation** : voir l'idée 4.
- **Fichiers** : `src/app/phone.ts:246`, `src/app/walk.ts`.

## Constats des passes précédentes croisés en chemin

Relevé partiel, limité à ce rôle. Le fil de fusion fait la vérification complète.

| Constat | Ce que nous avons vu |
|---|---|
| P9, tâche vide | Corrigé : « Tâche vide retirée » en quittant la page |
| P10, deux enveloppes | Corrigé sur une maison neuve : un seul champ |
| P2, paiement à solder | « Marquer payé » présent sur chaque ligne en retard (non rejoué) |
| P11, dossier sans données | Toujours là : « Détecté d'après l'emplacement » sans adresse, réponses « Non » déjà remplies. La planche, elle, précise honnêtement « Toiture schématique […] à relever sur place » |
| P15, retards par tâche | Toujours là : « 2 tâches en retard sur le planning », sans dire lesquelles |

## Cinq idées de rupture

Elles s'appuient toutes sur ce que Ma Réno est seul à savoir : le plan, les réseaux, les quantités et le calendrier de la même maison. Les maquettes sont interactives, sauf la deuxième.

### 1. Le planning domino · effort M

Un retard se saisit, l'application montre la nouvelle fin, les artisans à prévenir et les paiements qui bougent. On accepte ou on refuse. [Maquette](designer-produit-idee-1-planning-domino.html)

![Idée 1](designer-produit-idee-1-planning-domino.png)

### 2. Le devis relu avec votre plan · effort L

On dépose un devis PDF. Chaque ligne est rapprochée du métré : « 520 m² de murs, votre plan en donne 456 ». Des services d'analyse de devis existent déjà et comparent les prix au marché. Celui que nous avons consulté ne dit pas comparer les quantités à la maison. Risque : une mauvaise lecture accuserait l'artisan à tort. D'où un ton de question et la ligne d'origine toujours visible. [Maquette](designer-produit-idee-2-devis-contre-metre.html)

![Idée 2](designer-produit-idee-2-devis-contre-metre.png)

### 3. Le lien de l'artisan, sans compte · effort M

Ses dates, ses pièces, ses points à poser, qui passe avant et après. Il confirme en un geste. Risque : la confidentialité, donc un lien limité à une tâche, qui expire et se révoque. [Maquette](designer-produit-idee-3-lien-artisan.html)

![Idée 3](designer-produit-idee-3-lien-artisan.png)

### 4. Ce qu'il y a dans les murs · effort L

Avant le placo, une photo par mur, calée sur le plan. Des années après : « puis-je percer ici ? ». C'est la raison de garder Ma Réno une fois les travaux finis. Risque : la sécurité. Toujours afficher la marge, la source et le rappel du détecteur. [Maquette](designer-produit-idee-4-dans-les-murs.html)

![Idée 4](designer-produit-idee-4-dans-les-murs.png)

### 5. Et si… ? · effort M

Confier la peinture, reporter les combles, poser le parquet soi-même : marge, date de fin, week-ends et aides se recalculent ensemble, sans toucher au projet. Le choix « Artisan / Moi » en est déjà la moitié. [Maquette](designer-produit-idee-5-et-si.html)

![Idée 5](designer-produit-idee-5-et-si.png)

## Ordre conseillé

| Étape | Contenu | Note produit attendue |
|---|---|---|
| 1 | DP1, DP4, DP9, DP10, DP12 : des chiffres et des dates justes dès la première heure | 8,3 |
| 2 | DP2, DP3, DP5, DP13, idée 1 : le planning devient une force | 8,8 |
| 3 | DP6, DP8, idée 3 : le chantier vit au téléphone, avec les artisans | 9,2 |
| 4 | DP7, DP11, DP14, idées 2, 4 et 5 | 9,5 et plus |

Les notes attendues sont une estimation, pas une mesure.

**À ne pas faire** : un catalogue de meubles, du rendu photoréaliste, de la facturation d'artisan. Homestyler, Floorplanner, Obat et Tolteck y sont loin devant, et ce n'est pas le métier de Ma Réno.

## Ce qui est excellent et doit rester

- Le passage du plan au métré, puis au budget.
- « Aujourd'hui / Après travaux », compris par tous et utile à la mairie.
- L'électricité et la plomberie en 3D.
- Le verdict de mairie expliqué et le cerfa prérempli.
- Une phrase de titre qui répond à la question (« 11 970 € encore libres »).
- L'essai immédiat, sans compte, avec une maison d'exemple crédible.

## Sources

- Magicplan : [App Store](https://apps.apple.com/app/id427424432), [avis Contractor Tool Stack](https://contractortoolstack.com/software/magicplan/), [site](https://magicplan.app/fr/solution)
- Planner 5D : [import d'un plan](https://support.planner5d.com/en/articles/14434484-how-to-upload-a-floor-plan), [App Store](https://apps.apple.com/app/planner-5d-room-house-design/id606173978)
- Floorplanner : [offre personnelle](https://floorplanner.com/personal), [accueil](https://floorplanner.com/)
- Homestyler : [comparatif de l'éditeur](https://www.homestyler.com/solution/whyhomestyler_floorplanner)
- Houzz Pro : [gestion de projet](https://pro.houzz.com/for-pros/feature-project-management), [App Store](https://apps.apple.com/us/app/id1488002482)
- Obat : [planning](https://www.obat.fr/planning-chantier/), [suivi](https://www.obat.fr/suivi-chantier/), [mobile](https://www.obat.fr/mobile/)
- Tolteck : [avis Tool Advisor](https://tool-advisor.fr/logiciel-facturation/comparatif/tolteck/) (site affilié)
- Cedreo : [permis de construire](https://cedreo.com/fr/logiciel-permis-de-construire/), [fonctionnalités](https://cedreo.com/fr/fonctionnalites/)
- Analyse de devis : [Vérifier mon devis](https://www.verifiermondevis.fr/comparer-devis-travaux)
- Linear : [menu de commandes](https://linear.app/changelog/2019-12-18-new-command-menu) · Notion : [dépendances](https://www.notion.com/help/tasks-and-dependencies) · Things : [fonctions](https://culturedcode.com/things/features/) · Figma : non consulté, d'après notre connaissance
