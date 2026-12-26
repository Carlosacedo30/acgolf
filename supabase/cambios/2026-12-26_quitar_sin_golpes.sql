-- 26-dic-2026 (Carlos): quitar de una partida SIN marcadores a quien no tiene ningún golpe («no ha venido»).
-- Lo puede hacer cualquiera de la partida. Si el jugador tiene algún golpe, no se toca. Aplicada en PRUEBAS y en la REAL el 26-dic (permiso de Carlos).
-- Para volver atrás: drop function public.quitar_sin_golpes(text, integer, text);
create or replace function public.quitar_sin_golpes(p_code text, p_group integer, p_nombre text)
returns boolean language plpgsql set search_path to 'public' as $f$
declare rid uuid; mg jsonb; g jsonb; sc jsonb; nuevo jsonb := '{}'::jsonb; idx int; k text; v jsonb;
begin
  select id, match_groups into rid, mg from rounds where code = p_code for update;
  if not found then return false; end if;
  if exists (select 1 from marcadores where round_code = p_code) then
    raise exception 'En partidas con marcadores se quita desde la pantalla de marcadores';
  end if;
  g := mg -> p_group;
  select (ord - 1)::int into idx from jsonb_array_elements_text(g -> 'players') with ordinality t(n, ord) where n = p_nombre limit 1;
  if idx is null then return true; end if;
  if jsonb_array_length(g -> 'players') < 2 then raise exception 'No se puede quitar al único jugador del grupo'; end if;
  sc := case when jsonb_typeof(g -> 'scores') = 'object' then g -> 'scores' else '{}'::jsonb end;
  if exists (select 1 from jsonb_each_text(case when jsonb_typeof(sc -> idx::text) = 'object' then sc -> idx::text else '{}'::jsonb end) where coalesce(value, '') <> '') then
    raise exception 'Ese jugador ya tiene golpes apuntados';
  end if;
  for k, v in select * from jsonb_each(sc) loop            -- las casillas de los de detrás suben un puesto
    if k::int < idx then nuevo := jsonb_set(nuevo, array[k], v, true);
    elsif k::int > idx then nuevo := jsonb_set(nuevo, array[(k::int - 1)::text], v, true);
    end if;
  end loop;
  g := jsonb_set(g, '{players}', (g -> 'players') - idx);
  if jsonb_typeof(g -> 'handicaps') = 'array' then g := jsonb_set(g, '{handicaps}', (g -> 'handicaps') - idx); end if;
  if jsonb_typeof(g -> 'barras') = 'array' then g := jsonb_set(g, '{barras}', (g -> 'barras') - idx); end if;
  g := jsonb_set(g, '{scores}', nuevo, true);
  update rounds set match_groups = jsonb_set(mg, array[p_group::text], g), updated_at = now() where id = rid;
  return found;
end $f$;
