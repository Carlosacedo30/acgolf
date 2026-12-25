-- 2026-12-25 · Ryder: el botón del correo abre el partido aunque el jugador tenga activo otro de sus grupos.
-- Devuelve el grupo de esa Ryder SOLO si quien pregunta es miembro de ese grupo.
create or replace function public.ryder_grupo(p_code text) returns text
language sql stable security definer set search_path to 'public' as $$
  select r.grupo_id::text from rounds r join miembros m on m.grupo_id = r.grupo_id and m.user_id = auth.uid()
  where r.code = upper(btrim(p_code)) and r.round_name = 'Ryder Cup' limit 1;
$$;
revoke all on function public.ryder_grupo(text) from public, anon;
grant execute on function public.ryder_grupo(text) to authenticated;
