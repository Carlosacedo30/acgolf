-- 2026-12-13 · Una sola partida por convocatoria. Aplicada en PRUEBAS y en la REAL (13-dic-2026, con permiso de Carlos).
-- Motivo (Carlos, 13-dic): en la «Liga dom 13 dic» salieron 5 partidas de la misma convocatoria porque varios móviles
-- (y uno de ellos tres veces en 15 segundos) pulsaron «Crear partida» a la vez. Hasta ahora la partida se creaba primero
-- y SOLO DESPUÉS se enlazaba a la convocatoria (el último en enlazar ganaba y las demás quedaban sueltas).
-- Norma de Carlos: crear partidas es libre, pero una misma convocatoria organizada (con sus jugadores y grupos) solo puede dar UNA partida.
-- Cómo funciona: la función bloquea la fila de la convocatoria, mira si ya tiene partida y, si la tiene, devuelve esa;
-- si no, crea la partida y la enlaza en el mismo paso. Dos móviles a la vez: el segundo espera y recibe la que creó el primero.
-- Corre con los permisos de quien llama (security invoker): las políticas de «rounds» siguen mandando.
-- Para deshacer: drop function public.crear_partida_de_convocatoria(text, jsonb);
create or replace function public.crear_partida_de_convocatoria(p_conv_code text, p_ronda jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  c public.rounds%rowtype;
  mg jsonb;
  pos int;
  codigo text;
  nueva public.rounds%rowtype;
begin
  select * into c from public.rounds
   where code = upper(trim(p_conv_code)) and round_name = 'Convocatoria' and course_id is null
   for update;
  if not found then
    raise exception 'No existe esa convocatoria';
  end if;
  mg := coalesce(c.match_groups, '[]'::jsonb);
  select (t.ord - 1)::int into pos from jsonb_array_elements(mg) with ordinality t(v, ord) where t.v ? 'meta' limit 1;
  if pos is null then
    raise exception 'La convocatoria no tiene los datos del partido';
  end if;
  codigo := nullif(mg->pos->'meta'->>'roundCode', '');
  if codigo is not null then
    select * into nueva from public.rounds where code = codigo;
    if found then
      return jsonb_build_object('creada', false, 'ronda', to_jsonb(nueva));
    end if;
    -- el enlace apuntaba a una partida borrada: se crea una nueva y se vuelve a enlazar
  end if;
  insert into public.rounds (code, course_id, course_name, course_par, course_hcp, scoring_type, match_groups, round_name, created_at)
  values (
    p_ronda->>'code', p_ronda->>'course_id', p_ronda->>'course_name',
    nullif(p_ronda->'course_par', 'null'::jsonb), nullif(p_ronda->'course_hcp', 'null'::jsonb),
    coalesce(p_ronda->>'scoring_type', 'stableford'), coalesce(p_ronda->'match_groups', '[]'::jsonb),
    p_ronda->>'round_name', coalesce((p_ronda->>'created_at')::timestamptz, now())
  ) returning * into nueva;
  update public.rounds
     set match_groups = jsonb_set(mg, array[pos::text, 'meta', 'roundCode'], to_jsonb(nueva.code)), updated_at = now()
   where id = c.id;
  return jsonb_build_object('creada', true, 'ronda', to_jsonb(nueva));
end $$;
