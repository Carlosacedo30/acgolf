-- © 2026 Carlos Acedo Domínguez. Todos los derechos reservados.
-- Registro más fácil (1-dic-2026). Aplicado en PRUEBAS y en la REAL (svnkgmbfanwftncopqjg) el 1-dic-2026 con permiso de Carlos.
--
-- 1) Quien se registra con correo y contraseña queda con el correo ya confirmado, así entra sin salir de la app
--    (la app, justo después de crear la cuenta, entra con su correo y contraseña).
--    Para volver atrás:  drop trigger acgolf_autoconfirmar on auth.users;  drop function public.acgolf_autoconfirmar();
-- 2) Función pública mínima: dado el código de invitación, solo devuelve el NOMBRE del grupo,
--    para poder decir «Te han invitado al grupo X» antes de que la persona tenga cuenta.
--    Para volver atrás:  drop function public.nombre_invitacion(text);

create or replace function public.acgolf_autoconfirmar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is null then
    new.email_confirmed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists acgolf_autoconfirmar on auth.users;
create trigger acgolf_autoconfirmar
  before insert on auth.users
  for each row execute function public.acgolf_autoconfirmar();

create or replace function public.nombre_invitacion(p_codigo text)
returns text
language sql
stable
security definer
set search_path = 'public'
as $$
  select g.nombre from grupos g
  where g.codigo_invitacion = upper(trim(p_codigo)) and g.tipo = 'liga'
  limit 1;
$$;

revoke all on function public.nombre_invitacion(text) from public;
grant execute on function public.nombre_invitacion(text) to anon, authenticated;
