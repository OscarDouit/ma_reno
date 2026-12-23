-- Ma Réno : invitations gardées pour une adresse qui n'a pas encore de compte (audit passe 4, Q41).
-- À exécuter après 0008_artisan.sql : SQL Editor > New query > coller > Run. Peut être relancé.
--
-- Partager une maison avec une adresse sans compte ne servait à rien : il fallait partager à nouveau une fois le
-- compte ouvert. L'invitation est maintenant gardée ici, puis la personne devient membre toute seule dès que son
-- compte est ouvert ET son adresse vérifiée (lien reçu par e-mail). Une adresse non vérifiée ne donne aucun accès.
-- Sans cette migration, l'application marche comme avant : il faut partager à nouveau.

create table if not exists public.pending_members (
  house_id    uuid not null references public.houses (id) on delete cascade,
  email       text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  role        text not null check (role in ('coproprietaire', 'artisan', 'lecteur')),
  invited_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '90 days',
  primary key (house_id, email)
);
create index if not exists pending_members_email_idx on public.pending_members (email);

-- Seule la fonction serveur api/share.ts écrit ici, après avoir vérifié les droits de la personne qui partage.
-- Propriétaires et co-propriétaires voient les invitations de leur maison et peuvent les annuler.
revoke all on public.pending_members from public, anon, authenticated;
grant select, delete on public.pending_members to authenticated;
grant select, insert, update, delete on public.pending_members to service_role;
alter table public.pending_members enable row level security;
drop policy if exists pending_read on public.pending_members;
create policy pending_read on public.pending_members for select to authenticated
  using (public.my_role(house_id) in ('proprietaire', 'coproprietaire'));
drop policy if exists pending_delete on public.pending_members;
create policy pending_delete on public.pending_members for delete to authenticated
  using (public.my_role(house_id) in ('proprietaire', 'coproprietaire'));

-- Compte ouvert et adresse vérifiée : les invitations de cette adresse deviennent des accès.
-- Celle d'une personne qui n'a plus le droit de partager (partie, rétrogradée) ne donne rien.
create or replace function public.activate_pending_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.email_confirmed_at is null then return null; end if;
  begin
    insert into public.members (house_id, user_id, role, email)
    select p.house_id, new.id, p.role, p.email
      from public.pending_members p
      join public.members i on i.house_id = p.house_id and i.user_id = p.invited_by
     where p.email = lower(btrim(new.email)) and p.expires_at > now()
       and (i.role = 'proprietaire' or (i.role = 'coproprietaire' and p.role <> 'coproprietaire'))
    on conflict (house_id, user_id) do nothing; -- on ne rétrograde pas un membre existant
    delete from public.pending_members where email = lower(btrim(new.email));
  exception when others then
    raise warning 'invitations en attente : %', sqlerrm; -- ne jamais empêcher l'ouverture d'un compte
  end;
  return null;
end $$;
revoke all on function public.activate_pending_members() from public, anon, authenticated;

-- Supabase laisse créer un déclencheur sur auth.users, mais pas toujours le supprimer : créé seulement s'il manque.
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'activate_pending_members' and tgrelid = 'auth.users'::regclass) then
    create trigger activate_pending_members after insert or update of email, email_confirmed_at on auth.users
      for each row execute function public.activate_pending_members();
  end if;
end $$;
