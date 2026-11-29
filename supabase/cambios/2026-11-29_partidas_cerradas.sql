-- 29-nov-2026: una partida se da por terminada cuando TODAS sus tarjetas están cerradas.
-- Devuelve, de las partidas que se le piden, los códigos cuyos jugadores tienen todos su tarjeta cerrada.
-- Aplicada en PRUEBAS. En la REAL solo con permiso de Carlos.
create or replace function public.partidas_cerradas(p_codes text[])
returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(r.code), '{}'::text[])
  from rounds r
  where r.code = any(p_codes)
    and jsonb_typeof(r.match_groups) = 'array'
    and exists (select 1 from jsonb_array_elements(r.match_groups) g,
                     jsonb_array_elements_text(coalesce(g->'players','[]'::jsonb)) p
                where trim(p) <> '')
    and not exists (
      select 1
      from jsonb_array_elements(r.match_groups) with ordinality g(v, o)
      cross join lateral jsonb_array_elements_text(coalesce(g.v->'players','[]'::jsonb)) with ordinality p(name, ord)
      where trim(p.name) <> ''
        and not exists (select 1 from tarjetas_validadas t
                        where t.round_code = r.code and t.grupo = (g.o-1)::int and t.jugador_idx = (p.ord-1)::int));
$$;
grant execute on function public.partidas_cerradas(text[]) to anon, authenticated;
