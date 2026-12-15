-- «Gente nueva» del Seguimiento (Carlos, 15-dic-2026). SOLO PRUEBAS por ahora.
-- Solo números: nunca nombres ni correos. Solo el super administrador puede leerla.
-- Antes de publicar en acgolf.es: aplicar también en la base REAL (con permiso de Carlos), después de 2026-12-15_marcaje_visitas.sql.
-- Volver atrás: drop function public.sa_marcaje();
create or replace function public.sa_marcaje()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  hoy timestamptz := date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
  r jsonb;
begin
  if not es_super_admin() then raise exception 'Solo el super administrador'; end if;
  with primera as (
    select distinct on (visitante) visitante, creado as primera,
           coalesce(nullif(origen,''),'directo') as origen
    from visitas where evento = 'visita' and visitante is not null
    order by visitante, creado
  ),
  corto_p as (
    select distinct on (visitante) visitante, corto
    from visitas where corto is not null and corto <> '' and visitante is not null
    order by visitante, creado
  ),
  pasos as (
    select visitante,
      bool_or(evento in ('intento_cuenta','intento_entrar','intento_instalar')) as intenta,
      bool_or(evento = 'registro_inicio') as empieza,
      bool_or(evento = 'registro') as cuenta,
      bool_or(evento = 'grupo_creado') as grupo
    from visitas where visitante is not null group by visitante
  ),
  gente as (
    select p.visitante, p.primera, p.origen, c.corto,
           coalesce(s.intenta,false) intenta, coalesce(s.empieza,false) empieza,
           coalesce(s.cuenta,false) cuenta, coalesce(s.grupo,false) grupo
    from primera p left join corto_p c using (visitante) left join pasos s using (visitante)
  ),
  per as (select k, d from (values ('hoy', hoy), ('7', now() - interval '7 days'), ('30', now() - interval '30 days'), ('todo', '2000-01-01'::timestamptz)) v(k, d))
  select jsonb_build_object('periodos', (
    select jsonb_object_agg(per.k, jsonb_build_object(
      'nuevos',   (select count(*) from gente g where g.primera >= per.d),
      'intentan', (select count(*) from gente g where g.primera >= per.d and g.intenta),
      'empiezan', (select count(*) from gente g where g.primera >= per.d and g.empieza),
      'cuentas',  (select count(*) from gente g where g.primera >= per.d and g.cuenta),
      'grupos',   (select count(*) from gente g where g.primera >= per.d and g.grupo),
      'por_red',  (select coalesce(jsonb_agg(x order by (x->>'nuevos')::int desc), '[]'::jsonb) from (
          select jsonb_build_object('origen', g.origen, 'nuevos', count(*),
                 'intentan', count(*) filter (where g.intenta), 'cuentas', count(*) filter (where g.cuenta),
                 'grupos', count(*) filter (where g.grupo)) x
          from gente g where g.primera >= per.d group by g.origen) a),
      'por_corto', (select coalesce(jsonb_agg(x order by (x->>'nuevos')::int desc), '[]'::jsonb) from (
          select jsonb_build_object('corto', g.corto, 'nuevos', count(*),
                 'intentan', count(*) filter (where g.intenta), 'cuentas', count(*) filter (where g.cuenta),
                 'grupos', count(*) filter (where g.grupo)) x
          from gente g where g.primera >= per.d and g.corto is not null group by g.corto) b)
    )) from per)) into r;
  return r;
end $function$;
revoke all on function public.sa_marcaje() from public, anon;
grant execute on function public.sa_marcaje() to authenticated;
