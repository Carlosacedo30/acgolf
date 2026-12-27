-- 2026-12-27 · Contador del «Modo entrenamiento» (lo pidió Carlos). Solo se guarda quién y qué día: nunca golpes ni notas.
-- Lo ve únicamente el super administrador (Panel general → Estadísticas).
-- Para volver atrás: drop function public.entreno_apuntar(timestamptz[]); drop function public.sa_entrenos(); drop table public.entreno_usos;
create table if not exists public.entreno_usos (
  user_id uuid not null references auth.users(id) on delete cascade,
  inicio  timestamptz not null,
  primary key (user_id, inicio)
);
alter table public.entreno_usos enable row level security;   -- sin políticas: solo se entra por las dos funciones
revoke all on public.entreno_usos from anon, authenticated;

create or replace function public.entreno_apuntar(p_inicios timestamptz[]) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  insert into entreno_usos(user_id, inicio)
    select auth.uid(), x from unnest(p_inicios[1:60]) x
     where x between timestamptz '2026-12-01' and now() + interval '1 day'
  on conflict do nothing;
  return true;
end $$;
revoke execute on function public.entreno_apuntar(timestamptz[]) from public, anon;
grant execute on function public.entreno_apuntar(timestamptz[]) to authenticated;

create or replace function public.sa_entrenos() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_super_admin() then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('u', e.user_id, 'nombre', coalesce(p.player_name, 'Sin nombre'), 'inicio', e.inicio) order by e.inicio desc)
    from entreno_usos e left join perfiles p on p.user_id = e.user_id), '[]'::jsonb);
end $$;
revoke execute on function public.sa_entrenos() from public, anon;
grant execute on function public.sa_entrenos() to authenticated;
