# Ma Réno

**Piloter sa rénovation.** Une application web pour suivre la rénovation d'une maison, pièce par pièce :

- **Plan** par niveau (sous-sol, rez-de-chaussée, étages, combles) : pièces aux cotes, portes et fenêtres, import d'un plan existant (image ou PDF) en calque mis à l'échelle.
- **Maquette 3D** en vue de trois quarts, éclatée par étage, colorée selon l'avancement des travaux.
- **Électricité** : prises, éclairage, commandes, appareils, tableau ; circuits, sections, disjoncteurs et différentiels selon les repères de la NF C 15-100 ; boîtes de dérivation, va-et-vient et navettes ; phase, neutre et terre visibles en 3D.
- **Plomberie** : sanitaires, cuisine, production d'eau chaude, nourrice, chutes ; diamètres PER et PVC, pentes et débits selon les repères du DTU 60.11.
- **Planning** des travaux rejouable sur une frise, et **budget** avec devis et aides.
- **Sur téléphone, mode chantier** : cocher les tâches, photographier, noter une dépense ou une mesure réelle ; le plan y est en lecture seule et la conception se fait sur tablette ou ordinateur (les mesures notées y sont proposées : Appliquer ou Ignorer). Pour l'essayer sur ordinateur : `?appareil=telephone`.

> Les calculs électriques et de plomberie sont des **repères simplifiés** pour préparer un chantier et dialoguer avec les artisans. Ils ne remplacent ni une étude, ni un professionnel qualifié, ni le contrôle Consuel.

## Démarrer

Prérequis : Node.js 22.

```bash
npm install
npm run dev        # serveur de développement
npm test           # tests des règles métier
npm run e2e        # parcours dans un vrai navigateur (Playwright) : zéro erreur, contraste, premier parcours
npm run build      # version de production dans dist/
npm run preview    # servir la version de production
```

L'application est **installable** (PWA) et fonctionne **hors ligne**. Les données sont pour l'instant enregistrées dans le navigateur (IndexedDB) ; voir la feuille de route.

## Organisation

Voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Comptes et partage (Supabase)

- Schéma, droits et règles d'accès : `supabase/migrations/`, fichiers à exécuter dans l'ordre dans **Supabase > SQL Editor** (`0001_init.sql`, `0002_accueil.sql`, `0003_murs.sql`, `0004_miniature_murs.sql`, `0005_elements.sql`, `0006_formes_libres.sql`, `0007_service_role.sql`, `0008_artisan.sql`, `0009_invitations_en_attente.sql`, puis `0010_retards_et_nouveautes.sql`). L'app marche sans les deux dernières, sans ce qu'elles ajoutent.
- Rôles : propriétaire (tout, gère les membres), co-propriétaire (modifie tout, invite), artisan (consulte tout, modifie le planning), lecteur (consulte).
- Les valeurs publiques du projet sont dans `.env.production`. La clé *service_role* et le mot de passe de la base ne doivent **jamais** apparaître dans le dépôt.
- Sans compte, l'app fonctionne comme avant, sur l'appareil seul ; la maison peut ensuite être reprise dans un compte.
- Détection de plan par IA : fonction serveur `api/detect.ts`, active quand `ANTHROPIC_API_KEY`, `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` sont définies dans Vercel. Réservée aux comptes connectés.
- Accès anticipé : pas de création de compte depuis le site. Les comptes sont ouverts sur invitation, depuis la page « Administration » (bouton en haut de « Mes maisons », ou adresse `/?admin` ; visible des seules adresses de `ADMIN_EMAILS`) : la personne reçoit un e-mail avec un lien pour choisir son mot de passe. La même page liste les comptes : renvoyer l'invitation, modifier le nom ou l'e-mail, suspendre ou réactiver, supprimer (avec les maisons créées par le compte). Fonction serveur `api/invite.ts`. Mise en place :
  1. Supabase → Authentication → Sign In / Providers : décocher « Allow new users to sign up » (les invitations restent possibles).
  2. Vercel → Settings → Environment Variables : `ADMIN_EMAILS` (vos adresses, séparées par des virgules) et `SUPABASE_SERVICE_ROLE_KEY` (clé secrète Supabase, jamais dans le code ni dans une variable `VITE_`), puis redéployer.
  3. Supabase → Authentication → URL Configuration : l'adresse du site dans « Redirect URLs » (ex. `https://mareno-tau.vercel.app/**`).
  4. Facultatif, conseillé (SMTP personnalisé requis) : coller les modèles de `docs/emails/` (invite.html, recovery.html) dans « Invite user » et « Reset password » ; ils utilisent le lien `{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=invite` (ou `type=recovery`) : le lien marche alors même ouvert dans un autre navigateur.
- Partage d'une maison par e-mail (fenêtre « Partager ») : fonction serveur `api/share.ts`. La personne devient membre tout de suite. Si elle n'a pas de compte, seul un administrateur (`ADMIN_EMAILS`) peut partager avec elle : elle reçoit alors aussi l'e-mail de création du mot de passe ; pour les autres, l'invitation est gardée (migration `0009`), les administrateurs reçoivent une demande de compte, et la maison s'ajoute toute seule quand le compte est ouvert et l'adresse vérifiée. Une personne qui a reçu un lien d'invitation peut aussi demander son compte depuis l'écran de connexion. Un e-mail « Rejoindre la maison » part dans les deux cas depuis Gmail : variables Vercel `SMTP_USER` (adresse Gmail) et `SMTP_PASS` (mot de passe d'application Google, secret). Sans elles, le partage marche mais cet e-mail n'est pas envoyé.

## Feuille de route

Feuille de route UX (audit validé) : `docs/ux-audit/rapport.md`, suivi dans `docs/ux-audit/SUIVI.md`.


1. **Projet web** *(fait)* : reprise complète du prototype en modules, 3D optimisée, application installable et hors ligne, stockage local.
2. **Comptes et partage** *(fait)* : Supabase (comptes, plusieurs maisons, rôles propriétaire / artisan / lecteur, synchronisation en temps réel), détection automatique des plans par IA via une fonction serveur.
3. **Photos, documents et exports** : photos avant/après par pièce, devis et factures, plan PDF à l'échelle, liste de matériel en tableur.
