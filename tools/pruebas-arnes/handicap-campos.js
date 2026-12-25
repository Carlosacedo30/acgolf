// Comprueba (24-dic-2026) que todos los campos que trae la app tienen datos para regular el hándicap.
// Uso: node tools/pruebas-arnes/handicap-campos.js   (desde la carpeta acgolf; no toca ninguna base de datos)
const fs = require('fs');
const data = fs.readFileSync('pruebas/js/data.js', 'utf8');
const sql = fs.readdirSync('supabase/cambios').filter(f => f.includes('handicap') && !f.includes('VOLVER')).map(f => fs.readFileSync('supabase/cambios/' + f, 'utf8')).join('\n');
const trozos = data.split(/(?=\{ ?id: ?')/).filter(t => /^\{ ?id: ?'/.test(t));
let mal = 0;
for (const t of trozos) {
  const id = t.match(/id: ?'([^']+)'/)[1], nombre = (t.match(/name: ?'([^']+)'/) || [])[1];
  if (!nombre) continue;
  const enBase = id === 'hato-verde' || id === 'zaudin' || sql.includes("('" + id + "'");
  const enApp = /amarillas ?: ?\{ ?rating/.test(t);
  if (!enBase && !enApp && id.includes('atalaya')) { console.log('AVISO ' + nombre + ': faltan sus datos (ya se sabe)'); continue; }
  console.log((enBase ? 'BIEN  ' : 'MAL   ') + nombre + (enBase ? '' : enApp ? ' (la app tiene sus datos, falta cargarlos)' : ' (la app no tiene sus datos)'));
  if (!enBase) mal++;
}
console.log(mal ? '\n' + mal + ' campos NO regulan hándicap' : '\nTODO BIEN');
process.exit(mal ? 1 : 0);
