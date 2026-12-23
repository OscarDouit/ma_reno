# Mesureur d'efficacité (4e passe)

_23 décembre 2026 · commit audité : 13703f5 · rôle 3 de `AUDITEURS.md`._

**Verdict : 7/10.** Dessiner, poser des ouvertures et solder un paiement sont au niveau visé ou tout près. Trois parcours coûtent beaucoup trop cher : **créer cinq tâches (48 clics, près de 2 minutes)**, **remplir le cerfa (21 clics)** et **dessiner sur téléphone**, où le message de confirmation bloque les outils.

À corriger en premier :

1. **E1** : la fiche d'une tâche se redessine à chaque champ. On ne peut pas y taper une date, Tab perd sa place, et il faut parfois cliquer deux fois.
2. **E2** : proposer la saisie de plusieurs tâches d'affilée, sans passer par la fiche.
3. **E3** : sur téléphone, ne plus poser le message sur les outils.

## Mesures

« Temps estimé » : temps d'une personne qui sait où aller, sans lecture ni hésitation (méthode plus bas). « Gestes » : clics ou touchers, plus glisser. L'écart compare les gestes à l'objectif.

| Parcours | Profil et appareil | Gestes | Frappes | Souris (px) | Écrans | Décisions | Temps estimé | Machine | Objectif | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| **1. Maison et 5 pièces collées** | Débutant, ordinateur | 19 | 17 | 7 561 | 3 | 8 | 46,6 s | 3,1 s | 12 gestes, 30 s | +7 |
| | Habitué, ordinateur | 17 | 0 | 7 551 | 3 | 7 | 37,1 s | 2,9 s | | +5 |
| | Habitué, par les cotes, au clavier | 2 | 107 | 1 450 | 3 | 9 | 36,6 s | 1,5 s | | gestes atteints, +6,6 s |
| | Débutant, téléphone (version complète) | 22 | 16 | 4 582 | 5 | 10 | 53,2 s | 3,1 s | | +10 |
| **2. Dix ouvertures** | Débutant, ordinateur | 12 | 0 | 4 283 | 1 | 2 | 18,3 s | 1,3 s | 12 gestes, 19 s | **atteint** |
| | Habitué, ordinateur | 10 | 2 | 2 734 | 1 | 2 | 17,7 s | 1,1 s | | **atteint** |
| | Débutant, téléphone (version complète) | 12 | 0 | 1 427 | 1 | 2 | 38,0 s, dont 17,5 s d'attente | 18,6 s | | temps doublé (E3) |
| **3. Cinq tâches, budget et dates** | Débutant, ordinateur | 48 | 104 | 13 271 | 10 | 9 | 115,7 s | 7,1 s | 8 gestes, 60 s | **6 fois trop** |
| | Habitué, ordinateur | 51 | 116 | 13 449 | 12 | 10 | 115,0 s | 7,5 s | | **6 fois trop** |
| | Débutant, téléphone (version complète) | 54, dont 3 perdus | 116 | 6 594 | 12 | 10 | 131,6 s | 11,0 s | | **7 fois trop** |
| **4a. Noter une dépense** | Débutant, téléphone | 5 | 13 | 570 | 3 | 2 | 13,9 s | 0,7 s | 3 gestes, 8 s | +2 |
| | Habitué, téléphone | 3 | 5 | 335 | 3 | 1 | 7,4 s | 0,5 s | | **atteint** |
| | Débutant, ordinateur | 7, dont 1 perdu | 17 | 3 124 | 3 | 2 | 19,3 s | 2,0 s | | +4 |
| | Habitué, ordinateur | 6, dont 1 perdu | 7 | 2 723 | 3 | 2 | 13,8 s | 1,8 s | | +3 |
| **4b. Solder un paiement** | Les deux profils, téléphone | 2 | 0 | 182 à 503 | 2 | 2 | 5,3 s | 0,2 s | 2 gestes, 6 s | **atteint** |
| | Les deux profils, ordinateur | 2 | 0 | 1 365 | 2 | 2 | 5,3 s | 0,3 s | | **atteint** |
| **5. Mesure du téléphone appliquée au plan** | Saisie en mètres, à corriger | 7 | 4 | 1 392 | 5 | 5 | 18,1 s | 2,1 s | 5 gestes, 12 s | +2 |
| | Habitué, en centimètres | 6 | 3 | 1 648 | 6 | 4 | 13,8 s | 1,8 s | | +1 |
| **6a. Dossier : plans en PDF** | Débutant, ordinateur | 16 | 30 | 5 362 | 4 | 4 | 44,2 s | 15,9 s | 12 gestes, 35 s | +4 |
| | Habitué, ordinateur | 15 | 30 | 5 019 | 4 | 4 | 40,5 s | 13,8 s | | +3 |
| **6b. Dossier : cerfa en PDF** | Débutant, ordinateur | 21, dont 1 perdu | 48 | 5 375 | 1 | 5 | 54,5 s | 9,2 s | 10 gestes, 30 s | **2 fois trop** |
| | Habitué, ordinateur | 21, dont 1 perdu | 48 | 5 375 | 1 | 5 | 50,7 s | 10,0 s | | **2 fois trop** |
| **7. Partage avec l'artisan** | Artisan ayant un compte | environ 3 | e-mail | non mesuré | 2 | 2 | non mesuré | non mesuré | 3 gestes, 15 s | atteint **d'après le code** |

