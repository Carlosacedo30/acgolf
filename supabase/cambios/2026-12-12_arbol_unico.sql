-- 2026-12-12 · Árbol de Navidad ÚNICO para Los Iscariotes y Los Domingueros (petición de Carlos, 12-dic-2026).
-- Quien es miembro de cualquiera de los dos grupos ve el MISMO árbol: los birdies/águilas de los dos grupos juntos.
-- Quien no es de ninguno de los dos sigue viendo solo lo de su grupo (como antes). Solo lectura.
-- (En la base de PRUEBAS la lista de nombres de grupos es: 'CARLOS GOLF', 'pruebas'.)

create or replace function public.arbol_grupos() returns setof uuid
language sql stable security definer set search_path = public as $$
  select g.id from grupos g where g.nombre in ('Los Iscariotes', 'Los Domingueros')
$$;

-- Grupos cuyos birdies ve quien pregunta
create or replace function public.arbol_visibles() returns setof uuid
language sql stable security definer set search_path = public as $$
  select a.id from (select arbol_grupos() as id) a
   where exists (select 1 from miembros m where m.user_id = auth.uid() and m.grupo_id in (select arbol_grupos()))
  union
  select p.grupo_id from perfiles p
   where p.user_id = auth.uid()
     and not exists (select 1 from miembros m where m.user_id = auth.uid() and m.grupo_id in (select arbol_grupos()))
$$;

-- ¿El árbol que ve es el unido de los dos grupos?
create or replace function public.arbol_es_unido() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from miembros m where m.user_id = auth.uid() and m.grupo_id in (select arbol_grupos()))
$$;

create or replace function public.arbol_birdies(p_desde timestamptz, p_hasta timestamptz)
returns table(nombre text, dif int, hoyo int, cuando timestamptz)
language sql stable security definer set search_path = public as $$
  select r.match_groups->k.grupo->'players'->>k.jugador_idx as nombre,
         (k.golpes - (r.course_par->>(k.hoyo-1))::int) as dif, k.hoyo, k.updated_at
  from marcas k join rounds r on r.code = k.round_code
  where auth.uid() is not null
    and r.grupo_id in (select arbol_visibles())
    and k.updated_at >= p_desde and k.updated_at <= p_hasta and k.golpes > 0
    and (k.golpes - (r.course_par->>(k.hoyo-1))::int) <= -1
$$;

-- Foto/avatar y hándicap de los jugadores del árbol (las tablas solo dejan ver los del propio grupo)
create or replace function public.arbol_jugadores()
returns table(nombre text, tipo text, valor text, hcp numeric)
language sql stable security definer set search_path = public as $$
  select distinct on (m.player_name) m.player_name, a.tipo, a.valor, h.hcp
  from miembros m
  left join avatares a on a.grupo_id = m.grupo_id and a.player_name = m.player_name
  left join hcp_global h on h.user_id = m.user_id
  where auth.uid() is not null and m.grupo_id in (select arbol_visibles())
  order by m.player_name, a.actualizado_en desc nulls last
$$;

revoke all on function public.arbol_grupos(), public.arbol_visibles(), public.arbol_es_unido(), public.arbol_jugadores(), public.arbol_birdies(timestamptz,timestamptz) from public, anon;
grant execute on function public.arbol_es_unido(), public.arbol_jugadores(), public.arbol_birdies(timestamptz,timestamptz) to authenticated;
