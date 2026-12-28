-- 28-dic-2026 · Ryder: los capitanes eligen las partidas por turnos.
-- Se guarda en la inscripción: meta.eleccion = { empieza: 0|1, partidas: [{a: jugador equipo 1, b: jugador equipo 2}] }.
-- Solo elige el capitán al que le toca (o el administrador del grupo). p_paso = elecciones ya hechas: evita elegir dos veces.
-- Aplicada en PRUEBAS. En la REAL solo con permiso de Carlos.
create or replace function public.ryder_elegir(p_code text, p_jugador text, p_paso int) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; meta jsonb; el jsonb; pts jsonb; ult jsonb; nuevo jsonb := '[]'::jsonb;
  idx int := 0; mi int := -1; n int; hechas int := 0; lado int; abierto boolean := false; equipo_ok boolean := false; adm boolean;
  f text := 'áéíóúüñÁÉÍÓÚÜÑ'; t text := 'aeiouunAEIOUUN';
begin
  select player_name into nombre from perfiles where user_id = auth.uid();
  select * into r from rounds where code = upper(p_code) and round_name = 'Inscripción Ryder' and course_id is null for update;
  if not found then raise exception 'No se ha encontrado la inscripción.'; end if;
  if not ryder_ins_puede(r.grupo_id, r.match_groups) then raise exception 'Esta Ryder es solo para los jugadores del grupo que la organiza.'; end if;
  adm := coalesce(is_admin('') and mi_grupo() = r.grupo_id, false);
  select e->'meta' into meta from jsonb_array_elements(r.match_groups) e where e ? 'meta' limit 1;
  el := meta->'eleccion';
  if el is null then raise exception 'La elección todavía no ha empezado.'; end if;
  pts := coalesce(el->'partidas', '[]'::jsonb); n := jsonb_array_length(pts);
  for i in 0 .. n - 1 loop
    if coalesce(pts->i->>'a', '') <> '' then hechas := hechas + 1; end if;
    if coalesce(pts->i->>'b', '') <> '' then hechas := hechas + 1; end if;
    if p_jugador in (pts->i->>'a', pts->i->>'b') then raise exception 'Ese jugador ya está en una partida.'; end if;
  end loop;
  if hechas <> p_paso then raise exception 'Alguien acaba de elegir. Mira la pantalla y elige otra vez.'; end if;
  if n > 0 then ult := pts->(n - 1); abierto := coalesce(ult->>'a', '') = '' or coalesce(ult->>'b', '') = ''; end if;
  if abierto then lado := case when coalesce(ult->>'a', '') = '' then 0 else 1 end;
  else lado := ((el->>'empieza')::int + n) % 2; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'equipo' then
      if coalesce(g->>'capitan','') <> '' and lower(translate(g->>'capitan', f, t)) = lower(translate(coalesce(nombre,''), f, t)) then mi := idx; end if;
      if idx = lado then equipo_ok := coalesce(g->'players', '[]'::jsonb) ? p_jugador; end if;
      idx := idx + 1;
    end if;
  end loop;
  if not adm and mi <> lado then raise exception 'Ahora no te toca elegir.'; end if;
  if not equipo_ok then raise exception 'Ese jugador no está en la lista del equipo que elige.'; end if;
  if abierto then pts := jsonb_set(pts, array[(n - 1)::text, case when lado = 0 then 'a' else 'b' end], to_jsonb(p_jugador));
  else pts := pts || jsonb_build_array(jsonb_build_object(case when lado = 0 then 'a' else 'b' end, p_jugador)); end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then g := jsonb_set(g, '{meta,eleccion,partidas}', pts); end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return (select jsonb_build_object('id', id, 'grupo_id', grupo_id, 'code', code, 'match_groups', match_groups, 'updated_at', updated_at) from rounds where id = r.id);
end; $$;
revoke all on function public.ryder_elegir(text, text, int) from public, anon;
grant execute on function public.ryder_elegir(text, text, int) to authenticated;
