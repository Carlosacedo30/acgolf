// Norma de Carlos (25-dic-2026): cada grupo tiene sus competiciones. Una Ryder no puede salir en otros grupos.
const fs = require('fs'); let mal = 0;
const c = (n, ok) => { console.log((ok ? 'BIEN ' : 'MAL  ') + n); if(!ok) mal++; };
const t = fs.readFileSync('pruebas-src/ryder-inscripcion.js', 'utf8');
c('desde el menú solo la Ryder del grupo en el que estás', t.includes("abrir: () => abrir(null, '')"));
c('no se recuerda la última Ryder abierta', !t.includes('acgolfRyderUltima'));
c('el aviso «Juegas la Ryder» dice de qué grupo es', fs.readFileSync('pruebas-src/otros-grupos.js', 'utf8').includes("Juegas la Ryder' + (a.grupo"));
c('sin red, solo la copia de la Ryder de tu grupo', fs.readFileSync('pruebas-src/ryder.js', 'utf8').includes('x.g && x.g === miGrupo()'));
c('desde otro grupo no salen los botones de administrador', t.includes('r.grupoId === window.miPerfil.grupo_id'));
// Ningún cambio de base posterior puede volver a abrir las Ryder a una lista fija de grupos
fs.readdirSync('supabase/cambios').filter(f => f > '2026-12-25_ryder_solo' && f.endsWith('.sql')).forEach(f => {
  const s = fs.readFileSync('supabase/cambios/' + f, 'utf8').replace(/--.*$/gm, '');
  c(f + ': no abre competiciones a grupos puestos a mano', !/ryder_ins_permitido\s*\(\)|nombre\s+in\s*\(/i.test(s));
});
process.exit(mal ? 1 : 0);
