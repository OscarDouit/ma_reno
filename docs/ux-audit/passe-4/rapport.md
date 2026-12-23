# Audit UX/UI de Ma Réno : quatrième passe

_23 décembre 2026 · commit audité : 13703f5 · sept auditeurs, 84 constats après dédoublonnage. Version mise en page : [index.html](index.html)._

## Synthèse

**Note globale : 7/10, contre 8 à la 3e passe.** Ce n'est pas un recul de l'application. Sur les 16 constats de la 3e passe, 9 sont corrigés, 3 le sont en partie, 4 restent ouverts, et aucun ne régresse. Sur les seuls parcours de la 3e passe, nous lui donnerions environ 8,5. La note baisse parce que cette passe a essayé ce qui ne l'avait jamais été : une maison partagée, un artisan sur son téléphone, une coupure de réseau, des formulaires entiers au clavier, des pièces déplacées après coup.

**Ce qui est gagné.** Aucune application comparée ne relie comme elle le plan, le métré, le budget, le planning et le dossier de mairie pour un particulier. Poser dix portes et fenêtres prend 12 gestes, le minimum possible. Une dépense se note en 3 touchers. Deux personnes dessinent ensemble en direct.

**Ce qui manque : la confiance.** Six situations font perdre du travail, enregistrent une valeur fausse ou empêchent de dire « c'est fini », souvent sans prévenir. La plus grave tient en un geste : une pièce poussée de 1 cm sur sa voisine peut rendre la maison impossible à rouvrir. L'essai de correction porte sur une seule condition.

**Constats** : 6 bloquants, 43 importants, 27 de confort, 8 pistes d'excellence.

**Trois priorités**

1. **Q1** : Que la maison se rouvre toujours, même après un déplacement malheureux. Effort S, avant tout le reste.
2. **Q2 à Q4** : Que rien ne se perde : hors ligne, après un échec d'envoi, ou quand l'autre appuie sur « Annuler ».
3. **Q5 et Q6** : Que les deux gestes les plus courants marchent : l'artisan qui coche « Terminé », et la saisie d'une fiche.

| Passe | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Note globale | 5 | 7,5 | 8 | **7** (périmètre élargi) |

### Notes par axe

| Axe | Note | Pourquoi |
|---|---|---|
| Simplicité | **7,5** | Le premier quart d'heure est clair ; les mots « Projet » et « chantier » brouillent encore. |
| Efficacité | **7** | Ouvertures et dépenses au niveau visé ; tâches 6 fois trop coûteuses, cerfa 2 fois. |
| Fluidité | **6,5** | Le plan suit la main, mais on ne peut pas renoncer à un geste en route. |
| Plaisir | **8** | 3D, dessin à deux, pièces qui se collent : un vrai plaisir, sans équivalent pour un particulier. |
| Confiance | **5** | Six cas où l'on perd du travail, ou où l'écran dit le contraire de la vérité. |
| Accessibilité | **6** | Textes et noms bien tenus ; focus perdu, zoom et pose des ouvertures à revoir. |
| Performance | **6,5** | Très bon sur un bon ordinateur ; Dossier et premier chargement lents sur un appareil modeste. |

### Notes par écran

Moyenne des notes principales données par les auditeurs qui ont jugé l'écran, arrondie au demi-point.

| Écran | Note | Ce qu'il faudrait d'abord |
|---|---|---|
| Accueil et Mes maisons | **7,5** | Dire comment obtenir un accès (Q41), charger la 3D plus tard (Q48). |
| Plan, ordinateur | **7** | Gestes sûrs (Q1, Q10 à Q15), portes au clavier (Q24). |
| Plan, tablette | **5** | Un doigt fait défiler (Q13). |
| Maison 3D et visite | **7,5** | Ombres figées (Q22), visite face à la fenêtre, 3D dégagée au téléphone. |
| Fiche d'une tâche | **5** | Saisie fiable (Q6), payé indépendant du statut (Q7). |
| Planning | **7** | Ordre des travaux et décalage (Q37), barres à glisser (Q38), export (Q40). |
| Budget | **8** | Boutons de paiement nommés (Q27), « Noter une dépense » sur ordinateur. |
| Dossier de mairie | **7** | Ouverture rapide (Q21), planches qui montrent ce qui change (Q33), cerfa sans repli (Q34). |
| Téléphone : chantier et tâches | **6,5** | Artisan actif (Q5), rien de perdu hors ligne (Q2), retards nommés (Q26). |
| Téléphone : dépenses | **8** | Brouillon gardé (Q17), file d'attente durable (Q2). |
| Partage | **6,5** | Invitation en attente (Q41), rôle maître d'œuvre (Q43). |

Chaque rapport de rôle détaille « ce qu'il faudrait pour 10/10 », écran par écran.

## À trancher par Oscar

- **Q42** : l'artisan doit-il voir les montants des autres ? La carte du rôle promet aujourd'hui « Voit tout ». Nous recommandons qu'il ne voie que les siens.
- **Q43** : faut-il un rôle « Maître d'œuvre » ? Nous le recommandons, car la carte de partage cite déjà ce métier.
- **P8** : la migration `0008_artisan.sql` a-t-elle été exécutée dans Supabase ? Nous n'avons aucun moyen de le voir sans toucher à la production.

## Vérification des constats des passes précédentes

Détail, méthode et captures : [verification.md](verification.md).

| N° | Constat | Statut | Suite |
|---|---|---|---|
| P1 | Une mesure du téléphone peut faire disparaître une pièce | **corrigé** |  |
| P2 | Une dépense ne solde pas le paiement prévu | **corrigé** |  |
| P3 | Budget de 3 250 € refusé | **corrigé** |  |
| P4 | Échap quitte Planning, Budget ou Dossier | **corrigé** |  |
| P5 | Impossible de créer une pièce au clavier | **corrigé** | Q24 |
| P6 | Barre du haut sous le panneau, 861 à 1080 px | **partiel** | Q15 |
| P7 | Fenêtres du plan en pavés noirs en sombre | **corrigé** |  |
| P8 | Partage avec l'artisan | **partiel** | Q5, Q41 |
| P9 | « Nouvelle tâche » écrit une tâche vide | **corrigé** |  |
| P10 | Deux champs d'enveloppe | **corrigé** |  |
| P11 | Dossier : affirmations sans données | **ouvert** | Q50 |
| P12 | La surface d'une pièce change quand on dessine la voisine | **ouvert** | Q51 |
| P13 | Noms accessibles | **corrigé** |  |
| P14 | Téléphone : maison sans contenu qui disparaît | **ouvert** | Q32 |
| P15 | Téléphone : retards non signalés par tâche | **ouvert** | Q26 |
| P16 | Finitions | **partiel** | Q52 |
| N4 | Pièces superposées | **partiel** | Q1 |
| N20 | Premières secondes en 3D et en visite | **partiel** | Q53 |

## Tableau de bord des mesures

« Gestes » : clics ou touchers, plus glisser. « ×4 » : processeur ralenti 4 fois. Les chiffres bruts sont dans [mesures.json](mesures.json) et [performance.md](performance.md).

| Mesure | Aujourd'hui | Objectif | État |
|---|---|---|---|
| Maison et 5 pièces, débutant, ordinateur | 19 gestes · 46,6 s | 12 gestes · 30 s | proche |
| Dix portes et fenêtres, débutant, ordinateur | 12 gestes · 18,3 s | 12 gestes · 19 s | atteint |
| Dix portes et fenêtres, téléphone (version complète) | 12 gestes · 38,0 s | 12 gestes · 19 s | loin |
| Cinq tâches avec budget et dates, débutant, ordinateur | 48 gestes · 115,7 s | 8 gestes · 60 s | loin |
| Noter une dépense, habitué, téléphone | 3 gestes · 7,4 s | 3 gestes · 8 s | atteint |
| Noter une dépense, débutant, téléphone | 5 gestes · 13,9 s | 3 gestes · 8 s | proche |
| Solder un paiement, téléphone | 2 gestes · 5,3 s | 2 gestes · 6 s | atteint |
| Mesure du téléphone appliquée au plan, saisie en mètres | 7 gestes · 18,1 s | 5 gestes · 12 s | proche |
| Dossier : plans en PDF, débutant | 16 gestes · 44,2 s | 12 gestes · 35 s | proche |
| Dossier : cerfa en PDF, débutant | 21 gestes · 54,5 s | 10 gestes · 30 s | loin |
| Partage avec un artisan qui a un compte | environ 3 clics, lu dans le code | 3 gestes · 15 s | non mesuré |
| Accueil utilisable, 1re visite, ×4 et 4G lente | 4,3 s | 2 s (3 s au plus) | loin |
| Accueil utilisable, retour, ×4 et 4G lente | 0,5 s | 0,5 s | atteint |
| JavaScript au démarrage, compressé | 605 Ko | 250 Ko (360 au plus) | loin |
| Lighthouse performance, accueil, téléphone | 72 | 95 (85 au moins) | loin |
| Décalage de page (CLS), exemple, téléphone | 0,62 | 0 (0,1 au plus) | loin |
| Ouvrir le Dossier, ×4 | 3 352 ms | 200 ms (400 au plus) | loin |
| Déplacer la vue, 50 pièces sur un niveau, ×4 | 7 images/s | 60 images/s (30 au moins) | loin |
| 3D prête après le clic, ×4 | 0,6 s | 0,5 s (1 s au plus) | proche |
| Visite prête après le clic, ×4 | 3,0 s | 1 s (2 s au plus) | loin |
| Images 3D dessinées au repos | 0 | 0 | atteint |
| Maison en ligne rouverte sans réseau (base simulée) | 17 s | 1 s (2 s au plus) | loin |
| Mémoire JavaScript après 10 minutes | 20 Mo, sans plafonner | stable (60 Mo au plus) | proche |
| Actions qui perdent le focus | 20 sur 24 essayées | 0 | loin |
| Tabulations pour créer une tâche | 24 | 6 au plus | loin |
| Critères RGAA conformes, 5 écrans, auto-évaluation | 52 % | 100 % | loin |

## Constats

Gravité. Bloquant : empêche de réussir ou fait perdre des données. Important : trompe, ralentit ou exclut une partie du public. Confort : finition. Excellence : ce qui ferait la différence. Effort. S : moins de 2 jours ; M : 3 à 8 jours ; L : plus de 2 semaines.

