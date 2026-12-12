// Comprueba que el código real de acgolf.es lleva el árbol único y el botón «Compartir por WhatsApp» (12-dic-2026).
// Uso: node tools/pruebas-arnes/arbol-whatsapp-en-la-real.js /ruta/a/acgolf-app
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || '.';
const idx = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const js = (idx.match(/app-[0-9a-f]+\.js/) || [])[0];
const css = (idx.match(/app-[0-9a-f]+\.css/) || [])[0];
let mal = 0;
const ok = (c, t) => { console.log((c ? 'BIEN  ' : 'MAL   ') + t); if (!c) mal++; };
ok(!!js && !!css, 'index.html apunta a un app-*.js y un app-*.css');
const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
ok(sw.includes(js) && sw.includes(css), 'sw.js guarda los mismos archivos que index.html');
const b = fs.readFileSync(path.join(dir, js), 'utf8'), c = fs.readFileSync(path.join(dir, css), 'utf8');
['arbol_es_unido', 'arbol_jugadores', 'arbol_birdies', 'dibujarImagen', 'compartirWhats', 'data-an-wa', 'Compartir por WhatsApp', 'Arbol-de-los-birdies.png', 'navigator.canShare', 'en un solo árbol'].forEach(k => ok(b.includes(k), 'el código lleva «' + k + '»'));
ok(c.includes('.an-wa{') && c.includes('.an-wa-msg'), 'los estilos llevan el botón (.an-wa) y su aviso (.an-wa-msg)');
ok(b.includes('arbol-navidad.js'), 'el Árbol de Navidad sigue dentro');
process.exit(mal ? 1 : 0);
