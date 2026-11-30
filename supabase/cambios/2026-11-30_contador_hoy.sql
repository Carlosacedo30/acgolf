-- 2026-11-30 · Botón pequeño del dueño: usuarios nuevos y grupos nuevos de HOY (hora de Madrid). Solo super administrador.
create or replace function public.contador_hoy() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare hoy0 timestamptz := (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
begin
  if not es_super_admin() then return null; end if;
  return jsonb_build_object(
    'nuevos_hoy', (select count(*) from perfiles where created_at >= hoy0),
    'grupos_nuevos_hoy', (select count(*) from grupos where tipo = 'liga' and creado_en >= hoy0)
  );
end $$;
revoke execute on function public.contador_hoy() from public, anon;
grant execute on function public.contador_hoy() to authenticated;
