# Vérification des constats des passes précédentes (4e passe)

_23 décembre 2026 · commit audité : 13703f5 · rôle : coordinateur._

Sur les 16 constats P de la 3e passe : **9 corrigés, 3 partiels, 4 encore ouverts, 0 régression**. Côté 2e passe, N4 repasse en partiel (cas bloquant I1) et N20 reste partiel.

_Mis à jour après les rapports des auditeurs : P5, P6, P8 et N4 ont été nuancés, et I1 et I9 rejoués par le coordinateur._ `SUIVI.md` indique encore « à faire » pour P1 à P16 : il est à mettre à jour.

## Méthode

- Construction avec une adresse Supabase fictive (`VITE_SUPABASE_URL=https://base.exemple.invalid`) : aucune connexion possible à la production. Toute requête hors de `localhost` est bloquée.
- Parcours Playwright (Chromium, 3D par SwiftShader) : ordinateur 1440 × 900 en clair et en sombre, sept largeurs de 861 à 1280 px, iPad (gen 7) portrait, iPhone 13. Maison d'exemple et maison dessinée de zéro.
- Pour P1, la maison a été dessinée sur ordinateur, mesurée sur iPhone, puis rouverte sur ordinateur (même stockage recopié).
- Tests du dépôt : 102 tests unitaires sur 102 réussis ; 19 parcours e2e sur 20 au premier passage. L'échec (« créer deux pièces au clavier seul ») ne s'est pas reproduit en 4 relances isolées (voir C2).
- Aucune erreur console sur ces parcours.

## Constats P (3e passe)

| P | Constat | Statut | Source | Ce qu'on constate |
|---|---|---|---|---|
| P1 | Une mesure du téléphone peut faire disparaître une pièce | **corrigé** | vu en vrai | « 3,40 cm, vraiment ? […] Vous vouliez sans doute 3,40 m », bouton « Corriger en 3,40 m » ([capture](captures/verification/v4-01-tel-mesure-unite.png)). Si on garde 0,03 m, l'ordinateur refuse : « Séjour deviendrait trop petite », « Appliquer » désactivé ([capture](captures/verification/v4-02-ordi-mesure-refusee.png)). Reste une gêne : la fiche parle en mètres et le champ en centimètres. |
| P2 | Une dépense ne solde pas le paiement prévu | **corrigé** | vu en vrai | « Marquer payé » sur chaque ligne en retard : 6 → 5 retards, payé 36 900 → 39 380 € ([capture](captures/verification/v4-04-tel-depenses.png)). La proposition « Oui, le solder » est couverte par un test e2e réussi. |
| P3 | Budget de 3 250 € refusé | **corrigé** | vu en vrai | Le premier chantier à 3 250 € est accepté et arrive au planning. |
| P4 | Échap quitte Planning, Budget ou Dossier | **corrigé** | vu en vrai | Menu ⋯ et pastille d'enregistrement fermés par Échap sur les trois pages, sans changer d'onglet. Le focus entre bien dans les deux fenêtres. |
| P5 | Impossible de créer une pièce au clavier | **corrigé** | vu en vrai (test e2e) | « Pièce par dimensions », touche A ; plan nommé « Rez-de-chaussée, 6 pièces ». Limite : les pièces dessinées sur le plan ne sont pas atteignables au clavier (aucun élément focalisable dans le dessin), il faut passer par la liste du panneau ; portes, fenêtres et murs ne se posent pas au clavier (A3). |
| P6 | Barre du haut sous le panneau, 861 à 1080 px | **partiel** | mesuré | Aucun bouton coupé de 861 à 1180 px, en plan et en 3D ([capture](captures/verification/v4-31-1000-plan.png)). Mais le défaut s'est déplacé : « Affichage » passe sous la légende à 1194 px, « Cloison » et « Mur porteur » sous la liste des niveaux à 1194, 1280 et 1440 px (maison d'exemple, voir I9). La barre du bas touche le zoom à 1000 px (C1). |
| P7 | Fenêtres du plan en pavés noirs en sombre | **corrigé** | vu en vrai | Traits clairs, vitrages lisibles ([capture](captures/verification/v4-30-sombre-plan.png)). |
| P8 | Partage avec l'artisan | **partiel** | lu dans le code, puis rejoué par les personas avec une base simulée | Sur téléphone, l'artisan ne peut changer le statut d'aucune tâche (T1, bloquant).  Règle serveur écrite (`0008_artisan.sql`) et testée hors ligne, demande de compte en un clic, bouton Photo masqué pour l'artisan. Restent : la migration s'exécute à la main et rien ne dit qu'elle l'a été en production ; l'artisan ne peut toujours pas envoyer de photo ; pas d'invitation « en attente » : il faut partager à nouveau. |
| P9 | « Nouvelle tâche » écrit une tâche vide | **corrigé** | vu en vrai | Tâche abandonnée retirée, message « Tâche vide retirée · Annuler », 16 tâches avant et après ([capture](captures/verification/v4-20-planning.png)). |
| P10 | Deux champs d'enveloppe | **corrigé** | vu en vrai | Un seul champ, dans la carte. |
| P11 | Dossier : affirmations sans données | **ouvert** | vu en vrai | Sans adresse : « Détecté d'après l'emplacement de la maison ». Sans toiture dessinée : « 2 pans 40° · ardoise naturelle ». Réponses « Oui » et « Non » déjà remplies sans être signalées comme supposées ([capture](captures/verification/v4-13-dossier-questions.png)). |
| P12 | La surface d'une pièce change quand on dessine la voisine | **ouvert** | vu en vrai | Séjour : 9,4 m² seul, 9,3 m² avec la Cuisine, 9,1 m² avec la Chambre, sans explication. Mes maisons dit « environ 23 m² » pour 22,3 m² de pièces ([capture](captures/verification/v4-11-surface-piece.png), [Mes maisons](captures/verification/v4-15-mes-maisons.png)). |
| P13 | Noms accessibles | **corrigé** | mesuré | Le nom de la maison est annoncé, le lien retour s'appelle « Mes maisons ». |
| P14 | Téléphone : maison sans contenu qui disparaît | **ouvert** | vu en vrai | « Ma maison » ouverte, page rechargée : « Créez votre première maison pour commencer » ([capture](captures/verification/v4-06-tel-rechargement.png)). |
| P15 | Téléphone : retards non signalés par tâche | **ouvert** | vu en vrai | Le 23 décembre, « fin prévue 7 déc. » reste « En cours » sans marque ; seule une phrase plus bas dit « 2 tâches en retard sur le planning » ([capture](captures/verification/v4-03-tel-chantier.png)). |
| P16 | Finitions | **partiel** | vu en vrai | Faits : message de projet fermé par la bulle, messages en haut de la zone à 1000 px, plus d'« Annuler » sur la bascule Aujourd'hui / Après travaux, « Touchez ou survolez un lot », zone de toucher des ronds agrandie. Restent : bandeau de l'exemple plus étroit que la page au planning et environ 70 px de haut sur chaque écran du téléphone ; « À rénover » et « Prévu : Rénover » dans la même fiche de visite ; terminé en orange dans la carte d'avancement, gris dans la frise. |

