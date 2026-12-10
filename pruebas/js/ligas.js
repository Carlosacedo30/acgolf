/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
/* PRUEBAS — Crear liga.
   El administrador elige los jugadores, cuántas jornadas, si se juega en sábado o en domingo, el campo
   y la primera hora de salida. La app calcula la fecha de cada jornada (una por semana) y prepara la
   convocatoria de cada una con todos los jugadores ya colocados en grupos de 4 (los grupos cambian cada
   jornada para que todos coincidan con todos). Cada jornada es una partida con todos los jugadores.
   Clasificación por puesto: en cada jornada, por neto, 25 · 18 · 15 · 12 · 10 · 8 · 6 · 4 · 2 · 1, del 11.º en adelante 0 (escala de Fórmula 1).
   Empate en neto: gana el de hándicap más bajo.
   Se guarda como una fila de "rounds" sin campo (no sale en la liga semanal ni en "Últimas partidas").
   La convocatoria de cada jornada se crea cuando le toca (la próxima que falte), con un código fijo
   (código de la liga + J + número) para que nunca salga repetida. */

const LIGA_TAG = 'Liga de amigos';
const LIGA_PUNTOS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const LIGA_MAX_JORNADAS = 30;
// Opciones de la liga (oct-2026): rondas al mes, formato, qué rondas cuentan, mínimo para clasificar y sorteo de salidas.
// Las ligas creadas antes siguen igual: Stroke Play con puntos F1, cuentan todas, sin mínimo y sorteo al azar.
const LIGA_FREC = [[1, '1 al mes', 'Cada 4 semanas', 28], [2, '2 al mes', 'Cada 15 días', 14], [4, '4 al mes', 'Cada semana', 7]];
const LIGA_REGLAS = [['todas', 'Todas', 'Suman todas'], ['mejores', 'Las mejores', 'Se quitan las peores'], ['peor', 'Quitar la peor', 'Se quita una'], ['primeras', 'Las primeras', 'El resto, práctica'], ['fijas', 'Elegidas', 'Las eliges tú']];
function ligaNombreRegla(regla, l){
  const x = l.cuentan || 1;
  return ({ todas: 'Todas', mejores: 'Las ' + x + ' mejores', peor: 'Quitar la peor', primeras: 'Las ' + x + ' primeras',
    fijas: 'Rondas ' + ((l.fijas || []).join(', ') || '—') })[regla] || 'Todas';
}
// Rondas válidas de un jugador según la regla: rs = [{ n, v }] (v: puntos de esa ronda, más es mejor)
function ligaValidas(rs, regla, l){
  if(regla === 'mejores') return rs.slice().sort((a, b) => b.v - a.v || a.n - b.n).slice(0, l.cuentan || rs.length);
  if(regla === 'peor') return rs.length > 1 ? rs.slice().sort((a, b) => b.v - a.v || a.n - b.n).slice(0, rs.length - 1) : rs.slice();
  if(regla === 'primeras') return rs.slice().sort((a, b) => a.n - b.n).slice(0, l.cuentan || rs.length);
  if(regla === 'fijas') return rs.filter(x => (l.fijas || []).includes(x.n));
  return rs.slice();
}
// Sorteo rotando: en cada jornada se busca, entre muchos repartos al azar, el que menos repite compañeros de las anteriores.
// Siempre sale igual para la misma liga (semilla fija), así todos los móviles ven los mismos grupos.
const ligaSorteoCache = {};
function ligaSorteoRotando(l){
  const clave = l.code + '|' + l.jugadores.join(',') + '|' + l.jornadas.length;
  if(ligaSorteoCache[clave]) return ligaSorteoCache[clave];
  let s = 0; for(const ch of String(l.code)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const azar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const base = l.jugadores.slice().sort((a, b) => a.localeCompare(b, 'es'));
  const nG = Math.max(1, Math.ceil(base.length / 4));
  const visto = {}; const out = [];
  const clavePar = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  for(let r = 0; r < l.jornadas.length; r++){
    let mejor = null, coste = Infinity;
    for(let t = 0; t < 80; t++){
      const x = base.slice(); for(let i = x.length - 1; i > 0; i--){ const j = Math.floor(azar() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
      const g = Array.from({ length: nG }, () => []); x.forEach((n, i) => g[i % nG].push(n));
      let c = 0; g.forEach(gr => gr.forEach((a, i) => gr.slice(i + 1).forEach(b => { c += visto[clavePar(a, b)] || 0; })));
      if(c < coste){ coste = c; mejor = g; if(!c) break; }
    }
    mejor.forEach(gr => gr.forEach((a, i) => gr.slice(i + 1).forEach(b => { visto[clavePar(a, b)] = (visto[clavePar(a, b)] || 0) + 1; })));
    out.push(mejor);
  }
  ligaSorteoCache[clave] = out;
  return out;
}
let ligasTodas = [];          // [{ id, code, updatedAt, nombre, jugadores, dia, courseId, hora, jornadas:[{n, date, courseId}] }]
let ligaAbierta = null;       // code de la liga que se está viendo
let ligaForm = null;          // borrador del formulario de crear liga

const ligaEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
// Nombre sin el segundo apellido (así se distinguen los dos Francisco Javier)
const ligaCortoN = n => { const w = String(n || '').trim().split(/\s+/); return w.length > 2 ? w.slice(0, -1).join(' ') : w.join(' '); };
const ligaIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function ligaHoy(){ return ligaIso(new Date()); }
function ligaFechaLarga(iso){
  const s = new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function ligaFechaCortaJ(iso){
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday:'short', day:'numeric', month:'short' }).replace(',', '').replace('.', '');
}
function ligaEsAdmin(){
  return typeof isAdminDevice === 'function' ? isAdminDevice() : !!(typeof getAdminKey === 'function' && getAdminKey());
}
function ligaCampo(id){
  let c = COURSES.find(x => x.id === id);
  if(!c){
    const m = /^(.*)-9(v?)$/.exec(String(id || '')); const b = m && COURSES.find(x => x.id === m[1]);
    if(b && typeof cursoNueve === 'function') c = m[2] ? cursoNueveVuelta(b) : cursoNueve(b);
  }
  return c || COURSES.find(x => x.id === 'hato-verde');
}
// Campos de la liga: los de Sevilla de siempre, los favoritos del móvil y cualquiera del buscador de campos
const LIGA_CAMPOS_SEVILLA = [['hato-verde', 'Hato Verde'], ['zaudin', 'Zaudín'], ['sevilla-golf', 'R.C. Golf Sevilla'], ['rc-pineda', 'R.C. Pineda'], ['la-cartuja', 'La Cartuja']];
function ligaCampoCorto(id){
  const fijo = LIGA_CAMPOS_SEVILLA.find(c => c[0] === id); if(fijo) return fijo[1];
  const c = (typeof COURSES !== 'undefined' ? COURSES : []).find(x => x.id === id);
  return c ? String(c.name).replace(/^Real Club de Golf /, 'R.C. Golf ').replace(/^Club de Golf /, '') : 'Hato Verde';
}
// Un campo que no viene con la app (del buscador) se guarda dentro de la liga y se da de alta al cargarla, así lo ven todos los móviles
function ligaRegistrarCampos(campos){
  if(!campos || typeof COURSES === 'undefined') return;
  Object.values(campos).forEach(c => { if(c && c.id && Array.isArray(c.par) && !COURSES.some(x => x.id === c.id)) COURSES.push(Object.assign({}, c, { externo: true })); });
}
function ligaCampoGuardable(id){
  const c = (typeof COURSES !== 'undefined' ? COURSES : []).find(x => x.id === id);
  if(!c || !c.externo) return null;
  return { id: c.id, name: c.name, location: c.location || '', par: c.par, hcp: c.hcp, tees: c.tees || undefined, holes9: c.holes9 || undefined };
}
// Botones para elegir campo: Sevilla, favoritos, el elegido si es otro y «Buscar otro campo»
function ligaBotonesCampo(sel, attr, conAlternar){
  const favs = (window.acgolfCampos && window.acgolfCampos.Favoritos ? window.acgolfCampos.Favoritos.leer() : [])
    .map(f => { const c = window.acgolfCampos._util.aCursoApp(f); return c ? [c.id, f.nombre] : null; })
    .filter(x => x && !LIGA_CAMPOS_SEVILLA.some(c => c[0] === x[0]));
  const lista = LIGA_CAMPOS_SEVILLA.concat(conAlternar ? [['alternar', 'Alternar Hato Verde y Zaudín']] : []);
  const otro = sel && !lista.some(c => c[0] === sel) && !favs.some(c => c[0] === sel) ? [[sel, ligaCampoCorto(sel)]] : [];
  const btn = c => '<button type="button" class="lg-opc' + (sel === c[0] ? ' on' : '') + '" ' + attr + '="' + ligaEsc(c[0]) + '">' + ligaEsc(c[1]) + '</button>';
  return '<div class="lg-campos">' + lista.concat(otro).map(btn).join('') + '</div>'
    + (favs.length ? '<div class="lg-campos-t">⭐ Tus campos favoritos</div><div class="lg-campos">' + favs.map(btn).join('') + '</div>' : '')
    + (window.acgolfCampos ? '<button type="button" class="lg-opc lg-buscar-campo" data-buscarcampo="' + attr + '">🔍 Buscar otro campo</button>' : '');
}
function ligaHcp(n){ const h = Number((typeof FAVORITE_HANDICAPS !== 'undefined' ? FAVORITE_HANDICAPS : {})[n]); return isNaN(h) ? null : h; }
function ligaJugadoresTodos(){ return (typeof FAVORITE_PLAYERS !== 'undefined' ? FAVORITE_PLAYERS.slice() : []).sort((a, b) => a.localeCompare(b, 'es')); }

// Próximo sábado (6) o domingo (0) a partir de mañana
function ligaProximoDia(dia){
  const d = new Date(); d.setDate(d.getDate() + 1);
  while(d.getDay() !== dia) d.setDate(d.getDate() + 1);
  return ligaIso(d);
}
// Fechas de las jornadas: cada semana (7) o cada 15 días (14) desde la primera; si se cambia una a mano, las siguientes cuentan desde ella.
// «slot» es la casilla que se tocó para cambiar la fecha (J1, J2…, fijas de por vida en el formulario); «n» es el número
// final de la jornada, siempre por orden de fecha, para que J1 sea la más próxima aunque se haya tocado alguna fecha a mano.
function ligaCalendario(inicio, jornadas, campo, cada, fechas, salida){
  const out = [];
  const d = new Date(inicio + 'T12:00:00');
  for(let slot = 1; slot <= jornadas; slot++){
    const courseId = campo === 'alternar' ? (slot % 2 ? 'hato-verde' : 'zaudin') : campo;
    if(fechas && fechas[slot]) d.setTime(new Date(fechas[slot] + 'T12:00:00').getTime()); // las siguientes siguen contando desde la cambiada
    const j = { slot, date: ligaIso(d), courseId };
    if(salida === 'tiro') j.salida = 'tiro';
    out.push(j);
    d.setDate(d.getDate() + (cada || 7));
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  out.forEach((j, i) => { j.n = i + 1; });
  return out;
}
// Salida al tiro: hoyos repartidos por el campo (8 grupos: 1, 3, 5, 7, 10, 12, 14, 16)
function ligaHoyosPorDefecto(g, nh, mitad){
  if(Number(nh) === 9){ const lo = mitad === 'vuelta' ? 10 : 1; return Array.from({ length: g }, (_, i) => lo + Math.floor(i * 9 / g) % 9); }
  return Array.from({ length: g }, (_, i) => 1 + Math.round(i * 18 / g));
}
function ligaNumGrupos(l){ return Math.max(1, Math.ceil(l.jugadores.length / 4)); }
// Horas y hoyos de una jornada: normal, una salida cada 10 min por el 1; al tiro, todos a la vez cada uno en su hoyo
function ligaSalidas(l, j, g){
  const hora = j.hora || l.hora;
  // Una partida puede jugarse otro día y a otra hora (j.otras[i] = { date, hora }): su hora sale la suya
  const propia = t => t.map((x, i) => (j.otras && j.otras[i] && j.otras[i].hora) || x);
  if(j.salida !== 'tiro'){ const hi = Number(j.hoyoInicio || l.hoyoInicio) || 1; return { times: propia(ligaHoras(hora, g)), hoyos: Array(g).fill(hi > 1 ? hi : null) }; }
  const nh = Number(j.nh || l.hoyos) === 9 ? 9 : 18, vu = (j.mitad || l.mitad) === 'vuelta' ? 'vuelta' : 'ida';
  const def = ligaHoyosPorDefecto(g, nh, vu), lo = vu === 'vuelta' ? 10 : 1;
  const vale = h => nh === 18 || (h >= lo && h <= lo + 8);   // en 9 hoyos solo valen los de esa media vuelta
  const propios = j.hoyos && j.hoyos.length >= g && j.hoyos.slice(0, g).every(h => h && vale(h)) && new Set(j.hoyos.slice(0, g)).size === g;   // si alguno no vale (p. ej. el 13 en una Ida), se reparten de nuevo
  return { times: propia(Array(g).fill(hora)), hoyos: propios ? j.hoyos.slice(0, g) : (nh === 9 ? def : def.map((h, i) => (j.hoyos && j.hoyos[i]) || h)) };
}
// Hoyo de salida (1 a 18) con − y +
function ligaHoyoMas(h, d){ return d > 0 ? h % 18 + 1 : (h + 16) % 18 + 1; }
function ligaPasoHoyo(h, id){
  return '<div class="conv-eyebrow">Hoyo de salida</div>'
    + '<div class="lg-paso" id="' + id + '"><button type="button" class="lg-mas" data-hoyoini="-1" aria-label="Hoyo anterior">−</button>'
    + '<div class="lg-num"><b>' + h + '</b><small>hoyo</small></div><button type="button" class="lg-mas" data-hoyoini="1" aria-label="Hoyo siguiente">+</button></div>';
}
// Próxima jornada por jugar (la de fecha más cercana desde hoy)
function ligaProxima(l){
  const hoy = ligaHoy();
  return l.jornadas.filter(j => j.date >= hoy).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}
// Horas de salida: una cada 10 minutos desde la primera
function ligaHoras(primera, grupos){
  const [h, m] = String(primera || '08:40').split(':').map(Number);
  return Array.from({ length: grupos }, (_, i) => {
    const t = h * 60 + (m || 0) + i * 10;
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  });
}
// Grupos de una jornada: se barajan con una semilla fija (código de liga + jornada) y se reparten
// en grupos lo más iguales posible, de 4 como mucho. Así cada jornada salen grupos distintos.
function ligaGrupos(jugadores, semilla){
  let s = 0; for(const ch of String(semilla)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const azar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const l = jugadores.slice().sort((a, b) => a.localeCompare(b, 'es'));
  for(let i = l.length - 1; i > 0; i--){ const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const g = Math.max(1, Math.ceil(l.length / 4));
  const grupos = Array.from({ length: g }, () => []);
  l.forEach((n, i) => grupos[i % g].push(n));
  return grupos;
}

// Grupos de una jornada: los que haya dejado el administrador o, si no, los automáticos
function ligaGruposJornada(l, j){
  if(Array.isArray(j.grupos) && j.grupos.some(g => g && g.length)) return j.grupos.map(g => (g || []).slice());
  if(l.sorteo === 'rotar'){ const r = ligaSorteoRotando(l)[l.jornadas.indexOf(j)]; if(r) return r.map(g => g.slice()); }
  return ligaGrupos(l.jugadores, ligaCodigoJornada(l, j.n));
}

// ---------- Base de datos ----------
function ligaDesdeFila(row){
  const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
  const meta = ((mg.find(g => g && g.meta) || {}).meta || {}).liga || {};
  return { id: row.id, code: row.code, updatedAt: row.updated_at, nombre: meta.nombre || 'Liga', jugadores: meta.jugadores || [],
    dia: meta.dia, courseId: meta.courseId, hora: meta.hora || '08:40', cada: meta.cada || 7, hoyoInicio: meta.hoyoInicio || 1, jornadas: meta.jornadas || [],
    hoyos: meta.hoyos === 9 ? 9 : 18, mitad: meta.mitad === 'vuelta' ? 'vuelta' : 'ida',
    frec: meta.frec || null, formato: (meta.formato === 'stableford' || meta.formato === 'suma') ? meta.formato : 'stroke', regla: meta.regla || 'todas', cuentan: meta.cuentan || null,
    nuevos: meta.nuevos || {}, fijas: Array.isArray(meta.fijas) ? meta.fijas : [], minimo: meta.minimo || 0, sorteo: meta.sorteo || 'azar', campos: (ligaRegistrarCampos(meta.campos), meta.campos || {}) };
}
function ligaAFila(l){
  return [{ players: [], handicaps: [], scores: {}, meta: { liga: { nombre: l.nombre, jugadores: l.jugadores, dia: l.dia, courseId: l.courseId, hora: l.hora, cada: l.cada || 7, hoyoInicio: l.hoyoInicio || 1, jornadas: l.jornadas, hoyos: l.hoyos === 9 ? 9 : 18, mitad: l.mitad === 'vuelta' ? 'vuelta' : 'ida',
    frec: l.frec || null, formato: l.formato || 'stroke', regla: l.regla || 'todas', cuentan: l.cuentan || null, nuevos: l.nuevos || {}, fijas: l.fijas || [], minimo: l.minimo || 0, sorteo: l.sorteo || 'azar', campos: l.campos || {} } } }];
}
const ligaCodigoJornada = (l, n) => l.code + 'J' + n;

async function ligaCargar(){
  const client = initSupabase(); if(!client) return [];
  const { data, error } = await client.from('rounds').select('id, code, match_groups, updated_at, created_at')
    .is('course_id', null).eq('round_name', LIGA_TAG).order('created_at', { ascending: false });
  if(error) throw error;
  ligasTodas = (data || []).map(ligaDesdeFila);
  return ligasTodas;
}

// Crea la convocatoria de una jornada (si ya existe, no hace nada)
async function ligaCrearConvocatoria(l, j){
  const client = initSupabase(); if(!client) return false;
  const code = ligaCodigoJornada(l, j.n);
  const { data: hay } = await client.from('rounds').select('id').eq('code', code).limit(1);
  if(hay && hay.length) return false;
  const grupos = ligaGruposJornada(l, j);
  const sal = ligaSalidas(l, j, grupos.length);
  const fila = sal.times.map((t, i) => Object.assign({ time: t, players: grupos[i], handicaps: [], scores: {} }, sal.hoyos[i] ? { hoyo: sal.hoyos[i] } : {}, (j.otras && j.otras[i] && j.otras[i].date) ? { fecha: j.otras[i].date } : {}))
    .concat([{ players: [], handicaps: [], scores: {}, meta: { date: j.date, courseId: j.courseId, roundCode: null } }]);
  const { error } = await client.from('rounds').insert({
    code, course_id: null, course_name: ligaCampo(j.courseId).name, round_name: 'Convocatoria',
    scoring_type: 'strokeplay', match_groups: fila,
  });
  if(error && !/duplicate|unique/i.test(error.message || '')){ console.error(error); return false; }
  return !error;
}
// Deja creada la convocatoria de la próxima jornada de cada liga (la que falte)
async function ligaAsegurarJornadas(){
  let nuevas = 0;
  for(const l of ligasTodas){
    const j = ligaProxima(l);
    if(j && await ligaCrearConvocatoria(l, j)) nuevas++;
  }
  if(nuevas && typeof convFetchActivas === 'function'){
    try { convActivas = await convFetchActivas(); if(typeof renderConvHome === 'function') renderConvHome(); } catch(e){}
  }
}

// Resultados de las jornadas ya jugadas: { n: [{jugador, bruto, neto, hcp}] }
// Compara dos desempates por últimos hoyos (menor es mejor)
function ligaCompararCb(a, b){ for(let i = 0; i < Math.min((a || []).length, (b || []).length); i++){ if(a[i] !== b[i]) return a[i] - b[i]; } return 0; }
async function ligaResultados(l){
  const client = initSupabase(); if(!client) return {};
  const codigos = l.jornadas.map(j => ligaCodigoJornada(l, j.n));
  const { data: convs } = await client.from('rounds').select('code, match_groups').in('code', codigos);
  const rondaDe = {};
  (convs || []).forEach(r => {
    const meta = ((r.match_groups || []).find(g => g && g.meta) || {}).meta || {};
    if(meta.roundCode) rondaDe[r.code] = meta.roundCode;
  });
  const rc = Object.values(rondaDe);
  if(!rc.length) return { _estado: rondaDe };
  const { data: rondas } = await client.from('rounds').select('code, course_id, match_groups, scoring_type, created_at').in('code', rc);
  const porCodigo = {}; (rondas || []).forEach(r => porCodigo[r.code] = r);
  const out = { _estado: rondaDe };
  // Solo puntúan los jugadores con cuenta: los apuntados a mano sin correo juegan, pero no clasifican
  let conCuenta = null;
  try { const rc2 = await client.rpc('jugadores_con_cuenta'); if(!rc2.error && Array.isArray(rc2.data)) conCuenta = new Set(rc2.data.map(x => String(x).toLowerCase())); } catch(e){}
  l.jornadas.forEach(j => {
    const r = porCodigo[rondaDe[ligaCodigoJornada(l, j.n)]];
    if(!r) return;
    const curso = ligaCampo(r.course_id);
    const filas = [];
    (r.match_groups || []).forEach(g => (g.players || []).forEach((n, i) => {
      if(!n || !l.jugadores.includes(n)) return;
      if(conCuenta && !conCuenta.has(String(n).toLowerCase())) return;
      const sc = (g.scores && g.scores[i]) || {};
      const golpes = Object.keys(sc).map(h => Number(sc[h])).filter(v => v > 0);
      const nH = curso && curso.nueve ? 9 : 18; // rondas de 9 hoyos: media tarjeta
      if(golpes.length < nH) return; // solo cuentan las tarjetas completas
      const hcp = Number((g.handicaps || [])[i]) || 0;
      const bruto = golpes.reduce((a, b) => a + b, 0);
      const recibidos = typeof hcpCampo === 'function' ? hcpCampo(hcp, curso, typeof barraDe === 'function' ? barraDe(g, i) : undefined, pctJuego((g && g.modo) || 'individual', (r && r.scoring_type) || 'stableford', !!(curso && curso.nueve), r && r.created_at)) : Math.round(hcp);
      // Puntos Stableford: por hoyo, 2 − (golpes − golpes recibidos − par), sin bajar de 0
      let stb = 0, parSum = 0; const ptsHoyo = [], golHoyo = [];
      for(let h = 1; h <= nH; h++){
        const gol = Number(sc[h]); const par = curso && curso.par ? Number(curso.par[h - 1]) : 4;
        const rec = nH === 9 ? (curso && curso.hcp ? Math.floor(recibidos / 9) + ((recibidos % 9) >= curso.hcp[h - 1] ? 1 : 0) : 0)
          : (typeof strokesForHole === 'function' && curso && curso.hcp ? strokesForHole(recibidos, curso.hcp[h - 1]) : 0);
        parSum += par; const pt = Math.max(0, 2 - (gol - rec - par)); stb += pt; ptsHoyo.push(pt); golHoyo.push(gol);
      }
      // Desempate (bases, punto 9): últimos 9, 12, 15, 16 y 17 hoyos, con el mismo cálculo que la ronda
      const suma = (a, k) => a.slice(nH - k).reduce((x, y) => x + y, 0);
      const cb = (nH === 9 ? [6, 3, 2, 1] : [9, 12, 15, 16, 17]).map(k => l.formato === 'stableford' ? -suma(ptsHoyo, k) : suma(golHoyo, k) - recibidos * k / nH);
      filas.push({ jugador: n, bruto, neto: bruto - recibidos, hcp, stb, cb, nH, par: parSum });
    }));
    if(l.formato === 'suma'){
      filas.sort((a, b) => (a.neto - a.par) - (b.neto - b.par) || a.hcp - b.hcp || ligaCompararCb(a.cb, b.cb));
      filas.forEach((f, i) => { f.pos = i + 1; f.puntos = f.par - f.neto; });
    } else if(l.formato === 'stableford'){
      filas.sort((a, b) => b.stb - a.stb || a.hcp - b.hcp || ligaCompararCb(a.cb, b.cb));
      filas.forEach((f, i) => { f.pos = i + 1; f.puntos = f.stb; });
    } else {
      filas.sort((a, b) => a.neto - b.neto || a.hcp - b.hcp || ligaCompararCb(a.cb, b.cb));
      filas.forEach((f, i) => { f.pos = i + 1; f.puntos = LIGA_PUNTOS[i] != null ? LIGA_PUNTOS[i] : 0; });
    }
    out[j.n] = filas;
  });
  return out;
}

// ---------- Pantallas ----------
function ligaVentana(){
  let ov = document.getElementById('ligaOverlay');
  if(ov) return ov;
  ov = document.createElement('div');
  ov.id = 'ligaOverlay'; ov.className = 'modal-overlay conv-overlay'; ov.hidden = true;
  ov.innerHTML = '<div class="modal-card conv-card lg-card" role="dialog" aria-labelledby="ligaTitulo">'
    + '<button type="button" class="conv-close" id="ligaCerrar" aria-label="Cerrar">✕</button>'
    + '<h2 class="lg-titulo" id="ligaTitulo">Ligas</h2><div id="ligaCuerpo"></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#ligaCerrar').addEventListener('click', ligaCerrar);
  return ov;
}
function ligaCerrar(){ const ov = document.getElementById('ligaOverlay'); if(ov) ov.hidden = true; }
function ligaTitulo(t){ const el = document.getElementById('ligaTitulo'); if(el) el.textContent = t; }

async function ligaAbrir(){
  const ov = ligaVentana(); ov.hidden = false;
  ligaAbierta = null;
  ligaTitulo('Ligas');
  document.getElementById('ligaCuerpo').innerHTML = '<div class="lg-aviso">Cargando…</div>';
  try { await ligaCargar(); } catch(e){ console.error(e); }
  ligaPintarLista();
}

function ligaPintarLista(){
  const body = document.getElementById('ligaCuerpo'); if(!body) return;
  ligaTitulo('Ligas');
  const hoy = ligaHoy();
  const tarjetas = ligasTodas.map(l => {
    const prox = ligaProxima(l);
    const jugadas = l.jornadas.filter(j => j.date < hoy).length;
    return '<button type="button" class="lg-liga" data-code="' + ligaEsc(l.code) + '">'
      + '<b>' + ligaEsc(l.nombre) + '</b>'
      + '<span>' + l.jugadores.length + ' jugadores · ' + l.jornadas.length + ' jornadas · ' + (l.cada === 14 ? 'cada 15 días' : 'cada semana') + '</span>'
      + '<span class="lg-liga-prox">' + (prox ? 'Próxima: jornada ' + prox.n + ', ' + ligaFechaCortaJ(prox.date) : (jugadas ? 'Liga terminada' : '')) + '</span>'
      + '</button>';
  }).join('');
  body.innerHTML = (tarjetas || '<div class="lg-aviso">Todavía no hay ninguna liga.</div>')
    + (ligaEsAdmin() ? '<button type="button" class="conv-btn primary lg-nueva" id="ligaNueva">＋ Crear liga</button>' : '')
    + ligaBotonBases('lgBasesLista');
  body.querySelectorAll('.lg-liga').forEach(b => b.addEventListener('click', ()=> ligaVer(b.dataset.code)));
  const n = document.getElementById('ligaNueva'); if(n) n.addEventListener('click', ()=> { ligaForm = null; ligaPintarForm(); });
  document.getElementById('lgBasesLista').addEventListener('click', ()=> ligaVerBases(ligaPintarLista));
}

// --- Formulario de crear liga (solo administrador) ---
function ligaPintarForm(){
  const body = document.getElementById('ligaCuerpo'); if(!body) return;
  ligaTitulo('Crear liga');
  if(!ligaForm) ligaForm = { nombre: '', jugadores: [], jornadas: 8, dia: 6, inicio: ligaProximoDia(6), campo: 'hato-verde', hora: '08:40', cada: 7, fechas: {}, salida: 'normal', hoyoInicio: 1,
    formato: 'stroke', regla: 'todas', cuentan: 5, fijas: [], minimo: 0, sorteo: 'rotar', hoyos: 18, mitad: 'ida' };
  const f = ligaForm;
  const todos = ligaJugadoresTodos();
  const cal = ligaCalendario(f.inicio, f.jornadas, f.campo, f.cada, f.fechas, f.salida);
  const nGrupos = Math.ceil(f.jugadores.length / 4);
  body.innerHTML = ''
    + '<div class="lg-aviso" style="margin-top:0;">Las ligas se juegan con las bases de Los Iscariotes.</div>' + ligaBotonBases('lgBasesForm')
    + '<div class="field"><label for="lgNombre">Nombre de la liga</label><input type="text" id="lgNombre" maxlength="40" placeholder="Por ejemplo: Liga de otoño" value="' + ligaEsc(f.nombre) + '"></div>'

    + '<div class="conv-eyebrow">1 · Jugadores <span class="lg-cuenta">' + f.jugadores.length + ' elegidos</span></div>'
    + '<div class="lg-todos"><button type="button" class="lg-chip" id="lgTodos">Todos</button><button type="button" class="lg-chip" id="lgNinguno">Ninguno</button></div>'
    + '<div class="lg-jugs">' + todos.map(n => {
        const on = f.jugadores.includes(n); const h = ligaHcp(n);
        return '<button type="button" class="lg-jug' + (on ? ' on' : '') + '" data-n="' + ligaEsc(n) + '" aria-pressed="' + on + '">'
          + '<i class="lg-check">' + (on ? '✓' : '') + '</i><span>' + ligaEsc(n) + '</span><b>' + (h === null ? '' : String(h).replace('.', ',')) + '</b></button>';
      }).join('') + '</div>'

    + '<div class="conv-eyebrow">2 · Total de rondas</div>'
    + '<div class="lg-paso"><button type="button" class="lg-mas" data-d="-1" aria-label="Una ronda menos">−</button><div class="lg-num"><b>' + f.jornadas + '</b><small>' + (f.jornadas === 1 ? 'ronda' : 'rondas') + '</small></div><button type="button" class="lg-mas" data-d="1" aria-label="Una ronda más">+</button></div>'

    + '<div class="conv-eyebrow">3 · Rondas al mes</div>'
    + '<div class="lg-dos lg-tres">' + LIGA_FREC.map(c => '<button type="button" class="lg-opc lg-opc2' + (f.cada === c[3] ? ' on' : '') + '" data-cada="' + c[3] + '">' + c[1] + '<small>' + c[2] + '</small></button>').join('') + '</div>'

    + '<div class="conv-eyebrow">4 · Día de juego</div>'
    + '<div class="lg-dos"><button type="button" class="lg-opc' + (f.dia === 6 ? ' on' : '') + '" data-dia="6">Sábado</button><button type="button" class="lg-opc' + (f.dia === 0 ? ' on' : '') + '" data-dia="0">Domingo</button></div>'
    + '<div class="field-row" style="margin-top:10px;"><div class="field"><label for="lgInicio">Primera jornada</label><input type="date" id="lgInicio" value="' + f.inicio + '"></div>'
    + '<div class="field"><label for="lgHora">1ª salida</label><input type="time" id="lgHora" value="' + f.hora + '"></div></div>'

    + '<div class="conv-eyebrow">5 · Campo</div>'
    + ligaBotonesCampo(f.campo, 'data-campo', true)

    + '<div class="conv-eyebrow">6 · Hoyos</div>'
    + '<div class="lg-dos">' + [[18, '18 hoyos', 'Vuelta completa'], [9, '9 hoyos', 'Media vuelta']].map(c => '<button type="button" class="lg-opc lg-opc2' + ((f.hoyos === 9 ? 9 : 18) === c[0] ? ' on' : '') + '" data-hoyos="' + c[0] + '">' + c[1] + '<small>' + c[2] + '</small></button>').join('') + '</div>'
    + (f.hoyos === 9
        ? '<div class="lg-dos" style="margin-top:8px;">' + [['ida', 'Ida (1 al 9)'], ['vuelta', 'Vuelta (10 al 18)']].map(c => '<button type="button" class="lg-opc' + ((f.mitad === 'vuelta' ? 'vuelta' : 'ida') === c[0] ? ' on' : '') + '" data-mitad="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>'
          + '<div class="lg-aviso">Cada ronda se juega a 9 hoyos y cuenta solo para la clasificación de esta liga. No cuenta para el hándicap de los jugadores. Se usa medio hándicap.</div>'
        : '')
    + '<div class="conv-eyebrow">7 · Salida</div>'
    + '<div class="lg-dos">' + [['normal', 'Por un hoyo'], ['tiro', 'Al tiro']].map(c => '<button type="button" class="lg-opc' + (f.salida === c[0] ? ' on' : '') + '" data-salida="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>'
    + '<div class="lg-aviso">' + (f.salida === 'tiro'
        ? 'Al tiro: todos los grupos salen a la vez, cada uno por un hoyo distinto' + (nGrupos ? ' (' + ligaHoyosPorDefecto(nGrupos, f.hoyos === 9 ? 9 : 18, f.mitad).join(', ') + ')' : '') + '. Los hoyos de cada grupo se pueden cambiar luego en cada jornada.'
        : (nGrupos ? 'Salidas por el hoyo ' + (f.hoyoInicio || 1) + ' cada 10 minutos: ' + ligaHoras(f.hora, nGrupos).map(t => t.replace(/^0/, '')).join(', ') + '.' : 'Salidas por el hoyo ' + (f.hoyoInicio || 1) + ' cada 10 minutos.')) + '</div>'
    + (f.salida === 'tiro' ? '' : ligaPasoHoyo(f.hoyoInicio || 1, 'lgHoyoIni'))

    + '<div class="conv-eyebrow">8 · Formato</div>'
    + '<div class="lg-dos">' + [['stroke', 'Stroke Play', 'Puntos F1 por puesto'], ['stableford', 'Stableford', 'Suma de puntos'], ['suma', 'Suma de resultados', 'Golpes sobre el par']].map(c => '<button type="button" class="lg-opc lg-opc2' + (f.formato === c[0] ? ' on' : '') + '" data-formato="' + c[0] + '">' + c[1] + '<small>' + c[2] + '</small></button>').join('') + '</div>'
    + '<div class="lg-aviso">' + (f.formato === 'suma'
        ? 'Suma de resultados: en cada ronda cuentan los golpes netos sobre el par (−2, +4, −4…). Se suman todas las rondas que cuentan. Gana el total más bajo.'
        : f.formato === 'stableford'
        ? 'Stableford: en cada ronda se suman los puntos Stableford de cada jugador (con su hándicap). Gana quien más puntos sume.'
        : 'Puntos por puesto en cada ronda (por neto), como en la Fórmula 1: 25 · 18 · 15 · 12 · 10 · 8 · 6 · 4 · 2 · 1. Del 11.º en adelante y quien no juega, 0.') + '</div>'

    + '<div class="conv-eyebrow">9 · Rondas que cuentan</div>'
    + '<div class="lg-reglas">' + LIGA_REGLAS.map(c => '<button type="button" class="lg-opc lg-opc2' + (f.regla === c[0] ? ' on' : '') + '" data-regla="' + c[0] + '">' + c[1] + '<small>' + c[2] + '</small></button>').join('') + '</div>'
    + ((f.regla === 'mejores' || f.regla === 'primeras')
        ? '<div class="lg-paso" style="margin-top:10px;"><button type="button" class="lg-mas" data-cuentan="-1" aria-label="Una menos">−</button><div class="lg-num"><b>' + Math.min(f.cuentan, f.jornadas) + '</b><small>cuentan</small></div><button type="button" class="lg-mas" data-cuentan="1" aria-label="Una más">+</button></div>'
          + '<div class="lg-aviso">De ' + f.jornadas + ' rondas cuentan ' + Math.min(f.cuentan, f.jornadas) + (f.regla === 'mejores' ? ': las mejores de cada jugador; las peores se descartan.' : ': las primeras que juegue cada uno; el resto son de práctica.') + '</div>'
        : f.regla === 'fijas'
        ? '<div class="lg-rondas">' + Array.from({ length: f.jornadas }, (_, i) => '<button type="button" class="lg-chip' + (f.fijas.includes(i + 1) ? ' on' : '') + '" data-fija="' + (i + 1) + '" aria-pressed="' + f.fijas.includes(i + 1) + '">R' + (i + 1) + '</button>').join('') + '</div>'
          + '<div class="lg-aviso">Toca las rondas que cuentan (' + f.fijas.length + ' elegidas).</div>'
        : '<div class="lg-aviso">' + (f.regla === 'peor' ? 'Se quita la peor ronda de cada jugador: de ' + f.jornadas + ' cuentan ' + Math.max(1, f.jornadas - 1) + '.' : 'Suman todas las rondas.') + '</div>')

    + '<div class="conv-eyebrow">10 · Mínimo para clasificar</div>'
    + '<div class="lg-paso"><button type="button" class="lg-mas" data-minimo="-1" aria-label="Una menos">−</button><div class="lg-num"><b>' + (f.minimo || 0) + '</b><small>' + (f.minimo ? (f.minimo === 1 ? 'ronda' : 'rondas') : 'sin mínimo') + '</small></div><button type="button" class="lg-mas" data-minimo="1" aria-label="Una más">+</button></div>'
    + '<div class="lg-aviso">' + (f.minimo ? 'Quien juegue menos de ' + f.minimo + (f.minimo === 1 ? ' ronda' : ' rondas') + ' sale en la tabla en gris, sin puesto.' : 'Todos los que jueguen salen con puesto en la tabla.') + '</div>'

    + '<div class="conv-eyebrow">11 · Grupos de salida</div>'
    + '<div class="lg-dos">' + [['rotar', 'Sorteo rotando', 'Todos con todos'], ['azar', 'Sorteo al azar', 'Cada jornada']].map(c => '<button type="button" class="lg-opc lg-opc2' + (f.sorteo === c[0] ? ' on' : '') + '" data-sorteo="' + c[0] + '">' + c[1] + '<small>' + c[2] + '</small></button>').join('') + '</div>'
    + '<div class="lg-aviso">' + (f.sorteo === 'rotar' ? 'La app sortea los grupos de cada jornada procurando que todos coincidan con todos y se repita lo menos posible.' : 'La app sortea los grupos de cada jornada al azar.') + ' Luego puedes cambiarlos a mano en cada jornada.</div>'

    + '<div class="conv-eyebrow">Calendario <span class="lg-cuenta">toca una fecha para cambiarla</span></div>'
    + '<div class="lg-cal">' + cal.map(j => '<label class="lg-cal-f lg-cal-ed' + (f.fechas[j.slot] ? ' lg-cambiada' : '') + '"><span>J' + j.n + '</span><b>' + ligaEsc(ligaFechaLarga(j.date)) + '</b><small>' + ligaCampoCorto(j.courseId) + (f.fechas[j.slot] ? ' · fecha cambiada' : '') + '</small>'
        + '<input type="date" class="lg-cal-in" data-slot="' + j.slot + '" value="' + j.date + '" aria-label="Fecha de la jornada ' + j.n + '"></label>').join('') + '</div>'
    + (Object.keys(f.fechas).length ? '<button type="button" class="conv-link" id="lgFechasAuto">Volver a las fechas automáticas</button>' : '')
    + (f.jugadores.length ? '<div class="lg-aviso">Cada ronda es una partida con todos: ' + nGrupos + (nGrupos === 1 ? ' grupo' : ' grupos') + '. Los grupos se sortean en cada ronda.</div>' : '')
    + (nGrupos > MAX_GROUPS ? '<div class="lg-aviso lg-mal">Sois más de ' + (MAX_GROUPS * 4) + ': una partida de la app admite ' + MAX_GROUPS + ' grupos de 4. Quita jugadores.</div>' : '')
    + '<div class="conv-actions"><button type="button" class="conv-btn primary" id="lgCrear">Crear la liga</button>'
    + '<button type="button" class="conv-link" id="lgCancelar">Cancelar</button></div>';

  const leer = () => {
    f.nombre = document.getElementById('lgNombre').value;
    f.inicio = document.getElementById('lgInicio').value || f.inicio;
    f.hora = document.getElementById('lgHora').value || f.hora;
  };
  const repintar = () => { const y = body.closest('.conv-card').scrollTop; leer(); ligaPintarForm(); body.closest('.conv-card').scrollTop = y; };
  body.querySelectorAll('.lg-jug').forEach(b => b.addEventListener('click', ()=>{
    const n = b.dataset.n;
    f.jugadores = f.jugadores.includes(n) ? f.jugadores.filter(x => x !== n) : f.jugadores.concat(n);
    repintar();
  }));
  document.getElementById('lgTodos').addEventListener('click', ()=>{ f.jugadores = todos.slice(); repintar(); });
  document.getElementById('lgNinguno').addEventListener('click', ()=>{ f.jugadores = []; repintar(); });
  body.querySelectorAll('.lg-mas[data-d]').forEach(b => b.addEventListener('click', ()=>{
    f.jornadas = Math.min(LIGA_MAX_JORNADAS, Math.max(1, f.jornadas + Number(b.dataset.d))); repintar();
  }));
  body.querySelectorAll('[data-dia]').forEach(b => b.addEventListener('click', ()=>{
    f.dia = Number(b.dataset.dia); leer(); f.inicio = ligaProximoDia(f.dia); f.fechas = {}; ligaPintarForm();
  }));
  body.querySelectorAll('[data-campo]').forEach(b => b.addEventListener('click', ()=>{ f.campo = b.dataset.campo; repintar(); }));
  body.querySelectorAll('[data-buscarcampo]').forEach(b => b.addEventListener('click', ()=>{ leer(); window.acgolfCampos.elegir(curso => { f.campo = curso.id; ligaPintarForm(); }, 'favoritos'); }));
  body.querySelectorAll('[data-cada]').forEach(b => b.addEventListener('click', ()=>{ f.cada = Number(b.dataset.cada); f.fechas = {}; repintar(); }));
  body.querySelectorAll('[data-salida]').forEach(b => b.addEventListener('click', ()=>{ f.salida = b.dataset.salida; repintar(); }));
  body.querySelectorAll('[data-formato]').forEach(b => b.addEventListener('click', ()=>{ f.formato = b.dataset.formato; repintar(); }));
  body.querySelectorAll('[data-regla]').forEach(b => b.addEventListener('click', ()=>{ f.regla = b.dataset.regla; if(f.regla === 'fijas' && !f.fijas.length) f.fijas = Array.from({ length: Math.min(5, f.jornadas) }, (_, i) => i + 1); repintar(); }));
  body.querySelectorAll('[data-cuentan]').forEach(b => b.addEventListener('click', ()=>{ f.cuentan = Math.min(f.jornadas, Math.max(1, Math.min(f.cuentan, f.jornadas) + Number(b.dataset.cuentan))); repintar(); }));
  body.querySelectorAll('[data-fija]').forEach(b => b.addEventListener('click', ()=>{ const r = Number(b.dataset.fija); f.fijas = f.fijas.includes(r) ? f.fijas.filter(x => x !== r) : f.fijas.concat(r).sort((a, b) => a - b); repintar(); }));
  body.querySelectorAll('[data-minimo]').forEach(b => b.addEventListener('click', ()=>{ f.minimo = Math.min(f.jornadas, Math.max(0, (f.minimo || 0) + Number(b.dataset.minimo))); repintar(); }));
  body.querySelectorAll('[data-hoyos]').forEach(b => b.addEventListener('click', ()=>{ f.hoyos = Number(b.dataset.hoyos) === 9 ? 9 : 18; repintar(); }));
  body.querySelectorAll('[data-mitad]').forEach(b => b.addEventListener('click', ()=>{ f.mitad = b.dataset.mitad === 'vuelta' ? 'vuelta' : 'ida'; repintar(); }));
  body.querySelectorAll('[data-sorteo]').forEach(b => b.addEventListener('click', ()=>{ f.sorteo = b.dataset.sorteo; repintar(); }));
  body.querySelectorAll('[data-hoyoini]').forEach(b => b.addEventListener('click', ()=>{ f.hoyoInicio = ligaHoyoMas(f.hoyoInicio || 1, Number(b.dataset.hoyoini)); repintar(); }));
  body.querySelectorAll('.lg-cal-in').forEach(inp => inp.addEventListener('change', ()=>{
    if(!inp.value) return;
    const slot = Number(inp.dataset.slot);
    if(slot === 1){ f.inicio = inp.value; const d = new Date(inp.value + 'T12:00:00').getDay(); if(d === 0 || d === 6) f.dia = d; delete f.fechas[1]; }
    else f.fechas[slot] = inp.value;
    repintar();
  }));
  const fa = document.getElementById('lgFechasAuto'); if(fa) fa.addEventListener('click', ()=>{ f.fechas = {}; repintar(); });
  document.getElementById('lgInicio').addEventListener('change', ()=>{
    leer();
    const d = new Date(f.inicio + 'T12:00:00').getDay();
    if(d === 0 || d === 6) f.dia = d; // si elige otro sábado/domingo, se ajusta el día de juego
    f.fechas = {};
    repintar();
  });
  document.getElementById('lgCancelar').addEventListener('click', ligaPintarLista);
  document.getElementById('lgBasesForm').addEventListener('click', ()=>{ leer(); ligaVerBases(ligaPintarForm, { courseId: ligaForm && ligaForm.campo }); });
  document.getElementById('lgCrear').addEventListener('click', ligaCrear);
}

async function ligaCrear(){
  const f = ligaForm; const btn = document.getElementById('lgCrear');
  f.nombre = document.getElementById('lgNombre').value.trim();
  f.inicio = document.getElementById('lgInicio').value;
  f.hora = document.getElementById('lgHora').value || '08:40';
  if(!f.nombre){ alert('Ponle un nombre a la liga.'); document.getElementById('lgNombre').focus(); return; }
  if(f.jugadores.length < 2){ alert('Elige al menos 2 jugadores.'); return; }
  if(f.jugadores.length > MAX_GROUPS * 4){ alert('Sois más de ' + (MAX_GROUPS * 4) + ': una partida de la app admite ' + MAX_GROUPS + ' grupos de 4.'); return; }
  if(!f.inicio || f.inicio < ligaHoy()){ alert('La primera jornada tiene que ser hoy o más adelante.'); return; }
  const cal = ligaCalendario(f.inicio, f.jornadas, f.campo, f.cada, f.fechas, f.salida);
  if(cal.some(j => j.date < ligaHoy())){ alert('Hay alguna jornada con fecha pasada. Revisa el calendario.'); return; }
  if(new Set(cal.map(j => j.date)).size < cal.length){ alert('Hay dos jornadas el mismo día. Revisa el calendario.'); return; }
  if(f.regla === 'fijas' && !f.fijas.filter(r => r <= f.jornadas).length){ alert('Elige qué rondas cuentan.'); return; }
  if(!await acgolfConfirmar('¿Crear «' + f.nombre + '»?\n' + f.jugadores.length + ' jugadores, ' + f.jornadas + ' rondas de ' + (f.hoyos === 9 ? '9 hoyos (' + (f.mitad === 'vuelta' ? 'vuelta, del 10 al 18' : 'ida, del 1 al 9') + ')' : '18 hoyos') + ' (' + (f.formato === 'suma' ? 'Suma de resultados' : f.formato === 'stableford' ? 'Stableford' : 'Stroke Play') + ').\nDel ' + ligaFechaCortaJ(cal[0].date) + ' al ' + ligaFechaCortaJ(cal[cal.length - 1].date) + '.')) return;
  const client = initSupabase(); if(!client) return;
  btn.textContent = 'Creando…'; btn.disabled = true;
  try {
    const l = { nombre: f.nombre, jugadores: f.jugadores.slice(), dia: f.dia, courseId: f.campo, hora: f.hora, cada: f.cada, hoyoInicio: f.hoyoInicio || 1, jornadas: cal, hoyos: f.hoyos === 9 ? 9 : 18, mitad: f.mitad === 'vuelta' ? 'vuelta' : 'ida',
      frec: (LIGA_FREC.find(x => x[3] === f.cada) || [null])[0], formato: f.formato, regla: f.regla, cuentan: Math.min(f.cuentan, f.jornadas),
      fijas: f.fijas.filter(r => r <= f.jornadas), minimo: f.minimo || 0, sorteo: f.sorteo, campos: {} };
    cal.forEach(j => { const c = ligaCampoGuardable(j.courseId); if(c) l.campos[c.id] = c; });
    const { data, error } = await client.from('rounds').insert({
      code: genRoundCode(), course_id: null, course_name: null, round_name: LIGA_TAG, scoring_type: 'strokeplay', match_groups: ligaAFila(l),
    }).select('id, code, match_groups, updated_at').single();
    if(error) throw error;
    const nueva = ligaDesdeFila(data);
    ligasTodas.unshift(nueva);
    await ligaAsegurarJornadas();
    ligaForm = null;
    ligaVer(nueva.code);
  } catch(e){
    console.error(e); alert('No se pudo crear la liga. Revisa la conexión.');
    btn.textContent = 'Crear la liga'; btn.disabled = false;
  }
}

// --- Una liga: clasificación y calendario ---
// Regla con la que se está mirando la tabla (null = la de la liga). Solo cambia lo que se ve, no la liga.
let ligaVerRegla = null;
// Tabla de la liga con la regla de conteo: puntos de las rondas válidas, rondas descartadas, mejor, promedio y diferencia con el hándicap
function ligaTabla(l, res, regla){
  const hoy = ligaHoy();
  const filas = l.jugadores.map(n => {
    const rs = [];
    l.jornadas.forEach(j => (res[j.n] || []).forEach(f => { if(f.jugador === n) rs.push({ n: j.n, v: f.puntos, stb: f.stb, neto: f.neto, pos: f.pos, nH: f.nH || 18 }); }));
    const validas = ligaValidas(rs, regla, l);
    const vset = new Set(validas.map(x => x.n));
    const stb = rs.map(x => x.stb).filter(v => v != null);
    const media = stb.length ? stb.reduce((a, b) => a + b, 0) / stb.length : null;
    return { jugador: n, hcp: ligaHcp(n), puntos: validas.reduce((a, x) => a + x.v, 0), validas: validas.length, jugadas: rs.length,
      victorias: rs.filter(x => x.pos === 1).length, mejor: stb.length ? Math.max(...stb) : null, media, dif: stb.length ? rs.filter(x => x.stb != null).reduce((a, x) => a + x.stb - 2 * x.nH, 0) / stb.length : null,
      descartadas: rs.filter(x => !vset.has(x.n)), entra: !!(l.nuevos && l.nuevos[n]) || (rs.length >= (l.minimo || 0) && rs.length > 0), nuevo: !!(l.nuevos && l.nuevos[n] && !rs.length) };
  });
  filas.sort((a, b) => (b.entra - a.entra) || b.puntos - a.puntos || (a.hcp ?? 99) - (b.hcp ?? 99));
  return filas;
}

async function ligaVer(code){
  const l = ligasTodas.find(x => x.code === code); if(!l) return;
  if(ligaAbierta !== code) ligaVerRegla = null;
  ligaAbierta = code;
  const body = document.getElementById('ligaCuerpo'); if(!body) return;
  ligaTitulo(l.nombre);
  body.innerHTML = '<div class="lg-aviso">Cargando…</div>';
  let res = {};
  try { res = await ligaResultados(l); } catch(e){ console.error(e); }
  if(ligaAbierta !== code) return;
  const hoy = ligaHoy();
  const estado = res._estado || {};

  const reglaVista = ligaVerRegla || l.regla || 'todas';
  const clasif = ligaTabla(l, res, reglaVista);
  const hayPuntos = clasif.some(c => c.jugadas);
  // datos para la imagen de WhatsApp (nombre completo, solo quien entra en la clasificación)
  (() => { const jug = l.jornadas.filter(j => (res[j.n] || []).length), ult = jug[jug.length - 1];
    let pos = 0; const filas = hayPuntos ? clasif.filter(c => c.entra).map(c => ({ n: c.jugador, p: c.puntos })) : [];
    window.acgolfLigaComp = { nombre: l.nombre, stb: l.formato === 'stableford', suma: l.formato === 'suma', filas,
      linea: jug.length + (jug.length === 1 ? ' ronda jugada' : ' rondas jugadas') + ' de ' + l.jornadas.length + (ult ? ' · ' + ligaCampoCorto(ult.courseId) : '') + (l.hoyos === 9 ? ' · 9 hoyos (' + (l.mitad === 'vuelta' ? 'vuelta' : 'ida') + ')' : ''),
      jornada: ult ? { n: ult.n, fecha: ligaFechaCortaJ(ult.date), filas: (res[ult.n] || []).map(f => ({ n: f.jugador, p: f.puntos, neto: f.neto })) } : null }; })();
  const fmt = (v, d) => v == null ? '–' : (d ? v.toFixed(d) : String(v)).replace('.', ',');

  const proxJ = ligaProxima(l);
  const orden = l.jornadas.slice().sort((a, b) => a.date.localeCompare(b.date));
  body.innerHTML = '<div class="lg-sub">' + l.jugadores.length + ' jugadores · ' + l.jornadas.length + ' rondas · ' + (l.cada === 28 ? '1 al mes' : l.cada === 14 ? '2 al mes' : 'cada semana') + ' · 1ª salida ' + ligaEsc(String(l.hora).replace(/^0/, '')) + '</div>'
    + '<div class="lg-chips-res">' + [l.formato === 'suma' ? 'Suma de resultados' : l.formato === 'stableford' ? 'Stableford' : 'Stroke Play · puntos F1', 'Cuentan: ' + ligaNombreRegla(l.regla || 'todas', l).toLowerCase(), l.minimo ? 'Mínimo ' + l.minimo + ' rondas' : null, l.sorteo === 'rotar' ? 'Sorteo rotando' : null].filter(Boolean).map(t => '<span>' + ligaEsc(t) + '</span>').join('') + '</div>'
    + '<div class="conv-eyebrow">Clasificación</div>'
    + '<div class="lg-ver">' + [[l.regla || 'todas', 'Regla de la liga']].concat(LIGA_REGLAS.filter(r => r[0] !== (l.regla || 'todas') && (r[0] !== 'fijas' || (l.fijas || []).length) && ((r[0] !== 'mejores' && r[0] !== 'primeras') || l.cuentan)).map(r => [r[0], r[1]]))
        .map((r, i) => '<button type="button" class="lg-chip' + (reglaVista === r[0] ? ' on' : '') + '" data-ver="' + (i === 0 ? '' : r[0]) + '">' + ligaEsc(r[1]) + '</button>').join('') + '</div>'
    + (ligaVerRegla ? '<div class="lg-aviso">Estás viendo la tabla contando «' + ligaEsc(ligaNombreRegla(ligaVerRegla, l)) + '». La regla de la liga no cambia.</div>' : '')
    + (hayPuntos ? '' : '<div class="lg-aviso">Los puntos empiezan a contar cuando se juegue la primera ronda.</div>')
    + '<div class="lg-tabla-w"><table class="lg-t"><thead><tr><th>#</th><th>Jugador</th><th>' + (l.formato === 'suma' ? 'Golpes' : l.formato === 'stableford' ? 'Puntos' : 'Pts F1') + '</th><th>PR</th><th>Mejor</th><th>Promedio</th><th>Dif. hcp</th><th>Rondas descartadas</th></tr></thead><tbody>'
    + (() => { let pos = 0; return clasif.map(c => { if(c.entra) pos++;
        return '<tr class="' + (c.entra && pos === 1 && hayPuntos ? 'lg-lider' : '') + (c.entra || !hayPuntos ? '' : ' lg-gris') + '"><td class="lg-pos">' + (hayPuntos && c.entra ? pos : '–') + '</td><td class="lg-nom">' + ligaEsc(ligaCortoN(c.jugador)) + (c.nuevo ? '<span class="lg-nuevo"> · nuevo</span>' : '') + '</td>'
          + '<td class="lg-pts">' + (l.formato === 'suma' ? ligaSigno(-c.puntos) : c.puntos) + '</td><td>' + c.validas + '</td><td>' + (l.formato === 'suma' ? '–' : fmt(c.mejor)) + '</td><td>' + (l.formato === 'suma' ? '–' : fmt(c.media, 1)) + '</td><td>' + (c.dif == null || l.formato === 'suma' ? '–' : (c.dif > 0 ? '+' : '') + fmt(c.dif, 1)) + '</td>'
          + '<td class="lg-desc">' + (c.descartadas.length ? c.descartadas.map(x => '<s>R' + x.n + ' · ' + (l.formato === 'suma' ? ligaSigno(-x.v) : x.v) + (l.formato === 'stableford' || l.formato === 'suma' ? '' : ' pts') + '</s>').join('') : '—') + '</td></tr>'; }).join(''); })()
    + '</tbody></table></div>'
    + (hayPuntos ? '<button type="button" class="lg-comp" id="lgComp">Enviar por WhatsApp</button><div class="lg-comp-n">Eliges: la clasificación de la jornada o la general</div>' : '')
    + '<div class="lg-aviso">' + (l.formato === 'suma' ? 'PR = rondas válidas. Golpes netos sobre el par: gana el total más bajo. A igual total gana el hándicap más bajo.' : 'PR = rondas válidas. Mejor, Promedio y Dif. hcp en puntos Stableford (36 = jugar a tu hándicap). A igual puntuación gana el hándicap más bajo.') + (l.minimo ? ' En gris, quien aún no tiene ' + l.minimo + (l.minimo === 1 ? ' ronda.' : ' rondas.') : '') + ' Solo puntúan los jugadores con cuenta.</div>'
    + '<div class="conv-eyebrow">Calendario</div>'
    + '<div class="lg-cal">' + orden.map(j => {
        const filas = res[j.n];
        const creada = !!estado[ligaCodigoJornada(l, j.n)];
        let txt;
        if(filas && filas.length) txt = '🏆 ' + ligaEsc(ligaCortoN(filas[0].jugador)) + ' · ' + filas[0].neto + ' netos';
        else if(j.date < hoy) txt = 'Sin tarjetas';
        else if(j.date === hoy) txt = creada ? 'Hoy · partida en juego' : 'Hoy';
        else txt = ligaCampoCorto(j.courseId) + ((j.nh || l.hoyos) === 9 ? ' · 9 hoyos ' + (((j.mitad || l.mitad) === 'vuelta') ? '(vuelta)' : '(ida)') : '') + ' · ' + (j.salida === 'tiro' ? 'al tiro' : 'por el ' + (j.hoyoInicio || l.hoyoInicio || 1)) + ' · ' + String(j.hora || l.hora).replace(/^0/, '');
        const prox = !filas && proxJ === j;
        return '<button type="button" class="lg-cal-f' + (prox ? ' lg-prox' : '') + '" data-n="' + j.n + '"><span>J' + j.n + '</span><b>' + ligaEsc(ligaFechaCortaJ(j.date)) + '</b><small>' + txt + '</small></button>';
      }).join('') + '</div>'
    + '<div class="lg-aviso">' + (ligaEsAdmin() ? 'Toca una jornada para cambiar su fecha, campo, hora o salida (por un hoyo o al tiro).' : 'Toca una jornada para ver su partido.') + '</div>'
    + ligaBotonBases('lgBasesVer')
    + '<div class="conv-actions"><button type="button" class="conv-link" id="lgVolver">‹ Todas las ligas</button>'
    + (ligaEsAdmin() ? '<button type="button" class="conv-btn borrar" id="lgBorrar">' + (typeof icono === 'function' ? icono('papelera') : '') + ' Borrar esta liga</button>' : '') + '</div>';

  body.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', ()=>{ ligaVerRegla = b.dataset.ver || null; ligaVer(l.code); }));
  const botComp = body.querySelector('#lgComp'); if(botComp) botComp.onclick = () => window.acgolfLigaCompartir && window.acgolfLigaCompartir();
  body.querySelectorAll('.lg-cal-f[data-n]').forEach(b => b.addEventListener('click', ()=>
    ligaEsAdmin() ? ligaConfigJornada(l, Number(b.dataset.n), res) : ligaAbrirJornada(l, Number(b.dataset.n), res)));
  document.getElementById('lgVolver').addEventListener('click', ligaPintarLista);
  document.getElementById('lgBasesVer').addEventListener('click', ()=> ligaVerBases(()=> ligaVer(l.code), l));
  const br = document.getElementById('lgBorrar'); if(br) br.addEventListener('click', ()=> ligaBorrar(l, br));
}

// Abrir la jornada: si ya tiene partida, la partida; si no, su convocatoria (se crea si aún no existe)
async function ligaAbrirJornada(l, n, res){
  const j = l.jornadas.find(x => x.n === n); if(!j) return;
  const code = ligaCodigoJornada(l, n);
  const ronda = (res._estado || {})[code];
  if(ronda){
    const r = await joinSharedRound(ronda);
    if(r && r.ok){ ligaCerrar(); goTo(3); } else alert((r && r.msg) || 'No se pudo abrir la partida.');
    return;
  }
  if(j.date < ligaHoy()){ alert('Esa jornada ya pasó y no se jugó con la app.'); return; }
  const prox = ligaProxima(l);
  if(prox && prox.n !== n && !ligaEsAdmin()){ alert('El partido de la jornada ' + n + ' se abre cuando se juegue la anterior.'); return; }
  await ligaCrearConvocatoria(l, j);
  const c = typeof convFetch === 'function' ? await convFetch(code) : null;
  if(!c){ alert('No se pudo abrir el partido. Revisa la conexión.'); return; }
  conv = c;
  if(typeof convWatch === 'function') convWatch();
  try { convActivas = await convFetchActivas(); } catch(e){}
  if(typeof renderConvHome === 'function') renderConvHome();
  ligaCerrar();
  window.convVolverLiga = l.code; // la convocatoria muestra «‹ Volver a la liga»
  openConv(false);
}

// --- Configurar una jornada (solo administrador): fecha, campo, hora y salida (por el 1 o al tiro) ---
async function ligaConfigJornada(l, n, res){
  const j = l.jornadas.find(x => x.n === n); if(!j) return;
  const body = document.getElementById('ligaCuerpo'); if(!body) return;
  const code = ligaCodigoJornada(l, n);
  const ronda = (res._estado || {})[code];
  ligaTitulo('Jornada ' + n);
  body.innerHTML = '<div class="lg-aviso">Cargando…</div>';
  const c = (!ronda && typeof convFetch === 'function') ? await convFetch(code).catch(()=> null) : null;
  const G = c ? c.groups.length : ligaNumGrupos(l);
  const cfg = { date: j.date, courseId: j.courseId, hora: j.hora || l.hora, salida: j.salida || 'normal', hoyoInicio: Number(j.hoyoInicio || l.hoyoInicio) || 1,
    nh: Number(j.nh || l.hoyos) === 9 ? 9 : 18, mitad: (j.mitad || l.mitad) === 'vuelta' ? 'vuelta' : 'ida',
    hoyos: ligaSalidas(l, Object.assign({}, j, { salida: 'tiro' }), G).hoyos };
  const card = body.closest('.conv-card');
  cfg.otras = (c && c.fechas && c.fechas.some(Boolean) ? c.fechas.map((f, i) => f ? { date: f, hora: c.times[i] } : null) : (Array.isArray(j.otras) ? j.otras.map(o => o ? Object.assign({}, o) : null) : []));
  cfg.grupos = ((c && c.groups && c.groups.some(g => g && g.length)) ? c.groups : ligaGruposJornada(l, j)).map(g => (g || []).slice());
  let elegido = null; // jugador tocado para moverlo
  let verOtros = false; // lista de todos los jugadores, para meter un sustituto

  // Partidas de la jornada con sus jugadores: se tocan para moverlos de partida o quitarlos esta jornada
  const pintarPartidas = () => {
    const grupos = cfg.grupos;
    const jj = Object.assign({}, j, { otras: cfg.otras, hora: cfg.hora, salida: cfg.salida === 'tiro' ? 'tiro' : undefined, hoyos: cfg.hoyos, hoyoInicio: cfg.hoyoInicio, nh: cfg.nh, mitad: cfg.mitad });
    const sal = ligaSalidas(l, jj, grupos.length);
    const etq = i => cfg.otras[i] && cfg.otras[i].date ? ligaFechaCortaJ(cfg.otras[i].date) + ' · ' + String(cfg.otras[i].hora || '').replace(/^0/, '') + (cfg.salida === 'tiro' ? ' · hoyo ' + (sal.hoyos[i] || 1) : (cfg.hoyoInicio > 1 ? ' · hoyo ' + cfg.hoyoInicio : '')) : cfg.salida === 'tiro' ? 'Hoyo ' + (sal.hoyos[i] || 1) : String(sal.times[i] || '').replace(/^0/, '') + (cfg.hoyoInicio > 1 ? ' · hoyo ' + cfg.hoyoInicio : '');
    const fuera = l.jugadores.filter(n => !grupos.some(g => g.includes(n)));
    const otros = ligaJugadoresTodos().filter(n => !l.jugadores.includes(n) && !grupos.some(g => g.includes(n)));
    const opciones = n => {
      const dentro = grupos.findIndex(g => g.includes(n));
      return '<div class="lg-mover">' + grupos.map((g, i) => i === dentro ? '' :
          '<button type="button" class="lg-mover-b" data-mover="' + i + '"' + (g.length >= 4 ? ' disabled' : '') + '>Partida ' + (i + 1) + (g.length >= 4 ? ' · llena' : '') + '</button>').join('')
        + (dentro >= 0 ? '<button type="button" class="lg-mover-b no" data-mover="-1">No juega esta jornada</button>' : '')
        + '</div>';
    };
    const jug = n => '<button type="button" class="lg-pj' + (elegido === n ? ' sel' : '') + '" data-j="' + ligaEsc(n) + '">' + ligaEsc(ligaCortoN(n))
      + (ligaHcp(n) !== null ? ' <small>' + String(ligaHcp(n)).replace('.', ',') + '</small>' : '') + '</button>';
    return '<div class="conv-eyebrow">Partidas <span class="lg-cuenta">toca un jugador para cambiarlo</span></div>'
      + '<div class="lg-partidas">' + grupos.map((g, i) =>
          '<div class="lg-partida"><div class="lg-partida-h"><b>Partida ' + (i + 1) + ' <small>' + g.length + '/4</small></b><span>' + ligaEsc(etq(i)) + '</span></div>'
          + (g.length ? '<div class="lg-pjs">' + g.map(jug).join('') + '</div>' : '<div class="lg-aviso" style="margin:4px 0 0;">Sin jugadores</div>')
          + (elegido && g.includes(elegido) ? opciones(elegido) : '')
          + (cfg.otras[i] && cfg.otras[i].date
              ? '<div class="lg-otra"><div class="lg-otra-t">Otro día y otra hora</div><div class="field-row"><div class="field"><label>Fecha</label><input type="date" class="lg-otra-f" data-i="' + i + '" value="' + cfg.otras[i].date + '"></div>'
                + '<div class="field"><label>Hora</label><input type="time" class="lg-otra-h" data-i="' + i + '" value="' + (cfg.otras[i].hora || cfg.hora) + '"></div></div>'
                + '<button type="button" class="conv-link lg-otra-quitar" data-i="' + i + '">Quitar: juega con el resto</button></div>'
              : '<button type="button" class="conv-btn ghost lg-otra-btn" data-otra="' + i + '">Esta partida se juega otro día</button>')
          + '</div>').join('') + '</div>'
      + (fuera.length ? '<div class="conv-eyebrow">No juegan esta jornada <span class="lg-cuenta">toca para meterlo</span></div>'
          + '<div class="lg-partida lg-fuera"><div class="lg-pjs">' + fuera.map(jug).join('') + '</div>' + (elegido && fuera.includes(elegido) ? opciones(elegido) : '') + '</div>' : '')
      + ('<button type="button" class="conv-btn ghost lg-otros-btn" id="ljOtros">' + (verOtros ? '− Ocultar el listado de jugadores' : '＋ Meter a otro jugador (listado completo)') + '</button>'
          + (verOtros ? '<div class="lg-aviso" style="margin-top:6px;">Jugadores que no están en esta liga. Pueden jugar la jornada como sustitutos, pero no suman puntos en la liga.</div>'
              + '<div class="lg-partida lg-fuera"><div class="lg-pjs">' + (otros.length ? otros.map(jug).join('') : '<span class="lg-aviso" style="margin:0;">Todos los jugadores del club ya están en esta liga.</span>') + '</div>' + (elegido && otros.includes(elegido) ? opciones(elegido) : '') + '</div>' : ''))
      + '<div class="lg-dos" style="margin-top:8px;"><button type="button" class="lg-opc" id="ljMasPartida"' + (grupos.length >= MAX_GROUPS ? ' disabled' : '') + '>＋ Otra partida</button>'
      + '<button type="button" class="lg-opc" id="ljRepartir">Repartir de nuevo</button></div>';
  };

  const pintar = () => {
    const y = card ? card.scrollTop : 0;
    if(ronda){
      body.innerHTML = '<div class="lg-sub">' + ligaEsc(ligaFechaLarga(j.date)) + ' · ' + ligaCampoCorto(j.courseId) + '</div>'
        + '<div class="lg-aviso">La partida de esta jornada ya está creada: ya no se puede cambiar.</div>'
        + '<div class="conv-actions"><button type="button" class="conv-btn primary" id="ljAbrir">Abrir la partida</button>'
        + '<button type="button" class="conv-link" id="ljVolver">‹ Volver a la liga</button></div>';
    } else {
      const repetidos = cfg.salida === 'tiro' && new Set(cfg.hoyos).size < cfg.hoyos.length;
      body.innerHTML = '<div class="lg-sub">' + ligaEsc(l.nombre) + '</div>'
        + '<div class="field-row" style="margin-top:12px;"><div class="field"><label for="ljFecha">Fecha</label><input type="date" id="ljFecha" value="' + cfg.date + '"></div>'
        + '<div class="field"><label for="ljHora">' + (cfg.salida === 'tiro' ? 'Hora del tiro' : '1ª salida') + '</label><input type="time" id="ljHora" value="' + cfg.hora + '"></div></div>'
        + '<div class="lg-aviso" style="margin-top:0;">' + ligaEsc(ligaFechaLarga(cfg.date)) + '</div>'
        + '<div class="conv-eyebrow">Hoyos de esta jornada</div>'
        + '<div class="lg-dos">' + [[18, '18 hoyos'], [9, '9 hoyos']].map(x => '<button type="button" class="lg-opc' + (cfg.nh === x[0] ? ' on' : '') + '" data-nh="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>'
        + (cfg.nh === 9 ? '<div class="lg-dos" style="margin-top:8px;">' + [['ida', 'Ida (1 al 9)'], ['vuelta', 'Vuelta (10 al 18)']].map(x => '<button type="button" class="lg-opc' + (cfg.mitad === x[0] ? ' on' : '') + '" data-mi="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' : '')
        + '<div class="lg-aviso">Solo cambia esta jornada. Las demás siguen como las creaste.</div>'
        + '<div class="conv-eyebrow">Campo</div>'
        + ligaBotonesCampo(cfg.courseId, 'data-c', false)
        + '<div class="conv-eyebrow">Salida</div>'
        + '<div class="lg-dos">' + [['normal', 'Por un hoyo'], ['tiro', 'Al tiro']].map(x => '<button type="button" class="lg-opc' + (cfg.salida === x[0] ? ' on' : '') + '" data-s="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>'
        + (cfg.salida === 'tiro'
            ? '<div class="lg-aviso">Todos salen a la vez' + (cfg.nh === 9 ? ' (media vuelta: hoyos ' + (cfg.mitad === 'vuelta' ? '10 al 18' : '1 al 9') + ')' : '') + '. Elige por qué hoyo sale cada grupo:</div>'
              + '<div class="lg-tiro">' + cfg.hoyos.map((h, i) => '<div class="lg-tiro-f"><div class="lg-tiro-g"><b>Grupo ' + (i + 1) + '</b>'
                  + (cfg.grupos[i] && cfg.grupos[i].length ? '<small>' + cfg.grupos[i].map(x => ligaEsc(String(x).split(/\s+/)[0])).join(', ') + '</small>' : '') + '</div>'
                  + '<button type="button" class="lg-mas lg-mas-p" data-i="' + i + '" data-d="-1" aria-label="Hoyo anterior">−</button>'
                  + '<div class="lg-tiro-h' + (cfg.hoyos.filter(x => x === h).length > 1 ? ' lg-mal' : '') + '"><small>Hoyo</small><b>' + h + '</b></div>'
                  + '<button type="button" class="lg-mas lg-mas-p" data-i="' + i + '" data-d="1" aria-label="Hoyo siguiente">+</button></div>').join('') + '</div>'
              + (repetidos ? '<div class="lg-aviso lg-mal">Hay dos grupos en el mismo hoyo.</div>' : '')
            : ligaPasoHoyo(cfg.hoyoInicio, 'ljHoyoIni')
              + '<div class="lg-aviso">Todos los grupos salen por el hoyo ' + cfg.hoyoInicio + ', uno cada 10 minutos: ' + ligaHoras(cfg.hora, cfg.grupos.length).map(t => t.replace(/^0/, '')).join(', ') + '.</div>')
        + pintarPartidas()
        + '<div class="lg-aviso lg-guardar-ayuda">' + (c
            ? 'El partido ya está publicado. Si cambias algo aquí y guardas, se cambia también para todos.'
            : 'Deja aquí la jornada como quieras (fecha, hora, salida y partidas) y después publícala. Los jugadores la verán ya hecha.') + '</div>'
        + '<div class="conv-actions">'
        + (cfg.date >= ligaHoy() ? '<button type="button" class="conv-btn primary" id="ljAbrir">' + (c ? 'Guardar y ver el partido' : 'Guardar y publicar el partido') + '</button>' : '')
        + '<button type="button" class="conv-btn ghost" id="ljGuardar">Guardar los cambios</button>'
        + '<button type="button" class="conv-link" id="ljVolver">‹ Volver a la liga</button></div>';
    }
    if(card) card.scrollTop = y;
    const leer = () => {
      const f = document.getElementById('ljFecha'); if(f && f.value) cfg.date = f.value;
      const h = document.getElementById('ljHora'); if(h && h.value) cfg.hora = h.value;
    };
    body.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.courseId = b.dataset.c; pintar(); }));
    body.querySelectorAll('[data-buscarcampo]').forEach(b => b.addEventListener('click', ()=>{ leer(); window.acgolfCampos.elegir(curso => { cfg.courseId = curso.id; pintar(); }, 'favoritos'); }));
    body.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.salida = b.dataset.s; pintar(); }));
    body.querySelectorAll('[data-nh]').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.nh = Number(b.dataset.nh) === 9 ? 9 : 18; cfg.hoyos = ligaSalidas(l, Object.assign({}, j, { salida: 'tiro', hoyos: undefined, nh: cfg.nh, mitad: cfg.mitad }), cfg.grupos.length).hoyos; pintar(); }));
    body.querySelectorAll('[data-mi]').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.mitad = b.dataset.mi === 'vuelta' ? 'vuelta' : 'ida'; cfg.hoyos = ligaSalidas(l, Object.assign({}, j, { salida: 'tiro', hoyos: undefined, nh: cfg.nh, mitad: cfg.mitad }), cfg.grupos.length).hoyos; pintar(); }));
    body.querySelectorAll('[data-hoyoini]').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.hoyoInicio = ligaHoyoMas(cfg.hoyoInicio, Number(b.dataset.hoyoini)); pintar(); }));
    body.querySelectorAll('.lg-mas-p').forEach(b => b.addEventListener('click', ()=>{
      leer(); const i = Number(b.dataset.i);
      if(cfg.nh === 9){ const lo = cfg.mitad === 'vuelta' ? 10 : 1; cfg.hoyos[i] = lo + ((cfg.hoyos[i] - lo) + (Number(b.dataset.d) > 0 ? 1 : 8)) % 9; }
      else cfg.hoyos[i] = Number(b.dataset.d) > 0 ? cfg.hoyos[i] % 18 + 1 : (cfg.hoyos[i] + 16) % 18 + 1;
      pintar();
    }));
    const fe = document.getElementById('ljFecha'); if(fe) fe.addEventListener('change', ()=>{ leer(); (cfg.otras || []).forEach(o => { if(o && o.date) o.date = cfg.date; }); pintar(); });
    const ab = document.getElementById('ljAbrir'); if(ab) ab.addEventListener('click', async ()=>{
      leer();
      if(!ronda){ ab.textContent = 'Guardando…'; if(!(await ligaGuardarJornada(l, j, cfg, c, true))){ pintar(); return; } } // antes de abrirla, se guarda lo elegido
      ligaAbrirJornada(l, n, res);
    });
    body.querySelectorAll('.lg-pj').forEach(b => b.addEventListener('click', ()=>{ leer(); elegido = elegido === b.dataset.j ? null : b.dataset.j; pintar(); }));
    body.querySelectorAll('[data-mover]').forEach(b => b.addEventListener('click', ()=>{
      leer();
      const destino = Number(b.dataset.mover);
      cfg.grupos = cfg.grupos.map(g => g.filter(x => x !== elegido));
      if(destino >= 0 && cfg.grupos[destino].length < 4) cfg.grupos[destino].push(elegido);
      elegido = null; pintar();
    }));
    body.querySelectorAll('[data-otra]').forEach(b => b.addEventListener('click', ()=>{ leer(); const i = Number(b.dataset.otra); cfg.otras[i] = { date: cfg.date, hora: ((ligaSalidas(l, Object.assign({}, j, { otras: cfg.otras, hora: cfg.hora, salida: cfg.salida === 'tiro' ? 'tiro' : undefined, hoyos: cfg.hoyos, hoyoInicio: cfg.hoyoInicio }), cfg.grupos.length).times[i]) || cfg.hora) }; pintar(); }));
    body.querySelectorAll('.lg-otra-f').forEach(inp => inp.addEventListener('change', ()=>{ leer(); const o = cfg.otras[Number(inp.dataset.i)]; if(o && inp.value){ o.date = inp.value; pintar(); } }));
    body.querySelectorAll('.lg-otra-h').forEach(inp => inp.addEventListener('change', ()=>{ leer(); const o = cfg.otras[Number(inp.dataset.i)]; if(o && inp.value){ o.hora = inp.value; pintar(); } }));
    body.querySelectorAll('.lg-otra-quitar').forEach(b => b.addEventListener('click', ()=>{ leer(); cfg.otras[Number(b.dataset.i)] = null; pintar(); }));
    const ot = document.getElementById('ljOtros'); if(ot) ot.addEventListener('click', ()=>{ leer(); verOtros = !verOtros; if(!verOtros) elegido = null; pintar(); });
    const mp = document.getElementById('ljMasPartida'); if(mp) mp.addEventListener('click', ()=>{
      leer(); if(cfg.grupos.length < MAX_GROUPS){ cfg.grupos.push([]); cfg.hoyos = ligaSalidas(l, Object.assign({}, j, { salida: 'tiro', hoyos: undefined, nh: cfg.nh, mitad: cfg.mitad }), cfg.grupos.length).hoyos; } pintar();
    });
    const rp = document.getElementById('ljRepartir'); if(rp) rp.addEventListener('click', ()=>{
      leer();
      const juegan = cfg.grupos.flat();
      const ng = Math.max(1, Math.ceil(juegan.length / 4));
      const nuevos = Array.from({ length: ng }, () => []);
      juegan.slice().sort(() => Math.random() - 0.5).forEach((x, i) => nuevos[i % ng].push(x));
      cfg.grupos = nuevos; cfg.hoyos = ligaSalidas(l, Object.assign({}, j, { salida: 'tiro', hoyos: undefined, nh: cfg.nh, mitad: cfg.mitad }), ng).hoyos; elegido = null; pintar();
    });
    document.getElementById('ljVolver').addEventListener('click', ()=> ligaVer(l.code));
    const gu = document.getElementById('ljGuardar'); if(gu) gu.addEventListener('click', async ()=>{
      leer(); gu.textContent = 'Guardando…';
      if(await ligaGuardarJornada(l, j, cfg, c)) ligaVer(l.code); else gu.textContent = 'Guardar los cambios';
    });
  };
  pintar();
}

