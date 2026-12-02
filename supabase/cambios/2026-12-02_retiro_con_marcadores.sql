-- 2-dic-2026: «Me retiro» funciona también con 3 o 4 jugadores y con golpes ya anotados,
-- y el administrador puede retirar a un jugador (retirar_jugador_admin).
-- Antes: la protección rounds_proteger() bloqueaba cambiar la lista de jugadores si ya había marcadores.
-- Ahora: la protección deja pasar solo cuando la retirada lo avisa (acgolf.retiro = on, dentro de la misma operación).
do $m$
declare d text; o text;
begin
  d := pg_get_functiondef('public.rounds_proteger()'::regprocedure);
  o := d;
  d := replace(d, 'for v in select distinct grupo from marcadores where round_code = old.code loop',
    $q$for v in select distinct grupo from marcadores where round_code = old.code and coalesce(current_setting('acgolf.retiro', true), '') <> 'on' loop$q$);
  if d = o then raise exception 'no se pudo parchear rounds_proteger'; end if;
  execute d;

  d := pg_get_functiondef('public.me_retiro(text,integer)'::regprocedure);
  d := replace(d, 'FUNCTION public.me_retiro(p_code text, p_grupo integer)', 'FUNCTION public.me_retiro_idx(p_code text, p_grupo integer, p_yo integer)');
  d := replace(d, 'n int; yo int := null; i int; k int;', 'n int; yo int := p_yo; i int; k int;');
  d := regexp_replace(d, 'select player_name into nombre.*?No juegas en este grupo''; end if;', $q$if yo is null or yo < 0 or yo >= n then raise exception 'No existe ese jugador en la partida'; end if;$q$, 's');
  d := replace(d, 'update rounds set match_groups = jsonb_set', $q$perform set_config('acgolf.retiro', 'on', true);
  update rounds set match_groups = jsonb_set$q$);
  d := replace(d, 'return jsonb_build_object(''quedan''', $q$perform set_config('acgolf.retiro', 'off', true);
  return jsonb_build_object('quedan'$q$);
  if position('p_yo' in d) = 0 or position('acgolf.retiro' in d) = 0 or position('No juegas en este grupo' in d) > 0 then raise exception 'no se pudo crear me_retiro_idx'; end if;
  execute d;
  revoke all on function public.me_retiro_idx(text,integer,integer) from public, anon, authenticated;
end $m$;

create or replace function public.me_retiro(p_code text, p_grupo integer) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare r rounds%rowtype; g jsonb; modo text; nombre text; n int; yo int := null; i int;
begin
  select * into r from rounds where code = p_code;
  if not found then raise exception 'No existe esta partida'; end if;
  if not es_partida_liga(p_code) then raise exception 'Solo en partidas con marcadores'; end if;
  g := r.match_groups -> p_grupo;
  n := jsonb_array_length(coalesce(g->'players','[]'::jsonb));
  modo := coalesce(g->>'modo','individual');
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null then raise exception 'No te reconozco como jugador de esta partida'; end if;
  for i in 0..n-1 loop
    if (modo = 'foursome' and position(nombre in (g->'players'->>i)) > 0) or (modo <> 'foursome' and (g->'players'->>i) = nombre) then yo := i; exit; end if;
  end loop;
  if yo is null then raise exception 'No juegas en este grupo'; end if;
  return me_retiro_idx(p_code, p_grupo, yo);
end $f$;

create or replace function public.retirar_jugador_admin(p_code text, p_grupo integer, p_idx integer) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
begin
  if not exists (select 1 from rounds r join miembros m on m.grupo_id = r.grupo_id and m.user_id = auth.uid() and m.es_admin where r.code = p_code) then
    raise exception 'Solo el administrador puede retirar a un jugador';
  end if;
  return me_retiro_idx(p_code, p_grupo, p_idx);
end $f$;
grant execute on function public.me_retiro(text,integer) to authenticated;
grant execute on function public.retirar_jugador_admin(text,integer,integer) to authenticated;
