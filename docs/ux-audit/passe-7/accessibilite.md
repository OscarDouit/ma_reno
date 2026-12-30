# Passe 7 · Accessibilité de la nouvelle interface

_Rôle 6 du panel (`AUDITEURS.md`). Commit audité : **de511cf** (PR 50 à 57 fusionnées). 30 décembre 2026._

## En bref

**Note : 8 / 10** (6 à la passe 4).

La refonte n'a pas abîmé l'accessibilité, elle l'a améliorée : le seul bloquant de la passe 4 est levé, on remplit une fiche entière au clavier, et le thème sombre ne montre aucun défaut de contraste de texte. Ce qui manque vient surtout de la nouvelle organisation : la fiche de droite s'ouvre loin du clavier, et la liste des pièces a disparu du plan sur ordinateur.

Constats : **0 bloquant, 6 importants, 6 de confort, 2 d'excellence.**

Trois priorités :

1. **B1** : amener le clavier dans la fiche de droite quand on ouvre une tâche ou un artisan.
2. **B2** : pouvoir choisir une pièce, un mur ou une porte sans souris depuis le plan.
3. **B3** : faire dire aux listes de choix la valeur choisie (« En cours », « À faire »).

## Ce qui a changé depuis la passe 4

| Constat de la passe 4 | Aujourd'hui | Ce qui a été vérifié |
|---|---|---|
| A1 Focus perdu après chaque champ et bouton (bloquant) | **presque corrigé** | 163 boutons et champs essayés un par un, 157 gardent le focus. Restes : B4 |
| A2 Flèches et Retour arrière modifient la pièce depuis un bouton | **corrigé** | 30 flèches, Retour arrière et Suppr sur un bouton de la fiche : la pièce ne bouge pas. Sur le plan, « Pièce déplacée de 10 cm » s'affiche |
| A3 Portes, fenêtres, murs, escaliers impossibles au clavier | **corrigé** | Porte posée au clavier de bout en bout. Mur, escalier et pièce : la fenêtre « par dimensions » s'ouvre |
| A4 Zoom 200 et 400 % | **corrigé, sauf le plan à 400 %** | À 200 %, tout se lit ([plan](captures/accessibilite/07-zoom-200-plan.png), [budget à 400 %](captures/accessibilite/09-zoom-400-budget.png)). À 400 %, les barres recouvrent encore la maison ([capture](captures/accessibilite/08-zoom-400-plan.png)), limite connue. Nouveau défaut à 320 px : B5 |
| A5 Calendrier : état et retard par l'aspect seul | **corrigé** | « Terminée » et « + 23 j » écrits à côté des barres, état et dates annoncés |
| A6 Boutons identiques | **corrigé** | « Noter comme payé : Paiement à mi-chantier (40 %), Électricité RDC, 2 480 € » |
| A7 Bords trop pâles | **corrigé** | Champs et cases : 3,58 en clair, 3,62 en sombre (minimum 3) |
| A8 Raccourcis d'une lettre partout, Espace neutralisé | **corrigé** | D, E, A, M sur l'onglet Budget : rien ne se passe. Espace ouvre bien l'onglet |
| A9 Contraste élevé de Windows | **en partie, avec une régression** | Le calendrier se lit. Deux textes choisis sont devenus invisibles : B7 |
| A10 Dossier : planches, étapes, remplissage automatique | **corrigé** | Étapes nommées, planches dans de vrais boutons, `autocomplete` présent, champs groupés |
| A11 Titre de page, lien d'évitement, h1 | **corrigé** | « Tâches · Maison de 1920 · Ma Réno » ; un h1 par écran |
| A12 3D sans nom ni clavier | **corrigé** | La 3D décrit la maison, les flèches la tournent, boutons de rotation et de zoom |
| A13 Fenêtre « Ajouter une pièce » | **corrigé** | Message relié au champ : « Vouliez-vous dire 400 cm ? » ([capture](captures/accessibilite/10-erreur-reliee-au-champ.png)) |
| A14 Vert illisible en sombre | **corrigé** | Aucun texte sous 4,5:1 en sombre sur 61 états |
| A15 Petits écarts ARIA | **en partie** | Thème et listes corrigés ; le même écart revient dans deux menus : B8 |
| A16 Petites cibles au téléphone | **corrigé** | Aucune cible touchable sous 44 px sur les 18 états du téléphone |
| A17 Décrire la maison en texte | **ouvert** | Voir B13 |
| A18 Contrôles dans les tests | **en partie** | axe-core n'est toujours pas dans les tests : B14 |

