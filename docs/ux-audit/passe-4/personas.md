# Passe 4 · Personas terrain

_Rôle 7 du panel (`AUDITEURS.md`). Commit audité : **13703f5**. 23 décembre 2026._

## En bref

| Persona | Note | Verdict |
|---|---|---|
| Karim et Léa, couple pressé, deux ordinateurs | **7 / 10** | Le travail à deux est rapide et direct, mais « Annuler » de l'un efface en silence le travail de l'autre. |
| Thierry, électricien, téléphone, 3G | **3,5 / 10** | Il ne peut pas faire la seule chose qu'on attend de lui : dire « c'est terminé ». Hors ligne, une dépense notée peut disparaître. |
| Sophie, maître d'œuvre, 5 chantiers | **5,5 / 10** | Chaque maison est très bien tenue ; il n'existe aucune vue sur l'ensemble. |

Constats : **3 bloquants, 7 importants, 5 de confort, 2 d'excellence.**

Trois priorités :

1. **T1** : rendre à l'artisan le statut des tâches sur téléphone.
2. **T2** : ne plus perdre ce qui est noté hors ligne.
3. **K1** : un « Annuler » qui ne touche que ses propres changements.

Ces défauts n'apparaissent qu'avec un compte et une maison partagée. Les passes 1 à 3 signalaient ce parcours comme « non testé en vrai » ; il l'est ici pour la première fois, sur une base simulée.

## Méthode et limites

