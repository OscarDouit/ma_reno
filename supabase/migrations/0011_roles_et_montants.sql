-- Ma Réno : l'artisan ne reçoit que ses montants, et le rôle « Maître d'œuvre » planifie (audit passe 4, Q42 et Q43).
-- À exécuter après 0010_retards_et_nouveautes.sql, une fois la nouvelle application en ligne :
-- SQL Editor > New query > coller > Run. Peut être relancé.
--
-- Sans cette migration, l'application marche : elle cache déjà les montants à l'écran de l'artisan, mais la base les
-- envoie encore, et le rôle « Maître d'œuvre » ne peut pas être donné.
-- Si une migration plus ancienne est relancée un jour (0001, 0008 ou 0010), relancer celle-ci ensuite : elle les corrige.
-- Retour en arrière : supabase/retour-arriere/0011_retour.sql.
--
-- Ce que l'artisan reçoit
--   Une tâche est un seul document. Sa version complète, dans docs, n'est plus lisible par l'artisan. Il lit une copie,
--   dans docs_artisan, tenue à jour par un déclencheur :
--     « tous » : la tâche sans aucun montant, pour les artisans à qui elle n'est pas confiée ;
--     « lui »  : la tâche avec ses montants et le devis retenu, pour le seul membre à qui elle est confiée (champ mb).
--   Il n'écrit plus dans docs : artisan_task() reçoit l'état et les paiements réglés, et les pose sur la version complète.

do $$ begin
  if to_regprocedure('public.jour(text)') is null or to_regclass('public.pending_members') is null then
    raise exception 'Exécutez d''abord les migrations 0009 puis 0010.';
  end if;
end $$;

-- ---------------------------------------------------------------- rôle « Maître d'œuvre »
do $$
declare t text; c text;
begin
  foreach t in array array['members', 'invites', 'pending_members'] loop
    -- l'ancienne liste de rôles, quel que soit le nom de la contrainte
    for c in
      select con.conname from pg_constraint con
      join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
      where con.conrelid = ('public.' || t)::regclass and con.contype = 'c' and att.attname = 'role' and array_length(con.conkey, 1) = 1
    loop
      execute format('alter table public.%I drop constraint %I', t, c);
    end loop;
  end loop;
end $$;
alter table public.members add constraint members_role_check
  check (role in ('proprietaire', 'coproprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'));
alter table public.invites add constraint invites_role_check
  check (role in ('coproprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'));
alter table public.pending_members add constraint pending_members_role_check
  check (role in ('coproprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'));

-- Écriture directe : propriétaires partout, maître d'œuvre dans le planning. L'artisan passe par artisan_task().
create or replace function public.can_write(h uuid, c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role in ('proprietaire', 'coproprietaire') or (role = 'maitre_oeuvre' and c = 'tasks')
       from public.members where house_id = h and user_id = auth.uid()),
    false)
$$;

-- Le maître d'œuvre voit les montants sans pouvoir y toucher : budget prévu (b), payé (s), paiements (pay), devis (dv)
-- et membre à qui la tâche est confiée (mb) restent ceux de la base, même si sa page est en retard d'une modification.
create or replace function public.maitre_oeuvre_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  k text[] := array['b', 's', 'pay', 'dv', 'mb'];
  avant jsonb;
begin
  if new.coll <> 'tasks' or public.my_role(new.house_id) is distinct from 'maitre_oeuvre' then return new; end if;
  -- un « upsert » passe d'abord par INSERT : si la ligne existe, c'est la mise à jour qui sera contrôlée
  if tg_op = 'INSERT' then
    if exists (select 1 from public.docs d where d.house_id = new.house_id and d.coll = new.coll and d.id = new.id) then return new; end if;
  elsif not old.deleted then
    avant := old.data;
  end if;
  if new.deleted or new.data is null then
    if public.num(avant->>'b') <> 0 or public.num(avant->>'s') <> 0 or coalesce(avant->>'mb', '') <> ''
       or coalesce(avant->'pay', '[]') not in ('[]', 'null') or coalesce(avant->'dv', '[]') not in ('[]', 'null') then
      raise exception 'Un maître d''œuvre ne supprime pas une tâche chiffrée ou confiée' using errcode = '42501';
    end if;
    return new;
  end if;
  if jsonb_typeof(new.data) <> 'object' then raise exception 'Tâche illisible' using errcode = '42501'; end if;
  new.data := (new.data - k) || coalesce(
    (select jsonb_object_agg(x, avant->x) from unnest(k) x where avant ? x), '{"b": 0, "s": 0}'::jsonb);
  return new;