**Régressions dues à la refonte** : B2 (la liste des pièces n'est plus à l'écran sur ordinateur) et B7. **Nouveau** : B1, B5, B6, B9, B10, B11. **Ancien mais jamais relevé** : B3.

## Méthode et limites

- Application construite en local avec une adresse de base fictive ; le navigateur de test ne pouvait joindre que `localhost`. Aucune connexion, aucun compte. Le code de l'app n'a pas été modifié.
- axe-core 4.14.1 sur 61 écrans ou états (43 sur ordinateur, 18 sur téléphone), en clair et en sombre. La passe 4 en couvrait 31.
- Clavier seul : ordre de tabulation, 163 boutons et champs du plan, de la fiche d'une pièce, de la fiche d'une tâche et du téléphone.
- Fenêtres de 720 × 450 et 360 × 225 px (1440 × 900 zoomé à 200 et 400 %), largeurs de 320 à 1000 px, espacement de texte agrandi, daltonisme (deutéranopie), couleurs forcées, animations réduites, iPhone 13 simulé.
- **Non fait** : vrai lecteur d'écran (NVDA, VoiceOver, TalkBack), personnes concernées, « Mes maisons » et le partage (il faut un compte), PDF produits. Ce que « dit » un lecteur d'écran est déduit de l'arbre d'accessibilité.
- Sauf mention « déduit du code », chaque constat est **vu en vrai**.

## À garder

- **Créer une tâche est rapide au clavier** : 6 tabulations du titre au budget, contre 24. Entrée enregistre et place sur la nouvelle tâche.
- **Le thème sombre** : aucun défaut de contraste de texte ([capture](captures/accessibilite/12-sombre-tache.png)).
- **Les couleurs accompagnées d'un mot** : « À créer », « À démolir », « En retard de 23 jours », « Payé le ». Le plan et le calendrier restent clairs pour un daltonien ([capture](captures/accessibilite/13-calendrier-deuteranopie.png)).
- **La recherche (Ctrl+K)** : au clavier de bout en bout, et le focus revient à sa place.
- **Les menus et fenêtres d'ordinateur** : Échap ferme et rend le focus au bouton d'origine.
- **Les animations réduites** : aucune animation en cours sur cinq écrans.

## Notes par écran

| Écran | Passe 4 | Passe 7 | Ce qu'il faudrait pour 10/10 |
|---|:-:|:-:|---|
| Accueil | 9 | 9 | Essai avec un vrai lecteur d'écran (« Mes maisons » non revu) |
| Écran de départ | 7,5 | 9 | Focus posé sur le premier choix après « OK » |
| Plan | 4,5 | 7 | Choisir une pièce, un mur ou une porte au clavier ; 320 px réparé |
| Maison (3D) | 6 | 8,5 | Menu « Vue » sans attribut interdit |
| Visite | 7,5 | 7,5 | Focus posé dans la barre de visite à l'entrée et rendu à la sortie |
| Tâches et fiche | 4,5 | 7 | Focus amené dans la fiche ; état annoncé dans la liste |
| Artisans | nouveau | 7 | « En retard » écrit pour un paiement ; focus amené dans la fiche |
| Calendrier | 6 | 8,5 | Focus amené dans la fiche ; lignes en liste |
| Budget | 6 | 9,5 | Rien de notable, à confirmer au lecteur d'écran |
| Autorisations | 5,5 | 9 | Titre sur le tableau des fenêtres |
| Téléphone | 7,5 | 8 | Focus rendu à la fermeture d'une fiche |

## Mesures et objectifs

| Mesure | Passe 4 | Passe 7 | Objectif |
|---|---|---|---|
| Tabulations du titre au budget d'une tâche neuve | 24 (titre, budget, durée) | **6** | 6 |
| Boutons et champs essayés qui perdent le focus | 20 sur 24 | **6 sur 163** | 0 |
| Tabulations entre une tâche ouverte et sa fiche | non mesuré | **25** (Artisans 12, Calendrier 19) | 1 |
| Contraste du bord des champs, clair et sombre | 1,26 et 1,34 | **3,58 et 3,62** | 3 |
| Règles WCAG d'axe-core en erreur, tous écrans | 6 | **5** sur deux fois plus d'états | 0 |
| Textes sous le contraste minimal | 1 | **2**, dans un seul écran | 0 |
| Cibles touchables sous 44 px au téléphone | 6 | **0** | 0 |

Parmi les 5 règles, « taille des cibles » semble être une fausse alerte : axe-core compte le nom de la maison, recouvert par le lien « Mes maisons » qui fait 234 × 55 px, et des boutons partiellement masqués par le bas d'une fiche qui défile.

