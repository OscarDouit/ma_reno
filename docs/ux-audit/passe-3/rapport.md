# Audit UX/UI de Ma Réno — troisième passe

_Décembre 2026 · après les vagues A à D de la 2e passe (commits c1c4348 à 8305f84) · 21 constats N vérifiés : 15 corrigés, 6 partiels, 0 régression · 16 nouveaux constats (1 bloquant, 7 importants, 8 de confort). Version mise en page : [index.html](index.html)._

## Synthèse

Les quatre vagues de la 2e passe ont tenu leurs promesses. Le Dossier s'affiche sur téléphone, le thème sombre est lisible (zéro écart de contraste mesuré sur 16 écrans), les pièces qui se chevauchent sont signalées avec trois choix clairs, le budget et le planning passent en pleine largeur dès 768 px, les messages ne couvrent plus la barre d'outils, et nous n'avons relevé aucune erreur console sur l'ensemble des parcours. Un débutant trace trois pièces, pose une porte et une fenêtre, visite la maison et crée son premier chantier en quelques minutes ; un habitué pilote budget, planning et dossier sans friction notable sur grand écran.

Cette passe trouve moins de défauts, mais un plus grave : la boucle « mesure relevée sur le chantier, appliquée sur grand écran » peut détruire une pièce. La fiche du téléphone parle en mètres, le champ de saisie en centimètres ; une largeur tapée « 3,40 » est enregistrée comme 3,4 cm, l'ordinateur annonce « Séjour : 9,1 → −0,2 m² » et laisse appliquer : le Séjour disparaît, avalé par la Cuisine. Autour de ce point, trois fragilités de confiance dans les chiffres : une dépense notée sur le téléphone ne solde pas le paiement prévu (le retard reste et le montant compte deux fois), un budget de 3 250 € est refusé par le premier formulaire, et « Nouvelle tâche » écrit une tâche vide qui change le titre du planning.

