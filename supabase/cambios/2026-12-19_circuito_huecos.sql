-- Qué liga va en cada hueco del Circuito 2027 (19-dic-2026). Solo el administrador. SOLO base de PRUEBAS por ahora; a la REAL solo con permiso de Carlos.
-- Se guarda en la fila «Inscripción Circuito» del grupo: match_groups[0].meta.huecos = { navidad: 'CODIGOLIGA', ... }.
-- No se toca la fila de la liga (así ningún guardado de la liga puede borrar la asignación). Una liga solo puede estar en un hueco.
create or replace function public.circuito_hueco(p_hueco text, p_code text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; h jsonb; gid uuid := mi_grupo();
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_hueco not in ('ryder1','navidad','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Hueco no válido.'; end if;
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
end; $$;
grant execute on function public.circuito_hueco(text, text) to authenticated;
