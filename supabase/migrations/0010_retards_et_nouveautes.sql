-- Ma Réno : « Mes maisons » dit ce qui est en retard, ce qui vient, et qui a changé quoi (audit passe 4, Q44 et Q63).
-- À exécuter après 0009_invitations_en_attente.sql : SQL Editor > New query > coller > Run. Peut être relancé.
-- Sans cette migration, l'application marche comme avant : les cartes ne montrent ni retards, ni échéance, ni nouveautés.

-- Lecture tolérante d'une date stockée en JSON (« 2026-12-23 ») : null si elle est vide ou impossible.
create or replace function public.jour(t text) returns date
language plpgsql immutable set search_path = '' as $$
begin
  if t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  return make_date(left(t, 4)::int, substr(t, 6, 2)::int, right(t, 2)::int);
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------- qui a créé chaque élément, et quand
-- Rien n'est inventé pour les éléments déjà là : leurs colonnes restent vides.
alter table public.docs add column if not exists created_at timestamptz;
alter table public.docs add column if not exists created_by uuid;

-- Horodatage et auteur imposés par le serveur.
create or replace function public.on_doc_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  return new;
end $$;

-- Ce que les autres membres ont fait dans une maison depuis une date, compté par personne et par sorte d'élément.
create or replace function public.house_news(h uuid, since timestamptz)
returns table (who text, coll text, added int, changed int, removed int)
language sql stable security definer set search_path = '' as $$
  with ch as (
    select d.coll, coalesce(d.created_at > since, false) as neuf, d.deleted, d.created_by, d.updated_by
    from public.docs d
    where d.house_id = h and d.updated_at > since and public.my_role(h) is not null
  ),
  acts as (
    select created_by as u, coll, 'a' as k from ch where neuf and not deleted
    union all
    select updated_by, coll, case when deleted then 'r' else 'c' end from ch where not neuf
  )
  select max(coalesce(nullif(btrim(p.raw_user_meta_data->>'name'), ''), m.email)), acts.coll,
         count(*) filter (where k = 'a')::int, count(*) filter (where k = 'c')::int, count(*) filter (where k = 'r')::int
  from acts
  left join public.members m on m.house_id = h and m.user_id = acts.u -- une personne partie n'est plus nommée
  left join auth.users p on p.id = m.user_id
  where acts.u is not null and acts.u <> auth.uid()
  group by acts.u, acts.coll
$$;

-- ---------------------------------------------------------------- résumé des maisons
-- De nouvelles colonnes : la fonction doit être supprimée puis recréée. L'ancienne application ignore ces colonnes.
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
revoke all on function public.house_news(uuid, timestamptz), public.jour(text) from public, anon;
grant execute on function public.house_news(uuid, timestamptz), public.jour(text) to authenticated;
