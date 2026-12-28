// Ryder: al preparar los partidos se empieza en el paso 1 (día, 1ª salida, campo, modalidades) y el administrador puede editar día/hora/campo
const fs = require('fs'); let mal = 0;
const t = fs.readFileSync(process.argv[2] || 'pruebas-src/ryder.js', 'utf8');
const c = (n, ok) => { console.log((ok ? 'BIEN ' : 'MAL  ') + n); if(!ok) mal++; };
c('desdeLista empieza en el paso 1', /borrador = \{ paso: 1, deLista: true/.test(t));
c('por defecto solo individual', /foursome: false, fourball: false, individual: true/.test(t));
c('campo 1ª salida en el paso 1', t.includes('id="ryHora"'));
c('la hora se guarda en la Ryder', /courseId: b\.courseId, hora: b\.hora/.test(t));
c('tarjeta 4h usa la hora', t.includes('f.meta.hora ? [f.meta.hora] : []'));
c('botón editar solo administrador', /admin\(\) \? '<div id="ryGestion"[\s\S]{0,600}id="ryEditar"/.test(t));
c('pantalla editar', t.includes('function pintarEditar'));
process.exit(mal ? 1 : 0);
