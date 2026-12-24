# Passe 5 · Navigation au téléphone, entre rôles et entre appareils

_24 décembre 2026 · commit audité : c525b8d (main, vagues 1 à 5) · le second des deux experts du parcours utilisateur._

## En bref

**Note : 7/10.** Le socle est bon : cinq onglets clairs, un geste retour fidèle, aucun écran bloquant pendant la saisie. Ce qui manque pour une navigation parfaite tient en une idée : **l'application oublie où l'on allait**. Elle l'oublie quand la page se recharge, quand on suit un lien, quand on choisit son mot de passe et quand on change d'appareil. Deux boutons mènent aussi à une impasse.

**20 constats** : 0 bloquant, 9 importants, 9 de confort, 2 pistes d'excellence. Aucun parcours essayé n'a fait perdre de travail.

**Trois priorités**

1. **NT1, NT2, NT3** : supprimer les trois pièges, c'est-à-dire la « version complète » sans retour, la flèche qui sort de la maison et la tâche vide qu'on ne peut pas remplir. Effort S chacun.
2. **NT4, NT5** : donner à l'artisan ses tâches d'abord, et au maître d'œuvre un premier écran où tout répond.
3. **NT7, NT8, NT9** : ne plus perdre la destination, au rechargement, à l'arrivée et au lancement.

## Méthode

- Parcours joués avec Playwright, en iPhone 13 simulé (390 × 664 px utiles), sur la base simulée du dépôt (`e2e/base-simulee.ts`, toutes migrations comprises). Jamais la production, aucun compte réel.
- Cinq rôles joués : propriétaire, maître d'œuvre, artisan, lecteur, et une personne qui vient d'ouvrir son compte. Le co-propriétaire, proche du propriétaire, n'a pas été rejoué.
- Une maison de 3 tâches, puis la même avec 19 tâches et 34 paiements faits, pour juger la recherche.
- **Vu en vrai** : constaté à l'écran. **Déduit du code** : lu, non reproduit.
- Non testé : vrai téléphone, vrais e-mails, application installée sur l'écran d'accueil. Les liens d'e-mail ont été imités avec des jetons fictifs.

## Ce qui est excellent, à garder

- **Le geste retour** ferme la fiche, la mesure, la 3D ou la fenêtre du compte, dans l'ordre.
- **Le bouton « Photo »** ouvre l'appareil photo d'abord et demande « C'est où ? » ensuite ([capture](captures/navigation-telephone/photo-cest-ou.png)). C'est le bon ordre sur un chantier.
- **La mesure prise au téléphone** attend sur le plan de l'ordinateur, avec son effet dessiné et « Appliquer / Ignorer ». C'est le meilleur passage d'un appareil à l'autre de l'application.
- **L'invitation** : après connexion depuis un lien d'invitation, la bonne maison s'ouvre toute seule.
- **La réouverture d'une maison** depuis « Mes maisons » : environ 0,2 s sur la base simulée.
- **Un nouvel appui sur l'onglet courant** remonte en haut de la liste, comme dans les applications natives.

## Le coût des trajets

Touchers comptés dans les parcours joués, défilement à part.

| Trajet | Aujourd'hui | Objectif | Constat |
|---|---|---|---|
| Lancer l'application et voir le chantier (une seule maison) | 1 toucher, 2 écrans | 0 toucher, 1 écran | NT9 |
| Nouvel artisan : du mot de passe choisi à sa maison | 1 toucher de plus sur « Mes maisons » | 0 | NT8 |
| Artisan : trouver sa tâche parmi 19 | onglet Tâches, puis presque deux écrans à faire défiler | 0, visible à l'ouverture | NT4 |
| Quitter une fiche ouverte depuis Chantier par le fil d'Ariane | 2 touchers, on passe par Tâches | 1 | NT2 |
| Quitter la maison au geste retour après 6 changements d'onglet | 7 gestes | 2 au plus | NT11 |
| Retrouver la 31e dépense la plus récente | impossible dans Dépenses | possible | NT6 |
| D'une tâche au plan de sa pièce | 2 touchers, en cherchant la pièce soi-même | 1 | NT10 |
| D'une carte « 1 paiement en retard » à ce paiement | 2 touchers | 1 | NT14 |

