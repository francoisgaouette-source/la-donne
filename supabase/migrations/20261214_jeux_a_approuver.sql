-- Jeux ajoutés par les joueurs : « à approuver » avant d'être montrés à tous (correction demandée le 14 décembre 2026,
-- feuille de route de La Donne, « Approuver une règle trouvée sur le web avant de l'afficher »).
-- Avant : un jeu ajouté par n'importe quel joueur connecté (règles copiées du web, inventées…) était lu par tout le monde.
-- Après : seuls l'auteur et l'équipe (table admins, est_admin) voient un jeu « a_approuver »; l'équipe l'approuve dans l'app.
-- Un jeu écrit ou modifié par l'équipe est approuvé d'office; un jeu modifié par son auteur repasse « à approuver ».
-- La base n'avait aucun jeu au 14 décembre 2026 (remise à zéro du 12 décembre) : rien à reprendre.

alter table public.jeux add column if not exists statut text not null default 'a_approuver'
  check (statut in ('a_approuver', 'approuve'));

-- Le statut ne se choisit pas depuis l'app : le déclencheur le fixe selon qui écrit.
create or replace function public.proteger_jeu()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'INSERT' then new.auteur := public.moi(); new.cree := now(); end if;
  if tg_op = 'UPDATE' then new.auteur := old.auteur; new.cree := old.cree; end if;
  new.maj := now();
  if octet_length(new.data::text) > 60000 then raise exception 'Fiche trop longue.'; end if;
  -- L'équipe garde le statut demandé (approuver, ou renvoyer à approuver); tout autre auteur repasse « à approuver ».
  if not coalesce(public.est_admin(), false) then new.statut := 'a_approuver';
  elsif tg_op = 'INSERT' then new.statut := 'approuve'; end if;
  return new;
end $function$;

-- Lecture : les jeux approuvés pour tous; un jeu à approuver, seulement pour son auteur et l'équipe.
-- (Deux règles : le rôle anon n'a pas le droit d'appeler est_admin.)
drop policy if exists lire on public.jeux;
create policy lire on public.jeux for select to anon using (statut = 'approuve');
create policy lire_connecte on public.jeux for select to authenticated
  using (statut = 'approuve' or auteur = public.moi() or public.est_admin());
