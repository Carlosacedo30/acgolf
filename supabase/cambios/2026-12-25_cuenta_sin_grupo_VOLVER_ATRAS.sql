create or replace function public.mi_grupo() returns uuid language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select grupo_id from perfiles where user_id = auth.uid()),
    nullif(current_setting('acgolf.grupo', true), '')::uuid,
    '00000000-0000-0000-0000-000000000001'::uuid);
$$;
grant execute on function public.crear_mi_perfil(text, text), public.jugadores_libres() to authenticated;
