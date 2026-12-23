# Passe 4 · Ingénieur performance

_Commit audité : `13703f5` · 23 décembre 2026 · captures dans [captures/performance/](captures/performance/)_

## Synthèse

**Note : 6,5 / 10 pour la performance.** Une maison ordinaire répond bien sur un bon ordinateur, l'application ne travaille pas au repos et elle se rouvre sans réseau. Mais elle paie au départ un gros fichier unique, et trois calculs répétés sans raison la ralentissent sur un appareil modeste.

12 constats : **7 importants, 3 de confort, 2 d'excellence.** S'y ajoutent deux constats bloquants déjà décrits par d'autres auditeurs, que j'ai reproduits (I1 et T2, plus bas).

Trois priorités :

1. **V1** : le Dossier met 3,4 s à s'ouvrir sur un processeur ralenti 4 fois. Un cache mal placé en est la cause ; l'essai de correction le ramène à 0,4 s.
2. **V2** : la 3D recalcule toutes les ombres à chaque image. Les figer double les images par seconde.
3. **V4** : l'accueil télécharge toute la 3D avant de s'afficher, soit environ 254 Ko compressés sur 606.

## Méthode et limites

- Build de production avec une adresse Supabase fictive, servi en local et compressé en gzip. **Aucune requête vers la production** : un premier build normal avait été fait avant la consigne, mais il n'a jamais été servi ni ouvert.
- Chromium et Playwright, machine à 4 cœurs. « ×4 » : processeur ralenti 4 fois. « 4G lente » : 1,6 Mbit/s et 150 ms de latence.
- Lighthouse : 3 passages par page, médiane. Ses temps sont **simulés** ; le tableau « chargement ralenti » donne des temps **réellement chronométrés**.
- **3D sans carte graphique.** Le rendu passe ici par le processeur (SwiftShader). Les images par seconde en 3D sont donc très basses et **ne prédisent pas** celles d'un vrai appareil. Seuls comptent les écarts avant/après, les temps JavaScript et le nombre d'objets dessinés.
- Maison de test, hors du dépôt : 50 pièces de 4 × 4 m, 200 ouvertures (portes et fenêtres), 40 tâches. Deux variantes : tout sur un niveau (pire cas) ou 10 pièces sur chacun des 5 niveaux (plus réaliste).
- Les « essais de correction » ont été faits sur une copie de l'application, hors du dépôt. Le code de l'app n'a pas été modifié. Ils mesurent un gain ; ce ne sont pas des correctifs relus.
- Non mesuré : vrai téléphone, vraie carte graphique, vraie base en ligne, 3D et visite sur téléphone, Safari et Firefox. En production, une compression brotli ramènerait le fichier principal de 605 à 481 Ko (calculé, non vérifié en ligne).

## Mesures

### Lighthouse

| Page | Note perf. | 1er affichage | Plus grand élément (LCP) | Blocage (TBT) | Décalage (CLS) |
|---|---|---|---|---|---|
| Accueil, téléphone | **72** | 0,9 s | **5,2 s** | 75 ms | **0,19** |
| Accueil, ordinateur | **99** | 0,2 s | 1,0 s | 0 ms | 0,00 |
| Exemple, téléphone | **56** | 0,9 s | **5,1 s** | 176 ms | **0,62** |
| Exemple, ordinateur | **59** | 0,2 s | 1,8 s | **1 399 ms** | 0,00 |

Le blocage de l'exemple sur ordinateur vient de la 3D, ouverte d'office ; il est gonflé par le rendu logiciel. Autres notes Lighthouse, sur les quatre pages : accessibilité 100, bonnes pratiques 100.

### Chargement ralenti, chronométré (×4 et 4G lente)

| Page | 1er affichage | Utilisable, 1re visite | Utilisable, retour | Téléchargé |
|---|---|---|---|---|
| Accueil, ordinateur | 0,7 s | 4,3 s | 0,5 s | 710 Ko |
| Exemple avec 3D, ordinateur | 0,7 s | 7,4 s | 3,4 s | 710 Ko |
| Accueil, téléphone | 0,7 s | 4,3 s | 0,5 s | 710 Ko |
| Exemple, téléphone | 0,7 s | 4,3 s | 0,4 s | 710 Ko |

