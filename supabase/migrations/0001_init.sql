-- Ma Réno : schéma initial (comptes, maisons partagées, données, fichiers).
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run.
-- Le script peut être relancé sans risque.
--
-- Rôles dans une maison :
--   proprietaire     : tout, y compris gérer les membres et supprimer la maison
--   coproprietaire   : modifie tout, invite des personnes
--   artisan          : consulte tout, modifie les tâches (planning)
--   lecteur          : consulte seulement

-- ---------------------------------------------------------------- tables
create table if not exists public.houses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Ma maison' check (char_length(name) between 1 and 80),
  created_by  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  house_id    uuid not null references public.houses (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null check (role in ('proprietaire', 'coproprietaire', 'artisan', 'lecteur')),
  email       text,
  joined_at   timestamptz not null default now(),
  primary key (house_id, user_id)
);
create index if not exists members_user_idx on public.members (user_id);

-- Un document = un élément de la maison (pièce, tâche, prise, tuyau…), au format JSON.
-- Une suppression met deleted à vrai : la synchronisation temps réel reste ainsi filtrée par maison.
create table if not exists public.docs (
  house_id    uuid not null references public.houses (id) on delete cascade,
  coll        text not null check (coll in ('levels', 'rooms', 'tasks', 'openings', 'elec', 'circuits', 'plomb', 'meta')),
  id          text not null check (char_length(id) between 1 and 80),
  data        jsonb,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid(),
  client      text,
  primary key (house_id, coll, id),
  check (pg_column_size(data) < 400000)
);

create table if not exists public.invites (
  code        text primary key default replace(gen_random_uuid()::text, '-', ''),
  house_id    uuid not null references public.houses (id) on delete cascade,
  role        text not null check (role in ('coproprietaire', 'artisan', 'lecteur')),
  created_by  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days'
);

-- ---------------------------------------------------------------- fonctions d'accès
-- security definer : lit members sans repasser par ses propres règles (évite la récursion).
create or replace function public.my_role(h uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.members where house_id = h and user_id = auth.uid()
$$;

create or replace function public.can_write(h uuid, c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role in ('proprietaire', 'coproprietaire') or (role = 'artisan' and c = 'tasks')
       from public.members where house_id = h and user_id = auth.uid()),
    false)
$$;

-- Le créateur d'une maison en devient propriétaire.
create or replace function public.on_house_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (house_id, user_id, role, email)
  values (new.id, new.created_by, 'proprietaire', (select email from auth.users where id = new.created_by));
  return new;
end $$;
drop trigger if exists house_created on public.houses;
create trigger house_created after insert on public.houses
  for each row execute function public.on_house_created();

-- Horodatage et auteur imposés par le serveur.
create or replace function public.on_doc_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists doc_write on public.docs;
create trigger doc_write before insert or update on public.docs
  for each row execute function public.on_doc_write();

