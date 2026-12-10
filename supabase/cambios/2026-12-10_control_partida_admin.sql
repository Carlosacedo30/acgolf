-- Control de partida del administrador (norma de Carlos, 10-dic-2026)
-- Solo el administrador del grupo de la partida (o el super administrador).
-- 1) apuntar_golpe_admin: apunta o corrige el golpe de un jugador en un hoyo (queda igual en su tarjeta y en la del marcador).
-- 2) abrir_tarjeta_admin: abre una tarjeta cerrada o entregada para poder corregirla (después se vuelve a cerrar con cerrar_tarjeta_admin).
-- «Retirar» ya existe: retirar_jugador_admin. Solo en PRUEBAS hasta que Carlos dé permiso para la real.

create or replace function public._soy_admin_de_partida(p_code text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from rounds r join miembros m on m.grupo_id = r.grupo_id and m.user_id = auth.uid() and m.es_admin where r.code = p_code)
      or coalesce(es_super_admin(), false);
$$;

create or replace function public.apuntar_golpe_admin(p_code text, p_grupo integer, p_idx integer, p_hoyo integer, p_golpes integer)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare r rounds%rowtype; g jsonb; sc jsonb; pl jsonb; n int;
begin
  if not _soy_admin_de_partida(p_code) then raise exception 'Solo el administrador puede apuntar golpes de otro jugador'; end if;
  if p_hoyo is null or p_hoyo < 1 or p_hoyo > 18 then raise exception 'Hoyo no válido'; end if;
  if p_golpes is not null and (p_golpes < 1 or p_golpes > 20) then raise exception 'Golpes no válidos'; end if;
  select * into r from rounds where code = p_code for update;
  if not found then raise exception 'No existe esta partida'; end if;
  g := r.match_groups -> p_grupo;
  if g is null then raise exception 'No existe ese grupo'; end if;
  n := jsonb_array_length(coalesce(g->'players','[]'::jsonb));
  if p_idx is null or p_idx < 0 or p_idx >= n then raise exception 'No existe ese jugador en la partida'; end if;
  if exists (select 1 from tarjetas_validadas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx)
     or exists (select 1 from entregas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx) then
    raise exception 'La tarjeta está cerrada: ábrela primero';
  end if;
  sc := coalesce(g->'scores','{}'::jsonb);
  pl := coalesce(sc->(p_idx::text),'{}'::jsonb);
  if p_golpes is null then pl := pl - (p_hoyo::text); else pl := pl || jsonb_build_object(p_hoyo::text, p_golpes::text); end if;
  sc := sc || jsonb_build_object(p_idx::text, pl);
  g := g || jsonb_build_object('scores', sc);
  update rounds set match_groups = jsonb_set(match_groups, array[p_grupo::text], g), updated_at = now() where code = p_code;
  -- En las partidas con marcadores, el golpe también queda en la hoja de su marcador para que coincidan
  if es_partida_liga(p_code) then
    if p_golpes is null then
      delete from marcas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx and hoyo = p_hoyo;
    else
      insert into marcas (round_code, grupo, jugador_idx, hoyo, golpes, user_id, updated_at)
      values (p_code, p_grupo, p_idx, p_hoyo, p_golpes, auth.uid(), now())
      on conflict (round_code, grupo, jugador_idx, hoyo) do update set golpes = excluded.golpes, user_id = excluded.user_id, updated_at = now();
    end if;
  end if;
  return true;
end; $$;

create or replace function public.abrir_tarjeta_admin(p_code text, p_grupo integer, p_idx integer)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not _soy_admin_de_partida(p_code) then raise exception 'Solo el administrador puede abrir una tarjeta'; end if;
  delete from tarjetas_validadas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx;
  delete from entregas where round_code = p_code and grupo = p_grupo and jugador_idx = p_idx;
  return true;
end; $$;

revoke all on function public._soy_admin_de_partida(text) from public, anon;
revoke all on function public.apuntar_golpe_admin(text,integer,integer,integer,integer) from public, anon;
revoke all on function public.abrir_tarjeta_admin(text,integer,integer) from public, anon;
grant execute on function public.apuntar_golpe_admin(text,integer,integer,integer,integer) to authenticated;
grant execute on function public.abrir_tarjeta_admin(text,integer,integer) to authenticated;
grant execute on function public._soy_admin_de_partida(text) to authenticated;

-- «Retirar» y «Cerrar tarjeta» del administrador valen también para el super administrador (antes solo administradores del grupo)
create or replace function public.retirar_jugador_admin(p_code text, p_grupo integer, p_idx integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not _soy_admin_de_partida(p_code) then
    raise exception 'Solo el administrador puede retirar a un jugador';
  end if;
  return me_retiro_idx(p_code, p_grupo, p_idx);
end; $$;

create or replace function public.cerrar_tarjeta_admin(p_code text, p_grupo integer, p_idx integer)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_nombre text;
begin
  if not _soy_admin_de_partida(p_code) then
    raise exception 'Solo el administrador puede cerrar tarjetas';
  end if;
  select trim(p.name) into v_nombre from rounds r cross join lateral jsonb_array_elements_text(r.match_groups->p_grupo->'players') with ordinality p(name, ord)
   where r.code = p_code and p.ord - 1 = p_idx;
  if v_nombre is null then raise exception 'No existe ese jugador en la partida'; end if;
  insert into tarjetas_validadas (round_code, grupo, jugador_idx, player_name, origen, nota)
  values (p_code, p_grupo, p_idx, v_nombre, 'administrador', 'Cerrada por el administrador')
  on conflict do nothing;
  return true;
end; $$;
