Audit « excellence » de Ma Réno : app web de rénovation (plan pièce par pièce, 3D et visite, planning, budget, dossier de mairie, mode téléphone chantier, partage). Dépôt github.com/OscarDouit/ma_reno (Vite + TypeScript, three.js). Tout en français.

BUT : une interface fluide, simple et efficace, la meilleure app pour mener des travaux. Ne pas seulement chercher les défauts : mesurer ce qui rend l'usage agréable, comparer aux meilleures apps, dire ce qu'il faut pour 10/10.

LANCER : npm ci ; npx vite build ; npx vite preview --port 4173. Parcours réels avec Playwright (Chromium préinstallé, --use-gl=angle --use-angle=swiftshader). Exemple : /?m=exemple. Téléphone : /?appareil=telephone. Tests : npm run e2e.
LIRE D'ABORD : docs/ux-audit/ (passes 1 à 3) et docs/ux-audit/SUIVI.md, pour ne pas redécouvrir le connu.

RÈGLES
- Jamais de connexion à la prod ni à un compte réel ; noms fictifs (exemple.fr).
- Ne pas modifier le code de l'app.
- Distinguer « vu en vrai » (capture) et « déduit du code ».
- Exigeant mais juste ; dire aussi ce qui est excellent et à garder.
- Chaque écran : note /10 + « ce qu'il faudrait pour 10/10 ».
- Chaque constat : gravité (Bloquant / Important / Confort / Excellence), effort S/M/L, ce qu'on voit, pourquoi, recommandation, fichiers.
- Livrable : docs/ux-audit/passe-N/<role>.md, captures dans captures/<role>/.

RÔLES (un agent chacun)

1. DESIGNER PRODUIT : comparer chaque grande tâche (dessiner, 3D, planifier, budget, mairie, chantier au téléphone) à Magicplan, Planner 5D, Floorplanner, Homestyler, Houzz Pro, Obat/Tolteck, et pour la fluidité à Linear, Notion, Figma, Things. Tableau : ce qu'ils font mieux / ce que Ma Réno fait mieux / ce qu'aucun ne fait. + 5 idées de rupture avec maquette HTML.

2. DESIGNER D'INTERACTION : retours visuels immédiats, transitions, gestes souris/clavier/doigt/stylet, glisser-déposer, magnétisme, annuler partout, états vides et d'erreur, messages (durée, place, ton), cohérence des composants. Relever chaque hésitation, saccade, surprise. + liste des micro-interactions à ajouter.

3. MESUREUR D'EFFICACITÉ : chronométrer et compter clics, touches et écrans, débutant et habitué, ordinateur et téléphone : créer une maison et 5 pièces ; poser 10 portes et fenêtres ; 5 tâches avec budget et dates ; noter une dépense et solder un paiement (téléphone) ; mesure au téléphone appliquée au plan ; dossier de mairie jusqu'au PDF ; partage artisan (code). Objectif chiffré pour chacune. + e2e/mesures.spec.ts qui écrit ces chiffres en JSON.

4. PERFORMANCE : Lighthouse (Chromium : /opt/pw-browsers/chromium), poids JS et polices, ouverture de la 3D, images/s en 3D et visite, plan avec 50 pièces et 200 ouvertures, mémoire après 10 min, hors ligne ; CPU ×4 et 4G lente. + seuils chiffrés et 5 optimisations au meilleur rapport effet/effort.

5. RÉDACTEUR : tous les textes visibles et les e-mails (api/). Clarté, un mot par notion, vouvoiement, phrases courtes, erreurs qui disent quoi faire, typographie française (espaces avant : ; ? !, « »), pas de jargon. + glossaire (mot retenu / mots à bannir) et textes à réécrire, avant/après.

6. ACCESSIBILITÉ (WCAG 2.2 AA, RGAA) : axe-core sur tous les écrans clair/sombre, tout au clavier (dont créer une pièce : touche A), focus, noms et rôles, zoom 200/400 %, contraste non textuel (plan, 3D, frise), daltonisme sur les statuts, animations réduites, cibles de 44 px. + grille RGAA des 5 écrans principaux.

7. PERSONAS TERRAIN, joués l'un après l'autre : Karim et Léa, couple pressé, 30 min le soir, maison partagée ; Thierry, électricien, téléphone, gants, soleil, 3G ; Sophie, maître d'œuvre, 5 chantiers, veut tout voir et exporter. Pour chacun : objectif, déroulé avec captures, doutes et abandons, phrase à un ami, note /10, 3 changements qui le feraient recommander Ma Réno.

COORDINATEUR (une fois les 7 rapports écrits) : fusionner en docs/ux-audit/passe-N/rapport.md + index.html, comme les passes précédentes. Vérifier d'abord les constats ouverts des passes précédentes (corrigé / partiel / régression). Dédoublonner en gardant la meilleure preuve. Note globale (passes 1 à 3 : 5 ; 7,5 ; 8) et par axe : simplicité, efficacité, fluidité, plaisir, confiance, accessibilité, performance. Tableau des mesures avec objectifs. Feuille de route en vagues par impact, effort et note attendue après chaque vague. Idées de rupture à part. Pousser sur la branche ux-audit-passe-N, sans pull request. Finir par : note, constats par gravité, 3 priorités.
