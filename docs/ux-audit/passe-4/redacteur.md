# Rédacteur · mots et ton

_Passe 4, 23 décembre 2026. Commit audité : `13703f5`. Aucun fichier de l'application modifié ; les réécritures sont des propositions._

## L'essentiel

**Note du rôle : 7,5/10.** Le ton est le bon : vouvoiement constant, phrases courtes, explications honnêtes sur le lieu d'enregistrement. Un message, en revanche, affirme le contraire de la vérité : après un échec, « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer (R0). Trois autres choses empêchent d'aller plus haut : des mots abandonnés à la passe 2 qui vivent encore dans les messages (« mode Projet », « bouton Existant / Projet »), un même mot pour deux choses (« chantier », « pan de toit »), et l'invitation d'un artisan, premier contact avec l'application, qui contient une faute.

| Gravité | Nombre | Constats |
|---|---|---|
| Bloquant | 1 | R0 |
| Important | 6 | R1 à R6 |
| Confort | 8 | R7 à R14 |
| Excellence | 3 | R15 à R17 |

Trois priorités, toutes d'effort S :

1. **R0** : ne plus afficher « Enregistré » quand la modification n'est jamais partie.
2. **R1** : corriger « en tant que artisan » et la promesse incomplète dans l'e-mail d'invitation.
3. **R2 et R3** : une seule façon de nommer « Aujourd'hui », « Après travaux », le chantier et la tâche.

## Méthode et limites

- **Relevé** : toutes les chaînes de `src/` et `api/` extraites par analyse du code, puis relues, avec `index.html` et `docs/emails/`.
- **Vu en vrai** : maison d'exemple et maison neuve, ordinateur (1440 × 900) et iPhone 13, 28 écrans relevés automatiquement et une vingtaine d'états ciblés. Construction avec une adresse Supabase fictive et réseau extérieur coupé : aucune requête vers la production.
- **E-mails** : affichés en local à partir des modèles du dépôt, avec des noms fictifs. Aucun envoi. L'image manquante du logo vient du réseau coupé, ce n'est pas un défaut.
- **Déduit du code** : partage, membres, administration, erreurs du serveur. C'est indiqué à chaque constat.
- **Non vérifié** : l'exactitude juridique et technique (seuils d'urbanisme, NF C 15-100, DTU), les modèles d'e-mails réellement installés dans Supabase, leurs objets et la durée réelle des liens.

## Constats ouverts des passes précédentes, côté mots

| Constat | Statut | Ce que j'ai constaté |
|---|---|---|
| 9 et N12, vocabulaire | **partiel** | Les choix (« Rien, on la garde », « La remplacer ») sont bons. Les messages qui suivent parlent encore de « mode Projet » (R2). |
| 22, jargon de l'administration | **ouvert** | « ADMIN_EMAILS, sur Vercel » est toujours là (`src/account/gate.ts:842`). Déduit du code. |
| P8, adresse sans compte | **partiel** | Le bouton « Demander un compte pour cette adresse » existe. La personne invitée par un lien reste sans issue (R4). Déduit du code. |
| P11, Dossier sans données | **ouvert** | « Détecté d'après l'emplacement de la maison » à côté de « Je ne sais pas », et « 2 pans 40° · ardoise naturelle » suivi de « Dessiner la toiture ». Vu en vrai ([r13](captures/redacteur/r13-dossier-detecte.png)). |
| P12, surface qui change | **ouvert** pour le texte | Aucune explication à côté de la surface d'une pièce. |
| P16, finitions | **partiel** | Raccourcis complétés, « Touchez ou survolez un lot » corrigé, plus d'« Annuler » au changement de vue. Le message « Projet : rénover : … » reste (R9). |

## Constats

### R0. « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer

- **Bloquant · effort S** · déduit du code, puis confirmé en exécutant la fonction `flush` du dépôt avec une base simulée ; pas testé avec un vrai compte

**Ce qu'on voit.** Maison en ligne, erreur du serveur autre qu'une coupure de réseau : la pastille dit « Non enregistré · réessayer ». On touche « Réessayer maintenant », la pastille passe à « Enregistré en ligne ». Dans la simulation, une seule tentative d'envoi a eu lieu, celle qui a échoué.

**Pourquoi.** `flush` retire la modification de la file avant de l'envoyer et ne l'y remet que si le réseau est coupé. Le bouton relance donc une file vide, et une file vide vaut « Enregistré ». La personne ferme la page rassurée, et sa modification n'est jamais arrivée en ligne. C'est le seul mensonge de l'application, sur le sujet où elle est par ailleurs la plus soignée.

**Recommandation.** Remettre la modification dans la file après tout échec récupérable, et n'afficher « Enregistré » qu'après un envoi réussi. Aucun nouveau texte ne suffit sans cette correction.

**Fichiers** : `src/app/save.ts:26-36, 109`

### R1. L'e-mail d'invitation contient une faute et promet moins que l'application

- **Important · effort S** · e-mail vu en vrai, écrans de partage déduits du code

