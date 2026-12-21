-- Grupo hermano (norma de Carlos, 21-dic-2026): las ligas de Los Domingueros dan SIEMPRE 2 jugadores a la final del circuito de Los Iscariotes.
-- Los jugadores de Los Domingueros NO entran en el grupo de Los Iscariotes: solo se leen los resultados de sus ligas.
-- Solo PRUEBAS. Para deshacer: drop function circuito_hermano_*; alter table grupos drop column hermano_de; y volver a poner circuito_hueco de 2026-12-21_circuito_ocho_competiciones.sql
alter table public.grupos add column if not exists hermano_de uuid references public.grupos(id) on delete set null;

-- Solo el super administrador marca qué grupo es hermano de cuál
create or replace function public.circuito_hermano_activar(p_hermano uuid, p_de uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not es_super_admin() then raise exception 'Solo el super administrador'; end if;
  update grupos set hermano_de = p_de where id = p_hermano and id <> coalesce(p_de, '00000000-0000-0000-0000-000000000000'::uuid);
end; $$;

-- Ligas de los grupos hermanos del mío (para elegirlas en un hueco y calcular su clasificación)
create or replace function public.circuito_hermano_ligas() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'grupo_id', r.grupo_id, 'grupo', g.nombre, 'match_groups', r.match_groups,
         'updated_at', r.updated_at, 'created_at', r.created_at) order by r.created_at desc), '[]'::jsonb)
  from rounds r join grupos g on g.id = r.grupo_id
  where r.round_name = 'Liga de amigos' and r.course_id is null and g.hermano_de = mi_grupo();
$$;

-- Partidas (jornadas) de esas ligas, por código
create or replace function public.circuito_hermano_rondas(p_codes text[]) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'course_id', r.course_id, 'match_groups', r.match_groups)), '[]'::jsonb)
  from rounds r join grupos g on g.id = r.grupo_id
  where r.code = any(coalesce(p_codes, '{}'::text[])) and g.hermano_de = mi_grupo();
$$;

-- Jugadores con cuenta de los grupos hermanos (solo ellos puntúan)
create or replace function public.circuito_hermano_cuentas() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(m.player_name), '[]'::jsonb)
  from miembros m join grupos g on g.id = m.grupo_id
  where g.hermano_de = mi_grupo() and nullif(btrim(m.player_name), '') is not null;
$$;

grant execute on function public.circuito_hermano_ligas(), public.circuito_hermano_rondas(text[]), public.circuito_hermano_cuentas() to authenticated;
revoke all on function public.circuito_hermano_activar(uuid, uuid) from public;
grant execute on function public.circuito_hermano_activar(uuid, uuid) to authenticated;

-- circuito_hueco: ahora acepta también una liga de un grupo hermano
create or replace function public.circuito_hueco(p_hueco text, p_code text DEFAULT NULL::text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; h jsonb; gid uuid := mi_grupo();
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_hueco not in ('ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Hueco no válido.'; end if;
  if nullif(p_code, '') is not null and not exists (select 1 from rounds x where x.code = p_code and x.round_name = 'Liga de amigos'
       and (x.grupo_id = gid or x.grupo_id in (select id from grupos where hermano_de = gid))) then
    raise exception 'Esa liga no es de tu grupo ni de un grupo hermano.';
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