| N° | Gravité | Effort | Constat | Vague | Sources |
|---|---|---|---|---|---|
| Q1 | Bloquant | S | Une pièce décalée sur sa voisine rend la maison impossible à rouvrir | 1 | [I1](interaction.md), [N4](verification.md) |
| Q2 | Bloquant | M | Ce qui est noté hors ligne disparaît si la page se recharge | 1 | [T2](personas.md) |
| Q3 | Bloquant | S | « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer | 1 | [R0](redacteur.md) |
| Q4 | Bloquant | M | « Annuler » efface aussi le travail de l'autre personne | 1 | [K1](personas.md) |
| Q5 | Bloquant | S | Sur téléphone, l'artisan ne peut pas dire qu'il a fini | 1 | [T1](personas.md), [P8](verification.md), [N11](verification.md) |
| Q6 | Bloquant | M | Une fiche se redessine à chaque champ : focus perdu, date fausse, clic avalé | 1 | [A1](accessibilite.md), [E1](efficacite.md) |
| Q7 | Important | S | « Terminé » déclare la tâche payée | 1 | [I7](interaction.md), [K2](personas.md) |
| Q8 | Important | S | « Chantier terminé » alors qu'aucune tâche n'est faite | 1 | [E6](efficacite.md) |
| Q9 | Important | M | Maison en ligne : 17 secondes d'attente sans réseau | 1 | [V6](performance.md) |
| Q10 | Important | S | Échap n'interrompt ni un glisser ni un tracé | 2 | [I4](interaction.md) |
| Q11 | Important | S | Le bouton « Annuler » n'annule pas toujours ce qu'il annonce | 2 | [I5](interaction.md), [I6](interaction.md), [I14](interaction.md) |
| Q12 | Important | M | Portes et fenêtres ne suivent pas leur pièce | 2 | [I2](interaction.md) |
| Q13 | Important | S | Tablette : un doigt posé sur une pièce la déplace | 2 | [I3](interaction.md) |
| Q14 | Important | S | Au clavier, les touches du plan agissent même quand le focus est ailleurs | 2 | [A2](accessibilite.md), [A8](accessibilite.md) |
| Q15 | Important | S | Des boutons du plan passent sous d'autres panneaux | 2 | [I9](interaction.md), [P6](verification.md), [C1](verification.md) |
| Q16 | Important | S | Téléphone : le message couvre les outils pendant 9 secondes | 2 | [E3](efficacite.md) |
| Q17 | Important | M | On perd sa place à chaque aller-retour | 2 | [I10](interaction.md) |
| Q18 | Important | S | Téléphone : décocher une tâche la passe « En cours » | 2 | [I8](interaction.md) |
| Q19 | Important | S | « Rénover » est coché sans question posée, et chiffre le budget | 2 | [DP4](designer-produit.md) |
| Q20 | Important | S | Le métré reporté crée toutes les tâches le même jour | 2 | [DP1](designer-produit.md) |
| Q21 | Important | S | Le Dossier met jusqu'à 3,4 secondes à s'ouvrir | 2 | [V1](performance.md) |
| Q22 | Important | S | La 3D recalcule toutes les ombres à chaque image | 2 | [V2](performance.md) |
| Q23 | Important | S | Téléphone : la page saute pendant le chargement | 2 | [V5](performance.md) |
| Q24 | Important | M | Portes, fenêtres, murs et escaliers impossibles à poser au clavier | 3 | [A3](accessibilite.md), [P5](verification.md) |
| Q25 | Important | M | À 200 % le plan est illisible, à 400 % les barres se superposent | 3 | [A4](accessibilite.md) |
| Q26 | Important | S | L'état et le retard ne sont pas écrits tâche par tâche | 3 | [A5](accessibilite.md), [T8](personas.md), [P15](verification.md) |
| Q27 | Important | S | Des boutons identiques ne disent pas sur quoi ils agissent | 3 | [A6](accessibilite.md) |
| Q28 | Important | S | Bords des champs, ronds de paiement et barres trop pâles | 3 | [A7](accessibilite.md), [A9](accessibilite.md), [A14](accessibilite.md) |
| Q29 | Important | S | Les messages emploient des mots absents de l'écran, ou un mot pour deux choses | 3 | [R2](redacteur.md), [R3](redacteur.md), [R10](redacteur.md), [R12](redacteur.md) |
| Q30 | Important | S | L'e-mail d'invitation de l'artisan contient une faute | 3 | [R1](redacteur.md) |
| Q31 | Important | S | Les messages d'échec ne disent pas quoi faire, ou parlent technique | 3 | [R5](redacteur.md), [R6](redacteur.md) |
| Q32 | Important | S | Téléphone : la maison commencée disparaît | 3 | [E5](efficacite.md), [P14](verification.md) |
| Q33 | Important | M | Dossier : façades « avant » et « après » identiques, notées « Prête » | 3 | [DP5](designer-produit.md) |
| Q34 | Important | S | Cerfa : la section se replie après deux réponses sur cinq | 3 | [E4](efficacite.md) |
| Q35 | Important | S | Le cerfa ne peut pas être produit hors ligne | 3 | [V7](performance.md) |
| Q36 | Important | S | L'artisan ouvre le lien de l'e-mail et arrive sur l'accueil général | 3 | [T3](personas.md) |
| Q37 | Important | M | Un retard ne décale rien et n'alerte pas | 4 | [DP2](designer-produit.md) |
| Q38 | Important | M | Les barres du planning ne se glissent pas | 4 | [DP3](designer-produit.md), [I16](interaction.md) |
| Q39 | Important | M | Créer cinq tâches demande environ 50 clics | 4 | [E2](efficacite.md) |
| Q40 | Important | M | Le planning ne s'exporte pas | 4 | [S2](personas.md), [DP13](designer-produit.md) |
| Q41 | Important | M | Un artisan sans compte reste bloqué | 4 | [DP8](designer-produit.md), [E7](efficacite.md), [R4](redacteur.md), [P8](verification.md) |
| Q42 | Important | M | L'artisan voit et peut solder les paiements des autres artisans | 4 | [T4](personas.md) |
| Q43 | Important | M | Un maître d'œuvre croit replanifier, rien n'est enregistré | 4 | [S3](personas.md) |
| Q44 | Important | M | Aucune vue d'ensemble des retards sur plusieurs maisons | 4 | [S1](personas.md) |
| Q45 | Important | M | Téléphone : une photo exige une tâche, et aucune tâche ne se crée | 4 | [DP6](designer-produit.md), [T7](personas.md) |
| Q46 | Important | M | Pas de plan électrique ni de plomberie sur téléphone | 4 | [T5](personas.md) |
| Q47 | Important | M | Déplacer la vue ou survoler avec un outil redessine tout le plan | 4 | [V3](performance.md), [V10](performance.md) |
| Q48 | Important | M | L'accueil télécharge toute la 3D et les outils PDF | 4 | [V4](performance.md), [V8](performance.md) |
| Q49 | Important | L | Pas de relevé guidé de la maison au téléphone | 5 | [DP7](designer-produit.md) |
| Q50 | Confort | S | Dossier : des affirmations sans données (« Détecté… », toiture inventée, réponses déjà remplies) | 3 | [P11](verification.md) |
| Q51 | Confort | S | La surface d'une pièce change quand on dessine la voisine, sans explication | 3 | [P12](verification.md) |
| Q52 | Confort | S | Finitions restantes : bandeau de l'exemple, état répété en visite, couleurs de statut différentes | 3 | [P16](verification.md) |
| Q53 | Confort | S | 3D : visite face à un mur nu, 3D du téléphone couverte | 3 | [N20](verification.md) |
| Q54 | Confort | S | Valeurs et poses impossibles acceptées ou corrigées en silence | 2 | [I11](interaction.md) |
| Q55 | Confort | M | La vue saute : recadrage pendant le tracé et au relâchement, aucune transition | 2 | [I12](interaction.md), [E9](efficacite.md) |
| Q56 | Confort | S | Peu de retour au survol, aucun à l'appui | 3 | [I13](interaction.md) |
| Q57 | Confort | S | Bouton « Reporter dans le budget » décalé de 308 px | 3 | [DP9](designer-produit.md) |
| Q58 | Confort | S | Le métré, meilleur atout, est caché | 4 | [DP10](designer-produit.md) |
| Q59 | Confort | S | L'import de plan ne dit pas que la détection automatique existe | 3 | [DP12](designer-produit.md) |
| Q60 | Confort | M | Aucun meuble pour vérifier qu'une pièce fonctionne | 5 | [DP11](designer-produit.md) |
| Q61 | Confort | S | Type de pièce : deux clics au lieu d'un | 2 | [E8](efficacite.md) |
| Q62 | Confort | S | Ordinateur : pas de « Noter une dépense » direct | 4 | [E10](efficacite.md) |
| Q63 | Confort | M | On ne sait pas qui a changé quoi | 4 | [K3](personas.md) |
| Q64 | Confort | S | La maison partagée arrive en bas de « Mes maisons » | 3 | [K4](personas.md) |
| Q65 | Confort | S | Téléphone : petites cibles et montants collés au bouton | 3 | [T6](personas.md), [A16](accessibilite.md) |
| Q66 | Confort | S | Dossier : planches non agrandissables au clavier, étapes sans nom, pas de remplissage automatique | 3 | [A10](accessibilite.md) |
| Q67 | Confort | S | Même titre de page partout, pas de lien d'évitement | 3 | [A11](accessibilite.md) |
| Q68 | Confort | M | 3D sans nom, rotation et zoom impossibles au clavier | 4 | [A12](accessibilite.md) |
| Q69 | Confort | S | « Ajouter une pièce » : le focus sort de la fenêtre, l'erreur n'est pas reliée au champ | 3 | [A13](accessibilite.md) |
| Q70 | Confort | S | Petits écarts ARIA, tableaux et listes | 3 | [A15](accessibilite.md) |
| Q71 | Confort | S | Un toit à deux pans s'appelle « Pan de toit » | 3 | [R7](redacteur.md) |
| Q72 | Confort | S | Aucune espace insécable : la ponctuation tombe seule à la ligne | 3 | [R8](redacteur.md) |
| Q73 | Confort | S | Formulations brutes et formes administratives (« Pièce : démolir », « circuit(s) ») | 3 | [R9](redacteur.md), [R14](redacteur.md) |
| Q74 | Confort | M | Des termes de métier sans bulle « ? » | 3 | [R11](redacteur.md) |
| Q75 | Confort | S | « Touchez » et « Cliquez » se mélangent | 3 | [R13](redacteur.md) |
| Q76 | Confort | M | Entrer dans la visite prend 2 s | 4 | [V9](performance.md) |
| Q77 | Excellence | M | Montrer le magnétisme et les distances pendant la pose | 5 | [I15](interaction.md) |
| Q78 | Excellence | M | Recherche et menu de commandes (Ctrl+K) | 5 | [DP14](designer-produit.md) |
| Q79 | Excellence | L | Garder la mémoire des murs ouverts | 5 | [DP15](designer-produit.md) |
| Q80 | Excellence | M | Saisie en série : coller un tableur, « Tout télécharger » pour le dossier | 5 | [E11](efficacite.md) |
| Q81 | Excellence | S | Montrer la présence de l'autre | 5 | [K5](personas.md) |
| Q82 | Excellence | M | Le point du lundi, prêt à envoyer | 5 | [S4](personas.md) |
| Q83 | Excellence | M | Décrire la maison en texte | 5 | [A17](accessibilite.md) |
| Q84 | Excellence | S | Garder ces acquis par des tests | 2 | [A18](accessibilite.md), [E12](efficacite.md), [C2](verification.md) |

