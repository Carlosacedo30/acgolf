-- 26-dic-2026 (Carlos): liga y partidas con marcadores sin depender del administrador. Aplicado en pruebas y en la REAL el 26-dic-2026 con su permiso.
-- 1) «Está, pero sin móvil»: otro jugador lo marca (marca a dos); él no marca a nadie y su tarjeta vale con lo que apunta quien le marca.
-- 2) «Añadir jugador»: entra en el círculo sin borrar nada.
-- Para volver atrás: aplicar 2026-12-26_marcadores_VOLVER_ATRAS.sql
alter table public.marcadores add column if not exists sin_movil boolean not null default false;

create or replace function public.jugador_sin_movil(p_code text, p_grupo integer, p_idx integer) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare yo int := _mi_idx(p_code, p_grupo); n int; sin int;
begin
  if yo is null then raise exception 'Solo un jugador de este grupo puede hacer esto'; end if;
  select jsonb_array_length(coalesce(match_groups->p_grupo->'players','[]'::jsonb)) into n from rounds where code = p_code for update;
  if p_idx is null or p_idx < 0 or p_idx >= n or p_idx = yo then raise exception 'Ese jugador no se puede elegir'; end if;
  if exists (select 1 from marcas where round_code = p_code and grupo = p_grupo and golpes is not null) then
    raise exception 'Ya se han apuntado golpes: ya no se puede cambiar';
  end if;
  select count(*) into sin from marcadores where round_code = p_code and grupo = p_grupo and sin_movil and jugador_idx <> p_idx;
  if n - sin - 1 < 2 then raise exception 'Hacen falta al menos dos jugadores con móvil'; end if;
  if exists (select 1 from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = yo and sin_movil) then
    delete from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = yo;
  end if;
  -- lo que afectaba a él se deshace; el círculo se sigue eligiendo sin él
  delete from marcadores where round_code = p_code and grupo = p_grupo and (jugador_idx = p_idx or marcador_idx = p_idx);
  insert into marcadores (round_code, grupo, jugador_idx, marcador_idx, sin_movil) values (p_code, p_grupo, p_idx, yo, true);
  return true;
end $f$;
revoke all on function public.jugador_sin_movil(text,integer,integer) from public, anon;
grant execute on function public.jugador_sin_movil(text,integer,integer) to authenticated;

create or replace function public.elegir_a_quien_marco(p_code text, p_grupo integer, p_jugador integer) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare yo int := _mi_idx(p_code, p_grupo); n int; sin int; cur int; sig int; pasos int := 1; cerrado boolean := false;
begin
  if yo is null then raise exception 'Solo un jugador de este grupo puede elegir a quién marca'; end if;
  select jsonb_array_length(coalesce(match_groups->p_grupo->'players','[]'::jsonb)) into n
    from rounds where code = p_code and course_id is not null;
  if coalesce(n, 0) < 2 then raise exception 'Hace falta al menos otro jugador para marcar'; end if;
  if p_jugador is null or p_jugador < 0 or p_jugador >= n or p_jugador = yo then raise exception 'Ese jugador no se puede marcar'; end if;
  if exists (select 1 from marcas where round_code = p_code and grupo = p_grupo and golpes is not null) then
    raise exception 'Ya se han apuntado golpes: el marcador ya no se puede cambiar';
  end if;
  delete from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = yo and sin_movil;   -- ha aparecido con móvil
  delete from marcadores where round_code = p_code and grupo = p_grupo and marcador_idx = yo and not sin_movil;
  if exists (select 1 from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = p_jugador) then
    raise exception 'Ya lo marca otro';
  end if;
  select count(*) into sin from marcadores where round_code = p_code and grupo = p_grupo and sin_movil;
  cur := p_jugador;
  loop
    sig := null;
    select m.jugador_idx into sig from marcadores m where m.round_code = p_code and m.grupo = p_grupo and m.marcador_idx = cur and not m.sin_movil;
    exit when sig is null;
    if sig = yo then cerrado := true; exit; end if;
    cur := sig; pasos := pasos + 1;
    exit when pasos > n;
  end loop;
  if cerrado and pasos + 1 < n - sin then raise exception 'Con esto alguien se quedaría sin marcador. Elige a otro'; end if;
  insert into marcadores (round_code, grupo, jugador_idx, marcador_idx) values (p_code, p_grupo, p_jugador, yo);
  return jsonb_build_object('yo', yo, 'marco_a', p_jugador, 'circulo_cerrado', cerrado);
end $f$;

