-- 25-dic-2026 · Campos de 9 hoyos.
-- 1) Campos de 9 del buscador: su valor de campo es de 9; campo_datos lo da en 18 (×2) para que campo_rating9 no lo parta dos veces.
-- 2) Dos vueltas a un campo de 9 (course_par de 9, sin «-9» en el código): cuentan como 18 para el hándicap.
-- Volver atrás: 2026-12-25_campos_9_hoyos_VOLVER_ATRAS.sql
create or replace function public.campo_datos(p_course text, p_barra text) returns table(rating numeric, slope int)
language sql stable security definer set search_path to 'public' as $$
  with k as (select coalesce(p_barra,'amarillas') b)
  select x.rating, x.slope from (
    select h.rating, h.slope, 0 o from hcp_campos h, k where h.course_id = p_course and h.barra = k.b
    union all
    select (j->>'rating')::numeric
             * case when (case when jsonb_typeof(j->'par_hoyos') = 'array' then jsonb_array_length(j->'par_hoyos') end) = 9
                     and (j->>'rating')::numeric < 50 then 2 else 1 end,
           (j->>'slope')::int, 1 + (j->>'genero' <> case when k.b in ('azules','rojas') then 'f' else 'm' end)::int
    from campos_golf c cross join k cross join lateral jsonb_array_elements(c.barras) j
    where p_course like 'gca-%' and 'gca-' || regexp_replace(regexp_replace(c.id,'^gca:',''),'[^0-9a-zA-Z-]','','g') = p_course
      and j->>'nombre' ~* case k.b when 'blancas' then '(blanc|white)' when 'azules' then '(azul|blue)' when 'rojas' then '(roj|red)' else '(amar|yellow)' end
      and j->>'rating' is not null and j->>'slope' is not null
  ) x order by x.o limit 1
$$;
do $$
declare d text := pg_get_viewdef('public.tarjetas_liga_whs'::regclass); n text;
begin
  n := replace(d, '((r.course_par ->> (i.i - 1)))::integer',
    '((r.course_par ->> (i.i - 1 - CASE WHEN i.i > 9 AND jsonb_array_length(r.course_par) = 9 THEN 9 ELSE 0 END)))::integer');
  n := replace(n, '((r.course_hcp ->> (i.i - 1)))::integer',
    '((r.course_hcp ->> (i.i - 1 - CASE WHEN i.i > 9 AND jsonb_array_length(r.course_hcp) = 9 THEN 9 ELSE 0 END)))::integer');
  n := replace(n, '(jsonb_array_length(r.course_par) = 18)', '(jsonb_array_length(r.course_par) = ANY (ARRAY[9, 18]))');
  if n = d or position('ANY (ARRAY[9, 18])' in n) = 0 then raise exception 'La vista no tiene la forma esperada'; end if;
  execute 'create or replace view public.tarjetas_liga_whs as ' || n;
end $$;
