# Tests en conditions réelles

Brief : `TESTEURS.md`. Chaque testeur fait son projet dans l'application, à la souris et au clavier, dans un vrai navigateur (1920 × 1080).

## Camille — son rez-de-chaussée à partir d'un relevé

Plan : `plans/camille-rdc.webp`, cotes transcrites dans `plans/camille-rdc.md`.

### Parcours (session 1 : les pièces)

Accueil → « ou entrer les dimensions au clavier » → séjour 517 × 647 → pièces voisines par « Pièce par dimensions » (touche A) : entrée à gauche, chambre, bande arrière, couloir à droite, pièce avant droite, chambre arrière au-dessus. Choix « Où ? », « Pièce voisine », « Aligner avec elle » : clair, les pièces se collent bien.

Surfaces obtenues contre celles du croquis (après correction) : séjour 33,4 (33,45), entrée 12 (11,95), chambre 22,9 (22,94), couloir 10,4 (10), pièce avant droite 28,3 (28,28), chambre arrière 18,6 (18,45).

### Signalements

#### [Bloquant] Surfaces fausses quand une pièce dépasse sa voisine — **corrigé**
Écran : Plan
Étapes : 1. Séjour 517 × 647. 2. Pièce par dimensions : 180 × 664, à gauche du séjour, alignée en bas.
Attendu : entrée de 1,80 entre murs, 11,95 m².
Obtenu : « 180 × 664 cm entre murs » affiché, mais 11,3 m² : le mur commun ne se prend que le long du séjour, la pièce fait 1,70 sur presque toute sa longueur et 1,80 sur les 17 cm qui dépassent (cran visible dans le plan). Même chose pour le couloir (9,8 au lieu de 10,4) et la chambre arrière (17,6 au lieu de 18,4).
Correction : la mesure entre murs est celle qui règne sur la plus grande longueur de la pièce (`netDims`, thick.ts) ; la pièce est élargie de l'épaisseur du mur commun. Test : `tests/mesures-entre-murs.test.ts`.

#### [Gênant] Impossible de nommer la pièce à sa création
Étapes : 1. Pièce par dimensions. 2. Dans « Quelle pièce est-ce ? », choisir un type puis vouloir taper un nom.
Obtenu : choisir le type ferme le bandeau ; le champ « Un autre nom » n'est plus là. Les pièces s'appellent « Entrée 2 », « Entrée 3 », « Chambre 2 » : la bande arrière et le couloir se retrouvent nommés « Entrée … ». Il faut les renommer une à une ensuite.
Contournement : taper le nom d'abord, puis choisir le type ; ou renommer dans la fiche.

#### [Détail] « Taper ses dimensions » disparaît après avoir choisi le type de la première pièce
Étapes : 1. Première pièce par dimensions. 2. Choisir « Séjour ».
Obtenu : la petite carte « Pièce · Taper ses dimensions » n'est plus là ; il faut reprendre l'outil Pièce ou connaître la touche A.

#### [Détail] La pastille orange au coin d'une pièce ne s'ouvre pas au clic
Étapes : séjour 6,47 et couloir 6,55 côte à côte (8 cm d'écart, voulu par le relevé).
Obtenu : pastille « ! » orange au coin ; un clic dessus sélectionne le mur d'à côté, pas l'explication. L'explication (« ne tombent pas en face : 8 cm d'écart ») n'est visible qu'en ouvrant la pièce.

#### [Détail] Après « Tout », la carte de la pièce sélectionnée cache une partie du plan
Obtenu : la carte flottante (largeur, profondeur, nom…) recouvre la pièce avant droite.

### À faire (session 2)

Portes et fenêtres des deux façades (dont le passage sans porte de 0,99 × 2,45), escalier et placard, mur en biais du recoin, épaisseurs de façade 50 cm et refends 40 cm, puis Maison 3D après chaque étape, puis grenier avec une ouverture sans fenêtre.