Côté accessibilité, le contraste et le focus visible sont bons, mais on ne peut toujours pas créer une pièce au clavier, et Échap pour fermer un menu fait quitter le Planning, le Budget ou le Dossier. Sur les écrans moyens (861 à 1080 px, dont l'iPad 10,2 pouces en paysage), la barre du haut du plan passe sous le panneau. Le partage, lu dans le code, applique bien les rôles dans l'interface mais pas côté serveur.

Note globale : 7,5/10 à la 2e passe, 8/10 aujourd'hui. La vague A (une semaine, surtout des corrections S) ramènerait la confiance dans les chiffres et porterait l'application à 8,5 ; avec les vagues B et C, 9 est atteignable.

| | 2e passe | Aujourd'hui | Remarque |
|---|---|---|---|
| Note globale | 7,5 / 10 | 8 / 10 |  |
| Débutant (premier quart d'heure) | 8 / 10 | 8,5 / 10 |  |
| Téléphone (chantier) | 7 / 10 | 7,5 / 10 | 8,5 sans P1 et P2 |
| Tablette et fenêtres moyennes | 6 / 10 | 7,5 / 10 | barre du haut à 861–1080 px |
| Habitué sur ordinateur (pilotage) | 8 / 10 | 8,5 / 10 |  |
| Accessibilité | 7 (clair) · 5 (sombre) / 10 | 7 / 10 | clair et sombre égaux ; création au clavier impossible |

Constats par gravité : 1 bloquant, 7 importants, 8 de confort.

Trois priorités :

1. **P1** — une mesure relevée sur le téléphone ne doit jamais pouvoir faire disparaître une pièce (unité, vraisemblance, garde-fou).
2. **P2 + P3** — des montants justes : une dépense solde le paiement prévu, tout montant est accepté.
3. **P5 + P4** — créer une pièce au clavier, et un Échap qui ne fait pas quitter la page.

## Méthode

- Construction : `npm ci`, `npx vite build`, `npx vite preview --port 4173`. Aucun fichier de l'application modifié, aucune connexion au site de production ni à un compte. Les 10 parcours `e2e/` existants passent (`npm run e2e`, 10/10).
- Parcours Playwright/Chromium réels (3D par SwiftShader, `--use-gl=angle --use-angle=swiftshader`) : ordinateur 1440 × 900 et 1000 × 760 (débutant de zéro et maison d'exemple), fenêtres 1080, 1180 et 1280 px, iPad 10,2 pouces portrait et paysage (810 × 1080, 1080 × 810), iPad Pro 11 portrait, iPhone 13. Captures à deviceScaleFactor 2.
- Débutant : accueil → Commencer ma maison → projet Rénover → trois pièces (dont un chevauchement) → porte et fenêtre → 3D → visite → « Que voulez-vous faire en premier ? » → Planning, Budget, Dossier → Après travaux → Nouvelle tâche → Mes maisons. Habitué (?m=exemple) : les cinq onglets, menu ⋯, pastille, raccourcis V R M D F G I T K H E, Suppr puis Ctrl+Z, Échap. Téléphone : accueil (?appareil=telephone), Chantier, Plan, Tâches, Dépenses (dépense de 2 480 €), Plus (Dossier, 3D, Budget), mesure d'une largeur puis revue et application sur l'ordinateur dans le même navigateur, nouvelle maison sur téléphone puis « version complète ».
- Accessibilité : parcours au clavier seul (ordre de tabulation, focus visible, Échap), axe-core 4 (WCAG 2.0/2.1/2.2 A et AA, dont contraste) sur 16 écrans en clair et en sombre, contrôle de contraste du dépôt (`e2e/outils.ts`), mesure des cibles tactiles (taille réelle et zones étendues par ::after).
- Partage, comptes et administration : lus dans `src/account/gate.ts`, `api/share.ts`, `api/invite.ts`, `supabase/migrations/0001_init.sql` et `src/app/boot.ts` ; signalés « non testé en vrai ».
- Chaque constat indique s'il a été **vu en vrai** ou **lu dans le code**. Noms fictifs uniquement (Maison des Lilas, Élec Martin, adresse@exemple.fr).

## Vérification des constats de la 2e passe

| N | Constat | Statut | Preuve | Commentaire |
|---|---|---|---|---|
| N1 | Dossier de mairie vide sur téléphone | **corrigé** | [p3-33-tel-dossier](captures/p3-33-tel-dossier.png) | Le dossier occupe toute la hauteur, bouton « ← Retour ». Le fil des étapes déborde à droite (étapes 5 et suivantes coupées), sans gêne réelle. |
| N2 | Thème sombre : bandeau, rouges | **corrigé** | [p3-42-sombre-premiere-piece](captures/p3-42-sombre-premiere-piece.png) | Bandeau lisible, zéro écart de contraste (contrôle du dépôt et axe-core) sur 16 écrans en sombre. Nouveau défaut non textuel : fenêtres du plan en pavés noirs (P7). |
| N3 | Barre d'outils : débordement, libellés | **corrigé** | [p3-44-retour-plan-1440](captures/p3-44-retour-plan-1440.png) | Tâche en pleine page puis Plan : barre complète, « Plus » présent, rien sous le zoom. À 1000 px la barre du bas tient (Sélection en icône, choix assumé). C'est la barre du haut qui déborde entre 861 et 1080 px (P6). |
| N4 | Pièces superposées | **corrigé** | [p3-14-chevauchement](captures/p3-14-chevauchement.png) | Zone hachurée « Chevauche Séjour », puis Coller contre / Garder quand même / Annuler. Le message « Bravo ! … elle se collera toute seule » reste affiché pendant l'alerte. |
| N5 | Surfaces différentes selon l'écran | **partiel** | [p3-46-mes-maisons](captures/p3-46-mes-maisons.png), [p3-07-visite](captures/p3-07-visite.png) | Plan, fiches et revue de mesure cohérents au dixième. Reste « environ 21 m² » dans Mes maisons pour 20 m² sur le plan, et une surface de pièce qui baisse quand on dessine la voisine et ne vaut plus largeur × profondeur (P12). |
| N6 | Messages qui masquent l'action suivante | **partiel** | [p3-16-1000-fenetre](captures/p3-16-1000-fenetre.png), [p3-03-premiere-piece](captures/p3-03-premiere-piece.png) | À 1440 px : centrés au-dessus de la barre et de la sous-barre, fermés au changement d'onglet, en bas à droite en pleine largeur, « Annuler » jamais rogné. À 1000 px ils couvrent la pièce tout juste tracée ; le message du choix de projet persiste sous la bulle « Quelle pièce est-ce ? » (P16). |
| N7 | Budget et planning étroits sous 1100 px | **corrigé** | [p3-18-1000-budget](captures/p3-18-1000-budget.png), [p3-25-ipad-portrait-budget](captures/p3-25-ipad-portrait-budget.png) | Pleine largeur à 1000 px et sur iPad, une colonne, indicateurs 3 + 2, sélecteur « RDC ▾ », légende repliée. Résidu : barre de la 3D coupée à 1000 px (« Plomberie », P6). |
| N8 | Fausse alerte « Dépassement » | **corrigé** | [p3-10-budget-deux-enveloppes](captures/p3-10-budget-deux-enveloppes.png) | « Prévu + imprévus · à comparer à votre enveloppe », champ dans la carte. Un second champ d'enveloppe reste plus bas (P10). |
| N9 | « Créer une maison » affiche « Tâche créée » | **corrigé** | [p3-46-mes-maisons](captures/p3-46-mes-maisons.png) | Plus aucun message parasite (testé). |
| N10 | Plan du téléphone illisible | **partiel** | [p3-35-tel-mesure](captures/p3-35-tel-mesure.png), [p3-36-tel-mesure-notee](captures/p3-36-tel-mesure-notee.png) | La pièce touchée est cadrée au-dessus de la fiche, les autres noms masqués. Mais la fiche affiche des mètres et le formulaire des centimètres, sans contrôle de vraisemblance : une mesure en mètres détruit la pièce à la revue (P1). |
| N11 | Partage : rôle Artisan, personne sans compte | **partiel (non testé en vrai)** | — | Interface conforme : artisan en lecture, statut des tâches et dépenses permis. Mais règles serveur plus larges que la promesse, photos refusées à l'artisan, impasse pour une adresse sans compte (P8). |
| N12 | Vocabulaire portes, fenêtres, 3D, visite | **corrigé** | [p3-05-fenetre](captures/p3-05-fenetre.png), [p3-06-3d](captures/p3-06-3d.png) | « Que prévoyez-vous ? Rien, on la garde » sur portes et fenêtres ; 3D « À rénover · aucune tâche encore » cohérent avec la légende « Pas de travaux planifiés ». |
| N13 | Erreurs console | **corrigé** | — | Zéro erreur et zéro exception sur tous nos parcours (ordinateur, iPad, iPhone, clair, sombre). Seuls avertissements : ceux du pilote WebGL logiciel de test. |
| N14 | Écran de départ | **corrigé** | [p3-02-depart](captures/p3-02-depart.png) | Un seul choix de projet, rappel « nous proposerons d'abord : électricité, plomberie… » avec Changer ; Toit, + Étage, + Sous-sol après la 3e pièce ; plus de « Niveau ajouté ». |
| N15 | En-tête et cibles tactiles | **corrigé** | [p3-24-ipad-portrait-plan](captures/p3-24-ipad-portrait-plan.png), [p3-29-tel-chantier](captures/p3-29-tel-chantier.png) | Nom sur deux lignes au téléphone, visible sur iPad (tronqué « Maison de 1920 … » en portrait). Zones de toucher étendues à 44 px par ::after. Pastille réduite à un point de 861 à 1180 px (choix assumé). |
| N16 | Mes maisons | **corrigé** | [p3-46-mes-maisons](captures/p3-46-mes-maisons.png) | Un bouton principal, « ouverte il y a 9 minutes », Nouvelle maison avant l'exemple, titre sans cadre. |
| N17 | Planning : textes et repères | **corrigé** | [p3-09-planning-premier](captures/p3-09-planning-premier.png) | « Début dans 2 semaines · 2 semaines de chantier », mois capitalisés, légende sous la barre, « 16 à suivre ». |
| N18 | Dépense arrondie à l'euro | **corrigé** | — | 48,90 € conservé (test e2e du dépôt) ; montants corrects dans nos essais. P2 porte sur le solde des paiements, pas sur l'arrondi. |
| N19 | Clavier : menu ⋯ et fenêtres | **partiel** | [p3-21-echap-avant](captures/p3-21-echap-avant.png), [p3-22-echap-apres](captures/p3-22-echap-apres.png) | Menu ⋯ : flèches, Début, Fin, lettre initiale, Tab. Fenêtre de la pastille : le focus n'y entre pas et elle reste ouverte quand on tabule plus loin ; Échap y fait aussi quitter la page (P4). |
| N20 | 3D et visite : premières secondes | **partiel** | [p3-06-3d](captures/p3-06-3d.png), [p3-07-visite](captures/p3-07-visite.png), [p3-34-tel-3d](captures/p3-34-tel-3d.png) | 3D sans toit tant qu'aucune toiture n'est dessinée, consigne unique, plus de « Visiter cette pièce » pendant la visite. Mais la visite démarre face à un mur nu (la fenêtre est sur un autre mur) et, sur téléphone, légende et frise couvrent encore la moitié de la 3D. |
| N21 | Accueil sur téléphone | **corrigé** | [p3-28-tel-accueil](captures/p3-28-tel-accueil.png) | Logo et promesse en tête, « M'envoyer le lien par e-mail » avec enveloppe, « Commencer quand même ici ». |

Bilan : 15 corrigés, 6 partiels, 0 régression.

## Nouveaux constats

Gravité — Bloquant : empêche de réussir ou fait perdre des données. Important : trompe, ralentit ou exclut une partie du public. Confort : finition. Effort — S : moins de 2 jours, M : 3 à 8 jours, L : plus de 2 semaines.

| P | Gravité | Constat | Fréquence | Effort | Source |
|---|---|---|---|---|---|
| P1 | Bloquant | Une mesure relevée sur le téléphone peut faire disparaître une pièce | À chaque mesure tapée en mètres (la fiche du téléphone affiche des mètres) | S | Vu en vrai (iPhone 13 puis ordinateur 1440 px, même navigateur) ; cause confirmée dans le code |
| P2 | Important | Téléphone : une dépense notée ne solde pas le paiement prévu | À chaque paiement d'artisan réglé sur le chantier | M | Vu en vrai (iPhone 13, maison d'exemple) |
| P3 | Important | Premier chantier : un budget de 3 250 € est refusé | Dès qu'un montant n'est pas un multiple de 100 (5e étape du débutant) | S | Vu en vrai (1440 et 1000 px) ; réglages relus dans le code |
| P4 | Important | Échap pour fermer un menu fait aussi quitter Planning, Budget ou Dossier | Chaque Échap sur une page pleine largeur (clavier) | S | Vu en vrai (1440 px, exemple) ; cause dans le code |
| P5 | Important | Impossible de créer une pièce au clavier | Tous les utilisateurs clavier ou lecteur d'écran (bloquant pour eux) | M | Vu en vrai (clavier seul, 1440 px) ; structure du plan lue dans le code |
| P6 | Important | Entre 861 et 1080 px, la barre du haut du plan passe sous le panneau | Toujours à ces largeurs (iPad 10,2 pouces en paysage, portables en fenêtre partagée) | S | Vu en vrai et mesuré (1000, 1080, 1180, 1280 px, iPad) |
| P7 | Important | Thème sombre : les fenêtres du plan deviennent des pavés noirs | Utilisateurs en sombre (le thème Auto suit le système) | S | Vu en vrai (1440 px, exemple, thème sombre) |
| P8 | Important | Partage : droits de l'artisan tenus par l'interface seulement, photos refusées, adresse sans compte | À chaque partage avec un artisan | M | Lu dans le code, non testé en vrai |
| P9 | Confort | « Nouvelle tâche » écrit une tâche vide immédiatement | À chaque clic sur Nouvelle tâche | S | Vu en vrai (1440 px) |
| P10 | Confort | Budget : deux champs pour la même enveloppe | Tant que l'enveloppe n'est pas fixée | S | Vu en vrai (1440 et 1000 px) |
| P11 | Confort | Dossier : des affirmations sans données | Chaque nouvelle maison | S | Vu en vrai ; textes et valeurs par défaut lus dans le code |
| P12 | Confort | La surface d'une pièce change quand on dessine sa voisine | Chaque nouveau plan | S | Vu en vrai (1440 px) |
| P13 | Confort | Noms accessibles : nom de la maison masqué, lien retour sans nom sur téléphone | Utilisateurs de lecteur d'écran et de commande vocale | S | Mesuré (axe-core 4, WCAG 2.2 AA, 16 écrans en clair et sombre) |
| P14 | Confort | Sur téléphone, une maison commencée sans contenu disparaît | Premier lancement sur téléphone | S | Vu en vrai (iPhone 13) ; cause dans le code |
| P15 | Confort | Téléphone : les retards ne sont pas signalés tâche par tâche | Chaque ouverture du Chantier avec un retard | S | Vu en vrai (iPhone 13, exemple) |
| P16 | Confort | Finitions relevées en passant | Variable | S | Vu en vrai |

### P1. Une mesure relevée sur le téléphone peut faire disparaître une pièce

- **Gravité** : Bloquant · **Fréquence** : À chaque mesure tapée en mètres (la fiche du téléphone affiche des mètres) · **Effort** : S · **Source** : Vu en vrai (iPhone 13 puis ordinateur 1440 px, même navigateur) ; cause confirmée dans le code

**Ce qu'on voit**

Sur le téléphone, la fiche du Séjour affiche « 9,1 m² · 3,55 m × 2,65 m » et les boutons « Largeur · 3,55 m ». Le formulaire qui s'ouvre compare « Sur le plan (cm) 355 → Mesuré (cm) ». En tapant 3,40 (la largeur lue sur le mètre), la mesure est enregistrée sans question : « Largeur : 3,55 m → 0,03 m · à revoir sur grand écran ».

Sur l'ordinateur, le bandeau annonce « écart −352 cm », « Séjour : 9,1 → -0,2 m² », « Cuisine : 5,5 → 14,8 m² », et le bouton « Appliquer au plan » reste actif. Une fois appliqué, le Séjour passe à 0 m² et disparaît du plan : la Cuisine prend sa place, avec la porte et la fenêtre du Séjour. Seul Annuler répare.

Cause (code) : le formulaire du téléphone n'exige que v > 0 ; `measEffect` ne refuse l'application que si une pièce voisine devient trop petite, jamais la pièce mesurée elle-même.

![P1 — constat](captures/p3-35-tel-mesure.png)
![P1 — constat](captures/p3-36-tel-mesure-notee.png)
![P1 — constat](captures/p3-37-ordi-revue-mesure.png)
![P1 — constat](captures/p3-38-ordi-mesure-appliquee.png)

**Pourquoi c'est un problème**

Perte silencieuse d'une pièce, propagée au budget (surfaces), à la 3D et au dossier de mairie. Le suivi annonçait « application refusée si une pièce deviendrait trop petite » et N10 demandait déjà une saisie dans l'unité affichée. C'est la boucle phare du mode chantier : un seul accident suffit à perdre la confiance dans l'outil.

**Recommandation**

- Saisir dans l'unité de la fiche (m), avec le rappel « soit 340 cm ».
- Contrôle de vraisemblance sur le téléphone : au-delà de 30 % d'écart, « 3,40 cm, vraiment ? Vous vouliez sans doute 3,40 m » avec deux boutons.
- Dans `measEffect`, refuser aussi quand la pièce mesurée descend sous 30 cm ou que sa surface devient nulle ; afficher « impossible » au lieu d'une surface négative, désactiver Appliquer et proposer « Corriger en 3,40 m ».
- Tests e2e : mesure 3,40 dans un champ en cm → confirmation demandée ; revue d'une mesure absurde → Appliquer désactivé.

**Maquette** : [mockup-01-mesure.html](mockup-01-mesure.html)

![P1 — proposé](apres-01-mesure.png)

**Fichiers concernés** : src/app/phone.ts (formulaire data-pmform, l. 149–150 et 330–335), src/app/measfx.ts (measEffect, l. 16–45), revue des mesures sur le plan (src/app/panels.ts)

### P2. Téléphone : une dépense notée ne solde pas le paiement prévu

- **Gravité** : Important · **Fréquence** : À chaque paiement d'artisan réglé sur le chantier · **Effort** : M · **Source** : Vu en vrai (iPhone 13, maison d'exemple)

**Ce qu'on voit**

Dépenses › Noter une dépense : 2 480 € sur « Électricité RDC », le montant exact de la « Situation de travaux (40 %) » en retard. Ensuite Payé passe de 36 900 à 39 380 € et Reste de 70 400 à 67 920 €, mais la situation de 2 480 € reste dans « En retard » et l'accueil Chantier affiche toujours « 6 paiements en retard · 14 070 € ».

Les lignes « En retard » de l'onglet Dépenses ne sont pas des boutons : on ne peut pas marquer un paiement prévu comme payé depuis le téléphone (c'est possible sur ordinateur, ronds de « Prochains paiements » et fiche de la tâche).

