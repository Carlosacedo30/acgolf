-- Inscripción al Circuito 2027 (19-dic-2026). SOLO base de PRUEBAS por ahora. Nada a la REAL sin permiso de Carlos.
-- Una fila de «rounds» por grupo: round_name 'Inscripción Circuito', sin campo. match_groups = [ { meta:{circuito, cerrada, hasta}, players:[nombres completos] } ]
-- Solo el administrador abre/cierra/quita; cualquier miembro del grupo se apunta o se quita él mismo.
create or replace function public.circuito_ins_leer()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r record;
begin
  if not exists (select 1 from perfiles where user_id = auth.uid()) then return null; end if;
  select id, code, match_groups, updated_at into r from rounds
   where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = mi_grupo()
   order by created_at desc limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'code', r.code, 'match_groups', r.match_groups, 'updated_at', r.updated_at);
end; $$;

create or replace function public.circuito_ins_admin(p_accion text, p_nombre text default null, p_hasta text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; pl jsonb; n text; gid uuid := mi_grupo();
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = gid order by created_at desc limit 1 for update;
  if not found then
    if p_accion <> 'abrir' then raise exception 'La inscripción aún no está abierta.'; end if;
    insert into rounds (code, round_name, course_id, match_groups, grupo_id)
    values ('CIR27' || upper(substr(replace(gid::text, '-', ''), 1, 5)), 'Inscripción Circuito', null,
            jsonb_build_array(jsonb_build_object('meta', jsonb_build_object('circuito', '2027', 'cerrada', false, 'hasta', coalesce(nullif(p_hasta, ''), '2027-01-02')), 'players', '[]'::jsonb)), gid);
  else
    for g in select * from jsonb_array_elements(r.match_groups) loop
      if g ? 'meta' then
        if p_accion = 'abrir' then g := jsonb_set(g, '{meta,cerrada}', 'false'::jsonb); if nullif(p_hasta, '') is not null then g := jsonb_set(g, '{meta,hasta}', to_jsonb(p_hasta)); end if;
        elsif p_accion = 'cerrar' then g := jsonb_set(g, '{meta,cerrada}', 'true'::jsonb);
        elsif p_accion = 'quitar' then
          pl := '[]'::jsonb;
          for n in select jsonb_array_elements_text(coalesce(g->'players', '[]'::jsonb)) loop
            if lower(translate(n, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) <> lower(translate(coalesce(p_nombre, ''), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) then pl := pl || to_jsonb(n); end if;
          end loop;
          g := jsonb_set(g, '{players}', pl);
        end if;
      end if;
      nuevo := nuevo || jsonb_build_array(g);
    end loop;
    update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  end if;
  return circuito_ins_leer();
end; $$;

create or replace function public.circuito_ins_apuntar(p_quitar boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; pl jsonb; n text; cerrada boolean := false; hasta text;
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
      pl := '[]'::jsonb;
      for n in select jsonb_array_elements_text(coalesce(g->'players', '[]'::jsonb)) loop
        if lower(translate(n, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) <> lower(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) then pl := pl || to_jsonb(n); end if;
      end loop;
      if not p_quitar then pl := pl || to_jsonb(nombre); end if;
      g := jsonb_set(g, '{players}', pl);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $$;
grant execute on function public.circuito_ins_leer() to authenticated;
grant execute on function public.circuito_ins_admin(text, text, text) to authenticated;
grant execute on function public.circuito_ins_apuntar(boolean) to authenticated;
