-- 13-dic-2026 · Hándicap de federación de la Ryder: cada jugador apunta el SUYO desde el enlace de la inscripción.
-- Se guarda dentro de la propia inscripción (meta.hcp_fed = { "Nombre en la lista": número }).
-- El nombre sale de su cuenta (no de lo que mande el móvil): nadie puede apuntar el de otro. Una vez enviado queda bloqueado;
-- solo el administrador lo puede cambiar (con la tabla, como el resto de la inscripción).
-- Aplicada en PRUEBAS. En la REAL solo con permiso de Carlos.
create or replace function public.ryder_hcp_enviar(p_code text, p_hcp numeric) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; n text; lista text := null; meta jsonb; fed jsonb;
  f text := 'áéíóúüñÁÉÍÓÚÜÑ'; t text := 'aeiouunAEIOUUN';
begin
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  if p_hcp is null or p_hcp < -10 or p_hcp > 54 then raise exception 'Escribe un hándicap entre -10 y 54.'; end if;
  select * into r from rounds where code = upper(p_code) and round_name = 'Inscripción Ryder' and course_id is null for update;
  if not found then raise exception 'No se ha encontrado la inscripción.'; end if;
  if not ryder_ins_puede(r.grupo_id, r.match_groups) then raise exception 'Esta Ryder es solo para los jugadores del grupo que la organiza.'; end if;
  -- el nombre tal como está escrito en la lista de algún equipo
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'equipo' then
      for n in select jsonb_array_elements_text(coalesce(g->'players', '[]'::jsonb)) loop
        if lower(translate(n, f, t)) = lower(translate(nombre, f, t)) then lista := n; end if;
      end loop;
    end if;
  end loop;
  if lista is null then raise exception 'Primero apúntate a un equipo de la Ryder.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      meta := g->'meta'; fed := coalesce(meta->'hcp_fed', '{}'::jsonb);
      if fed ? lista then raise exception 'Tu hándicap ya está enviado. Si hay un error, díselo al organizador.'; end if;
      g := jsonb_set(g, '{meta}', jsonb_set(meta, '{hcp_fed}', jsonb_set(fed, array[lista], to_jsonb(round(p_hcp, 1)))));
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return (select jsonb_build_object('id', id, 'code', code, 'match_groups', match_groups, 'updated_at', updated_at) from rounds where id = r.id);
end; $$;
revoke all on function public.ryder_hcp_enviar(text, numeric) from public, anon;
grant execute on function public.ryder_hcp_enviar(text, numeric) to authenticated;
