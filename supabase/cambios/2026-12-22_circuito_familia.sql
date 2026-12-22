-- 22-dic-2026 (Carlos): Los Iscariotes y Los Domingueros (grupo hermano) comparten UN circuito, el de Los Iscariotes.
-- El resto de grupos tiene el suyo propio y no ve nada de los demás.
-- Desde el grupo hermano solo gestiona el circuito quien además es administrador del grupo principal.
create or replace function public.circuito_id()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select hermano_de from grupos where id = mi_grupo()), mi_grupo());
$$;

create or replace function public.circuito_puede()
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin('') and (circuito_id() = mi_grupo()
     or exists (select 1 from miembros where user_id = auth.uid() and grupo_id = circuito_id() and es_admin));
$$;

create or replace function public.circuito_grupo()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'principal', circuito_id() = mi_grupo(),
    'iscariotes', circuito_id() = '00000000-0000-0000-0000-000000000001'::uuid,
    'mio', (select nombre from grupos where id = mi_grupo()),
    'nombres', (select jsonb_agg(nombre order by (hermano_de is not null), nombre) from grupos where id = circuito_id() or hermano_de = circuito_id()),
    'puede', circuito_puede());
$$;

create or replace function public.circuito_ins_leer()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  if not exists (select 1 from perfiles where user_id = auth.uid()) then return null; end if;
  select id, code, match_groups, updated_at into r from rounds
   where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = circuito_id()
   order by created_at desc limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'code', r.code, 'match_groups', r.match_groups, 'updated_at', r.updated_at);
end; $$;

-- Ligas, partidas y jugadores de los OTROS grupos de la misma familia
create or replace function public.circuito_hermano_ligas()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'grupo_id', r.grupo_id, 'grupo', g.nombre, 'match_groups', r.match_groups,
         'updated_at', r.updated_at, 'created_at', r.created_at) order by r.created_at desc), '[]'::jsonb)
  from rounds r join grupos g on g.id = r.grupo_id
  where r.round_name = 'Liga de amigos' and r.course_id is null and g.id <> mi_grupo() and (g.id = circuito_id() or g.hermano_de = circuito_id());
$$;

create or replace function public.circuito_hermano_rondas(p_codes text[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'course_id', r.course_id, 'match_groups', r.match_groups)), '[]'::jsonb)
  from rounds r join grupos g on g.id = r.grupo_id
  where r.code = any(coalesce(p_codes, '{}'::text[])) and g.id <> mi_grupo() and (g.id = circuito_id() or g.hermano_de = circuito_id());
$$;

create or replace function public.circuito_hermano_cuentas()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(m.player_name), '[]'::jsonb)
  from miembros m join grupos g on g.id = m.grupo_id
  where g.id <> mi_grupo() and (g.id = circuito_id() or g.hermano_de = circuito_id()) and nullif(btrim(m.player_name), '') is not null;
$$;

create or replace function public.circuito_ryder()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'match_groups', x.match_groups, 'updated_at', x.updated_at) order by x.created_at desc), '[]'::jsonb)
  from (select * from rounds where round_name = 'Ryder Cup' and grupo_id = circuito_id() order by created_at desc limit 30) x;
$$;

-- Enlazar ligas y editar los hoyos: sobre el circuito compartido (el resto de cada función no cambia)
do $$
declare f text; d text;
begin
  foreach f in array array['circuito_hueco','circuito_hueco_cfg'] loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    if d like '%circuito_puede%' then continue; end if;
    if d not like '%gid uuid := mi_grupo();%' or d not like '%if not is_admin('''') then%' then raise exception 'La función % no es la esperada', f; end if;
    d := replace(d, 'gid uuid := mi_grupo();', 'gid uuid := circuito_id();');
    d := replace(d, 'if not is_admin('''') then', 'if not circuito_puede() then');
    execute d;
  end loop;
end $$;

grant execute on function public.circuito_grupo(), public.circuito_ryder() to authenticated;