### Poids

| Fichier | Brut | Compressé (gzip) | Chargé quand |
|---|---|---|---|
| JavaScript principal | 1 895 Ko | **605 Ko** | toujours |
| dont three.js (3D) | 847 Ko | 254 Ko | toujours, même à l'accueil |
| dont Supabase | 219 Ko | 57 Ko | toujours |
| Styles | 119 Ko | 23 Ko | toujours |
| Police Archivo (latin) | 90 Ko | 90 Ko | toujours |
| Outils PDF (4 bibliothèques et leurs annexes) | 3,1 Mo | environ 0,97 Mo | à l'usage, mais mis en cache dès la 1re visite |
| Cache hors ligne complet | 5,1 Mo | environ 1,8 Mo | en arrière-plan, 1re visite |

Les parts de three.js et de Supabase viennent d'un build d'essai qui les sépare ; elles peuvent inclure un peu de code commun.

### Plan : images par seconde pendant un geste (objectif : 60)

| Geste | Exemple | Exemple ×4 | 50 pièces, 5 niveaux | 50 pièces, 1 niveau | 50 pièces, 1 niveau ×4 |
|---|---|---|---|---|---|
| Déplacer la vue | 60 | 43 | 60 | **35** | **7** |
| Zoomer à la molette | 60 | 40 | 60 | 49 | **13** |
| Survoler avec l'outil Fenêtre | 60 | 37 | 60 | **33** | **7** |
| Glisser une pièce | 60 | 54 | 60 | 52 ¹ | 14 ¹ |
| Un dessin complet du plan (calcul et mise en page) | 2 ms | 13 ms | 6 ms | 22 ms | 104 ms |

¹ Valeurs flatteuses : une partie des images a échoué (constat I1), donc n'a pas été dessinée.

### Attente ressentie après une action

| Action, maison d'exemple | Normal | ×4 | ×4 avec l'essai V1 |
|---|---|---|---|
| Ouvrir le Dossier | **440 ms** | **3 352 ms** | 416 ms |
| Revenir au Plan | 168 ms | 872 ms | 192 ms |
| Sélectionner une pièce | 152 ms | 656 ms | 248 ms |
| Déplacer une pièce à la flèche | 120 ms | 648 ms | 136 ms |
| Ouvrir le Budget | 40 ms | 144 ms | 112 ms |
| Ouvrir le Planning | 24 ms | 96 ms | 72 ms |

### 3D et visite (rendu logiciel, sans carte graphique)

| Mesure | Exemple | 50 pièces, 1 niveau |
|---|---|---|
| Message d'attente visible après le clic | 6 ms | 10 ms |
| 3D prête après le clic | 0,43 s (0,60 s en ×4) | 1,38 s |
| Tourner autour de la maison | 8,8 images/s | 7,4 images/s |
| Tourner, ombres figées (essai) | **17,0 images/s** | **15,9 images/s** |
| Visite prête après le clic | 2,0 s (3,0 s en ×4) | 2,5 s |
| Visite : regarder autour | 3,9 images/s | 3,7 images/s |
| Visite : marcher | 1,9 image/s | 2,0 images/s |
| JavaScript par image | 1,7 ms (10,8 ms en ×4) | 1,8 ms |
| Appels de dessin et triangles | 217 et 16 538 | 119 et 100 008 |
| Reconstruire la maison | 8 ms (29 ms en ×4) | 163 ms |
| Images dessinées au repos | 0 | 0 |

### Mémoire pendant 10 minutes

Boucle continue sur l'exemple : plan, sélection, déplacement annulé, planning, budget, dossier, 3D, visite de deux pièces, retour. Relevés après nettoyage forcé de la mémoire.

| Minute | Tours de boucle | Mémoire JavaScript | Éléments de page | Géométries, textures 3D |
|---|---|---|---|---|
| 0 | 0 | 6,6 Mo | 862 | 17, 6 |
| 1 | 5 | 12,5 Mo | 804 | 18, 16 |
| 5 | 24 | 16,0 Mo | 748 | 18, 16 |
| 10 | 49 | **20,0 Mo** | 748 | 18, 16 |

