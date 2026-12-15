-- Ma Réno : les murs apparaissent sur la miniature des maisons, dans « Mes maisons ».
-- À exécuter après 0003_murs.sql : SQL Editor > New query > coller > Run. Peut être relancé.

-- Résumé de chaque maison dont je suis membre : de quoi dessiner une carte sans charger toute la maison.
create or replace function public.house_summaries()
returns table (
  id uuid, name text, role text, created_at timestamptz, updated_at timestamptz,
  owner_email text, members int, levels int, rooms int, area numeric,
  tasks int, tasks_done int, tasks_doing int, budget numeric, spent numeric, plan jsonb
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
  )
  select
    mine.id, mine.name, mine.role, mine.created_at,
    coalesce((select max(updated_at) from live where live.house_id = mine.id), mine.created_at),
    (select o.email from public.members o where o.house_id = mine.id and o.role = 'proprietaire' order by o.joined_at limit 1),
    (select count(*)::int from public.members x where x.house_id = mine.id),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'levels'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'rooms' and data->>'type' is distinct from 'exterieur'),
    (select round(coalesce(sum(public.num(data->>'w') * public.num(data->>'d')), 0), 1)
       from live where live.house_id = mine.id and coll = 'rooms' and data->>'type' is distinct from 'exterieur'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks' and data->>'st' = 'done'),
    (select count(*)::int from live where live.house_id = mine.id and coll = 'tasks' and data->>'st' = 'doing'),
    (select coalesce(sum(public.num(data->>'b')), 0) from live where live.house_id = mine.id and coll = 'tasks'),
    (select coalesce(sum(public.num(data->>'s')), 0) from live where live.house_id = mine.id and coll = 'tasks'),
    -- miniature : les pièces ([x, y, w, d, type]) puis les murs ({w: [ax, ay, bx, by], k, t}) du niveau montré
    (select coalesce(jsonb_agg(p.v order by p.o), '[]'::jsonb) from (
       (select 0 as o, jsonb_build_array(public.num(data->>'x'), public.num(data->>'y'),
                                         public.num(data->>'w'), public.num(data->>'d'), data->>'type') as v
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
     ) p)
  from mine
  order by 5 desc
$$;

revoke all on function public.house_summaries() from public, anon;
grant execute on function public.house_summaries() to authenticated;