- **Aucune connexion à la production.** Application construite avec `VITE_SUPABASE_URL=https://base.exemple.invalid` et une clé fictive. Un premier build normal avait été fait puis effacé : il n'a jamais été servi ni ouvert, donc aucune requête n'est partie.
- **Comptes et partage simulés sur la machine** : un PostgreSQL embarqué (PGlite) avec les vraies migrations 0001 à 0008 du dépôt (droits, rôles, garde de l'artisan), et des réponses qui imitent Supabase, temps réel compris. L'écran, le code de l'app et les règles SQL sont les vrais. L'authentification, l'envoi d'e-mails, `api/share` et le stockage des photos sont imités.
- La migration 0008 est appliquée ici. Rien ne dit qu'elle l'est en production.
- Appareils : ordinateurs 1440 × 900 et 1280 × 800 (Karim, Léa), iPhone 13 simulé (Thierry), 1440 × 900 (Sophie). Les gants et le soleil sont jugés par la taille des cibles et des textes, pas essayés physiquement.
- Les temps sont ceux du script : ils mesurent la machine, pas une personne.
- Données : maison d'exemple copiée sous des noms fictifs, dates décalées pour Sophie.
- **Vu en vrai** = rejoué dans le navigateur avec cette base simulée. **Déduit du code** = lu, non rejoué.
- `AUDITEURS.md` ne contient pas de persona de plus de 60 ans : rien à retirer.

---

## 1. Karim et Léa : 30 minutes le soir

**Objectif** : créer la maison, la partager, dessiner et planifier à deux.

| Étape | Ce qui se passe | Ressenti |
|---|---|---|
| Karim crée « Maison des Lilas » | Un nom, puis « Comment voulez-vous commencer ? » ([capture](captures/personas/kl-02-depart.png)) | Clair, une seule question. |
| Il trace trois pièces | Collées, nommées, surface totale annoncée ([capture](captures/personas/kl-04-trois.png)) | Plaisir immédiat. |
| Il invite Léa | Rôles expliqués, confirmation en vert ([capture](captures/personas/kl-06-partage-ok.png)) | Rassurant. « Artisan » est coché d'avance : il doit penser à changer. |
| Léa se connecte | « 0 maison à vous, 1 partagée avec vous » ; leur maison est en bas, sous « Nouvelle maison » et l'exemple ([capture](captures/personas/kl-07-lea-maisons.png)) | **Doute** : « Je dois en créer une ? » |
| Karim trace la salle de bain | Elle apparaît chez Léa moins de 0,7 s après le début du tracé ([capture](captures/personas/kl-09-lea-voit.png)) | « Ah oui, quand même ! » |
| Ils modifient la même tâche | La saisie en cours de Léa n'est ni coupée ni effacée ([capture](captures/personas/kl-13-frappe.png)) | Excellent. |
| Karim annule son dernier budget | La saisie de Léa disparaît aussi, sans message | **Abandon possible** : « Qui a effacé le peintre ? » |

**À un ami** : « On dessine ensemble en direct, c'est bluffant. Mais on s'appelle avant d'appuyer sur Annuler. »

**Note : 7 / 10.** Les 3 changements qui la leur feraient recommander :

1. « Annuler » limité à ses propres changements (K1).
2. Voir qui a changé quoi depuis la dernière visite (K3).
3. Leur maison en premier chez Léa, au même rang que chez Karim (K4).

## 2. Thierry : téléphone, gants, soleil, 3G

**Objectif** : ouvrir le lien reçu, voir ses tâches, en terminer une, noter une fourniture, consulter ses prises.

| Étape | Ce qui se passe | Ressenti |
|---|---|---|
| Il ouvre le lien de l'e-mail | « Bienvenue ! Commencez tout de suite » ; bouton orange « Visiter la maison d'exemple » ; « Se connecter » plus bas ([capture](captures/personas/th-01-lien-email.png)) | **Doute** : « C'est quelle maison ? » |
| Il se connecte | Il arrive bien dans la bonne maison ([capture](captures/personas/th-02-apres-connexion.png)) | Soulagé. |
| Il cherche ses tâches | Les 16 tâches de tous les corps de métier ([capture](captures/personas/th-03-taches.png)) | « Et les miennes ? » |
| Il appuie sur « Terminé » | **Rien.** Ni changement, ni message ([capture](captures/personas/th-05-terminee.png)) | **Abandon.** Il téléphone au client. |
| Il ouvre Dépenses | Toutes les sommes de tous les artisans, avec « Marquer payé » ([capture](captures/personas/th-06-depenses.png)) | Gêné. |
| Il note 37,50 € hors ligne | « Dépense notée », point vert ([capture](captures/personas/th-13-hors-ligne.png)) | Confiant, à tort. |
| Le téléphone recharge la page | La dépense a disparu ([capture](captures/personas/th-15-retour-reseau.png)) | « Plus jamais. » |
| Il cherche ses prises sur le plan | Pas de calque électricité ([capture](captures/personas/th-09-plan.png)) | « C'est pourtant mon métier. » |

En 3G simulée (1,6 Mbit/s, 300 ms de latence, processeur ralenti 4 fois) : environ 4,8 s jusqu'à l'écran de bienvenue (706 Ko), puis 1,9 s entre la connexion et le chantier. C'est acceptable.

**À un ami** : « C'est joli, mais je ne peux même pas dire que j'ai fini. Je continue par SMS. »

**Note : 3,5 / 10.** Les 3 changements qui la lui feraient recommander :

1. « Terminé » qui marche, en un appui (T1).
2. Une file d'attente qui survit à la coupure, photos comprises (T2, T7).
3. Un écran « Mes tâches » avec le plan électrique des pièces concernées (T4, T5).

## 3. Sophie : 5 chantiers d'un coup d'œil

**Objectif** : repérer ce qui dérape, puis envoyer un point à chaque client. Trois maisons lui appartiennent, une est partagée en co-propriétaire, une en artisan.

| Étape | Ce qui se passe | Ressenti |
|---|---|---|
| Elle ouvre « Mes maisons » | 5 cartes avec tâches et montants, mais aucun mot sur les retards ([capture](captures/personas/so-02-maisons-entier.png)) | **Doute** : deux chantiers ont des paiements en retard, rien ne le dit. |
| Elle fait le tour des budgets | 15 clics, 3 par maison, pour trouver 6 retards (14 070 €) et 10 retards (28 400 €) | Pénible chaque lundi. |
| Elle exporte le budget | Tableur propre, lisible par Excel en français ([capture](captures/personas/so-03-budget.png)) | Très bien. |
| Elle veut envoyer le planning | Aucun export ([capture](captures/personas/so-04-planning.png)). L'impression du navigateur donne 3 pages, avec les mois sur la première seulement ([capture](captures/personas/so-09-planning-imprime-2.png)) | **Abandon** : elle refait le planning dans son tableur. |
| Elle sort les plans | PDF A3 au 1:50, 6 planches, cartouche ([capture](captures/personas/so-05-plans-pdf.png)) | « Ça, je le donne tel quel. » |
| Elle décale une date chez Karim | Le champ accepte, puis rien n'est enregistré ([capture](captures/personas/so-08-date-artisan.png)) | **Doute grave** : elle croit avoir replanifié. |

**À une consœur** : « Pour une maison, c'est ce que j'ai vu de mieux. Pour cinq, je garde mon tableur à côté. »

**Note : 5,5 / 10.** Les 3 changements qui la lui feraient recommander :

1. Un tableau de bord : retards, paiements et prochaine échéance par maison (S1).
2. Un planning et un point d'avancement en PDF à envoyer au client (S2).
3. Un vrai rôle « maître d'œuvre » : il planifie, sans toucher au plan ni aux paiements (S3).

---

## Constats

Gravité et effort comme dans la passe 3 (S : moins de 2 jours, M : 3 à 8 jours, L : plus de 2 semaines).

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| T1 | Bloquant | S | Sur téléphone, l'artisan ne peut changer le statut d'aucune tâche | Vu en vrai, cause dans le code |
| T2 | Bloquant | M | Ce qui est noté hors ligne disparaît si la page se recharge | Vu en vrai, cause dans le code |
| K1 | Bloquant | M | « Annuler » efface aussi le travail de l'autre personne | Vu en vrai, cause dans le code |
| K2 | Important | S | « Terminé » sur ordinateur déclare la tâche entièrement payée | Vu en vrai, cause dans le code |
| S1 | Important | M | Aucune vue d'ensemble des retards sur plusieurs maisons | Vu en vrai |
| S2 | Important | M | Le planning ne s'exporte pas | Vu en vrai |
| S3 | Important | S puis M | Dates et durée semblent modifiables pour l'artisan, rien n'est enregistré | Vu en vrai, cause dans le code |
| T3 | Important | S | Le lien de l'e-mail ouvre l'accueil général, pas l'invitation | Vu en vrai, cause dans le code |
| T4 | Important | M | L'artisan voit et peut solder les paiements des autres artisans | Vu en vrai |
| T5 | Important | M | Pas de plan électrique ni de plomberie sur téléphone | Vu en vrai |
| K3 | Confort | M | On ne sait pas qui a changé quoi | Vu en vrai |
| K4 | Confort | S | La maison partagée arrive en bas de « Mes maisons » | Vu en vrai |
| T6 | Confort | S | Petites cases à cocher, montants collés au bouton, bandeau permanent | Vu en vrai, cibles mesurées |
| T7 | Confort | M | Photo prise hors ligne : perdue, à reprendre | Vu en vrai |
| T8 | Confort | S | Retards non signalés tâche par tâche (P15 de la passe 3, toujours ouvert) | Vu en vrai |
| K5 | Excellence | S | Montrer la présence de l'autre | Proposition |
| S4 | Excellence | M | Le point du lundi, prêt à envoyer | Proposition |

### T1. Sur téléphone, l'artisan ne peut changer le statut d'aucune tâche

**Bloquant · S.** Le bandeau annonce « vous mettez à jour l'avancement des tâches », mais les cases à cocher et les boutons À faire / En cours / Terminé sont désactivés. Ils ont la même apparence que des boutons actifs. Après l'appui, la base contient toujours « en cours ». Sur ordinateur, le même compte y arrive et la base l'accepte.

![Terminé sans effet](captures/personas/th-05-terminee.png)

- **Pourquoi** : c'est la promesse centrale du rôle Artisan, sur son appareil. Le suivi (N11) le donnait pour fait.
- **Cause** : `roStr()` désactive tout quand `S.ro` est vrai, ce qui est aussi le cas de l'artisan ; les gestionnaires de clic, eux, l'autorisent.
- **Recommandation** : ne pas désactiver ces deux commandes si `S.art` ; donner un style visible aux boutons désactivés ; ajouter un parcours e2e « artisan sur téléphone ».
- **Fichiers** : `src/app/phone.ts:61, 66, 98`.

### T2. Ce qui est noté hors ligne disparaît si la page se recharge

**Bloquant · M.** Une dépense de 37,50 € notée sans réseau affiche « Dépense notée ». Si la page reste ouverte, elle part bien au retour du réseau. Si elle est rechargée avant, la dépense n'existe plus, ni à l'écran ni en base. Même perte pour Léa, co-propriétaire, avec une tâche cochée puis l'onglet fermé ([avant](captures/personas/th-17-lea-hl.png), [après](captures/personas/th-18-lea-perdu.png)).

L'artisan n'est pas prévenu : son point reste **vert** hors ligne. Léa voit un point orange, et le texte « ne fermez pas cet onglet » n'apparaît que si elle le touche.

![Point vert sans réseau](captures/personas/th-13-hors-ligne.png)

- **Pourquoi** : un téléphone ferme de lui-même les pages en arrière-plan. Sur un chantier, sans réseau, c'est le cas normal.
- **Cause** : la file d'attente `pend` n'existe qu'en mémoire ; à la réouverture, la copie locale est remplacée par celle du serveur. La pastille de l'artisan devrait être masquée (`hidden`), mais `.svst{display:inline-flex}` l'emporte et elle garde son dernier état.
- **Recommandation** : garder la file dans IndexedDB et la rejouer à l'ouverture ; dire « Notée sur ce téléphone, envoi au retour du réseau » ; afficher l'état réel à l'artisan. Réduire aussi la réouverture hors ligne : 17 s ici avant de voir la maison.
- **Fichiers** : `src/app/save.ts:11, 16`, `src/platform/supabase.ts` (`fetchColl`), `src/account/gate.ts` (`afterLogin`), `src/styles.css:697`.

### K1. « Annuler » efface aussi le travail de l'autre personne

**Bloquant · M.** Karim passe un budget de 800 à 950 €. Léa remplace ensuite l'artisan par « Peintre Lambert » sur la même tâche. Karim annule : le budget revient à 800 € et « Peintre Lambert » disparaît. Personne n'est prévenu.

| Avant | Après |
|---|---|
| ![Avant](captures/personas/kl-14-avant-annuler.png) | ![Après](captures/personas/kl-15-apres-annuler.png) |

- **Pourquoi** : perte silencieuse du travail d'un autre. Le bouton est permanent et sert souvent.
- **Cause** : l'historique remet l'objet entier tel qu'il était, sans regarder s'il a changé depuis.
- **Recommandation** : n'annuler que les champs modifiés par soi ; si l'autre a changé le même champ, demander « Léa a modifié ce budget depuis. Annuler quand même ? ». Même logique à appliquer aux pièces et aux ouvertures (déduit du code, non rejoué).
- **Fichiers** : `src/app/save.ts:47, 53`.

### K2. « Terminé » sur ordinateur déclare la tâche entièrement payée

**Important · S.** « Pompe à chaleur » : 12 500 € prévus, rien de payé, trois paiements à venir. Un clic sur « Terminé » écrit 12 500 € payés, alors que les trois paiements restent dus. Même effet sur « Électricité étage » (5 400 €). Le téléphone ne le fait pas.

![Payé rempli tout seul](captures/personas/kl-18-termine-paye.png)

- **Pourquoi** : finir un travail n'est pas le régler. Budget, reste à payer et retards se contredisent.
- **Recommandation** : ne jamais toucher au payé en changeant le statut ; proposer à la place « Reste 5 400 € à régler : noter le paiement ».
- **Fichiers** : `src/app/nav.ts:222, 229`.

### S1. Aucune vue d'ensemble des retards sur plusieurs maisons

**Important · M.** Les cartes donnent l'avancement et les montants. Ni retard, ni prochaine échéance, ni tri, ni recherche. « 6 en retard · 14 070 € » n'apparaît qu'après ouverture du budget de chaque maison.

![Cinq maisons](captures/personas/so-02-maisons-entier.png)

- **Recommandation** : sur chaque carte, une ligne « 6 paiements en retard · 14 070 € » et « Prochain : PAC le 4 janvier » ; tri « À surveiller d'abord » ; à partir de 3 maisons, une vue tableau exportable.
- **Fichiers** : `src/account/gate.ts:474` et suivantes, fonction SQL `house_summaries`.

### S2. Le planning ne s'exporte pas

**Important · M.** Le budget a son tableur et les plans leur PDF. Le planning n'a rien. L'impression du navigateur garde l'en-tête de l'app, tient sur 3 pages et perd les mois dès la deuxième.

![Planning imprimé, page 2](captures/personas/so-09-planning-imprime-2.png)

- **Recommandation** : bouton « Planning en PDF » (A4 ou A3, une page, mois répétés) ; à défaut, une feuille de style d'impression, d'effort S.
- **Fichiers** : `src/app/wide.ts` (`vPlanningWide`), `src/styles.css`.

### S3. Dates et durée semblent modifiables pour l'artisan, rien n'est enregistré

**Important · S pour l'affichage, M pour le rôle.** Avec le rôle artisan, seul le titre est toujours grisé (le budget l'est aussi quand un devis est retenu). La date affichée passe au 1er février, la base garde le 11 janvier, sans message. La carte de partage cite pourtant « le maître d'œuvre » comme exemple d'artisan.

