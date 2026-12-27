#!/usr/bin/env bash
# © 2026 Carlos Acedo Domínguez. Todos los derechos reservados.
# Genera la web de acgolf.es (repositorio acgolf-app) a partir de la versión de pruebas.
# La app de la liga no se toca.
set -euo pipefail
cd "$(dirname "$0")/.."
DEST="${1:-../acgolf-app}"
bash tools/hacer-pruebas.sh >/dev/null
[ -d "$DEST/.git" ] || { echo "ERROR: no encuentro el repositorio acgolf-app en $DEST"; exit 1; }
find "$DEST" -mindepth 1 -maxdepth 1 ! -name .git ! -name .github ! -name .gitignore ! -name .gitleaks.toml ! -name reels ! -name promos -exec rm -rf {} +
cp -R pruebas/. "$DEST/"
cp acgolf-es/manifest.json acgolf-es/sw.js acgolf-es/instalar.js acgolf-es/instalar.css acgolf-es/instalar.html acgolf-es/app-golf.html acgolf-es/pantalla-*.webp acgolf-es/og-acgolf.jpg acgolf-es/og-acgolf-2.jpg acgolf-es/icon-*.png acgolf-es/video.mp4 acgolf-es/robots.txt acgolf-es/sitemap.xml acgolf-es/google*.html "$DEST/"
cp -R acgolf-es/web "$DEST/"  # la web para quien llega de internet: acgolf.es/web/
echo "acgolf.es" > "$DEST/CNAME"
# acgolf.es usa la base de datos REAL (svnkgmbfanwftncopqjg). La web de pruebas usa otra distinta.
sed -i \
  -e "s#https://qjtsjcfalettgvrlwwnr.supabase.co#https://svnkgmbfanwftncopqjg.supabase.co#" \
  -e "s#sb_publishable_HnUJlKmYnPGw8z-CAv87nA_EyN0l-cJ#sb_publishable_7ZPtF55SSEJhiP91H14Dpw_pGqEQ3-X#" \
  "$DEST/js/rondas-compartidas.js"
# Las voces nuevas de la tele (x-*, n-*) ya están copiadas en el almacén real (29-nov-2026): acgolf.es las lee de su propia base
sed -i "s#https://qjtsjcfalettgvrlwwnr.supabase.co/storage/v1/object/public/voces-directo/v1/#https://svnkgmbfanwftncopqjg.supabase.co/storage/v1/object/public/voces-directo/v1/#" "$DEST/tele-directo.js"
grep -q svnkgmbfanwftncopqjg "$DEST/js/rondas-compartidas.js" || { echo "ERROR: acgolf.es no apunta a la base real"; exit 1; }
if grep -rq qjtsjcfalettgvrlwwnr "$DEST/js/rondas-compartidas.js"; then echo "ERROR: acgolf.es apunta a la base de pruebas"; exit 1; fi
touch "$DEST/.nojekyll"
# «Modo entrenamiento» (27-dic-2026): SOLO en pruebas hasta que Carlos dé permiso. Para pasarlo, quitar este bloque.
rm -f "$DEST/entrenamiento.js" "$DEST/entrenamiento.css"
sed -i '/<script src="entrenamiento\.js/d; /<link rel="stylesheet" href="entrenamiento\.css/d' "$DEST/index.html"
# Las direcciones de pruebas pasan a ser acgolf.es
grep -rl "carlosacedo30.github.io/acgolf/pruebas/" "$DEST" --include=*.js --include=*.html | xargs -r sed -i "s#https://carlosacedo30.github.io/acgolf/pruebas/#https://acgolf.es/#g"
python3 - "$DEST/index.html" <<'PY'
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
s = s.replace('<title>App de Golf · PRUEBAS</title>\n<meta name="robots" content="noindex">', '''<title>acgolf · App de golf gratis para jugar con amigos: tarjeta, hándicap y liga</title>
<meta name="description" content="App de golf gratis para el móvil: apunta la tarjeta hoyo a hoyo, calcula hándicap y Stableford, organiza partidos y lleva la liga de tu grupo de amigos. Instálala gratis en tu móvil.">
<link rel="canonical" href="https://acgolf.es/">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="acgolf">
<meta property="og:title" content="acgolf · App de golf gratis para jugar con amigos">
<meta property="og:description" content="El golf entre amigos: tarjeta, hándicap, liga y la tele en directo. Gratis.">
<meta property="og:url" content="https://acgolf.es/">
<meta property="og:image" content="https://acgolf.es/og-acgolf-2.jpg">
<meta property="og:image:width" content="400">
<meta property="og:image:height" content="400">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"acgolf","url":"https://acgolf.es/","applicationCategory":"SportsApplication","operatingSystem":"iPhone, Android, ordenador (navegador)","inLanguage":"es","description":"App de golf gratis para jugar con amigos: tarjeta hoyo a hoyo, hándicap de juego, Stableford, liga del grupo y estadísticas.","offers":{"@type":"Offer","price":"0","priceCurrency":"EUR"},"image":"https://acgolf.es/icon-512.png"}</script>''', 1)  # acgolf.es SÍ debe salir en Google (el noindex es solo para pruebas)
s = s.replace('<body>', '<body>\n<noscript><p><a href="app-golf.html">acgolf: app de golf gratis para jugar con amigos</a></p></noscript>', 1)
s = s.replace('<div class="pr-banda">Pruebas</div>\n', '', 1)  # en acgolf.es no sale el cartel de PRUEBAS
import re
# Idiomas APAGADOS (Carlos, 26-dic-2026): la app sale solo en español. El interruptor es window.acgolfIdiomasOn, en hacer-pruebas.sh.
assert 'idioma.js' in s
s = s.replace('<meta name="apple-mobile-web-app-title" content="App Golf">', '<meta name="apple-mobile-web-app-title" content="acgolf">', 1)
s = s.replace('<meta name="theme-color" content="#0E1F3D">', '<meta name="theme-color" content="#111316">', 1)
s = s.replace('<link rel="apple-touch-icon" href="icon-180.png">', '<link rel="apple-touch-icon" href="icon-180.png?v=4">\n<link rel="icon" href="icon-192.png?v=4" type="image/png">', 1)
if 'instalar.js' not in s:  # desde el 30-nov-2026 la versión de pruebas ya lo trae (aviso + tarjeta del Inicio)
    s = s.replace('</head>', '<link rel="stylesheet" href="instalar.css?v=4">\n<script src="instalar.js?v=3"></script>\n</head>', 1)
# Estadísticas de visitas con Umami (sin cookies; solo en acgolf.es, no en pruebas)
s = s.replace('</head>', '<script defer src="https://cloud.umami.is/script.js" data-website-id="d5a09845-aabf-40a9-9df7-1b2d973cb1da"></script>\n</head>', 1)
assert 'cloud.umami.is' in s
assert 'instalar.js' in s and 'noindex' not in s and 'rel="canonical"' in s and 'pr-banda' not in s
open(p, 'w', encoding='utf-8').write(s)
PY
grep -rq "carlosacedo30.github.io/acgolf/pruebas" "$DEST" --include=*.js && { echo "ERROR: quedan direcciones antiguas"; exit 1; }
# Empaquetar para que cargue rápido con mala cobertura (esbuild se instala la primera vez)
[ -x tools/node_modules/.bin/esbuild ] || npm install --silent --prefix tools esbuild@0.24.2 >/dev/null
python3 tools/empaquetar.py "$DEST"
node --check "$DEST"/app-*.js || { echo "ERROR: el paquete de código no es válido"; exit 1; }
echo "Web de acgolf.es generada en $DEST"