### Q1. Une pièce décalée sur sa voisine rend la maison impossible à rouvrir

- **Bloquant · effort S · vague 1** · Vu en vrai par trois rôles : interaction, performance et coordinateur · sources : [I1](interaction.md), [N4](verification.md)

**Ce qu'on voit.** Trois pièces collées ; un appui sur une flèche déplace la troisième de 1 cm sur sa voisine. Le plan ne se dessine plus, mais le décalage est enregistré et la pastille dit « Enregistré sur cet appareil ». Après rechargement, plan et panneau sont vides, et « Annuler » est grisé. Même résultat à la souris. Tous les chevauchements ne plantent pas : dans la maison d'exemple, 6 essais sur 20 à la flèche.

![Q1](captures/verification/v4-07-maison-bloquee.png)
![Q1](captures/interaction/05-glisser-fige.png)

**Pourquoi c'est un problème.** Un geste banal fait perdre l'accès à toute la maison. Ctrl+Z avant de recharger répare, mais rien ne le dit.

**Recommandation**

- Tester `s` dans `joinable` (`p && s && p !== s`) : l'essai du rôle performance supprime le plantage, et la maison se rouvre.
- Si le calcul des murs échoue, dessiner quand même les pièces et proposer d'annuler la dernière modification.
- Au relâchement d'un déplacement, proposer « Coller contre / Garder / Annuler », comme au tracé.
- Test unitaire et test e2e avec rechargement.

**Fichiers** : src/app/thick.ts:96, src/app/plan.ts, src/app/nav.ts, src/app/overlap.ts

### Q2. Ce qui est noté hors ligne disparaît si la page se recharge

- **Bloquant · effort M · vague 1** · Vu en vrai sur une base simulée, par les personas et la performance ; cause dans le code · sources : [T2](personas.md)

**Ce qu'on voit.** Une dépense de 37,50 € notée sans réseau affiche « Dépense notée ». Si la page est rechargée avant le retour du réseau, elle n'existe plus, ni à l'écran ni en base. Même perte pour une tâche cochée ou une pièce déplacée. L'artisan garde un point vert hors ligne. Ce défaut concerne les maisons en ligne, avec un compte.

![Q2](captures/personas/th-13-hors-ligne.png)
![Q2](captures/personas/th-15-retour-reseau.png)

**Pourquoi c'est un problème.** Un téléphone ferme de lui-même les pages en arrière-plan. Sur un chantier sans réseau, c'est le cas normal.

**Recommandation**

- Garder la file d'attente dans IndexedDB et la rejouer à l'ouverture.
- Dire « Notée sur ce téléphone, envoi au retour du réseau ».
- Montrer l'état réel de l'enregistrement à l'artisan aussi.

**Fichiers** : src/app/save.ts:11, 16, 26, src/platform/supabase.ts, src/styles.css:697

### Q3. « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer

- **Bloquant · effort S · vague 1** · Déduit du code, confirmé en exécutant `flush` avec une base simulée et relu par le coordinateur ; pas testé avec un vrai compte · sources : [R0](redacteur.md)

**Ce qu'on voit.** Après une erreur du serveur autre qu'une coupure, la pastille dit « Non enregistré · réessayer ». On touche « Réessayer maintenant » : elle passe à « Enregistré en ligne », alors qu'aucun nouvel envoi n'a eu lieu. La modification est retirée de la file avant l'envoi et n'y revient que si le réseau est coupé.

**Pourquoi c'est un problème.** La personne ferme la page rassurée, et son travail n'est jamais arrivé en ligne.

**Recommandation**

- Remettre la modification dans la file après tout échec récupérable.
- N'afficher « Enregistré » qu'après un envoi réussi.
- À traiter avec Q2 : c'est la même file d'attente.

**Fichiers** : src/app/save.ts:26-36, 109

### Q4. « Annuler » efface aussi le travail de l'autre personne

- **Bloquant · effort M · vague 1** · Vu en vrai sur une base simulée, cause relue dans le code · sources : [K1](personas.md)

**Ce qu'on voit.** Karim passe un budget de 800 à 950 €. Léa écrit ensuite « Peintre Lambert » sur la même tâche. Karim annule : le budget revient à 800 € et « Peintre Lambert » disparaît, sans message pour personne.

![Q4](captures/personas/kl-14-avant-annuler.png)
![Q4](captures/personas/kl-15-apres-annuler.png)

**Pourquoi c'est un problème.** L'historique remet l'objet entier tel qu'il était. La perte est silencieuse, sur un bouton toujours visible.

**Recommandation**

- N'annuler que les champs que l'on a soi-même modifiés.
- Si l'autre a changé le même champ, demander avant d'annuler.
- Appliquer la même règle aux pièces et aux ouvertures.

**Fichiers** : src/app/save.ts:47, 53

### Q5. Sur téléphone, l'artisan ne peut pas dire qu'il a fini

- **Bloquant · effort S · vague 1** · Vu en vrai sur une base simulée, cause relue dans le code · sources : [T1](personas.md), [P8](verification.md), [N11](verification.md)

**Ce qu'on voit.** Le bandeau annonce « vous mettez à jour l'avancement des tâches », mais les cases et les boutons À faire / En cours / Terminé ne réagissent pas et ont l'air actifs. Sur ordinateur, le même compte y arrive et la base l'accepte.

![Q5](captures/personas/th-05-terminee.png)

**Pourquoi c'est un problème.** C'est la promesse centrale du rôle Artisan, sur son appareil. Le suivi (N11) la donnait pour faite.

**Recommandation**

- Ne pas désactiver ces commandes pour l'artisan (`S.art`).
- Donner aux boutons désactivés un aspect désactivé.
- Ajouter un parcours e2e « artisan sur téléphone ».

**Fichiers** : src/app/phone.ts:61, 66, 98

### Q6. Une fiche se redessine à chaque champ : focus perdu, date fausse, clic avalé

- **Bloquant · effort M · vague 1** · Vu en vrai par l'accessibilité et l'efficacité · sources : [A1](accessibilite.md), [E1](efficacite.md)

**Ce qu'on voit.** Après chaque champ validé ou bouton du panneau, le focus disparaît : 20 actions sur 24 essayées. Une date tapée au clavier n'est pas gardée ; sur une échéance de paiement, la frappe a enregistré sans rien dire une fausse date. Taper un montant puis cliquer « payé » demande deux clics.

![Q6](captures/efficacite/t3-date-perdue.png)
![Q6](captures/accessibilite/02-saisie-apres-tab-focus-perdu.png)

**Pourquoi c'est un problème.** Au clavier ou au lecteur d'écran, on repart du haut à chaque champ : c'est bloquant pour ces personnes. Pour les autres, une échéance fausse et silencieuse peut faire rater un paiement.

**Recommandation**

- Ne pas remplacer le panneau pendant la saisie : ne mettre à jour que les totaux et le titre.
- Sinon, retrouver l'élément actif après le redessin et lui rendre le focus.
- Enregistrer les dates à la sortie du champ.
- Tests : date tapée, Tab de champ en champ, montant puis « payé » en un clic.

**Fichiers** : src/app/panels.ts:254-330, src/app/tools.ts, src/app/nav.ts:223, src/app/save.ts:45, src/app/pay.ts:137

### Q7. « Terminé » déclare la tâche payée

- **Important · effort S · vague 1** · Vu en vrai par l'interaction et les personas, cause relue dans le code · sources : [I7](interaction.md), [K2](personas.md)

**Ce qu'on voit.** Sur ordinateur, « Terminé » sur « Pompe à chaleur » écrit 12 500 € payés, alors que trois paiements restent dus. Le message dit seulement « Statut mis à jour ». Revenir à « À faire » ne corrige rien. Le téléphone ne le fait pas.

![Q7](captures/personas/kl-18-termine-paye.png)

**Pourquoi c'est un problème.** Finir un travail n'est pas le régler. Budget, reste à payer et retards se contredisent.

**Recommandation**

- Ne changer que le statut.
- Proposer ensuite « Reste 12 500 € à régler : noter le paiement ».

**Fichiers** : src/app/nav.ts:222, 229

### Q8. « Chantier terminé » alors qu'aucune tâche n'est faite

- **Important · effort S · vague 1** · Vu en vrai, cause relue dans le code · sources : [E6](efficacite.md)

**Ce qu'on voit.** Cinq tâches « À faire » dont les dates sont passées : le planning titre « Chantier terminé », et juste dessous « 0 tâche terminée sur 5 ».

![Q8](captures/efficacite/t3-chantier-termine.png)

**Pourquoi c'est un problème.** L'écran rassure au moment où il devrait alerter.

**Recommandation**

- « Terminé » seulement si toutes les tâches le sont.
- Sinon : « 5 tâches en retard · fin prévue le 23 nov. ».

**Fichiers** : src/app/wide.ts:64

### Q9. Maison en ligne : 17 secondes d'attente sans réseau

- **Important · effort M · vague 1** · Vu en vrai sur une base simulée, par la performance et les personas · sources : [V6](performance.md)

**Ce qu'on voit.** Une maison déjà ouverte puis rechargée sans réseau met 17 s à s'afficher, alors que la copie de l'appareil est complète.

![Q9](captures/performance/09-hors-ligne-rechargement.png)

**Pourquoi c'est un problème.** Au sous-sol, 17 s se lisent comme une panne.

**Recommandation**

- Afficher la copie locale tout de suite, avec « Hors ligne, données du … ».
- Actualiser au retour du réseau.

**Fichiers** : src/app/save.ts:81, src/account/gate.ts:222, src/platform/supabase.ts

### Q10. Échap n'interrompt ni un glisser ni un tracé

- **Important · effort S · vague 2** · Vu en vrai · sources : [I4](interaction.md)

**Ce qu'on voit.** Pendant un glisser, Échap ferme la fiche mais la pièce reste collée à la souris, puis « Pièce déplacée ». Pendant un tracé, la pièce est créée quand même.

**Pourquoi c'est un problème.** Échap est le renoncement universel. Il échoue au moment où on en a besoin.

**Recommandation**

- Si un geste est en cours : l'abandonner, redessiner l'état d'origine, garder la sélection.

**Fichiers** : src/app/nav.ts, src/app/plan.ts

### Q11. Le bouton « Annuler » n'annule pas toujours ce qu'il annonce