Éléments de page, écouteurs et objets 3D restent stables, sans aucune erreur en 49 tours : c'est très sain. La mémoire JavaScript monte pourtant d'environ 0,8 Mo par minute sans plafonner. C'est sans effet sur une séance normale, et l'outil de mesure peut y contribuer. La cause n'est pas identifiée : à surveiller, je n'en fais pas un constat. La mémoire de la carte graphique n'a pas été mesurée.

### Hors ligne

| Situation | Résultat |
|---|---|
| Rouvrir l'exemple sans réseau, 3D comprise | **Fonctionne**, 2,0 s ([07](captures/performance/07-hors-ligne-exemple.png)) |
| Remplir le CERFA sans réseau | **Échoue** : le formulaire n'est pas dans le cache |
| Rouvrir une maison en ligne sans réseau (base simulée) | Fonctionne, mais après **17 s** ([09](captures/performance/09-hors-ligne-rechargement.png)) |
| Modifier sans réseau, recharger, retrouver le réseau (base simulée) | **Modification perdue** ([10](captures/performance/10-retour-reseau-modification-perdue.png)) |

## Ce qui est excellent, à garder

- **V11. Rien ne tourne au repos.** La 3D dessine seulement quand la vue change : 0 image en 1,5 s d'inactivité. C'est décisif pour la batterie d'une tablette.
- **V12. Un retour visuel immédiat.** Le squelette de page s'affiche en 0,7 s même en 4G lente ×4, et le message d'attente de la 3D 6 à 27 ms après le clic.
- Les murs identiques sont dessinés en lots (InstancedMesh) : 50 pièces demandent moins d'appels de dessin que l'exemple.
- Les outils PDF ne sont chargés qu'à l'usage, et les retours sont rapides : 0,5 s en 4G lente ×4.
- Budget et Planning s'ouvrent en moins de 50 ms.

## Constats

| N° | Gravité | Effort | Constat | Source |
|---|---|---|---|---|
| V1 | Important | S | Le Dossier et les fiches de pièce refont des milliers de fois le même calcul de toit | Vu en vrai, cause profilée |
| V2 | Important | S | La 3D recalcule toutes les ombres à chaque image | Vu en vrai (rendu logiciel) |
| V3 | Important | M | Déplacer la vue redessine tout le plan | Vu en vrai |
| V4 | Important | M | L'accueil télécharge toute la 3D | Vu en vrai |
| V5 | Important | S | Téléphone : la page saute pendant le chargement | Vu en vrai |
| V6 | Important | M | Maison en ligne : 17 s d'attente sans réseau, alors que la copie est là | Vu en vrai (base simulée) |
| V7 | Important | S | CERFA impossible hors ligne | Vu en vrai (téléchargement), effet déduit du code |
| V8 | Confort | S | Première visite : tout le cache part d'un coup, outils PDF compris | Mesuré et code |
| V9 | Confort | M | Entrer dans la visite prend 2 s | Vu en vrai (rendu logiciel) |
| V10 | Confort | M | Le survol d'un outil redessine tout le plan | Vu en vrai |
| V11 | Excellence | — | Rien ne tourne au repos : à garder | Vu en vrai |
| V12 | Excellence | — | Premier retour visuel immédiat : à garder | Vu en vrai |

### V1. Le même calcul de toit, des milliers de fois

**Ce qu'on voit.** Dans l'exemple, le Dossier s'ouvre en 440 ms, et en 3 352 ms sur un processeur ralenti ×4. L'écran ne répond plus pendant ce temps. Sélectionner une pièce prend 656 ms en ×4. L'exemple a pourtant peu de pièces : c'est sa chambre sous combles qui coûte cher. (Avec 50 pièces sur un niveau, la sélection prend aussi 488 ms en ×4, mais pour une autre raison : le dessin du plan, voir V3.)

**Pourquoi.** Au-delà de 200 ms, un clic paraît raté et on reclique. C'est l'état d'une tablette ou d'un portable modeste.

**Cause (profil du navigateur).** Les surfaces sous combles sont calculées point par point. À chaque point, `roofGeomC` vérifie si son cache est encore bon en transformant tous les niveaux, tous les murs et toutes les pièces en texte. La vérification coûte plus cher que le calcul évité : 212 ms sur les 278 ms de préparation du Dossier.

