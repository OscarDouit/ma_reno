-- Accès des fonctions serveur (api/invite.ts, api/share.ts) aux tables, avec la clé secrète (rôle service_role).
-- 0001 a retiré tous les droits puis ne les a rendus qu'à « authenticated » : sans ces lignes, la clé secrète
-- ne lit ni n'écrit les membres (partage par e-mail refusé, nombre de maisons à 0 dans l'administration).
grant usage on schema public to service_role;
grant select, insert, update, delete on public.houses, public.members, public.docs, public.invites to service_role;
