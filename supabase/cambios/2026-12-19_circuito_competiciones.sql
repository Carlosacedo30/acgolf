-- Apuntarse a cada competición del circuito por separado (Carlos, 19-dic-2026). SOLO base de PRUEBAS por ahora; a la REAL solo con permiso de Carlos.
-- En la fila «Inscripción Circuito»: match_groups[0].meta.comp = { ryder1:[nombres], navidad:[...], ... }.
-- Apuntarse al circuito completo = apuntarse a las 7 (y salir en «players»). Quitarse del circuito = quitarse de las 7.
-- Cada uno puede apuntarse o quitarse de una competición hasta su fecha de cierre (la 2.ª jornada en las ligas; el día de la Ryder).
create or replace function public.circuito_lista(p_lista jsonb, p_nombre text, p_agregar boolean)
returns jsonb language plpgsql immutable as $$
declare n text; r jsonb := '[]'::jsonb;
begin
  for n in select jsonb_array_elements_text(coalesce(p_lista, '[]'::jsonb)) loop
    if lower(translate(n, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) <> lower(translate(p_nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) then r := r || to_jsonb(n); end if;
  end loop;
  if p_agregar then r := r || to_jsonb(p_nombre); end if;
  return r;
end; $$;

create or replace function public.circuito_ins_apuntar(p_quitar boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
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
      foreach k in array array['ryder1','navidad','gur1','liga2','gur2','ryder2','liga3'] loop
        c := jsonb_set(c, array[k], circuito_lista(c->k, nombre, not p_quitar), true);
      end loop;
      g := jsonb_set(g, '{meta,comp}', c, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $$;

create or replace function public.circuito_comp_apuntar(p_comp text, p_quitar boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; c jsonb; cierre date;
begin
  cierre := case p_comp when 'ryder1' then date '2027-01-03' when 'navidad' then date '2027-01-31' when 'liga2' then date '2027-05-09'
                        when 'gur2' then date '2027-05-05' when 'ryder2' then date '2027-06-13' when 'liga3' then date '2027-09-26' else null end;
  if p_comp not in ('ryder1','navidad','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Competición no válida.'; end if;
  if cierre is null or (now() at time zone 'Europe/Madrid')::date > cierre then raise exception 'La inscripción de esta competición está cerrada.'; end if;
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = mi_grupo() order by created_at desc limit 1 for update;
  if not found then raise exception 'La inscripción al circuito aún no está abierta.'; end if;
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
end; $$;
grant execute on function public.circuito_ins_apuntar(boolean) to authenticated;
grant execute on function public.circuito_comp_apuntar(text, boolean) to authenticated;

-- Los que ya estaban apuntados al circuito completo pasan a estar en las 7 competiciones (se hace una sola vez al aplicar este archivo)
update rounds set match_groups = (
  select jsonb_agg(case when g ? 'meta' then jsonb_set(g, '{meta,comp}',
      (select jsonb_object_agg(k, coalesce(g->'players', '[]'::jsonb)) from unnest(array['ryder1','navidad','gur1','liga2','gur2','ryder2','liga3']) k) || coalesce(g->'meta'->'comp', '{}'::jsonb), true) else g end)
  from jsonb_array_elements(match_groups) g)
 where round_name = 'Inscripción Circuito' and course_id is null and not (match_groups->0->'meta' ? 'comp');
