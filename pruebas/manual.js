/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Manual de la app: uno para el jugador y otro para el administrador ---
// Botón «Manual de la app» en el Inicio. Se abre como Reglas: «‹ Volver al inicio» arriba y abajo,
// apartados plegables (uno abierto a la vez) y pasos numerados en lenguaje sencillo.
// Desde el diseño nuevo (2-dic-2026): 4 botones (Inicio, Jugar, Liga, Mi cuenta), como las 4 pestañas de la app. Lo de administrador va
// dentro de cada parte, en un recuadro «SOLO ADMINISTRADOR»; lo del super administrador, en «Mi cuenta», solo Carlos.
(function(){
  const $ = id => document.getElementById(id);
  const esAdmin = () => !!((window.miPerfil && window.miPerfil.es_admin) || (typeof getAdminKey === 'function' && getAdminKey()));
  const esSuper = () => !!(window.miPerfil && window.miPerfil.es_super);

  // Dibujos de línea (toman el color del texto)
  const ICOS = {
    llave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8"/><path d="m16 7 3 3"/><path d="m18.5 4.5 2 2"/>',
    movil: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    casa: '<path d="M3 11 12 3l9 8"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    megafono: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1Z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
    bandera: '<path d="M5 22V3"/><path d="M5 4h12l-2.5 4.5L17 13H5"/>',
    lapiz: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    resumen: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
    trofeo: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    balanza: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 7a4 4 0 0 0 6 0Z"/><path d="m19 7-3 7a4 4 0 0 0 6 0Z"/><path d="M8 21h8"/>',
    medalla: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10 6 2h4l2 5 2-5h4l-2.5 8"/>',
    ryder: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
    cartas: '<rect x="8" y="3" width="12" height="16" rx="2.5"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/><path d="M14 8.5v4"/><path d="M12 10.5h4"/>',
    persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5"/><path d="M12 17h.01"/>',
    escudo: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/>',
    enlace: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    grupo: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 6 5"/>',
    papelera: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
    mapa: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
    pintura: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="16" cy="10" r="1.3"/><path d="M12 21a3 3 0 0 1 0-6h2"/>',
    sobre: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    estrella: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z"/>',
    grafica: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    corona: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5Z"/>'
  };
  const ico = n => '<svg class="ico rg-ico" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICOS[n] || '') + '</svg>';

  // ---------- MANUAL DEL JUGADOR ----------
  const NOVEDADES = { t:'Novedades', items:[
    '<b>Diseño nuevo.</b> Abajo tienes cuatro pestañas: <b>Inicio, Jugar, Liga y Mi cuenta</b>. Este manual está organizado igual: un botón para cada pestaña, con todo ordenado dentro.',
    '<b>Nuevo: «Cartas · Para reírse».</b> Un juego de cartas para jugar con tus amigos, con premios graciosos. No cuenta para el hándicap ni para la liga. Lo tienes en <b>Jugar → Cartas</b>.',
    '<b>«¿Cómo jugué?» con gráficas.</b> Ahora solo sale tu juego, en tres pestañas: <b>Mi partida</b>, <b>Mi evolución</b> (gráficas mes a mes) y <b>Comparar</b> con otro jugador del grupo.',
    '<b>Campos nuevos.</b> En <b>Jugar → «Campos de golf»</b> están los campos de <b>Sevilla, Huelva y Cádiz</b> con su par, la dificultad de cada hoyo y el slope de cada barra. Puedes jugar en ellos con <b>«Buscar otro campo»</b> al crear la partida.',
    '<b>Anotar más claro.</b> La tarjeta de arriba sale siempre entera, con un <b>punto verde</b> en los hoyos donde recibes golpe de hándicap.',
    '<b>Botón «App Hato Verde»</b> en <b>Mi cuenta → Ayuda y club</b> (Los Iscariotes y Cajapollos): abre la app del club para reservar.',
    '<b>Cada grupo con su escudo</b> al organizar un partido.',
    '<b>Curro, tu caddie andaluz.</b> Al apuntar los golpes sale un momento y te habla: «¡Qué bueno eres!» en un par, «¡Te como los huevos!» en un birdie y un chiste en los dobles bogeys. Con el altavoz 🔊 lo silencias.',
    '<b>Menos correos:</b> el aviso de partida nueva solo llega a los que juegan esa partida.'
  ]};

  const JUGADOR = [
    { sec:'Para empezar' },
    { ico:'llave', t:'Entrar por primera vez', sub:'Crear tu cuenta en 2 minutos', pasos:[
      'Abre el <b>enlace de invitación</b> que te ha mandado el administrador de tu grupo (normalmente por WhatsApp).',
      'Pulsa <b>«Crear mi cuenta»</b>. Escribe tu correo e inventa una contraseña de al menos 8 letras o números.',
      'Te llega un correo. Ábrelo y pulsa el enlace para confirmar. Si no lo ves, mira en <b>«Correo no deseado»</b>.',
      'Vuelve a la app y pulsa <b>«Ya lo he confirmado: entrar»</b>.',
      '<b>Toca tu nombre</b> en la lista de jugadores y acepta la política de privacidad. Solo se hace una vez.',
      '¿Olvidaste la contraseña? En la pantalla de entrar pulsa <b>«He olvidado mi contraseña»</b> y te llega un correo para poner otra.' ]},
    { ico:'movil', t:'Tener la app en el móvil', sub:'Como una app más, con su icono', pasos:[
      'Abre la pestaña <b>«Mi cuenta»</b> (abajo, a la derecha).',
      'Pulsa <b>«Instalar la app en el móvil»</b> y sigue los pasos que salen en pantalla.',
      'A partir de ahí, la abres desde su icono, como WhatsApp. El móvil recuerda tu cuenta: no hace falta volver a poner la contraseña.' ]},
    { ico:'casa', t:'La pantalla de Inicio', sub:'Qué hay en cada bloque', pasos:[
      'Arriba ves el <b>escudo y el nombre de tu grupo</b>.',
      '<b>«Crear partida»</b>: el botón rojo grande, para empezar a jugar.',
      '<b>«Organizar partidos»</b>, justo debajo: para quedar con amigos y que se apunten.',
      'Después van tres bloques: <b>Ahora</b> (lo que tienes pendiente), <b>Lo próximo</b> (el próximo partido, con el botón <b>«Apuntarme»</b>) y <b>Tu liga</b> (el nombre de tu liga y tu puesto).',
      'Cuando terminas una partida sale <b>«Tu última partida»</b>, con tu resultado.',
      'Abajo está la barra con las 4 pestañas: <b>Inicio, Jugar, Liga y Mi cuenta</b>. Un puntito rojo te avisa si tienes algo que hacer.',
      'En cualquier pantalla, el botón <b>«‹ Volver»</b> de arriba te devuelve a la anterior.' ]},
    { ico:'calendario', t:'Apuntarte a un partido', sub:'Elegir tu hora de salida', pasos:[
      'En el Inicio, busca el bloque <b>«Lo próximo»</b> (día y campo).',
      'Pulsa <b>«Apuntarme»</b> y toca la hora que quieras (por ejemplo 8:40 u 8:50).',
      'Ya está: la tarjeta pone <b>«✓ 8:40»</b>. Si cambias de idea, pulsa <b>«Cambiar hora o decir que no voy»</b>.',
      'Si tocas la tarjeta ves quién va en cada hora y <b>qué tiempo hará</b> en el campo ese día.',
      'El día del partido la tarjeta te dice <b>«Hoy juegas»</b>, tu hora y con quién sales.' ]},

    { sec:'Antes de jugar' },
    { ico:'megafono', t:'Organizar un partido con amigos', sub:'Cualquier jugador puede hacerlo', pasos:[
      'En <b>Jugar</b> (o en el Inicio) pulsa <b>«Organizar partidos»</b>. Sale con el <b>escudo de tu grupo</b>.',
      'Elige el <b>día</b>, el <b>campo</b> y las <b>horas</b> de la 1ª y la 2ª partida. Pulsa <b>«Crear el partido»</b>.',
      'Pulsa <b>«Enviar al grupo de WhatsApp»</b>: les llega el enlace y cada uno se apunta desde su móvil.',
      'Cuando estén todos, quien lo ha organizado o cualquiera de los apuntados pulsa <b>«Crear la partida con los apuntados»</b>. La partida queda hecha con los jugadores en su hora.' ]},
    { ico:'bandera', t:'Crear una partida', sub:'En 4 toques', pasos:[
      'Pulsa <b>«Crear partida»</b>.',
      '<b>¿Dónde jugáis?</b> Toca Hato Verde o Zaudín. Para otro campo pulsa <b>«Buscar otro campo»</b> o toca uno de tus favoritos.',
      '<b>¿Cómo jugáis?</b> Ya viene puesto lo de la liga: <b>Stroke Play, 18 hoyos, individual</b>. Cámbialo solo si jugáis otra cosa.',
      '<b>¿Quién juega?</b> Toca los nombres. Para alguien de fuera pulsa <b>«Añadir un invitado»</b> y escribe su nombre y su hándicap.',
      'Si alguien sale de otra barra (blancas, azules, rojas), elígela al lado de su nombre. Si no, salen de amarillas.',
      '<b>¿Todo bien?</b> Pulsa <b>«Empezar partida»</b>. A los jugadores de esa partida les llega un correo con el enlace.',
      'No hace falta escribir el hándicap de los jugadores de la liga: <b>lo pone la app sola</b>.' ]},
    { ico:'mapa', nuevo:true, t:'Campos de golf', sub:'Buscar campos y guardar favoritos', pasos:[
      'En la pestaña <b>Jugar</b>, en <b>«Antes de salir»</b>, pulsa <b>«Campos de golf»</b> («Busca tu campo»).',
      'Escribe el <b>nombre o la ciudad</b>, o pulsa <b>«Cerca de un sitio»</b> y elige a cuántos kilómetros.',
      'Ya están los campos de <b>Sevilla, Huelva y Cádiz</b>: cada uno con su par, la dificultad de cada hoyo y el <b>rating y slope</b> de cada barra.',
      'Puedes <b>filtrar</b> por slope (113 es lo normal; más alto, más difícil), por par, por número de hoyos y por barras de caballeros o damas.',
      'Toca la <b>estrella</b> para guardar un campo en <b>Favoritos</b> (hasta 5). Se ven aunque no haya cobertura.',
      'Para jugar en uno: al crear la partida pulsa <b>«Buscar otro campo»</b> y toca <b>«Jugar aquí»</b>.',
      '¿Falta un campo o su tarjeta? Escribe a soporte y lo añadimos.' ]},

    { sec:'Durante la partida' },
    { ico:'lapiz', t:'Apuntar los golpes', sub:'Hoyo a hoyo, con números grandes', pasos:[
      'La tarjeta se abre <b>4 horas antes</b> de la hora de salida. Antes de eso ves la partida, pero la tarjeta sale cerrada con la hora a la que se abre.',
      'Arriba ves la <b>clasificación en directo</b> y la <b>tarjeta entera</b>. Un <b>punto verde</b> junto al par marca los hoyos donde recibes golpe de hándicap (dos puntos, dos golpes).',
      'Debajo, el hoyo en el que estáis. Cambia de hoyo con las <b>flechas grandes</b>.',
      '<b>Toca la casilla</b> de cada jugador y pulsa el número de golpes en el teclado grande.',
      '¿Te has equivocado? Toca otra vez la casilla y pon el número bueno, o pulsa <b>«Borrar golpes»</b>.',
      'Los colores son como en la tele: <b>círculo rojo</b> birdie, <b>amarillo</b> eagle, <b>cuadro azul</b> bogey y <b>azul oscuro</b> doble bogey o más.',
      'Cada uno puede apuntar desde su móvil: todo se junta solo en la misma partida.',
      'Al apuntar un golpe sale <b>Curro, tu caddie andaluz</b>, y te dice algo con gracia: te felicita en los pares y birdies y suelta un chiste si sale un doble bogey. Habla en voz alta: con el botón del <b>altavoz</b> 🔊 lo callas.',
      'En Hato Verde, con <b>«Activar GPS»</b> ves la distancia al green.' ]},
    { ico:'ayuda', t:'Sin cobertura o si sales de la app', sub:'No se pierde nada', pasos:[
      'Si no hay cobertura, <b>sigue apuntando</b>. Sale el aviso «Sin conexión» y todo se sube solo cuando vuelva la cobertura.',
      'Si cierras la app o pulsas <b>«‹ Salir de la partida»</b>, la partida queda guardada.',
      'Para volver: en el Inicio, o en <b>Mi cuenta → «Mis últimas partidas»</b>, pulsa <b>«Continuar»</b>. También puedes abrir el enlace del correo.' ]},
    { ico:'check', t:'Terminar la partida', sub:'Cerrar la tarjeta', pasos:[
      'Cuando termines el último hoyo, pulsa <b>«Terminar partida»</b>: te lleva al Inicio.',
      'Si a alguien le falta algún hoyo, la app te avisa para que lo revises. Una tarjeta <b>nunca se cierra</b> si falta algún golpe.',
      'Arriba de la tarjeta ves quién <b>falta por cerrarla</b> y cuántos hoyos lleva.',
      'La partida funciona sola: cuando todas las tarjetas están cerradas, <b>se da por terminada</b>. Si alguien no la cierra, la app la cierra sola una hora después de que acabe el primero.',
      'Las partidas normales <b>cuentan solas para la liga</b>: no hay que firmar ni entregar nada.' ]},
    { ico:'grupo', t:'Partidas de una liga (con marcador)', sub:'Solo en las jornadas de una liga', pasos:[
      'Antes de empezar, el grupo elige <b>quién marca a quién</b>. Toca para cambiarlo y pulsa <b>«Empezar a jugar»</b>.',
      'Cada uno apunta en su móvil <b>sus golpes y los del jugador al que marca</b>.',
      'En cada hoyo verás <b>✅ Coincide</b> o <b>⚠️ No coincide</b>. Si no coincide, hablad y corregid el hoyo.',
      'Al final pulsa <b>«Entregar mi tarjeta»</b>. Es <b>oficial</b> cuando también la confirma tu marcador.',
      'Si alguien no puede seguir, pulsa <b>«Me retiro»</b> y confirma con OK: no se guarda nada suyo y los resultados de los demás se mantienen.' ]},

    { sec:'Después de jugar' },
    { ico:'resumen', t:'Resumen al terminar', sub:'Tarjeta, hándicap y cervezas', pasos:[
      'En el Inicio sale la tarjeta <b>«Tu última partida»</b>: tócala para ver el resultado, el marcador y el resumen. Al terminar también sale un botón por jugador: toca el tuyo.',
      'Ves tu <b>tarjeta entera</b>, si te cambia el <b>hándicap</b>, las <b>medallas</b> que has ganado y cómo vas en la <b>semana</b> y en el <b>mes</b>.',
      'También sale quién paga <b>las cervezas</b>: la mitad de abajo de la clasificación.' ]},
    { ico:'grafica', nuevo:true, t:'¿Cómo jugué?', sub:'Tu juego con gráficas, para mejorar', pasos:[
      'En <b>Mi cuenta → «Mi golf»</b> pulsa <b>«¿Cómo jugué?»</b>. Sale <b>solo tu juego</b>, con tus últimas 18 tarjetas completas.',
      '<b>Mi partida:</b> cuántos golpes hiciste <b>mejor o peor que tu media</b> y los <b>golpes perdidos en hoyos desastre</b> (doble bogey o peor). Es lo primero que hay que bajar para bajar hándicap.',
      'Debajo, <b>qué trabajar</b> (los hoyos que te salieron peor de lo normal), <b>lo que te salió bien</b> y cómo jugaste los <b>par 3, par 4 y par 5</b>. Más abajo sigue tu tarjeta, el hándicap y las medallas.',
      '<b>Mi evolución:</b> gráficas de barras mes a mes con tus <b>dobles por partida</b> y tus <b>golpes sobre el par</b>. Cuanto más baja la barra, mejor.',
      'También salen <b>los 3 hoyos que más te cuestan</b>. Con <b>«Ver el detalle hoyo a hoyo»</b> ves todas tus tarjetas en colores: rojo birdie, blanco par, azul claro bogey y azul oscuro doble o más.',
      '<b>Comparar:</b> elige a un jugador de tu grupo. Se compara <b>con el hándicap descontado</b> y solo en los campos que habéis jugado los dos, para que sea justo.',
      'Ves también el <b>cara a cara</b> de los días que jugasteis juntos (gana el mejor neto) y <b>quién juega mejor cada hoyo</b>: verde tú, azul él.' ]},
    { ico:'trofeo', t:'La liga y los premios', sub:'Cómo se gana', pasos:[
      'En la pestaña <b>Liga</b> ves la clasificación: los 3 primeros con sus puntos y, debajo, <b>«Ver la clasificación completa»</b> (<b>Esta liga</b> o <b>General del año</b>).',
      'Cada liga tiene sus <b>jornadas</b>. En cada jornada se reparten puntos según tu puesto, como en la Fórmula 1: 25, 18, 15, 12, 10, 8, 6, 4, 2 y 1.',
      'Cuentan las partidas de la jornada jugadas en la app. Si no está en la app, no cuenta.',
      'En golf no hay empates: a igual resultado gana el de <b>hándicap más bajo</b>.',
      'Cada jornada te sale en el Inicio como un partido más, con tu hora y tu grupo ya puestos.',
      'Al terminar cada liga, su resultado suma en la <b>clasificación general del año</b>. Son dos puntuaciones distintas: no se mezclan.',
      'En <b>«Premios»</b> están el <b>Salón de campeones</b> y las <b>Medallas</b>.',
      'En <b>Jugar → «Ganadores de la semana»</b> ves las partidas de esta semana de todo el grupo. La semana va de <b>lunes a domingo</b> y gana el <b>mejor neto</b>: golpes totales menos tu hándicap.',
      'Las normas completas están abajo, en la pestaña Liga, en <b>«Normas de la liga»</b>.' ]},
    { ico:'balanza', t:'Mi hándicap', sub:'Se calcula solo', pasos:[
      'La app lo calcula sola como la Federación: mira tus <b>últimas 20 tarjetas</b> de la app y cuenta solo las mejores (con menos de 20, las que tengas; con menos de 3 no se revisa).',
      'Se actualiza <b>15 minutos después</b> de terminar la partida (por si hay que corregir algún golpe). Ese rato sale en el Inicio la lista de hándicaps.',
      '<b>Nadie lo puede cambiar a mano</b>, tampoco el administrador.',
      'En <b>Mi cuenta → «Mi golf» → «Mi hándicap»</b> ves cómo ha cambiado y qué te hace falta para bajarlo.' ]},
    { ico:'medalla', t:'Medallas', sub:'Logros que vas ganando', pasos:[
      'Se ganan solas con tus tarjetas de la liga: no hay que apuntar nada.',
      'Las ves en la pestaña <b>Liga → Premios → «Medallas»</b>. Toda tu vitrina está en la clasificación de la liga, tocando tu nombre.' ]},
    { ico:'ryder', t:'Ryder Cup', sub:'Equipos contra equipos', pasos:[
      'La organiza el administrador del grupo. Tú solo tienes que apuntarte (en <b>Jugar → Ryder Cup</b>, con <b>«Apuntarme a la Ryder»</b> eliges tu equipo) y jugar.',
      'En la <b>Ryder Cup</b> ves los dos equipos, el marcador y tu partido. Dentro tienes <b>«Qué es y cómo se gana»</b> explicado fácil.' ]},

    { ico:'cartas', t:'Cartas · Para reírse', sub:'Un juego de cartas para pasarlo bien', pasos:[
      'Es un juego <b>solo para reírse</b>: no cuenta para el hándicap, ni para la liga, ni para ninguna clasificación. Tus golpes de verdad no cambian nunca.',
      'En el Inicio pulsa <b>«Cartas · Para reírse»</b> y luego <b>«Crear partida de cartas»</b>. Elige el día, el campo y los jugadores.',
      '<b>Cada jugador usa su propio móvil.</b> Cada uno ve solo sus cartas. Se puede empezar, pero no se puede anotar hasta que todos hayan abierto la partida en su móvil. Antes de empezar, el grupo elige <b>quién marca a quién</b> (toca <b>«Cambiar»</b>), como en las jornadas de una liga.',
      'Al empezar tienes <b>3 cartas</b> y recibes <b>una nueva cada 3 hoyos</b>. Son al azar y distintas para cada uno. Hay tres familias: <b>Ventaja</b> (verde), <b>Travesura</b> (rosa) y <b>Comodín</b> (morado). La <b>Carta Oro</b> es la más rara.',
      'Antes de salir de cada hoyo, <b>elige una carta</b> (o ninguna). Si la carta va contra otro jugador, te pregunta <b>«¿A quién?»</b>. Tu carta es <b>secreta</b> hasta que todos hayan anotado el hoyo.',
      'Después del hoyo, apunta <b>tus golpes y los del jugador al que marcas</b>, con los números grandes. La app avisa con <b>✅ Coincide</b> o <b>⚠️ No coincide</b>; si no coincide, hablad y corregid: los dos podéis volver a tocar la casilla. Cuando cuadran todos sale el <b>hoyo completo</b>, <b>se destapan las cartas solas</b> y se ven los puntos de cada uno y la <b>clasificación general</b>, que también ves arriba mientras juegas.',
      'Los puntos de juego son los del Stableford neto, más lo que den o quiten las cartas. Se ven aparte, en la <b>Copa de las Cartas</b>.',
      'Las cartas que no uses al final valen <b>1 punto</b> cada una. Gana la Copa quien más puntos tenga. También hay premios graciosos, como <b>El Cangrejo</b> y <b>El Consuelo</b>.',
      'Si un jugador se va, quien creó la partida (o el administrador) puede pulsar <b>«Quitar»</b>. Si vuelve, entra con 3 cartas nuevas y 0 puntos.',
      'En <b>«Cómo se juega»</b>, dentro de Cartas, tienes la lista de todas las cartas y lo que hace cada una.' ]},

    { ico:'persona', t:'Mi cuenta', sub:'La pestaña de abajo a la derecha', pasos:[
      '<b>«Mi golf»</b>: tu hándicap, tus últimas partidas y «¿Cómo jugué?».',
      '<b>«Foto o avatar»</b>: pon tu foto o elige un dibujo de golf. Sale al lado de tu nombre en toda la app. Y <b>«Contraseña y datos»</b> para cambiar tu contraseña.',
      '<b>«Mis grupos»</b>: si juegas en varios grupos, cambias de uno a otro aquí. <b>«Invitar amigos»</b>: el enlace y el QR de tu grupo.',
      '<b>Avisos por correo</b>: apaga el interruptor si no quieres el correo cada vez que alguien crea una partida.',
      '<b>Avisos en el móvil</b>: activa el interruptor y toca «Permitir» para que te llegue un aviso al móvil cuando te apunten en una partida. En el iPhone, primero instala la app en la pantalla de inicio.',
      '<b>«Ayuda y club»</b>: Escribir a soporte, Manual de la app, Reglas de golf y App Hato Verde.',
      '<b>«Cerrar sesión»</b> y, pequeño al final, <b>«Borrar mi cuenta»</b>.',
      '<b>«Descargar mis datos»</b>: te bajas todo lo tuyo en un archivo.' ]},
    { ico:'ayuda', t:'Si algo no va', sub:'Lo que más pasa', pasos:[
      '<b>No me llega el correo:</b> mira en «Correo no deseado». En la pantalla de entrar puedes pulsar «Reenviar correo».',
      '<b>No encuentro mi partida:</b> está en <b>Mi cuenta → «Mis últimas partidas»</b>.',
      '<b>No estoy en la lista de jugadores:</b> díselo al administrador de tu grupo.',
      '<b>Un golpe mal apuntado en una partida ya terminada:</b> avisa al administrador cuanto antes.',
      '<b>La app se ha quedado rara:</b> ciérrala del todo y vuelve a abrirla.' ]}
  ];

  // ---------- MANUAL DEL ADMINISTRADOR ----------
  const ADMIN = [
    { nota:'Como administrador puedes hacer todo lo del manual del jugador y, además, lo de aquí. En «Mi cuenta», debajo de tu correo, pone <b>Administrador</b>.' },
    { sec:'Montar el grupo' },
    { ico:'escudo', t:'Crear un grupo nuevo', sub:'Eliges el plan y lo creas', pasos:[
      'Ve a <b>«Mis grupos» → «Crear un grupo con liga»</b> (si aún no tienes grupo, pulsa <b>«Crear mi grupo»</b>).',
      'Elige el <b>plan</b> según cuántos jugadores vais a ser: <b>Par</b> hasta 11, <b>Birdie</b> hasta 30, <b>Eagle</b> hasta 50 o <b>Club</b> sin límite. Ahora mismo son gratis.',
      'Pulsa <b>«Activar el plan»</b>, pon el <b>nombre del grupo</b> y pulsa <b>«Crear el grupo»</b>. Quedas como su administrador.',
      'Para cambiar de plan más adelante: «Mi cuenta» → <b>«Plan del grupo»</b>.',
      'La app te guía en unos pasos: <b>campo</b> donde soléis jugar, <b>colores</b> de la app, <b>escudo</b> con las iniciales y <b>patrocinador</b> (opcional).',
      'Pulsa <b>«Guardar la portada»</b>. Se puede cambiar cuando quieras desde «Mi cuenta» → <b>«Cambiar la portada del grupo»</b>.' ]},
    { ico:'enlace', t:'Invitar a los jugadores', sub:'Un enlace para todo el grupo', pasos:[
      'Abre <b>«Mi cuenta»</b> (abajo, a la derecha) y pulsa <b>«Invitar amigos»</b>.',
      'Pulsa <b>«Enviar por WhatsApp»</b> y mándalo al grupo, o enseña el <b>código QR</b>.',
      'Al abrirlo y crear su cuenta, cada jugador <b>entra directamente</b> en tu grupo.',
      'Si el enlace llega a quien no debe, pulsa <b>«Cambiar el enlace»</b>: el anterior deja de valer.',
      'Si alguien ya tiene cuenta en acgolf, en <b>«Miembros del grupo»</b> → <b>«Añadir a alguien que ya tiene cuenta»</b> escribe su correo.' ]},
    { ico:'grupo', t:'Miembros y jugadores de la liga', sub:'Quién está en el grupo', pasos:[
      '<b>«Miembros»</b> (en «Mi cuenta», recuadro de administrador): ves quién tiene cuenta, añades o <b>quitas</b> a alguien.',
      '<b>«Jugadores de la liga»</b>: añades un jugador con su <b>hándicap de partida</b> o lo quitas.',
      'Después, el hándicap lo actualiza la app sola. <b>Ni tú lo puedes cambiar a mano</b>: así nadie hace trampas.',
      '<b>Fotos y avatares</b> (en «Mi cuenta»): puedes poner la foto a cualquier jugador de tu grupo.' ]},

    { sec:'Partidos y partidas' },
    { ico:'megafono', t:'Gestionar un partido organizado', sub:'Apuntados, bajas y reserva', pasos:[
      'Toca la tarjeta del partido en el Inicio para abrirlo.',
      '<b>Dar de baja a alguien:</b> toca su nombre en la lista y pulsa <b>«No voy»</b>.',
      '<b>Apuntar a otro:</b> toca su nombre y elige la hora. Para alguien de fuera, escríbelo en el buscador y pulsa <b>«Apuntar como invitado»</b>.',
      '<b>«Pedir reserva al club»</b> (si el campo tiene correo de reservas): se abre tu correo con el mensaje ya escrito (día, horas y jugadores). Solo tienes que pulsar Enviar. La primera vez te pide tu teléfono para que el club te llame.',
      '<b>«Crear la partida con los apuntados»</b>: la partida queda lista con cada uno en su hora.',
      '<b>«Borrar este partido»</b>: desaparece para todos.' ]},
    { ico:'papelera', t:'Borrar una partida', sub:'Solo el administrador', pasos:[
      'Abre la partida (desde <b>Jugar → «Próximos partidos»</b> o desde <b>Mi cuenta → «Mis últimas partidas»</b>) y pulsa <b>«Borrar este partido»</b> (o «Ver o borrar el partido»).',
      '<b>Solo el administrador</b> puede borrar partidas: ni siquiera quien la organizó.',
      'Se borra para todos y <b>no se puede deshacer</b>.',
      'Si la partida ya estaba terminada, sus golpes salen de la liga y <b>los hándicaps se vuelven a calcular solos</b>.' ]},

    { sec:'Torneos' },
    { ico:'calendario', t:'Crear una liga', sub:'Varias jornadas con clasificación', pasos:[
      'En la pestaña <b>Liga</b>, en el recuadro <b>«Solo administrador»</b>, pulsa <b>«Ligas»</b> y luego <b>«＋ Crear liga»</b>. Los jugadores solo se apuntan: crear ligas es cosa del administrador.',
      'Ponle <b>nombre</b> y toca los <b>jugadores</b>.',
      'Elige cuántas <b>jornadas</b>, si se juega en <b>sábado o domingo</b>, <b>cada semana o cada 15 días</b>, el <b>campo</b> y la <b>primera hora</b>.',
      'Elige la salida: <b>por un hoyo</b> (una partida cada 10 minutos) o <b>al tiro</b> (todos a la vez, cada grupo en un hoyo).',
      'Revisa el calendario y pulsa <b>«Crear la liga»</b>.',
      'Cada jornada es <b>una partida con todos</b>. Puntos por puesto como en la Fórmula 1: 25, 18, 15, 12, 10, 8, 6, 4, 2 y 1.',
      'En las jornadas de liga se juega <b>con marcador</b>: la tarjeta solo cuenta si la confirma el marcador.' ]},
    { ico:'lapiz', t:'Preparar cada jornada', sub:'Fecha, hora y grupos', pasos:[
      'Dentro de la liga, <b>toca una jornada</b>.',
      'Puedes cambiar su <b>fecha, campo, hora y salida</b>.',
      'Los grupos los hace la app, distintos cada jornada. Pulsa <b>«Repartir de nuevo»</b> o cámbialos a mano.',
      'Si alguien no juega, pásalo a <b>«No juega esta jornada»</b>. Un sustituto puede jugar, pero no suma puntos.',
      'Pulsa <b>«Guardar y publicar el partido»</b>: los jugadores lo ven ya hecho.',
      'Para quitar una liga entera: <b>«Borrar esta liga»</b>. Las partidas ya jugadas no se tocan.' ]},
    { ico:'ryder', t:'Crear una Ryder Cup', sub:'Dos equipos, a match play', pasos:[
      'En <b>Jugar</b> pulsa <b>«Ryder Cup»</b> y luego <b>«Crear una Ryder»</b>. Son 3 pasos. Solo el administrador puede crearla.',
      'Elige el <b>día</b> y el <b>campo</b>, el <b>nombre y el color</b> de cada equipo y los <b>jugadores</b> de cada uno.',
      'Marca las modalidades: <b>Foursome</b> (una bola por pareja), <b>Fourball</b> (cuenta la mejor bola de la pareja) e <b>Individuales</b>.',
      'La app <b>empareja por hándicap</b>. Si quieres, cambia a cualquier jugador de sitio.',
      'Pulsa <b>«Crear la Ryder»</b>. Ganar un partido da 1 punto; empatar, medio punto a cada equipo.' ]},

    { sec:'Más ajustes' },
    { ico:'mapa', t:'Greens en el mapa', sub:'Para que funcione la distancia por GPS', pasos:[
      'Abre <b>«Greens en el mapa»</b> (el super administrador lo encuentra en el Panel general → Campos).',
      'Pulsa <b>«Traer del mapa libre»</b>: la app coloca sola los greens que encuentra.',
      'Para corregir uno, elige el hoyo y <b>toca su green</b> en la foto del campo.',
      'Pulsa <b>«Guardar»</b>. También puedes hacerlo en el campo: en el hoyo, pulsa <b>«Guardar green aquí»</b>.' ]},
    { ico:'pintura', t:'La portada del grupo', sub:'Escudo, colores y patrocinador', pasos:[
      '«Mi cuenta» → <b>«Portada»</b> (recuadro de administrador).',
      'Cambia el <b>tono de fondo</b>, el <b>color</b>, el <b>escudo</b> o el <b>patrocinador</b>. La app cambia mientras eliges.',
      'Pulsa <b>«Guardar la portada»</b>.' ]},
    { ico:'papelera', t:'Bajas y borrar el grupo', sub:'Con cuidado: no se puede deshacer', pasos:[
      'Si algún jugador pide borrar su cuenta, te sale en «Mi cuenta» en <b>«Cuentas para borrar»</b>. Ponte en contacto con acgolf para terminar de borrarla.',
      'Para borrar el grupo entero: <b>«Mis grupos» → «Borrar»</b> y escribe su nombre para confirmar.',
      'Se borran sus jugadores, partidas, hándicaps y ligas. Los Iscariotes no se pueden borrar.' ]}
  ];
  const SUPER = [
    { sec:'Solo super administrador' },
    { ico:'corona', t:'Panel de super administrador', sub:'Todos los grupos de acgolf', pasos:[
      'En «Mi cuenta», arriba del todo: <b>«Panel general»</b>. Ves todos los grupos y todos los usuarios.',
      '<b>Códigos de administrador:</b> crea un código y mándaselo a quien vaya a montar un grupo nuevo. Cada código sirve una vez.',
      'Puedes <b>hacer super administrador</b> a otro usuario o quitárselo.',
      'En el Inicio ves el <b>contador</b> de jugadores con cuenta y cuántos han usado la app hoy y esta semana.',
      'Al tocar el contador ves también los <b>patrocinadores</b>: cuántas veces se ha visto su logo y <b>quién ha ido a su web</b>, con filtro por periodo y por grupo.',
      '<b>«Mandarme un correo de prueba»</b>: comprueba que los avisos por correo funcionan.' ]}
  ];

  // ---------- Las 4 partes del manual (una por pestaña de la app) ----------
  const TODO = JUGADOR.concat(ADMIN, SUPER);
  const por = t => { const x = TODO.find(o => o.t === t); if(!x) throw new Error('Manual: falta «' + t + '»'); return x; };
  const grupo = lista => lista.map(x => typeof x === 'string' ? por(x) : x);
  const PARTES = {
    inicio: { ico:'casa', t:'Inicio', sub:'Empezar y tu grupo', cab:'Lo que necesitas para empezar y qué hay en cada bloque.',
      j: grupo([ { sec:'Para empezar' }, 'Entrar por primera vez', 'Tener la app en el móvil', 'La pantalla de Inicio', 'Apuntarte a un partido' ]), a: [], s: [] },
    jugar: { ico:'bandera', t:'Jugar', sub:'Partidas y anotar golpes', cab:'Todo lo de una partida, de antes a después.',
      j: grupo([ { sec:'Antes de jugar' }, 'Crear una partida', 'Organizar un partido con amigos', 'Campos de golf',
                 { sec:'Durante la partida' }, 'Apuntar los golpes', 'Sin cobertura o si sales de la app', 'Terminar la partida', 'Partidas de una liga (con marcador)',
                 { sec:'Después de jugar' }, 'Resumen al terminar',
                 { sec:'Otras formas de jugar' }, 'Cartas · Para reírse', 'Ryder Cup' ]),
      a: grupo([ 'Gestionar un partido organizado', 'Borrar una partida', 'Crear una Ryder Cup' ]), s: [] },
    liga: { ico:'trofeo', t:'Liga', sub:'Ligas, puntos y premios', cab:'Cómo se puntúa, qué premios hay y cómo se organiza una liga.',
      j: grupo([ { sec:'Clasificación y premios' }, 'La liga y los premios', 'Medallas' ]),
      a: grupo([ 'Crear una liga', 'Preparar cada jornada' ]), s: [] },
    cuenta: { ico:'persona', t:'Mi cuenta', sub:'Hándicap, avisos y ayuda', cab:'Tu hándicap, tus datos, tus avisos y qué hacer si algo falla.',
      j: grupo([ { sec:'Mi golf' }, 'Mi hándicap', '¿Cómo jugué?', { sec:'Mi cuenta' }, 'Mi cuenta', 'Si algo no va' ]),
      a: grupo([ 'Crear un grupo nuevo', 'Invitar a los jugadores', 'Miembros y jugadores de la liga', 'La portada del grupo', 'Greens en el mapa', 'Bajas y borrar el grupo' ]),
      s: grupo([ 'Panel de super administrador' ]) }
  };
  const ORDEN = ['inicio', 'jugar', 'liga', 'cuenta'];
  let vista = null;   // null = los 4 botones; si no, la parte abierta

  // ---------- Pintar ----------
  function lista(items){
    return items.map(x => {
      if(x.sec) return '<div class="rg-sec-t">' + x.sec + '</div>';
      return '<details class="rg-item mn-item" name="manual">'
        + '<summary>' + ico(x.ico) + '<span class="rg-st"><b>' + x.t + (x.nuevo ? ' <em class="mn-nuevo">Nuevo</em>' : '') + '</b><small>' + x.sub + '</small></span><span class="rg-mas" aria-hidden="true"></span></summary>'
        + '<ol class="rg-pasos mn-pasos">' + x.pasos.map(p => '<li>' + p + '</li>').join('') + '</ol>'
        + '</details>';
    }).join('');
  }
  const cajaAdm = (tit, items) => '<div class="mn-adm"><p class="mn-adm-t">' + tit + '</p><div class="rg-lista mn-lista">' + lista(items) + '</div></div>';

  function pintarPortada(){
    return '<div class="mn-grandes">' + ORDEN.map(k => {
      const q = PARTES[k];
      return '<button type="button" class="mn-gran" data-v="' + k + '">' + ico(q.ico)
        + '<span class="mn-gran-t"><b>' + q.t + '</b><small>' + q.sub + '</small></span><span class="mn-gran-f" aria-hidden="true">›</span></button>';
    }).join('') + '</div>'
    + '<div class="rg-pie">¿Dudas que no están aquí? Pregunta al administrador de tu grupo o escribe a soporte.</div>'
    + (window.acgolfAyuda ? '<a class="ay-soporte" href="' + window.acgolfAyuda.correoSoporte() + '">✉️ Escribir a soporte</a>'
        + '<button type="button" class="ay-visto' + (window.acgolfAyuda.visto() ? ' hecho' : '') + '" id="mnVisto">' + (window.acgolfAyuda.visto() ? '✓ Visto' : 'Visto: no volver a avisar') + '</button>' : '');
  }
  function pintarParte(k){
    const q = PARTES[k];
    return (k === 'inicio' ? '<div class="mn-novedades" id="mnNovedades"><div class="mn-nov-t">' + ico('estrella').replace('rg-ico', 'mn-nov-ico') + '<span>' + NOVEDADES.t + '</span></div><ul>' + NOVEDADES.items.map(i => '<li>' + i + '</li>').join('') + '</ul></div>' : '')
      + '<div class="rg-lista mn-lista">' + lista(q.j) + '</div>'
      + (esAdmin() && q.a.length ? cajaAdm('SOLO ADMINISTRADOR', q.a) : '')
      + (esSuper() && q.s.length ? cajaAdm('SOLO SUPER ADMINISTRADOR', q.s) : '');
  }

  function pintar(){
    const body = $('manualBody'); if(!body) return;
    const q = vista ? PARTES[vista] : null;
    const tit = $('manualTitulo'), sub = $('manualSub'), kick = document.querySelector('#manualOverlay .derbi-cab-k');
    if(kick) kick.textContent = q ? 'Manual · ' + q.t : 'acgolf · paso a paso';
    if(tit) tit.textContent = q ? q.t : 'Manual';
    if(sub) sub.textContent = q ? q.cab : '¿Qué quieres aprender?';
    ['manualVolver', 'manualVolver2'].forEach(id => { const b = $(id); if(b) b.textContent = q ? '‹ Volver al manual' : '‹ Volver'; });
    body.innerHTML = q ? pintarParte(vista) : pintarPortada();
    body.querySelectorAll('.mn-gran').forEach(b => b.addEventListener('click', () => { vista = b.dataset.v; pintar(); arriba(); }));
    const v = $('mnVisto');
    if(v) v.onclick = async () => { await window.acgolfAyuda.marcarVisto(); v.classList.add('hecho'); v.textContent = '✓ Visto'; };
    // Color de acento del grupo: el mismo que usan los títulos de apartado
    const t = body.querySelector('.rg-sec-t');
    if(t){ try { body.style.setProperty('--mn-acento', getComputedStyle(t).color); } catch(e){} }
    // Solo uno abierto a la vez, y se lleva a la vista
    body.querySelectorAll('details.mn-item').forEach(d => d.addEventListener('toggle', () => {
      if(!d.open) return;
      body.querySelectorAll('details.mn-item').forEach(o => { if(o !== d) o.open = false; });
      setTimeout(() => { try { d.scrollIntoView({ behavior:'smooth', block:'start' }); } catch(e){} }, 60);
    }));
  }
  function arriba(){ const card = document.querySelector('#manualOverlay .reglas-card'); if(card) card.scrollTop = 0; const ov = $('manualOverlay'); if(ov) ov.scrollTop = 0; }

  function ventana(){
    let ov = $('manualOverlay');
    if(ov) return ov;
    ov = document.createElement('div');
    ov.id = 'manualOverlay'; ov.className = 'modal-overlay derbi-overlay'; ov.hidden = true;
    ov.innerHTML = '<div class="modal-card derbi-card reglas-card" role="dialog" aria-labelledby="manualTitulo">'
      + '<div class="reglas-cab"><div class="derbi-cab-k">acgolf · paso a paso</div><h2 id="manualTitulo">Manual</h2><p id="manualSub"></p></div>'
      + '<button type="button" class="home-volver pantalla-volver" id="manualVolver">‹ Volver</button>'
      + '<div id="manualBody"></div>'
      + '<button type="button" class="home-volver pantalla-volver" id="manualVolver2">‹ Volver</button>'
      + '</div>';
    document.body.appendChild(ov);
    // «Volver»: dentro de una parte vuelve a los 4 botones; en los 4 botones cierra el manual
    ['manualVolver', 'manualVolver2'].forEach(id => $(id).addEventListener('click', () => { if(vista){ vista = null; pintar(); arriba(); } else cerrar(); }));
    return ov;
  }
  function abrir(p){
    const ov = ventana();
    vista = PARTES[p] ? p : null;
    pintar();
    ov.hidden = false;
    arriba();
  }
  function cerrar(){ const ov = $('manualOverlay'); if(ov) ov.hidden = true; vista = null; }

  // ---------- Botón en el Inicio (después de «Consejos de golf») ----------
  function ponerBoton(){
    if($('hmManual')) return;
    const ref = $('hmConsejos') || document.querySelector('.home-menu-btn:last-of-type');
    if(!ref) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'home-menu-btn'; b.id = 'hmManual';
    b.innerHTML = ico('ayuda').replace('rg-ico', '') + '<span>Manual de la app</span>' + (typeof icono === 'function' ? icono('flecha', 'hm-flecha') : '');
    b.onclick = () => abrir();
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ponerBoton); else ponerBoton();
  window.acgolfManual = { abrir, cerrar };
})();
