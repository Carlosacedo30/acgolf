-- Copia de seguridad cada noche (04:00 UTC) en vez de solo los lunes. Permiso de Carlos 25-dic-2026. Solo base REAL.
-- La función «copia» pasa a guardar las 30 últimas.
select cron.unschedule('copia-semanal-acgolf');
select cron.schedule('copia-diaria-acgolf', '0 4 * * *', 'select public._lanzar_copia()');
-- Volver atrás:
-- select cron.unschedule('copia-diaria-acgolf');
-- select cron.schedule('copia-semanal-acgolf', '0 4 * * 1', 'select public._lanzar_copia()');
