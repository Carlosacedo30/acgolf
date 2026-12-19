// Comprueba (19-dic-2026): Ryder con «HCP Fed», «Hoyo de desempate» y capitanes que marcan con la lista cerrada.
// Uso: node tools/pruebas-arnes/ryder-hcp-fed-desempate.js /ruta/a/pruebas   (o a la carpeta de acgolf-app)
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'pruebas';
let mal = 0;
const ok = (c, t) => { console.log((c ? 'BIEN  ' : 'MAL   ') + t); if (!c) mal++; };
const todo = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
ok(todo.includes('Un hoyo de desempate entre un jugador de cada equipo'), 'punto 6: «Un hoyo de desempate…»');
ok(!todo.includes('Un partido de desempate entre'), 'ya no queda «Un partido de desempate»');
ok(todo.includes("desempate: 'Hoyo de desempate'"), 'la tabla del administrador dice «Hoyo de desempate»');
ok(todo.includes('Gana quien haya ganado más hoyos en total'), 'sigue la opción «más hoyos ganados»');
ok(todo.includes("'ryder_normas_enviar'") && todo.includes("['copa','hoyos','desempate']") === false, 'se envía a la base con el mismo valor «desempate» (sin cambiar la base)');
ok(todo.includes('puede = mi >= 0;') && !todo.includes('puede = mi >= 0 && !x.cerrada'), 'el capitán puede marcar aunque la lista esté cerrada');
ok(!todo.includes('La lista está cerrada: ya no se puede cambiar la elección'), 'sin el aviso de lista cerrada en las normas');
ok(todo.includes('HCP Fed '), 'sale «HCP Fed»');
ok(todo.includes("'HCP liga '"), 'sin hándicap de la Federación sigue «HCP liga»');
ok(/fa: d\.a\.map\(tieneFed\)/.test(todo) && /fa: \(g\.fa \|\| \[\]\)/.test(todo) && /fa: d\.fa \|\| \[\]/.test(todo), 'los partidos guardan y leen si el hándicap es de la Federación (fa/fb)');
process.exit(mal ? 1 : 0);
