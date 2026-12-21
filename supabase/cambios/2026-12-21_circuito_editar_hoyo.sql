-- Circuito 2027 · «Editar el hoyo» (Carlos, 21-dic-2026).
-- El administrador puede cambiar de un hoyo: si es liga o Ryder, su nombre y sus fechas.
-- Se guarda en la propia inscripción del circuito (match_groups[meta].cfg[hueco]); los apuntados y las fechas límite
-- siguen ligados al hueco, así que no se pierde nada. Quitar el cambio (p_tipo vacío) devuelve el hoyo a lo de siempre.
-- Solo PRUEBAS por ahora. Para volver atrás: drop function public.circuito_hueco_cfg(text,text,text,text,text);
CREATE OR REPLACE FUNCTION public.circuito_hueco_cfg(p_hueco text, p_tipo text DEFAULT NULL, p_nombre text DEFAULT NULL, p_desde text DEFAULT NULL, p_hasta text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; g jsonb; nuevo jsonb := '[]'::jsonb; c jsonb; gid uuid := mi_grupo(); d1 date; d2 date;
begin
  if not is_admin('') then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_hueco not in ('ryder1','navidad','invierno','gur1','liga2','gur2','ryder2','liga3') then raise exception 'Hueco no válido.'; end if;
  if nullif(p_tipo, '') is not null then
    if p_tipo not in ('liga','ryder') then raise exception 'El tipo tiene que ser liga o Ryder.'; end if;
    if nullif(btrim(p_nombre), '') is null or length(btrim(p_nombre)) > 40 then raise exception 'Pon un nombre de hasta 40 letras.'; end if;
    begin d1 := p_desde::date; d2 := p_hasta::date; exception when others then raise exception 'Las fechas no son válidas.'; end;
    if d1 is null or d2 is null or d2 < d1 then raise exception 'La fecha de fin no puede ser antes que la de inicio.'; end if;
  end if;
  select * into r from rounds where round_name = 'Inscripción Circuito' and course_id is null and grupo_id = gid order by created_at desc limit 1 for update;
  if not found then raise exception 'Primero hay que abrir la inscripción del circuito.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      c := coalesce(g->'meta'->'cfg', '{}'::jsonb);
      if nullif(p_tipo, '') is not null then
        c := c || jsonb_build_object(p_hueco, jsonb_build_object('tipo', p_tipo, 'nombre', btrim(p_nombre), 'desde', to_char(d1, 'YYYY-MM-DD'), 'hasta', to_char(d2, 'YYYY-MM-DD')));
      else
        c := c - p_hueco;
      end if;
      g := jsonb_set(g, '{meta,cfg}', c, true);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return circuito_ins_leer();
end; $function$;
grant execute on function public.circuito_hueco_cfg(text, text, text, text, text) to authenticated;