![P2 — constat](captures/p3-31-tel-depenses.png)
![P2 — constat](captures/p3-47-tel-depense-form.png)
![P2 — constat](captures/p3-32-tel-depense-notee.png)

**Pourquoi c'est un problème**

Le même paiement est compté payé et encore dû : le reste à payer et les alertes deviennent faux. C'est précisément le geste du chantier (l'artisan présente sa situation, on la règle).

**Recommandation**

- Rendre chaque paiement attendu actionnable sur le téléphone : « Marquer payé aujourd'hui ».
- En notant une dépense, si la tâche a un paiement prévu non réglé du même montant (ou proche), proposer « C'est la Situation de travaux (40 %) ? Oui, la solder ».
- Afficher le retard sur chaque ligne de tâche (« en retard de 16 jours ») plutôt qu'une note globale en bas (voir P15).

**Maquette** : [mockup-02-depense-paiement.html](mockup-02-depense-paiement.html)

![P2 — proposé](apres-02-depense-paiement.png)

**Fichiers concernés** : src/app/phone.ts (liste des dépenses l. 110–115, vExp l. 117–130, enregistrement l. 317–328), src/app/pay.ts (data-tpaytog)

### P3. Premier chantier : un budget de 3 250 € est refusé

- **Gravité** : Important · **Fréquence** : Dès qu'un montant n'est pas un multiple de 100 (5e étape du débutant) · **Effort** : S · **Source** : Vu en vrai (1440 et 1000 px) ; réglages relus dans le code

