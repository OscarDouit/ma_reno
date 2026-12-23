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
