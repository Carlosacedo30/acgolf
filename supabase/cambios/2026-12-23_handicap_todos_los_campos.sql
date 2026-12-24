-- 23-dic-2026 · Norma de Carlos: el hándicap se revisa en TODAS las partidas, de todos los campos, grupos y modalidades.
-- Fuera: Cartas, Las Vegas y Americana (no guardan tarjeta de juego) y el scramble (una sola bola: no hay golpes propios).
create table if not exists public.hcp_campos (course_id text, barra text, rating numeric not null, slope int not null, primary key (course_id, barra));
alter table public.hcp_campos enable row level security;  -- sin políticas: solo la leen las funciones
insert into public.hcp_campos values
('gca-cadvalderrama','azules',76.1,147),
('gca-cadvalderrama','blancas',73.6,142),
('gca-cadvalderrama','amarillas',71.4,136),
('gca-cadvalderrama','rojas',67.1,115),
('gca-cadrcg-sotogrande','azules',74.7,140),
('gca-cadrcg-sotogrande','rojas',72.5,136),
('gca-cadrcg-sotogrande','blancas',75.3,142),
('gca-cadrcg-sotogrande','amarillas',71.9,138),
('gca-cadla-reserva-sotogrande','azules',71.7,123),
('gca-cadla-reserva-sotogrande','rojas',70.2,119),
('gca-cadla-reserva-sotogrande','blancas',74,127),
('gca-cadla-reserva-sotogrande','amarillas',73.1,123),
('gca-cadla-hacienda-links','blancas',70.8,128),
('gca-cadla-hacienda-links','amarillas',69.3,124),
('gca-cadla-hacienda-heathland','rojas',73.5,129),
('gca-cadla-hacienda-heathland','blancas',74,134),
('gca-cadla-hacienda-heathland','amarillas',72.6,130),
('gca-cadmontecastillo','azules',76,137),
('gca-cadmontecastillo','rojas',74,132),
('gca-cadmontecastillo','blancas',74.7,138),
('gca-cadmontecastillo','amarillas',72.8,132),
('gca-cadsherry-golf','azules',75.8,131),
('gca-cadsherry-golf','rojas',70.9,123),
('gca-cadsherry-golf','blancas',75,131),
('gca-cadsherry-golf','amarillas',73.1,128),
('gca-cadnovo-sancti-petri-a','azules',73.8,133),
('gca-cadnovo-sancti-petri-a','rojas',69.6,120),
('gca-cadnovo-sancti-petri-a','blancas',73.1,136),
('gca-cadnovo-sancti-petri-a','amarillas',69.9,128),
('gca-cadnovo-sancti-petri-b','azules',74,130),
('gca-cadnovo-sancti-petri-b','rojas',69.8,126),
('gca-cadnovo-sancti-petri-b','blancas',72.1,138),
('gca-cadnovo-sancti-petri-b','amarillas',69.9,135),
('gca-cadcosta-ballena','rojas',71.7,122),
('gca-cadcosta-ballena','amarillas',71.3,128),
('gca-cadbenalup-golf','azules',74.8,129),
('gca-cadbenalup-golf','rojas',71.4,126),
('gca-cadbenalup-golf','amarillas',71.3,130),
('gca-cadvillanueva-golf','azules',72.6,123),
('gca-cadvillanueva-golf','rojas',71.3,119),
('gca-cadvillanueva-golf','blancas',72,125),
('gca-cadvillanueva-golf','amarillas',70.1,122),
('gca-cadmontenmedio','azules',75,129),
('gca-cadmontenmedio','rojas',73,126),
('gca-cadmontenmedio','blancas',73.1,132),
('gca-cadmontenmedio','amarillas',71.1,129),
('gca-cadvista-hermosa','rojas',69.2,117),
('gca-cadvista-hermosa','amarillas',70.2,119),
('gca-cadarcos-gardens','azules',72.7,126),
('gca-cadarcos-gardens','blancas',72.7,131),
('gca-cadarcos-gardens','amarillas',70,125),
('gca-cadarcos-gardens','rojas',69.9,118)
on conflict (course_id, barra) do update set rating = excluded.rating, slope = excluded.slope;

-- Valor de campo y slope de cualquier campo: lista de la app y, si no está, el buscador (campos_golf).
create or replace function public.campo_datos(p_course text, p_barra text) returns table(rating numeric, slope int)
language sql stable security definer set search_path to 'public' as $$
  with k as (select coalesce(p_barra,'amarillas') b)
  select x.rating, x.slope from (
    select h.rating, h.slope, 0 o from hcp_campos h, k where h.course_id = p_course and h.barra = k.b
    union all
    select (j->>'rating')::numeric, (j->>'slope')::int, 1 + (j->>'genero' <> case when k.b in ('azules','rojas') then 'f' else 'm' end)::int
    from campos_golf c cross join k cross join lateral jsonb_array_elements(c.barras) j
    where p_course like 'gca-%' and 'gca-' || regexp_replace(regexp_replace(c.id,'^gca:',''),'[^0-9a-zA-Z-]','','g') = p_course
      and j->>'nombre' ~* case k.b when 'blancas' then '(blanc|white)' when 'azules' then '(azul|blue)' when 'rojas' then '(roj|red)' else '(amar|yellow)' end
      and j->>'rating' is not null and j->>'slope' is not null
  ) x order by x.o limit 1