**Ce qu'on voit**

« Que voulez-vous faire en premier ? » › Budget approximatif 3250 › « Ajouter ce chantier » : rien ne se passe, sinon la bulle du navigateur « Veuillez saisir une valeur valide. Les deux valeurs valides les plus proches sont 3200 et 3300 » (affichée en anglais dans notre navigateur de test). Le champ est un `type=number step=100`.

Même réglage ailleurs : budget prévu et déjà payé de la tâche (pas de 100), enveloppe (1 000), devis et paiements (10). Ces champs-là enregistrent quand même (pas de formulaire), mais les flèches et la molette sautent de 100 ou 1 000 et les montants s'affichent bruts (« 4500 »).

![P3 — constat](captures/p3-08-budget-refuse.png)

**Pourquoi c'est un problème**

Un débutant donne un chiffre de devis réel (3 250 €) ; être bloqué à l'étape qui conclut le parcours guidé, par un message technique, casse l'élan. Une bulle hors de l'application ne suit ni le vocabulaire ni la langue de l'application.

**Recommandation**

- Champs de montant en texte (`inputmode=decimal`), lecture tolérante (espaces, virgule, « 3 250 € »), affichage formaté.
- Supprimer les `step` sur les montants (ou `step=any`) ; garder des pas uniquement pour les durées.
- Messages de validation de l'application, en français, sous le champ.

