-- Eventos con otros grupos (norma de Carlos, 21-dic-2026): solo el grupo marcado «con_otros» (Los Iscariotes) puede invitar a otro grupo.
-- El otro grupo tiene que ACEPTAR antes de que se apunten sus jugadores. Hándicap y ligas siguen en el grupo de cada jugador.
-- Los jugadores invitados NO entran en el grupo de Los Iscariotes: siguen en el suyo (no salen en sus listas, ligas ni hándicap).
-- Solo PRUEBAS. Para deshacer: drop function eog_*; drop table eventos_invitacion; alter table grupos drop column con_otros;
alter table public.grupos add column if not exists con_otros boolean not null default false;

create table if not exists public.eventos_invitacion (
  id uuid primary key default gen_random_uuid(),
  grupo_origen uuid not null references public.grupos(id) on delete cascade,
  grupo_invitado uuid not null references public.grupos(id) on delete cascade,
  tipo text not null default 'ryder' check (tipo = 'ryder'),   -- Carlos, 21-dic: invitar a otro grupo es SOLO para las Ryder
  titulo text not null check (char_length(titulo) between 1 and 60),
  fecha date,
  lugar text check (lugar is null or char_length(lugar) <= 60),
  estado text not null default 'pendiente' check (estado in ('pendiente','aceptada','rechazada','cancelada')),
  jugadores jsonb not null default '[]'::jsonb,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  respondido_en timestamptz,
  check (grupo_origen <> grupo_invitado)
);
alter table public.eventos_invitacion enable row level security;   -- sin políticas: solo se toca con las funciones de abajo

-- Solo el super administrador marca qué grupo puede organizar con otros
create or replace function public.eog_activar(p_grupo uuid, p_si boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not es_super_admin() then raise exception 'Solo el super administrador'; end if;
  update grupos set con_otros = coalesce(p_si, false) where id = p_grupo;
end; $$;

create or replace function public.eog_puede() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select con_otros from grupos where id = mi_grupo()), false) and is_admin('');
$$;

create or replace function public.eog_grupos() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not eog_puede() then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre) order by nombre) from grupos where id <> mi_grupo()), '[]'::jsonb);
end; $$;

create or replace function public.eog_leer() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare g uuid := mi_grupo(); adm boolean := is_admin(''); puede boolean := eog_puede(); yo uuid := auth.uid();
begin
  return jsonb_build_object(
    'puede', puede, 'admin', adm,
    'enviadas', case when puede then coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'titulo', e.titulo, 'fecha', e.fecha, 'lugar', e.lugar, 'estado', e.estado,
        'grupo', gi.nombre, 'jugadores', e.jugadores) order by e.fecha nulls last, e.creado_en)
        from eventos_invitacion e join grupos gi on gi.id = e.grupo_invitado
        where e.grupo_origen = g and e.estado <> 'cancelada' and (e.fecha is null or e.fecha >= current_date - 1)), '[]'::jsonb) else '[]'::jsonb end,
    'recibidas', case when adm then coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'titulo', e.titulo, 'fecha', e.fecha, 'lugar', e.lugar, 'estado', e.estado,
        'grupo', go2.nombre, 'cuantos', jsonb_array_length(e.jugadores)) order by e.fecha nulls last, e.creado_en)
        from eventos_invitacion e join grupos go2 on go2.id = e.grupo_origen
        where e.grupo_invitado = g and e.estado in ('pendiente','aceptada') and (e.fecha is null or e.fecha >= current_date - 1)), '[]'::jsonb) else '[]'::jsonb end,
    'mias', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'titulo', e.titulo, 'fecha', e.fecha, 'lugar', e.lugar, 'grupo', go3.nombre) order by e.fecha nulls last)
        from eventos_invitacion e join grupos go3 on go3.id = e.grupo_origen
        where e.estado = 'aceptada' and (e.fecha is null or e.fecha >= current_date)
          and exists (select 1 from jsonb_array_elements(e.jugadores) j where j->>'user_id' = yo::text)), '[]'::jsonb));
