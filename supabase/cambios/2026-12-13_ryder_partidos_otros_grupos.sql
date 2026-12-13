-- 2026-12-13 · Ryder: «Tu partido» también para quien abre la app en OTRO grupo (p. ej. Los Domingueros) siendo miembro del grupo de la Ryder.
-- Devuelve las Ryder con partidos (round_name = 'Ryder Cup') de mis grupos donde yo juego algún duelo (por mi nombre en ESE grupo).
-- La app usa esto para enseñar la tarjeta «Tu partido» y, al pulsarla, cambiar de grupo (cambiar_grupo) y abrirlo.
-- Solo lee: no cambia nada. Solo con sesión; solo de grupos de los que soy miembro.
create or replace function public.ryder_partidos_mios()
returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  with mios as (select m.grupo_id, m.player_name, sin_acentos(lower(trim(m.player_name))) k from miembros m where m.user_id = auth.uid())
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'grupo_id', r.grupo_id, 'jugador', mi.player_name,
           'match_groups', r.match_groups, 'updated_at', r.updated_at) order by r.created_at desc), '[]'::jsonb)
  from rounds r join mios mi on mi.grupo_id = r.grupo_id
  where r.round_name = 'Ryder Cup' and r.created_at > now() - interval '8 months'
    and exists (select 1 from jsonb_array_elements(r.match_groups) d
                where d ? 'duelo' and exists (select 1 from jsonb_array_elements_text(coalesce(d->'a', '[]'::jsonb) || coalesce(d->'b', '[]'::jsonb)) n
                                              where sin_acentos(lower(trim(n))) = mi.k));
$function$;
revoke all on function public.ryder_partidos_mios() from public, anon;
grant execute on function public.ryder_partidos_mios() to authenticated;
