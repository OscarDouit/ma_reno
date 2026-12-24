# Suivi de la feuille de route UX

L'audit (`rapport.md`, version mise en page `index.html`) est la feuille de route de développement, validée le 22 décembre 2026.
Une deuxième passe d'audit sera faite quand les trois vagues seront terminées.

Statuts : à faire · en cours · fait (avec le commit).

| # | Constat | Vague | Statut |
|---|---|---|---|
| 1 | Accueil sans mur de connexion | 1 | fait |
| 2 | Exemple séparé, « Nouvelle maison » toujours disponible | 1 | fait : exemple en bac à sable (?m=exemple, bandeau permanent), plusieurs maisons sur l'appareil (?m=local-…), « Nouvelle maison » toujours visible |
| 7 | Sauvegarde visible, texte de partage corrigé | 1 | fait : pastille (enregistré, enregistrement, hors ligne · N en attente, erreur), fenêtre au clic avec Réessayer, Télécharger une copie (.json, rouvrable via Nouvelle maison), J'ai un compte |
| 10 | Messages d'action mieux placés, Annuler permanent | 1 | fait : Annuler/Rétablir dans l'en-tête (Annuler seul sur téléphone) |
| 11 | Onglet actif juste, fil d'Ariane | 1 | fait : onglet d'origine gardé, fil d'Ariane « Planning › tâche », « Planning › Suivi des travaux », « Budget › Quantités » |
| 14 | Contrastes (encre sur orange, liens, avertissements) | 1 | fait : orange des avertissements #e08a00 → #b45309, vert #1f9d55 → #15803d (≥ 4,5:1) |
| 15 | Focus clavier enfermé dans les fenêtres | 1 | fait |
| 16a | Confirmation du retrait d'un membre | 1 | fait |
| 20 | Aides persistantes, visibles sur téléphone | 1 | fait |
| 3 | Téléphone : mode chantier, plan en lecture seule, « Noter une mesure » | 2 | fait : détection (plus petit côté < 600 px + tactile, sortie « Afficher la version complète »), accueil Chantier (Photo, Dépense, Mesure, en cours, retards), tâches à cocher, photos, dépenses, plan en lecture seule, « Noter la mesure réelle » puis revue Appliquer/Ignorer sur grand écran, écran « Ceci se prépare sur un grand écran ». Reste : code QR (remplacé par « Partager le lien »), aperçu en pointillés de l'effet d'une mesure |
| 4 | Téléphone : onglets en bas | 2 | fait : Chantier · Plan · Tâches · Dépenses · Plus ; en-tête : retour, nom de la maison, pastille, Annuler |
| 5 | Première pièce : « Quelle pièce est-ce ? » | 2 | fait : bulle ancrée à la pièce, nom automatique, encouragement vers l'étape suivante ; fiche simplifiée (« Plus de détails » replié) ; « Plusieurs » dans la barre d'outils |
| 6 | Démarrage guidé, « Vos premiers pas » | 2 | fait : « Comment voulez-vous commencer ? », liste de 5 étapes cochées automatiquement, panneaux et calques masqués tant qu'il n'y a pas de pièce |
| 8 | Barre d'outils libellée et regroupée | 2 | fait : Sélection/Déplacer/Plusieurs · Dessiner · Poser · Mesurer (menu Mètre/Cote avec raccourcis) · Décalquer un plan ; repli dans « Plus » |
| 9 | Vocabulaire expliqué | 2 | fait : Aujourd'hui / Après travaux, Mur porteur, « Que prévoyez-vous ? » (statut et état fusionnés), bulles « ? », glossaire « Les mots du bâtiment » |
| 12 | Avancement unifié | 3 | fait : encart principal = tâches (terminées, en cours, à venir) ; « Suivi des ouvrages posés » en ligne secondaire |
| 13 | Planning et budget en pleine largeur | 3 | fait (≥ 1100 px) : indicateurs, tableau par lot, paiements, export tableur (CSV) ; frise (Gantt) par lot avec aujourd'hui et retards ; tâche ouverte en pleine page. Reste : vignette 3D liée au survol d'un lot |
| 16b | Partage : cartes de rôle | 3 | fait : 3 cartes (peut / ne peut pas / exemple), bouton unique « Envoyer l'invitation par e-mail », lien en option |
| 17 | Fiche tâche | 3 | fait : titre sur plusieurs lignes, résumé Prévu / Payé / Reste, « Déjà payé » masqué quand il y a des paiements, boutons courts |
| 18 | « Mes maisons » : appel à la connexion, état vide | 3 | fait : un seul « J'ai un compte », rappel court en bas, carte « Nouvelle maison » avec bouton et promesse, bouton « Continuer » sur chaque carte |
| 19 | Système visuel unifié | 3 | fait : système documenté en tête de styles.css (4 boutons, statuts, échelles), jetons --ok/--bad/--t1…/--s1…, un seul style de lien, rouges unifiés, bleu du Dossier retiré, « Tout » n'est plus noir |
| 21 | Visite 3D guidée | 3 | fait : mode d'emploi à l'entrée, mini-plan cliquable, panneau qui suit la pièce visitée |
| 22 | Administration | 3 | fait : une action principale par ligne, menu ⋯ (Suspendre, Supprimer), recherche, filtres par statut, retour compact sur téléphone |
| 23 | Dossier d'urbanisme aligné | 3 | fait : verdict en carte encre, « Pourquoi ? » dépliable, codes DPC expliqués, « À préparer » neutre, étapes auto expliquées, vocabulaire Aujourd'hui / Après travaux |
| 24 | Menu du compte | 3 | fait : bouton « Partager » dans l'en-tête (propriétaire, co-propriétaire) ; renommage direct en touchant le nom (crayon ✎) ; menu ⋯ (renommer, compte ou partage, plans en PDF, copie, raccourcis, lexique, thème Auto / Clair / Sombre) |
| — | Conception tactile iPad, revue des mesures relevées | 3 | fait : revue des mesures avec l'effet sur le plan (maquette 23) : murs en pointillés orange, surfaces avant / après, pièce voisine décalée, portes et fenêtres suivies, application refusée si une pièce deviendrait trop petite ; bandeau « mesures à vérifier » sur le plan ; historique des mesures dans la fiche de la pièce ; cotes vérifiées signalées dans le dossier |
| 13 | Vignette du budget | 3 | fait : mini-plans des niveaux dans le budget pleine largeur, survoler (ou parcourir au clavier) un lot allume ses pièces. C'est un plan 2D, pas une 3D |
| — | Écran « grand écran » sur téléphone | 2 | fait : code QR à scanner en plus du lien par e-mail, accessible aussi depuis la carte du plan |
| — | Parcours débutant idéal | 1-2 | fait : type de projet facultatif (Rafraîchir, Rénover, Agrandir) à la création et sur l'écran de départ ; message après la 3e pièce (surface du niveau, puis portes et fenêtres) ; « Que voulez-vous faire en premier ? » (lot, pièces, date, budget) pour la 5e étape ; accueil sur téléphone qui propose d'abord l'exemple et « Continuer sur ordinateur ou tablette » |
| — | Fenêtre d'ordinateur étroite | 3 | fait : de 861 à 1180 px, en-tête et barres d'outils sur une ligne (statut réduit à la pastille, onglets prioritaires sur le nom) ; iPad portrait vérifié |