async function ligaGuardarJornada(l, j, cfg, c, callado){
  if(cfg.date < ligaHoy()){ alert('La fecha no puede ser anterior a hoy.'); return false; }
  if(l.jornadas.some(x => x !== j && x.date === cfg.date)){ alert('Ya hay otra jornada ese día.'); return false; }
  if((cfg.otras || []).some(o => o && o.date && o.date < ligaHoy())){ alert('La fecha de una partida no puede ser anterior a hoy.'); return false; }
  if(cfg.salida === 'tiro' && new Set(cfg.hoyos).size < cfg.hoyos.length){ alert('Hay dos grupos en el mismo hoyo. Cámbialo antes de guardar.'); return false; }
  if(cfg.grupos){
    const llenos = cfg.grupos.filter(g => g.length);
    if(!llenos.length){ alert('No hay ningún jugador en las partidas.'); return false; }
    cfg.otras = cfg.grupos.map((g, i) => g.length ? (cfg.otras && cfg.otras[i]) || null : undefined).filter(o => o !== undefined); // cada partida conserva su fecha propia
    cfg.grupos = llenos; // las partidas vacías no se guardan
    if(cfg.hoyos && cfg.hoyos.length > llenos.length) cfg.hoyos = cfg.hoyos.slice(0, llenos.length);
  }
  const client = initSupabase(); if(!client) return false;
  const antes = JSON.stringify(j);
  j.date = cfg.date; j.courseId = cfg.courseId;
  if(cfg.nh){
    if(cfg.nh !== (l.hoyos === 9 ? 9 : 18)) j.nh = cfg.nh; else delete j.nh;
    if(cfg.nh === 9 && cfg.mitad !== (l.mitad === 'vuelta' ? 'vuelta' : 'ida')) j.mitad = cfg.mitad; else delete j.mitad;
  }
  { const cg = ligaCampoGuardable(cfg.courseId); if(cg){ l.campos = l.campos || {}; l.campos[cg.id] = cg; } }
  if(cfg.hora && cfg.hora !== l.hora) j.hora = cfg.hora; else delete j.hora;
  if(cfg.grupos) j.grupos = cfg.grupos.map(g => g.slice());
  { const ot = (cfg.otras || []).map(o => (o && o.date && (o.date !== cfg.date || (o.hora && o.hora !== cfg.hora)) ? { date: o.date, hora: o.hora || cfg.hora } : null));
    if(ot.some(Boolean)) j.otras = ot; else delete j.otras; }
  if(cfg.salida === 'tiro'){ j.salida = 'tiro'; j.hoyos = cfg.hoyos.slice(); delete j.hoyoInicio; }
  else { delete j.salida; delete j.hoyos; if(cfg.hoyoInicio && cfg.hoyoInicio !== (l.hoyoInicio || 1)) j.hoyoInicio = cfg.hoyoInicio; else delete j.hoyoInicio; }
  const { error } = await client.from('rounds').update({ match_groups: ligaAFila(l) }).eq('id', l.id);
  if(error){ Object.assign(j, JSON.parse(antes)); console.error(error); alert('No se pudo guardar. Revisa la conexión.'); return false; }
  // Si la convocatoria ya existe (y aún no tiene partida), se cambia también, sin mover a nadie de grupo
  if(c && !c.roundCode && typeof convToGroups === 'function'){
    if(j.grupos) c.groups = j.grupos.map(g => g.slice());
    const sal = ligaSalidas(l, j, c.groups.length);
    c.date = j.date; c.courseId = j.courseId; c.times = sal.times; c.hoyos = sal.hoyos;
    c.fechas = c.times.map((t, i) => (j.otras && j.otras[i] && j.otras[i].date) || '');
    const { error: e2 } = await client.from('rounds').update({ match_groups: convToGroups(c), course_name: ligaCampo(j.courseId).name, updated_at: new Date().toISOString() }).eq('id', c.id);
    if(e2){ console.error(e2); alert('La jornada se guardó, pero la convocatoria no se pudo cambiar. Inténtalo otra vez.'); }
    try { convActivas = await convFetchActivas(); if(typeof renderConvHome === 'function') renderConvHome(); } catch(e){}
  }
  return true;
}