create or replace function public._tarjeta_ok(p_code text, p_grupo integer, p_idx integer) returns boolean
language sql stable security definer set search_path to 'public' as $f$
  -- Sin móvil: vale lo que apunta quien le marca (todos los hoyos). Si no, tienen que coincidir hoyo a hoyo.
  select case when exists (select 1 from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx and sin_movil)
    then (select count(*) from marcas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx and golpes is not null)
         >= (select case when r.course_id ~ '-9v?$' then 9 else 18 end from rounds r where r.code = p_code)
    else exists (select 1 from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx)
     and (select count(*) from generate_series(1, 18) h where _golpe_propio(p_code, p_grupo, p_idx, h) is not null)
         >= (select case when r.course_id ~ '-9v?$' then 9 else 18 end from rounds r where r.code = p_code)
     and not exists (
       select 1 from generate_series(1, 18) h
       left join marcas m on m.round_code = p_code and m.grupo = p_grupo and m.jugador_idx = p_idx and m.hoyo = h
       where (_golpe_propio(p_code, p_grupo, p_idx, h) is not null and (m.golpes is null or m.golpes <> _golpe_propio(p_code, p_grupo, p_idx, h)))
          or (_golpe_propio(p_code, p_grupo, p_idx, h) is null and m.golpes is not null))
    end;
$f$;

create or replace function public.anotar_marca(p_code text, p_grupo integer, p_jugador integer, p_hoyo integer, p_golpes integer) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare yo int := _mi_idx(p_code, p_grupo); sinm boolean; g jsonb; sc jsonb; pl jsonb;
begin
  select sin_movil into sinm from marcadores where round_code = p_code and grupo = p_grupo and jugador_idx = p_jugador and marcador_idx = yo;
  if yo is null or sinm is null then raise exception 'Solo el marcador de este jugador puede apuntar aquí'; end if;
  if exists (select 1 from tarjetas_validadas where round_code = p_code and grupo = p_grupo and jugador_idx = p_jugador) then
    raise exception 'Esta tarjeta ya está entregada y no se puede cambiar';
  end if;
  if exists (select 1 from entregas where round_code = p_code and grupo = p_grupo and jugador_idx = p_jugador and tipo = 'marcador') then
    raise exception 'Ya confirmaste esta tarjeta y no se puede cambiar';
  end if;
  insert into marcas (round_code, grupo, jugador_idx, hoyo, golpes, user_id) values (p_code, p_grupo, p_jugador, p_hoyo, nullif(p_golpes, 0), auth.uid())
  on conflict (round_code, grupo, jugador_idx, hoyo) do update set golpes = excluded.golpes, user_id = excluded.user_id, updated_at = now();
  if sinm then   -- sin móvil: lo que apunta su marcador es también su tarjeta (clasificación y hándicap)
    select match_groups -> p_grupo into g from rounds where code = p_code for update;
    sc := case when jsonb_typeof(g -> 'scores') = 'object' then g -> 'scores' else '{}'::jsonb end;
    pl := coalesce(sc -> p_jugador::text, '{}'::jsonb);
    if coalesce(p_golpes, 0) = 0 then pl := pl - p_hoyo::text; else pl := pl || jsonb_build_object(p_hoyo::text, p_golpes::text); end if;
    g := g || jsonb_build_object('scores', sc || jsonb_build_object(p_jugador::text, pl));
    update rounds set match_groups = jsonb_set(match_groups, array[p_grupo::text], g), updated_at = now() where code = p_code;
  end if;
  return true;
end $f$;