**Recommandation.** Vérifier le cache une fois par rendu, ou le lier à un numéro de version augmenté à chaque `put` / `del`. L'essai (une vérification par rendu) donne 416 ms au lieu de 3 352 ms, **8 fois moins**.

**Fichiers.** `src/app/roof.ts:260` (`roofGeomC`), appelé par `roofCeil` (ligne 267) et `src/app/surfaces.ts`.

### V2. Toutes les ombres recalculées à chaque image

**Ce qu'on voit.** Tourner autour de l'exemple : 8,8 images/s en rendu logiciel. Avec des ombres figées : 17,0. Une image passe de 215 à 100 ms. En visite, de 497 à 377 ms.

**Pourquoi.** Le soleil et les murs ne bougent pas quand on tourne la vue : l'ombre est identique. Elle est pourtant redessinée sur une image de 4096 × 4096. Le gain exact sur une vraie carte graphique reste à mesurer ; les modèles intégrés et les téléphones devraient en profiter le plus.

**Recommandation.** `shadowMap.autoUpdate = false`, puis `needsUpdate = true` à la fin de `build3` et quand la lumière change (entrée et sortie de la visite). Contrôler que les ombres se mettent bien à jour après une modification et pendant la frise.

**Fichiers.** `src/app/scene3d.ts:31` et `:427`, `src/app/walk.ts` (`enterWalk`, `exitWalk`).

### V3. Déplacer la vue redessine tout le plan

**Ce qu'on voit.** Avec 50 pièces sur un niveau : 35 images/s, et 7 en ×4 ([01](captures/performance/01-plan-50-pieces.png)). Le même plan réparti sur 5 niveaux reste à 60 ([02](captures/performance/02-plan-5-niveaux.png)). L'exemple descend à 43 en ×4.

**Pourquoi.** Chaque mouvement reconstruit le plan entier : 2 246 éléments et 236 Ko de texte, alors que seul le cadrage change.

**Recommandation.** Pendant le geste, ne changer que le `viewBox` ; redessiner une seule fois à la fin. Essai sur le même plan en ×4 : **36 images/s au lieu de 7**. La grille doit déborder un peu du cadre pour ne pas montrer de bord vide. Pour le zoom, l'épaisseur des traits dépend de l'échelle : redessiner après une courte pause.

**Fichiers.** `src/app/plan.ts:90` (`drawPlan`), `:74` (`panBy`), `:270` (geste) et la molette.

### V4. L'accueil télécharge toute la 3D

**Ce qu'on voit.** En 4G lente ×4, la première visite attend 4,3 s devant un squelette, sur ordinateur comme sur téléphone. Lighthouse estime à 488 Ko le code téléchargé pour rien sur l'accueil.

**Pourquoi.** three.js (254 Ko compressés) est importé au démarrage, y compris pour quelqu'un qui veut seulement se connecter ou cocher une tâche au téléphone.

**Recommandation.** Charger la 3D à la demande : `import()` au premier clic sur Maison ou Visite, et préchargement discret une fois le plan affiché. Gain estimé : 1,3 s à 1,6 Mbit/s (254 Ko de moins à télécharger). Vite signale d'ailleurs que plusieurs `import()` existants sont sans effet, parce que les mêmes modules sont aussi importés au démarrage.

**Fichiers.** `src/main.ts`, `src/app/scene3d.ts`, `src/app/walk.ts`, `src/app/insert.ts`, `vite.config.ts`.

### V5. Téléphone : la page saute pendant le chargement

**Ce qu'on voit.** Pendant le chargement, le téléphone montre la mise en page de l'ordinateur : onglets « Plan, Maison, Planning » coupés à droite et panneau à mi-hauteur ([06](captures/performance/06-telephone-pendant-chargement.png)). Puis tout est remplacé par l'accueil Chantier ([06b](captures/performance/06b-telephone-pret.png)). Décalage : 0,62 pour l'exemple et 0,19 à l'accueil, pour un seuil correct de 0,1.