end; $$;

create or replace function public.eog_invitar(p_grupo uuid, p_titulo text, p_fecha date, p_lugar text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not eog_puede() then raise exception 'Esta opción es solo para el administrador de Los Iscariotes.'; end if;
  if p_grupo is null or p_grupo = mi_grupo() or not exists (select 1 from grupos where id = p_grupo) then raise exception 'Elige otro grupo.'; end if;
  if nullif(btrim(p_titulo), '') is null or char_length(btrim(p_titulo)) > 60 then raise exception 'Pon un nombre de hasta 60 letras.'; end if;
  if p_fecha is null or p_fecha < current_date then raise exception 'Elige una fecha desde hoy.'; end if;
  if exists (select 1 from eventos_invitacion where grupo_origen = mi_grupo() and grupo_invitado = p_grupo and fecha = p_fecha
             and lower(titulo) = lower(btrim(p_titulo)) and estado in ('pendiente','aceptada')) then raise exception 'Ya hay una invitación igual para ese grupo.'; end if;
  insert into eventos_invitacion(grupo_origen, grupo_invitado, titulo, fecha, lugar) values (mi_grupo(), p_grupo, btrim(p_titulo), p_fecha, nullif(btrim(coalesce(p_lugar,'')), ''));
  return eog_leer();
end; $$;

create or replace function public.eog_responder(p_id uuid, p_acepta boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin('') then raise exception 'Solo el administrador del grupo puede responder.'; end if;
  update eventos_invitacion set estado = case when p_acepta then 'aceptada' else 'rechazada' end, respondido_en = now()
   where id = p_id and grupo_invitado = mi_grupo() and estado = 'pendiente';
  if not found then raise exception 'Esta invitación ya no se puede responder.'; end if;
  return eog_leer();
end; $$;

create or replace function public.eog_cancelar(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not eog_puede() then raise exception 'No puedes hacer esto.'; end if;
  update eventos_invitacion set estado = 'cancelada' where id = p_id and grupo_origen = mi_grupo() and estado in ('pendiente','aceptada');
  if not found then raise exception 'No se puede cancelar.'; end if;
  return eog_leer();
end; $$;

-- Jugadores del grupo invitado: solo cuando ya ha aceptado
create or replace function public.eog_miembros(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare gi uuid;
begin
  if not eog_puede() then raise exception 'No puedes hacer esto.'; end if;
  select grupo_invitado into gi from eventos_invitacion where id = p_id and grupo_origen = mi_grupo() and estado = 'aceptada';
  if gi is null then raise exception 'El otro grupo todavía no ha aceptado.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', user_id, 'nombre', player_name) order by player_name) from miembros where grupo_id = gi and nullif(btrim(player_name),'') is not null), '[]'::jsonb);
end; $$;

create or replace function public.eog_apuntar(p_id uuid, p_jugadores jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare gi uuid; lista jsonb;
begin
  if not eog_puede() then raise exception 'No puedes hacer esto.'; end if;
  select grupo_invitado into gi from eventos_invitacion where id = p_id and grupo_origen = mi_grupo() and estado = 'aceptada';
  if gi is null then raise exception 'El otro grupo todavía no ha aceptado.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nombre', m.player_name) order by m.player_name), '[]'::jsonb) into lista
    from miembros m where m.grupo_id = gi and m.user_id::text in (select jsonb_array_elements_text(coalesce(p_jugadores, '[]'::jsonb)));
  update eventos_invitacion set jugadores = lista where id = p_id;
  return eog_leer();
end; $$;

grant execute on function public.eog_puede(), public.eog_grupos(), public.eog_leer(), public.eog_invitar(uuid,text,date,text), public.eog_responder(uuid,boolean),
  public.eog_cancelar(uuid), public.eog_miembros(uuid), public.eog_apuntar(uuid,jsonb) to authenticated;
revoke all on function public.eog_activar(uuid, boolean) from public;
grant execute on function public.eog_activar(uuid, boolean) to authenticated;
