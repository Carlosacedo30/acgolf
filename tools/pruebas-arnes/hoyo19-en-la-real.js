// Comprueba que el código real de acgolf.es lleva el Hoyo 19 y «Tu partida» (norma del 4-dic: todo cambio con prueba).
// Uso: node tools/pruebas-arnes/hoyo19-en-la-real.js /ruta/a/acgolf-app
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
['campeonDe', 'tablaCompacta', 'cmjEmbed', 'montarCmj', 'lmCamp', 'Ver el Hoyo 19', 'resultados de todos', 'Ver tu partida'].forEach(k => ok(b.includes(k), 'el código lleva «' + k + '»'));
ok(c.includes('.lm-camp') && c.includes('.up-tc'), 'los estilos llevan .lm-camp y .up-tc');
ok(b.includes('arbol-navidad.js'), 'el Árbol de Navidad sigue dentro');
process.exit(mal ? 1 : 0);
