// Ryder: los dos partidos que salen juntos van en su «Partida N», con un solo hoyo de salida, y la hoja de salidas usa el mismo número (Carlos, 25-dic-2026)
const fs = require('fs'); let mal = 0;
const t = fs.readFileSync(process.argv[2] || 'pruebas-src/ryder.js', 'utf8');
const c = (n, ok) => { console.log((ok ? 'BIEN ' : 'MAL  ') + n); if(!ok) mal++; };
c('al preparar salen las partidas numeradas', t.includes('class="ry-partida-t">Partida '));
c('un solo hoyo de salida por partida', t.includes("salidaBtns(g.join(','), s)"));
c('la hoja de salidas lleva el número', t.includes('class="ry-hs-t">Partida '));
process.exit(mal ? 1 : 0);