end $$;
drop trigger if exists maitre_oeuvre_guard on public.docs;
create trigger maitre_oeuvre_guard before insert or update on public.docs
  for each row execute function public.maitre_oeuvre_guard();

-- ---------------------------------------------------------------- ce que l'artisan reçoit
-- Mêmes règles que src/platform/montants.ts : tests/roles-sql.test.ts compare les deux.
-- Tâche confiée à « qui » : ses montants, et le devis retenu seulement. Sinon : aucun montant.
create or replace function public.tache_artisan(d jsonb, qui text) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when d is null or jsonb_typeof(d) <> 'object' then null
    when qui is null or d->>'mb' is distinct from qui then d - array['b', 's', 'pay', 'dv']
    when jsonb_typeof(d->'dv') = 'array' then jsonb_set(d, '{dv}', coalesce(
      (select jsonb_agg(x order by o) from jsonb_array_elements(d->'dv') with ordinality t(x, o) where coalesce(x->>'ok', '') in ('1', 'true')), '[]'::jsonb))
    else d - 'dv'
  end
$$;
-- Fiche de la maison sans l'enveloppe, la marge, les anciens devis, les aides, ni les prix de l'estimation.
create or replace function public.fiche_artisan(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(d) = 'object' then d - array['env', 'marge', 'devis', 'aides', 'qty'] end
$$;

create table if not exists public.docs_artisan (
  house_id    uuid not null references public.houses (id) on delete cascade,
  coll        text not null check (coll in ('tasks', 'meta')),
  id          text not null,
  copie       text not null check (copie in ('tous', 'lui')),
  pour        text, -- membre à qui la tâche est confiée : il lit « lui », les autres artisans lisent « tous »
  data        jsonb,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now(),
  client      text,
  primary key (house_id, coll, id, copie)
);
revoke all on public.docs_artisan from public, anon, authenticated;
grant select on public.docs_artisan to authenticated, service_role;
alter table public.docs_artisan enable row level security;
drop policy if exists docs_artisan_read on public.docs_artisan;
create policy docs_artisan_read on public.docs_artisan for select to authenticated
  using (public.my_role(house_id) = 'artisan'
    and case copie when 'lui' then pour = (select auth.uid())::text else pour is distinct from (select auth.uid())::text end);

create or replace function public.copier_pour_artisan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d jsonb; m text;
begin
  if tg_op = 'DELETE' then
    delete from public.docs_artisan a where a.house_id = old.house_id and a.coll = old.coll and a.id = old.id;
    return null;
  end if;
  d := case when new.deleted then null else new.data end;
  m := case when new.coll = 'tasks' and jsonb_typeof(d) = 'object' then nullif(d->>'mb', '') end;
  -- rien ne part si rien de visible n'a changé : l'artisan ne sait pas non plus qu'un montant a bougé
  insert into public.docs_artisan as a (house_id, coll, id, copie, pour, data, deleted, client)
  values (new.house_id, new.coll, new.id, 'tous', m,
          case when new.coll = 'meta' then public.fiche_artisan(d) else public.tache_artisan(d, null) end, new.deleted, new.client)
  on conflict (house_id, coll, id, copie) do update
    set pour = excluded.pour, data = excluded.data, deleted = excluded.deleted, client = excluded.client, updated_at = now()
    where (a.pour, a.data, a.deleted) is distinct from (excluded.pour, excluded.data, excluded.deleted);
  if new.coll = 'tasks' then
    insert into public.docs_artisan as a (house_id, coll, id, copie, pour, data, deleted, client)
    values (new.house_id, new.coll, new.id, 'lui', m, case when m is not null then public.tache_artisan(d, m) end, new.deleted, new.client)
    on conflict (house_id, coll, id, copie) do update
      set pour = excluded.pour, data = excluded.data, deleted = excluded.deleted, client = excluded.client, updated_at = now()
      where (a.pour, a.data, a.deleted) is distinct from (excluded.pour, excluded.data, excluded.deleted);
  end if;
  return null;
end $$;
drop trigger if exists copier_pour_artisan on public.docs;
create trigger copier_pour_artisan after insert or update on public.docs
  for each row when (new.coll in ('tasks', 'meta')) execute function public.copier_pour_artisan();
drop trigger if exists copier_pour_artisan_suppr on public.docs;
create trigger copier_pour_artisan_suppr after delete on public.docs
  for each row when (old.coll in ('tasks', 'meta')) execute function public.copier_pour_artisan();

-- Maisons existantes : mêmes copies, écrites en une fois.
insert into public.docs_artisan as a (house_id, coll, id, copie, pour, data, deleted)
select d.house_id, d.coll, d.id, c.copie, x.m,
       case when d.deleted then null when d.coll = 'meta' then public.fiche_artisan(d.data)
            when c.copie = 'tous' then public.tache_artisan(d.data, null)
            when x.m is not null then public.tache_artisan(d.data, x.m) end,
       d.deleted
  from public.docs d
  cross join lateral (select case when d.coll = 'tasks' and not d.deleted then nullif(d.data->>'mb', '') end as m) x
  join (values ('tous'), ('lui')) c(copie) on c.copie = 'tous' or d.coll = 'tasks'
 where d.coll in ('tasks', 'meta')
on conflict (house_id, coll, id, copie) do update
  set pour = excluded.pour, data = excluded.data, deleted = excluded.deleted, updated_at = now()
  where (a.pour, a.data, a.deleted) is distinct from (excluded.pour, excluded.data, excluded.deleted);

do $$ begin
  alter publication supabase_realtime add table public.docs_artisan;
exception when duplicate_object then null; end $$;

-- La version complète des tâches et de la fiche de la maison n'est plus lisible par l'artisan, ni en lecture, ni en temps réel.
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (case public.my_role(house_id) when 'artisan' then coll not in ('tasks', 'meta') else public.my_role(house_id) is not null end);

-- ---------------------------------------------------------------- ce que l'artisan écrit
-- etat : nouvel état de la tâche, ou null · paiements : paiements réglés (nouveaux, ou prévus et maintenant payés), ou null.
-- Tout le reste de la tâche vient de la base. Renvoyer deux fois le même paiement est sans effet. Rend la tâche telle qu'il la voit.
create or replace function public.artisan_task(h uuid, i text, etat text default null, paiements jsonb default null, onglet text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi text := auth.uid()::text;
  d jsonb; pay jsonb; p jsonb; q jsonb; deja numeric;
begin
  if public.my_role(h) is distinct from 'artisan' then raise exception 'droits insuffisants' using errcode = '42501'; end if;
  select x.data into d from public.docs x where x.house_id = h and x.coll = 'tasks' and x.id = i and not x.deleted for update;
  if d is null or jsonb_typeof(d) <> 'object' then raise exception 'Cette tâche n''existe plus' using errcode = '42501'; end if;
  if etat is not null then
    if etat not in ('todo', 'doing', 'done') then raise exception 'État inconnu' using errcode = '42501'; end if;
    d := jsonb_set(d, '{st}', to_jsonb(etat));
  end if;
  if jsonb_typeof(paiements) = 'array' and jsonb_array_length(paiements) > 0 then
    if d->>'mb' is distinct from moi then raise exception 'Cette tâche ne vous est pas confiée' using errcode = '42501'; end if;
    pay := case when jsonb_typeof(d->'pay') = 'array' then d->'pay' else '[]'::jsonb end;
    deja := case when jsonb_array_length(pay) = 0 then public.num(d->>'s') else 0 end;
    for q in select * from jsonb_array_elements(paiements) loop
      if jsonb_typeof(q) <> 'object' or coalesce(q->>'id', '') = '' or coalesce(q->>'p', '') not in ('1', 'true')
         or jsonb_typeof(q->'m') is distinct from 'number' or public.num(q->>'m') < 0 then
        raise exception 'Un artisan note seulement un paiement réglé' using errcode = '42501';
      end if;
      select x into p from jsonb_array_elements(pay) x where x->>'id' = q->>'id' limit 1;
      if p is null then
        pay := pay || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', left(q->>'id', 80), 'n', left(q->>'n', 80), 'm', q->'m', 'd', q->'d', 'p', q->'p', 'pd', q->'pd')));
      elsif coalesce(p->>'p', '') not in ('1', 'true') then
        select jsonb_agg(case when x->>'id' = q->>'id' then x || jsonb_strip_nulls(jsonb_build_object('m', q->'m', 'p', q->'p', 'pd', q->'pd')) else x end order by o)
          into pay from jsonb_array_elements(pay) with ordinality t(x, o);
      end if; -- déjà payé : on n'y touche plus
    end loop;
    -- « déjà payé » noté sans détail : il devient une ligne, sinon le total repartirait de zéro
    if deja > 0 and not exists (select 1 from jsonb_array_elements(pay) x where public.num(x->>'m') = deja and coalesce(x->>'d', '') = '') then
      pay := jsonb_build_array(jsonb_build_object('id', 'p-deja', 'n', 'Déjà payé', 'm', deja, 'd', '', 'p', 1, 'pd', '')) || pay;
    end if;
    d := d || jsonb_build_object('pay', pay, 's',
      (select coalesce(sum(public.num(x->>'m')), 0) from jsonb_array_elements(pay) x where coalesce(x->>'p', '') in ('1', 'true')));
  end if;
  update public.docs x set data = d, client = onglet where x.house_id = h and x.coll = 'tasks' and x.id = i and x.data is distinct from d;
  return public.tache_artisan(d, moi);
end $$;

-- ---------------------------------------------------------------- fichiers (devis, factures, photos, plans)
-- L'artisan ouvre un fichier seulement s'il est cité par ce qu'il a le droit de lire : pas la facture d'un autre.
create or replace function public.can_read_file(h uuid, f text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case public.my_role(h)
    when 'artisan' then char_length(f) >= 6 and (
      exists (select 1 from public.docs d where d.house_id = h and not d.deleted and d.coll not in ('tasks', 'meta') and strpos(d.data::text, f) > 0)
      or exists (select 1 from public.docs_artisan a where a.house_id = h and not a.deleted and strpos(a.data::text, f) > 0
                   and case a.copie when 'lui' then a.pour = auth.uid()::text else a.pour is distinct from auth.uid()::text end))
    else public.my_role(h) is not null end
$$;
drop policy if exists assets_read on storage.objects;
create policy assets_read on storage.objects for select to authenticated
  using (bucket_id = 'assets' and public.can_read_file(((storage.foldername(name))[1])::uuid, substr(name, strpos(name, '/') + 1)));
-- Le maître d'œuvre ajoute des photos aux tâches ; il ne supprime aucun fichier.
drop policy if exists assets_write on storage.objects;
create policy assets_write on storage.objects for insert to authenticated
  with check (bucket_id = 'assets'
    and public.my_role(((storage.foldername(name))[1])::uuid) in ('proprietaire', 'coproprietaire', 'maitre_oeuvre'));

-- ---------------------------------------------------------------- résumé des maisons
-- Repris de 0010, avec la même règle : own_amounts dit que les montants sont ceux de l'artisan seulement.
drop function if exists public.house_summaries();
create function public.house_summaries()
returns table (
  id uuid, name text, role text, created_at timestamptz, updated_at timestamptz,
  owner_email text, members int, levels int, rooms int, area numeric,
  tasks int, tasks_done int, tasks_doing int, budget numeric, spent numeric, plan jsonb,
  late_pays int, late_amount numeric, late_tasks int, next jsonb, own_amounts boolean
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select h.id, h.name, h.created_at, m.role
    from public.houses h join public.members m on m.house_id = h.id
    where m.user_id = auth.uid()
  ),
  live as (
    -- l'artisan : ses montants seulement, retards de paiement et prochaine échéance compris
    select d.house_id, d.coll, d.id, d.updated_at,
           case when mine.role = 'artisan' and d.coll = 'tasks' then public.tache_artisan(d.data, auth.uid()::text) else d.data end as data
    from public.docs d join mine on mine.id = d.house_id
    where not d.deleted and d.data is not null
  ),
  -- Niveau montré sur la carte : le rez-de-chaussée, sinon le premier.
  shown as (
    select distinct on (house_id) house_id, id as lvl
    from live where coll = 'levels'
    order by house_id, coalesce((data->>'ground')::boolean, false) desc,
             case when data->>'o' ~ '^-?[0-9.]+$' then (data->>'o')::numeric end nulls last
  ),
  today as (select (now() at time zone 'Europe/Paris')::date as d),
  -- mêmes règles que src/account/echeances.ts : un test compare les deux
  works as (
    select house_id, data->>'t' as t, coalesce(data->>'st', '') as st, public.jour(data->>'d') as d,
           public.jour(data->>'d') + ceil(7 * case when public.num(data->>'w') = 0 then 1 else greatest(least(public.num(data->>'w'), 5000), 0) end - 0.5)::int as fin
    from live where coll = 'tasks'
  ),
  pays as (
    select live.house_id, live.data->>'t' as t, x->>'n' as n, public.num(x->>'m') as m, public.jour(x->>'d') as d
    from live, jsonb_array_elements(case when jsonb_typeof(live.data->'pay') = 'array' then live.data->'pay' else '[]'::jsonb end) x
    where live.coll = 'tasks' and coalesce(x->>'p', '') not in ('true', '1')
  ),
  dues as (
    select house_id, d, 1 as o, jsonb_build_object('k', 'pay', 'n', coalesce(nullif(n, ''), 'Paiement'), 't', t, 'm', m, 'd', d) as v from pays
    union all
    select house_id, d, 0, jsonb_build_object('k', 'task', 't', t, 'd', d) from works where st not in ('done', 'doing')
  )
  select
    mine.id, mine.name, mine.role, mine.created_at,
    coalesce((select max(updated_at) from live where live.house_id = mine.id), mine.created_at),
    (select o.email from public.members o where o.house_id = mine.id and o.role = 'proprietaire' order by o.joined_at limit 1),
    (select count(*)::int from public.members x where x.house_id = mine.id),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'levels'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'rooms' and data->>'type' is distinct from 'exterieur'),
    (select round(coalesce(sum(public.room_area(data)), 0), 1)
       from live where live.house_id = mine.id and coll = 'rooms' and data->>'type' is distinct from 'exterieur'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks' and data->>'st' = 'done'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks' and data->>'st' = 'doing'),
    (select coalesce(sum(public.num(data->>'b')), 0) from live where live.house_id = mine.id and coll = 'tasks'),
    (select coalesce(sum(public.num(data->>'s')), 0) from live where live.house_id = mine.id and coll = 'tasks'),
    -- miniature : les pièces ([x, y, w, d, type, contour relatif ou null]) puis les murs ({w: [ax, ay, bx, by], k, t}) du niveau montré
    (select coalesce(jsonb_agg(p.v order by p.o), '[]'::jsonb) from (
       (select 0 as o, jsonb_build_array(public.num(data->>'x'), public.num(data->>'y'),
                                         public.num(data->>'w'), public.num(data->>'d'), data->>'type',
                                         case when jsonb_typeof(data->'poly') = 'array' then data->'poly' else null end) as v
          from live
         where live.house_id = mine.id and coll = 'rooms'
           and data->>'lvl' = (select lvl from shown where shown.house_id = mine.id)
         limit 120)
       union all
       (select 1 as o, jsonb_build_object(
                 'w', jsonb_build_array(public.num(data->'a'->>0), public.num(data->'a'->>1),
                                        public.num(data->'b'->>0), public.num(data->'b'->>1)),
                 'k', data->>'k', 't', public.num(data->>'t')) as v
          from live
         where live.house_id = mine.id and coll = 'walls'
           and data->>'lvl' = (select lvl from shown where shown.house_id = mine.id)
         limit 300)
     ) p),
    (select count(*)::int from pays, today where pays.house_id = mine.id and pays.d < today.d),
    (select coalesce(sum(m), 0) from pays, today where pays.house_id = mine.id and pays.d < today.d),
    (select count(*)::int from works, today where works.house_id = mine.id and st <> 'done' and fin < today.d),
    (select v from dues, today where dues.house_id = mine.id and dues.d >= today.d order by dues.d, dues.o, v->>'t', v->>'n' limit 1),
    mine.role = 'artisan'
  from mine
  order by 5 desc
$$;

revoke all on function public.house_summaries() from public, anon;
grant execute on function public.house_summaries() to authenticated;
revoke all on function public.maitre_oeuvre_guard(), public.copier_pour_artisan(), public.tache_artisan(jsonb, text), public.fiche_artisan(jsonb),
  public.artisan_task(uuid, text, text, jsonb, text), public.can_read_file(uuid, text) from public, anon, authenticated;
grant execute on function public.artisan_task(uuid, text, text, jsonb, text), public.can_read_file(uuid, text) to authenticated;

-- L'adresse de la nouvelle fonction est connue tout de suite du site.
notify pgrst, 'reload schema';
