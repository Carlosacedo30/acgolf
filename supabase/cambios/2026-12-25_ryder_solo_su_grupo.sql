-- 25-dic-2026 · Norma de Carlos: cada grupo tiene sus competiciones.
-- Una Ryder la ven SOLO los jugadores del grupo que la organiza (salvo que su administrador marque «Abrir a jugadores de otros grupos»).
-- Se quita la regla antigua que abría las Ryder sin marcar a Los Iscariotes, Cajapollos y Los Domingueros.
create or replace function public.ryder_ins_puede(p_grupo uuid, p_mg jsonb) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null and (
    exists (select 1 from miembros where user_id = auth.uid() and grupo_id = p_grupo)
    or exists (select 1 from jsonb_array_elements(coalesce(p_mg, '[]'::jsonb)) g where g->'meta'->>'abierta' = 'true'));
$$;

-- avisos_otros_grupos y ryder_mia: se parte de la función que haya en cada base y solo se cambia lo necesario.
do $do$
declare d text; antes text;
begin
  d := pg_get_functiondef('public.avisos_otros_grupos()'::regprocedure); antes := d;
  d := regexp_replace(d, 'or \(not exists \(select 1 from jsonb_array_elements\(r\.match_groups\) e where e \? ''meta'' and \(e->''meta''\) \? ''abierta''\) and ryder_ins_permitido\(\)\)', '');
  if d = antes and position('ryder_ins_permitido' in d) > 0 then raise exception 'avisos_otros_grupos: no se pudo quitar la regla antigua'; end if;
  execute d;
  d := pg_get_functiondef('public.ryder_mia()'::regprocedure);
  if position('''grupo'', (select nombre' in d) = 0 then
    antes := d;
    d := replace(d, '''grupo_id'', r.grupo_id,', '''grupo_id'', r.grupo_id, ''grupo'', (select nombre from grupos where id = r.grupo_id),');
    if d = antes then raise exception 'ryder_mia: no se pudo poner el nombre del grupo'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.ryder_ins_leer(text)'::regprocedure);
  if position('''grupo_id'', r.grupo_id' in d) = 0 then
    antes := d;
    d := replace(d, '''id'', r.id, ''code''', '''id'', r.id, ''grupo_id'', r.grupo_id, ''code''');
    if d = antes then raise exception 'ryder_ins_leer: no se pudo poner el grupo'; end if;
    execute d;
  end if;
end $do$;
