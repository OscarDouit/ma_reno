-- Ma Réno : retour en arrière de 0011_roles_et_montants.sql. À exécuter seulement pour annuler cette migration.
-- SQL Editor > New query > coller > Run. Peut être relancé.
--
-- Effets : la base envoie à nouveau tous les montants aux artisans (l'application continue de les cacher à l'écran), et les
-- maîtres d'œuvre deviennent lecteurs. Aucune tâche, aucun paiement et aucun lien entre un membre et ses tâches n'est perdu.

drop trigger if exists copier_pour_artisan on public.docs;
drop trigger if exists copier_pour_artisan_suppr on public.docs;
drop trigger if exists maitre_oeuvre_guard on public.docs;

create or replace function public.can_write(h uuid, c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role in ('proprietaire', 'coproprietaire') or (role = 'artisan' and c = 'tasks')
       from public.members where house_id = h and user_id = auth.uid()),
    false)
$$;

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (public.my_role(house_id) is not null);
drop policy if exists assets_read on storage.objects;
create policy assets_read on storage.objects for select to authenticated
  using (bucket_id = 'assets' and public.my_role(((storage.foldername(name))[1])::uuid) is not null);
drop policy if exists assets_write on storage.objects;
create policy assets_write on storage.objects for insert to authenticated
  with check (bucket_id = 'assets'
    and public.my_role(((storage.foldername(name))[1])::uuid) in ('proprietaire', 'coproprietaire'));

drop function if exists public.house_summaries();
create function public.house_summaries()
returns table (
  id uuid, name text, role text, created_at timestamptz, updated_at timestamptz,
  owner_email text, members int, levels int, rooms int, area numeric,
  tasks int, tasks_done int, tasks_doing int, budget numeric, spent numeric, plan jsonb,
  late_pays int, late_amount numeric, late_tasks int, next jsonb
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select h.id, h.name, h.created_at, m.role
    from public.houses h join public.members m on m.house_id = h.id
    where m.user_id = auth.uid()
  ),
  live as (
    select d.house_id, d.coll, d.id, d.data, d.updated_at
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
    (select v from dues, today where dues.house_id = mine.id and dues.d >= today.d order by dues.d, dues.o, v->>'t', v->>'n' limit 1)
  from mine
  order by 5 desc
$$;

revoke all on function public.house_summaries() from public, anon;
grant execute on function public.house_summaries() to authenticated;

drop function if exists public.artisan_task(uuid, text, text, jsonb, text);
drop function if exists public.can_read_file(uuid, text);
drop function if exists public.copier_pour_artisan();
drop function if exists public.maitre_oeuvre_guard();
drop table if exists public.docs_artisan;
drop function if exists public.tache_artisan(jsonb, text);
drop function if exists public.fiche_artisan(jsonb);

update public.members set role = 'lecteur' where role = 'maitre_oeuvre';
delete from public.invites where role = 'maitre_oeuvre';
update public.pending_members set role = 'lecteur' where role = 'maitre_oeuvre';
alter table public.members drop constraint if exists members_role_check;
alter table public.members add constraint members_role_check check (role in ('proprietaire', 'coproprietaire', 'artisan', 'lecteur'));
alter table public.invites drop constraint if exists invites_role_check;
alter table public.invites add constraint invites_role_check check (role in ('coproprietaire', 'artisan', 'lecteur'));
alter table public.pending_members drop constraint if exists pending_members_role_check;
alter table public.pending_members add constraint pending_members_role_check check (role in ('coproprietaire', 'artisan', 'lecteur'));

notify pgrst, 'reload schema';
