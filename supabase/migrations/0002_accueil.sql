-- Ma Réno : page d'accueil « Mes maisons ».
-- À exécuter après 0001_init.sql : SQL Editor > New query > coller > Run. Peut être relancé.

-- Lecture tolérante d'un nombre stocké en JSON (texte vide ou invalide -> 0).
create or replace function public.num(t text) returns numeric
language sql immutable set search_path = '' as $$
  select case when t ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then t::numeric else 0 end
$$;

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
    (select coalesce(jsonb_agg(jsonb_build_array(public.num(r.data->>'x'), public.num(r.data->>'y'),
                                                 public.num(r.data->>'w'), public.num(r.data->>'d'), r.data->>'type')), '[]'::jsonb)
       from (select data from live
             where live.house_id = mine.id and coll = 'rooms'
               and data->>'lvl' = (select lvl from shown where shown.house_id = mine.id)
             limit 120) r)
  from mine
  order by 5 desc
$$;

-- Renommer une maison : nom de la liste et nom affiché dans l'app, ensemble.
create or replace function public.rename_house(h uuid, new_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare n text := left(btrim(new_name), 80);
begin
  if coalesce(public.my_role(h), '') not in ('proprietaire', 'coproprietaire') then
    raise exception 'droits insuffisants' using errcode = '42501';
  end if;
  if n = '' then raise exception 'nom vide' using errcode = '22023'; end if;
  update public.houses set name = n where id = h;
  update public.docs set data = jsonb_set(coalesce(data, '{}'::jsonb), '{name}', to_jsonb(n)), client = null
    where house_id = h and coll = 'meta' and id = 'house';
  if not found then
    insert into public.docs (house_id, coll, id, data) values (h, 'meta', 'house', jsonb_build_object('name', n));
  end if;
end $$;

revoke all on function public.house_summaries(), public.num(text), public.rename_house(uuid, text) from public, anon;
grant execute on function public.house_summaries(), public.num(text), public.rename_house(uuid, text) to authenticated;
