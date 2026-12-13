-- 2026-12-13 · Ryder: correo a cada jugador con SU partido (rival, golpes) y acceso directo.
-- SOLO en PRUEBAS (qjtsjcfalettgvrlwwnr) hasta que Carlos dé permiso para la real.
-- La función no manda nada: devuelve a quién y qué. El que envía es la función «avisar-ryder» (Brevo).
-- Reglas: solo el administrador del grupo de la Ryder; los jugadores se buscan por nombre en CUALQUIER grupo
-- (así llegan también a los que están en otro grupo); quien tiene «sin correos» no recibe, y se devuelve en «sin».

create table if not exists public.ryder_avisos (
  id bigserial primary key,
  ronda_id uuid not null references public.rounds(id) on delete cascade,
  enviado_por uuid,
  enviado_en timestamptz not null default now(),
  correos int not null default 0
);
alter table public.ryder_avisos enable row level security;
revoke all on public.ryder_avisos from anon, authenticated;

create or replace function public._aviso_ryder(
  p_user uuid, p_code text, p_numeros jsonb default '[]'::jsonb, p_solo text[] default null, p_simular boolean default true)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  r record; meta jsonb := '{}'::jsonb; g jsonb; i int := -1; lado int; nom text; rival text; n jsonb;
  hp numeric; hr numeric; ja int; jb int; ra int; rb int;
  lista jsonb := '[]'::jsonb; sin jsonb := '[]'::jsonb; solo text[]; uid uuid; mail text; nocorreo boolean; hay boolean;
  nombres_a text[]; nombres_b text[]; equipo text; color text; eq_riv text;
begin
  select id, grupo_id, code, course_name, round_name, match_groups into r
    from rounds where code = upper(trim(p_code)) and round_name = 'Ryder Cup' order by created_at desc limit 1;
  if r is null then raise exception 'No existe esa Ryder'; end if;
  if not exists (select 1 from miembros where user_id = p_user and grupo_id = r.grupo_id and es_admin) then
    raise exception 'Solo el administrador puede mandar los partidos';
  end if;
  select coalesce(x->'meta', '{}'::jsonb) into meta from jsonb_array_elements(r.match_groups) x where x ? 'meta' limit 1;
  solo := case when p_solo is null then null else array(select sin_acentos(lower(trim(s))) from unnest(p_solo) s) end;

  for g in select * from jsonb_array_elements(r.match_groups) loop
    continue when not (g ? 'duelo');
    i := i + 1;
    n := case when jsonb_typeof(p_numeros) = 'array' then coalesce(p_numeros->i, '{}'::jsonb) else '{}'::jsonb end;
    ja := case when jsonb_typeof(n->'ja') = 'number' and (n->>'ja')::numeric between -10 and 90 then round((n->>'ja')::numeric)::int end;
    jb := case when jsonb_typeof(n->'jb') = 'number' and (n->>'jb')::numeric between -10 and 90 then round((n->>'jb')::numeric)::int end;
    ra := case when jsonb_typeof(n->'ra') = 'number' and (n->>'ra')::numeric between 0 and 90 then round((n->>'ra')::numeric)::int end;
    rb := case when jsonb_typeof(n->'rb') = 'number' and (n->>'rb')::numeric between 0 and 90 then round((n->>'rb')::numeric)::int end;
    nombres_a := array(select jsonb_array_elements_text(coalesce(g->'a', '[]'::jsonb)));
    nombres_b := array(select jsonb_array_elements_text(coalesce(g->'b', '[]'::jsonb)));
    for lado in 1..2 loop
      foreach nom in array (case when lado = 1 then nombres_a else nombres_b end) loop
        continue when trim(nom) = '';
        continue when solo is not null and not (sin_acentos(lower(trim(nom))) = any(solo));
        rival := array_to_string(case when lado = 1 then nombres_b else nombres_a end, ' / ');
        equipo := case when lado = 1 then meta->>'nombreA' else meta->>'nombreB' end;
        color := case when lado = 1 then meta->>'colorA' else meta->>'colorB' end;
        eq_riv := case when lado = 1 then meta->>'nombreB' else meta->>'nombreA' end;
        -- ¿quién es? (por nombre, en cualquier grupo; si ha quitado los correos en alguno, no se le manda)
        select u.id, u.email, not bool_and(not m.sin_correos) into uid, mail, nocorreo
          from miembros m join auth.users u on u.id = m.user_id
          where sin_acentos(trim(m.player_name)) = sin_acentos(trim(nom)) and u.email is not null
          group by u.id, u.email limit 1;
        if uid is null then
          select exists(select 1 from miembros m where sin_acentos(trim(m.player_name)) = sin_acentos(trim(nom))) into hay;
          sin := sin || jsonb_build_array(jsonb_build_object('nombre', nom, 'equipo', equipo, 'motivo',
            case when hay then 'no tiene correo en su cuenta' else 'no encuentro su cuenta en la app' end));
        elsif nocorreo then
          sin := sin || jsonb_build_array(jsonb_build_object('nombre', nom, 'equipo', equipo, 'motivo', 'tiene los correos desactivados'));
        else
          lista := lista || jsonb_build_array(jsonb_build_object('email', mail, 'nombre', nom, 'partido', i, 'equipo', equipo,
            'color', color, 'color_rival', case when lado = 1 then meta->>'colorB' else meta->>'colorA' end, 'rival', rival, 'equipo_rival', eq_riv,
            'hcp', case when lado = 1 then g->'ha'->>0 else g->'hb'->>0 end,
            'hcp_rival', case when lado = 1 then g->'hb'->>0 else g->'ha'->>0 end,
            'juego', case when lado = 1 then ja else jb end, 'juego_rival', case when lado = 1 then jb else ja end,
            'recibe', case when lado = 1 then ra else rb end, 'recibe_rival', case when lado = 1 then rb else ra end));
        end if;
        uid := null; mail := null; nocorreo := null;
      end loop;
    end loop;
  end loop;

  if not p_simular and jsonb_array_length(lista) > 0 then
    insert into ryder_avisos (ronda_id, enviado_por, correos) values (r.id, p_user, jsonb_array_length(lista));
  end if;
  return jsonb_build_object('code', r.code, 'campo', r.course_name, 'fecha', meta->>'date', 'titulo', coalesce(meta->>'titulo', 'Ryder Cup'),
    'grupo', (select nombre from grupos where id = r.grupo_id), 'para', lista, 'sin', sin);
end; $function$;

-- Solo el servicio de envíos (la función «avisar-ryder») puede llamarla: comprueba el administrador por el parámetro p_user.
revoke all on function public._aviso_ryder(uuid, text, jsonb, text[], boolean) from public, anon, authenticated;
grant execute on function public._aviso_ryder(uuid, text, jsonb, text[], boolean) to service_role;
