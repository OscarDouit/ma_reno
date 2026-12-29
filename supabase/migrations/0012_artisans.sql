-- Ma Réno : 0012, les artisans notés par le propriétaire (nom, métier, téléphone).
-- SQL Editor > New query > coller > Run. À exécuter après 0011. Peut être relancé.
--
-- La liste est dans la fiche de la maison, champ « arts ». Un artisan invité ne reçoit pas les téléphones des autres :
-- ce champ s'ajoute à ceux que la base lui retire déjà. Rien d'autre ne change. Sans cette migration, l'application
-- fonctionne et cache la liste à l'écran, mais la base l'envoie encore.
-- Relancer 0011 ensuite oblige à relancer 0012.

-- Même liste que src/platform/montants.ts : tests/roles-sql.test.ts compare les deux.
create or replace function public.fiche_artisan(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(d) = 'object' then d - array['env', 'marge', 'devis', 'aides', 'qty', 'arts'] end
$$;

-- Copies déjà écrites pour les artisans : le champ en est retiré.
update public.docs_artisan set data = data - 'arts', updated_at = now()
 where coll = 'meta' and jsonb_typeof(data) = 'object' and data ? 'arts';
