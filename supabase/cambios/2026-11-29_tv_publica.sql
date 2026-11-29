-- 29-nov-2026: enlace de acgolf TV para mandar por WhatsApp.
-- Devuelve una partida por su código (el código es el «secreto» del enlace) para verla sin tener cuenta.
-- Aplicada en PRUEBAS. En la REAL solo con permiso de Carlos.
create or replace function public.tv_publica(p_code text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(x) from (
    select r.code, r.round_name, r.course_id, r.course_name, r.course_par, r.course_hcp, r.match_groups, r.created_at, r.updated_at
    from rounds r
    where r.code = upper(trim(p_code)) and jsonb_typeof(r.match_groups) = 'array'
    limit 1
  ) x;
$$;
grant execute on function public.tv_publica(text) to anon, authenticated;
