-- 2-dic-2026: cualquier jugador del grupo puede quitar de la partida a quien no ha llegado o no tiene móvil,
-- SOLO mientras nadie ha anotado ningún golpe en ese grupo (pantalla del círculo, botón «Quitar a un jugador»).
-- Hace lo mismo que «Me retiro»: no se guarda nada suyo y se rehace el círculo. Con golpes ya anotados lo hace el administrador (retirar_jugador_admin).
create or replace function public.quitar_jugador(p_code text, p_grupo integer, p_idx integer) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare yo int := _mi_idx(p_code, p_grupo);
begin
  if yo is null then raise exception 'Solo un jugador de este grupo puede quitar a otro'; end if;
  if p_idx = yo then raise exception 'Para salirte tú, usa «Me retiro»'; end if;
  if exists (select 1 from marcas where round_code = p_code and grupo = p_grupo and golpes is not null) then
    raise exception 'Ya se han apuntado golpes: ya no se puede quitar a nadie desde aquí. Avisa al administrador.';
  end if;
  return me_retiro_idx(p_code, p_grupo, p_idx);
end $f$;
grant execute on function public.quitar_jugador(text,integer,integer) to authenticated;