Les fichiers PDF eux-mêmes sortent en 0,2 à 0,6 s. Tous les chiffres bruts, défilements et recadrages compris, sont dans [mesures.json](mesures.json).

**Ce qui ressort de la comparaison débutant et habitué.** Pour les tâches, l'habitué n'a aucun raccourci : il fait autant de gestes que le débutant (51 contre 48, parce que le débutant profite du formulaire « Premier chantier », plus court que la fiche). Pour le cerfa, les gestes sont identiques.

### Comment les objectifs ont été fixés

Ce sont des chemins minimaux que j'ai calculés avec la même méthode, **pas des chronométrages d'applications concurrentes**. Les applications ci-dessous ont servi à vérifier qu'ils sont réalistes, d'après leur documentation ; je ne les ai pas utilisées.

- **Pièces** : un glisser par pièce, le type en un clic. Dans [Magicplan](https://help.magicplan.app/create-a-room-with-the-define-corners-feature), on choisit le type puis on touche chaque angle.
- **Ouvertures** : un clic par ouverture plus un par outil. [Floorplanner](https://fpcdn.s3.us-east-1.amazonaws.com/static/brochures/Floorplanner-editor-manual-04-2025.pdf) fait glisser chaque élément sur le mur ; [Magicplan](https://help.magicplan.app/add-furniture-objects) demande de choisir mur, ajout, catégorie et objet, puis de le placer. Ma Réno fait mieux.
- **Tâches** : une ligne tapée par tâche, à la manière de l'[ajout rapide de Todoist](https://www.todoist.com/help/articles/use-task-quick-add-in-todoist-va4Lhpzz) (page repérée par recherche, non consultée).
- **Dépense, mesure, dossier, partage** : le nombre d'informations que l'application ne peut pas deviner, plus un clic pour valider.

## Méthode et limites

- `e2e/mesures.spec.ts` joue les parcours dans Chromium : ordinateur en 1440 × 900, iPhone 13 simulé. Deux séries complètes ont été comparées : mêmes gestes partout, sauf un toucher de plus sur le téléphone au parcours 3 (54 contre 53). Une troisième a servi aux captures.
- **Temps estimé** : modèle KLM ([Kieras](https://web.eecs.umich.edu/~kieras/docs/GOMS/KLM.pdf)). Frappe 0,28 s (débutant) ou 0,20 s (habitué), pointer 1,1 s, clic 0,2 s, passer de la souris au clavier 0,4 s, décider 1,35 s. Un défilement compte comme un pointage, par convention. **Un vrai débutant sera plus lent** : ce temps ne compte ni lecture ni hésitation.
- **Machine** : durée du script, sans pause humaine. Elle dépend de l'ordinateur utilisé et sert surtout à comparer deux passes.
- « Débutant » suit les étapes proposées par l'app ; « habitué » prend le chemin le plus court trouvé. Ce sont des scénarios, pas des personnes observées.
- **Aucune connexion à la production.** Un premier build normal avait été lancé avant la consigne ; il n'a jamais été servi ni ouvert, donc aucune requête n'est partie. Il a été refait avec une adresse Supabase fictive. L'adresse du terrain et le cadastre sont imités, sans appel extérieur.
- **Non mesuré** :
  - le partage (parcours 7), lu dans le code seulement. Les personas l'ont rejoué sur une base simulée : voir [personas.md](personas.md) ;
  - le passage réel d'une mesure du téléphone à l'ordinateur : les deux tailles d'écran partageaient le même navigateur. Sans compte, il faut en plus télécharger une copie, la transférer et la rouvrir ;
  - les ouvertures, le tracé et la création de tâches n'existent sur téléphone que dans la « version complète » ;
  - le dossier de mairie sur téléphone, et le délai réel de recherche d'une adresse.

## Constats

Effort : S moins de 2 jours, M 3 à 8 jours, L plus de 2 semaines.

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| E1 | Important | M | La fiche d'une tâche se redessine à chaque champ : date impossible à taper, focus et clics perdus | Vu en vrai |
| E2 | Important | M | Créer cinq tâches demande environ 50 clics, sans raccourci | Mesuré |
| E3 | Important | S | Téléphone : le message de 9 secondes couvre les outils | Mesuré |
| E4 | Important | S | Cerfa : la section se replie après deux réponses sur cinq | Vu en vrai |
| E5 | Important | S | Téléphone : la maison commencée disparaît en ouvrant la version complète | Vu en vrai |
| E6 | Important | S | « Chantier terminé » alors qu'aucune tâche n'est faite | Vu en vrai |
| E7 | Important | M | Partager avec un artisan sans compte : un aller-retour par l'administrateur | Déduit du code |
| E8 | Confort | S | Type de pièce : deux clics au lieu d'un | Mesuré |
| E9 | Confort | S | La vue se recadre pendant le tracé | Vu en vrai |
| E10 | Confort | S | Ordinateur : pas de « Noter une dépense » direct | Mesuré |
| E11 | Excellence | M | Aligner les clics de l'habitué sur les meilleurs | Proposition |
| E12 | Excellence | S | Garder ces chiffres sous contrôle | Proposition |

### E1. La fiche d'une tâche se redessine à chaque champ

**Important · M · vu en vrai.** Rejoint le constat A1 de l'[accessibilité](accessibilite.md), qui le juge bloquant au clavier. Voici ce qu'il coûte à tout le monde.

**Ce qu'on voit.**

- **On ne peut pas taper une date.** Dans « Début », taper 03042027 (le 4 mars 2027, navigateur en anglais) laisse le 23 décembre 2026. Hors de l'app, le même champ donne bien le 4 mars 2027. Sur l'échéance d'un paiement, la même frappe a enregistré **en silence une fausse date**, le 23 janvier 2026. Seul le petit calendrier marche. La date de naissance du cerfa, elle, se tape bien.
- **Tab ne passe pas au champ suivant** après une saisie : on repart du haut de la page.
- **Un clic se perd.** Taper un montant de paiement puis cliquer le rond « payé » : rien. Il faut cliquer deux fois. Même chose dans le cerfa, en ouvrant une liste juste après l'adresse électronique. Reproduit avec des appuis de 20, 100 et 180 ms.

![Date tapée au clavier, restée au 23 décembre](captures/efficacite/t3-date-perdue.png)

**Pourquoi c'est un problème.** Une échéance fausse et silencieuse peut faire rater un paiement. L'habitué ne peut jamais remplir la fiche au clavier.

**Cause (déduite du code).** Chaque changement de champ appelle `commit()`, qui redessine tout le panneau (`renderAll`). Le champ en cours et le bouton visé sont remplacés sous la main.

**Recommandation.** Ne pas remplacer le panneau pendant la saisie : enregistrer, puis ne mettre à jour que les totaux et le titre. Pour les dates, enregistrer à la sortie du champ. Ajouter trois tests : date tapée, Tab de champ en champ, montant puis « payé » en un clic.

**Fichiers** : `src/app/nav.ts` (223 et gestionnaire `change`), `src/app/save.ts` (45), `src/app/pay.ts` (137), `src/app/cerfa.ts`.

### E2. Créer cinq tâches demande environ 50 clics

**Important · M · mesuré.**

**Ce qu'on voit.** « Nouvelle tâche » ouvre une fiche : intitulé, calendrier, durée, budget, lot. Puis retour au planning, et on recommence. Cinq tâches : 48 à 51 clics, plus de 100 frappes, 10 à 12 changements d'écran. Le lot est « Autre » par défaut, même pour « Peinture », et la date est celle du jour, même si une tâche se termine plus tard.

![La fiche à remplir pour chaque tâche](captures/efficacite/t3-fiche-debutant.png)
![Le planning obtenu](captures/efficacite/t3-planning-debutant.png)

**Pourquoi c'est un problème.** Un chantier réel compte 15 à 20 tâches : à ce rythme, plus de 5 minutes de clics. C'est le parcours le plus loin de son objectif.

**Recommandation.** Une ligne « Ajouter une tâche » en bas de la frise : intitulé, lot, début, durée, budget, Entrée pour passer à la suivante. Trois aides suppriment la plupart des clics :

- lot deviné d'après l'intitulé (« Peinture » donne Peinture) ;
- début proposé à la fin de la tâche précédente ;
- « Créer et ajouter une autre » dans la fiche.

Le formulaire « Premier chantier » a déjà les bons champs : le proposer pour les suivants serait un premier pas (S).

![Le formulaire « Premier chantier »](captures/efficacite/t3-premier-chantier.png)

**Fichiers** : `src/app/nav.ts` (223), `src/app/first.ts`, `src/app/wide.ts`.

### E3. Téléphone : le message couvre les outils

**Important · S · mesuré.**

**Ce qu'on voit.** Après la dernière pièce, puis après la dernière porte, le message reste 9 secondes sur les boutons Porte et Fenêtre. Il faut attendre qu'il parte : **17,5 s sur 38 s**. Les outils sont aussi coupés en bas par le panneau.

![Le message sur la barre d'outils](captures/efficacite/t2-tel.png)
![Outils rognés par le panneau dès l'arrivée](captures/efficacite/t1-tel-outils.png)

**Pourquoi c'est un problème.** Le message dit « choisissez l'outil » en cachant l'outil ([capture](captures/efficacite/t1-tel-5pieces.png)).

**Recommandation.** Sur petit écran, placer le message en haut du plan. Remonter la barre d'outils au-dessus du panneau.

**Fichiers** : `src/app/save.ts` (58), `src/styles.css`.

### E4. Cerfa : la section se replie en cours de réponse

**Important · S · vu en vrai.**

**Ce qu'on voit.** « Situation juridique du terrain » pose cinq questions. Dès la deuxième réponse, elle se replie avec la mention « complet ». Il faut la rouvrir après chaque réponse. Chaque question demande deux clics (ouvrir la liste, choisir).

![Section repliée, notée « complet »](captures/efficacite/t6-cerfa-debutant.png)

**Pourquoi c'est un problème.** On croit avoir fini : trois questions officielles restent sans réponse. C'est aussi l'essentiel des 21 clics.

**Recommandation.** Ne jamais replier pendant la saisie ; « complet » seulement à cinq réponses. Remplacer les listes par des boutons Oui, Non, Je ne sais pas. Ajouter « Non à tout », à relire avant de valider. On passe sous 12 clics.

**Fichiers** : `src/app/cerfa.ts` (`vCerfa`, condition `!D.lot || !D.cu`, et `cerfaMissing`).

### E5. Téléphone : la maison commencée disparaît

**Important · S · vu en vrai.** Variante de P14, toujours ouvert.

**Ce qu'on voit.** « Commencer », puis Plus › « Afficher la version complète » : on arrive sur « Mes maisons », qui dit « Créez votre première maison ». Celle qu'on vient d'ouvrir n'y est pas.

![La maison commencée n'est plus là](captures/efficacite/t1-tel-maison-perdue.png)

**Pourquoi c'est un problème.** C'est le seul chemin vers le dessin sur téléphone, et il commence par une perte apparente. Il coûte 3 touchers et une saisie.

**Recommandation.** Ouvrir la version complète sur la même maison, écran « Comment voulez-vous commencer ? ».

**Fichiers** : `src/app/phone.ts` (297).

### E6. « Chantier terminé » avec 0 tâche terminée

**Important · S · vu en vrai, cause dans le code.**

**Ce qu'on voit.** Cinq tâches « À faire » dont les dates sont passées : le planning titre « Chantier terminé », et juste dessous « 0 tâche terminée sur 5 ».

![Le titre contredit l'avancement](captures/efficacite/t3-chantier-termine.png)

**Pourquoi c'est un problème.** C'est le moment où il faut alerter, et l'écran rassure.

**Recommandation.** « Terminé » seulement si toutes les tâches le sont. Sinon : « 5 tâches en retard · fin prévue le 23 nov. ».

**Fichiers** : `src/app/wide.ts` (`planTitle`, 64).

### E7. Partager avec un artisan qui n'a pas de compte

**Important · M · déduit du code.**

**Ce qu'on lit.** Si l'artisan a un compte : Partager, son adresse, le rôle « artisan » déjà coché, Envoyer. Environ 3 clics, très bien. Sinon : un message, « Demander un compte », l'intervention de l'administrateur, puis **le propriétaire doit revenir partager une seconde fois**. Le lien de 14 jours exige aussi un compte. Et sans compte soi-même, le menu ne contient pas « Partager » : rien ne dit que la fonction existe.

![Menu sans compte : pas de « Partager »](captures/efficacite/t7-menu.png)
![Comptes ouverts sur invitation](captures/efficacite/t7-sans-compte.png)

**Pourquoi c'est un problème.** C'est le cas le plus courant : un artisan contacté pour la première fois n'a pas de compte.

**Recommandation.** Garder l'invitation « en attente » et l'activer toute seule à la création du compte. Au-delà, un lien sans compte, limité à ses tâches.

**Fichiers** : `src/account/gate.ts` (917 à 1010).

### E8. Type de pièce : deux clics au lieu d'un

**Confort · S · mesuré.** La bulle « Quelle pièce est-ce ? » demande de choisir, puis de valider : 10 clics pour cinq pièces. Un clic sur le type pourrait valider, le nom restant modifiable dans le panneau. Gain : 5 clics, soit l'essentiel de l'écart du parcours 1. **Fichier** : `src/app/roomask.ts`.

### E9. La vue se recadre pendant le tracé

**Confort · S · vu en vrai.** Après la troisième pièce, le plan change d'échelle tout seul, sur ordinateur comme sur téléphone. Le geste suivant part d'un repère qui a bougé. Voir aussi I12 ([interaction](interaction.md)). Une protection existe déjà (`holdView`, ajoutée après la passe 2) mais ne suffit pas ici ; la cause exacte n'a pas été cherchée. Garder la vue fixe tant que l'outil Pièce est actif et que la maison tient à l'écran. **Fichier** : `src/app/plan.ts` (66 à 74).

### E10. Ordinateur : pas de « Noter une dépense » direct

**Confort · S · mesuré.** Noter 48,90 € prend 3 touchers sur téléphone et 6 à 7 clics sur ordinateur : planning, tâche, « + Paiement », montant, « payé » deux fois (E1). La ligne ajoutée fait aussi apparaître « L'échéancier fait 6 249 € pour un budget de 6 200 € », juste mais surprenant pour un petit achat.

![La dépense ajoutée à l'échéancier](captures/efficacite/t4-ordi-debutant.png)

Reprendre le formulaire du téléphone dans Budget. **Fichiers** : `src/app/pay.ts`, `src/app/phone.ts`, `src/app/wide.ts`.

### E11. Aller au niveau des meilleurs

**Excellence · M.** Par ordre de gain :

- coller une liste depuis un tableur dans le planning (une ligne, une tâche) ;
- « Poser une fenêtre dans chaque pièce », à ajuster ensuite ;
- dossier : demander les cinq informations manquantes sur un seul écran, puis « Tout télécharger » (plans et cerfa) ;
- taper « 390 » en cm ou « 3,90 » en m sans question quand une seule lecture est plausible.

### E12. Garder ces chiffres sous contrôle

**Excellence · S.** Le fichier de mesure est prêt. Fixer un plafond de gestes par parcours ferait échouer le contrôle automatique si un clic s'ajoute. Il est déjà pris par `npm run e2e`, ce qui ajoute environ 2 min 30.

## Écrans traversés

| Écran | Note | Pour 10/10 |
|---|---|---|
| Plan, ordinateur : tracer des pièces | 8 | Type en un clic (E8), vue stable (E9) |
| Plan, ordinateur : poser des ouvertures | 9,5 | Dupliquer d'une pièce à l'autre (E11) |
| Pièce par dimensions, au clavier | 8,5 | Valider dès le type choisi : trop de Tab jusqu'au bouton |
| Plan, téléphone, version complète | 4 | Message hors des outils (E3), maison conservée (E5), barre entière |
| Premier chantier | 8,5 | Le reproposer pour les tâches suivantes |
| Fiche d'une tâche | 4 | Saisie au clavier fiable (E1), ajout en série (E2) |
| Planning | 6 | Ajout en ligne (E2), titre juste (E6) |
| Budget, ordinateur | 7,5 | « Noter une dépense » (E10) |
| Dépenses, téléphone | 9 | Aligner montant et bouton « Marquer payé », trop serrés |
| Noter une dépense, téléphone | 9 | Rien d'indispensable : 3 touchers pour l'habitué |
| Mesure, téléphone | 8 | Boutons des dimensions plus évidents, unité identique partout |
| Mesure à valider, ordinateur | 9 | Tout valider d'un coup quand il y a plusieurs mesures |
| Dossier, étapes et plans | 7,5 | Moins d'allers-retours vers le terrain et les photos |
| Dossier, cerfa | 5,5 | Section qui reste ouverte, « Non à tout » (E4) |
| Partager, sans compte | 5 | Dire que le partage existe et comment l'obtenir (E7) |

## Ce qui est excellent, à garder

- **Une ouverture, un clic.** L'outil reste actif : 12 gestes pour 10 ouvertures, le minimum possible en comptant le choix de l'outil. Mieux que les deux applications de référence consultées ([capture](captures/efficacite/t2-ordi-debutant.png)).
- **Les pièces se collent toutes seules** : aucun ajustement sur cinq pièces ([capture](captures/efficacite/t1-ordi-debutant.png)). Par les cotes, tout se fait au clavier avec la touche A ([capture](captures/efficacite/t1-ordi-cotes.png)) : P5 confirmé corrigé.
- **La dépense en 3 touchers et 7,4 s**, chantier en cours déjà choisi ([capture](captures/efficacite/t4-depense.png)).
- **« Marquer payé » en 2 touchers**, retards en tête ([capture](captures/efficacite/t4-retards.png)) : P2 confirmé corrigé.
- **La mesure en mètres est comprise** : « Corriger en 3,90 m » ([capture](captures/efficacite/t5-metres.png)), confirmation claire ([capture](captures/efficacite/t5-notee-debutant.png)), et l'effet sur le plan est montré avant d'appliquer ([capture](captures/efficacite/t5-revue-debutant.png)) : P1 confirmé corrigé.
- **Le dossier dit où on en est** ([capture](captures/efficacite/t6-arrivee.png)), cale la maison sur la parcelle ([capture](captures/efficacite/t6-terrain-debutant.png)) et sort six planches en un clic ([capture](captures/efficacite/t6-plans-debutant.png)). Le cerfa arrive avec 46 champs déjà remplis.

## Refaire les mesures

```sh
VITE_SUPABASE_URL=https://base.exemple.invalid VITE_SUPABASE_ANON_KEY=cle-fictive npx vite build
MESURES=docs/ux-audit/passe-N/mesures.json npx playwright test e2e/mesures.spec.ts --trace off
```

Ajouter `CAPTURES=dossier` pour les captures. Les gestes se comparent d'une passe à l'autre ; le temps machine, seulement sur le même ordinateur. Si E1 est corrigé, faire passer l'habitué par Tab dans `fiche()` : le gain se verra tout de suite.
