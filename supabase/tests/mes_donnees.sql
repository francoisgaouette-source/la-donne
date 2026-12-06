-- Tests de mes_donnees (bloc annulé : rien ne reste dans la base). À lancer après la migration du même jour.
begin;
set local role postgres;
select set_config('essai.claims', coalesce((select json_build_object('sub', uid, 'role', 'authenticated')::text from public.liens order by at limit 1), '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}'), true),
       set_config('essai.v', coalesce((select uid::text from public.liens order by at limit 1), ''), true);
set local role authenticated;
do $$
declare d jsonb; ok boolean; v text := current_setting('essai.v');
begin
  -- 1. Sans jeton : refusé
  perform set_config('request.jwt.claims', '{}', true);
  begin perform public.mes_donnees('la-donne'); raise exception 'ECHEC : sans jeton, la fonction a répondu';
  exception when insufficient_privilege then null; end;
  -- 2. Un compte inconnu : rien
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ff","role":"authenticated","phone":"15550000000","email":"inconnu@example.invalid"}', true);
  d := public.mes_donnees('la-donne');
  select coalesce(bool_and(case jsonb_typeof(value) when 'array' then jsonb_array_length(value) = 0 when 'object' then false else true end), true) into ok from jsonb_each(d);
  if not ok then raise exception 'ECHEC : un compte inconnu reçoit des données'; end if;
  -- 3. Un vrai compte : seulement ses lignes, sans secret
  perform set_config('request.jwt.claims', current_setting('essai.claims'), true);
  d := public.mes_donnees('la-donne');
  if exists (select 1 from jsonb_array_elements(d -> 'mes_liens') e where e ->> 'uid' is distinct from v) then raise exception 'ECHEC : mes_liens d''un autre compte'; end if;
  if exists (select 1 from jsonb_array_elements(d -> 'groupes_dont_je_suis_proprietaire') e where e ->> 'owner' is distinct from v) then raise exception 'ECHEC : groupes_dont_je_suis_proprietaire d''un autre compte'; end if;
  if exists (select 1 from jsonb_array_elements(d -> 'jeux_que_j_ai_ajoutes') e where e ->> 'auteur' is distinct from v) then raise exception 'ECHEC : jeux_que_j_ai_ajoutes d''un autre compte'; end if;
  if v <> '' and jsonb_array_length(d -> 'mes_liens') = 0 then raise exception 'ECHEC : liens absents'; end if;
  if d::text ~ '"(endpoint|p256dh|auth|refresh_token|empreinte|token_hash|jeton|jeton_calendrier|code_courriel|courriel_code)":' then raise exception 'ECHEC : un secret est exporté'; end if;
  raise notice 'mes_donnees : 3 essais réussis';
end $$;
-- 4. anon ne peut pas l'appeler
set local role anon;
do $$ begin perform public.mes_donnees('la-donne'); raise exception 'ECHEC : anon a pu appeler';
exception when insufficient_privilege then null; end $$;
rollback;
