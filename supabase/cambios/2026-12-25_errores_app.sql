-- Aviso de errores de la app (25-dic-2026). Solo añade: una tabla y dos funciones. Para volver atrás: ..._VOLVER_ATRAS.sql
create table if not exists public.errores_app (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  user_id uuid,
  mensaje text not null,
  donde text,
  version text,
  movil text
);
alter table public.errores_app enable row level security;   -- sin reglas: nadie la lee ni escribe a mano
revoke all on public.errores_app from anon, authenticated;

create or replace function public.registrar_error(p_mensaje text, p_donde text default null, p_version text default null, p_movil text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare m text := left(btrim(coalesce(p_mensaje, '')), 300);
begin
  if m = '' then return; end if;
  delete from errores_app where creado < now() - interval '30 days';
  if (select count(*) from errores_app where creado > now() - interval '1 day') >= 300 then return; end if;   -- tope diario
  if auth.uid() is not null and (select count(*) from errores_app where user_id = auth.uid() and creado > now() - interval '1 day') >= 15 then return; end if;
  if exists(select 1 from errores_app where mensaje = m and user_id is not distinct from auth.uid() and creado > now() - interval '1 day') then return; end if;   -- el mismo fallo, una vez al día
  insert into errores_app(user_id, mensaje, donde, version, movil)
  values (auth.uid(), m, left(p_donde, 200), left(p_version, 60), left(p_movil, 200));
end $$;

-- Solo el super administrador los ve (últimos 7 días)
create or replace function public.errores_recientes()
returns table(creado timestamptz, quien text, mensaje text, donde text, movil text)
language sql security definer stable set search_path to 'public' as $$
  select e.creado, coalesce(p.player_name, 'Sin cuenta'), e.mensaje, e.donde, e.movil
    from errores_app e left join perfiles p on p.user_id = e.user_id
   where e.creado > now() - interval '7 days'
     and exists(select 1 from super_admins s where s.user_id = auth.uid())
   order by e.creado desc limit 100
$$;

revoke all on function public.registrar_error(text, text, text, text) from public;
revoke all on function public.errores_recientes() from public, anon;
grant execute on function public.registrar_error(text, text, text, text) to anon, authenticated;
grant execute on function public.errores_recientes() to authenticated;