**Ce qu'on voit.** « lea@exemple.fr partage sa maison avec vous sur Ma Réno, en tant **que artisan** : vous verrez la maison et pourrez mettre à jour les tâches. » La même construction donne, dans l'application, « en tant que artisan » (bannière d'invitation), « Passer cette personne **de artisan** à lecteur », « Lien valable 14 jours, **pour artisan** » et « Vous êtes artisan : **consulte** tout ».

![E-mail reçu par un artisan](captures/redacteur/r04-email-artisan.png)

**Pourquoi.** C'est la première phrase que lit un artisan, et elle vient d'un inconnu du point de vue de sa messagerie : une faute fait penser à un faux message. De plus, le même rôle est décrit de quatre façons. La carte de partage permet de noter des dépenses, l'e-mail n'en parle pas, `session.ts` parle de « planning », et l'erreur dit « vous ne pouvez modifier que le planning ».

**Recommandation.** Une phrase complète par rôle, écrite une seule fois et reprise partout, sans coller un nom de rôle derrière « que », « de » ou « pour ». Textes prêts plus bas.

**Fichiers** : `api/share.ts:19-23, 41, 52` ; `src/account/gate.ts:326, 912-914, 931, 997, 1028` ; `src/account/session.ts:9-12` ; `src/app/save.ts:30`

### R2. Les messages citent un « mode Projet » qui n'existe pas à l'écran

- **Important · effort S** · vu en vrai (fenêtre, pièce, toiture, bouton « Après travaux »), les autres messages déduits du code

**Ce qu'on voit.** Les boutons s'appellent « Aujourd'hui » et « Après travaux ». Après « La créer » sur une fenêtre, celle-ci disparaît du plan et le message dit « Ouverture à créer : visible en mode Projet ». La fiche d'une pièce renvoie au « bouton Existant / Projet », la toiture à « Passez en mode Projet », et le clic sur « Après travaux » répond « Projet : ce que vous ajoutez est… ».

![La fenêtre a disparu, le message renvoie à un bouton introuvable](captures/redacteur/r01-mode-projet.png)
![Clic sur « Après travaux », réponse « Projet : »](captures/redacteur/r03-message-projet.png)
![« Suivent le bouton Existant / Projet »](captures/redacteur/r02-bouton-existant-projet.png)

**Pourquoi.** L'élément vient de disparaître : c'est le moment où l'on a le plus besoin du nom exact du bouton. « Projet » désigne aussi le type de projet (Rafraîchir, Rénover, Agrandir).

**Recommandation.** « Après travaux » et « Aujourd'hui » partout, entre guillemets. Mieux encore : un bouton « Voir » dans le message, qui bascule la vue.

**Fichiers** : `src/app/phase.ts:130, 147` ; `src/app/openings.ts:233` ; `src/app/walls.ts:349` ; `src/app/struct.ts:166` ; `src/app/roofui.ts:302, 308` ; `src/app/finish.ts:58-60` ; `src/app/select.ts:155`. La bonne formule existe déjà dans `src/app/roomask.ts:104`.

### R3. « Chantier » désigne tantôt une tâche, tantôt tous les travaux

- **Important · effort S** · vu en vrai

**Ce qu'on voit.** Dans l'exemple, l'onglet Maison titre « 3 chantiers en cours », et le Planning « Encore 20 semaines de chantier » avec « 3 en cours » sur 16 **tâches**. Au téléphone, on appuie sur « Dépense » et l'on doit répondre à « Pour quel chantier ? » devant une liste de tâches, sous un onglet « Chantier » qui montre toute la maison.

![« 3 chantiers en cours »](captures/redacteur/r07-chantiers-en-cours.png)
![« Pour quel chantier ? » devant des tâches](captures/redacteur/r08-pour-quel-chantier.png)

**Pourquoi.** Un artisan ou un maître d'œuvre a « plusieurs chantiers » quand il a plusieurs maisons. La question « Pour quel chantier ? » a donc une réponse évidente et fausse.

**Recommandation.** « Chantier » = l'ensemble des travaux de la maison. « Tâche » = une ligne du planning.

**Fichiers** : `src/app/panels.ts:64, 192` ; `src/app/phone.ts:80, 122, 339, 343` ; `src/app/first.ts:39, 73` et son bouton « Ajouter ce chantier » ; `src/app/steps.ts:19`

### R4. On dit de demander un accès, sans dire à qui

- **Important · effort S** (texte) à M (formulaire) · bannière et erreurs déduites du code, écran de connexion vu en vrai

**Ce qu'on voit.** La personne qui ouvre un lien d'invitation lit : « Pas encore de compte ? Demandez un accès à Ma Réno. » Aucune adresse, aucun bouton. L'écran de connexion dit « les comptes sont ouverts sur invitation » sans suite. En cas de panne, le propriétaire lit « Contactez l'administrateur de Ma Réno directement ». Aucun contact n'existe dans le code.

**Pourquoi.** C'est le parcours de l'artisan : il a cliqué, il est bloqué, et le texte lui confie une démarche impossible.

**Recommandation.** Tant que l'accès est fermé, renvoyer vers la personne qui invite, qui a le bouton « Demander un compte ». Ensuite, ajouter un vrai « Demander un accès » avec une adresse de contact.

**Fichiers** : `src/account/gate.ts:287, 326, 330, 984`

### R5. Vingt-huit messages d'échec ne disent pas quoi faire

- **Important · effort S** · déduit du code

**Ce qu'on voit.** Sur 40 messages d'échec relevés, 28 s'arrêtent au constat : « Une modification n'a pas pu être enregistrée », « La photo n'a pas pu être envoyée », « Le PDF n'a pas pu être créé », « Photos indisponibles pour l'instant ». Les autres montrent la bonne voie : « Ce PDF n'a pas pu être lu : faites une capture d'écran du plan et importez l'image ».

**Pourquoi.** Le plus grave est l'enregistrement : on ne sait ni ce qui est perdu, ni s'il faut recommencer. Pour une photo de chantier, on ignore si elle est restée dans le téléphone.

**Recommandation.** Une règle : ce qui s'est passé, ce qui est sauf, quoi faire. Une fonction commune `echec(quoi, suite)` éviterait les oublis.

**Fichiers** : liste avec réécritures plus bas.

### R6. La technique apparaît dans des messages destinés à tous

- **Important · effort S** · « workflow » vu en vrai, le reste déduit du code

**Ce qu'on voit.** « Mise à jour de la base nécessaire pour les murs (migration 0003) », « l'envoi n'est pas configuré », « ADMIN_EMAILS, sur Vercel », « Chaque type d'élément a son propre workflow ». Les messages bruts des services, en anglais, sont ajoutés tels quels après « Une erreur est survenue : », « La maison n'a pas pu être créée : » et l'échec d'envoi d'e-mail.

![« Son propre workflow »](captures/redacteur/r11-workflow.png)

**Pourquoi.** L'utilisateur ne peut rien faire d'une migration ni d'un message SMTP en anglais.

**Recommandation.** Un texte clair à l'écran, le détail dans la console, comme le fait déjà l'échec de partage (`gate.ts:990`).

**Fichiers** : `src/app/save.ts:33` ; `src/account/gate.ts:97, 706, 717, 797, 809, 842, 850, 970-971, 984` ; `src/app/wf.ts:86`

### R7. Un toit à deux pans s'appelle « Pan de toit »

- **Confort · effort S** · vu en vrai

**Ce qu'on voit.** Sous « Pans de toit », une seule ligne : « Maison · 2 pans · 40° ». Le bouton « + Pan de toit » ajoute un toit entier, qui peut avoir deux pans.

![Un « pan » qui a deux pans](captures/redacteur/r10-pan-de-toit.png)

**Pourquoi.** Dans le bâtiment, un pan est un seul versant. Un couvreur comprendra de travers, et ce vocabulaire touche la partie qui prépare le dossier de mairie.

**Recommandation.** L'objet s'appelle « toit » (« + Toit », « Toits de la maison ») ; « pan » reste pour les versants. Fichier : `src/app/roofui.ts`, 16 chaînes concernées avec `print.ts` et `roof.ts`.

### R8. Aucune espace insécable : la ponctuation tombe seule à la ligne

- **Confort · effort S** · vu en vrai et mesuré

**Ce qu'on voit.** Dans 28 écrans relevés, 292 espaces devant « : ; ? ! » ou à l'intérieur des guillemets sont ordinaires, aucune n'est insécable. Neuf coupures en résultent à l'écran, dont « Est-il en secteur protégé / ? » au téléphone et « « Créer » et « / Démolir » » dans la fiche d'une pièce à 1440 px.

![Le point d'interrogation seul sur sa ligne](captures/redacteur/r09-ponctuation-seule.png)

**Recommandation.** Ne pas corriger à la main : une fonction `fr()` qui remplace ces espaces dans les textes affichés et les e-mails, et un test qui compte les espaces ordinaires (objectif : 0). Elle peut aussi poser l'apostrophe courbe (0 aujourd'hui, usage droit constant). Ne pas l'appliquer aux saisies, aux fichiers CSV ni aux noms de fichiers.

### R9. Des messages d'action à la forme brute

- **Confort · effort S** · vu en vrai

**Ce qu'on voit.** « Pièce : démolir », « Projet : rénover : nous proposerons d'abord : électricité… » (trois deux-points dans la même phrase).

![Trois deux-points](captures/redacteur/r12-double-deux-points.png)

**Recommandation.** Une phrase avec un participe : « Séjour à démolir », « Chambre 2 à rafraîchir ». Pour le projet, supprimer le message : la même information s'affiche déjà sous le titre. Fichiers : `src/app/phase.ts:129`, `src/app/roomask.ts:101`, `src/app/first.ts:58`, `src/app/phone.ts:291`, `src/app/walls.ts:351`.

### R10. Une tâche finie a trois noms

- **Confort · effort S** · vu en vrai

**Ce qu'on voit.** « Fait » dans les pastilles, la légende et l'export ; « Terminé » dans la fiche de la tâche ([r14](captures/redacteur/r14-tache-termine.png)) ; « terminées » dans l'avancement et au téléphone. **Recommandation** : « Terminée » partout. Fichiers : `src/app/ref.ts:12`, `src/app/panels.ts:214`, `src/app/phone.ts:98`, `src/app/wide.ts:77`.

### R11. Des termes de métier sans bulle « ? »

- **Confort · effort M** · vu en vrai et code

**Ce qu'on voit.** Le lexique compte 14 entrées, bien écrites. Il manque des mots visibles dans les fiches courantes : allège, vantail, petits bois, galandage, rampant, faîtage, égout, rive, giron, métré, menuiserie, « situation de travaux », réserves, RGE. **Recommandation** : ajouter ces mots au lexique et une bulle au premier emploi. Définitions proposées plus bas. Fichier : `src/app/gloss.ts`.

### R12. « Maquette », « Maison », « 3D » : trois noms pour la même vue

- **Confort · effort S** · vu en vrai

**Ce qu'on voit.** Onglet « Maison » sur ordinateur, « Maison 3D » au téléphone, bouton « Voir la maison en 3D », et « Modifier la maquette » dans le Dossier, qui ramène au plan. **Recommandation** : « Maison 3D » pour la vue et l'onglet, « plan » pour ce qu'on dessine, « maquette » seulement pour le photomontage du dossier. Fichiers : `index.html`, `src/app/dossier.ts:194-196`, `src/app/qty.ts:203`, `src/app/panels.ts:193, 244`.

### R13. « Touchez » et « Cliquez » se mélangent

- **Confort · effort S** · déduit du code

**Ce qu'on voit.** 38 chaînes disent « touchez », 13 « cliquez », parfois pour le même geste : « Touchez un pan », « Cliquez le second point », « Cliquez sur un devis ». « Cliquez le point » n'est d'ailleurs pas correct. **Recommandation** : « Touchez » partout, compris à la souris comme au doigt ; garder « clic » pour les raccourcis de souris (clic molette).

### R14. Pluriels et formes d'écran administratif

- **Confort · effort S** · déduit du code

« 2 circuit(s) spécialisé(s) » (`elec.ts:113`), « … et 3 autre(s) » (`print.ts:288`), « prise RJ45s » (`elec.ts:112`), « invité·e » (`gate.ts:326`, seul point médian de l'application). La fonction `pl()` règle les deux premiers ; « Vous avez une invitation pour… » évite le dernier.

### R15 à R17. Excellent, à garder

- **R15. La vérité sur l'enregistrement.** « Votre maison est enregistrée dans ce navigateur, sur cet appareil seulement. Elle n'est pas en ligne et personne d'autre ne la voit. Effacer les données du navigateur l'effacerait. » Clair, complet, rassurant sans mentir.
- **R16. « Que prévoyez-vous ? »** avec « Rien, on la garde », « La reprendre », « La remplacer » : une décision de propriétaire, pas un statut de base de données.
- **R17. Les garde-fous.** « Tapez le nom de la maison pour confirmer », « 3,4 cm, vraiment ? […] Vous vouliez sans doute 3,40 m », « C'est « Acompte » ? Oui, le solder » : l'application parle comme une personne attentive.

## Notes par écran

| Écran | Note | Pour atteindre 10/10 |
|---|---|---|
| Accueil et connexion ([r17](captures/redacteur/r17-accueil.png)) | 8 | Dire comment obtenir un accès (R4). |
| Départ et premiers pas ([r18](captures/redacteur/r18-depart.png)) | 8,5 | « Noter une première tâche » ; retirer le message au triple deux-points. |
| Plan et fiches | 7 | « Après travaux » partout, bulles pour allège, vantail, petits bois. |
| Toiture | 6 | « Toit » et « pan » à leur place, bulles pour égout, rive, faîtage. |
| Maison 3D et visite | 8 | Un seul nom ; « 3 tâches en cours ». |
| Planning et tâche | 8 | « Terminée » partout. |
| Suivi des ouvrages | 6,5 | Sans « workflow » ; dire en une phrase en quoi il diffère des tâches. |
| Budget et quantités | 8 | « Liste des quantités » plutôt que « métré », « situation » expliquée. |
| Dossier de mairie | 8 | Ne dire « détecté » que si c'est vrai ; un seul nom : « Dossier de mairie ». |
| Électricité et plomberie | 7 | Séparer l'essentiel du détail d'électricien ; écrire « eau froide » au lieu de « EF ». |
| Téléphone, chantier | 8,5 | « Pour quelle tâche ? » ; dire où est la photo quand l'envoi échoue. |
| Partage et comptes (code) | 6,5 | R1, R4 et R6. |
| E-mails | 7 | Phrase de rôle corrigée, raison de l'envoi, durée exacte des liens. |

## Glossaire de référence

| Notion | Mot retenu | À bannir dans l'interface |
|---|---|---|
| La maison telle qu'elle est | Aujourd'hui | Existant, mode Existant, état existant |
| La maison une fois finie | Après travaux | Projet, mode Projet, projeté |
| Type de travaux choisi au départ | Type de projet (Rafraîchir, Rénover, Agrandir) | Projet, employé seul |
| Tous les travaux de la maison | Chantier | Travaux et chantier pour une seule tâche |
| Une ligne du planning | Tâche | Chantier, ticket |
| État d'une tâche | À faire, En cours, Terminée | Fait, Terminé |
| Métier concerné | Corps de métier (lot, en second, dans la bulle) | Lot employé seul |
| Somme disponible | Enveloppe | Budget total |
| Somme prévue par tâche | Budget prévu | Prévu tout seul hors tableau |
| Somme réglée | Payé | Dépensé, soldé (sauf paiement final) |
| Ce qu'on dessine | Plan | Maquette |
| La vue en volume | Maison 3D | Maquette, vue 3D, Maison |
| Couverture d'un volume | Toit | Pan de toit pour un toit entier |
| Un versant | Pan | |
| Porte, fenêtre, baie | Porte ou fenêtre ; « ouverture » pour l'ensemble | Menuiserie, sans explication |
| Retirer un élément existant | Démolir (mur, pièce), supprimer (ouverture), déposer (poutre) | Mélanger les trois pour un même élément |
| Longueur écrite sur le plan | Cote | Mesure |
| Longueur relevée sur place | Mesure | Cote |
| Trait d'aide au dessin | Repère | Guide, point |
| Plan importé sous la grille | Plan de fond | Calque, plan en fond |
| Réseau affiché sur le plan | Calque | |
| Équipement électrique ou sanitaire | Équipement | Appareil (réservé au téléphone et à l'ordinateur) |
| Dossier d'urbanisme | Dossier de mairie | Dossier d'autorisation, Urbanisme |
| Droit complet avec le propriétaire | Co-propriétaire | |
| Droit de l'artisan | Artisan | |
| Droit de regard | Lecteur | |
| Enregistrement sans compte | Sur cet appareil | En local, hors ligne |
| Geste principal | Touchez | Cliquez, cliquez le point |
| Lecture automatique du plan | Détection automatique | IA, Claude, dans le parcours courant (à dire une fois, dans l'aide) |

« Démolir », « supprimer » et « déposer » sont justes chacun à sa place ; seule la légende « À supprimer / démolir » suffit à les réunir.

**Mots à ajouter au lexique**

- **Allège** : le bout de mur entre le sol et le bas d'une fenêtre.
- **Vantail** : la partie d'une porte ou d'une fenêtre qui s'ouvre. Une fenêtre classique en a deux.
- **Petits bois** : les fines barres qui divisent une vitre en carreaux.
- **Porte à galandage** : une porte coulissante qui disparaît dans le mur.
- **Rampant** : un plafond en pente, sous le toit.
- **Faîtage** : la ligne la plus haute du toit.
- **Égout** : le bord bas du toit, là où se trouve la gouttière.
- **Rive** : le bord du toit sur le côté.
- **Giron** : la profondeur d'une marche, là où l'on pose le pied.
- **Menuiserie** : le cadre et les parties mobiles des portes et fenêtres.
- **Situation de travaux** : une facture intermédiaire, selon l'avancement.
- **Réserves** : les défauts notés à la fin des travaux, que l'artisan doit corriger.
- **RGE** : la qualification demandée à l'artisan pour ouvrir droit à certaines aides.

## Textes à réécrire

### Prioritaires

| Où | Avant | Après |
|---|---|---|
| `phase.ts:147` | Projet : ce que vous ajoutez est « à créer », ce que vous supprimez passe « à supprimer » | Vous dessinez la maison après travaux : vos ajouts s'affichent en rouge, vos suppressions en jaune. |
| `phase.ts:147` | Existant : dessinez la maison telle qu'elle est aujourd'hui | Vous dessinez la maison telle qu'elle est aujourd'hui. |
| `openings.ts:233` | Ouverture à créer : visible en mode Projet | Porte ou fenêtre à créer. Elle s'affiche dans « Après travaux ». |
| `openings.ts:233` | Ouverture à supprimer : visible en jaune en mode Projet | Porte ou fenêtre à supprimer. Elle s'affiche en jaune dans « Après travaux ». |
| `walls.ts:349` | Mur à construire : visible en rouge en mode Projet | Mur à construire. Il s'affiche en rouge dans « Après travaux ». |
| `walls.ts:349` | Mur à démolir : visible en jaune en mode Projet | Mur à démolir. Il s'affiche en jaune dans « Après travaux ». |
| `struct.ts:166` | À poser : visible en rouge en mode Projet | À poser. Visible en rouge dans « Après travaux ». |
| `phase.ts:130` | Pièce à créer : visible en mode Projet | Pièce à créer. Elle s'affiche dans « Après travaux ». |
| `finish.ts:58` | Les états avant et après travaux suivent le bouton Existant / Projet. | La 3D montre les finitions d'« Aujourd'hui » ou d'« Après travaux », selon le bouton choisi. |
| `roofui.ts:308` | Passez en mode Projet pour dessiner les toits à créer. | Choisissez « Après travaux » pour dessiner les toits à créer. |
| `roofui.ts:302` | Plan · existant | Plan · aujourd'hui |
| `select.ts:155` | …changez d'état (Existant / Projet) pour les voir. | …choisissez « Aujourd'hui » ou « Après travaux » pour les voir. |
| `panels.ts:192` | 3 chantiers en cours | 3 tâches en cours |
| `panels.ts:192` | Pas de chantier en cours | Aucune tâche en cours |
| `phone.ts:80` | Aucun chantier en cours. | Aucune tâche en cours. |
| `phone.ts:122` | Pour quel chantier ? | Pour quelle tâche ? |
| `phone.ts:339` | Choisissez le chantier. | Choisissez la tâche. |
| `phone.ts:343` | 1 860 € prévus le 7 déc. pour ce chantier. | 1 860 € prévus le 7 déc. pour cette tâche. |
| `first.ts:39` | Premier chantier | Première tâche |
| `first.ts:39` | Ajouter ce chantier | Ajouter cette tâche |
| `first.ts:73` | Premier chantier ajouté | Première tâche ajoutée |
| `steps.ts:19` | Noter un premier chantier | Noter une première tâche |
| `panels.ts:64` | …puis notez vos chantiers : planning et budget se remplissent tout seuls. | …puis notez vos travaux : le planning et le budget se remplissent tout seuls. |

### Rôles, partage et comptes

| Où | Avant | Après |
|---|---|---|
| `gate.ts:326` | Vous êtes invité·e à rejoindre Maison des Lilas en tant que artisan. Connectez-vous pour l'ouvrir. Pas encore de compte ? Demandez un accès à Ma Réno. | Vous avez une invitation pour « Maison des Lilas » (rôle : artisan). Connectez-vous pour l'ouvrir. Pas encore de compte ? Demandez à la personne qui vous invite de vous en faire ouvrir un. |
| `gate.ts:931`, artisan | Vous êtes artisan : consulte tout, met à jour le planning. | Votre rôle : artisan. Vous voyez toute la maison, vous mettez à jour l'avancement des tâches et vous notez vos dépenses. |
| `gate.ts:931`, co-propriétaire | Vous êtes co-propriétaire : modifie tout, peut inviter. | Votre rôle : co-propriétaire. Vous pouvez tout modifier et inviter d'autres personnes. |
| `gate.ts:931`, lecteur | Vous êtes lecteur : consulte seulement. | Votre rôle : lecteur. Vous voyez tout, sans rien modifier. |
| `gate.ts:997` | Lien valable 14 jours, pour artisan. | Lien valable 14 jours. La personne aura le rôle « Artisan ». |
| `gate.ts:1028` | Passer cette personne de artisan à lecteur ? Elle perdra des droits tout de suite. | Changer son rôle : « Artisan » devient « Lecteur » ? Cette personne perdra des droits tout de suite. |
| `gate.ts:1047` | Léa a été retiré de la maison. | Léa n'a plus accès à la maison. |
| `save.ts:30` | En tant qu'artisan, vous ne pouvez modifier que le planning | Votre rôle permet de changer l'avancement des tâches et de noter des dépenses. Pour le reste, demandez au propriétaire. |
| `save.ts:32` | Vous n'avez pas les droits pour modifier cette maison | Vous pouvez consulter cette maison, pas la modifier. Demandez au propriétaire de changer votre rôle. |
| `gate.ts:970` | (E-mail « Rejoindre la maison » non envoyé : l'envoi n'est pas configuré.) | L'e-mail n'est pas parti : prévenez cette personne vous-même. |
| `gate.ts:971` | (L'e-mail… n'a pas pu partir : [message technique].) | L'e-mail n'est pas parti : prévenez cette personne vous-même. |
| `gate.ts:984` | La demande n'a pas pu partir (envoi d'e-mails non configuré). Contactez l'administrateur de Ma Réno directement. | La demande n'est pas partie. Réessayez plus tard, ou écrivez à [adresse de contact à créer]. |
| `gate.ts:842` | …(son adresse se change dans ADMIN_EMAILS, sur Vercel). | Ce compte est administrateur : il ne se modifie pas ici. |

### Échecs et messages techniques

| Où | Avant | Après |
|---|---|---|
| `save.ts:35` | Une modification n'a pas pu être enregistrée | Votre dernière modification n'est pas enregistrée. Touchez « Non enregistré · réessayer », en haut, pour la renvoyer. (à condition de corriger R0) |
| `save.ts:33` | Mise à jour de la base nécessaire pour les murs (migration 0003) | Les murs ne peuvent pas être enregistrés pour le moment. Le problème vient de Ma Réno, pas de vous. |
| `save.ts:33` | Mise à jour de la base nécessaire pour les escaliers (migration 0005) | Les escaliers et les poutres ne peuvent pas être enregistrés pour le moment. Le problème vient de Ma Réno, pas de vous. |
| `save.ts:34` | Espace de stockage plein : supprimez des éléments | Cet élément contient trop d'informations pour être enregistré. Raccourcissez ses notes ou retirez des pièces jointes. |
| `gate.ts:97` | Une erreur est survenue : [message en anglais] | Quelque chose n'a pas marché. Réessayez dans un instant. |
| `gate.ts:706` | La maison n'a pas pu être créée : [message en anglais] | La maison n'a pas pu être créée. Vérifiez votre connexion, puis réessayez. |
| `gate.ts:596, 600, 609` | La maison n'a pas pu être effacée / renommée / supprimée. | La maison n'a pas été effacée / renommée / supprimée. Vérifiez votre connexion, puis réessayez. |
| `gate.ts:613` | Impossible de quitter cette maison. | Vous êtes toujours membre de cette maison. Réessayez dans un instant. |
| `gate.ts:995` | Le lien n'a pas pu être créé. | Le lien n'a pas pu être créé. Réessayez dans un instant. |
| `gate.ts:1031` | Le rôle n'a pas pu être changé. | Le rôle n'a pas changé. Réessayez dans un instant. |
| `gate.ts:1046` | Ce membre n'a pas pu être retiré. | Cette personne a toujours accès à la maison. Réessayez dans un instant. |
| `gate.ts:1015` | Liste indisponible. | La liste des membres ne s'affiche pas. Rechargez la page. |
| `hmenu.ts:30` | Le nom n'a pas pu être changé | Le nom n'a pas changé. Vérifiez votre connexion, puis réessayez. |
| `calque.ts:46` | Le plan n'a pas pu être envoyé | Le plan n'est pas parti. Vérifiez votre connexion, puis importez-le à nouveau. |
| `calque.ts:54` | Cette image n'a pas pu être lue | Cette image ne s'ouvre pas. Essayez en JPG ou en PNG. |
| `phone.ts:248` | La photo n'a pas pu être envoyée | La photo n'est pas partie. Reprenez-la quand vous aurez du réseau. |
| `phone.ts:241`, `photos.ts:71` | Photos indisponibles pour l'instant | Les photos ne sont pas disponibles ici. Le reste de la maison fonctionne normalement. |
| `photos.ts:75` | La photo n'a pas pu être enregistrée | La photo n'est pas enregistrée. Réessayez, ou choisissez-la en JPG. |
| `pay.ts:50` | Le fichier n'a pas pu être envoyé | Le fichier n'est pas parti. Vérifiez votre connexion, puis joignez-le à nouveau. |
| `pay.ts:59` | Ce fichier n'a pas pu être ouvert | Ce fichier ne s'ouvre pas. Réessayez, ou joignez-le à nouveau. |
| `dossier.ts:217`, `derog.ts:120`, `notice.ts:150` | Le PDF / La note / La notice n'a pas pu être créé(e). | Le document n'a pas pu être créé. Vos réponses sont gardées : réessayez. |

« Espace de stockage plein » est trompeur : dans le code, cette erreur signale un élément trop volumineux pour la base, pas un appareil plein (`src/platform/supabase.ts:30`).

### Clarté et cohérence

| Où | Avant | Après |
|---|---|---|
| `wf.ts:86` | Chaque type d'élément a son propre workflow. La dernière étape compte comme terminée. Les éléments d'une étape supprimée reviennent à l'étape d'avant. | Choisissez les étapes à suivre pour chaque type d'élément. La dernière veut dire « terminé ». Si vous supprimez une étape, ses éléments reviennent à la précédente. |
| `panels.ts:229` | Suivi des ouvrages posés · portes, fenêtres, murs, poutres | Suivi des poses · où en est chaque porte, fenêtre, mur et poutre |
| `roofui.ts:227, 307` | + Pan de toit | + Toit |
| `roofui.ts:302` | Un pan de toit par volume de la maison, chacun avec sa forme, son sens et sa pente. | Dessinez un toit pour chaque partie de la maison (corps principal, aile, extension), avec sa forme et sa pente. |
| `first.ts:58` | Projet : rénover : nous proposerons d'abord : électricité, plomberie… | (supprimer ce message : la ligne sous le titre suffit) |
| `phase.ts:129` | Pièce : démolir | Séjour à démolir |
| `first.ts:39` | …un budget à la louche… | …un budget approximatif… |
| `dossier.ts:101` | Détecté d'après l'emplacement de la maison. (toujours affiché) | Sans adresse : « Situez la maison pour le savoir. » Avec une adresse et une réponse du Géoportail : « Détecté d'après l'adresse. » |
| `dossier.ts:115` | 2 pans 40° · ardoise naturelle · Dessiner la toiture | Toiture pas encore dessinée · Dessiner la toiture |
| `dossier.ts:136` | Urbanisme / Dossier d'autorisation | Dossier de mairie / Votre demande d'autorisation |
| `dossier.ts:196` | Modifier la maquette | Modifier le plan |
| `derog.ts:80` | En abords de monument historique… | Aux abords d'un monument historique… |
| `qty.ts:203` | Télécharger le métré | Télécharger les quantités (tableur) |
| `pay.ts:128` | Situation de travaux (40 %) | Paiement à mi-chantier (40 %) |
| `calque.ts:137` | Claude lit le plan, repère les pièces… | Ma Réno lit le plan par intelligence artificielle (Claude, d'Anthropic) et repère les pièces… |
| `tools.ts:127` ([r15](captures/redacteur/r15-metre.png)) | Mètre : partez d'un mur pour tirer un repère parallèle, ou d'un point pour mesurer et poser un point de repère. Les éléments s'y accrochent. | Touchez deux points pour mesurer. En partant d'un mur, vous tracez un repère parallèle. |
| `tools.ts:127` | Cliquez le second point de la cote (Maj : angle libre). | Touchez le second point de la cote (Maj : angle libre). |
| `elec.ts:113` | 2 circuit(s) spécialisé(s) | 2 circuits spécialisés |
| `plomb.ts:142` | 6 départs EF · 4 départs EC | 6 départs d'eau froide · 4 d'eau chaude |

L'envoi du plan à un service d'intelligence artificielle mérite d'être dit clairement avant le clic : c'est une information que l'utilisateur est en droit d'avoir.

## Les e-mails

Bien : un seul bouton, un lien de secours, un ton calme, « Vous n'avez rien demandé ? ».

### 1. Rejoindre la maison (`api/share.ts`, `joinMail`)

- **Objet, avant** : lea@exemple.fr vous invite à rejoindre « Maison des Lilas » sur Ma Réno
- **Objet, après** : Léa vous invite sur la maison « Maison des Lilas » (à défaut de nom, l'adresse e-mail)
- **Texte d'aperçu** (absent aujourd'hui) : Suivez les travaux, les tâches et le plan sur Ma Réno.

**Après, pour un artisan :**

> **Léa vous invite sur « Maison des Lilas »**
>
> Ma Réno sert à suivre les travaux d'une maison. Léa vous y donne accès comme artisan : vous verrez le plan, le planning et le budget, vous mettrez à jour l'avancement des tâches et vous noterez vos dépenses.
>
> [Ouvrir la maison]
>
> Vous recevez cet e-mail parce que Léa (lea@exemple.fr) a saisi votre adresse. Si vous ne la connaissez pas, ignorez ce message.

**Phrases des autres rôles :** « Vous pourrez tout modifier et inviter d'autres personnes. » (co-propriétaire) ; « Vous pourrez tout consulter, sans rien modifier. » (lecteur).

**Première fois :** l'e-mail d'accès et celui-ci arrivent à quelques secondes d'écart, chacun avec un bouton orange. Le second mène à un écran de connexion si le mot de passe n'est pas choisi. Idéal (effort M) : un seul e-mail « Léa vous invite », avec un bouton « Choisir mon mot de passe et ouvrir la maison ».

### 2. Votre accès à Ma Réno (`accessMail` et `docs/emails/invite.html`)

![E-mail d'accès](captures/redacteur/r05-email-acces.png)

| Avant | Après |
|---|---|
| Votre accès anticipé est prêt | Votre compte Ma Réno est prêt |
| …suivre le budget, chantier par chantier. | …suivre le budget, tâche par tâche. |
| Vous recevez cet e-mail parce qu'un accès à Ma Réno a été ouvert pour vous. | Vous recevez cet e-mail parce que Léa (lea@exemple.fr) vous invite sur sa maison. |
| Ce lien ne sert qu'une fois et n'est valable que pour une durée limitée. | Ce lien sert une seule fois. Il expire dans [durée réglée dans Supabase]. |

Le texte existe en double (`api/share.ts` et `docs/emails/invite.html`) : une correction dans l'un doit être faite dans l'autre.

### 3. Nouveau mot de passe (`docs/emails/recovery.html`)

![E-mail de mot de passe](captures/redacteur/r06-email-mot-de-passe.png)

- **Avant** : « votre mot de passe actuel reste valable et personne n'a accès à votre compte. »
- **Après** : « votre mot de passe actuel ne change pas. »
- **Pourquoi** : l'application ne peut pas garantir que personne n'a accès au compte.

### 4. Demande de compte, reçue par l'administrateur (`api/share.ts:186-188`)

- **Avant** : …(rôle : coproprietaire), qui n'a pas encore de compte. (…) La personne qui partage devra ensuite partager à nouveau.
- **Après** : Léa (lea@exemple.fr) veut partager « Maison des Lilas » avec thierry@exemple.fr, comme **co-propriétaire**. Cette adresse n'a pas encore de compte. [Ouvrir l'administration] Une fois le compte créé, prévenez Léa : elle devra refaire le partage.
- **Pourquoi** : le code interne du rôle s'affiche sans accent, et rien ne dit que Léa doit être prévenue.

## Objectifs mesurables pour la prochaine passe

| Mesure | Aujourd'hui | Objectif |
|---|---|---|
| Chaînes citant « mode Projet » ou « Existant / Projet » | 7 fichiers | 0 |
| Messages d'échec sans suite indiquée | 28 sur 40 | 0 |
| Espaces ordinaires devant la ponctuation double, 28 écrans | 292 | 0 |
| Ponctuation ou guillemet seul en bout de ligne, 28 écrans | 9 | 0 |
| Noms de l'état final d'une tâche | 3 | 1 |
| Descriptions différentes du rôle Artisan | 4 | 1 |

R0 se corrige à part, en premier. R1, R2, R3, R5, R6, R9 et R10 tiennent dans une même vague de textes, sans toucher à la mise en page. Note attendue pour ce rôle après cette vague : 9/10.

## Vu en passant, hors de mon rôle

Sur « Quantités et estimation » à 1440 px, le bouton orange « Reporter dans le budget » sort de la colonne vers la gauche ([r16](captures/redacteur/r16-quantites.png)). À transmettre au designer d'interaction.
