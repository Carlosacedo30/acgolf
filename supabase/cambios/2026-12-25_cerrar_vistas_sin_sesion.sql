-- Las tablas de tarjetas y del caddie solo se leen con la sesión iniciada (antes: también con la clave pública).
revoke all on public.tarjetas_liga_whs, public.tarjetas_liga, public.caddie_hoyo from anon, public;
revoke insert, update, delete, truncate, references, trigger on public.tarjetas_liga_whs, public.tarjetas_liga, public.caddie_hoyo from authenticated;