- **Important · effort S · vague 2** · Vu en vrai · sources : [I5](interaction.md), [I6](interaction.md), [I14](interaction.md)

**Ce qu'on voit.** « Pièce supprimée · Annuler » reste affiché pendant qu'on décale une autre pièce à la flèche ; le bouton annule alors le décalage, pas la suppression. Chaque appui sur une flèche compte pour une annulation, dans un historique de 80 actions. Rien ne dit ce qui vient d'être annulé.

![Q11](captures/interaction/04-message-annuler-trompeur.png)

**Pourquoi c'est un problème.** Annuler est le filet de sécurité de toute l'application.

**Recommandation**

- Lier le message à son entrée d'historique, ou le fermer dès l'action suivante.
- Regrouper les appuis rapprochés en une seule entrée.
- « Annulé : Pièce déplacée · Rétablir ».

**Fichiers** : src/app/save.ts, src/app/nav.ts

### Q12. Portes et fenêtres ne suivent pas leur pièce

- **Important · effort M · vague 2** · Vu en vrai · sources : [I2](interaction.md)

**Ce qu'on voit.** Une pièce glissée ou agrandie laisse ses ouvertures sur place : la fenêtre se retrouve au milieu de la pièce.

![Q12](captures/interaction/02-glisser-piece.png)

**Pourquoi c'est un problème.** Tout est à reposer à la main. Sinon, la 3D et le dossier de mairie partent d'un plan faux.

**Recommandation**

- Rattacher chaque ouverture à son mur pendant le geste, dans la même annulation.
- Reprendre la logique de la revue des mesures, qui sait déjà le faire.

**Fichiers** : src/app/plan.ts, src/app/openings.ts, src/app/measfx.ts

### Q13. Tablette : un doigt posé sur une pièce la déplace

- **Important · effort S · vague 2** · Vu en simulation tactile · sources : [I3](interaction.md)

**Ce qu'on voit.** Glisser un doigt sur une pièce non sélectionnée la sélectionne et la déplace. 13 px de dérive suffisent. Un geste interrompu par le système est enregistré.

![Q13](captures/interaction/12-tablette-glisser-doigt.png)

**Pourquoi c'est un problème.** Le doigt sert d'abord à parcourir le plan. Chaque tentative risque de l'abîmer, et peut déclencher Q1.

**Recommandation**

- Un doigt fait défiler, un appui sélectionne ; seule une pièce déjà sélectionnée se glisse.
- `pointercancel` rétablit la position de départ.

**Fichiers** : src/app/plan.ts

### Q14. Au clavier, les touches du plan agissent même quand le focus est ailleurs

- **Important · effort S · vague 2** · Vu en vrai · sources : [A2](accessibilite.md), [A8](accessibilite.md)

**Ce qu'on voit.** Focus sur « Voir en 3D » : 30 appuis sur Flèche bas descendent la pièce de 30 cm, sans message. Focus sur l'onglet Budget : Retour arrière supprime la pièce, et D, E ou A changent d'outil. Souris sur le plan, Espace n'active plus le bouton qui a le focus.

![Q14](captures/accessibilite/04-retour-arriere-supprime-la-piece.png)

**Pourquoi c'est un problème.** Une cote fausse part ensuite dans les surfaces et le dossier. WCAG 2.1.4, niveau A.

**Recommandation**

- N'écouter ces touches que si le focus est sur le plan.
- Rendre le plan focalisable.
- Dire « Pièce déplacée de 30 cm · Annuler ».

**Fichiers** : src/app/nav.ts:125-170, src/app/kbroom.ts

### Q15. Des boutons du plan passent sous d'autres panneaux