**Maquette** : [mockup-03-montants-et-taches.html](mockup-03-montants-et-taches.html)

![P3 — proposé](apres-03-montants-et-taches.png)

**Fichiers concernés** : src/app/first.ts:47, src/app/panels.ts:218–219, 247, 251, src/app/wide.ts:28, 35, 38, src/app/pay.ts:74, 79

### P4. Échap pour fermer un menu fait aussi quitter Planning, Budget ou Dossier

- **Gravité** : Important · **Fréquence** : Chaque Échap sur une page pleine largeur (clavier) · **Effort** : S · **Source** : Vu en vrai (1440 px, exemple) ; cause dans le code

**Ce qu'on voit**

Dossier défilé jusqu'aux questions, menu ⋯ ouvert, Échap : le menu se ferme et l'application revient au Plan, onglet Plan allumé ; la position dans le Dossier est perdue. Même chose depuis Budget et Planning, et avec la fenêtre de la pastille d'enregistrement. Échap seul sur le Budget renvoie aussi au Plan. Sur une tâche, Échap revient bien au Planning.

Cause : le gestionnaire global (`nav.ts:152`, Échap → retour) s'exécute aussi pour les Échap déjà traités par le menu (`hmenu.ts:73`) et la pastille (`save.ts:92`).

![P4 — constat](captures/p3-21-echap-avant.png)
![P4 — constat](captures/p3-22-echap-apres.png)

**Pourquoi c'est un problème**

Échap est le geste réflexe pour fermer un menu ; perdre la page et sa position punit l'utilisateur clavier et contredit le travail fait sur N19.

**Recommandation**

- Dans les gestionnaires du menu et des fenêtres, `preventDefault()` + `stopPropagation()` ; dans `nav.ts`, ignorer un Échap `defaultPrevented`.
- Sur une page de premier niveau (Planning, Budget, Dossier, Maison), Échap ne navigue pas ; il ne remonte que d'une sous-page (tâche, Quantités, Suivi).
- Test e2e : menu ⋯ ouvert sur Dossier, Échap → toujours sur Dossier.

**Fichiers concernés** : src/app/nav.ts:152, src/app/hmenu.ts:73, src/app/save.ts:92

### P5. Impossible de créer une pièce au clavier

- **Gravité** : Important · **Fréquence** : Tous les utilisateurs clavier ou lecteur d'écran (bloquant pour eux) · **Effort** : M · **Source** : Vu en vrai (clavier seul, 1440 px) ; structure du plan lue dans le code

**Ce qu'on voit**

