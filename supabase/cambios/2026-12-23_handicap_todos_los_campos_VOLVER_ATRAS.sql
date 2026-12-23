-- Vuelve a como estaba antes del 23-dic-2026 (solo Hato Verde y Zaudín, solo grupos de liga).
do $$
declare n text := pg_get_viewdef('public.tarjetas_liga_whs'::regclass);
begin
  n := regexp_replace(n, '\(r\.grupo_id IS NOT NULL\)', '(r.grupo_id IN (SELECT g.id FROM grupos g WHERE g.tipo = ''liga''))', 'g');
  n := regexp_replace(n, '\(r\.course_id !~ ''-9v\?\$''::text\) AND \(jsonb_array_length\(r\.course_par\) = 18\)', '(r.course_id IN (''hato-verde'',''zaudin''))', 'g');
  n := regexp_replace(n, '\(r\.course_id ~ ''-9v\?\$''::text\)', '(r.course_id IN (''hato-verde-9'',''hato-verde-9v''))', 'g');
  execute 'create or replace view public.tarjetas_liga_whs as ' || n;
  execute replace(pg_get_functiondef('public.cerrar_partidas_y_handicaps()'::regprocedure), 'x.course_id !~ ''-9v?$'' and campo_slope(x.course_id, ''amarillas'') is not null', 'x.course_id in (''hato-verde'',''zaudin'')');
end $$;
-- Hándicap de Juan Ramón Burgos antes del cambio: 17,8 (grupos 00000000-…-0001 y 3814e9bd-…).
