# Architecture

## Vue d'ensemble

Application web monopage construite avec **Vite** et **TypeScript**, sans framework d'interface : chaque panneau est rendu par des gabarits HTML, le plan en SVG et la maquette en **three.js**.

```
index.html            structure de la page (en-tête, scène, panneau)
src/main.ts           point d'entrée : styles, modules, service worker
src/styles.css        styles (police Archivo hébergée avec l'app)
src/platform/         services : base de données (locale ou Supabase), fichiers, IA, pdf.js
src/account/          connexion, choix de la maison, invitations, membres
api/                  fonctions serveur Vercel (détection de plan)
supabase/migrations/  schéma et règles d'accès de la base
src/app/              l'application, par domaine
tests/                tests des règles métier (Vitest)
public/               icônes de l'application
```

### `src/app` : modules par domaine

| Module | Rôle |
|---|---|
| `ref` | Référentiels : types de pièces, états, lots, étiquettes |
| `state` | État de l'application (`S`), données (`C`), utilitaires de formatage. Un élément a deux faces, avant et après travaux : la valeur d'avant est la base, `ap` garde seulement ce qui change après (`brut` = le document enregistré, `vue` = l'élément lu selon la phase affichée, `ranger` = où va un changement). Un changement fait avant suit dans l'après, jamais l'inverse. `ne` : pièce née d'un partage après travaux ; `nul` : pièce réunie à une autre après travaux |
| `save` | Enregistrement, annulation, abonnement aux données |
| `derive` | Valeurs calculées : avancement des pièces, couleurs |
| `plan` | Éditeur de plan : grille, aimantation, zoom, navigation clavier |
| `openings` | Portes et fenêtres, cotes gauche / droite ; teintes RAL (`OCOL`) de la menuiserie (`o.col`, par défaut selon le matériau) et des volets (`o.colV`), petits bois (`o.pb`) ; rendu 3D détaillé (`opMesh` : dormant en tableau près du nu extérieur, vantaux, vitrage, appui, volets battants / persiennes ouverts contre la façade, coffre et coulisses des volets roulants, porte d'entrée à panneaux, porte de garage à lames) |
| `elec` | Électricité : catalogue, circuits, tableau, contrôles, matériel |
| `plomb` | Plomberie : catalogue, diamètres, débits, évacuations, matériel |
| `walls` | Murs tracés trait par trait (cloisons, murs porteurs) : accroche, rendu plan, fiche |
| `items` | Éléments posés dans les pièces (escaliers) : sens de montée, accroche aux murs, arrivée au niveau du dessus, fiche |
| `struct` | Structure : poutres (IPN, IPE, HEB, bois, béton) et poteaux, IPN au-dessus d'une ouverture dans un mur porteur, rendu plan et 3D, fiche |
| `rules` | Règles de pose : galandage en mur porteur signalé (IPN sur la porte et sa poche), poutre appuyée sur porteur / façade / poteaux, porte d'entrée et de garage en façade, verrière à l'intérieur, type d'un mur verrouillé par ce qu'il porte, vérification de ce qui est déjà posé (fiche du plan, repères au plan) |
| `thick` | Épaisseur réelle des murs : façades vers l'extérieur depuis le bord des pièces (épaisseur par niveau), murs intérieurs centrés, murs tracés avec leur épaisseur ; contour net des pièces (surfaces et cotes aux faces), contour extérieur, baies dans l'épaisseur ; utilisé par le plan, la 3D et le PDF Enveloppe de façades (`level.shell`) : les façades la suivent au lieu des pièces ; un côté de pièce qui donne sur le vide de l'enveloppe est une cloison. |
| `shell` | Enveloppe de façades d'un niveau : figée d'après les pièces avant une suppression (la façade ne bouge plus), reprise du niveau du dessous ou rectangle saisi pour partir d'un niveau vide, « Faire suivre les façades aux pièces » pour l'effacer. `shellRooms` fait une pièce de chaque contour vide (« Une seule pièce », ou « Combles » posée d'office sur un niveau de combles). |
| `surfaces` | Surfaces réglementaires indicatives : habitable (CCH R156-1) et de plancher (C. urb. R111-22) par pièce, niveau et maison ; hauteur sous plafond et rampants par pièce (limite des 1,80 m), combles aménagés / aménageables / non aménageables, escaliers et trémies, sous-sols, garages Pièces sous la toiture : hauteurs, surfaces de plus de 1,80 m (échantillonnage), plafond réel (`roofCeilArea`) et part hors toiture (`roofOut`) calculés d'après le toit. |
| `print` | Plans en PDF vectoriel (jsPDF + svg2pdf, chargés à la demande) : une planche A3/A4 par niveau à l'échelle 1:50/1:100, murs hachurés ou pochés, ouvertures, chaînes de cotes, surfaces, structure, Nord, échelle graphique, légende et cartouche ; plan de situation (Plan IGN 1:5000 et 1:25000) et plan de masse (parcelle, bâti voisin, voies, distances aux limites, emprise, altitude NGF approchée), planches de façades et coupe A-A (trait de coupe reporté sur les plans) ; fiche de réglages (Ctrl+P sur le plan) |
| `pay` | Devis et paiements rattachés aux tâches (t.dv, t.pay) : comparaison, devis retenu qui fixe le budget prévu et l'artisan, échéancier (type 30/40/30), paiements cochés qui donnent « déjà payé » ; dans le Budget : prochains paiements, retards, bilan par artisan, devis à départager, rattachement des anciens devis (meta.devis) ; pièces jointes (PDF, photos allégées) sur devis et paiements, rangées dans l'espace de fichiers de la maison (bucket assets, ou stockage du navigateur en local) |
| `travaux`, `travaux-lib`, `travaux-pages`, `travaux-fiches`, `travaux-outils`, `budget-vue` | Onglets Travaux et Budget sur ordinateur (refonte, étape 4) : une liste à gauche, une seule fiche à droite. `travaux` est la porte légère du démarrage ; le reste se charge à la première ouverture. `E` (travaux-outils) garde l'état de l'écran, jamais enregistré : rubriques dépliées, saisie en cours, lignes cochées gardées à leur place |
| `artisans` | Artisans déduits des tâches et des devis, plus ceux notés dans la fiche de la maison (`meta.arts` : nom, métier, téléphone). Un devis compte chez celui qui l'a remis, pas chez celui à qui la tâche est confiée |
| `guides` | Outil Cote (K) : cotes posées entre deux points accrochés, décalables (level.dims), sélectionnables ; outil Mètre (T) : mesurer, tracer des repères (ligne parallèle à un mur, ou point à distance d'un point), distance tapée au clavier ; repères par niveau (level.guides) qui servent d'accroches aux murs, poutres, poteaux, pièces, portes et fenêtres (repères, leurs croisements et ceux avec les murs) |
| `select` | Sélection par cadre (outil Sélection, à la souris) : vers la droite ce qui est dedans, vers la gauche ce qui est touché, Maj pour ajouter ; pièces, murs, ouvertures, escaliers et structure, repères, cotes ; suppression groupée (une annulation) |
| `phase` | Existant / projet : statut des ouvertures (conservée, à reprendre, à remplacer, à supprimer, à créer), des murs tracés et des côtés de pièces (conservé, à démolir, à construire : un côté devient un mur tracé ; masqué, il ne fait plus de mur dans `wallModel`) et de la structure (en place, à déposer, à poser) ; pièces (conservée, à démolir, à créer : `roomsOf` suit le mode) ; mode du plan (Existant : sans ce qui est à créer ; Projet : sans ce qui est supprimé, jaune = à supprimer, rouge = à créer) ; `opens` et `wallsOf` suivent le mode, donc la 3D et le PDF aussi ; en projet, supprimer un élément existant le marque « à supprimer » |
| `display` | Affichage du plan : chaque type de détail (noms, couleurs des pièces, cotes, repères, poutres et poteaux, couleurs des travaux, alertes) peut être masqué (réglage gardé sur l'appareil) ; masqué, il n'accroche plus et ne se sélectionne plus ; l'outil qui le crée le réaffiche le temps de s'en servir |
| `wf` | Suivi d'avancement (comme un ticket) : tout élément avec des travaux (statut autre que conservé) avance dans les étapes de son type (portes et fenêtres, murs, poutres et poteaux ; réglables dans « Étapes du suivi », `meta.wf`), avec drapeau bloqué et historique (qui, quand) ; pastilles sur le plan ; tableau en colonnes dans le Planning |
| `dossier` | Onglet Dossier : surfaces de plancher et emprise existantes / créées / supprimées (pièces « à créer » ou « à démolir », via `withPhase`), ouvertures de façade qui changent, questions (zone U du PLU, secteur protégé, vue depuis la rue, toiture, terrain) ; verdict rien / déclaration préalable / permis (+ architecte au-delà de 150 m²) ; bordereau DPC avec l'état de chaque pièce ; planches numérotées DPC1, DPC2 et DPC4 avant / après (`dossierPages` dans `print`) |
| `cerfa` | Cerfa 16702*03 prérempli : le PDF officiel à champs (`public/cerfa`) est rempli avec pdf-lib sans être aplati (déclarant saisi dans l'onglet Dossier et gardé dans `meta.dp.decl`, terrain et parcelles du cadastre, description générée, niveaux, emprise, tableau des surfaces ligne Logement, périmètres protégés, rubrique 5 à « non », cases du bordereau) |
| `photos` | Photos DPC7 (près) et DPC8 (loin) : import avec lecture EXIF (GPS, boussole, date) avant réduction, point de vue placé ou corrigé sur une carte (glisser pour l'orienter), gardé dans `meta.dp.photos`, reporté en cône sur les planches DPC1 et DPC2, planches photo du dossier |
| `insert` | DPC6, insertion paysagère : la maquette en état projeté est construite par `build3` dans une scène three.js à part (la vue 3D de l'app n'est pas touchée) et rendue depuis le point de vue d'une photo DPC8 ou DPC7 (position et cap de la carte, hauteur des yeux, focale EXIF 35 mm ou 26 mm). Calage en glissant sur l'image ou par curseurs (`meta.dp.ins`) ; montage JPEG recalculé pour la planche du PDF |
| `aspect` | DPC5, aspect extérieur : la maquette rendue en 3D dans la scène à part d'`insert` (`buildModel(ph, lawn)`), état existant et état projeté sous la même caméra (boîte réunissant les deux états), deux vues en 3/4 partant de la façade la plus modifiée, réglables sur 8 directions. Facultative, activée dans `meta.dp.asp` ; planche 2 × 2 dans le PDF du dossier |
| `roof` | Toiture : « pans de toit » (`meta.roof.secs`, rectangles avec forme, sens, pente, débord, couverture, état). Sans pans dessinés, `autoSecs()` les déduit de la maison (toit du dernier niveau habité + un toit par annexe). `roofGeom()` assemble les pans (hauteur de pose `baseZ` = haut du niveau dessous, appentis adossés détectés) ; `ROOFLIVE` sert pendant un glisser. Fenêtres de toit rattachées à un pan (`r`, `pan`). Combles calculés : sur un niveau de combles, `underRoof(r)` vaut vrai et `roofCeil(r, x, y)` donne la hauteur libre sous le toit (plafond plat éventuel `r.plafH`) ; le toit repose alors sur le plancher des combles + muret (`r.lo`) ; `roofIso` trace les lignes des 1,80 m ; `roofGeomC` mémorise la géométrie. |
| `roofui` | Plan de toiture dans l'onglet Plan (bouton « Toit » au-dessus des niveaux) : dessin des pans (`roofEdSvg`), tracé, déplacement et poignées aimantées aux murs, fenêtres de toit, panneau de réglages (`vRoofEd`). `roofTop` dessine le plan de toiture imprimé (DPC4). Bouton « Créer les combles » quand le toit laisse assez de hauteur et qu'aucun niveau de combles n'existe. Cotes sur le plan de toiture (dimensions des pans, position de la fenêtre sélectionnée en vraie grandeur : égout, faîtage, rives) et Mètre du toit (longueur en plan et le long de la pente). Fenêtres de toit aux tailles du commerce ou sur mesure (`sz: 'sur'`, `cw` / `ch`), placées au centimètre depuis le panneau (`winPos` / `winMove` dans `roof`). |
| `panneau-toit` | Panneau « Toiture », chargé avec la toiture : une seule liste qui s'ouvre sur place (parties de la maison, toits, fenêtres de toit), un choix par ligne, une couleur par rubrique, chaque curseur avec sa valeur exacte. `meta.roof.ok` : toits marqués « Réglé ». |
| `toit-parties` | Parties de la maison trouvées sur le plan (corps principal, avancées, annexes plus basses) et toit de chacune : le sien, le toit 1, ou aucun (`choisirToit`). Numéro et couleur des toits, façon dont ils se rejoignent, alertes avec leur correction (`soucis`). Un toit qui suit la maison couvre aussi les annexes de son champ `avec` (une pièce de chacune). |
| `couverture`, `toit-relief`, `rendu-3d` | Couvertures en vrai relief : une description par matériau sert aux tuiles en volume, au motif à plat et aux échantillons. `toit-relief` choisit l'un ou l'autre quand la vue s'arrête (distance, appareil lent) ; `rendu-3d` garde les textures calculées propres à chaque rendu WebGL |
| `objets-3d` | Sanitaires, électroménager, chauffage et appareillage électrique de la vue 3D, une surface par matière, instanciés |
| `toit-vue`, `toit-3d` | Toits en couleur, numéros et flèches sur le plan, coupe du toit ; vignette 3D de la toiture, son bouton échange le plan et la 3D, et échantillons de couverture. `maquette-apart` construit la maquette hors de la vue 3D (vignette, photomontage). |
| `notice` | DPC11, notice des matériaux et modalités d'exécution (secteur protégé) : menuiseries de façade à créer ou remplacer regroupées par type depuis la maquette (façades via `opSides` d'elev.ts ; matériau, vitrage, volets écrits sur les ouvertures), teinte RAL et détails, postes façades / toiture / zinguerie / clôture / extension / baies supprimées, phrases types d'exécution. `meta.dp.notice` ; PDF A4 jsPDF, ajouté aussi en fin du PDF du dossier |
| `derog` | DPC8-1, note de dérogation au PLU pour la performance énergétique (art. L.152-5, R.152-5-1) : demandée si la question « Isolez-vous en dépassant une règle du PLU ? » (`meta.dp.derog`) est à oui ; isolation des façades ou de la toiture par l'extérieur, protection solaire en saillie, avec épaisseur (30 cm au plus), façades et règles dépassées (`meta.dp.dgn`), justification générée modifiable ; PDF A4 jsPDF, joint au PDF du dossier, case P4LC1 du cerfa. |
| `facade` | Finition des façades (`meta.fac` : matériau et teinte, existant et après travaux) : enduit, enduit à la chaux, pierre apparente, moellons, brique, bardage vertical ou à clin, isolation par l'extérieur ; peau texturée (canvas ; moellons et pierre de taille calculés pixel par pixel — pierres irrégulières en assises, joints de chaux — avec carte de relief) posée sur la face extérieure des façades et des pignons en 3D, découpée aux ouvertures ; un changement d'aspect déclenche la déclaration préalable, passe dans la description du cerfa et la ligne Façades de la notice. Réglage dans le panneau du plan (La maison). |
| `tex` | Textures de matériaux calculées pixel par pixel, couleur + carte de relief, motifs qui se raccordent : enduits (grain, nuages de la chaux), brique, bardage vertical et à clin ; couvertures (ardoise, tuile plate, tuiles canal et mécaniques, zinc, bac acier, chaume, végétalisée, membrane). Sols et murs intérieurs : lames (parquet, plancher, stratifié, lambris), carreaux (grand format, 30 × 30, faïence, métro, dallage pierre), carreaux de ciment, tomettes hexagonales, béton ciré, moquette, vinyle, peinture, chaux, papier peint ; plafond à solives apparentes. Utilisé par `facade`, `finish` et `scene3d` (roofTex). |
| `finish` | Finitions intérieures de chaque pièce (`sol`, `solT`, `solP`, `solTP`, `mur`, `murT`, `murP`, `murTP`, `pla`, `plaT`, `plaP`, `plaTP` pour le plafond) : catalogue et teintes, sol déduit du texte « Sol actuel » s'il n'est pas choisi, bloc « Sol et murs » du panneau de la pièce, matériaux 3D (`finMat`) ; en 3D (`finRoom` dans scene3d), sol texturé sur le contour net et parement sur la face intérieure des murs, découpé aux baies, plafond à une seule face tournée vers le bas qui suit `ceilAt` (rampants, dessous de toit, plafond plat posé), découpé en cellules de 25 cm quand il n'est pas plat ; en vue normale. |
| `walk` | Visite à hauteur d'yeux (`S.walk = {rid}`) : caméra à 1,60 m sur le seuil d'une porte de la pièce, tournée vers son centre (celle qui voit le plus loin ; centre de la pièce s'il n'y a pas de porte) ; glisser pour regarder, toucher le sol pour y aller (arrêt à 45 cm), molette / flèches / ZQSD pour avancer, champ de vision réglable de 40° à 110° (boutons − / +, pincer à deux doigts, Ctrl + molette, touches − / +, retenu dans localStorage `walkFov`), murs bloquants (rayons à 1,10 m et 0,50 m), portes franchissables, Échap pour sortir. Éclairage : lumière du jour (une RectAreaLight douce sur chaque fenêtre extérieure de la pièce courante, vitrages lumineux, soleil renforcé dont les taches passent par les fenêtres ; sous les fenêtres de toit : RectAreaLight orientée selon le pan et tache de soleil projetée au sol, découpée à la pièce), plafonnier doux dans la pièce courante, lumière d'ambiance réduite ; plafond blanc, murs peints et sol béton par défaut quand rien n'est choisi ; parement des murs monté jusqu'au plafond (rampants, pignons). Barre `walkBar` (liste des pièces par niveau `data-walkr`, `data-walkx` Quitter). Entrées : bouton « Visite » de la barre 3D et « Visiter… » des panneaux de pièce (`data-walk`). |
| `align` | Alignement pendant un déplacement au plan : portes et fenêtres (le long du mur), escaliers, poteaux et poutres (élément entier ou un bout) posent leur centre ou un bord sur un repère du Mètre ou un bout de cote, axe par axe (tolérance 12 px), avant le calage aux murs ; ligne pointillée d'alignement. Seuls les repères et cotes affichés comptent. Les fenêtres de toit font de même sur les cotes du plan de toiture (`roofui`, `dr.al`). |
| `urba` | Règles d'urbanisme du terrain lues sur le Géoportail de l'urbanisme (API Carto IGN `apicarto.ign.fr/api/gpu`, sans clé) à l'emplacement de la maison : document (PLU, PLUi, PSMV, carte communale, RNU), zone, servitudes AC1 / AC2 / AC4. Gardé dans `meta.dp.urba`, sert de réponse par défaut aux questions zone U et secteur protégé (une réponse à la main reste prioritaire) et coche les périmètres du cerfa |
| `sx` | Listes déroulantes maison : chaque `<select>` reste dans la page (caché, il garde valeur et gestionnaires `change`), un bouton au même style ouvre la liste |
| `qty` | Quantités (métré) par pièce : sol, murs (ouvertures déduites, hauteur réelle sous rampants), plafond (surface inclinée), plinthes, périmètre, menuiseries, points électriques et sanitaires ; façades et toiture ; postes chiffrés cochés selon l'état de la pièce, prix unitaires réglables (meta.qty), report au budget (une tâche par lot, marquée src: 'qty') et export CSV |
| `site` | Terrain : adresse (géocodage Géoplateforme IGN), parcelles (Parcellaire Express, WFS), bâti et voies (BD TOPO), gardés dans la maison (meta.site, coordonnées locales en mètres) ; placement de la maison (glisser, rotation = Nord des plans, calage sur le bâti existant), emprise au sol, distances aux limites, fond Plan IGN (WMTS) pour le plan de situation |
| `elev` | Façades (élévations des 4 côtés, menuiseries, toiture schématique à deux pans, parties enterrées) et coupe (planchers et murs coupés hachurés, cloisons pochées, baies, rampants, escalier en profil, pignons), altitudes relatives au RDC ; trait de coupe automatique le long de l'escalier |
| `rooms` | Fusion de deux pièces voisines en une seule (forme libre), retour au rectangle, pièce créée quand des murs se referment |
| `geom` | Géométrie des contours : surface, union de deux pièces, faces fermées d'un ensemble de murs, point d'étiquette |
| `scene3d` | Maquette 3D, réseaux en 3D, câblage (boîtes, navettes) ; couverture texturée selon la forme et la teinte (`roofTex`, canvas : ardoises, tuiles plates, canal, mécaniques, zinc, bac acier, chaume), gouttières et faîtage |
| `tools` | Barres d'outils du plan et de la 3D |
| `calque` | Import d'un plan existant, mise à l'échelle, détection |
| `frise` | Frise du planning |
| `panels` | Panneaux latéraux (maison, pièce, tâches, planning, budget) |
| `nav` | Navigation, événements, raccourcis |
| `onglets` | Trois onglets de l'ordinateur (Maison, Travaux, Budget) et leurs vues ; `choixVue` dessine le choix en haut de l'écran, `vueDe` retrouve la dernière vue ouverte. Les adresses ne changent pas |
| `menu-plan` | Fiche de droite du plan (`#fmenu`, dans `#sheet`), chargée au premier besoin : un en-tête, puis deux parties, « Dessin » (ses réglages) et « Travaux » (ce que rend `panels`, dans `#sc`). `#sheet[data-cote]` vaut `dessin`, `travaux` ou `deux` ; `partie()` change de partie ; les réglages rares sont sous « Plus de réglages » (`plus`). `menu.colonne()` pose la classe `colonne` sur `#app` quand la fiche flotte sur le quadrillage : sa place est toujours réservée, le plan ne bouge pas quand on choisit. Rien de choisi : la colonne disparaît ; ce qu'elle montrait est dans la fiche de la maison (clic sur son nom), « Murs et hauteurs » (menu des niveaux) et « Autres » |
| `avant-apres` | Avant et après travaux, chargé par `menu` : les deux images de la maison (`deuxMaisons()` rend le HTML, `monter()` les pose sur le plan et la 3D), les noms « À créer » et « À démolir » sur le plan, la fiche d'un élément à démolir, la question posée quand on supprime une pièce d'avant travaux. `V.apres` complète chaque `commit` fait en après : ouverture, mur, poutre ou escalier changé = l'ancien à démolir et le nouveau à créer |
| Calques de réseau | Pas de volet au repos : `reseauDock()` (`tools`) montre « Choisir », trois poses courantes et « Autres » (le reste, et la vue `{k:'reseau'}` des circuits ou débits, qui remplit la fiche de droite ; ce qu'on y ouvre y revient par `V.res`). Même fiche pour la toiture (`#toit3s` accueille la vignette 3D) et la 3D, où « Voir le chantier avancer » ouvre la frise (`film()`, `S.film`). |
| `bienvenue` | Page « Comment ça marche », à l'arrivée puis par le « ? » (chargée au premier besoin) |
| `phone`, `tel`, `tel-fiches`, `tel-maison` | Téléphone : `phone` au démarrage (onglets du bas, choix de l'écran), le reste chargé à part. `tel` : écrans Travaux et Budget, bouton +, fiches qui montent du bas ; `tel-fiches` : artisans, autorisations, pièce, formulaires ; `tel-maison` : barre Plan / 3D et niveaux |
| `brouillon-tache` | Tâche commencée puis laissée, gardée dans l'onglet du navigateur (`sessionStorage`) : lue par `travaux-lib` sur ordinateur et `tel-fiches` au téléphone. |
| `retour` | Geste retour du téléphone : une entrée d'historique par vue, × ferme toutes les fiches ouvertes |
| `recherche`, `recherche-moteur` | Recherche (Ctrl+K, loupe) : `recherche-moteur` classe les pièces, tâches, artisans, dépenses, écrans et actions, `recherche` affiche la fenêtre et exécute l'action choisie |
| `plafond` | Hauteur sous plafond et toiture pour les quantités et la 3D, sans charger les façades (`elev`) au démarrage |
| `boot` | Démarrage |

Ces modules proviennent du prototype mono-fichier, découpé automatiquement (analyse syntaxique des déclarations et des références) pour garantir un comportement identique. Ils portent encore `// @ts-nocheck` : le typage strict sera ajouté module par module, en commençant par les règles métier. Les variables mutables partagées entre modules sont regroupées dans `src/app/vars.ts`.

Chaque module exporte une fonction `init()`, appelée dans l'ordre par `main.ts` une fois tous les modules chargés.

### `src/platform` : services

L'application parle à une interface unique (`types.ts`) :

- `db` : collections et documents (`levels`, `rooms`, `tasks`, `openings`, `elec`, `circuits`, `plomb`, `walls`, `items`, `meta/house`) avec abonnement aux changements ;
- `assets` : fichiers (plans importés) ;
- `sample` : détection automatique de plan par IA (pas encore branchée hors de Claude).

L'implémentation actuelle (`local.ts`) enregistre tout dans **IndexedDB** et prévient les autres onglets par `BroadcastChannel`. L'étape 2 ajoutera une implémentation **Supabase** derrière la même interface, sans toucher aux modules de l'application.

### Comptes et synchronisation

Au démarrage, `account/gate.ts` décide du mode : maison en ligne ou appareil seul. L'application attend ce choix (`session.ready`) avant de charger.
En ligne, `platform/supabase.ts` expose la même interface que le stockage local :

- une table `docs` (maison, collection, id, JSON) ;
- une suppression est « douce » (`deleted`), pour que le temps réel reste filtré par maison ;
- une copie de chaque collection est gardée dans IndexedDB : ouverture immédiate et consultation hors ligne ;
- chaque onglet ignore l'écho de ses propres écritures (colonne `client`) ;
- une écriture refusée par les règles d'accès renvoie l'erreur `invalid_argument` et recharge la collection depuis le serveur ;
- les fichiers sont dans le stockage `assets/<maison>/<id>`, avec une copie locale.

Les droits sont vérifiés par la base (RLS), pas par l'interface : `supabase/migrations/0001_init.sql`.

## Performances 3D

Les murs, sols, câbles, tuyaux et coudes partagent quelques géométries unité, **instanciées par matériau** (`InstancedMesh`) : la maison d'exemple avec tous ses réseaux tient en environ 370 appels de dessin, contre plus de 3 300 dans le prototype. La sélection d'un câble ou d'une pièce retrouve l'élément par l'indice d'instance.

## Hors ligne

`vite-plugin-pwa` génère au build un service worker qui met en cache l'application (y compris pdf.js et la police). Les données vivent dans IndexedDB : tout fonctionne sans réseau.
