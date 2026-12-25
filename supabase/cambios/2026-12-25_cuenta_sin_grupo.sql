-- Una cuenta sin grupo ya no cae en el grupo principal; se desactiva la antigua lista «¿Quién eres?».
create or replace function public.mi_grupo() returns uuid language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select grupo_id from perfiles where user_id = auth.uid()),
    nullif(current_setting('acgolf.grupo', true), '')::uuid,
    -- el grupo principal solo para las tareas internas: nunca para quien entra por la web sin grupo
    case when auth.uid() is null and coalesce(auth.role(), '') <> 'anon' then '00000000-0000-0000-0000-000000000001'::uuid end);
$$;
revoke all on function public.crear_mi_perfil(text, text), public.jugadores_libres() from public, anon, authenticated;
