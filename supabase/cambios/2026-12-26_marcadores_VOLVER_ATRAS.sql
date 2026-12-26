-- Deshace 2026-12-26_marcadores_sin_movil_y_anadir.sql: se quitan las dos funciones nuevas y las marcas «sin móvil».
-- La columna se queda (no estorba): con todo a false, las funciones retocadas se comportan como antes.
drop function if exists public.jugador_sin_movil(text,integer,integer);
drop function if exists public.anadir_jugador_marcadores(text,integer,text,numeric);
update public.marcadores set sin_movil = false where sin_movil;
