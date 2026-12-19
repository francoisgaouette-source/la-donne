-- Le classement des jeux (Francois, 16 décembre 2026) : chacun donne une cote de 1 à 5 aux jeux.
-- Trois classements : mes jeux (mes cotes), ma gang (les cotes des membres de mon groupe), tout le monde (la moyenne de tous).
-- Appliqué d'abord à la base d'essai (bêta). À appliquer à la vraie base avant de fusionner beta dans main.
-- qui : le compte (uid) de la personne. Dans le monde d'essai du bêta, les amis fictifs n'ont pas de compte : leur qui est leur id de joueur.
create table if not exists public.cotes (
  qui text not null,
  jeu text not null check (char_length(jeu) between 1 and 80),
  note smallint not null check (note between 1 and 5),
  maj timestamptz not null default now(),
  primary key (qui, jeu)
);
alter table public.cotes enable row level security;
revoke all on public.cotes from anon;
-- Chacun lit ses propres cotes ; les écritures passent par coter()
drop policy if exists lire_les_miennes on public.cotes;
create policy lire_les_miennes on public.cotes for select to authenticated using (qui = public.moi());

-- Donner (1 à 5) ou retirer (null) sa cote d'un jeu
create or replace function public.coter(p_jeu text, p_note int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u text := public.moi();
begin
  if u is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  if p_note is null then delete from cotes where qui = u and jeu = p_jeu; return jsonb_build_object('ok', true); end if;
  if p_note < 1 or p_note > 5 then raise exception 'note_invalide' using errcode = '22023'; end if;
  insert into cotes (qui, jeu, note) values (u, p_jeu, p_note)
    on conflict (qui, jeu) do update set note = excluded.note, maj = now();
  return jsonb_build_object('ok', true);
end $$;

-- Ma gang : la moyenne des membres du groupe, avec leurs prénoms (seulement pour un membre du groupe)
create or replace function public.classement_groupe(p_group text)
returns table (jeu text, moyenne numeric, n int, noms text[])
language sql stable security definer set search_path = public as $$
  select c.jeu, round(avg(c.note)::numeric, 1), count(*)::int, array_agg(case when j.acct <> '' and j.acct = public.moi() then 'toi' else coalesce(j.data->>'nom', '') end order by c.note desc)
  from joueurs j join cotes c on c.qui = case when coalesce(j.acct, '') <> '' then j.acct else j.id end
  where j.group_id = p_group and public.dans_groupe(p_group)
  group by c.jeu
  order by (count(*) >= 2) desc, 2 desc, 3 desc   -- un jeu coté par une seule personne passe après les autres (Francois, 19 décembre)
$$;

-- Tout le monde : la moyenne de toutes les vraies cotes (jamais les amis fictifs du bêta), sans aucun nom
create or replace function public.classement_tous()
returns table (jeu text, moyenne numeric, n int)
language sql stable security definer set search_path = public as $$
  select jeu, round(avg(note)::numeric, 1), count(*)::int
  from cotes
  where qui not like 'p-beta-%'
  group by jeu
  order by 2 desc, 3 desc
$$;

revoke all on function public.coter(text, int), public.classement_groupe(text), public.classement_tous() from public, anon;
grant execute on function public.coter(text, int), public.classement_groupe(text), public.classement_tous() to authenticated;