## Constats

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| NT1 | Important | S | « Afficher la version complète » ne permet plus de revenir au mode téléphone | Vu |
| NT2 | Important | S | Sur une fiche, la flèche en haut à gauche sort de la maison | Vu |
| NT3 | Important | S | « Nouvelle tâche », sous la 3D, crée une tâche impossible à remplir | Vu |
| NT4 | Important | M | L'artisan doit chercher ses tâches parmi celles des autres | Vu |
| NT5 | Important | S | Maître d'œuvre et lecteur : les trois grands boutons de l'accueil sont grisés | Vu |
| NT6 | Important | M | Les dépenses au-delà des 30 dernières sont introuvables, et aucune ne s'ouvre | Vu |
| NT7 | Important | M | Un rechargement ou un lien ramène toujours au Chantier | Vu |
| NT8 | Important | S | Choisir son mot de passe fait perdre la maison où l'on allait | Vu |
| NT9 | Important | S | Avec une seule maison, chaque lancement passe par « Mes maisons » | Vu |
| NT10 | Confort | S | Une tâche ne mène pas à ses pièces, ni une pièce à ses tâches | Vu |
| NT11 | Confort | S | Le geste retour rejoue tous les onglets un par un | Vu |
| NT12 | Confort | S | « Partager et compte · déconnexion » : il n'y a pas de déconnexion | Vu |
| NT13 | Confort | S | Une tâche déjà commencée d'après ses dates reste « À venir » | Vu |
| NT14 | Confort | S | « Mes maisons » signale un retard, mais n'y mène pas | Vu |
| NT15 | Confort | S | Sans plan, « Mesure » demande de toucher une pièce qui n'existe pas | Vu |
| NT16 | Confort | M | Le passage vers l'ordinateur envoie au plan, jamais à ce qu'on faisait | Vu |
| NT17 | Confort | M | Sur ordinateur, les photos à ranger et les points à reprendre perdent leur statut | Vu |
| NT18 | Confort | S | Téléphone couché : il reste 71 px de plan | Vu |
| NT19 | Excellence | M | Chercher une tâche, une pièce ou une dépense au téléphone | Proposition |
| NT20 | Excellence | M | « Depuis votre dernière visite », en tête du Chantier | Proposition |

### NT1. « Afficher la version complète » ne permet plus de revenir au mode téléphone

**Important · S · vu en vrai.** Dans Plus, un toucher sur « Afficher la version complète » remplace les onglets par l'interface d'ordinateur, sur 390 px. Rien ne propose de revenir : ni le menu ⋯, ni aucun des cinq écrans. Le réglage tient après la fermeture de la maison et même après une déconnexion et une reconnexion.

![Version complète, menu ouvert](captures/navigation-telephone/version-complete-menu.png)

- **Pourquoi** : un toucher de curiosité fait perdre les onglets, la photo et la dépense rapides sur ce navigateur. Pour en sortir, il faut effacer les données du site, ou connaître l'adresse `?appareil=telephone`, qui ne vaut que pour la page ouverte (déduit du code).
- **Recommandation** : ajouter « Revenir au mode téléphone » en tête du menu ⋯ sur petit écran. Afficher aussi un message à l'arrivée : « Version complète · Revenir au mode téléphone ». Ouvrir la même maison au retour.
- **Fichiers** : `src/app/phone.ts` (`FULL`, `data-pfull`), `index.html` (script de tête), `src/app/hmenu.ts`.

### NT2. Sur une fiche, la flèche en haut à gauche sort de la maison

**Important · S · vu en vrai.** Dans une tâche, la flèche ‹ de l'en-tête ouvre « Mes maisons » au lieu de fermer la fiche. En revenant, on retombe sur Chantier, pas sur la tâche. Le vrai retour est le petit lien « Tâches › ». Lui ramène toujours à Tâches, même si l'on venait de Chantier.