-- Rejoindre une maison avec un code d'invitation.
create or replace function public.join_house(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invites;
begin
  if auth.uid() is null then raise exception 'connexion requise' using errcode = '42501'; end if;
  select * into inv from public.invites where code = invite_code and expires_at > now();
  if not found then raise exception 'invitation invalide ou expirée' using errcode = 'P0002'; end if;
  insert into public.members (house_id, user_id, role, email)
  values (inv.house_id, auth.uid(), inv.role, (select email from auth.users where id = auth.uid()))
  on conflict (house_id, user_id) do nothing; -- on ne rétrograde pas un membre existant
  return inv.house_id;
end $$;

-- Nom de la maison visible avant d'accepter une invitation.
create or replace function public.invite_info(invite_code text) returns table (house_name text, role text)
language sql stable security definer set search_path = '' as $$
  select h.name, i.role from public.invites i join public.houses h on h.id = i.house_id
  where i.code = invite_code and i.expires_at > now()
$$;

-- Quitter une maison (le dernier propriétaire ne peut pas partir : il supprime la maison).
create or replace function public.leave_house(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role(h) = 'proprietaire'
     and (select count(*) from public.members where house_id = h and role = 'proprietaire') = 1 then
    raise exception 'dernier propriétaire' using errcode = '42501';
  end if;
  delete from public.members where house_id = h and user_id = auth.uid();
end $$;

-- ---------------------------------------------------------------- droits
-- Pas d'attribution automatique (réglage choisi dans Supabase) : on donne explicitement le minimum.
revoke all on public.houses, public.members, public.docs, public.invites from anon, authenticated;
grant select, insert, update, delete on public.houses to authenticated;
grant select, update, delete on public.members to authenticated;
grant select, insert, update on public.docs to authenticated;
grant select, insert, delete on public.invites to authenticated;
revoke all on function public.my_role(uuid), public.can_write(uuid, text), public.join_house(text),
  public.invite_info(text), public.leave_house(uuid), public.on_house_created(), public.on_doc_write() from public, anon;
grant execute on function public.my_role(uuid), public.can_write(uuid, text), public.join_house(text),
  public.invite_info(text), public.leave_house(uuid) to authenticated;

alter table public.houses  enable row level security;
alter table public.members enable row level security;
alter table public.docs    enable row level security;
alter table public.invites enable row level security;

drop policy if exists houses_read on public.houses;
create policy houses_read on public.houses for select to authenticated
  using (public.my_role(id) is not null or created_by = (select auth.uid()));
drop policy if exists houses_create on public.houses;
create policy houses_create on public.houses for insert to authenticated
  with check (created_by = (select auth.uid()));
drop policy if exists houses_rename on public.houses;
create policy houses_rename on public.houses for update to authenticated
  using (public.my_role(id) in ('proprietaire', 'coproprietaire'))
  with check (public.my_role(id) in ('proprietaire', 'coproprietaire'));
drop policy if exists houses_delete on public.houses;
create policy houses_delete on public.houses for delete to authenticated
  using (public.my_role(id) = 'proprietaire');

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (public.my_role(house_id) is not null);
drop policy if exists members_manage on public.members;
create policy members_manage on public.members for update to authenticated
  using (public.my_role(house_id) = 'proprietaire')
  with check (public.my_role(house_id) = 'proprietaire');
drop policy if exists members_remove on public.members;
create policy members_remove on public.members for delete to authenticated
  using (public.my_role(house_id) = 'proprietaire' and user_id <> (select auth.uid()));

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (public.my_role(house_id) is not null);
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated
  with check (public.can_write(house_id, coll));
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_write(house_id, coll))
  with check (public.can_write(house_id, coll));

drop policy if exists invites_read on public.invites;
create policy invites_read on public.invites for select to authenticated
  using (public.my_role(house_id) in ('proprietaire', 'coproprietaire'));
drop policy if exists invites_create on public.invites;
create policy invites_create on public.invites for insert to authenticated
  with check (created_by = (select auth.uid())
    and public.my_role(house_id) in ('proprietaire', 'coproprietaire')
    and (role <> 'coproprietaire' or public.my_role(house_id) = 'proprietaire'));
drop policy if exists invites_delete on public.invites;
create policy invites_delete on public.invites for delete to authenticated
  using (public.my_role(house_id) in ('proprietaire', 'coproprietaire'));

-- ---------------------------------------------------------------- temps réel
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- fichiers (plans importés, photos)
-- Rangés par maison : assets/<id maison>/<id fichier>
insert into storage.buckets (id, name, public, file_size_limit)
values ('assets', 'assets', false, 20971520)
on conflict (id) do nothing;

drop policy if exists assets_read on storage.objects;
create policy assets_read on storage.objects for select to authenticated
  using (bucket_id = 'assets' and public.my_role(((storage.foldername(name))[1])::uuid) is not null);
drop policy if exists assets_write on storage.objects;
create policy assets_write on storage.objects for insert to authenticated
  with check (bucket_id = 'assets'
    and public.my_role(((storage.foldername(name))[1])::uuid) in ('proprietaire', 'coproprietaire'));
drop policy if exists assets_delete on storage.objects;
create policy assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'assets'
    and public.my_role(((storage.foldername(name))[1])::uuid) in ('proprietaire', 'coproprietaire'));