## Constats N encore partiels

| N | Constat | Statut | Ce qu'on constate |
|---|---|---|---|
| N4 | Pièces superposées | **partiel** | Bien traité au tracé. Mais une pièce déplacée de 1 cm sur sa voisine, à la flèche ou à la souris, peut faire planter le plan. Rejoué : Séjour, Cuisine, Chambre, un appui sur Flèche haut, erreur « reading 'u' », la pastille dit « Enregistré », et après rechargement le plan et le panneau sont vides ([capture](captures/verification/v4-07-maison-bloquee.png)). Voir I1, bloquant. |
| N20 | Premières secondes en 3D et en visite | **partiel** | Pièce d'une seule fenêtre et sans porte : la visite s'ouvre toujours face à un angle de murs nus ([capture](captures/verification/v4-14-visite.png)). La préférence pour une fenêtre n'existe que si la pièce a une porte (`src/app/walk.ts`, `doorView` ; sinon `bestYaw`). Au téléphone, commandes, légende et frise couvrent la majeure partie de la 3D, déjà réduite à la moitié haute de l'écran ([capture](captures/verification/v4-05-tel-3d.png)). |

Les autres partiels de la 2e passe sont suivis par des constats P : N5 → P12, N6 → P16, N10 → P1, N11 → P8 (encore partiel), N19 → P4 et P5.

## Relevé en passant

| C | Gravité | Effort | Constat | Recommandation | Fichiers |
|---|---|---|---|---|---|
| C1 | Confort | S | À 1000 px, le bord du bouton « Plus » de la barre du bas passe sous le bloc de zoom ([capture](captures/verification/v4-31-1000-plan.png)). Vu en vrai. | Compter la largeur du zoom dans le repli de la barre du bas. | src/app/tools.ts, src/styles.css |
| C2 | Confort | S | Le test « créer deux pièces au clavier seul » échoue parfois quand la machine est chargée. Cause probable, déduite du code : la bulle « Quelle pièce est-ce ? » prend le focus 30 ms après son ouverture et l'enlève au bouton visé. | Donner le focus dès l'ouverture, ou attendre ce focus dans le test. | src/app/roomask.ts, e2e/clavier.spec.ts |