- **Recommandation** : griser ce qui n'est pas permis ; créer un rôle « Maître d'œuvre » (planning modifiable) et le retirer des exemples d'« Artisan ».
- **Fichiers** : `src/app/panels.ts:216-220`, `src/app/nav.ts:265`, `src/account/gate.ts` (`RDET`).

### T3. Le lien de l'e-mail ouvre l'accueil général, pas l'invitation

**Important · S.** Sans session ouverte, `/?m=<maison>` affiche l'accueil du grand public. Rien ne nomme la maison ni la personne qui invite. Une fois connecté, Thierry arrive bien au bon endroit.

![Lien d'invitation](captures/personas/th-01-lien-email.png)

- **Recommandation** : quand l'adresse vise une maison en ligne, ouvrir directement la connexion : « Connectez-vous pour ouvrir la maison qu'on partage avec vous ».
- **Fichiers** : `src/account/gate.ts:143`.

### T4. L'artisan voit et peut solder les paiements des autres artisans

**Important · M.** Thierry voit les montants de tous et l'alerte « 6 paiements en retard · 14 070 € ». Il a marqué payés 1 680 € dus au plombier : la base l'a accepté. Sur ordinateur, les devis concurrents sont visibles aussi.

- **Pourquoi** : gênant entre artisans, et le client peut croire avoir payé.
- **Recommandation** : relier un membre à ses tâches ; par défaut, l'artisan ne voit que ses montants ; remplacer « Marquer payé » par « Paiement reçu », limité à ses lignes. À trancher par Oscar, car la carte du rôle promet aujourd'hui « Voit tout ».
- **Fichiers** : `src/app/phone.ts:72, 114`, `supabase/migrations/0008_artisan.sql`.

### T5. Pas de plan électrique ni de plomberie sur téléphone

**Important · M.** L'ordinateur a de très bons calques Électricité et Plomberie. Le plan du téléphone n'a que les niveaux et le zoom. La fiche d'une pièce donne sa surface et « Fermer » ([capture](captures/personas/th-10-piece.png)).

- **Recommandation** : un sélecteur Pièces / Électricité / Plomberie en lecture seule, et dans la fiche « 5 prises, 1 point lumineux » avec les hauteurs de pose.
- **Fichiers** : `src/app/phone.ts:214`, `src/app/tools.ts`.

### Constats de confort

- **K3 · M.** Aucun historique visible, aucun nom sur une modification. La base enregistre déjà `updated_by` et `updated_at` : proposer « Depuis hier : Léa a ajouté 2 tâches ». (`src/platform/supabase.ts`)
- **K4 · S.** Mettre les maisons partagées avant « Nouvelle maison », et compter une co-propriété comme une maison à soi. (`src/account/gate.ts:535`)
- **T6 · S.** La case fait 30 px à l'écran, avec une zone de toucher étendue à 44 px (déduit du code) : c'est aux normes, mais juste avec des gants, car un appui à côté ouvre la fiche. Dessiner une case plus grande. Le montant en retard touche le bouton « Marquer payé » et « (40 %) » est coupé sur deux lignes ([capture](captures/personas/th-06-depenses.png)). Le bandeau « Accès artisan » occupe chaque écran : l'afficher une fois. Textes secondaires de 12 à 12,5 px, difficiles en plein soleil. (`src/app/phone.ts`, `src/styles.css:814, 997`)
- **T7 · M.** « La photo n'a pas pu être envoyée » : la garder et l'envoyer plus tard ([capture](captures/personas/th-16-photo-hl.png)). Vu avec un compte co-propriétaire ; l'artisan n'a pas accès aux photos. (`src/app/phone.ts:226`)
- **T8 · S.** La tâche dit « fin prévue 7 déc. » sans la signaler en retard ; seule une phrase en bas les compte. (`src/app/phone.ts:81`)

### Pistes d'excellence

- **K5 · S.** Une pastille « Léa est ici » dans l'en-tête, et son nom sur la pièce qu'elle dessine. Le temps réel existe déjà.
- **S4 · M.** « Le point du lundi » : une page PDF par maison avec avancement, retards, photos et décisions attendues, prête à envoyer.

---

## Notes par écran

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Écran de départ (Karim) | 9 | Reprendre le type de projet dès la création avec un compte, comme sans compte. |
| Plan à deux | 8,5 | Présence de l'autre, « Annuler » sans dégât. |
| Partage | 8 | Rôle maître d'œuvre, aucun rôle coché d'avance. |
| Fiche de tâche, ordinateur | 6 | Payé indépendant du statut, champs interdits grisés, auteur de la dernière modification. |
| Mes maisons, 1 maison partagée | 6 | La maison partagée en premier. |
| Mes maisons, 5 maisons | 5 | Retards, échéances, tri, vue tableau. |
| Budget | 9 | Export commun à plusieurs maisons. |
| Planning | 7 | Export PDF. |
| Plans en PDF | 9,5 | Envoi direct au client. |
| Arrivée par le lien d'e-mail | 4 | Nommer l'invitation, connexion immédiate. |
| Chantier, artisan | 4 | « Mes tâches », statut actif, cases plus grandes. |
| Noter une dépense | 7,5 | File d'attente durable, état du réseau en clair. |
| Plan sur téléphone | 6 | Calques électricité et plomberie en lecture. |

## À garder absolument

- Le dessin partagé en direct, sans bouton « actualiser ».
- La saisie en cours protégée quand l'autre modifie la même tâche.
- Les cartes de rôle qui disent ce que la personne peut et ne peut pas faire.
- Le retour automatique dans la bonne maison après la connexion.
- L'export tableur du budget et les plans PDF à l'échelle.
- La garde de l'artisan côté serveur (0008) : elle laisse passer statut et dépenses, et ses tests refusent budget et dates.

## Suites pour la fusion

- **P2 (passe 3)** : « Marquer payé » existe bien sur téléphone, vu en vrai.
- **P8** : statut sur téléphone non fonctionnel (T1) ; photos masquées à l'artisan, avec une explication dans le formulaire de dépense.
- **P15** : toujours ouvert (T8).
- **N11 (passe 2)** : « il change le statut des tâches » est à repasser en partiel.
