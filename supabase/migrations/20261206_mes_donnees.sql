-- Mes données (Loi 25, compétence etabli-reglages, 6 décembre 2026) : tout ce que La Donne garde de la personne connectée, en un jsonb.
-- Appelée par les Réglages de l'app (reglages.js, bouton « Télécharger mes données ») et par compte.letabli.ai, avec le jeton du compte commun.
-- Seulement les lignes de la personne connectée (ou de son foyer / ses groupes, là où l'app les partage); jamais un jeton, une clé ou un secret.
-- Seulement les lignes de la personne : ses liens, ses fiches de joueur et leurs cellulaires, ses groupes, ses jeux.
create or replace function public.mes_donnees(p_app text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s text := nullif(auth.jwt() ->> 'sub', '');

begin
  if s is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  return jsonb_build_object(
    'mes_liens', coalesce((select jsonb_agg(to_jsonb(x)) from public.liens x where x.uid::text = s), '[]'),
    'mes_fiches_joueur', coalesce((select jsonb_agg(to_jsonb(x)) from public.joueurs x where x.id in (select l.player_id from public.liens l where l.uid::text = s)), '[]'),
    'mes_telephones', coalesce((select jsonb_agg(to_jsonb(x)) from public.telephones x where x.player_id in (select l.player_id from public.liens l where l.uid::text = s)), '[]'),
    'groupes_dont_je_suis_proprietaire', coalesce((select jsonb_agg(to_jsonb(x)) from public.groupes x where x.owner::text = s), '[]'),
    'jeux_que_j_ai_ajoutes', coalesce((select jsonb_agg(to_jsonb(x)) from public.jeux x where x.auteur::text = s), '[]'),
    'jeux_que_j_ai_proposes', coalesce((select jsonb_agg(to_jsonb(x)) from public.jeux_proposes x where x.propose_uid::text = s), '[]'));
end $$;
revoke all on function public.mes_donnees(text) from public, anon;
grant execute on function public.mes_donnees(text) to authenticated;