La tabulation est bonne partout (focus visible de 3 px, ordre logique de l'en-tête au panneau). Mais après « Commencer le dessin », le focus retombe sur la page ; le plan (`svg` « Éditeur de plan ») n'est pas focalisable, n'a pas de rôle et n'annonce pas ses pièces. Une pièce ne se crée qu'en glissant : les raccourcis (R, D, F…) choisissent l'outil, mais il faut toujours la souris pour poser.

Une fois des pièces dessinées, la liste du panneau permet de les ouvrir, de changer leurs dimensions et de les déplacer aux flèches : c'est la création qui manque. Les étapes de « Vos premiers pas » s'annoncent « 1Tracer une première pièceLe séjour, par exemple ».

![P5 — constat](captures/p3-43-focus-perdu.png)

**Pourquoi c'est un problème**

WCAG 2.1.1 (clavier) sur la tâche centrale de l'application. Un formulaire par dimensions sert aussi ceux qui ont déjà des cotes (plan de notaire, métré).

**Recommandation**

- Bouton « Ajouter une pièce par ses dimensions… » (type, largeur, profondeur, à côté de…) sur l'écran de départ, dans le panneau Plan et à la touche A ; la pièce se colle au mur commun comme au tracé.
- Après « Commencer le dessin », placer le focus sur l'outil Pièce ou sur ce bouton.
- Plan : `role=group` et nom « Plan du rez-de-chaussée, 3 pièces » ; pièces en boutons focalisables (« Séjour, 9,1 m² ») ; portes et fenêtres posables depuis la fiche de la pièce (« Ajouter une porte sur le mur nord »).

**Maquette** : [mockup-04-piece-au-clavier.html](mockup-04-piece-au-clavier.html)

![P5 — proposé](apres-04-piece-au-clavier.png)

**Fichiers concernés** : src/app/panels.ts (vStart, data-picktool), src/app/plan.ts (rendu du svg), src/app/nav.ts (clavier), src/app/steps.ts

### P6. Entre 861 et 1080 px, la barre du haut du plan passe sous le panneau

- **Gravité** : Important · **Fréquence** : Toujours à ces largeurs (iPad 10,2 pouces en paysage, portables en fenêtre partagée) · **Effort** : S · **Source** : Vu en vrai et mesuré (1000, 1080, 1180, 1280 px, iPad)

**Ce qu'on voit**

La zone du plan fait 560 px à 1000 px et 640 px à 1080 px ; la barre (Pièces, Électricité, Plomberie, Aujourd'hui, Après travaux, ?, Affichage) en mesure 723. À 1080 px « Affichage » est caché sous le panneau ; à 1000 px « Après travaux » est coupé, « ? » et « Affichage » invisibles. La barre défile horizontalement (`overflow:auto`), sans rien qui l'indique.

Dans la 3D à 1000 px, « Plomberie » est coupé. À 1180 px et plus, et sur iPad portrait, rien n'est coupé.

![P6 — constat](captures/p3-15-1000-piece.png)
![P6 — constat](captures/p3-27-ipad-paysage-barre.png)
![P6 — constat](captures/p3-17-1000-3d.png)

**Pourquoi c'est un problème**

« Après travaux » est une notion centrale (extensions, démolitions, dossier) et « Affichage » n'existe qu'ici. La tablette est l'appareil désigné pour concevoir.

**Recommandation**

- Repli mesuré par ResizeObserver, dans cet ordre : Affichage en icône, calques en « Pièces ▾ », puis Aujourd'hui / Après en bascule unique. Jamais de défilement caché.
- Même règle pour la barre de la 3D.
- Test e2e : à 1000 et 1080 px, chaque bouton des barres est entièrement visible et cliquable.

**Maquette** : [mockup-05-barre-haut.html](mockup-05-barre-haut.html)

![P6 — proposé](apres-05-barre-haut.png)

**Fichiers concernés** : src/app/tools.ts (barre .tz-top), src/styles.css (media 861–1180 px), barre de la 3D (src/app/scene3d.ts, src/app/tools.ts)

### P7. Thème sombre : les fenêtres du plan deviennent des pavés noirs

- **Gravité** : Important · **Fréquence** : Utilisateurs en sombre (le thème Auto suit le système) · **Effort** : S · **Source** : Vu en vrai (1440 px, exemple, thème sombre)

**Ce qu'on voit**

Sur le plan du rez-de-chaussée en sombre, les fenêtres des façades (symbole blanc à traits en clair) sont des rectangles noirs pleins, indiscernables d'un trou dans le mur ou d'une porte. Les textes, eux, passent tous les contrôles de contraste.

![P7 — constat](captures/p3-40-sombre-plan.png)
![P7 — constat](captures/p3-41-sombre-fenetres-zoom.png)

**Pourquoi c'est un problème**

Le plan est l'écran principal ; sans fenêtres lisibles, impossible de vérifier ce qu'on a posé. WCAG 1.4.11 (contraste des éléments graphiques, 3:1).

**Recommandation**

- Dessiner le symbole des fenêtres avec les jetons du thème (fond `--paper`, traits `--ink`) plutôt qu'en couleurs fixes.
- Ajouter une capture du plan en sombre au test de contraste (éléments non textuels).

**Fichiers concernés** : src/app/openings.ts et src/app/plan.ts (rendu des ouvertures), src/styles.css (thème sombre)

### P8. Partage : droits de l'artisan tenus par l'interface seulement, photos refusées, adresse sans compte

- **Gravité** : Important · **Fréquence** : À chaque partage avec un artisan · **Effort** : M · **Source** : Lu dans le code, non testé en vrai

**Ce qu'on voit**

Interface : `boot.ts` met l'artisan en lecture (S.ro) avec des exceptions (statut des tâches, dépenses) : conforme à N11.

Serveur : `can_write` autorise l'artisan à écrire toute la collection `tasks` (budget prévu, devis, paiements, dates), pas seulement le statut. La carte promet « Ne modifie ni le plan ni le budget prévu » : seule l'interface tient cette promesse.

Photos : le bouton « Photo » du Chantier est désactivé pour l'artisan sans explication ; le formulaire de dépense lui propose « Photo du ticket » alors que le stockage n'accepte que propriétaires et co-propriétaires (`assets_write`) : l'envoi échoue (« Le ticket n'a pas pu être envoyé : dépense notée sans photo »).

Adresse sans compte : le message demande d'écrire « à l'administrateur de Ma Réno » sans dire comment, puis de « partager à nouveau ». Des erreurs serveur remontent brutes (« rôle : … », « membres : … », « (pas membre) »).

**Pourquoi c'est un problème**

Le partage avec l'artisan est la promesse du compte. Des droits annoncés mais non garantis côté serveur, et une fonction (photo) proposée puis refusée, abîment la confiance des deux côtés.

**Recommandation**

- Limiter côté serveur l'artisan à ce qu'on lui promet (fonction RPC qui ne modifie que st, photos et dépenses, ou collection dédiée), avec un test SQL.
- Autoriser les photos de chantier et de ticket de l'artisan dans un dossier à part, ou masquer ces boutons avec une phrase qui explique.
- Adresse sans compte : bouton « Demander un compte pour cette adresse » qui prévient l'administrateur, invitation « en attente » visible dans Membres.
- Traduire les erreurs serveur ; vérifier tout le parcours avec un compte de test.

**Fichiers concernés** : supabase/migrations/0001_init.sql (can_write, assets_write), src/app/boot.ts (S.ro, S.art), src/app/phone.ts (roStr, formulaire de dépense), src/account/gate.ts (RDET l. 911–915, messages l. 974), api/share.ts

### P9. « Nouvelle tâche » écrit une tâche vide immédiatement

- **Gravité** : Confort · **Fréquence** : À chaque clic sur Nouvelle tâche · **Effort** : S · **Source** : Vu en vrai (1440 px)

**Ce qu'on voit**

Planning › Nouvelle tâche : « Tâche créée · Annuler », fiche « Nouvelle tâche », lot Autre, 0 €, début aujourd'hui. En revenant au Planning sans rien saisir, elle reste : le titre passe de « Début dans 2 semaines · 2 semaines de chantier » à « Encore 4 semaines de chantier », « 0 tâche terminée sur 2 ».

![P9 — constat](captures/p3-12-nouvelle-tache.png)
![P9 — constat](captures/p3-13-planning-tache-vide.png)

**Pourquoi c'est un problème**

Un essai abandonné fausse la phrase la plus lue du planning et le compte des tâches ; le formulaire guidé du premier chantier, bien meilleur, n'est pas réutilisé.

**Recommandation**

- Ouvrir le court formulaire du premier chantier (travail, pièces, date, durée, budget) et n'écrire qu'à la validation.
- À défaut, supprimer automatiquement une tâche jamais modifiée quand on la quitte.

**Maquette** : [mockup-03-montants-et-taches.html](mockup-03-montants-et-taches.html)

![P9 — proposé](apres-03-montants-et-taches.png)

**Fichiers concernés** : src/app/nav.ts et src/app/panels.ts (data-new), src/app/first.ts

### P10. Budget : deux champs pour la même enveloppe

- **Gravité** : Confort · **Fréquence** : Tant que l'enveloppe n'est pas fixée · **Effort** : S · **Source** : Vu en vrai (1440 et 1000 px)

**Ce qu'on voit**

La carte « Votre enveloppe totale » est vide (« Ex. : 40000 ») et, sous le tableau par lot, « Enveloppe totale (€) » affiche 0.

![P10 — constat](captures/p3-10-budget-deux-enveloppes.png)

**Pourquoi c'est un problème**

Deux saisies pour une valeur, l'une vide et l'autre à zéro : on se demande laquelle compte.

**Recommandation**

- Garder la seule carte ; sous le tableau, ne laisser que Imprévus (%) et Aides attendues.

**Fichiers concernés** : src/app/wide.ts:28 et 35

### P11. Dossier : des affirmations sans données

- **Gravité** : Confort · **Fréquence** : Chaque nouvelle maison · **Effort** : S · **Source** : Vu en vrai ; textes et valeurs par défaut lus dans le code

**Ce qu'on voit**

Maison sans adresse : « Détecté d'après l'emplacement de la maison » sous la question zone U ; « Toiture 2 pans 40° · ardoise naturelle · Dessiner la toiture » alors qu'aucune toiture n'est dessinée ; réponses déjà remplies (rue : Oui ; toiture, terrain, dérogation : Non) sans que l'utilisateur les ait données ; étiquette « TOITURE » encore bleue. Le verdict (« Pas d'autorisation : rien ne change à l'extérieur ») est juste pour ce plan.

![P11 — constat](captures/p3-11-dossier.png)

**Pourquoi c'est un problème**

Le Dossier engage auprès de la mairie : une réponse « Non » supposée ou une toiture inventée peuvent faire croire qu'une vérification a eu lieu.

**Recommandation**

- « Détecté… » seulement avec une adresse, sinon « Situez la maison pour le détecter ».
- Toiture « pas encore dessinée ».
- Réponses par défaut marquées « supposé, à confirmer » (ou vides), étiquette aux couleurs neutres.

**Fichiers concernés** : src/app/dossier.ts (valeurs par défaut l. 34, questions l. 101, toiture l. 114)

### P12. La surface d'une pièce change quand on dessine sa voisine

- **Gravité** : Confort · **Fréquence** : Chaque nouveau plan · **Effort** : S · **Source** : Vu en vrai (1440 px)

**Ce qu'on voit**

Séjour tracé 355 × 265 cm = 9,4 m² ; après la Cuisine 9,3 m², après la Chambre 9,1 m². La fiche de visite affiche « Surface 9,1 m² » et « Dimensions 355 × 265 cm ». Mes maisons dit « environ 21 m² », le plan 20 m², le Dossier 20,6 m² de plancher (nommée).

![P12 — constat](captures/p3-04-trois-pieces.png)
![P12 — constat](captures/p3-07-visite.png)
![P12 — constat](captures/p3-46-mes-maisons.png)

**Pourquoi c'est un problème**

C'est la règle choisie en N5 (murs communs déduits), mais elle n'est dite nulle part : un chiffre qui bouge sans action semble une erreur.

**Recommandation**

- Bulle « ? » à côté de la surface : « murs communs déduits ».
- Afficher les dimensions intérieures réelles (350 × 260) à côté de la surface habitable.
- Même chiffre dans Mes maisons que sur le plan.

**Fichiers concernés** : src/app/derive.ts, src/app/surfaces.ts, src/app/walk.ts (fiche de visite), src/account/gate.ts (localSummary)

### P13. Noms accessibles : nom de la maison masqué, lien retour sans nom sur téléphone

- **Gravité** : Confort · **Fréquence** : Utilisateurs de lecteur d'écran et de commande vocale · **Effort** : S · **Source** : Mesuré (axe-core 4, WCAG 2.2 AA, 16 écrans en clair et sombre)

**Ce qu'on voit**

Seules deux erreurs axe-core. Le bouton de l'en-tête a pour nom « Compte et maison », qui remplace le texte visible « Maison de 1920 (exemple) » : le lecteur d'écran ne dit jamais dans quelle maison on est, et la commande vocale « Maison de 1920 » échoue (WCAG 2.5.3). Sur téléphone, le lien retour (Mes maisons) n'a pas de nom.

**Pourquoi c'est un problème**

Avec plusieurs maisons, savoir où l'on est vaut aussi pour qui n'y voit pas.

**Recommandation**

- Nom du bouton : « Maison de 1920 (exemple) · compte et renommage ».
- `aria-label="Mes maisons"` sur le lien retour.
- Étapes : numéro en `aria-hidden`, titre et description séparés.

**Fichiers concernés** : index.html (#brand, #homeb), src/app/boot.ts, src/app/steps.ts

### P14. Sur téléphone, une maison commencée sans contenu disparaît

- **Gravité** : Confort · **Fréquence** : Premier lancement sur téléphone · **Effort** : S · **Source** : Vu en vrai (iPhone 13) ; cause dans le code

**Ce qu'on voit**

« Commencer quand même ici » ouvre « Ma maison » (Chantier, Plus › Télécharger une copie), mais rien n'est écrit tant qu'on n'a rien saisi : après rechargement ou « Afficher la version complète », l'écran dit « Créez votre première maison pour commencer ».

![P14 — constat](captures/p3-39-tel-rechargement.png)

**Pourquoi c'est un problème**

L'application dit qu'une maison existe puis qu'il n'y en a pas : petite perte de confiance au tout premier contact.

**Recommandation**

- Écrire la maison (nom, date) dès sa création.
- Ou, tant qu'elle est vide, ne pas proposer de copie et dire « Rien encore à garder ».

**Fichiers concernés** : src/account/gate.ts (openLocal, localSummary l. 443), src/app/phone.ts:297

### P15. Téléphone : les retards ne sont pas signalés tâche par tâche

- **Gravité** : Confort · **Fréquence** : Chaque ouverture du Chantier avec un retard · **Effort** : S · **Source** : Vu en vrai (iPhone 13, exemple)

**Ce qu'on voit**

Le 23 décembre, « Électricité RDC (mise aux normes) · fin prévue 7 déc. » est affichée « En cours » sans marque de retard ; une note globale « N tâches en retard sur le planning » arrive plus bas, sans dire lesquelles. La frise de l'ordinateur, elle, les entoure en rouge.

![P15 — constat](captures/p3-29-tel-chantier.png)

**Pourquoi c'est un problème**

Sur le chantier, on veut savoir d'un coup d'œil quel artisan est en retard.

**Recommandation**

- « en retard de 16 jours » sur la ligne, dans la couleur des retards, comme la frise.

**Maquette** : [mockup-02-depense-paiement.html](mockup-02-depense-paiement.html)

![P15 — proposé](apres-02-depense-paiement.png)

**Fichiers concernés** : src/app/phone.ts (vChantier l. 70–82, row)

### P16. Finitions relevées en passant

- **Gravité** : Confort · **Fréquence** : Variable · **Effort** : S · **Source** : Vu en vrai

**Ce qu'on voit**

Le message du choix de projet (« Projet : rénover : nous proposerons… ») reste pendant le premier tracé et passe sous la bulle « Quelle pièce est-ce ? », texte coupé. À 1000 px, les messages couvrent la pièce tout juste tracée.

La bascule Aujourd'hui / Après travaux affiche un message avec « Annuler » alors que c'est un changement de vue.

Budget sur iPad : « Survolez un lot : ses pièces s'allument » alors qu'on touche (le toucher fonctionne). Ronds « Marquer comme payé » de 26 px sans zone de toucher étendue sur tablette.

Liste des raccourcis incomplète : T (mètre), K (cote), G (escalier), I (poutre), R (pivoter) existent mais n'y figurent pas.

Bandeau de l'exemple de trois largeurs (panneau, page pleine largeur, tâche) ; sur téléphone il occupe environ 70 px en tête de chaque fiche.

Visite : « À rénover · aucune tâche encore » puis « Prévu : Rénover · aucune tâche encore » dans la même fiche ; « Ajouter une tâche ici » et « Ajouter une porte ou une fenêtre » sur deux lignes.

Planning : la carte d'avancement (terminées en orange, en cours en jaune) et la frise (gris, hachures) n'utilisent pas les mêmes codes.

![P16 — constat](captures/p3-03-premiere-piece.png)
![P16 — constat](captures/p3-16-1000-fenetre.png)
![P16 — constat](captures/p3-23-raccourcis.png)
![P16 — constat](captures/p3-25-ipad-portrait-budget.png)

**Pourquoi c'est un problème**

Pris un à un, mineurs ; ensemble, ils donnent l'impression d'un produit pas tout à fait fini sur les écrans moyens et tactiles.

**Recommandation**

- Fermer le message de projet quand une bulle s'ouvre ; à moins de 600 px de zone de plan, placer les messages en haut de la zone.
- Pas d'« Annuler » sur un changement de vue.
- « Touchez ou survolez un lot » ; zone de toucher étendue (::after) sur `.pck`.
- Compléter la liste des raccourcis ; une seule largeur de bandeau ; bandeau replié en une ligne sur téléphone.
- Une seule ligne d'état dans la fiche de visite ; mêmes couleurs de statut partout.

**Fichiers concernés** : src/app/save.ts (messages), src/app/first.ts, src/app/wide.ts, src/app/pay.ts, src/app/panels.ts (raccourcis), src/app/walk.ts, src/styles.css

## Feuille de route proposée

### Vague A — Protéger les données (1 semaine)

Que les chiffres et le plan ne puissent pas être abîmés par une saisie ordinaire.

- P1 · Une mesure relevée sur le téléphone peut faire disparaître une pièce (S)
- P2 · Téléphone : une dépense notée ne solde pas le paiement prévu (M)
- P3 · Premier chantier : un budget de 3 250 € est refusé (S)
- P10 · Budget : deux champs pour la même enveloppe (S)
- P9 · « Nouvelle tâche » écrit une tâche vide immédiatement (S)

### Vague B — Clavier et lecteur d'écran (1 à 2 semaines)

La tâche centrale faisable sans souris, Échap prévisible.

- P4 · Échap pour fermer un menu fait aussi quitter Planning, Budget ou Dossier (S)
- P5 · Impossible de créer une pièce au clavier (M)
- P13 · Noms accessibles : nom de la maison masqué, lien retour sans nom sur téléphone (S)

### Vague C — Écrans moyens et thème sombre (1 semaine)

Une tablette en paysage et le thème sombre aussi soignés que l'ordinateur en clair.

- P6 · Entre 861 et 1080 px, la barre du haut du plan passe sous le panneau (S)
- P7 · Thème sombre : les fenêtres du plan deviennent des pavés noirs (S)
- P16 · Finitions relevées en passant (S)

### Vague D — Partage et dossier (2 semaines, avec un compte de test)

Les promesses de droits garanties côté serveur, un dossier qui ne suppose rien.

- P8 · Partage : droits de l'artisan tenus par l'interface seulement, photos refusées, adresse sans compte (M)
- P11 · Dossier : des affirmations sans données (S)

### Vague E — Finitions (au fil de l'eau)

- P12 · La surface d'une pièce change quand on dessine sa voisine (S)
- P14 · Sur téléphone, une maison commencée sans contenu disparaît (S)
- P15 · Téléphone : les retards ne sont pas signalés tâche par tâche (S)

Note attendue : 8,5/10 après la vague A, 9/10 après les vagues B et C.

Pour chaque vague, ajouter à `e2e/` : mesure aberrante refusée (iPhone puis ordinateur, même stockage), dépense qui solde un paiement, budget de 3 250 € accepté, Échap sur Dossier avec menu ouvert, création d'une pièce au clavier seul, boutons des barres entièrement visibles à 1000 et 1080 px, axe-core sur les écrans principaux en clair et sombre, plan en sombre (contraste non textuel).

## Fichiers de ce dossier

- `captures/p3-NN-sujet.png` : captures de l'application (facteur 2), 47 écrans.
- `mockup-0N-sujet.html` : maquettes autonomes des recommandations importantes ; `apres-0N-sujet.png` : leur rendu.
- `index.html` : ce rapport mis en page, autonome (les images sont des fichiers voisins).
