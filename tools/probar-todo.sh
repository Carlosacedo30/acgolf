#!/usr/bin/env bash
# Pasa TODAS las pruebas automáticas antes de publicar. No toca ninguna base de datos.
#   bash tools/probar-todo.sh                 → prueba la web de pruebas
#   bash tools/probar-todo.sh /ruta/paquete   → además, el recorrido con el paquete de acgolf.es ya montado
# Sale con error si algo falla: entonces NO se publica.
cd "$(dirname "$0")/.." || exit 1
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
T=tools/pruebas-arnes; TMP=$(mktemp -d); fallos=0; PIDS=()
trap 'kill "${PIDS[@]}" 2>/dev/null; rm -rf "$TMP"' EXIT
for pt in 8833 8901; do if (exec 3<>/dev/tcp/127.0.0.1/$pt) 2>/dev/null; then echo "FALLO  el puerto $pt está ocupado: ciérralo y repite"; exit 1; fi; done
servir(){ (cd "$1" && exec python3 -m http.server "$2" >/dev/null 2>&1) & PIDS+=($!); sleep 1; }
pasar(){ local nombre="$1"; shift
  if timeout 200 "$@" > "$TMP/log" 2>&1; then echo "BIEN   $nombre"; else echo "FALLO  $nombre"; grep -E "^(MAL|FALLO)|Error" "$TMP/log" | head -5 | sed 's/^/         /'; fallos=$((fallos+1)); fi; }
recorrido(){ # $1 = carpeta de la web, $2 = título
  rm -rf "$TMP/web"; cp -r "$1" "$TMP/web"; cp $T/recorrido/fake.js $T/recorrido/archivo-900.woff2 "$TMP/web/"
  sed -i 's#</head>#<style>@font-face{font-family:Archivo;font-weight:900;src:url(archivo-900.woff2)}</style></head>#' "$TMP/web/index.html"   # la letra real: sin internet saldría otra más estrecha
  sed -i 's#<script src="https[^"]*supabase-js@[^>]*></script>#<script src="fake.js"></script>#' "$TMP/web/index.html"
  grep -q 'src="fake.js"' "$TMP/web/index.html" || { echo "FALLO  $2: no se pudo poner la base falsa"; fallos=$((fallos+1)); return; }
  servir "$TMP/web" 8901
  pasar "$2: golpes sin cobertura" node $T/recorrido/golpes-sin-cobertura.js
  pasar "$2: golpes si no se ve la partida" node $T/recorrido/golpes-otro-grupo.js
  pasar "$2: Ryder sin cobertura" node $T/recorrido/ryder-sin-cobertura.js
  pasar "$2: Ryder por el hoyo 10" node $T/recorrido/ryder-hoyo-salida.js
  pasar "$2: Ryder, candado de 4 horas" node $T/recorrido/ryder-candado.js
  pasar "$2: Ryder hándicaps, dos móviles y enlace" node $T/recorrido/ryder-avisos.js
  pasar "$2: Ryder, el Inicio del día" node $T/recorrido/ryder-inicio-dia.js
  pasar "$2: Ryder, no ha venido un jugador" node $T/recorrido/ryder-no-vino.js
  if grep -q ryder_elegir "$TMP/web/ryder-inscripcion.js" 2>/dev/null; then pasar "$2: Ryder, elección de capitanes" node $T/recorrido/ryder-eleccion.js; fi
  if grep -q ryImp "$TMP/web/ryder.js"; then pasar "$2: Ryder, imprevistos" node $T/recorrido/ryder-imprevistos.js; fi
  pasar "$2: solo en español" node $T/recorrido/solo-espanol.js
  pasar "$2: registro (cuenta nueva, antigua e invitación)" node $T/recorrido/registro.js
  if [ -f "$TMP/web/entrenamiento.js" ]; then pasar "$2: modo entrenamiento" node $T/recorrido/entrenamiento.js; fi
  pasar "$2: 9 hoyos" node $T/recorrido/nueve-hoyos.js
  if [ -f "$TMP/web/partida-abierta.js" ]; then pasar "$2: añadir, quitar y partida repetida" node $T/recorrido/partida-abierta.js; fi
  kill "${PIDS[-1]}"; wait "${PIDS[-1]}" 2>/dev/null; unset 'PIDS[-1]'; }
pasar "Aviso de fallos a Sentry" node $T/sentry-aviso.js
pasar "Cuenta atrás de Navidad y Reyes" node $T/reyes-cuenta.js
pasar "Las Vegas: cuentas" node $T/las-vegas.js
pasar "Campos: regulan hándicap" node $T/handicap-campos.js
pasar "Ryder: desempate y HCP Fed" node $T/ryder-hcp-fed-desempate.js pruebas
pasar "Ryder: preparar y editar" node $T/ryder-preparar-editar.js
pasar "Ryder: correo" node --experimental-strip-types tools/pruebas-arnes/ryder-correo.mjs
pasar "Ryder: solo en su grupo" node $T/ryder-solo-su-grupo.js
pasar "Página «Todo lo que hace»" python3 $T/funciones-web.py
servir pruebas 8833
pasar "Marcador de liga" node $T/marcador-liga.js 8833
pasar "Jugador sin móvil y «no ha elegido»" node $T/marcador-sin-movil.js 8833
pasar "Añadir jugador en liga con marcadores" node $T/marcador-anadir.js 8833
pasar "Control de partida" node $T/control-partida.js 8833
pasar "Correo largo cabe en la confirmación" node $T/correo-largo.js 8833
pasar "Árbol de Navidad" python3 $T/arbol-imagen.py
pasar "Circuito sin parpadeo" python3 $T/circuito-sin-parpadeo.py
pasar "Palabras enteras (no se cortan)" python3 $T/palabras-enteras.py
recorrido pruebas "Pruebas"
if [ -n "$1" ]; then recorrido "$1" "acgolf.es"; fi
echo; if [ $fallos = 0 ]; then echo "TODO BIEN: se puede publicar."; else echo "$fallos FALLOS: NO publicar."; exit 1; fi