## Constats

| N° | Gravité | Effort | Constat | WCAG |
|---|---|---|---|---|
| B1 | Important | S | La fiche de droite s'ouvre sans que le clavier y aille | 2.4.3, 4.1.3 |
| B2 | Important | M | Plan : aucune pièce, aucun mur à choisir au clavier, sauf par la recherche | 2.1.1 |
| B3 | Important | S | Les listes de choix n'annoncent pas leur valeur | 4.1.2, 2.5.3 |
| B4 | Important | S | Le focus se perd encore à quelques endroits, surtout au téléphone | 2.4.3 |
| B5 | Important | S | Fenêtre de 320 px : une icône géante couvre le plan, l'en-tête se superpose | 1.4.10 |
| B6 | Important | S | Artisans : un paiement en retard n'est signalé que par le rouge | 1.4.1 |
| B7 | Confort | S | Contraste élevé de Windows : texte blanc sur pêche, invisible | 1.4.3 |
| B8 | Confort | S | Menus « Vue » et « Autres » : attribut interdit | 4.1.2 |
| B9 | Confort | S | Fiche d'une tâche : l'état choisi se voit mal | 1.4.11 |
| B10 | Confort | S | « Suivi des poses » : deux textes trop pâles | 1.4.3 |
| B11 | Confort | S | Échap ferme la fiche depuis un champ dans Travaux, pas sur le plan | cohérence |
| B12 | Confort | S | Petites finitions | divers |
| B13 | Excellence | M | Décrire la maison en texte (repris de A17) | |
| B14 | Excellence | S | Mettre axe-core et le focus dans les tests (repris de A18) | |

### B1. La fiche de droite s'ouvre sans que le clavier y aille

**Important · S · vu en vrai**

**Ce qu'on voit.** Dans Tâches, Entrée sur « Électricité RDC » ouvre la fiche à droite, mais le focus reste sur la ligne ([capture](captures/accessibilite/01-fiche-tache-focus-reste-sur-la-ligne.png)). Il faut **25 tabulations**, à travers toutes les autres tâches, pour l'atteindre. 12 dans Artisans, 19 dans le Calendrier. Le lien « Aller au contenu » ramène en haut de la liste, à 33 tabulations de la fiche.

**Pourquoi.** Avec un lecteur d'écran, rien ne dit qu'une fiche vient de s'ouvrir. Au clavier, il faut renoncer ou traverser l'écran. C'est la contrepartie de la colonne de droite, qui est une bonne idée à l'œil.

**Recommandation.** Quand la fiche est ouverte au clavier, poser le focus sur son titre. Le retour fonctionne déjà : Échap et la croix ramènent à la ligne. À la souris, ne rien changer.

**Fichiers** : `src/app/travaux.ts`, `src/app/travaux-lib.ts` (la fonction `auClavier` existe déjà).

### B2. Plan : rien à choisir au clavier, sauf par la recherche

**Important · M · vu en vrai**

**Ce qu'on voit.** Le plan prend le focus, mais Entrée, Espace et Tab n'y choisissent aucune pièce. Avant la refonte, le panneau listait les pièces ; sur ordinateur, la colonne disparaît quand rien n'est choisi, et la liste avec elle. Elle existe encore dans une fenêtre étroite ([capture](captures/accessibilite/03-plan-320-px.png)). Reste Ctrl+K puis « cuisine », qui marche bien mais que rien n'indique sur le plan. La recherche ne trouve ni les murs, ni les portes et fenêtres posées. Ces dernières se rejoignent par la partie « Travaux » de leur pièce.

**Pourquoi.** Corriger une cote ou une porte est l'usage le plus courant du plan. Au lecteur d'écran, le plan s'annonce « 6 pièces » sans dire lesquelles.

**Recommandation.** Sur le plan, Entrée choisit la première pièce, puis Tab ou Page suivante passe à la suivante, avec son nom annoncé. Écrire « Entrée pour choisir une pièce » dans le nom du plan. Cela ne change rien à l'écran et garde la colonne vide comme Oscar l'a voulue.

**Fichiers** : `src/app/plan.ts`, `src/app/nav.ts`.

### B3. Les listes de choix n'annoncent pas leur valeur

**Important · S · vu en vrai dans l'arbre d'accessibilité**

**Ce qu'on voit.** Dans Tâches, le bouton affiche « En cours » mais s'annonce « État : Électricité RDC (mise aux normes) », sans l'état. C'est vrai de toutes les listes nommées de l'app : le nom remplace la valeur. Le défaut existait à la passe 4 et n'avait pas été vu ; il compte plus maintenant que l'état de chaque tâche se règle ainsi.

