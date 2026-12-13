-- 13-dic-2026 · Normas de la Ryder: cada capitán elige sus opciones (puntos 1, 4 y 6) desde la app.
-- Se guarda dentro de la propia inscripción (meta.normas = { "1": {p1,p4,p6,t}, "2": {...} }), igual que el hándicap de federación.
-- Solo el capitán de cada equipo puede guardar lo de SU equipo (se comprueba con el nombre de su cuenta). Puede cambiarlo hasta que se prepare la Ryder.
-- Aplicada en PRUEBAS. En la REAL solo con permiso de Carlos.
create or replace function public.ryder_normas_enviar(p_code text, p_p1 text, p_p4 text, p_p6 text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; idx int := 0; mi int := 0; meta jsonb; nor jsonb;
  f text := 'áéíóúüñÁÉÍÓÚÜÑ'; t text := 'aeiouunAEIOUUN';
begin
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  if p_p1 not in ('ind','mix') or p_p4 not in ('fed','app') or p_p6 not in ('copa','hoyos','desempate') then raise exception 'Faltan opciones por elegir.'; end if;
  select * into r from rounds where code = upper(p_code) and round_name = 'Inscripción Ryder' and course_id is null for update;
  if not found then raise exception 'No se ha encontrado la inscripción.'; end if;
  if not ryder_ins_puede(r.grupo_id, r.match_groups) then raise exception 'Esta Ryder es solo para los jugadores del grupo que la organiza.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'equipo' then
      idx := idx + 1;
      if coalesce(g->>'capitan','') <> '' and lower(translate(g->>'capitan', f, t)) = lower(translate(nombre, f, t)) then mi := idx; end if;
    end if;
  end loop;
  if mi = 0 then raise exception 'Solo el capitán de cada equipo puede elegir las normas.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      meta := g->'meta'; nor := coalesce(meta->'normas', '{}'::jsonb);
      nor := jsonb_set(nor, array[mi::text], jsonb_build_object('p1', p_p1, 'p4', p_p4, 'p6', p_p6, 't', to_char(now() at time zone 'Europe/Madrid','YYYY-MM-DD"T"HH24:MI')));
      g := jsonb_set(g, '{meta}', jsonb_set(meta, '{normas}', nor));
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return (select jsonb_build_object('id', id, 'code', code, 'match_groups', match_groups, 'updated_at', updated_at) from rounds where id = r.id);
end; $$;
revoke all on function public.ryder_normas_enviar(text, text, text, text) from public, anon;
grant execute on function public.ryder_normas_enviar(text, text, text, text) to authenticated;