create or replace function public.anadir_jugador_marcadores(p_code text, p_grupo integer, p_nombre text, p_hcp numeric) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare r rounds%rowtype; g jsonb; yo int := _mi_idx(p_code, p_grupo); n int; sin int; b int; nom text := trim(regexp_replace(coalesce(p_nombre,''), '\s+', ' ', 'g'));
begin
  if yo is null then raise exception 'Solo un jugador de este grupo puede añadir a otro'; end if;
  select * into r from rounds where code = p_code for update;
  if not es_partida_liga(p_code) then raise exception 'Solo en partidas con marcadores'; end if;
  g := r.match_groups -> p_grupo;
  if coalesce(g->>'modo','individual') <> 'individual' then raise exception 'En parejas no se puede añadir'; end if;
  n := jsonb_array_length(coalesce(g->'players','[]'::jsonb));
  if nom = '' or length(nom) > 40 or coalesce(p_hcp, -1) < 0 or p_hcp > 54 then raise exception 'Nombre o hándicap no válido'; end if;
  if n >= 4 then raise exception 'Este grupo ya tiene 4 jugadores'; end if;
  if exists (select 1 from jsonb_array_elements(r.match_groups) x, jsonb_array_elements_text(coalesce(x->'players','[]'::jsonb)) y where lower(trim(y)) = lower(nom)) then
    raise exception 'Ese jugador ya está en la partida';
  end if;
  -- jornada de liga: solo jugadores del grupo
  if exists (select 1 from rounds l where l.round_name = 'Liga de amigos' and l.course_id is null and l.grupo_id = r.grupo_id
               and left(p_code, length(l.code)) = l.code and substr(p_code, length(l.code) + 1) ~ '^J[0-9]+$')
     and not exists (select 1 from league_players lp where lp.grupo_id = r.grupo_id and lp.name = nom) then
    raise exception 'En la liga solo se puede añadir a jugadores del grupo';
  end if;
  g := jsonb_set(g, '{players}', coalesce(g->'players','[]'::jsonb) || to_jsonb(nom));
  g := jsonb_set(g, '{handicaps}', coalesce(g->'handicaps','[]'::jsonb) || to_jsonb(p_hcp), true);
  if jsonb_typeof(g->'barras') = 'array' then g := jsonb_set(g, '{barras}', (g->'barras') || 'null'::jsonb); end if;
  perform set_config('acgolf.retiro', 'on', true);
  update rounds set match_groups = jsonb_set(match_groups, array[p_grupo::text], g), updated_at = now() where code = p_code;
  perform set_config('acgolf.retiro', 'off', true);
  -- círculo ya cerrado: el nuevo entra detrás de quien lo añade (yo marco al nuevo y él marca al que yo marcaba)
  select count(*) filter (where sin_movil) into sin from marcadores where round_code = p_code and grupo = p_grupo;
  select jugador_idx into b from marcadores where round_code = p_code and grupo = p_grupo and marcador_idx = yo and not sin_movil;
  if b is not null and (select count(*) from marcadores where round_code = p_code and grupo = p_grupo and not sin_movil) = n - sin then
    update marcadores set marcador_idx = n where round_code = p_code and grupo = p_grupo and jugador_idx = b;
    insert into marcadores (round_code, grupo, jugador_idx, marcador_idx) values (p_code, p_grupo, n, yo);
  end if;
  return true;
end $f$;
revoke all on function public.anadir_jugador_marcadores(text,integer,text,numeric) from public, anon;
grant execute on function public.anadir_jugador_marcadores(text,integer,text,numeric) to authenticated;

-- Retirada, entrega y estado: se retocan las funciones que ya hay (si no encajan, el cambio se para entero)
do $m$
declare d text;
begin
  select replace(pg_get_functiondef('public.me_retiro_idx(text,integer,integer)'::regprocedure), chr(13), '') into d;
  if position('sin_movil' in d) = 0 then
    d := replace(d, $a$where round_code = p_code and grupo = p_grupo and marcador_idx = yo;
  delete from marcadores$a$, $b$where round_code = p_code and grupo = p_grupo and marcador_idx = yo and not sin_movil;
  if a is not null then update marcadores set marcador_idx = a where round_code = p_code and grupo = p_grupo and marcador_idx = yo and sin_movil; end if;
  delete from marcadores$b$);
    if position('sin_movil' in d) = 0 then raise exception 'me_retiro_idx no encaja'; end if;
    execute d;
  end if;
  select replace(pg_get_functiondef('public.entregar_tarjeta(text,integer)'::regprocedure), chr(13), '') into d;
  if position('sin_movil' in d) = 0 then
    d := replace(d, $a$-- Oficial:$a$, $b$-- Sin móvil: su marcador entrega por él
  insert into entregas (round_code, grupo, jugador_idx, tipo, user_id)
    select p_code, p_grupo, jugador_idx, 'propia', auth.uid() from marcadores where round_code = p_code and grupo = p_grupo and marcador_idx = yo and sin_movil on conflict do nothing;
  -- Oficial:$b$);
    if position('sin_movil' in d) = 0 then raise exception 'entregar_tarjeta no encaja'; end if;
    execute d;
  end if;
  select replace(pg_get_functiondef('public.estado_marcas(text)'::regprocedure), chr(13), '') into d;
  if position('sin_movil' in d) = 0 then
    d := replace(d, $a$'marcas', coalesce$a$, $b$'sin_movil', exists (select 1 from marcadores mk where mk.round_code = p_code and mk.grupo = j.grupo and mk.jugador_idx = j.idx and mk.sin_movil),
        'marcas', coalesce$b$);
    if position('sin_movil' in d) = 0 then raise exception 'estado_marcas no encaja'; end if;
    execute d;
  end if;
end $m$;