**Pourquoi.** On vise un onglet qui disparaît. Sur une connexion lente, cet écran faux dure plusieurs secondes.

**Recommandation.** Détecter le téléphone dans un court script en tête de `index.html`, poser la classe `phone` avant le premier affichage, et prévoir un squelette propre au téléphone.

**Fichiers.** `index.html`, `src/app/phone.ts:259` (`initPhone`), `src/styles.css`.

### V6. Maison en ligne : 17 s d'attente sans réseau

**Ce qu'on voit.** Avec une base simulée, une maison déjà ouverte puis rechargée sans réseau met 17,2 s à apparaître, avec « Connexion lente : les données affichées ne sont peut-être pas à jour ». La copie de l'appareil était pourtant complète.

**Pourquoi.** Au sous-sol ou sur un chantier, 17 s se lisent comme une panne.

**Cause (code).** L'application attend la réponse du serveur, puis un délai fixe de 10 s, avant de montrer la copie locale.

**Recommandation.** Afficher la copie locale tout de suite, avec « Hors ligne, données du … », et actualiser au retour du réseau. Si `navigator.onLine` est faux, ne pas attendre du tout.

**Fichiers.** `src/app/save.ts:81`, `src/account/gate.ts:222` (`afterLogin`), `src/platform/supabase.ts`.

### V7. CERFA impossible hors ligne

**Ce qu'on voit.** Sans réseau, le téléchargement de `cerfa-16702-03.pdf` échoue. La génération du formulaire en dépend (déduit du code).

**Pourquoi.** Le cache hors ligne contient les outils PDF (3,1 Mo), mais pas le formulaire de 1,5 Mo sans lequel le CERFA ne peut pas être produit.

**Recommandation.** Mettre le formulaire en cache à la première ouverture du Dossier, et afficher « Le formulaire officiel demande une connexion la première fois ».

**Fichiers.** `vite.config.ts` (`globPatterns`), `src/app/cerfa.ts:125`.

### V8. Première visite : tout le cache d'un coup

Dès la première visite, l'application met en cache 5,1 Mo, soit environ 1,8 Mo à télécharger une fois compressés. Plus de la moitié sert aux PDF. En 4G lente, cela représente environ 9 s de réseau occupé (calcul), et une part de forfait pour quelqu'un qui ne fait que regarder. **Recommandation** : au départ, ne mettre en cache que l'essentiel ; ajouter les outils PDF au premier usage. **Fichier** : `vite.config.ts`.

### V9. Entrer dans la visite prend 2 s

La visite de l'exemple est prête en 2,0 s, et 3,0 s en ×4, contre 0,4 s pour la 3D. Le message d'attente est bien présent. Le nombre de programmes graphiques passe de 10 à 28 : leur préparation est la cause probable (déduit). **Recommandation** : les préparer en avance pendant que la 3D est au repos (`renderer.compileAsync`). À confirmer avec une vraie carte graphique. **Fichiers** : `src/app/walk.ts`, `src/app/scene3d.ts`.

### V10. Le survol d'un outil redessine tout le plan

Avec l'outil Fenêtre, chaque mouvement de souris redessine le plan pour déplacer un seul aperçu : 33 images/s avec 50 pièces sur un niveau, 7 en ×4. **Recommandation** : dessiner l'aperçu dans une couche séparée, au-dessus d'un plan inchangé. La même couche servirait au mètre, aux cotes et au magnétisme. **Fichier** : `src/app/plan.ts:252` et suivantes.

## Constats d'autres auditeurs, reproduits ici

À ne pas compter deux fois lors de la fusion.

- **I1 (interaction), bloquant.** Quatre pièces de 4 × 4 m, une pièce glissée de 60 cm à la souris le long de sa voisine : 10 erreurs pendant le geste, pièce figée ([11](captures/performance/11-piece-glissee-figee.png)). Au rechargement, la maison est vide dans les cinq onglets et « Annuler » est grisé ([12](captures/performance/12-maison-vide-apres-rechargement.png)). Avec l'essai `p && s && p !== s` dans `src/app/thick.ts:96`, le même parcours se fait **sans aucune erreur** et la maison se rouvre.
- **T2 (personas), bloquant.** Confirmé sur ordinateur avec une base simulée. Une pièce déplacée hors ligne est encore visible après rechargement, puis revient à son ancienne place quand le réseau revient. Rien n'a été envoyé au serveur, et la pastille affiche « Enregistré en ligne ». Avec une seule modification en attente, la pastille dit « Hors ligne » sans le nombre annoncé : la file est vidée avant l'envoi (`src/app/save.ts:26`).

