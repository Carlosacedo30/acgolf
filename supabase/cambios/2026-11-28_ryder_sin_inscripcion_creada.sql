-- 28-nov-2026 · aplicado SOLO en la base de PRUEBAS. PENDIENTE para la REAL (con permiso de Carlos).
-- avisos_otros_grupos() y ryder_mia(): la inscripción a una Ryder ya no se avisa cuando esa Ryder está creada con sus partidos
-- (una fila «Ryder Cup» del mismo grupo con duelos y los mismos dos nombres de equipo que la inscripción).
-- ANTES de aplicarlo en la real: comparar con las funciones actuales de la real (pueden tener otros cambios) y mantener los dos.

CREATE OR REPLACE FUNCTION public.avisos_otros_grupos()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with activo as (select grupo_id from perfiles where user_id = auth.uid()),
  mios as (
    select g.id, g.nombre, m.player_name jugador
    from miembros m join grupos g on g.id = m.grupo_id
    where m.user_id = auth.uid() and g.id <> coalesce((select grupo_id from activo), '00000000-0000-0000-0000-000000000000'::uuid)
      and (not m.es_admin or exists (select 1 from rounds r2 where r2.grupo_id = g.id and r2.created_at > now() - interval '12 months'
           and position(lower(m.player_name) in lower(r2.match_groups::text)) > 0))
  ),
  filas as (
    select 'convocatoria' tipo, mi.id gid, mi.nombre grupo, mi.jugador, r.code, r.match_groups, r.updated_at, r.created_at
      from rounds r join mios mi on mi.id = r.grupo_id
     where r.course_id is null and r.round_name = 'Convocatoria' and r.created_at > now() - interval '45 days'
    union all
    select 'liga', mi.id, mi.nombre, mi.jugador, r.code, r.match_groups, r.updated_at, r.created_at
      from rounds r join mios mi on mi.id = r.grupo_id
     where r.course_id is null and r.round_name = 'Liga de amigos' and r.created_at > now() - interval '8 months'
    union all
    select 'ryder', g.id, g.nombre, (select player_name from perfiles where user_id = auth.uid()), r.code, r.match_groups, r.updated_at, r.created_at
      from rounds r join grupos g on g.id = r.grupo_id
     where r.course_id is null and r.round_name = 'Inscripción Ryder'
       and r.grupo_id is distinct from (select grupo_id from activo)
       and r.created_at > now() - interval '8 months'
       and (exists (select 1 from mios mi where mi.id = r.grupo_id)
            or (not exists (select 1 from jsonb_array_elements(r.match_groups) e where e ? 'meta' and (e->'meta') ? 'abierta') and ryder_ins_permitido()))
       -- 28-nov-2026: si esa Ryder ya está creada con sus partidos (mismos dos nombres de equipo), la inscripción ya no se avisa
       and not exists (
         select 1 from rounds rc
          where rc.grupo_id = r.grupo_id and rc.round_name = 'Ryder Cup'
            and exists (select 1 from jsonb_array_elements(rc.match_groups) d where d ? 'duelo')
            and (select array[lower(m.e->'meta'->>'nombreA'), lower(m.e->'meta'->>'nombreB')] from jsonb_array_elements(rc.match_groups) m(e) where m.e ? 'meta' limit 1)
                <@ (select array_agg(lower(q->>'nombre')) from jsonb_array_elements(r.match_groups) q where q ? 'equipo')
       )
  )
  select coalesce(jsonb_agg(jsonb_build_object('tipo', f.tipo, 'grupo_id', f.gid, 'grupo', f.grupo, 'jugador', f.jugador,
           'code', f.code, 'match_groups', f.match_groups, 'updated_at', f.updated_at) order by f.created_at desc), '[]'::jsonb)
  from filas f
  where exists (select 1 from miembros mm where mm.user_id = auth.uid() and mm.grupo_id = (select grupo_id from activo));
$function$;

CREATE OR REPLACE FUNCTION public.ryder_mia()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with yo as (select lower(translate(btrim(player_name), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) n from perfiles where user_id = auth.uid() and coalesce(btrim(player_name), '') <> '')
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'grupo_id', r.grupo_id, 'match_groups', r.match_groups, 'updated_at', r.updated_at) order by r.created_at desc), '[]'::jsonb)
  from rounds r, yo
  where r.round_name = 'Inscripción Ryder' and r.course_id is null and r.created_at > now() - interval '8 months'
    and ryder_ins_puede(r.grupo_id, r.match_groups)
    and exists (select 1 from jsonb_array_elements(r.match_groups) e
                where e ? 'equipo' and exists (select 1 from jsonb_array_elements_text(coalesce(e->'players', '[]'::jsonb)) p
                                               where lower(translate(btrim(p), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) = yo.n))
    -- 28-nov-2026: si esa Ryder ya está creada con sus partidos (mismos dos nombres de equipo), ya no se avisa «Juegas la Ryder»
    and not exists (
      select 1 from rounds rc
       where rc.grupo_id = r.grupo_id and rc.round_name = 'Ryder Cup'
         and exists (select 1 from jsonb_array_elements(rc.match_groups) d where d ? 'duelo')
         and (select array[lower(m.e->'meta'->>'nombreA'), lower(m.e->'meta'->>'nombreB')] from jsonb_array_elements(rc.match_groups) m(e) where m.e ? 'meta' limit 1)
             <@ (select array_agg(lower(q->>'nombre')) from jsonb_array_elements(r.match_groups) q where q ? 'equipo')
    );
$function$;
