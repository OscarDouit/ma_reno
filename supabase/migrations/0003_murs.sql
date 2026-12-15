-- Ma Réno : murs tracés trait par trait (cloisons et murs porteurs).
-- À exécuter après 0001_init.sql : SQL Editor > New query > coller > Run. Peut être relancé.
-- Ajoute la collection « walls » à la liste des collections acceptées par la table docs.

do $$
declare c text;
begin
  -- on retire l'ancienne contrainte sur la colonne coll, quel que soit son nom
  for c in
    select con.conname
    from pg_constraint con
    join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
    where con.conrelid = 'public.docs'::regclass and con.contype = 'c' and att.attname = 'coll'
      and array_length(con.conkey, 1) = 1
  loop
    execute format('alter table public.docs drop constraint %I', c);
  end loop;
end $$;

alter table public.docs add constraint docs_coll_check
  check (coll in ('levels', 'rooms', 'tasks', 'openings', 'elec', 'circuits', 'plomb', 'walls', 'meta'));