## Notes par écran

| Écran | Note | Ce qu'il faudrait pour 10/10 |
|---|---|---|
| Accueil | 6 / 10 | Utilisable en moins de 2,5 s en 4G lente : 3D à la demande (V4), pas de saut (V5) |
| Plan | 7 / 10 | 60 images/s avec 50 pièces : cadrage seul pendant le geste (V3), couche d'aperçu (V10) |
| 3D | 7 / 10 | Ombres figées (V2), puis 60 images/s vérifiées sur un vrai portable modeste |
| Visite | 6 / 10 | Entrée en moins d'1 s (V9), ombres figées (V2) |
| Planning | 9 / 10 | Rester sous 100 ms, même en ×4 |
| Budget | 9 / 10 | Passer de 144 à 100 ms en ×4 |
| Dossier | 4 / 10 | Ouverture sous 200 ms (V1), CERFA hors ligne (V7) |
| Chantier (téléphone) | 6 / 10 | Aucun saut (V5), copie locale immédiate (V6), rien de perdu hors ligne (T2) |

## Budget de performance

Conditions : ×4 et 4G lente pour le chargement, ×4 pour les actions. Les seuils 3D se mesurent sur un vrai appareil, jamais en rendu logiciel.

| Mesure | Aujourd'hui | Seuil à ne pas dépasser | Cible 10/10 |
|---|---|---|---|
| JavaScript au démarrage (gzip) | 605 Ko | 360 Ko | 250 Ko |
| Polices au démarrage | 90 Ko | 90 Ko | 60 Ko |
| Cache hors ligne initial (compressé) | environ 1,8 Mo | 1 Mo | 0,7 Mo |
| Accueil utilisable, 1re visite | 4,3 s | 3 s | 2 s |
| Accueil utilisable, retour | 0,5 s | 0,5 s | 0,5 s |
| Décalage de page (CLS), téléphone | 0,62 | 0,1 | 0 |
| Note Lighthouse téléphone, accueil | 72 | 85 | 95 |
| Réponse à une action, exemple ×4 | jusqu'à 3 352 ms | 400 ms | 200 ms |
| Déplacer la vue, 50 pièces sur un niveau, ×4 | 7 images/s | 30 images/s | 60 images/s |
| 3D prête, exemple ×4 | 0,6 s | 1 s | 0,5 s |
| Visite prête, exemple ×4 | 3,0 s | 2 s | 1 s |
| 3D sur portable à puce intégrée | non mesuré | 30 images/s | 60 images/s |
| Images 3D au repos | 0 | 0 | 0 |
| Maison en ligne rouverte sans réseau | 17 s | 2 s | 1 s |
| Mémoire JavaScript après 10 min | 20 Mo | 60 Mo | stable |

## Les 5 optimisations au meilleur rapport effet / effort

| Rang | Action | Effort | Effet mesuré ou estimé |
|---|---|---|---|
| 1 | Vérifier le cache du toit une fois par rendu (V1) | S | Dossier ×4 : 3 352 → 416 ms ; sélection : 656 → 248 ms (essai) |
| 2 | Figer les ombres hors modification (V2) | S | 3D : environ 2 fois plus d'images/s (essai, rendu logiciel) |
| 3 | Poser la mise en page du téléphone dès le premier affichage (V5) | S | Décalage 0,62 → moins de 0,1 (estimé) |
| 4 | Ne changer que le cadrage pendant un déplacement (V3) | M | 50 pièces ×4 : 7 → 36 images/s (essai) |
| 5 | Charger three.js à la demande (V4) | M | 254 Ko de moins, environ 1,3 s gagnée en 4G lente (estimé) |

Les actions 1 à 3 tiennent dans une première vague. Je les ferais juste après les deux bloquants I1 et T2.
