// La cuenta atrás de Navidad: del 26 de diciembre al 6 de enero cuenta para los Reyes (fallo del 1-ene-2027: contaba para la Navidad siguiente).
const src = require('fs').readFileSync(__dirname + '/../../pruebas-src/navidad-reyes.js', 'utf8');
const f = src.slice(src.indexOf('function textoCuenta'), src.indexOf('function montar'));
let fallos = 0;
for (const [dia, ok] of [['2026-12-01', '24 días para Navidad'], ['2026-12-25', '¡Feliz Navidad!'], ['2026-12-26', '11 días para los Reyes'], ['2026-12-31', '6 días para los Reyes'],
  ['2027-01-01', '5 días para los Reyes'], ['2027-01-05', '1 día para los Reyes'], ['2027-01-06', '¡Hoy es día de Reyes!']]) {
  const Fija = class extends Date { constructor(...a) { a.length ? super(...a) : super(dia + 'T10:00:00'); } };
  const t = new Function('Date', f + 'return textoCuenta()')(Fija).replace(/<\/?b>/g, '');
  const bien = t.endsWith(ok); if (!bien) fallos++;
  console.log((bien ? 'BIEN  ' : 'MAL   ') + dia + ': ' + t);
}
process.exit(fallos ? 1 : 0);