**Pourquoi.** Une personne aveugle ne peut pas savoir où en est une tâche dans cette liste. En commande vocale, dire « cliquer En cours » ne marche pas.

**Recommandation.** Ajouter la valeur au nom du bouton, dans la fonction `sync` : « État : Électricité RDC, En cours ». Nommer aussi la liste ouverte, qui n'a pas de nom. Une correction pour toute l'app.

**Fichiers** : `src/app/sx.ts`.

### B4. Le focus se perd encore à quelques endroits

**Important · S · vu en vrai**

| Où | Geste |
|---|---|
| Fiche d'une pièce, « Travaux » | Entrée sur une porte ou une fenêtre : sa fiche s'ouvre, le focus est perdu ([capture](captures/accessibilite/02-ouverture-focus-perdu.png)) |
| Même fiche | Tab après avoir écrit dans « Notes » ; Entrée sur « Inchangé » (finitions) |
| Téléphone | Fermer la fiche d'une tâche ou « Ajouter », par la croix ou Échap |
| Téléphone | Passer du plan à la 3D |
| 3D | Entrer dans la visite, puis en sortir |
| Première ouverture | « OK » sur la page d'accueil : on arrive sur « Avez-vous déjà un plan ? » sans focus |

**Pourquoi.** C'est le reste du bloquant A1. Au téléphone, VoiceOver risque de repartir du haut de la page après chaque fiche fermée (déduit).

**Recommandation.** Porte et fenêtre : viser le titre de la nouvelle fiche. Téléphone : retenir le bouton qui a ouvert la fiche et lui rendre le focus. Visite : focus sur « Toute la maison » à l'entrée, sur « Visiter » à la sortie.

**Fichiers** : `src/app/menu-plan.ts`, `src/app/panels.ts`, `src/app/tel.ts`, `src/app/walk.ts`.

### B5. Fenêtre de 320 px : une icône géante couvre le plan

**Important · S · vu en vrai**

**Ce qu'on voit.** À 320 px de large et 640 ou 800 de haut, le bouton des niveaux devient un pavé de 290 × 270 px qui cache le plan ([capture](captures/accessibilite/03-plan-320-px.png)). Le logo recouvre le mot « Maison », et « Budget » touche Annuler et la recherche. À 360 px, seul le logo recouvre encore « Maison ». Dès 420 px, tout va bien.

**Pourquoi.** 320 px est la largeur de référence de la norme. Les téléphones ne sont pas touchés, ils ont leur propre écran. Une tablette avec l'app dans une fenêtre étroite pourrait l'être (déduit).

**Recommandation.** Donner une taille fixe aux icônes de cette barre. Sous 400 px, afficher le seul onglet courant, comme le fait déjà la vue à 400 %.

**Fichiers** : `src/styles/refonte.css`, `src/styles.css` (règles `max-width:420px`).

### B6. Artisans : un paiement en retard n'est signalé que par le rouge

**Important · S · vu en vrai**

**Ce qu'on voit.** « Isol'Habitat, 3 040 € » et « Thermique Dubois, 3 750 € » ont une barre et un montant rouges, sans aucun mot ([capture](captures/accessibilite/04-artisans-paiement-en-retard.png)). Le Budget, lui, les range sous « En retard ». Pour un daltonien, la barre rouge et la barre verte « Tout payé » ont presque le même brun ([capture](captures/accessibilite/05-artisans-deuteranopie.png)). Même chose au téléphone.

**Pourquoi.** La règle de la refonte est « une couleur, toujours avec un mot ». C'est l'endroit où elle manque.

**Recommandation.** Écrire « En retard » sous le montant, comme pour les tâches.

**Fichiers** : `src/app/travaux-pages.ts` (59 à 62), `src/app/tel.ts`.

### B7. Contraste élevé de Windows : texte blanc sur pêche

**Confort · S · vu en vrai (simulation) · régression**

« Choisir » dans la barre d'outils et « Avant travaux, Vous dessinez ici » deviennent invisibles ([capture](captures/accessibilite/06-contraste-force-plan.png)). La règle du contraste élevé impose un texte blanc, et le nouveau fond pêche passe par-dessus le fond sombre qu'elle prévoyait.

**Recommandation.** Dans le bloc `forced-colors`, imposer aussi le fond aux éléments choisis de la refonte.

**Fichiers** : `src/styles/refonte.css`, `src/styles/avant-apres.css`, `src/styles/lot-2d.css` (27).

