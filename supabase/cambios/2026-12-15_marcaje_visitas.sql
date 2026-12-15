-- Marcaje de redes y control de la entrada (Carlos, 15-dic-2026). SOLO PRUEBAS por ahora.
-- Antes de publicar en acgolf.es hay que aplicarla TAMBIÉN en la base REAL (y pedir permiso a Carlos).
-- Volver atrás: ver el final de este archivo.

alter table public.visitas add column if not exists corto text;

drop policy if exists visitas_apuntar on public.visitas;
create policy visitas_apuntar on public.visitas for insert
  with check (
    evento = any (array['visita','prueba','registro','instalada','envivo','envivo_min','patrocinio',
                        'intento_cuenta','intento_entrar','intento_instalar','registro_inicio','grupo_creado'])
    and length(coalesce(origen,'')) <= 20
    and length(coalesce(visitante,'')) <= 40
    and length(coalesce(corto,'')) <= 30
  );

-- Volver atrás:
--   alter table public.visitas drop column corto;
--   (y recrear la política visitas_apuntar con la lista antigua: visita, prueba, registro, instalada, envivo, envivo_min, patrocinio)
