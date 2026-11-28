-- Inscripción de ligas por enlace de WhatsApp (28-nov-2026). SOLO base de PRUEBAS por ahora.
-- Se guarda como fila de «rounds» (round_name 'Inscripción Liga', sin campo). Solo la leen/apuntan los miembros del grupo.
create or replace function public.liga_ins_puede(p_grupo uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from miembros m where m.user_id = auth.uid() and m.grupo_id = p_grupo);
$$;

create or replace function public.liga_ins_leer(p_code text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r record;
begin
  if not exists (select 1 from perfiles where user_id = auth.uid()) then return null; end if;
  select id, code, match_groups, updated_at, grupo_id into r from rounds
   where round_name = 'Inscripción Liga' and course_id is null
     and ((p_code is not null and code = upper(p_code)) or (p_code is null and grupo_id = mi_grupo()))
   order by created_at desc limit 1;
  if not found then return null; end if;
  if not liga_ins_puede(r.grupo_id) then return null; end if;
  return jsonb_build_object('id', r.id, 'code', r.code, 'match_groups', r.match_groups, 'updated_at', r.updated_at);
end; $$;

create or replace function public.liga_ins_apuntar(p_code text, p_quitar boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record; nombre text; g jsonb; nuevo jsonb := '[]'::jsonb; pl jsonb; n text; cerrada boolean := false;
begin
  select player_name into nombre from perfiles where user_id = auth.uid();
  if nombre is null or btrim(nombre) = '' then raise exception 'Primero completa tu nombre en «Mi cuenta».'; end if;
  select * into r from rounds where code = upper(p_code) and round_name = 'Inscripción Liga' and course_id is null for update;
  if not found then raise exception 'No se ha encontrado la inscripción.'; end if;
  if not liga_ins_puede(r.grupo_id) then raise exception 'Esta liga es solo para los jugadores del grupo que la organiza.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then cerrada := coalesce((g->'meta'->>'cerrada')::boolean, false); end if;
  end loop;
  if cerrada then raise exception 'La lista está cerrada.'; end if;
  for g in select * from jsonb_array_elements(r.match_groups) loop
    if g ? 'meta' then
      pl := '[]'::jsonb;
      for n in select jsonb_array_elements_text(coalesce(g->'players', '[]'::jsonb)) loop
        if lower(translate(n, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) <> lower(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) then pl := pl || to_jsonb(n); end if;
      end loop;
      if not p_quitar then pl := pl || to_jsonb(nombre); end if;
      g := jsonb_set(g, '{players}', pl);
    end if;
    nuevo := nuevo || jsonb_build_array(g);
  end loop;
  update rounds set match_groups = nuevo, updated_at = now() where id = r.id;
  return (select jsonb_build_object('id', id, 'code', code, 'match_groups', match_groups, 'updated_at', updated_at) from rounds where id = r.id);
end; $$;
grant execute on function public.liga_ins_leer(text) to authenticated;
grant execute on function public.liga_ins_apuntar(text, boolean) to authenticated;