Tablette (vague 3) : en paysage, Budget et Planning passent en pleine largeur ; cibles tactiles d'au moins 44 px dans les barres ; nom de maison tronqué proprement. Vérifié en simulation iPad Pro 11 (portrait et paysage).

Deuxième passe d'audit (23 décembre 2026) : `passe-2/rapport.md` (version mise en page `passe-2/index.html`). 30 points vérifiés (16 résolus, 12 partiellement, 2 régressions) et 21 nouveaux constats, feuille de route en vagues A à D.

## Deuxième passe (rapport : passe-2/rapport.md)

| N | Constat | Vague | Statut |
|---|---|---|---|
| N1 | Dossier de mairie vide sur téléphone | A | fait : le panneau prend toute la hauteur quand la scène est retirée ; bouton « Retour » au lieu de « maquette » |
| N9 | « Créer une maison » affiche « Tâche créée » | A | fait : les clics de l'écran de compte ne descendent plus jusqu'à l'application (tous les attributs communs protégés d'un coup) |
| N2 | Thème sombre : bandeau illisible, rouges pâles | A | fait : bandeau de l'exemple aux couleurs du thème, rouges et verts codés en dur remplacés par --bad / --ok, transparences invalides (var(--bad)40) réécrites en color-mix ; contrôle de contraste automatique sur 10 écrans × 2 thèmes : zéro écart |
| N3 | Barre d'outils : débordement et libellés perdus | A | fait : repli recalculé quand le plan réapparaît, barre resserrée avant d'effacer un libellé, Sélection perd son nom en premier et Pièce / Mur / Porte / Fenêtre en dernier, place de « Plusieurs » réservée (grisé) pour que rien ne bouge |
| N13 | Erreurs console (budget, téléphone) | A | fait : le plan n'est plus dessiné dans une zone de 0 px ; zéro erreur sur le parcours de test |
| N8 | Fausse alerte « Dépassement » sans enveloppe | A | fait : champ « Votre enveloppe totale » directement dans la carte, « Prévu + imprévus » au lieu de « Dépassement » tant qu'elle n'est pas fixée |
| N4 | Pièces superposées | B | fait : zone commune hachurée en rouge « Chevauche le Séjour » pendant le tracé ; au relâchement « Coller contre… » (la pièce est coupée le long de la voisine), « Garder quand même » (mezzanine, alcôve) ou « Annuler » ; alerte et correction dans la fiche de la pièce ; l'étape « pièces voisines » n'est pas cochée tant qu'un chevauchement reste ; une pièce à démolir et une pièce à créer peuvent occuper la même place ; la vue ne se recadre plus après chaque pièce tant que la maison tient à l'écran |
| N5 | Surfaces différentes selon l'écran | B | fait : partout la surface du plan (murs déduits), au dixième ; la revue des mesures part de la surface affichée ; Mes maisons dit « environ » avec une bulle qui explique (murs compris) ; la surface de plancher reste nommée dans le Dossier |
| N6 | Messages qui masquent l'action suivante | B | fait : centrés sur la zone de travail, au-dessus de la barre d'outils, de la sous-barre ouverte et de l'aide ; en bas à droite sur les pages pleine largeur ; fermés au changement d'onglet ; 440 px au plus avec « Annuler » dans sa colonne ; plus de « Niveau ajouté » au démarrage ; messages de guidage sans « Annuler » |
| N10 | Plan du téléphone illisible | B | fait : la place réservée aux barres d'outils de l'ordinateur n'est plus retirée sur téléphone (plan 2,5× plus grand) ; la pièce touchée est cadrée au-dessus de la fiche (zoom au plus 3×), noms des autres pièces masqués ; mesure saisie et comparée dans la même unité. Les ronds gris signalés étaient les pastilles de suivi des ouvrages, pas des poignées : lisibles à la bonne échelle |
| N7 | Budget et planning étroits sous 1100 px et sur iPad | C | fait : pages pleine largeur dès 768 px (fenêtre étroite, iPad portrait et paysage), une colonne sous 1100 px, indicateurs en 3 + 2 ; de 861 à 1180 px, niveaux repliés en « RDC ▾ » et légende repliée sous la barre du haut |
| N12 | Vocabulaire des portes, fenêtres, 3D et visite | C | fait : « Que prévoyez-vous ? » pour portes, fenêtres, murs et poutres (Rien, on la garde · La remplacer · La créer · La supprimer…) ; en 3D et en visite, le choix du plan (« À rénover · aucune tâche encore ») au lieu de l'ancien état de départ ; légende « Pas de travaux planifiés » ; « Supprimer cette fenêtre » |
| N14 | Écran de départ | C | fait : type de projet demandé une fois (à la création), rappelé sous le titre avec ce qu'il change (« nous proposerons d'abord : électricité, plomberie… ») et un lien Changer ; « Autres façons de commencer », Toit, + Étage et + Sous-sol attendent la 3e pièce |
| N15 | En-tête et cibles tactiles | C | fait : nom de la maison visible sur tablette, sur deux lignes sur téléphone ; zones de toucher de 44 px autour de ?, i, Annuler, Rétablir, retour et Masquer |
| N11 | Partage : rôles et personnes sans compte | D | fait côté interface (à vérifier avec un vrai compte) : l'artisan est en lecture sur le plan et le budget, il change le statut des tâches et note des dépenses, comme le permettent déjà les règles Supabase ; textes des rôles justes (le lecteur voit le budget) ; message clair pour une adresse sans compte ; confirmation avant de retirer des droits. Photos pour l'artisan : non (stockage réservé aux propriétaires) |
| N16 | Mes maisons | D | fait : un seul bouton principal (maison la plus récente), « Ouvrir » sur les autres ; « ouverte il y a… » pour les maisons de l'appareil ; Nouvelle maison avant l'exemple ; titre sans cadre ; fond plein derrière les fenêtres ; « Lui donner un nom » sur l'écran de départ |
| N17 | Planning | D | fait : « Début dans 2 semaines · 4 semaines de chantier » tant que rien n'a commencé ; mois avec majuscule ; légende sous la barre ; « 16 à suivre » au lieu de « 0 / 16 posés » tant que le suivi n'a pas commencé |
| N18 | Dépenses | D | fait : centimes affichés sous 1 000 € (48,90 €), arrondi à l'euro au-delà |
| N19 | Clavier | D | fait : menu ⋯ au clavier (flèches, Début, Fin, lettre initiale, Tab referme) ; la fenêtre de la pastille se ferme quand le focus la quitte |
| N20 | 3D et visite | D | fait : 3D ouverte toit masqué tant qu'aucune toiture n'est dessinée ; visite face à une fenêtre si possible ; une seule consigne à la fois ; plus de « Visiter cette pièce » quand on y est ; après la 3e passe (partiel) : la visite peut aussi tourner le regard vers une fenêtre (Séjour, Bureau, Cuisine de l'exemple démarrent fenêtre en vue) ; sur téléphone, légende de la 3D réduite aux pictos et nombres, libellés d'un toucher |
| N21 | Accueil sur téléphone | D | fait : logo et promesse au-dessus de « Bienvenue » ; bouton « M'envoyer le lien par e-mail » avec enveloppe |

## Tests automatiques

Les parcours vérifiés à la main pendant la 2e passe sont dans `e2e/` (Playwright) et tournent à chaque envoi sur GitHub (`npm run e2e`) : maison d'exemple sans erreur console sur ordinateur et téléphone, contraste en clair et en sombre, pages pleine largeur sur iPad, planning, menu au clavier, centimes des dépenses, corrections de la 3e passe (e2e/donnees, clavier, ecrans, finitions : mesure confirmée, paiement soldé, Échap, pièce au clavier, barre repliée, retards, maison du téléphone gardée, dossier), premier parcours (écran de départ, première pièce, chevauchement, Mes maisons), accueil sur téléphone.

## Troisième passe (rapport : passe-3/rapport.md)

Troisième passe d'audit (23 décembre 2026) : `passe-3/rapport.md` (version mise en page `passe-3/index.html`, captures dans `passe-3/captures/`). N1 à N21 : 15 corrigés, 6 partiels (N5, N6, N10, N11, N19, N20), 0 régression. 16 nouveaux constats (1 bloquant, 7 importants, 8 de confort), note 8/10.

| P | Constat | Vague | Statut |
|---|---|---|---|
| P1 | Une mesure relevée sur le téléphone peut faire disparaître une pièce | A | fait : sur téléphone, une mesure qui s'écarte de plus de 30 % du plan demande confirmation et propose la valeur corrigée (m, cm, mm) ; une mesure nulle n'est jamais appliquée |
| P2 | Téléphone : une dépense notée ne solde pas le paiement prévu | A | fait : une dépense du montant d'un paiement prévu (à 2 % près) propose « Oui, le solder » ; bouton « Marquer payé » sur chaque paiement en retard |
| P3 | Premier chantier : un budget de 3 250 € est refusé (pas de 100) | A | fait : montants libres (step any) dans tous les champs d'argent |
| P10 | Budget : deux champs pour la même enveloppe | A | fait : le second champ « Enveloppe totale » n'apparaît que si une enveloppe est fixée |
| P9 | « Nouvelle tâche » écrit une tâche vide immédiatement | A | fait : une « Nouvelle tâche » quittée sans changement est retirée |
| P4 | Échap pour fermer un menu fait quitter Planning, Budget ou Dossier | B | fait : Échap ferme d'abord le menu, la bulle ou la fenêtre ouverte ; il ne quitte plus Planning, Budget ni Dossier |
| P5 | Impossible de créer une pièce au clavier | B | fait : « Pièce par dimensions » (touche A, bouton du plan, lien de l'écran de départ) : largeur, profondeur, à côté de quelle pièce |
| P13 | Noms accessibles : nom de la maison masqué, lien retour sans nom | B | fait : « Mes maisons » nommé, plan annoncé (niveau, nombre de pièces, touche A), étapes nommées |
| P6 | Barre du haut du plan sous le panneau entre 861 et 1080 px | C | fait : la barre du haut se replie (étiquettes en icônes) au lieu d'être coupée ; testé à 1000, 1080 et 1180 px |
| P7 | Thème sombre : fenêtres du plan en pavés noirs | C | fait : trait des ouvertures aux couleurs du thème |
| P16 | Finitions relevées en passant | C | fait : bulle de pièce qui remplace le message en cours, messages en haut quand le plan est étroit, pas d'« Annuler » sur le choix Existant/Projet, « Touchez ou survolez », cible des coches agrandie au doigt, raccourcis G, I, T, K, R listés, fiche de visite sans ligne d'état en double et boutons sur une ligne, bandeau de l'exemple aligné sur le contenu des pages pleine largeur et sur une ligne au téléphone, carte d'avancement du planning aux motifs de la frise (plein, hachures, pâle) |
| P8 | Partage : droits de l'artisan côté serveur, photos, adresse sans compte (non testé en vrai) | D | fait : migration 0008_artisan.sql (exécutée dans Supabase le 23 décembre 2026) qui limite l'artisan au statut et aux dépenses, testée sur PostgreSQL embarqué (tests/artisan-sql.test.ts) ; bouton « Demander un compte pour cette adresse » qui écrit aux administrateurs ; erreurs du serveur traduites ; photo masquée pour l'artisan, avec une phrase. Non testé avec un vrai compte artisan |
| P11 | Dossier : affirmations sans données | D | fait : « Situez la maison pour le détecter » sans adresse, « Toiture pas encore dessinée », réponses non données marquées « Supposé, à confirmer » jusqu'à ce qu'on les choisisse, étiquette Toiture neutre |
| P12 | Surface d'une pièce qui change quand on dessine la voisine | E | fait : bulle « ? » (murs communs déduits) à côté de la surface ; dimensions entre murs affichées dans la fiche et en tête de la pièce |
| P14 | Téléphone : maison sans contenu qui disparaît | E | fait : sur téléphone sans compte, la maison est écrite dès son ouverture |
| P15 | Téléphone : retards non signalés tâche par tâche | E | fait : « En retard de N jours » en rouge sur la ligne de chaque tâche ; la note du bas ne nomme que les retards non affichés |

## Quatrième passe (rapport : passe-4/rapport.md)

Quatrième passe d'audit (23 décembre 2026, commit audité 13703f5) : `passe-4/rapport.md` (version mise en page `passe-4/index.html`), sept auditeurs. Note 7/10 sur un périmètre élargi. 6 bloquants, 43 importants, 27 de confort, 8 pistes d'excellence.

| Q | Constat | Gravité | Effort | Vague | Statut |
|---|---|---|---|---|---|
| Q1 | Une pièce décalée sur sa voisine rend la maison impossible à rouvrir | Bloquant | S | 1 | fait (1e3c538) : la maison se rouvre après tout décalage ; « Coller contre / Garder / Annuler » au déplacement ; repli sans murs si leur calcul échoue. Reste : un chevauchement de 5 cm ou moins n'est pas signalé et le mur commun est dessiné comme deux façades (EPS, overlap.ts) |
| Q2 | Ce qui est noté hors ligne disparaît si la page se recharge | Bloquant | M | 1 | fait (c25c8ca, 18d6ed4). Limites : la file repart à l'ouverture de la maison concernée, pas depuis « Mes maisons » ; si deux personnes ont changé le même champ, la valeur notée hors ligne l'emporte sans question |
| Q3 | « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer | Bloquant | S | 1 | fait (ef3758a) |
| Q4 | « Annuler » efface aussi le travail de l'autre personne | Bloquant | M | 1 | fait (1329615, 18d6ed4 : une écriture de l'autre pendant l'envoi n'est plus écrasée) |
| Q5 | Sur téléphone, l'artisan ne peut pas dire qu'il a fini | Bloquant | S | 1 | fait (f70045e) |
| Q6 | Une fiche se redessine à chaque champ : focus perdu, date fausse, clic avalé | Bloquant | M | 1 | fait (f199360, 8fbb305, b147245); focus gardé après « Annuler » (7a1ffac) et dans les listes (55d69d1) |
| Q7 | « Terminé » déclare la tâche payée | Important | S | 1 | fait (58b8325) |
| Q8 | « Chantier terminé » alors qu'aucune tâche n'est faite | Important | S | 1 | fait (7765df1) |
| Q9 | Maison en ligne : 17 secondes d'attente sans réseau | Important | M | 1 | fait (6094dfd) |
| Q10 | Échap n'interrompt ni un glisser ni un tracé | Important | S | 2 | fait (4f6b848) |
| Q11 | Le bouton « Annuler » n'annule pas toujours ce qu'il annonce | Important | S | 2 | fait (7a1ffac) |
| Q12 | Portes et fenêtres ne suivent pas leur pièce | Important | M | 2 | fait (216808b). Une ouverture sur un mur commun reste sur ce mur, et l'app le dit |
| Q13 | Tablette : un doigt posé sur une pièce la déplace | Important | S | 2 | fait (6954beb). Reste : avec l'outil Porte ou Fenêtre, pincer pour zoomer pose une ouverture (lot 3A) |
| Q14 | Au clavier, les touches du plan agissent même quand le focus est ailleurs | Important | S | 2 | fait (f840f9f) |
| Q15 | Des boutons du plan passent sous d'autres panneaux | Important | S | 2 | fait (8d528a5, dca89ff, 196f7fd) |
| Q16 | Téléphone : le message couvre les outils pendant 9 secondes | Important | S | 2 | fait (323b685) |
| Q17 | On perd sa place à chaque aller-retour | Important | M | 2 | fait : geste retour et brouillon au téléphone (bde080b), « Précédent » et défilement rendus sur ordinateur (392abcc) |
| Q18 | Téléphone : décocher une tâche la passe « En cours » | Important | S | 2 | fait (cb0850e). Limite : l'état d'origine est perdu si la page est rechargée |
| Q19 | « Rénover » est coché sans question posée, et chiffre le budget | Important | S | 2 | fait (43d5c78) |
| Q20 | Le métré reporté crée toutes les tâches le même jour | Important | S | 2 | fait (0683245) |
| Q21 | Le Dossier met jusqu'à 3,4 secondes à s'ouvrir | Important | S | 2 | fait (359a0c0, 0291a18) |
| Q22 | La 3D recalcule toutes les ombres à chaque image | Important | S | 2 | fait (afc365b) |
| Q23 | Téléphone : la page saute pendant le chargement | Important | S | 2 | fait (158efa7) |
| Q24 | Portes, fenêtres, murs et escaliers impossibles à poser au clavier | Important | M | 3 | fait (015fc76) |
| Q25 | À 200 % le plan est illisible, à 400 % les barres se superposent | Important | M | 3 | fait : app utilisable à 200 et 400 %, barres repliées dans « Outils » (a95e0a8). Limite : à 400 %, il faut zoomer sur le plan |
| Q26 | L'état et le retard ne sont pas écrits tâche par tâche | Important | S | 3 | fait (3855185 au téléphone, 4dcbb04 sur la frise) |
| Q27 | Des boutons identiques ne disent pas sur quoi ils agissent | Important | S | 3 | fait (a2c41eb) |
| Q28 | Bords des champs, ronds de paiement et barres trop pâles | Important | S | 3 | fait (5598c86, dca89ff) |
| Q29 | Les messages emploient des mots absents de l'écran, ou un mot pour deux choses | Important | S | 3 | fait : un mot par notion (645f174, ccf3117) |
| Q30 | L'e-mail d'invitation de l'artisan contient une faute | Important | S | 3 | fait (1bce0b6) |
| Q31 | Les messages d'échec ne disent pas quoi faire, ou parlent technique | Important | S | 3 | fait : chaque échec dit ce qui est sauf et quoi faire (bb506d8) |
| Q32 | Téléphone : la maison commencée disparaît | Important | S | 3 | fait (3855185, voir P14) |
| Q33 | Dossier : façades « avant » et « après » identiques, notées « Prête » | Important | M | 3 | fait (ff89205, 6d2c6a9) |
| Q34 | Cerfa : la section se replie après deux réponses sur cinq | Important | S | 3 | fait (e41f59d) |
| Q35 | Le cerfa ne peut pas être produit hors ligne | Important | S | 3 | fait (a294f0e) : formulaire gardé à la première ouverture du Dossier |
| Q36 | L'artisan ouvre le lien de l'e-mail et arrive sur l'accueil général | Important | S | 3 | fait (abbcbb7). Limite : sans compte ouvert, la maison n'est pas nommée (il faudrait une migration, voir lot 3E) |
| Q37 | Un retard ne décale rien et n'alerte pas | Important | M | 4 | fait (4c9ccc2). Limites : les dates de paiement ne bougent pas ; un lot « Autre » ne reçoit pas de lien proposé |
| Q38 | Les barres du planning ne se glissent pas | Important | M | 4 | fait (f09085b, 0cdf572). Limite : sur ordinateur et tablette ; le planning du téléphone n'a pas de barres à glisser |
| Q39 | Créer cinq tâches demande environ 50 clics | Important | M | 4 | fait : ligne « Ajouter une tâche » sous la frise, lot deviné (c40ef9c) ; pas sous 768 px |
| Q40 | Le planning ne s'exporte pas | Important | M | 4 | fait : planning en PDF d'une page et ajout à l'agenda (297c56d) ; pas dans les fiches du téléphone |
| Q41 | Un artisan sans compte reste bloqué | Important | M | 4 | fait (18136d7), après exécution de la migration 0009. Limite : envoi réel des e-mails non essayé |
| Q42 | L'artisan voit et peut solder les paiements des autres artisans | Important | M | 4 | fait : l'artisan ne reçoit que ses montants (d54fa31, 85424f2, 4b212aa) ; migration 0011 à exécuter une fois la vague 4 en ligne, tâches à confier (« Confiée à ») |
| Q43 | Un maître d'œuvre croit replanifier, rien n'est enregistré | Important | M | 4 | fait : rôle « Maître d'œuvre » (38770d8) ; migration 0011 à exécuter une fois la vague 4 en ligne |
| Q44 | Aucune vue d'ensemble des retards sur plusieurs maisons | Important | M | 4 | fait (17e9371), après exécution de la migration 0010. Reste une idée : tableau des maisons à exporter |
| Q45 | Téléphone : une photo exige une tâche, et aucune tâche ne se crée | Important | M | 4 | fait (e73f79a). Limite : la pastille d'enregistrement ne compte pas les photos en attente |
| Q46 | Pas de plan électrique ni de plomberie sur téléphone | Important | M | 4 | fait (ef44404), en lecture seule |
| Q47 | Déplacer la vue ou survoler avec un outil redessine tout le plan | Important | M | 4 | fait : déplacer la vue ou survoler ne redessine plus le plan (2e2f430) ; glisser une pièce le redessine encore |
| Q48 | L'accueil télécharge toute la 3D et les outils PDF | Important | M | 4 | fait (221a9c5, ad8f2c6) : 323 Ko au démarrage. Limite : hors ligne, un PDF demande d'en avoir déjà créé un en ligne sur cet appareil |
| Q49 | Pas de relevé guidé de la maison au téléphone | Important | L | 5 | à faire |
| Q50 | Dossier : des affirmations sans données (« Détecté… », toiture inventée, réponses déjà remplies) | Confort | S | 3 | fait (3855185, voir P11) |
| Q51 | La surface d'une pièce change quand on dessine la voisine, sans explication | Confort | S | 3 | fait (3855185, 4b6bb20) |
| Q52 | Finitions restantes : bandeau de l'exemple, état répété en visite, couleurs de statut différentes | Confort | S | 3 | fait (50335d6 et 8c935f6, voir P16) |
| Q53 | 3D : visite face à un mur nu, 3D du téléphone couverte | Confort | S | 3 | fait (8c935f6, voir N20 ; b4bb680 pour la pièce sans porte) |
| Q54 | Valeurs et poses impossibles acceptées ou corrigées en silence | Confort | S | 2 | fait (d4dd050). Reste : poutres et poteaux ramènent encore une valeur impossible à la limite sans le dire |
| Q55 | La vue saute : recadrage pendant le tracé et au relâchement, aucune transition | Confort | M | 2 | fait (66232b7) |
| Q56 | Peu de retour au survol, aucun à l'appui | Confort | S | 3 | fait (88e66be, 8297756) |
| Q57 | Bouton « Reporter dans le budget » décalé de 308 px | Confort | S | 3 | fait (cb83935) |
| Q58 | Le métré, meilleur atout, est caché | Confort | S | 4 | fait : première fourchette dans le Budget vide (38ece57) |
| Q59 | L'import de plan ne dit pas que la détection automatique existe | Confort | S | 3 | fait (0cdf572) |
| Q60 | Aucun meuble pour vérifier qu'une pièce fonctionne | Confort | M | 5 | à faire |
| Q61 | Type de pièce : deux clics au lieu d'un | Confort | S | 2 | fait (5d410a9) |
| Q62 | Ordinateur : pas de « Noter une dépense » direct | Confort | S | 4 | fait (787f5bd, 726366c : un « Déjà payé » sans détail n'est plus effacé quand on ajoute un paiement) |
| Q63 | On ne sait pas qui a changé quoi | Confort | M | 4 | fait (17e9371), après exécution de la migration 0010 |
| Q64 | La maison partagée arrive en bas de « Mes maisons » | Confort | S | 3 | fait (b39a5bb) |
| Q65 | Téléphone : petites cibles et montants collés au bouton | Confort | S | 3 | fait (f121143) |
| Q66 | Dossier : planches non agrandissables au clavier, étapes sans nom, pas de remplissage automatique | Confort | S | 3 | fait (ec48fb3) |
| Q67 | Même titre de page partout, pas de lien d'évitement | Confort | S | 3 | fait : titre par écran et par maison, lien « Aller au panneau » (4d44ad2) |
| Q68 | 3D sans nom, rotation et zoom impossibles au clavier | Confort | M | 4 | fait (d15734a) |
| Q69 | « Ajouter une pièce » : le focus sort de la fenêtre, l'erreur n'est pas reliée au champ | Confort | S | 3 | fait (015fc76) |
| Q70 | Petits écarts ARIA, tableaux et listes | Confort | S | 3 | fait : listes, titres et étapes annoncés (e81d624) |
| Q71 | Un toit à deux pans s'appelle « Pan de toit » | Confort | S | 3 | fait : « toit » et « pan » distingués (b2d9c02) ; un toit déjà nommé garde son nom |
| Q72 | Aucune espace insécable : la ponctuation tombe seule à la ligne | Confort | S | 3 | fait : espaces insécables à l'écran et dans les e-mails (b0f43da) |
| Q73 | Formulations brutes et formes administratives (« Pièce : démolir », « circuit(s) ») | Confort | S | 3 | fait : phrases complètes et pluriels justes (8b8aaf9) |
| Q74 | Des termes de métier sans bulle « ? » | Confort | M | 3 | fait : treize mots ajoutés au lexique (b8f70bf, 31d3576) |
| Q75 | « Touchez » et « Cliquez » se mélangent | Confort | S | 3 | fait : « Touchez » partout, « clic » pour la souris seulement (c0ac003) |
| Q76 | Entrer dans la visite prend 2 s | Confort | M | 4 | fait (46ae381). Limite : l'entrée prend encore environ 2 s si la préparation n'est pas finie |
| Q77 | Montrer le magnétisme et les distances pendant la pose | Excellence | M | 5 | à faire |
| Q78 | Recherche et menu de commandes (Ctrl+K) | Excellence | M | 5 | à faire |
| Q79 | Garder la mémoire des murs ouverts | Excellence | L | 5 | à faire |
| Q80 | Saisie en série : coller un tableur, « Tout télécharger » pour le dossier | Excellence | M | 5 | à faire |
| Q81 | Montrer la présence de l'autre | Excellence | S | 5 | à faire |
| Q82 | Le point du lundi, prêt à envoyer | Excellence | M | 5 | à faire |
| Q83 | Décrire la maison en texte | Excellence | M | 5 | à faire |
| Q84 | Garder ces acquis par des tests | Excellence | S | 2 | en partie : base simulée et mesures dans e2e/ (lot 0B) ; restent axe-core, le focus jamais perdu (après Q6) et le plafond de gestes |

## Cinquième passe, navigation (rapports : passe-5/navigation-ordinateur.md et passe-5/navigation-telephone.md)

Audit de la navigation (24 décembre 2026, commit audité c525b8d). Ordinateur 6,5/10, constats NO1 à NO15 ; téléphone 7/10, constats NT1 à NT20. Corrections en quatre étapes, une mise en ligne par étape.

| N | Constat | Gravité | Effort | Étape | Statut |
|---|---|---|---|---|---|
| NO1 | Le plan de toiture ne se quitte qu'au second clic | Important | S | 1 | fait (74f738a) : un clic sur un niveau ou Échap quitte la toiture |
| NO2 | « Plans en PDF » et « Raccourcis » du menu ⋯ peuvent rester sans effet | Important | S | 1 | fait (74f738a) : les deux commandes marchent depuis tous les écrans ; la touche « ? » ouvre les raccourcis |
| NO3 | « Situer la maison » ne ramène jamais au Dossier | Important | S | 1 | fait (74f738a) : retour à la même étape du Dossier, à la même hauteur, aussi depuis la toiture |
| NO4 | « Précédent » et le rechargement ne connaissent que les onglets et les tâches | Important | M | 2 | fait (93e321c) : une adresse par écran, la même sur ordinateur et au téléphone ; « Copier le lien » sur une tâche |
| NO5 | « Continuer » ne continue pas : toujours le plan du rez-de-chaussée | Important | S | 1 | fait (912e30e) : « Continuer » rouvre l'onglet, le niveau et la fiche ; après trois jours d'absence, il ouvre « Chantier » (NO8) |
| NO6 | Première session : recharger fait sortir de la maison | Important | S | 1 | fait (912e30e) : recharger garde la maison, et l'écran exact depuis NO4 |
| NO7 | Le plan et les travaux s'ignorent | Important | M | 3 | fait (0f970f4, 37b1bc1, ee12d33) : la pièce montre ses travaux, la tâche montre ses pièces sur un petit plan, avec un retour |
| NO8 | Le tableau de bord du chantier est caché dans « Maison 3D » | Important | M | 3 | fait (3f78811) : onglet « Chantier » dès la première tâche ; un chantier lancé s'ouvre dessus. Complété par 5b34a4b (« Devait commencer ») et beaadec (onglet toujours visible sur un petit écran) |
| NO9 | Le guide du débutant disparaît au moment où il sert | Important | S | 1 | fait (f779988) : la prochaine étape reste en haut du panneau jusqu'à la première tâche |
| NO10 | Le retour et les onglets font perdre la hauteur de lecture | Confort | S | 2 | fait (030ea13) : chaque onglet reprend sa hauteur |
| NO11 | Le niveau choisi ne suit pas entre le plan et la 3D | Confort | S | 2 | fait (cabb9f7) : le niveau suit entre le plan et la 3D |
| NO12 | Sortie de l'exemple : « Créer ma maison » ramène à la case départ | Confort | S | 2 | fait (477bdbf, 9b20b7a) : le bouton mène à sa maison ou au choix du départ |
| NO13 | Fiche tâche : niveaux et « Supprimer » hors de la colonne | Confort | S | 1 | fait (bc800a2) : alignés sur la colonne |
| NO14 | Recliquer sur « Plan » ne ramène pas à la vue d'ensemble | Confort | S | 2 | fait (962ed8c) : recliquer sur l'onglet ouvert revient à la vue d'ensemble ; « Voir le chantier avancer » |
| NO15 | Aller partout au clavier (complète Q78) | Excellence | M | 4 | fait (28f83f2) : Ctrl+K ou la loupe cherchent pièces, tâches, artisans, dépenses, écrans et actions ; derniers ouverts en premier |
| NT1 | « Afficher la version complète » ne permet plus de revenir au mode téléphone | Important | S | 1 | fait (48817a2) : « Revenir au mode téléphone » dans le menu ⋯ et en haut du panneau |
| NT2 | Sur une fiche, la flèche en haut à gauche sort de la maison | Important | S | 1 | fait (48817a2) : sur une fiche, la flèche recule ; sur un onglet, une maison mène à « Mes maisons » |
| NT3 | « Nouvelle tâche », sous la 3D, crée une tâche impossible à remplir | Important | S | 1 | fait (48817a2) : plus de « Nouvelle tâche » sous la 3D du téléphone. Reste : un formulaire court de tâche au téléphone |
| NT4 | L'artisan doit chercher ses tâches parmi celles des autres | Important | M | 3 | fait (cc05757) : « Vos tâches » en premier, puis le reste, replié ; onglet Tâches sur « Les miennes » |
| NT5 | Maître d'œuvre et lecteur : les trois grands boutons de l'accueil sont grisés | Important | S | 1 | fait (48817a2) : seuls les gestes permis s'affichent ; le maître d'œuvre choisit la tâche avant la photo |
| NT6 | Les dépenses au-delà des 30 dernières sont introuvables, et aucune ne s'ouvre | Important | M | 3 | fait (f044ab1, 9a795ff) : toutes les dépenses se retrouvent, s'ouvrent et se corrigent selon les droits |
| NT7 | Un rechargement ou un lien ramène toujours au Chantier | Important | M | 2 | fait (93e321c) : même travail que NO4 : recharger ou suivre un lien rend l'écran |
| NT8 | Choisir son mot de passe fait perdre la maison où l'on allait | Important | S | 2 | fait (d76b319) : la maison demandée s'ouvre après le mot de passe ; suppose l'adresse de retour du README dans Supabase, sinon retenue 7 jours sur l'appareil |
| NT9 | Avec une seule maison, chaque lancement passe par « Mes maisons » | Important | S | 2 | fait (c12c05c) : la dernière maison se rouvre au lancement, jamais quand on revient à « Mes maisons » |
| NT10 | Une tâche ne mène pas à ses pièces, ni une pièce à ses tâches | Confort | S | 3 | fait (1495b80) : de la tâche au plan de sa pièce, et de la pièce à ses tâches |
| NT11 | Le geste retour rejoue tous les onglets un par un | Confort | S | 2 | fait (b4d6bbf) : les onglets partagent une entrée : retour à l'onglet de départ, puis sortie |
| NT12 | « Partager et compte · déconnexion » : il n'y a pas de déconnexion | Confort | S | 1 | fait (48817a2) : « Se déconnecter » et le thème sont dans « Plus » |
| NT13 | Une tâche déjà commencée d'après ses dates reste « À venir » | Confort | S | 3 | fait (9feafeb) : « Devait commencer », avec « C'est commencé » au téléphone ; même règle sur ordinateur |
| NT14 | « Mes maisons » signale un retard, mais n'y mène pas | Confort | S | 3 | fait (644318c) : chaque retard mène aux tâches ou aux paiements |
| NT15 | Sans plan, « Mesure » demande de toucher une pièce qui n'existe pas | Confort | S | 1 | fait (48817a2) : bouton absent tant qu'aucune pièce ne se mesure |
| NT16 | Le passage vers l'ordinateur envoie au plan, jamais à ce qu'on faisait | Confort | M | 4 | fait (1468eab, b7859b5) : e-mail à soi-même vers le même écran ; sur ordinateur, « Ouvrir sur mon téléphone » montre un code à viser |
| NT17 | Sur ordinateur, les photos à ranger et les points à reprendre perdent leur statut | Confort | M | 4 | fait (0495b30) : « À reprendre » nommé sur ordinateur ; les photos s'y rangent, avec « Annuler » |
| NT18 | Téléphone couché : il reste 71 px de plan | Confort | S | 4 | fait (5395d7e) : téléphone couché, la fiche passe à droite du plan et les onglets tiennent sur une ligne |
| NT19 | Chercher une tâche, une pièce ou une dépense au téléphone | Excellence | M | 4 | fait (28f83f2) : la même recherche au téléphone, en plein écran ; le geste retour la ferme |
| NT20 | « Depuis votre dernière visite », en tête du Chantier | Excellence | M | 4 | fait (ed7bbc4) : ce que les autres ont changé dans les tâches, en tête du Chantier, au téléphone et sur ordinateur |

Corrigés en plus à l'étape 4 : hors ligne sur ordinateur, dessiner le plan faisait passer la copie de l'appareil pour à jour (4824d25) ; la préparation de la visite 3D renommait la vue pour les lecteurs d'écran.