async function ligaBorrar(l, btn){
  if(!await acgolfConfirmar('¿Borrar la liga «' + l.nombre + '»?\nSe borran también sus convocatorias pendientes. Las partidas ya jugadas no se tocan.')) return;
  btn.textContent = 'Borrando…';
  const client = initSupabase();
  const codigos = l.jornadas.map(j => ligaCodigoJornada(l, j.n));
  const { data: convs } = client ? await client.from('rounds').select('code, match_groups').in('code', codigos) : { data: [] };
  for(const r of (convs || [])){
    const meta = ((r.match_groups || []).find(g => g && g.meta) || {}).meta || {};
    if(!meta.roundCode) await deleteSharedRound(r.code);
  }
  const res = await deleteSharedRound(l.code);
  if(!res || !res.ok){ alert((res && res.msg) || 'No se pudo borrar la liga.'); btn.textContent = 'Borrar esta liga'; return; }
  ligasTodas = ligasTodas.filter(x => x.code !== l.code);
  try { convActivas = await convFetchActivas(); if(typeof renderConvHome === 'function') renderConvHome(); } catch(e){}
  ligaPintarLista();
}

// ---------- Botón en la portada y arranque ----------
(function setupLigas(){
  const ancla = document.getElementById('hmDerbi') || document.getElementById('hmLiga');
  if(ancla && !document.getElementById('hmLigas')){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'home-menu-btn'; b.id = 'hmLigas';
    // En la app de la liga, «Ligas» solo lo ve el administrador. En pruebas lo ven todos los que entran con cuenta.
    const enPruebas = false;
    const mostrar = () => { b.hidden = !(enPruebas || ligaEsAdmin()); };
    mostrar(); setInterval(mostrar, 3000);
    b.innerHTML = (typeof icono === 'function' ? icono('bandera') : '') + '<span>Ligas</span>' + (typeof icono === 'function' ? icono('flecha', 'hm-flecha') : '');
    ancla.parentNode.insertBefore(b, ancla);
    b.addEventListener('click', ligaAbrir);
  }
  // Prepara la convocatoria de la próxima jornada de cada liga (unos segundos después de abrir la app)
  setTimeout(async ()=>{ try { await ligaCargar(); await ligaAsegurarJornadas(); } catch(e){} }, 2500);
})();