![Flèche et fil d'Ariane](captures/navigation-telephone/fiche-depuis-chantier.png)

- **Pourquoi** : sur téléphone, cette place veut dire « écran précédent ». Se tromper coûte un changement de page et sa place dans la liste.
- **Recommandation** : sur une fiche ou un formulaire, la flèche fait la même chose que le geste retour. Sur les cinq onglets, elle devient une icône de maison nommée « Mes maisons ». Le fil d'Ariane nomme l'écran d'où l'on vient.
- **Fichiers** : `index.html` (`#homeb`), `src/app/retour.ts` (la pile existe déjà), `src/app/phone.ts` (`vTask`).

### NT3. « Nouvelle tâche », sous la 3D, crée une tâche impossible à remplir

**Important · S · vu en vrai, propriétaire et maître d'œuvre.** Plus › Maison 3D affiche en bas un grand bouton orange « Nouvelle tâche ». Il annonce « Tâche créée » et ouvre une fiche nommée « Nouvelle tâche », sans aucun champ. Si on la quitte, elle est retirée sans le dire.

![Avant](captures/navigation-telephone/nouvelle-tache-1-proprietaire.png)
![Après](captures/navigation-telephone/nouvelle-tache-2-maitre_oeuvre.png)

- **Pourquoi** : c'est le seul endroit du téléphone qui promet de créer une tâche, et la promesse échoue.
- **Recommandation** : retirer le bouton au téléphone tout de suite. Ensuite, proposer un formulaire court (quoi, pièce, date) sur le modèle de « Noter un point à reprendre », ouvert depuis Tâches.
- **Fichiers** : `src/app/panels.ts` (fiche de la 3D), `src/app/nav.ts` (`data-new`), `src/app/phone.ts` (`phoneSheet`).

### NT4. L'artisan doit chercher ses tâches parmi celles des autres

**Important · M · vu en vrai.** Maison de 19 tâches, une seule confiée à l'artisan. Elle n'apparaît pas sur Chantier, qui montre les tâches en cours et les trois suivantes de tout le monde. Dans Tâches, elle est 11e sur 19, à 1 146 px du haut pour un écran de 664 px. Rien ne la distingue, sauf le nom de l'entreprise.

![Chantier de l'artisan](captures/navigation-telephone/artisan-chantier-19-taches.png)
![Sa tâche, « Escalier », au milieu des autres](captures/navigation-telephone/artisan-taches-19.png)

Le rapport des personas de la passe 4 souhaitait déjà un écran « Mes tâches », sans en faire un constat. Le champ « Confiée à » livré en vague 4 le rend maintenant possible.

- **Recommandation** : sur Chantier, « Vos tâches » d'abord, puis « Le reste du chantier » replié. Dans Tâches, un choix « Les miennes / Toutes », sur « Les miennes » par défaut. Si rien n'est confié, le dire dès l'accueil, pas seulement au moment de noter une dépense.
- **Fichiers** : `src/app/phone.ts` (`vChantier`, `vTasks`), `src/app/droits.ts` (`voit`).

### NT5. Maître d'œuvre et lecteur : les trois grands boutons de l'accueil sont grisés

**Important · S · vu en vrai.** Photo, Dépense et Mesure occupent le haut du premier écran, tous inactifs, sans explication. Pour le maître d'œuvre, c'est aussi faux : depuis une tâche, il peut prendre une photo et la base l'accepte. Le bandeau lui annonce « vous modifiez tout le planning », alors qu'aucune date ne se change au téléphone.

![Maître d'œuvre](captures/navigation-telephone/role-maitre_oeuvre-chantier.png)
![Lecteur](captures/navigation-telephone/role-lecteur-chantier.png)

- **Recommandation** : ne montrer que les gestes permis. Maître d'œuvre : Photo (à ranger dans une tâche) et Point à reprendre. Artisan : Dépense seule, sans « Mesure » grisée. Lecteur : aucun bouton, le chantier directement. Ajouter au bandeau du maître d'œuvre « Les dates se changent sur ordinateur ou tablette ».
- **À vérifier avant de coder** : « C'est où ? » range la photo dans la fiche de la maison, que le maître d'œuvre ne peut pas modifier. Lui demander la tâche avant l'envoi.
- **Fichiers** : `src/app/phone.ts` (`vChantier`), `src/app/panels.ts` (`banner`).

### NT6. Les dépenses au-delà des 30 dernières sont introuvables, et aucune ne s'ouvre

**Important · M · vu en vrai.** Avec 34 paiements faits, l'onglet Dépenses en montre 30 et s'arrête, sans « voir la suite » ni compte. Une ligne touchée ne réagit pas : on ne peut ni revoir le ticket, ni corriger un montant, ni aller à la tâche. La fiche d'une tâche s'arrête de même à 8 paiements (déduit du code).

![Fin de la liste](captures/navigation-telephone/depenses-fin-de-liste.png)

- **Pourquoi** : la liste semble complète alors qu'elle ne l'est pas. Le ticket photographié au téléphone ne se revoit pas au téléphone.
- **Recommandation** : bouton « Voir les 4 plus anciennes », regroupement par mois, et une fiche de dépense (montant, note, ticket, tâche), modifiable par qui en a le droit.
- **Fichiers** : `src/app/phone.ts` (`vDep`, `slice(0, 30)` ; `vTask`, `slice(0, 8)`), `src/app/pay.ts`.

### NT7. Un rechargement ou un lien ramène toujours au Chantier

**Important · M · vu en vrai.** Tâche, dépense, budget, dossier et lexique : cinq écrans rechargés, cinq retours au Chantier. Les adresses copiées depuis l'ordinateur (`#planning`, `#budget`, `#dossier`) ouvrent aussi le Chantier. Seuls le plan et la 3D se rouvrent. Une tâche n'a pas d'adresse : on ne peut pas envoyer « regarde celle-ci » à l'artisan.

- **Pourquoi** : un téléphone recharge les pages laissées en arrière-plan. On perd sa place en répondant à un appel. Le brouillon d'une dépense survit, mais il faut retrouver l'écran.
- **Recommandation** : une adresse par vue (`#taches`, `#tache-…`, `#depenses`), la même sur ordinateur et téléphone, avec une correspondance pour les anciennes. Puis « Envoyer cette tâche » dans la fiche. Prévoir un message si la tâche n'existe plus.
- **Fichiers** : `src/app/retour.ts` (`hash`), `src/app/phone.ts` (`initPhone`), `src/app/boot.ts`, `index.html`. À traiter avec l'expert ordinateur : l'adresse doit être commune.

### NT8. Choisir son mot de passe fait perdre la maison où l'on allait

**Important · S · vu en vrai, liens d'e-mail imités.** L'artisan ouvre « Rejoindre la maison », ne se souvient plus de son mot de passe et suit « Mot de passe oublié ? ». Une fois le nouveau choisi, il arrive sur « Mes maisons ». Même chose pour un nouveau compte : après le premier mot de passe, il lit « 1 maison partagée avec vous », puis « Nouvelle maison · Créer une maison ».

![Arrivée d'un nouvel artisan](captures/navigation-telephone/arrivee-nouveau-compte.png)

- **Recommandation** : garder la maison demandée jusqu'au bout, dans l'adresse de retour de l'e-mail. S'il n'y a qu'une maison et qu'elle est partagée, l'ouvrir directement. À la première ouverture, une seule phrase : « Léa vous a confié 1 tâche ».
- **Fichiers** : `src/account/gate.ts` (`loginScreen` et `redirectTo`, `passwordScreen`, `afterLogin`), `api/share.ts` (`accessMail`).

### NT9. Avec une seule maison, chaque lancement passe par « Mes maisons »

**Important · S · vu en vrai dans le navigateur, déduit du code pour l'application installée.** L'adresse d'accueil et l'icône installée ouvrent « Mes maisons ». Une personne qui n'a qu'un chantier touche « Continuer » à chaque fois.

![Mes maisons, une seule maison](captures/navigation-telephone/maisons.png)

- **Pourquoi** : c'est le trajet le plus fréquent de tous. Un geste de chantier commence par un écran inutile.
- **Recommandation** : au lancement depuis l'icône, rouvrir la dernière maison ouverte. « Mes maisons » reste à un toucher, et la flèche y mène toujours. Ne pas rediriger quand on y revient volontairement. Les nouveautés affichées sur cette page (Q63) doivent alors être reprises sur Chantier (NT20).
- **Fichiers** : `vite.config.ts` (`start_url`), `src/account/gate.ts` (`start`, `afterLogin`, `goHome`).

### Constats de confort

- **NT10 · S. Tâche et pièce ne se répondent pas.** La fiche d'une tâche écrit « Séjour, Cuisine » en texte simple. La fiche d'une pièce ne cite aucune tâche ([capture](captures/navigation-telephone/fiche-piece-moe.png)). Rendre les noms de pièces touchables, et lister « 2 tâches ici » dans la pièce. Pour l'électricien, ouvrir le plan sur le calque Électricité. (`src/app/phone.ts`, `vTask`, `vRoom`)
- **NT11 · S. Le geste retour rejoue tous les onglets.** Après six changements d'onglet, il faut sept gestes pour sortir de la maison. L'usage courant, repris dans les [principes de navigation d'Android](https://developer.android.com/guide/navigation/navigation-principles) (cités de mémoire), est de revenir à l'onglet de départ, puis de sortir. Garder une seule entrée pour les onglets ; les fiches gardent la leur. (`src/app/retour.ts`)
- **NT12 · S. Une déconnexion annoncée mais absente.** Plus › « Partager et compte · Membres de la maison, déconnexion » n'a aucun bouton de déconnexion, et l'artisan, le lecteur et le maître d'œuvre ne peuvent pas partager ([capture](captures/navigation-telephone/compte-sans-deconnexion.png)). Le menu ⋯ étant masqué, le thème clair ou sombre et le nom de la maison ne se changent pas non plus au téléphone. Ajouter « Se déconnecter » et « Thème » dans Plus, et intituler la ligne « Membres et compte » pour ces trois rôles. (`src/app/phone.ts`, `vPlus` ; `src/account/gate.ts`, `shareScreen`)
- **NT13 · S. « À venir · à partir du 14 déc. », le 24 décembre.** L'écran annonce « Aucune tâche en cours ». Ranger ces tâches sous « Devait commencer » avec un bouton « C'est commencé ». (`src/app/phone.ts`, `vChantier`)
- **NT14 · S. Le retard affiché ne se touche pas.** Sur « Mes maisons », « 1 tâche en retard · 1 paiement en retard » est du texte ([capture](captures/navigation-telephone/mes-maisons-retards.png)). « Commencer le plan » s'affiche juste dessous alors que le chantier est en cours. Faire de la ligne un lien vers les paiements en retard, et écrire « Continuer » dès qu'il y a des tâches. (`src/account/gate.ts`, `watchHtml`, `card`)
- **NT15 · S. « Mesure » sans plan.** Le message « Touchez la pièce dont vous avez la mesure » s'affiche sur « Pas encore de plan » ([capture](captures/navigation-telephone/sans-compte-mesure.png)). Masquer le bouton tant qu'il n'y a pas de pièce. Le relevé guidé (Q49, à faire) est la vraie réponse. (`src/app/phone.ts`)
- **NT16 · M. Vers l'ordinateur, on repart de zéro.** La fiche d'une tâche dit « se modifient sur tablette ou ordinateur » sans lien. Le lien proposé ailleurs mène toujours à `#plan`. Le code QR s'affiche sur le téléphone, à viser avec un ordinateur portable ; le sens utile, un code sur l'ordinateur à scanner au téléphone, n'existe pas. Mettre « M'envoyer cette tâche » dans la fiche (après NT7) et « Ouvrir sur mon téléphone » dans le menu de l'ordinateur. (`src/app/phone.ts`, `houseLink`, `bigLinks` ; `src/app/hmenu.ts`)
- **NT17 · M. Le statut se perd sur ordinateur.** Un point « À reprendre » noté au téléphone devient, dans le planning, une tâche « Autre » d'une semaine, sans marque ([capture](captures/navigation-telephone/reprise-ordinateur-planning.png)). Une photo à ranger se voit, mais l'écran renvoie au téléphone pour la ranger. Afficher l'étiquette « À reprendre » dans la frise et permettre de ranger les photos des deux côtés. (`src/app/wide.ts`, `src/app/phone.ts`, `photosPrises`)
- **NT18 · S. Téléphone couché.** Sur 342 px de haut, la carte du bas prend la place et cache presque tout le plan, avec le bouton + coupé ([capture](captures/navigation-telephone/paysage-plan.png)). Placer la carte à droite du plan, ou la replier. (`src/styles.css`, `body.phone[data-ptab=plan]`)

### Pistes d'excellence

- **NT19 · M. Chercher.** Aucun champ de recherche au téléphone. Une loupe dans l'en-tête, qui cherche tâches, pièces, dépenses et artisans, prolonge Q78 (à faire), pensé jusqu'ici pour le clavier.
- **NT20 · M. « Depuis votre dernière visite ».** Trois lignes en tête du Chantier : tâche confiée, date changée, photo ajoutée, chacune touchable. La base sait déjà le dire (Q63), mais seulement sur « Mes maisons ».

## Les parcours par rôle

| Rôle | Note | Ce qui marche | Où l'on hésite |
|---|---|---|---|
| Propriétaire | 7,5 | Photo, dépense et mesure en un toucher | Retrouver une dépense ancienne, « Nouvelle tâche » |
| Maître d'œuvre | 5,5 | État des tâches, photo dans une tâche | Premier écran grisé, planning annoncé mais non modifiable |
| Artisan | 6 | Arrivée directe si connecté, dépenses à lui | Trouver ses tâches ; rien ne dit quoi faire si aucune n'est confiée |
| Lecteur | 6,5 | Tout se consulte | Trois boutons et les cases grisés sans raison d'être |

## Notes par écran

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Arrivée par lien, connexion | 7 | Garder la destination (NT8) |
| Mes maisons | 7 | Passer son tour avec une seule maison (NT9), retards touchables (NT14) |
| Chantier | 7 | Gestes et tâches selon le rôle (NT4, NT5), nouveautés (NT20) |
| Tâches | 6,5 | « Les miennes », recherche, retour cohérent (NT2, NT4, NT19) |
| Dépenses | 6 | Liste entière et fiche d'une dépense (NT6) |
| Plan | 7,5 | Liens avec les tâches (NT10), écran couché (NT18) |
| Maison 3D | 7 | Retirer « Nouvelle tâche » (NT3) |
| Plus | 6 | Sortie de la version complète (NT1), déconnexion et thème (NT12) |

## Ordre conseillé

| Étape | Constats | Pourquoi | Note attendue |
|---|---|---|---|
| 1. Les pièges | NT1, NT2, NT3, NT5, NT12, NT15 | Petits, visibles tout de suite, sans migration | 8 |
| 2. La destination | NT8, NT9, NT7, NT11 | Un même travail sur l'adresse et l'historique, à faire avec l'ordinateur | 8,5 |
| 3. Retrouver | NT4, NT6, NT10, NT13, NT14 | Rend l'application utile à l'artisan dès l'ouverture | 9 |
| 4. D'un appareil à l'autre | NT16, NT17, NT18, NT19, NT20 | Demande l'étape 2 | 9,5 |

Les notes attendues sont des estimations.