### B8. Menus « Vue » et « Autres » : attribut interdit

**Confort · S · mesuré (axe-core)**

`aria-pressed` est posé sur des lignes de menu, 11 fois, ce que la norme n'autorise pas. Dans « Vue », `aria-checked` est déjà là et suffit. Dans « Autres », passer les outils en `menuitemradio` avec `aria-checked`.

**Fichiers** : `src/app/tools.ts` (102, 112, 118 à 122).

### B9. Fiche d'une tâche : l'état choisi se voit mal

**Confort · S · mesuré**

« À faire, En cours, Terminée » : le choix n'a qu'un fond gris, à **1,18:1** du fond voisin, et un texte plus foncé. Partout ailleurs, « choisi » veut dire fond pêche et bord orange.

**Recommandation.** Ajouter un bord foncé, ou reprendre le style commun.

**Fichiers** : `src/styles/etape-4.css` (78, 79).

### B10. « Suivi des poses » : deux textes trop pâles

**Confort · S · mesuré (axe-core)**

En clair, « À supprimer » en jaune sur blanc est à **3,75:1** et un compteur à 4,33:1, pour 4,5 au minimum ([capture](captures/accessibilite/11-suivi-des-poses.png)). Mettre le jaune en fond avec un texte foncé, comme l'étiquette « À démolir » du plan.

### B11. Échap n'agit pas partout pareil

**Confort · S · vu en vrai**

Dans la colonne du plan, Échap depuis « Largeur » ne fait rien, même deux fois. Depuis un bouton de la même colonne, la fiche se ferme. Dans Travaux, Échap depuis « Budget » ferme la fiche et rend le focus à la ligne. Reprendre partout ce second comportement.

**Fichiers** : `src/app/nav.ts` (194 à 203), modèle dans `src/app/travaux-lib.ts` (154).

### B12. Petites finitions

**Confort · S · vu en vrai**

- Plan : bouton « i » de 22 × 22 px, pour 24 au minimum conseillé.
- Le titre de la page reste « Plan » quand une fenêtre est choisie, alors qu'il devient « Séjour » pour une pièce.
- Bouton « Tout » nommé « Voir toute la maison » : les mots affichés ne sont pas repris tels quels (gênant en commande vocale).
- Calendrier : les lignes ne sont pas une liste, donc pas de « 3 sur 16 ».
- Autorisations : le tableau des fenêtres n'a pas de titre.
- Téléphone : le plan annonce « Touche A pour ajouter une pièce », sans clavier. Et Tab sort d'une fiche ouverte vers le bandeau de l'exemple.
- Les images « Avant » et « Après » ont un bord de 1,36:1 quand elles ne sont pas choisies ; leur texte suffit à les repérer.

### B13 et B14. Excellence

- **B13 (M)** : une description du niveau en phrases, « Séjour, 495 par 445 cm, deux fenêtres, une porte vers l'entrée ». Avec B2, elle ouvrirait vraiment le plan aux personnes aveugles.
- **B14 (S)** : passer axe-core et l'essai de focus dans les tests du dépôt. B7 et B8 n'auraient pas pu passer.

## Grille RGAA : ce qui a bougé

La passe 4 relevait 30 critères non conformes sur les 5 écrans principaux (RGAA 4.1.2). Je les ai repris un par un. Les autres critères n'ont pas été repassés, donc je ne donne pas de nouveau pourcentage. C'est une auto-évaluation, pas un audit de conformité.

| Statut | Critères |
|---|---|
| **Conformes maintenant (24)** | 1.1, 1.2, 3.1, 3.2, 3.3, 4.8, 4.12, 4.13, 5.6, 5.7, 6.2, 8.6, 9.1, 10.4, 10.9, 10.10, 10.12, 11.5, 11.9, 11.10, 11.13, 12.7, 12.10, 13.10 |
| **Encore non conformes (6)** | 5.4 (tableau sans titre), 7.1 (B3, B8), 7.3 (B2), 9.3 (calendrier), 10.11 (B5), 12.8 (B1, B4) |

L'écran Artisans, nouveau et hors de cette grille, est non conforme au critère 3.1 (B6).

## Ordre conseillé

| Vague | Contenu | Effort | Note attendue |
|---|---|---|---|
| 1 | B1, B3, B4, B6 : fiche atteinte, valeurs dites, focus rendu, retard écrit | S | 9 |
| 2 | B2, B5, B7 à B12 : pièces au clavier, 320 px, finitions | M | 9,5 |
| 3 | B13, B14, puis un essai avec de vrais utilisateurs de lecteur d'écran | M | 10 |
