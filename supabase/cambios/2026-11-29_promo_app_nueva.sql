-- 2026-11-29 · Promoción «App nueva · diseño nuevo y guía» (BORRADOR: no se envía sola).
-- Solo añade la ficha. Se manda desde Promociones, a mano, cuando Carlos lo decida.
insert into public.promociones (clave, nombre, asunto, titulo, intro, ventajas, tarjeta, boton_texto, boton_url)
values ('app-nueva-diseno', 'App nueva · diseño y guía',
  '⛳ ¡Estrenamos app! Diseño nuevo y una guía para que no te pierdas',
  '¡Tenemos app nueva!',
  'acgolf estrena un diseño más elegante, más claro y más fácil de usar. Ahora todo está en 4 pestañas, y la primera vez que entres, la propia app te irá explicando cada botón, sin prisa y sin que tengas que hacer nada.',
  '["Todo en 4 pestañas: Inicio, Jugar, Liga y Mi cuenta.","La primera vez, unos carteles te explican cada pestaña y cada botón. Salen una sola vez.","Crear partidas y organizar partidos con amigos, a un toque.","Sigue tus partidas en directo desde la tele con un enlace que puedes mandar por WhatsApp.","Gratis, como siempre, y sin instalar nada nuevo."]',
  '{"etiqueta":"Las 4 pestañas","titulo":"Todo en su sitio","subtitulo":"Así está ordenada la app nueva","filas":[["1","Inicio","Tus partidos y tu liga",""],["2","Jugar","Crea partidas y organiza partidos",""],["3","Liga","Clasificación, campeones y medallas",""],["4","Mi cuenta","Tu hándicap y tus últimas partidas",""]],"nota":"Si ya tienes la app abierta, ciérrala y vuelve a entrar para ver el diseño nuevo."}',
  'Entrar en acgolf', 'https://acgolf.es')
on conflict (clave) do nothing;
