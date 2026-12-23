-- Rôle Artisan tenu par le serveur, pas seulement par l'interface (audit UX, 3e passe, P8).
-- La carte du rôle promet : « met à jour l'avancement des tâches et note ses dépenses ; ne modifie ni le plan
-- ni le budget prévu ». Jusqu'ici, can_write laissait l'artisan réécrire toute la collection « tasks »
-- (budget, devis, dates, échéancier). Ce déclencheur n'accepte de sa part que :
--   - le statut de la tâche (st) et le montant payé recalculé (s) ;
--   - les paiements (pay) : en ajouter un déjà payé (une dépense), ou marquer payé un paiement prévu ;
--     il ne peut ni supprimer un paiement, ni modifier un paiement déjà payé, ni changer le nom ou la date prévue.
-- Il ne peut ni créer ni supprimer une tâche. Propriétaires et co-propriétaires ne sont pas concernés.
-- À exécuter dans Supabase › SQL Editor, comme les migrations précédentes.

create or replace function public.artisan_task_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb; n jsonb; p jsonb; q jsonb;
begin
  if new.coll <> 'tasks' or public.my_role(new.house_id) is distinct from 'artisan' then
    return new;
  end if;
  -- un « upsert » passe d'abord par INSERT : si la ligne existe, c'est la mise à jour qui sera contrôlée
  if tg_op = 'INSERT' then
    if exists (select 1 from public.docs d where d.house_id = new.house_id and d.coll = new.coll and d.id = new.id) then
      return new;
    end if;
    raise exception 'Un artisan ne peut ni créer ni supprimer une tâche' using errcode = '42501';
  end if;
  if old.deleted or new.deleted or old.data is null or new.data is null then
    raise exception 'Un artisan ne peut ni créer ni supprimer une tâche' using errcode = '42501';
  end if;
  -- tout sauf st, s et pay doit rester identique
  if (old.data - 'st' - 's' - 'pay') is distinct from (new.data - 'st' - 's' - 'pay') then
    raise exception 'Un artisan ne modifie que l''avancement et les dépenses d''une tâche' using errcode = '42501';
  end if;
  o := coalesce(old.data -> 'pay', '[]'::jsonb);
  n := coalesce(new.data -> 'pay', '[]'::jsonb);
  -- chaque paiement existant est conservé ; s'il change, c'est seulement pour passer de « prévu » à « payé »
  for p in select * from jsonb_array_elements(o) loop
    select x into q from jsonb_array_elements(n) x where x ->> 'id' = p ->> 'id';
    if q is null then
      raise exception 'Un artisan ne peut pas supprimer un paiement' using errcode = '42501';
    end if;
    if q is distinct from p then
      if coalesce((p ->> 'p')::boolean, false) or not coalesce((q ->> 'p')::boolean, false)
         or (q ->> 'n') is distinct from (p ->> 'n') or (q ->> 'd') is distinct from (p ->> 'd') then
        raise exception 'Un artisan peut seulement marquer payé un paiement prévu' using errcode = '42501';
      end if;
    end if;
  end loop;
  -- les nouveaux paiements sont des dépenses déjà réglées
  for q in select * from jsonb_array_elements(n) loop
    if not exists (select 1 from jsonb_array_elements(o) x where x ->> 'id' = q ->> 'id')
       and not coalesce((q ->> 'p')::boolean, false) then
      raise exception 'Un artisan ne peut pas prévoir un paiement' using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists artisan_task_guard on public.docs;
create trigger artisan_task_guard before insert or update on public.docs
  for each row execute function public.artisan_task_guard();
