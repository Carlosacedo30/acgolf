-- Árbol de Navidad: devuelve los birdies/águilas (golpes - par <= -1) de los grupos donde juega quien pregunta. Solo lectura.
create or replace function public.arbol_birdies(p_desde timestamptz, p_hasta timestamptz)
returns table(nombre text, dif int, hoyo int, cuando timestamptz)
language sql stable security definer set search_path = public as $$
  select r.match_groups->k.grupo->'players'->>k.jugador_idx as nombre,
         (k.golpes - (r.course_par->>(k.hoyo-1))::int) as dif, k.hoyo, k.updated_at
  from marcas k join rounds r on r.code = k.round_code
  where auth.uid() is not null
    and r.grupo_id in (select p.grupo_id from perfiles p where p.user_id = auth.uid())
    and k.updated_at >= p_desde and k.updated_at <= p_hasta and k.golpes > 0
    and (k.golpes - (r.course_par->>(k.hoyo-1))::int) <= -1
$$;
revoke all on function public.arbol_birdies(timestamptz,timestamptz) from public, anon;
grant execute on function public.arbol_birdies(timestamptz,timestamptz) to authenticated;
