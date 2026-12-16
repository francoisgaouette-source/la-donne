-- Le départ dans une app vide (bêta de La Donne) : SEULEMENT dans la base d'essai « La Donne bêta » (yeunemayvjikivhykzjg).
-- Après les missions, l'enveloppe commune appelle monde.vierge : le testeur repart comme un nouvel utilisateur, sans la gang fournie
-- (décision de Francois du 13 décembre 2026, pour tous les bêtas). Ce qu'il crée ensuite pourra être transféré dans la vraie app.
-- beta_vierges retient qu'il a quitté le monde d'essai : beta_accueillir ne le recrée plus. « Recommencer à neuf » (pastille) l'y ramène.
create table if not exists public.beta_vierges (uid text primary key, le timestamptz not null default now());
alter table public.beta_vierges enable row level security;   -- aucune règle : seules les fonctions ci-dessous y touchent
revoke all on public.beta_vierges from public, anon, authenticated;

create or replace function public.beta_vider()
returns jsonb language plpgsql security definer set search_path = public as $$
declare u text := public.moi();
begin
  if u is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  delete from groupes where owner in (select id from joueurs where acct = u);
  delete from liens where uid = u;
  delete from jeux where auteur = u;
  delete from jeux_proposes where propose_uid = u;
  insert into beta_vierges (uid) values (u) on conflict (uid) do update set le = now();
  return jsonb_build_object('ok', true);
end $$;

-- Le monde d'essai n'est plus recréé à celui qui en est parti (même fonction que 20261214_monde_essai.sql, une ligne de plus)
create or replace function public.beta_accueillir(p_prenom text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u text := public.moi(); tel text := public.mon_numero();
  cle text; g text; moi_id text; prenom text; amis text[] := array['Julie', 'Marc', 'Chantal', 'Simon', 'Sylvie'];
  i int; a text; d1 text; d2 text; rep jsonb := '{}'::jsonb;
begin
  if u is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  if exists (select 1 from liens where uid = u) then return jsonb_build_object('nouveau', false); end if;
  if exists (select 1 from beta_vierges where uid = u) then return jsonb_build_object('nouveau', false, 'vierge', true); end if;
  prenom := coalesce(nullif(split_part(trim(coalesce(p_prenom, '')), ' ', 1), ''), 'Toi');
  prenom := left(prenom, 40);
  cle := left(md5(u || clock_timestamp()::text), 10);
  g := 'g-beta-' || cle; moi_id := 'p-beta-' || cle || '-0';
  insert into groupes (id, owner, data) values (g, moi_id, jsonb_build_object('nom', 'La gang de ' || prenom, 'beta', true));
  insert into joueurs (id, group_id, acct, data) values (moi_id, g, u, jsonb_build_object('nom', prenom));
  insert into liens (uid, player_id, group_id) values (u, moi_id, g);
  if tel <> '' then insert into telephones (player_id, group_id, phone, e164) values (moi_id, g, right(tel, 10), tel); end if;
  for i in 1..array_length(amis, 1) loop
    a := 'p-beta-' || cle || '-' || i;
    insert into joueurs (id, group_id, acct, data) values (a, g, '', jsonb_build_object('nom', amis[i], 'exemple', true));
    insert into telephones (player_id, group_id, phone, e164) values (a, g, '514555010' || i, '+1514555010' || i);
  end loop;
  -- La soirée : le vendredi et le samedi qui suivent (au moins 3 jours plus loin), 19 h 30
  d1 := to_char((current_date + 3 + ((5 - extract(isodow from current_date + 3)::int + 7) % 7)), 'YYYY-MM-DD') || 'T19:30';
  d2 := to_char((current_date + 3 + ((5 - extract(isodow from current_date + 3)::int + 7) % 7) + 1), 'YYYY-MM-DD') || 'T19:30';
  rep := jsonb_build_object(
    'rep_' || moi_id, jsonb_build_object(d1, 'oui', d2, 'oui'),
    'rep_p-beta-' || cle || '-1', jsonb_build_object(d1, 'oui', d2, 'non'),
    'rep_p-beta-' || cle || '-2', jsonb_build_object(d1, 'oui', d2, 'oui'),
    'rep_p-beta-' || cle || '-3', jsonb_build_object(d1, 'pe', d2, 'oui'));
  insert into soirees (id, group_id, data) values ('s-beta-' || cle, g, jsonb_build_object(
    'titre', 'Soirée de cartes', 'lieu', 'Chez ' || prenom, 'dates', jsonb_build_array(d1, d2), 'jeux', jsonb_build_array('dame-de-pique', 'uno', 'rami'),
    'places', 8, 'note', 'Apportez vos grignotines !', 'par', moi_id, 'cree', now(), 'fixee', null, 'annulee', false) || rep);
  return jsonb_build_object('nouveau', true, 'groupe', g);
end $$;

-- Recommencer à neuf : retour au monde d'essai (la page recrée la gang fournie)
create or replace function public.beta_recommencer()
returns jsonb language plpgsql security definer set search_path = public as $$
declare u text := public.moi();
begin
  if u is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  delete from groupes where owner in (select id from joueurs where acct = u);
  delete from liens where uid = u;
  delete from jeux where auteur = u;
  delete from jeux_proposes where propose_uid = u;
  delete from beta_vierges where uid = u;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.beta_vider() from public, anon;
grant execute on function public.beta_vider() to authenticated;