- **Important · effort S · vague 2** · Vu en vrai, rejoué par le coordinateur (maison d'exemple) · sources : [I9](interaction.md), [P6](verification.md), [C1](verification.md)

**Ce qu'on voit.** À 1194 px, « Affichage » passe sous la légende. À 1194, 1280 et 1440 px, « Cloison » et « Mur porteur » passent sous la liste des niveaux. À 1000 px, le bord de « Plus » passe sous le zoom.

![Q15](captures/interaction/25-tracer-mur.png)

**Pourquoi c'est un problème.** 1280 et 1440 px sont des largeurs courantes. On trace une cloison sans voir qu'un mur porteur était possible. P6 est réglé jusqu'à 1180 px, le défaut s'est déplacé au-dessus.

**Recommandation**

- Placer les options du mur au-dessus de la barre du bas.
- Compter la légende et le zoom dans la largeur disponible.
- Test « tout bouton est cliquable » de 861 à 1920 px.

**Fichiers** : src/app/tools.ts, src/styles.css

### Q16. Téléphone : le message couvre les outils pendant 9 secondes

- **Important · effort S · vague 2** · Mesuré, version complète sur téléphone · sources : [E3](efficacite.md)

**Ce qu'on voit.** Après une pièce ou une porte, le message reste sur les boutons Porte et Fenêtre : 17,5 s d'attente sur 38 s pour poser dix ouvertures. Les outils sont aussi rognés par le panneau.

![Q16](captures/efficacite/t2-tel.png)

**Pourquoi c'est un problème.** Le message dit « choisissez l'outil » en cachant l'outil.

**Recommandation**

- Sur petit écran, placer le message en haut du plan.
- Remonter la barre d'outils au-dessus du panneau.

**Fichiers** : src/app/save.ts:58, src/styles.css

### Q17. On perd sa place à chaque aller-retour

- **Important · effort M · vague 2** · Vu en vrai · sources : [I10](interaction.md)

**Ce qu'on voit.** Retour d'une tâche : le planning repart du haut. « Précédent » quitte le planning au lieu de fermer la tâche. Au téléphone, le geste retour quitte l'application, et une dépense en cours de saisie s'efface en changeant d'onglet.

**Pourquoi c'est un problème.** On perd le fil. Sur Android, le geste retour est le premier réflexe.

**Recommandation**

- Mémoriser le défilement par écran.
- Une entrée d'historique par tâche, fiche et onglet du téléphone.
- Garder le brouillon de dépense.

**Fichiers** : src/app/nav.ts, src/app/phone.ts

### Q18. Téléphone : décocher une tâche la passe « En cours »

- **Important · effort S · vague 2** · Vu en vrai · sources : [I8](interaction.md)

**Ce qu'on voit.** Une tâche « À faire » cochée par erreur part aussitôt hors de l'écran. Décochée, elle devient « En cours ».

![Q18](captures/interaction/17-tel-coche.png)

**Pourquoi c'est un problème.** Avec des gants, l'erreur est fréquente, et la corriger naturellement fausse le planning.

**Recommandation**

- Rendre l'état d'origine.
- Garder la ligne en place 2 s avant de la replier.

**Fichiers** : src/app/phone.ts

### Q19. « Rénover » est coché sans question posée, et chiffre le budget

- **Important · effort S · vague 2** · Vu en vrai et code · sources : [DP4](designer-produit.md)

**Ce qu'on voit.** Chaque pièce tracée arrive avec « Rénover · Gros travaux » choisi, même pour un projet « Rafraîchir ». Trois pièces suffisent à annoncer 11 017 € de travaux.

![Q19](captures/designer-produit/08-trois-pieces-renover-coche.png)

**Pourquoi c'est un problème.** Une supposition est présentée comme une réponse, puis devient un montant.

**Recommandation**

- Aucun choix coché, ou un choix marqué « supposé ».
- Dans l'estimation : « 3 pièces supposées à rénover : confirmer ».

**Fichiers** : src/app/plan.ts:175, src/app/calque.ts:99 et 147, src/app/kbroom.ts:60, src/app/qty.ts

### Q20. Le métré reporté crée toutes les tâches le même jour

- **Important · effort S · vague 2** · Vu en vrai et code · sources : [DP1](designer-produit.md)

**Ce qu'on voit.** « Reporter dans le budget » place isolation, sols et peinture du 23 décembre au 6 janvier. Le planning titre « Encore 2 semaines de chantier ». Le message ne parle pas du planning.

![Q20](captures/designer-produit/10-planning-tout-en-meme-temps.png)

**Pourquoi c'est un problème.** On ne peint pas pendant qu'on isole. Le débutant reçoit un planning faux, d'un ton affirmatif.

**Recommandation**

- Enchaîner les lots dans l'ordre du chantier, ou les laisser « à planifier ».
- Message : « 3 tâches ajoutées au budget et au planning. Vérifier les dates ».

**Fichiers** : src/app/qty.ts:243

### Q21. Le Dossier met jusqu'à 3,4 secondes à s'ouvrir

- **Important · effort S · vague 2** · Mesuré, cause profilée · sources : [V1](performance.md)

**Ce qu'on voit.** 440 ms sur un bon ordinateur, 3 352 ms sur un processeur ralenti 4 fois. Sélectionner une pièce : 656 ms. La vérification du cache du toit coûte plus cher que le calcul évité, et se répète à chaque point.

**Pourquoi c'est un problème.** Au-delà de 200 ms, un clic paraît raté et on reclique.

**Recommandation**

- Vérifier ce cache une fois par rendu : l'essai donne 416 ms, 8 fois moins.

**Fichiers** : src/app/roof.ts:260, src/app/surfaces.ts

### Q22. La 3D recalcule toutes les ombres à chaque image

- **Important · effort S · vague 2** · Mesuré en rendu logiciel, sans carte graphique · sources : [V2](performance.md)

**Ce qu'on voit.** Tourner autour de l'exemple : 8,8 images/s, et 17,0 avec des ombres figées. Seul l'écart compte : ces chiffres ne prédisent pas ceux d'un vrai appareil.

**Pourquoi c'est un problème.** Le soleil et les murs ne bougent pas quand on tourne la vue.

**Recommandation**

- Figer les ombres et ne les recalculer qu'après une modification ou un changement de lumière.
- Vérifier le gain sur un vrai portable modeste.

**Fichiers** : src/app/scene3d.ts:31 et 427, src/app/walk.ts

### Q23. Téléphone : la page saute pendant le chargement

- **Important · effort S · vague 2** · Vu en vrai et mesuré · sources : [V5](performance.md)

**Ce qu'on voit.** Le téléphone montre d'abord la mise en page de l'ordinateur, puis tout est remplacé. Décalage (CLS) de 0,62 sur l'exemple, pour un seuil correct de 0,1.

![Q23](captures/performance/06-telephone-pendant-chargement.png)

**Pourquoi c'est un problème.** On vise un onglet qui disparaît. En connexion lente, cet écran faux dure plusieurs secondes.

**Recommandation**

- Détecter le téléphone dans un court script en tête de page.
- Prévoir un squelette propre au téléphone.

**Fichiers** : index.html, src/app/phone.ts:259, src/styles.css

### Q24. Portes, fenêtres, murs et escaliers impossibles à poser au clavier

- **Important · effort M · vague 3** · Vu en vrai pour les portes, déduit du code pour les autres · sources : [A3](accessibilite.md), [P5](verification.md)

**Ce qu'on voit.** La touche D active l'outil Porte, puis Entrée, Espace et les flèches ne posent rien. Les ouvertures existantes ne figurent pas dans la fiche de la pièce.

![Q24](captures/accessibilite/15-porte-impossible-au-clavier.png)

**Pourquoi c'est un problème.** P5 a ouvert la première étape du parcours. La deuxième reste fermée. WCAG 2.1.1.

**Recommandation**

- Reprendre le modèle de « Pièce par dimensions » : mur, type, largeur, distance au coin.
- Lister les ouvertures dans la fiche de la pièce.

**Fichiers** : src/app/kbroom.ts, src/app/openings.ts, src/app/panels.ts:158

### Q25. À 200 % le plan est illisible, à 400 % les barres se superposent

- **Important · effort M · vague 3** · Vu en vrai · sources : [A4](accessibilite.md)

**Ce qu'on voit.** À 200 %, la maison fait moins de 50 px de large. À 400 %, le panneau n'a plus que 95 px de haut, y compris pour le planning et le budget. Le Dossier, lui, se réorganise bien.

![Q25](captures/accessibilite/05-zoom-200-plan.png)
![Q25](captures/accessibilite/07-zoom-400-budget.png)

**Pourquoi c'est un problème.** Le zoom est l'aide la plus utilisée par les personnes malvoyantes. WCAG 1.4.4 et 1.4.10.

**Recommandation**

- Sous 500 px de haut : une seule colonne qui défile, barres repliées.
- Planning et Budget en pleine page à toute largeur.

**Fichiers** : src/app/wide.ts, src/styles.css, src/app/tools.ts

### Q26. L'état et le retard ne sont pas écrits tâche par tâche

- **Important · effort S · vague 3** · Vu en vrai sur ordinateur et téléphone · sources : [A5](accessibilite.md), [T8](personas.md), [P15](verification.md)

**Ce qu'on voit.** Dans la frise, l'état n'existe que par l'aspect de la barre ; le contour rouge du retard devient brun en vision deutéranope. Au téléphone, « fin prévue 7 déc. » n'est pas signalé : une phrase en bas compte les retards sans les nommer.

![Q26](captures/accessibilite/12-frise-deuteranopie.png)
![Q26](captures/verification/v4-03-tel-chantier.png)

**Pourquoi c'est un problème.** On veut savoir d'un coup d'œil quelle tâche est en retard. WCAG 1.4.1.

**Recommandation**

- Écrire « En cours · en retard de 16 jours » sur chaque ligne, dans les deux vues.

**Fichiers** : src/app/wide.ts, src/app/phone.ts:81

### Q27. Des boutons identiques ne disent pas sur quoi ils agissent

- **Important · effort S · vague 3** · Vu en vrai · sources : [A6](accessibilite.md)

**Ce qu'on voit.** Budget : huit boutons « Marquer comme payé ». Maison : « Statut : En cours. Toucher pour changer » sans nommer la tâche. Le téléphone fait déjà bien.

**Pourquoi c'est un problème.** Au lecteur d'écran, impossible de savoir ce qu'on paie.

**Recommandation**

- « Marquer comme payé : Situation de travaux, Élec Moreau, 2 480 € ».

**Fichiers** : src/app/pay.ts:79, 100, src/app/panels.ts:50

### Q28. Bords des champs, ronds de paiement et barres trop pâles

- **Important · effort S · vague 3** · Mesuré · sources : [A7](accessibilite.md), [A9](accessibilite.md), [A14](accessibilite.md)

**Ce qu'on voit.** Bord des champs à 1,26:1 pour un minimum de 3:1 ; barre Électricité à 1,83:1 ; focus à 2,79:1 sur les fonds doux. En sombre, un vert à 3,67:1. Avec le contraste élevé de Windows, la frise est vide.

![Q28](captures/accessibilite/18-champs-peu-visibles.png)

**Pourquoi c'est un problème.** On ne voit pas où taper ni où cocher. WCAG 1.4.11.

**Recommandation**

- Un jeton pour le bord des champs, un contour foncé autour des barres en clair.
- Un bloc `forced-colors`.
- `var(--ok)` au lieu du vert écrit en dur.

**Fichiers** : src/styles.css:22-30, 202, 265, 400, 740, src/app/ref.ts:8

### Q29. Les messages emploient des mots absents de l'écran, ou un mot pour deux choses

- **Important · effort S · vague 3** · Vu en vrai, une partie des messages déduite du code · sources : [R2](redacteur.md), [R3](redacteur.md), [R10](redacteur.md), [R12](redacteur.md)

**Ce qu'on voit.** Une fenêtre « à créer » disparaît du plan et le message renvoie au « mode Projet », alors que le bouton s'appelle « Après travaux ». « Chantier » désigne tantôt une tâche, tantôt tous les travaux. Une tâche finie est « Fait », « Terminé » ou « terminée ».

![Q29](captures/redacteur/r01-mode-projet.png)
![Q29](captures/redacteur/r08-pour-quel-chantier.png)

**Pourquoi c'est un problème.** L'élément vient de disparaître : c'est là qu'on a besoin du nom exact du bouton.

**Recommandation**

- Appliquer le glossaire du rédacteur : « Après travaux », « Aujourd'hui », « Tâche », « Terminée », « Maison 3D ».
- Ajouter un bouton « Voir » qui bascule la vue.

**Fichiers** : src/app/phase.ts, src/app/openings.ts:233, src/app/walls.ts:349, src/app/roofui.ts, src/app/panels.ts, src/app/phone.ts

### Q30. L'e-mail d'invitation de l'artisan contient une faute

- **Important · effort S · vague 3** · E-mail vu en local, écrans de partage déduits du code · sources : [R1](redacteur.md)

**Ce qu'on voit.** « en tant que artisan ». Le même rôle est décrit de quatre façons, et l'e-mail oublie les dépenses.

![Q30](captures/redacteur/r04-email-artisan.png)

**Pourquoi c'est un problème.** C'est la première phrase que lit un artisan, envoyée par un service inconnu : une faute fait penser à un faux message.

**Recommandation**

- Une phrase complète par rôle, écrite une fois et reprise partout.

**Fichiers** : api/share.ts:19-52, src/account/gate.ts, src/account/session.ts:9-12, src/app/save.ts:30

### Q31. Les messages d'échec ne disent pas quoi faire, ou parlent technique

- **Important · effort S · vague 3** · Déduit du code, « workflow » vu en vrai · sources : [R5](redacteur.md), [R6](redacteur.md)

**Ce qu'on voit.** 28 messages d'échec sur 40 s'arrêtent au constat. D'autres citent « migration 0003 » ou « ADMIN_EMAILS, sur Vercel », ou recopient un message anglais.

![Q31](captures/redacteur/r11-workflow.png)

**Pourquoi c'est un problème.** On ne sait ni ce qui est perdu, ni s'il faut recommencer.

**Recommandation**

- Une règle : ce qui s'est passé, ce qui est sauf, quoi faire. Les réécritures sont prêtes dans le rapport du rédacteur.
- Garder le détail technique dans la console.

**Fichiers** : src/app/save.ts, src/account/gate.ts, src/app/phone.ts, src/app/photos.ts, src/app/wf.ts:86

### Q32. Téléphone : la maison commencée disparaît

- **Important · effort S · vague 3** · Vu en vrai par l'efficacité et le coordinateur · sources : [E5](efficacite.md), [P14](verification.md)

**Ce qu'on voit.** « Commencer », puis rechargement ou « Afficher la version complète » : « Créez votre première maison pour commencer ». Celle qu'on vient d'ouvrir n'y est pas.

![Q32](captures/efficacite/t1-tel-maison-perdue.png)

**Pourquoi c'est un problème.** C'est le seul chemin vers le dessin sur téléphone, et il commence par une perte apparente.

**Recommandation**

- Écrire la maison dès sa création.
- Ouvrir la version complète sur la même maison.

**Fichiers** : src/account/gate.ts, src/app/phone.ts:297

### Q33. Dossier : façades « avant » et « après » identiques, notées « Prête »

- **Important · effort M · vague 3** · Vu en vrai dans le PDF · sources : [DP5](designer-produit.md)

**Ce qu'on voit.** L'exemple annonce 7 menuiseries à remplacer, mais les deux dessins de façade sont identiques au pixel près, et la pièce DPC4 est « Prête ».

![Q33](captures/designer-produit/17-dpc4-avant-apres-identiques.png)

**Pourquoi c'est un problème.** La mairie compare ces planches et peut demander un complément. L'étiquette rassure à tort.

**Recommandation**

- Numéroter les menuiseries changées, avec un tableau matériau, couleur, avant / après.
- « À compléter » tant que matériau ou teinte manquent.

**Fichiers** : src/app/print.ts, src/app/elev.ts, src/app/dossier.ts:87

### Q34. Cerfa : la section se replie après deux réponses sur cinq

- **Important · effort S · vague 3** · Vu en vrai · sources : [E4](efficacite.md)

**Ce qu'on voit.** « Situation juridique du terrain » se replie avec la mention « complet » dès la deuxième réponse. Il faut la rouvrir à chaque fois : 21 clics au total.

![Q34](captures/efficacite/t6-cerfa-debutant.png)

**Pourquoi c'est un problème.** Trois questions officielles restent sans réponse.

**Recommandation**

- Ne jamais replier pendant la saisie ; « complet » à cinq réponses.
- Boutons Oui / Non / Je ne sais pas, et « Non à tout » à relire.

**Fichiers** : src/app/cerfa.ts

### Q35. Le cerfa ne peut pas être produit hors ligne

- **Important · effort S · vague 3** · Téléchargement vu en vrai, effet déduit du code · sources : [V7](performance.md)

**Ce qu'on voit.** Le cache hors ligne contient les outils PDF, mais pas le formulaire officiel de 1,5 Mo.

**Pourquoi c'est un problème.** L'application promet de fonctionner sans réseau.

**Recommandation**

- Mettre le formulaire en cache à la première ouverture du Dossier, et le dire.

**Fichiers** : vite.config.ts, src/app/cerfa.ts:125

### Q36. L'artisan ouvre le lien de l'e-mail et arrive sur l'accueil général

- **Important · effort S · vague 3** · Vu en vrai sur une base simulée · sources : [T3](personas.md)

**Ce qu'on voit.** Sans session ouverte, rien ne nomme la maison ni la personne qui invite. Le bouton orange propose la maison d'exemple.

![Q36](captures/personas/th-01-lien-email.png)

**Pourquoi c'est un problème.** « C'est quelle maison ? » Le premier contact commence par un doute.

**Recommandation**

- Ouvrir directement la connexion : « Connectez-vous pour ouvrir la maison qu'on partage avec vous ».

**Fichiers** : src/account/gate.ts:143

### Q37. Un retard ne décale rien et n'alerte pas

- **Important · effort M · vague 4** · Vu en vrai · sources : [DP2](designer-produit.md)

**Ce qu'on voit.** « Électricité étage » passe de 3 à 10 semaines, jusqu'au 22 mars. « Placo et bandes » reste du 15 février au 15 mars, sans message.

![Q37](captures/designer-produit/04-planning-retard-sans-effet.png)

**Pourquoi c'est un problème.** Le retard est l'événement le plus courant d'un chantier. C'est là qu'on a besoin d'aide.

**Recommandation**

- Un lien « après » entre tâches, proposé selon les lots.
- Montrer l'effet avant d'appliquer : « Décaler la suite » ou « Garder les dates ».

**Fichiers** : src/app/wide.ts, src/app/nav.ts, src/app/panels.ts

### Q38. Les barres du planning ne se glissent pas

- **Important · effort M · vague 4** · Vu en vrai · sources : [DP3](designer-produit.md), [I16](interaction.md)

**Ce qu'on voit.** Tirer une barre ouvre la fiche, sans changer la date. Un fichier déposé sur le plan n'est pas pris, et un lot du budget n'ouvre pas ses tâches.

![Q38](captures/interaction/13-planning.png)

**Pourquoi c'est un problème.** Sur le plan, tout se tire. On attend le même geste ici.

**Recommandation**

- Glisser pour déplacer, tirer le bord pour la durée, flèches au clavier, Échap pour renoncer.

**Fichiers** : src/app/wide.ts:76, src/app/calque.ts, src/styles.css

### Q39. Créer cinq tâches demande environ 50 clics

- **Important · effort M · vague 4** · Mesuré · sources : [E2](efficacite.md)

**Ce qu'on voit.** 48 à 51 clics et 10 à 12 changements d'écran, pour un débutant comme pour un habitué. Le lot est « Autre » par défaut, même pour « Peinture ».

![Q39](captures/efficacite/t3-fiche-debutant.png)

**Pourquoi c'est un problème.** Un chantier réel compte 15 à 20 tâches. C'est le parcours le plus loin de son objectif.

**Recommandation**

- Une ligne « Ajouter une tâche » dans la frise, Entrée pour la suivante.
- Lot deviné d'après l'intitulé, début à la fin de la précédente.
- Premier pas (S) : reproposer le formulaire « Premier chantier ».

**Fichiers** : src/app/nav.ts:223, src/app/first.ts, src/app/wide.ts

### Q40. Le planning ne s'exporte pas

- **Important · effort M · vague 4** · Vu en vrai ; absence d'export agenda déduite du code · sources : [S2](personas.md), [DP13](designer-produit.md)

**Ce qu'on voit.** Le budget a son tableur, les plans leur PDF, le planning rien. L'impression du navigateur donne 3 pages et perd les mois dès la deuxième.

![Q40](captures/personas/so-09-planning-imprime-2.png)

**Pourquoi c'est un problème.** Sophie refait le planning dans son tableur pour l'envoyer au client.

**Recommandation**

- « Planning en PDF » sur une page.
- « Ajouter à mon agenda » sur chaque tâche et échéance.

**Fichiers** : src/app/wide.ts, src/app/pay.ts, src/styles.css

### Q41. Un artisan sans compte reste bloqué

- **Important · effort M · vague 4** · Déduit du code · sources : [DP8](designer-produit.md), [E7](efficacite.md), [R4](redacteur.md), [P8](verification.md)

**Ce qu'on voit.** Il faut un compte ouvert par l'administrateur, puis que le propriétaire partage une seconde fois. La personne invitée lit « Demandez un accès » sans adresse ni bouton.

![Q41](captures/efficacite/t7-sans-compte.png)

**Pourquoi c'est un problème.** C'est le cas le plus courant : un artisan contacté pour la première fois n'a pas de compte.

**Recommandation**

- Garder l'invitation en attente et l'activer à la création du compte.
- Ensuite, un lien sans compte limité à sa tâche (idée 3).

**Fichiers** : api/share.ts, src/account/gate.ts:287-330, 917-1010, supabase/migrations/

### Q42. L'artisan voit et peut solder les paiements des autres artisans

- **Important · effort M · vague 4** · Vu en vrai sur une base simulée · sources : [T4](personas.md)

**Ce qu'on voit.** Thierry voit toutes les sommes et a pu marquer payés 1 680 € dus au plombier. Sur ordinateur, il voit aussi les devis concurrents.

![Q42](captures/personas/th-06-depenses.png)

**Pourquoi c'est un problème.** Gênant entre artisans, et le client peut croire avoir payé.

**Recommandation**

- Relier un membre à ses tâches ; par défaut, il ne voit que ses montants.
- À trancher par Oscar : la carte du rôle promet aujourd'hui « Voit tout ».

**Fichiers** : src/app/phone.ts:72, 114, supabase/migrations/0008_artisan.sql

### Q43. Un maître d'œuvre croit replanifier, rien n'est enregistré

- **Important · effort M · vague 4** · Vu en vrai sur une base simulée, cause dans le code · sources : [S3](personas.md)

**Ce qu'on voit.** Avec le rôle artisan, la date s'affiche au 1er février, mais la base garde le 11 janvier, sans message. La carte de partage cite pourtant « le maître d'œuvre » comme exemple d'artisan.

![Q43](captures/personas/so-08-date-artisan.png)

**Pourquoi c'est un problème.** Une date fausse à l'écran engage des équipes.

**Recommandation**

- Tout de suite (S) : griser ce qui n'est pas permis.
- Ensuite (M) : un rôle « Maître d'œuvre » qui planifie.

**Fichiers** : src/app/panels.ts:216-220, src/app/nav.ts:265, src/account/gate.ts

### Q44. Aucune vue d'ensemble des retards sur plusieurs maisons

- **Important · effort M · vague 4** · Vu en vrai sur une base simulée · sources : [S1](personas.md)

**Ce qu'on voit.** Cinq cartes sans un mot sur les retards. Il faut 15 clics pour trouver 6 retards (14 070 €) et 10 retards (28 400 €).

![Q44](captures/personas/so-02-maisons-entier.png)

**Pourquoi c'est un problème.** Pour cinq chantiers, Sophie garde son tableur à côté.

**Recommandation**

- Sur chaque carte : retards et prochaine échéance ; tri « À surveiller d'abord ».

**Fichiers** : src/account/gate.ts:474, fonction SQL house_summaries

### Q45. Téléphone : une photo exige une tâche, et aucune tâche ne se crée

- **Important · effort M · vague 4** · Vu en vrai et code · sources : [DP6](designer-produit.md), [T7](personas.md)

**Ce qu'on voit.** « Photo » ouvre la liste des tâches ; sans tâche, la photo est refusée. Prise hors ligne, elle est perdue.

![Q45](captures/designer-produit/12-tel-photo.png)

**Pourquoi c'est un problème.** Sur place, on voit d'abord, on classe ensuite. Un défaut remarqué n'a nulle part où aller.

**Recommandation**

- « Photo » ouvre l'appareil tout de suite, puis demande « C'est où ? ».
- Ajouter « À reprendre » : photo, pièce, une phrase.
- Garder la photo et l'envoyer plus tard.

**Fichiers** : src/app/phone.ts:226-250

### Q46. Pas de plan électrique ni de plomberie sur téléphone

- **Important · effort M · vague 4** · Vu en vrai · sources : [T5](personas.md)

**Ce qu'on voit.** L'ordinateur a de très bons calques. Le plan du téléphone n'a que les niveaux et le zoom.

![Q46](captures/personas/th-09-plan.png)

**Pourquoi c'est un problème.** « C'est pourtant mon métier », dit l'électricien.

**Recommandation**

- Un sélecteur Pièces / Électricité / Plomberie en lecture seule.

**Fichiers** : src/app/phone.ts:214, src/app/tools.ts

### Q47. Déplacer la vue ou survoler avec un outil redessine tout le plan

- **Important · effort M · vague 4** · Mesuré · sources : [V3](performance.md), [V10](performance.md)

**Ce qu'on voit.** 50 pièces sur un niveau, processeur ralenti 4 fois : 7 images/s. La maison d'exemple descend à 43. Un bon ordinateur et une maison ordinaire restent à 60.

![Q47](captures/performance/01-plan-50-pieces.png)

**Pourquoi c'est un problème.** Seul le cadrage change ; 2 246 éléments sont pourtant reconstruits à chaque mouvement.

**Recommandation**

- Ne changer que le cadrage pendant le geste : l'essai donne 36 images/s au lieu de 7.
- Dessiner l'aperçu d'un outil dans une couche séparée.

**Fichiers** : src/app/plan.ts:74, 90, 252, 270

### Q48. L'accueil télécharge toute la 3D et les outils PDF

- **Important · effort M · vague 4** · Mesuré · sources : [V4](performance.md), [V8](performance.md)

**Ce qu'on voit.** 254 Ko de 3D sur 605 Ko de JavaScript compressé, même pour cocher une tâche. 4,3 s avant de pouvoir agir en 4G lente. Le cache hors ligne télécharge en plus 1,8 Mo dès la première visite.

**Pourquoi c'est un problème.** C'est la première impression, et une part du forfait.

**Recommandation**

- Charger la 3D au premier clic, puis en préchargement discret : environ 1,3 s gagnée (estimé).
- Ne mettre en cache les outils PDF qu'au premier usage.

**Fichiers** : src/main.ts, src/app/scene3d.ts, vite.config.ts

### Q49. Pas de relevé guidé de la maison au téléphone

- **Important · effort L · vague 5** · Vu en vrai · sources : [DP7](designer-produit.md)

**Ce qu'on voit.** On ne mesure que des pièces déjà dessinées sur grand écran.

![Q49](captures/designer-produit/15-tel-plan.png)

**Pourquoi c'est un problème.** La maison se mesure sur place, téléphone en main. Magicplan et Houzz Pro gagnent cette première heure.

**Recommandation**

- Ne pas viser le scan. Guider pièce par pièce : nom, largeur, profondeur, hauteur, photo, « et la pièce à côté ? ».

**Fichiers** : src/app/phone.ts, src/app/kbroom.ts

### Confort

| N° | Effort | Constat | Recommandation | Source | Fichiers |
|---|---|---|---|---|---|
| Q50 | S | Dossier : des affirmations sans données (« Détecté… », toiture inventée, réponses déjà remplies) | « Situez la maison pour le savoir », « Toiture pas encore dessinée », réponses marquées « supposé ». | Vu en vrai · [P11](verification.md) | src/app/dossier.ts:34, 101, 114 |
| Q51 | S | La surface d'une pièce change quand on dessine la voisine, sans explication | Bulle « ? » : « murs communs déduits » ; même chiffre dans Mes maisons. | Vu en vrai · [P12](verification.md) | src/app/derive.ts, src/account/gate.ts:443 |
| Q52 | S | Finitions restantes : bandeau de l'exemple, état répété en visite, couleurs de statut différentes | Une seule largeur de bandeau, repliée au téléphone ; une seule ligne d'état ; mêmes couleurs partout. | Vu en vrai · [P16](verification.md) | src/app/walk.ts, src/app/wide.ts, src/styles.css |
| Q53 | S | 3D : visite face à un mur nu, 3D du téléphone couverte | Chercher la fenêtre aussi quand la pièce n'a pas de porte ; replier légende et frise au téléphone. | Vu en vrai · [N20](verification.md) | src/app/walk.ts (doorView, bestYaw), src/styles.css |
| Q54 | S | Valeurs et poses impossibles acceptées ou corrigées en silence | Remettre l'ancienne valeur, limiter à 50 m, refuser une fenêtre sur une fenêtre, expliquer. | Vu en vrai · [I11](interaction.md) | src/app/panels.ts, src/app/openings.ts, src/app/rules.ts |
| Q55 | M | La vue saute : recadrage pendant le tracé et au relâchement, aucune transition | Ne jamais recadrer après un geste ; animer 180 à 250 ms les changements de vue. | Vu en vrai · [I12](interaction.md), [E9](efficacite.md) | src/app/plan.ts:66-74, src/app/scene3d.ts |
| Q56 | S | Peu de retour au survol, aucun à l'appui | Deux règles communes, et un contour sur l'élément survolé du plan. | Vu en vrai · [I13](interaction.md) | src/styles.css, src/app/plan.ts |
| Q57 | S | Bouton « Reporter dans le budget » décalé de 308 px | `display:block`. | Vu en vrai · [DP9](designer-produit.md) | src/styles.css:189, 860 |
| Q58 | S | Le métré, meilleur atout, est caché | Annoncer une première fourchette dans le Budget vide, une fois les intentions confirmées. | Vu en vrai · [DP10](designer-produit.md) | src/app/wide.ts:36, src/app/steps.ts |
| Q59 | S | L'import de plan ne dit pas que la détection automatique existe | Une ligne : « Avec un compte, les pièces peuvent être repérées automatiquement. » | Vu en vrai et code · [DP12](designer-produit.md) | src/app/calque.ts:120-140 |
| Q60 | M | Aucun meuble pour vérifier qu'une pièce fonctionne | Douze gabarits à plat aux dimensions courantes, sans catalogue. | Vu en vrai · [DP11](designer-produit.md) | src/app/items.ts, src/app/tools.ts |
| Q61 | S | Type de pièce : deux clics au lieu d'un | Un clic sur le type valide ; le nom reste modifiable dans la fiche. | Mesuré · [E8](efficacite.md) | src/app/roomask.ts |
| Q62 | S | Ordinateur : pas de « Noter une dépense » direct | Reprendre dans Budget le formulaire du téléphone. | Mesuré · [E10](efficacite.md) | src/app/pay.ts, src/app/wide.ts |
| Q63 | M | On ne sait pas qui a changé quoi | « Depuis hier : Léa a ajouté 2 tâches » : la base enregistre déjà l'auteur. | Vu en vrai (base simulée) · [K3](personas.md) | src/platform/supabase.ts |
| Q64 | S | La maison partagée arrive en bas de « Mes maisons » | La placer avant « Nouvelle maison ». | Vu en vrai (base simulée) · [K4](personas.md) | src/account/gate.ts:535 |
| Q65 | S | Téléphone : petites cibles et montants collés au bouton | Cases et choix de tâche de 48 px, textes secondaires plus grands. | Mesuré · [T6](personas.md), [A16](accessibilite.md) | src/app/phone.ts, src/styles.css:814, 997 |
| Q66 | S | Dossier : planches non agrandissables au clavier, étapes sans nom, pas de remplissage automatique | Vrais boutons, étapes nommées, attributs `autocomplete`. | Vu en vrai · [A10](accessibilite.md) | src/app/dossier.ts, src/app/cerfa.ts |
| Q67 | S | Même titre de page partout, pas de lien d'évitement | « Budget · Maison des Lilas · Ma Réno » et « Aller au panneau ». | Vu en vrai · [A11](accessibilite.md) | src/app/nav.ts, index.html |
| Q68 | M | 3D sans nom, rotation et zoom impossibles au clavier | Nommer la vue, ajouter des boutons de rotation et de zoom. | Vu en vrai · [A12](accessibilite.md) | src/app/scene3d.ts, src/app/tools.ts:145 |
| Q69 | S | « Ajouter une pièce » : le focus sort de la fenêtre, l'erreur n'est pas reliée au champ | Arrière-plan inerte, `aria-invalid`, « Vouliez-vous dire 400 cm ? ». | Vu en vrai · [A13](accessibilite.md) | src/app/kbroom.ts:32-63 |
| Q70 | S | Petits écarts ARIA, tableaux et listes | Liste détaillée dans le rapport d'accessibilité. | Vu en vrai · [A15](accessibilite.md) | src/app/hmenu.ts, src/app/steps.ts, src/app/wide.ts |
| Q71 | S | Un toit à deux pans s'appelle « Pan de toit » | « Toit » pour l'objet, « pan » pour un versant. | Vu en vrai · [R7](redacteur.md) | src/app/roofui.ts |
| Q72 | S | Aucune espace insécable : la ponctuation tombe seule à la ligne | Une fonction `fr()` sur les textes affichés, et un test. | Mesuré · [R8](redacteur.md) | src/ |
| Q73 | S | Formulations brutes et formes administratives (« Pièce : démolir », « circuit(s) ») | Phrases avec participe, fonction `pl()`. | Vu en vrai et code · [R9](redacteur.md), [R14](redacteur.md) | src/app/phase.ts:129, src/app/first.ts:58, src/app/elec.ts:112 |
| Q74 | M | Des termes de métier sans bulle « ? » | 13 mots à ajouter au lexique ; les définitions sont écrites. | Vu en vrai et code · [R11](redacteur.md) | src/app/gloss.ts |
| Q75 | S | « Touchez » et « Cliquez » se mélangent | « Touchez » partout. | Déduit du code · [R13](redacteur.md) | src/app/ |
| Q76 | M | Entrer dans la visite prend 2 s | Préparer les programmes graphiques à l'avance ; à confirmer avec une vraie carte graphique. | Mesuré en rendu logiciel · [V9](performance.md) | src/app/walk.ts, src/app/scene3d.ts |

### Excellence

| N° | Effort | Constat | Recommandation | Source | Fichiers |
|---|---|---|---|---|---|
| Q77 | M | Montrer le magnétisme et les distances pendant la pose | Trait « aligné sur Séjour », distances aux angles modifiables au clavier. | Proposition · [I15](interaction.md) | src/app/align.ts, src/app/plan.ts |
| Q78 | M | Recherche et menu de commandes (Ctrl+K) | « cuisine », « Élec Moreau », « nouvelle dépense » : un seul champ. | Proposition · [DP14](designer-produit.md) | src/app/hmenu.ts, src/app/nav.ts |
| Q79 | L | Garder la mémoire des murs ouverts | Une photo par mur avant fermeture, calée sur le plan (idée 4). | Proposition · [DP15](designer-produit.md) | src/app/phone.ts, src/app/walk.ts |
| Q80 | M | Saisie en série : coller un tableur, « Tout télécharger » pour le dossier | Aligner l'habitué sur les meilleurs. | Proposition · [E11](efficacite.md) | src/app/wide.ts, src/app/dossier.ts |
| Q81 | S | Montrer la présence de l'autre | « Léa est ici », et son nom sur la pièce qu'elle dessine. | Proposition · [K5](personas.md) | src/platform/supabase.ts |
| Q82 | M | Le point du lundi, prêt à envoyer | Une page PDF par maison : avancement, retards, photos, décisions. | Proposition · [S4](personas.md) | src/app/print.ts |
| Q83 | M | Décrire la maison en texte | « Séjour, 5 m sur 4,50 m, au nord-ouest. À l'est, la cuisine. » | Proposition · [A17](accessibilite.md) | src/app/plan.ts |
| Q84 | S | Garder ces acquis par des tests | axe-core, focus jamais perdu, plafond de gestes par parcours ; stabiliser le test « deux pièces au clavier ». | Proposition · [A18](accessibilite.md), [E12](efficacite.md), [C2](verification.md) | e2e/ |

## Ce qui est excellent, à garder

- Rien ne tourne au repos : la 3D ne dessine que si la vue change. ([V11](performance.md))
- Un premier retour visuel immédiat : squelette en 0,7 s même en 4G lente. ([V12](performance.md))
- La vérité sur le lieu d'enregistrement, dite clairement. ([R15](redacteur.md))
- « Que prévoyez-vous ? » : une décision de propriétaire, pas un statut de base de données. ([R16](redacteur.md))
- Les garde-fous qui parlent comme une personne attentive. ([R17](redacteur.md))
- Une ouverture, un clic : 12 gestes pour 10 ouvertures, le minimum possible.
- Les pièces se collent toutes seules, et « Quelle pièce est-ce ? » arrive au bon moment.
- Du plan au métré, puis au budget : aucune application comparée ne le fait pour un particulier.
- Le verdict de mairie expliqué et le cerfa prérempli (46 champs).
- Le dessin à deux en direct, avec la saisie en cours protégée.
- Au téléphone, une dépense en 3 touchers et un paiement soldé en 2.

## Feuille de route

Vagues ordonnées par effet pour l'utilisateur. Les notes attendues sont des estimations.

| Vague | But | Effort | Note attendue |
|---|---|---|---|
| 1. Ne rien perdre | La maison se rouvre toujours, rien ne disparaît, « Enregistré » et « payé » disent vrai. | 5 S, 4 M | 8 |
| 2. Des gestes et des chiffres sûrs | On peut renoncer, annuler, toucher sans abîmer ; les réponses arrivent vite. | 15 S, 3 M | 8,5 |
| 3. Accessible et clair | Clavier, zoom, contrastes, mots justes, premier contact de l'artisan, dossier fiable. | 27 S, 4 M | 9 |
| 4. Le chantier à plusieurs | Un planning qui décale la suite, des artisans qui participent, une vue sur tous les chantiers. | 2 S, 15 M | 9,3 |
| 5. Ce qu'aucun autre ne fait | Relevé guidé, recherche, points d'avancement et idées de rupture. | 1 S, 6 M, 2 L | 9,5 et plus |

### Vague 1 : Ne rien perdre

- Q1 · Une pièce décalée sur sa voisine rend la maison impossible à rouvrir (S)
- Q2 · Ce qui est noté hors ligne disparaît si la page se recharge (M)
- Q3 · « Réessayer maintenant » affiche « Enregistré » sans rien renvoyer (S)
- Q4 · « Annuler » efface aussi le travail de l'autre personne (M)
- Q5 · Sur téléphone, l'artisan ne peut pas dire qu'il a fini (S)
- Q6 · Une fiche se redessine à chaque champ : focus perdu, date fausse, clic avalé (M)
- Q7 · « Terminé » déclare la tâche payée (S)
- Q8 · « Chantier terminé » alors qu'aucune tâche n'est faite (S)
- Q9 · Maison en ligne : 17 secondes d'attente sans réseau (M)

### Vague 2 : Des gestes et des chiffres sûrs

- Q10 · Échap n'interrompt ni un glisser ni un tracé (S)
- Q11 · Le bouton « Annuler » n'annule pas toujours ce qu'il annonce (S)
- Q12 · Portes et fenêtres ne suivent pas leur pièce (M)
- Q13 · Tablette : un doigt posé sur une pièce la déplace (S)
- Q14 · Au clavier, les touches du plan agissent même quand le focus est ailleurs (S)
- Q15 · Des boutons du plan passent sous d'autres panneaux (S)
- Q16 · Téléphone : le message couvre les outils pendant 9 secondes (S)
- Q17 · On perd sa place à chaque aller-retour (M)
- Q18 · Téléphone : décocher une tâche la passe « En cours » (S)
- Q19 · « Rénover » est coché sans question posée, et chiffre le budget (S)
- Q20 · Le métré reporté crée toutes les tâches le même jour (S)
- Q21 · Le Dossier met jusqu'à 3,4 secondes à s'ouvrir (S)
- Q22 · La 3D recalcule toutes les ombres à chaque image (S)
- Q23 · Téléphone : la page saute pendant le chargement (S)
- Q54 · Valeurs et poses impossibles acceptées ou corrigées en silence (S)
- Q55 · La vue saute : recadrage pendant le tracé et au relâchement, aucune transition (M)
- Q61 · Type de pièce : deux clics au lieu d'un (S)
- Q84 · Garder ces acquis par des tests (S)

### Vague 3 : Accessible et clair

- Q24 · Portes, fenêtres, murs et escaliers impossibles à poser au clavier (M)
- Q25 · À 200 % le plan est illisible, à 400 % les barres se superposent (M)
- Q26 · L'état et le retard ne sont pas écrits tâche par tâche (S)
- Q27 · Des boutons identiques ne disent pas sur quoi ils agissent (S)
- Q28 · Bords des champs, ronds de paiement et barres trop pâles (S)
- Q29 · Les messages emploient des mots absents de l'écran, ou un mot pour deux choses (S)
- Q30 · L'e-mail d'invitation de l'artisan contient une faute (S)
- Q31 · Les messages d'échec ne disent pas quoi faire, ou parlent technique (S)
- Q32 · Téléphone : la maison commencée disparaît (S)
- Q33 · Dossier : façades « avant » et « après » identiques, notées « Prête » (M)
- Q34 · Cerfa : la section se replie après deux réponses sur cinq (S)
- Q35 · Le cerfa ne peut pas être produit hors ligne (S)
- Q36 · L'artisan ouvre le lien de l'e-mail et arrive sur l'accueil général (S)
- Q50 · Dossier : des affirmations sans données (« Détecté… », toiture inventée, réponses déjà remplies) (S)
- Q51 · La surface d'une pièce change quand on dessine la voisine, sans explication (S)
- Q52 · Finitions restantes : bandeau de l'exemple, état répété en visite, couleurs de statut différentes (S)
- Q53 · 3D : visite face à un mur nu, 3D du téléphone couverte (S)
- Q56 · Peu de retour au survol, aucun à l'appui (S)
- Q57 · Bouton « Reporter dans le budget » décalé de 308 px (S)
- Q59 · L'import de plan ne dit pas que la détection automatique existe (S)
- Q64 · La maison partagée arrive en bas de « Mes maisons » (S)
- Q65 · Téléphone : petites cibles et montants collés au bouton (S)
- Q66 · Dossier : planches non agrandissables au clavier, étapes sans nom, pas de remplissage automatique (S)
- Q67 · Même titre de page partout, pas de lien d'évitement (S)
- Q69 · « Ajouter une pièce » : le focus sort de la fenêtre, l'erreur n'est pas reliée au champ (S)
- Q70 · Petits écarts ARIA, tableaux et listes (S)
- Q71 · Un toit à deux pans s'appelle « Pan de toit » (S)
- Q72 · Aucune espace insécable : la ponctuation tombe seule à la ligne (S)
- Q73 · Formulations brutes et formes administratives (« Pièce : démolir », « circuit(s) ») (S)
- Q74 · Des termes de métier sans bulle « ? » (M)
- Q75 · « Touchez » et « Cliquez » se mélangent (S)

### Vague 4 : Le chantier à plusieurs

- Q37 · Un retard ne décale rien et n'alerte pas (M)
- Q38 · Les barres du planning ne se glissent pas (M)
- Q39 · Créer cinq tâches demande environ 50 clics (M)
- Q40 · Le planning ne s'exporte pas (M)
- Q41 · Un artisan sans compte reste bloqué (M)
- Q42 · L'artisan voit et peut solder les paiements des autres artisans (M)
- Q43 · Un maître d'œuvre croit replanifier, rien n'est enregistré (M)
- Q44 · Aucune vue d'ensemble des retards sur plusieurs maisons (M)
- Q45 · Téléphone : une photo exige une tâche, et aucune tâche ne se crée (M)
- Q46 · Pas de plan électrique ni de plomberie sur téléphone (M)
- Q47 · Déplacer la vue ou survoler avec un outil redessine tout le plan (M)
- Q48 · L'accueil télécharge toute la 3D et les outils PDF (M)
- Q58 · Le métré, meilleur atout, est caché (S)
- Q62 · Ordinateur : pas de « Noter une dépense » direct (S)
- Q63 · On ne sait pas qui a changé quoi (M)
- Q68 · 3D sans nom, rotation et zoom impossibles au clavier (M)
- Q76 · Entrer dans la visite prend 2 s (M)

### Vague 5 : Ce qu'aucun autre ne fait

- Q49 · Pas de relevé guidé de la maison au téléphone (L)
- Q60 · Aucun meuble pour vérifier qu'une pièce fonctionne (M)
- Q77 · Montrer le magnétisme et les distances pendant la pose (M)
- Q78 · Recherche et menu de commandes (Ctrl+K) (M)
- Q79 · Garder la mémoire des murs ouverts (L)
- Q80 · Saisie en série : coller un tableur, « Tout télécharger » pour le dossier (M)
- Q81 · Montrer la présence de l'autre (S)
- Q82 · Le point du lundi, prêt à envoyer (M)
- Q83 · Décrire la maison en texte (M)

**Conseil** : commencer par Q1, Q3, Q5, Q7 et Q8, tous d'effort S.

## Idées de rupture

Hors feuille de route, à choisir. Risques et détails dans [designer-produit.md](designer-produit.md).

### 1. Le planning domino · effort M

Un retard se saisit : l'application montre la nouvelle fin, les artisans à prévenir et les paiements qui bougent. On accepte ou on refuse. [Maquette](designer-produit-idee-1-planning-domino.html)

![Le planning domino](designer-produit-idee-1-planning-domino.png)

### 2. Le devis relu avec votre plan · effort L

« 520 m² de murs, votre plan en donne 456 ». Risque : accuser l'artisan à tort, d'où un ton de question et la ligne d'origine toujours visible. [Maquette](designer-produit-idee-2-devis-contre-metre.html)

![Le devis relu avec votre plan](designer-produit-idee-2-devis-contre-metre.png)

### 3. Le lien de l'artisan, sans compte · effort M

Ses dates, ses pièces, qui passe avant et après ; il confirme en un geste. Lien limité à une tâche, qui expire et se révoque. [Maquette](designer-produit-idee-3-lien-artisan.html)

![Le lien de l'artisan, sans compte](designer-produit-idee-3-lien-artisan.png)

### 4. Ce qu'il y a dans les murs · effort L

Une photo par mur avant le placo, calée sur le plan : « puis-je percer ici ? ». Toujours avec la marge, la source et le rappel du détecteur. [Maquette](designer-produit-idee-4-dans-les-murs.html)

![Ce qu'il y a dans les murs](designer-produit-idee-4-dans-les-murs.png)

### 5. Et si… ? · effort M

Reporter les combles, poser le parquet soi-même : marge, date de fin et aides se recalculent, sans toucher au projet. [Maquette](designer-produit-idee-5-et-si.html)

![Et si… ?](designer-produit-idee-5-et-si.png)

## Méthode et limites

- Commit audité par tous les rôles : `13703f5`. Aucun fichier de l'application modifié. Seul ajout hors de ce dossier : `e2e/mesures.spec.ts`, demandé par `AUDITEURS.md`. Il est pris par `npm run e2e`, qui dure environ 2 min 30 de plus.
- Aucune requête vers la production : application construite avec une adresse Supabase fictive. Certains rôles avaient d'abord fait un build normal. Dans un cas (interaction), le tout premier chargement de l'exemple a eu lieu sur ce build ; le même parcours, rejoué avec les hôtes externes bloqués, n'a tenté aucune requête externe.
- Partage, hors ligne et rôles : rejoués sur une base simulée (PostgreSQL embarqué, vraies migrations 0001 à 0008). Authentification, e-mails et photos imités. À confirmer avec un compte de test.
- 3D mesurée sans carte graphique : seuls les écarts avant / après comptent. Les gains annoncés viennent d'essais sur une copie hors du dépôt.
- Les temps « d'une personne » sont calculés par un modèle, sans lecture ni hésitation. Les personas sont joués, pas observés.
- Concurrents jugés d'après leurs pages publiques et notre connaissance, pas testés.
- Non fait : vrai iPhone, vrai iPad, stylet, vrai lecteur d'écran, Safari et Firefox. La grille RGAA est une auto-évaluation.
- Notes et gravités relèvent du jugement ; les notes attendues par vague sont des estimations. En fusionnant, la gravité la plus forte a été gardée.
- Le persona de plus de 60 ans ne figure pas dans `AUDITEURS.md` : il n'a pas été joué.

## Rapports des auditeurs

| Rapport | Note du rôle |
|---|---|
| [Designer produit](designer-produit.md) | 8 |
| [Interaction](interaction.md) | 6,5 |
| [Efficacité](efficacite.md) | 7 |
| [Performance](performance.md) | 6,5 |
| [Rédacteur](redacteur.md) | 7,5 |
| [Accessibilité](accessibilite.md) | 6 |
| [Personas](personas.md) | 7 · 3,5 · 5,5 |
| [Vérification](verification.md) | |