$$;
revoke all on function public.campo_datos(text,text) from public, anon, authenticated;

create or replace function public.campo_rating(p_course text, p_barra text) returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(case p_course
    when 'hato-verde' then case coalesce(p_barra,'amarillas') when 'blancas' then 70.7 when 'azules' then 67.5 when 'rojas' then 66.0 else 68.3 end
    when 'zaudin' then case coalesce(p_barra,'amarillas') when 'blancas' then 73.8 when 'azules' then 68.0 when 'rojas' then 65.8 else 70.5 end
  end, (select rating from campo_datos(p_course, p_barra))) $$;
create or replace function public.campo_slope(p_course text, p_barra text) returns integer language sql stable security definer set search_path to 'public' as $$
  select coalesce(case p_course
    when 'hato-verde' then case coalesce(p_barra,'amarillas') when 'blancas' then 121 when 'azules' then 115 when 'rojas' then 113 else 122 end
    when 'zaudin' then case coalesce(p_barra,'amarillas') when 'blancas' then 135 when 'azules' then 128 when 'rojas' then 120 else 133 end
  end, (select slope from campo_datos(p_course, p_barra))) $$;
-- 9 hoyos: dato oficial en Hato Verde; en los demás campos, la mitad del valor de campo de 18 y el mismo slope (estimado).
create or replace function public.campo_rating9(p_course text, p_barra text) returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(case when coalesce(p_barra,'amarillas') = 'amarillas' then case p_course when 'hato-verde-9' then 32.8 when 'hato-verde-9v' then 35.6 end end,
    round(campo_rating(regexp_replace(p_course,'-9v?$',''), p_barra) / 2, 1)) $$;
create or replace function public.campo_slope9(p_course text, p_barra text) returns integer language sql stable security definer set search_path to 'public' as $$
  select coalesce(case when coalesce(p_barra,'amarillas') = 'amarillas' then case p_course when 'hato-verde-9' then 120 when 'hato-verde-9v' then 124 end end,
    campo_slope(regexp_replace(p_course,'-9v?$',''), p_barra)) $$;
do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname='hcp_campo' loop
    execute format('alter function %s stable', f); end loop; end $$;

-- La lista de tarjetas que cuentan: se quitan el filtro de campo y el de «solo grupos de liga».
do $$
declare d text := pg_get_viewdef('public.tarjetas_liga_whs'::regclass); n text;
begin
  n := regexp_replace(d, '\(r\.grupo_id IN \( SELECT g\.id\s+FROM grupos g\s+WHERE \(g\.tipo = ''liga''::text\)\)\)', '(r.grupo_id IS NOT NULL)', 'g');
  n := regexp_replace(n, '\(r\.course_id = ANY \(ARRAY\[''hato-verde''::text, ''zaudin''::text\]\)\)', '(r.course_id !~ ''-9v?$''::text) AND (jsonb_array_length(r.course_par) = 18)', 'g');
  n := regexp_replace(n, '\(r\.course_id = ANY \(ARRAY\[''hato-verde-9''::text, ''hato-verde-9v''::text\]\)\)', '(r.course_id ~ ''-9v?$''::text)', 'g');
  n := regexp_replace(n, 'WHERE \(\(array_position\(b\.gross, NULL::integer\) IS NULL\)', 'WHERE ((campo_slope(b.course_id, b.barra) IS NOT NULL) AND (array_position(b.gross, NULL::integer) IS NULL)');
  if n ~ 'g\.tipo = ''liga''' or n ~ 'ARRAY\[''hato-verde' or n !~ 'campo_slope\(b\.course_id, b\.barra\) IS NOT NULL' then raise exception 'la vista no es la esperada'; end if;
  execute 'create or replace view public.tarjetas_liga_whs as ' || n;
end $$;

-- Partidas que se cierran solas: también en cualquier campo.
do $$
declare d text := pg_get_functiondef('public.cerrar_partidas_y_handicaps()'::regprocedure);
begin
  d := replace(d, 'x.course_id in (''hato-verde'',''zaudin'')', 'x.course_id !~ ''-9v?$'' and campo_slope(x.course_id, ''amarillas'') is not null');
  execute d;
end $$;
