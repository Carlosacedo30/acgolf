-- Deshace 2026-12-25_campos_9_hoyos.sql
do $$
declare d text := pg_get_viewdef('public.tarjetas_liga_whs'::regclass); n text; f text := pg_get_functiondef('public.campo_datos(text,text)'::regprocedure);
begin
  execute regexp_replace(f, '\s*\* case when \(case when jsonb_typeof.*?then 2 else 1 end', '');
  n := regexp_replace(d, '\(\(i\.i - 1\) -\s+CASE\s+WHEN \(\(i\.i > 9\) AND \(jsonb_array_length\(r\.course_(par|hcp)\) = 9\)\) THEN 9\s+ELSE 0\s+END\)', '(i.i - 1)', 'g');
  n := replace(n, '(jsonb_array_length(r.course_par) = ANY (ARRAY[9, 18]))', '(jsonb_array_length(r.course_par) = 18)');
  execute 'create or replace view public.tarjetas_liga_whs as ' || n;
end $$;
