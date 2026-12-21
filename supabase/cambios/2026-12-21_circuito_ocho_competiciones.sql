-- Circuito 2027: 8 competiciones (21-dic-2026). Se añade el hueco «invierno» (Liga 1, 17 ene a 11 abr). El hueco «navidad» pasa a ser la Liga de Navidad ya terminada (sin inscripción).
-- Aplicado en PRUEBAS. A la REAL solo con permiso de Carlos.
CREATE OR REPLACE FUNCTION public.circuito_cierre(p_comp text, p_fecha text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; h jsonb; gid uuid := mi_grupo();
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_comp not in ('ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Competición no válida.'; end if;
  if nullif(p_fecha, '') is not null and p_fecha !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Fecha no válida.'; end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = gid order by created_at desc limit 1 for update;
  if not found then
    insert into rounds (code, round_name, course_id, match_groups, grupo_id)
    values ('CIR27' || upper(substr(replace(gid::text, '-', ''), 1, 5)), 'Inscripción Circuito', null,
            jsonb_build_array(jsonb_build_object('meta', jsonb_build_object('circuito', '2027', 'cerrada', true, 'hasta', '2027-01-02'), 'players', '[]'::jsonb)), gid)
    returning * into r;
  end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      h := coalesce(g->'meta'->'cierres', '{}'::jsonb);
      if nullif(p_fecha, '') is not null then h := h || jsonb_build_object(p_comp, p_fecha); else h := h - p_comp; end if;
      g := jsonb_set(g, '{meta,cierres}', h, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $function$;

CREATE OR REPLACE FUNCTION public.circuito_comp_apuntar(p_comp text, p_quitar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; c jsonb; cierre date; fx text;
begin
  if p_comp not in ('ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Competición no válida.'; end if;
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = mi_grupo() order by created_at desc limit 1 for update;
  if not found then raise exception 'La inscripción al circuito aún no está abierta.'; end if;
  -- fecha límite: la que puso el administrador; si no hay, la de salida
  fx := r.match_groups->0->'meta'->'cierres'->>p_comp;
  if fx is not null and fx ~ '^\d{4}-\d{2}-\d{2}$' then cierre := fx::date;
  else cierre := case p_comp when 'ryder1' then date '2027-01-03' when 'invierno' then date '2027-01-31' when 'liga2' then date '2027-05-09'
                        when 'gur2' then date '2027-05-05' when 'ryder2' then date '2027-06-13' when 'liga3' then date '2027-09-26' else null end; end if;
  if cierre is null or (now() at time zone 'Europe/Madrid')::date > cierre then raise exception 'La inscripción de esta competición está cerrada.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      c := coalesce(g->'meta'->'comp', '{}'::jsonb);
      c := jsonb_set(c, array[p_comp], circuito_lista(c->p_comp, nombre, not p_quitar), true);
      g := jsonb_set(g, '{meta,comp}', c, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $function$;

CREATE OR REPLACE FUNCTION public.circuito_hueco(p_hueco text, p_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; h jsonb; gid uuid := mi_grupo();
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_hueco not in ('ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Hueco no válido.'; end if;
  if nullif(p_code, '') is not null and not exists (select 1 from rounds where code = p_code and round_name = 'Liga de amigos' and grupo_id = gid) then
    raise exception 'Esa liga no es de tu grupo.';
  end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = gid order by created_at desc limit 1 for update;
  if not found then
    insert into rounds (code, round_name, course_id, match_groups, grupo_id)
    values ('CIR27' || upper(substr(replace(gid::text, '-', ''), 1, 5)), 'Inscripción Circuito', null,
            jsonb_build_array(jsonb_build_object('meta', jsonb_build_object('circuito', '2027', 'cerrada', true, 'hasta', '2027-01-02'), 'players', '[]'::jsonb)), gid)
    returning * into r;
  end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      h := coalesce(g->'meta'->'huecos', '{}'::jsonb);
      if nullif(p_code, '') is not null then
        select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into h from jsonb_each(h) where (value #>> '{}') <> p_code;
        h := h || jsonb_build_object(p_hueco, p_code);
      else
        h := h - p_hueco;
      end if;
      g := jsonb_set(g, '{meta,huecos}', h, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $function$;

CREATE OR REPLACE FUNCTION public.circuito_ins_apuntar(p_quitar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; cerrada boolean := false; hasta text; c jsonb; k text;
begin
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = mi_grupo() order by created_at desc limit 1 for update;
  if not found then raise exception 'La inscripción al circuito aún no está abierta.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then cerrada := coalesce((g->'meta'->>'cerrada')::boolean, false); hasta := g->'meta'->>'hasta'; end if;
  end loop;
  if cerrada or (hasta is not null and hasta ~ '^\d{4}-\d{2}-\d{2}$' and (now() at time zone 'Europe/Madrid')::date > hasta::date) then
    raise exception 'La inscripción al circuito está cerrada.';
  end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      g := jsonb_set(g, '{players}', circuito_lista(g->'players', nombre, not p_quitar));
      c := coalesce(g->'meta'->'comp', '{}'::jsonb);
      foreach k in array array['ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3'] loop
        c := jsonb_set(c, array[k], circuito_lista(c->k, nombre, not p_quitar), true);
      end loop;
      g := jsonb_set(g, '{meta,comp}', c, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $function$;

grant execute on function public.circuito_ins_apuntar(boolean) to authenticated;
grant execute on function public.circuito_comp_apuntar(text, boolean) to authenticated;
grant execute on function public.circuito_hueco(text, text) to authenticated;
grant execute on function public.circuito_cierre(text, text) to authenticated;

-- Los ya apuntados al circuito completo pasan a estar también en «invierno» (una sola vez)
update rounds set match_groups = (select jsonb_agg(case when g ? 'meta' then jsonb_set(g, '{meta,comp,invierno}', coalesce(g->'players', '[]'::jsonb), true) else g end) from jsonb_array_elements(match_groups) g)
 where round_name = 'Inscripción Circuito' and course_id is null and not (match_groups->0->'meta'->'comp' ? 'invierno');
