-- 2026-12-12 · Árbol de Navidad: contar también los birdies guardados en la propia partida (rounds.match_groups[].scores).
-- Motivo (Carlos, 12-dic): su birdie del hoyo 18 de la «Liga sáb 12 dic» (Los Iscariotes) no salía en el árbol porque la partida era
-- individual y no escribió nada en la tabla «marcas» (la última fila de marcas era del 9-dic). El árbol solo leía «marcas».
-- Ahora suma los dos orígenes sin contar nada dos veces: lo que está en «marcas» manda; el resto se lee de los golpes de la partida
-- (la fecha sale de «horas» del hoyo; si no hay, de la última actualización de la partida). Solo lectura.
-- Necesita antes 2026-12-12_arbol_unico.sql (usa arbol_visibles()).
create or replace function public.arbol_birdies(p_desde timestamptz, p_hasta timestamptz)
returns table(nombre text, dif int, hoyo int, cuando timestamptz)
language sql stable security definer set search_path = public as $$
  with vis as (select arbol_visibles() as id),
  a as (   -- golpes de la tabla marcas
    select r.code, k.grupo, k.jugador_idx, k.hoyo,
           r.match_groups->k.grupo->'players'->>k.jugador_idx as nombre,
           (k.golpes - (r.course_par->>(k.hoyo-1))::int) as dif, k.updated_at as cuando, k.golpes
    from marcas k join rounds r on r.code = k.round_code
    where r.grupo_id in (select id from vis)
  ),
  b as (   -- golpes guardados en la partida
    select r.code, (g.gi - 1)::int as grupo, (p.pi - 1)::int as jugador_idx, s.key::int as hoyo, p.value as nombre,
           (s.value::int - (r.course_par->>(s.key::int - 1))::int) as dif,
           coalesce(to_timestamp(nullif(g.mg->'horas'->>s.key, '')::double precision), r.updated_at) as cuando
    from rounds r,
         jsonb_array_elements(r.match_groups) with ordinality as g(mg, gi),
         jsonb_array_elements_text(g.mg->'players') with ordinality as p(value, pi),
         jsonb_each_text(coalesce(g.mg->'scores'->((p.pi - 1)::text), '{}'::jsonb)) as s
    where r.grupo_id in (select id from vis) and r.course_par is not null
      and s.key ~ '^[0-9]{1,2}$' and s.value ~ '^[0-9]{1,2}$' and s.key::int between 1 and 18 and s.value::int > 0
  )
  select a.nombre, a.dif, a.hoyo, a.cuando from a
   where auth.uid() is not null and a.golpes > 0 and a.dif <= -1 and a.cuando >= p_desde and a.cuando <= p_hasta
  union all
  select b.nombre, b.dif, b.hoyo, b.cuando from b
   where auth.uid() is not null and b.dif <= -1 and b.cuando >= p_desde and b.cuando <= p_hasta
     and not exists (select 1 from a where a.code = b.code and a.grupo = b.grupo and a.jugador_idx = b.jugador_idx and a.hoyo = b.hoyo)
$$;
revoke all on function public.arbol_birdies(timestamptz,timestamptz) from public, anon;
grant execute on function public.arbol_birdies(timestamptz,timestamptz) to authenticated;
