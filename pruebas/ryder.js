/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Ryder Cup entre dos equipos del grupo ---
// Dos equipos (nombre y color que elige el administrador). Todo se juega a match play (hoyo a hoyo) con hándicap,
// en tres modalidades:
//  · Foursome: pareja contra pareja, una sola bola por pareja y golpes alternos. Hándicap: la mitad de la suma de la pareja.
//  · Fourball: pareja contra pareja, cada uno su bola; cuenta la mejor de la pareja. Hándicap: 90 % de cada jugador.
//  · Individual: uno contra uno. Hándicap: 100 %.
// En cada partido, quien tiene el hándicap más bajo juega sin golpes y los demás reciben la diferencia
// en los hoyos más difíciles. La app empareja por hándicap y el administrador puede cambiarlo.
// Puntos: ganar un partido = 1 punto para su equipo; empatarlo = ½ punto para cada equipo.
// Se guarda como una fila de "rounds" sin campo (course_id vacío), igual que las convocatorias:
// no sale en «Últimas partidas» ni cuenta para la liga.
(function(){
  const TAG = 'Ryder Cup';
  const BARRA = 'amarillas';
  const MODOS = {
    foursome:   { nombre: 'Foursome',    explica: 'Una bola por pareja, golpes alternos', porPareja: true },
    fourball:   { nombre: 'Fourball',    explica: 'Cada uno su bola, cuenta la mejor de la pareja', porPareja: true },
    individual: { nombre: 'Individuales', explica: 'Uno contra uno', porPareja: false },
  };
  const ORDEN_MODOS = ['foursome', 'fourball', 'individual'];
  const COLORES = [['#C8102E','Rojo'],['#1F4E9C','Azul'],['#0A9B4E','Verde'],['#E0A800','Amarillo'],['#6B3FA0','Morado'],['#E06A1B','Naranja'],['#2B2F36','Negro'],['#0E8C9A','Turquesa']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const $ = id => document.getElementById(id);
  const admin = () => !!(window.miPerfil && window.miPerfil.es_admin);
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || '';
  // Misma norma que las partidas normales (en-vivo.js): solo apuntan los jugadores de ese partido y el administrador.
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const juegaEn = d => admin() || (!!yo() && d.a.concat(d.b).some(n => norm(n) === norm(yo())));
  const corto =n => { const w = String(n || '').trim().split(/\s+/); return w.length > 2 ? w.slice(0, 2).join(' ') : w.join(' '); };
  const primero = n => String(n || '').trim().split(/\s+/)[0] || '';
  const lado = l => l.length > 1 ? l.map(primero).join(' y ') : corto(l[0]);
  // Jugadores para montar una Ryder: los del grupo, y en Los Iscariotes también los de Cajapollos
  // (para poder mezclar a los dos grupos de amigos en una Ryder). Lo decide el servidor (jugadores_ryder()).
  let ryderJugadores = null; // null = aún no cargados; se usa FAVORITE_PLAYERS mientras tanto
  async function cargarJugadoresRyder(){
    try {
      const client = initSupabase(); if(!client) return;
      const { data, error } = await client.rpc('jugadores_ryder');
      if(error || !data) return;
      ryderJugadores = {};
      data.forEach(p => { ryderJugadores[p.name] = p.hcp == null ? null : Number(p.hcp); });
      if(vista === 'crear') pintar();
    } catch(e){ console.error('No se pudieron cargar los jugadores para la Ryder', e); }
  }
  const hcpDe = n => {
    if(ryderJugadores && Object.prototype.hasOwnProperty.call(ryderJugadores, n)) return ryderJugadores[n];
    const h = Number((typeof FAVORITE_HANDICAPS !== 'undefined' ? FAVORITE_HANDICAPS : {})[n]); return isNaN(h) ? null : h;
  };
  // Hándicap de federación para esta Ryder: lo escribe el administrador al crearla (no se guarda en la liga).
  // Si no lo ha escrito, se usa de momento el de la liga como referencia.
  const hcpFedDe = n => {
    const v = borrador && borrador.hcpFed && borrador.hcpFed[n];
    if(v != null && String(v).trim() !== ''){ const x = Number(String(v).replace(',', '.')); if(!isNaN(x)) return x; }
    return hcpDe(n);
  };
  const tieneFed = n => { const v = borrador && borrador.hcpFed && borrador.hcpFed[n]; return v != null && String(v).trim() !== '' && !isNaN(Number(String(v).replace(',', '.'))); };
  const coma = v => v == null ? '—' : String(v).replace('.', ',');
  const campoDe = id => { const l = typeof COURSES !== 'undefined' ? COURSES : []; return l.find(c => c.id === id) || l.find(c => c.id === 'hato-verde'); };
  const nombresGrupo = () => { const base = ryderJugadores ? Object.keys(ryderJugadores) : (typeof FAVORITE_PLAYERS !== 'undefined' ? FAVORITE_PLAYERS.slice() : []); const extra = borrador && borrador.deLista ? Object.keys(borrador.equipo || {}) : []; return Array.from(new Set(base.concat(extra))).sort((a, b) => a.localeCompare(b, 'es')); };
  const ordenHcp = (l, getHcp) => { const f = getHcp || hcpDe; return l.slice().sort((x, y) => (f(x) == null ? 99 : f(x)) - (f(y) == null ? 99 : f(y)) || x.localeCompare(y, 'es')); };
  function fechaLarga(iso){
    if(!iso) return '';
    const s = new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function hoyIso(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  let ryder = null;       // la Ryder que se está viendo
  let canal = null;
  let vista = 'marcador'; // 'marcador' | 'duelo' | 'crear' | 'info'
  let dueloClave = '', dueloIdx = -1, hoyoSel = 0, borr = {}, avisoOtro = ''; // golpes puestos en este móvil y todavía sin guardar, por partido y hoyo (no se pierden al cambiar de hoyo)
  let borrador = null;    // creando una Ryder nueva
  let ins = null, sinLeer = false, gestionando = false; // la inscripción de mi grupo, para la tarjeta de entrada
  let pasadas = [], pasada = null; // Ryders ya terminadas (todos sus partidos finalizados)

  // ---------- Base de datos ----------
  // Cada partido: { tipo, a:[nombres], b:[nombres], ha:[hcp], hb:[hcp], ga:[[golpes por hoyo] por bola], gb:[...] }
  function deFila(row){
    const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
    const meta = (mg.find(g => g && g.meta) || {}).meta || {};
    const eq = k => ((mg.find(g => g && g.equipo === k) || {}).players || []).slice();
    const duelos = mg.filter(g => g && g.duelo).map(g => ({ tipo: g.tipo || 'individual', a: (g.a || []).slice(), b: (g.b || []).slice(),
      ha: (g.ha || []).slice(), hb: (g.hb || []).slice(), fa: (g.fa || []).slice(), fb: (g.fb || []).slice(), cerrado: !!g.cerrado, cortado: !!g.cortado, noVino: g.noVino === 'a' || g.noVino === 'b' ? g.noVino : '', salida: Number(g.salida) === 10 ? 10 : 1, hora: g.hora || '',
      ga: (g.ga || []).map(x => (x || []).slice()), gb: (g.gb || []).map(x => (x || []).slice()) }));
    return { id: row.id, code: row.code, updatedAt: row.updated_at, meta, A: eq('A'), B: eq('B'), duelos };
  }
  function aGrupos(r){
    const v = () => ({ scores: {}, handicaps: [] });
    return [Object.assign({ meta: r.meta, players: [] }, v()),
      Object.assign({ equipo: 'A', players: r.A }, v()), Object.assign({ equipo: 'B', players: r.B }, v())]
      .concat(r.duelos.map(d => Object.assign({ duelo: true, tipo: d.tipo, a: d.a, b: d.b, ha: d.ha, hb: d.hb, fa: d.fa || [], fb: d.fb || [], ga: d.ga, gb: d.gb, cerrado: !!d.cerrado, cortado: !!d.cortado, noVino: d.noVino || '', salida: d.salida === 10 ? 10 : 1, hora: d.hora || '', players: d.a.concat(d.b) }, v())));
  }
  // ---------- Sin cobertura: copia de la Ryder en el móvil y golpes pendientes de enviar ----------
  const COPIA = 'acgolfRyderGuardada', PEND = 'acgolfRyderPendientes', ULTIMO = 'acgolfRyderUltimoDuelo';
  const leerL = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch(e){ return {}; } };
  const ponerL = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  function guardarCopia(fila){
    const todo = leerL(COPIA);
    todo[fila.code] = { t: Date.now(), g: miGrupo(), fila };
    Object.keys(todo).sort((a, b) => todo[b].t - todo[a].t).slice(2).forEach(k => delete todo[k]);
    ponerL(COPIA, todo);
  }
  const miGrupo = () => (window.miPerfil && window.miPerfil.grupo_id) || '';
  // Sin red, solo la copia de una Ryder del grupo en el que estás (cada grupo, sus competiciones)
  const ultimaCopia = () => Object.values(leerL(COPIA)).filter(x => x.g && x.g === miGrupo()).sort((a, b) => b.t - a.t)[0];
  const claveDuelo = d => d.a.join('|') + '|' + d.b.join('|');
  // Pone encima los golpes que este móvil aún no ha podido enviar
  function conPendientes(r){
    Object.values(leerL(PEND)[r.code] || {}).forEach(x => {
      const d = r.duelos.find(d => claveDuelo(d) === x.duelo); if(!d || d.cerrado) return;
      x.a.forEach((v, j) => { (d.ga[j] = d.ga[j] || [])[x.h] = v; });
      x.b.forEach((v, j) => { (d.gb[j] = d.gb[j] || [])[x.h] = v; });
    });
    return r;
  }
  function apuntar(d, h, a, b){
    const todo = leerL(PEND), c = ryder.code;
    (todo[c] = todo[c] || {})[claveDuelo(d) + ':' + h] = { duelo: claveDuelo(d), h, a, b, t: Date.now() };
    ponerL(PEND, todo);
    conPendientes(ryder);
  }
  const sinEnviar = d => Object.values(leerL(PEND)[ryder.code] || {}).filter(x => x.duelo === claveDuelo(d)).length;
  // Consulta con límite de tiempo, para no quedarse esperando sin red
  const conLimite = q => Promise.race([Promise.resolve(q), new Promise(ok => setTimeout(() => ok({ data: null, error: { message: 'tiempo de espera' } }), navigator.onLine === false ? 300 : 6000))])
    .catch(e => ({ data: null, error: e }));
  const COLS = 'id, code, round_name, match_groups, updated_at';
  async function traerUltima(){
    const client = initSupabase(); if(!client) return null;
    const { data, error } = await conLimite(client.from('rounds').select(COLS).eq('round_name', TAG).order('created_at', { ascending: false }).limit(1));
    if(error){ const x = ultimaCopia(); return x ? conPendientes(deFila(x.fila)) : null; }
    if(!data || !data.length) return null;
    guardarCopia(data[0]);
    return conPendientes(deFila(data[0]));
  }
  // Solo del servidor (para escribir nunca se usa la copia)
  async function traerRed(code){
    const client = initSupabase(); if(!client) return { error: true };
    const { data, error } = await conLimite(client.from('rounds').select(COLS).eq('code', code).maybeSingle());
    return { fila: data, error };
  }
  // Guarda en el servidor sin pisar lo de otro móvil. Devuelve true si se ha podido
  async function escribir(code, fn){
    const client = initSupabase(); if(!client) return false;
    for(let i = 0; i < 4; i++){
      const { fila, error: e1 } = await traerRed(code);
      if(e1 || !fila) return false;
      const fresca = deFila(fila);
      fn(fresca);
      const ahora = new Date().toISOString();
      const grupos = aGrupos(fresca);
      const { data, error } = await conLimite(client.from('rounds').update({ match_groups: grupos, updated_at: ahora })
        .eq('id', fresca.id).eq('updated_at', fresca.updatedAt).select('id'));
      if(error){ console.error(error); return false; }
      if(data && data.length){
        fresca.updatedAt = ahora;
        guardarCopia({ id: fresca.id, code, round_name: TAG, match_groups: grupos, updated_at: ahora });
        if(ryder && ryder.code === code) ryder = fresca;
        return true;
      }
    }
    return false;
  }
  let subiendo = null;
  function subir(){
    if(subiendo) return subiendo;
    subiendo = (async () => {
      for(let vuelta = 0; vuelta < 3; vuelta++){
        const todo = leerL(PEND), codes = Object.keys(todo);
        if(!codes.length || navigator.onLine === false) break;
        for(const code of codes){
          const enviados = {}, rechazados = [];
          Object.keys(todo[code]).forEach(k => { if(Date.now() - todo[code][k].t < 3 * 86400000) enviados[k] = todo[code][k]; });
          const ok = !Object.keys(enviados).length || await escribir(code, r => {
            rechazados.length = 0;
            Object.values(enviados).forEach(x => {
              const d = r.duelos.find(d => claveDuelo(d) === x.duelo); if(!d) return;
              if(d.cerrado){ rechazados.push(x.h + 1); return; }
              x.a.forEach((v, j) => { (d.ga[j] = d.ga[j] || [])[x.h] = v; });
              x.b.forEach((v, j) => { (d.gb[j] = d.gb[j] || [])[x.h] = v; });
            });
          });
          if(!ok) return;
          // se quitan solo los enviados que no han cambiado mientras tanto
          const ahora = leerL(PEND);
          Object.keys(todo[code]).forEach(k => { if(ahora[code] && JSON.stringify(ahora[code][k]) === JSON.stringify(todo[code][k])) delete ahora[code][k]; });
          if(ahora[code] && !Object.keys(ahora[code]).length) delete ahora[code];
          ponerL(PEND, ahora);
          if(rechazados.length) alert('El partido ya estaba finalizado: no se han enviado los golpes del hoyo ' + rechazados.join(', ') + '.');
        }
      }
    })().catch(e => console.error(e)).then(() => {
      subiendo = null;
      const ov = $('ryOverlay'); if(ov && !ov.hidden && ryder && (vista === 'duelo' || vista === 'marcador')) pintar();
    });
    return subiendo;
  }
  const subirSiHay = () => { if(Object.keys(leerL(PEND)).length) subir(); };
  window.addEventListener('online', () => setTimeout(subirSiHay, 1500));
  document.addEventListener('visibilitychange', () => { if(!document.hidden) subirSiHay(); });
  setTimeout(subirSiHay, 4000);
  setInterval(subirSiHay, 30000);
  // Para el botón «Sin cobertura · Seguir el partido» del Inicio
  window.acgolfRyderGuardada = () => { const u = leerL(ULTIMO); return u.code && leerL(COPIA)[u.code] ? u : null; };
  const terminada = r => !!(r.duelos && r.duelos.length && r.duelos.every(d => d.cerrado));
  async function traerTerminadas(){
    const client = initSupabase(); if(!client) return [];
    const { data, error } = await client.from('rounds').select('id, code, match_groups, updated_at').eq('round_name', TAG).order('created_at', { ascending: false }).limit(30);
    if(error || !data) return [];
    return data.map(deFila).filter(terminada);
  }
  async function traer(code){
    let { fila, error } = await traerRed(code);
    if(error) fila = (leerL(COPIA)[code] || {}).fila;
    else if(fila && fila.round_name === TAG) guardarCopia(fila);
    return fila ? conPendientes(deFila(fila)) : null;
  }
  // Cambia la Ryder (necesita cobertura)
  async function cambiar(fn){
    if(!ryder) return false;
    if(await escribir(ryder.code, fn)) return true;
    alert('No se pudo guardar. Revisa la conexión y vuelve a probar.');
    return false;
  }
  function vigilar(){
    const client = initSupabase(); if(!client || !ryder) return;
    if(canal){ try { client.removeChannel(canal); } catch(e){} }
    canal = client.channel('ryder-' + ryder.id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rounds', filter: 'id=eq.' + ryder.id }, p => {
        if(!p.new) return;
        ryder = conPendientes(deFila(p.new));
        if(!ventana().hidden && vista !== 'crear') pintar();
      }).subscribe();
  }

  // ---------- Cálculo de cada partido (match play con hándicap) ----------
  // «Bolas» de cada lado: individual y foursome, una; fourball, una por jugador.
  function bolas(d, k){
    const nom = d[k], hc = d['h' + k];
    if(d.tipo === 'fourball') return nom.map((n, i) => ({ nombre: primero(n), hcp: hc[i] }));
    if(d.tipo === 'foursome') return [{ nombre: lado(nom), hcp: hc }];
    return [{ nombre: corto(nom[0]), hcp: hc[0] }];
  }
  function golpesRecibidos(r, d){
    const campo = campoDe(r.meta.courseId);
    const n = campo.par.length;
    const hc = v => typeof hcpCampo === 'function' ? hcpCampo(v == null ? 0 : v, campo, BARRA) : Math.round(v || 0);
    // hándicap de juego de cada bola según la modalidad
    const juego = b => d.tipo === 'foursome' ? Math.round((b.hcp || []).reduce((s, v) => s + hc(v), 0) / 2)
      : d.tipo === 'fourball' ? (typeof hcpCampo === 'function' ? hcpCampo(b.hcp == null ? 0 : b.hcp, campo, BARRA, 0.9) : Math.round(hc(b.hcp) * 0.9)) : hc(b.hcp);
    const BA = bolas(d, 'a'), BB = bolas(d, 'b');
    BA.concat(BB).forEach(b => { b.juego = juego(b); });
    const minimo = Math.min.apply(null, BA.concat(BB).map(b => b.juego));
    BA.concat(BB).forEach(b => { b.recibe = b.juego - minimo; });
    // orden de dificultad de los hoyos de este campo (1 = el más difícil)
    const si = (campo.hcp || []).slice(0, n);
    const orden = si.map((v, i) => i).sort((x, y) => (si[x] || 99) - (si[y] || 99));
    const rango = []; orden.forEach((h, k) => { rango[h] = k + 1; });
    const enHoyo = (b, h) => b.recibe <= 0 ? 0 : Math.floor(b.recibe / n) + ((rango[h] || 99) <= b.recibe % n ? 1 : 0);
    return { campo, n, BA, BB, enHoyo };
  }
  const RECOGIDA = 12; // quien recoge la bola pone 12 y pierde el hoyo, aunque reciba golpes (Carlos, 25-dic-2026)
  function netoLado(g, B, golpes, h){
    let mejor = null, completo = true;
    B.forEach((b, i) => {
      const v = (golpes[i] || [])[h];
      if(v == null){ completo = false; return; }
      const net = v >= RECOGIDA ? Infinity : v - g.enHoyo(b, h);   // bola recogida: no puede ganar el hoyo
      if(mejor == null || net < mejor) mejor = net;
    });
    return completo ? mejor : null; // el hoyo cuenta cuando están anotadas todas las bolas del lado
  }
  // Los hoyos en el orden en que se juegan: saliendo por el 10 son 10…18 y luego 1…9 (norma de Carlos: cada grupo se cuenta por su hoyo de salida)
  const ordenDe = (d, n) => { const s = d.salida === 10 && n === 18 ? 9 : 0; return Array.from({ length: n }, (_, k) => (s + k) % n); };
  const salidaTxt = (d, hora) => (hora ? 'Sale a las ' + hora + ' por el hoyo ' : 'Sale por el hoyo ') + (d.salida === 10 ? 10 : 1);
  // Hoja de salidas (Carlos, 25-dic-2026): 4 jugadores por partida y, si no se cambia a mano, 10 minutos entre partidas en cada hoyo
  const sumaMin = (h, m) => { const x = /^(\d{1,2}):(\d{2})/.exec(h || ''); if(!x) return ''; const t = (+x[1] * 60 + +x[2] + m) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  function horario(r){
    const cuenta = { 1: { n: 0, g: 0 }, 10: { n: 0, g: 0 } };
    return r.duelos.map(d => {
      const s = d.salida === 10 ? 10 : 1, c = cuenta[s], j = d.a.length + d.b.length;
      if(c.n + j > 4){ c.g++; c.n = 0; }
      c.n += j;
      const hora = d.hora || sumaMin(r.meta.hora, 10 * c.g);
      return { hora, salida: s, clave: (hora || 'g' + c.g) + '|' + s };
    });
  }
  function partidas(r){
    const m = new Map();
    horario(r).forEach((x, i) => { if(!m.has(x.clave)) m.set(x.clave, { hora: x.hora, salida: x.salida, idx: [] }); m.get(x.clave).idx.push(i); });
    return Array.from(m.values()).sort((a, b) => a.hora.localeCompare(b.hora) || a.salida - b.salida);
  }
  // Número de partida, igual en la hoja de salidas y en la tarjeta del Inicio
  const numPartidaDe = (ps, p) => 1 + ps.filter(q => q.idx[0] < p.idx[0]).length;
  function salidaDe(r, i){ const ps = partidas(r), p = ps.find(q => q.idx.includes(i)); return p ? { num: numPartidaDe(ps, p), hora: p.hora, salida: p.salida } : null; }
  const jugadoresDe = i => ryder.duelos[i].a.concat(ryder.duelos[i].b);
  function pintarHoja(){
    const m = ryder.meta, body = $('ryBody');
    body.innerHTML = '<button type="button" class="ry-volver" id="ryVolver">‹ Marcador</button><div class="ry-tit">Hoja de salidas</div>'
      + '<p class="ry-p ry-centro">' + esc(fechaLarga(m.date)) + ' · ' + esc(campoDe(m.courseId).name) + '</p>'
      + partidas(ryder).map(p => {
          const num = numPartidaDe(partidas(ryder), p);
          const n = p.idx.reduce((t, i) => t + jugadoresDe(i).length, 0);
          return '<div class="ry-hs"><div class="ry-hs-t">Partida ' + num + ' · ' + (p.hora ? esc(p.hora) + ' · ' : '') + 'Hoyo ' + p.salida + '</div>'
            + p.idx.map(i => { const d = ryder.duelos[i]; return '<div class="ry-hs-f"><span style="--c:' + esc(m.colorA) + '">' + esc(lado(d.a)) + '</span><i>contra</i><span style="--c:' + esc(m.colorB) + '">' + esc(lado(d.b)) + '</span></div>'; }).join('')
            + (n > 4 && admin() ? '<div class="ry-hs-mal">Hay ' + n + ' jugadores a la misma hora y hoyo</div>' : '') + '</div>';
        }).join('');
    $('ryVolver').onclick = () => { vista = 'marcador'; pintar(); };
  }
  // Botones para elegir por dónde sale un partido
  const salidaBtns = (i, s, fijo) => '<div class="ry-salida"><span>Sale por el hoyo</span>' + [1, 10].map(h => '<button type="button" class="ry-sal' + ((s === 10 ? 10 : 1) === h ? ' sel' : '') + '" data-i="' + i + '" data-h="' + h + '"' + (fijo ? ' disabled' : '') + '>' + h + '</button>').join('') + '</div>';
  function estado(r, d){
    const g = golpesRecibidos(r, d);
    if(d.noVino){   // no se presentó y no había suplente: el punto es del otro equipo (Carlos, 26-dic-2026)
      const lider = d.noVino === 'a' ? 'B' : 'A';
      return { g, hoyos: [], jugados: 0, terminado: true, lider, grande: 'Sin jugar', pequeno: 'Final' };
    }
    let ventaja = 0, jugados = 0, ultimo = 0, fin = null;
    const hoyos = [];
    for(const h of ordenDe(d, g.n)){
      const na = netoLado(g, g.BA, d.ga, h), nb = netoLado(g, g.BB, d.gb, h);
      if(na == null || nb == null){ hoyos[h] = null; continue; }
      const gana = na < nb ? 'A' : nb < na ? 'B' : '=';
      hoyos[h] = gana;
      if(fin) continue;
      jugados++; ultimo = h + 1;
      ventaja += gana === 'A' ? 1 : gana === 'B' ? -1 : 0;
      const quedan = g.n - jugados;   // los que faltan por jugar, no según el número del hoyo
      if(Math.abs(ventaja) > quedan) fin = { ventaja, quedan };
    }
    if(!fin && (jugados === g.n || d.cortado)) fin = { ventaja, quedan: 0 };   // cortado: lluvia o abandono, gana quien va por delante
    const lider = ventaja > 0 ? 'A' : ventaja < 0 ? 'B' : null;
    if(fin){
      const v = Math.abs(fin.ventaja);
      return { g, hoyos, jugados, terminado: true, lider, grande: !lider ? 'Empate' : fin.quedan ? v + ' y ' + fin.quedan : v + ' arriba', pequeno: 'Final' };
    }
    if(!jugados) return { g, hoyos, jugados, terminado: false, lider: null, grande: '—', pequeno: 'Sin empezar' };
    return { g, hoyos, jugados, terminado: false, lider, grande: !lider ? 'Igualados' : Math.abs(ventaja) + ' arriba', pequeno: 'Tras el ' + ultimo };
  }
  function puntos(r){
    const p = { A: 0, B: 0, pa: 0, pb: 0 };
    r.duelos.forEach(d => {
      const e = estado(r, d);
      const sumar = (k1, k2) => { if(e.lider === 'A') p[k1] += 1; else if(e.lider === 'B') p[k2] += 1; else { p[k1] += .5; p[k2] += .5; } };
      if(e.terminado) sumar('A', 'B');
      sumar('pa', 'pb'); // previsto: si todo acabara como va ahora
    });
    return p;
  }
  const pts = v => { const e = Math.floor(v), m = v - e >= .5; return (e || !m ? String(e) : '') + (m ? '½' : ''); };
  const recibeTxt = g => {
    const l = g.BA.concat(g.BB).filter(b => b.recibe > 0);
    return l.length ? l.map(b => b.nombre + ' ' + b.recibe).join(' · ') : 'Sin golpes';
  };

  // ---------- Ventana ----------
  function ventana(){
    let ov = $('ryOverlay');
    if(!ov){
      ov = document.createElement('div');
      ov.id = 'ryOverlay'; ov.className = 'ry-ov'; ov.hidden = true;
      ov.innerHTML = '<button type="button" class="home-volver pantalla-volver" id="ryCerrar">‹ Volver al inicio</button><div class="ry-caja"><div id="ryBody"></div></div>';
      document.body.appendChild(ov);
      $('ryCerrar').onclick = cerrar;
    }
    return ov;
  }
  async function abrir(){
    const ov = ventana(); ov.hidden = false; document.body.classList.add('ry-abierta');
    vista = 'entrada';
    $('ryBody').innerHTML = '<div class="ry-cargando">Cargando…</div>';
    sinLeer = false; gestionando = false;
    try { ryder = await traerUltima(); } catch(e){ ryder = null; sinLeer = true; }
    try { pasadas = await traerTerminadas(); } catch(e){ pasadas = []; }
    try { ins = window.acgolfRyderIns && window.acgolfRyderIns.estadoEntrada ? await window.acgolfRyderIns.estadoEntrada() : null; } catch(e){ ins = null; sinLeer = true; }
    if(ryder) vigilar();
    pintar();
  }
  // Desde el Inicio: abre directamente el partido de la Ryder de este jugador
  async function abrirPartido(code, i){
    try { const f = await traer(code); const t4 = window.acgolfTarjeta4h; const dia = f && (f.meta.date || f.meta.fecha); if(t4 && dia && t4.cerrada(dia, f.meta.hora ? [f.meta.hora] : [])){ t4.aviso(dia, f.meta.hora ? [f.meta.hora] : []); return; } } catch(e){}
    const ov = ventana(); ov.hidden = false; document.body.classList.add('ry-abierta');
    $('ryBody').innerHTML = '<div class="ry-cargando">Cargando…</div>';
    try { ryder = await traer(code); } catch(e){ ryder = null; }
    if(!ryder){ vista = 'marcador'; pintar(); return; }
    // el enlace lleva un número de partido: si se han juntado partidos, se abre el tuyo
    let n = +i || 0; const mio = ryder.duelos.findIndex(d => d.a.includes(yo()) || d.b.includes(yo()));
    const en = ryder.duelos[n];
    if(mio >= 0 && !(en && (en.a.includes(yo()) || en.b.includes(yo())))) n = mio;
    vigilar(); abrirDuelo(Math.min(n, ryder.duelos.length - 1));
  }
  function cerrar(){ ventana().hidden = true; document.body.classList.remove('ry-abierta'); }
  function pintar(){
    if(vista === 'duelo' && ryder && dueloClave){
      let i = ryder.duelos.findIndex(d => claveDuelo(d) === dueloClave);
      if(i < 0){ const de = dueloClave.split('|'); i = ryder.duelos.findIndex(d => d.a.concat(d.b).some(n => de.indexOf(n) >= 0)); }   // suplente o partidos juntados
      if(i < 0){ vista = 'marcador'; dueloClave = ''; } else { dueloIdx = i; dueloClave = claveDuelo(ryder.duelos[i]); }
    }
    if(vista === 'crear') return pintarCrear();
    if(vista === 'editar' && ryder) return pintarEditar();
    if(vista === 'info') return pintarInfo();
    if(vista === 'hoja' && ryder) return pintarHoja();
    if(vista === 'historial') return pintarHistorial();
    if(vista === 'pasada' && pasada) return pintarPasada();
    if(vista === 'duelo' && ryder && ryder.duelos[dueloIdx]) return pintarDuelo();
    if(vista === 'entrada') return pintarEntrada();
    vista = 'marcador'; pintarMarcador();
  }

  // ---------- Marcador ----------
  const anteriores = () => pasadas.filter(x => !ryder || x.code !== ryder.code);
  function resultadoDe(r){
    const p = puntos(r), m = r.meta;
    return p.A > p.B ? 'ganó ' + m.nombreA : p.B > p.A ? 'ganó ' + m.nombreB : 'empate';
  }
  function pintarHistorial(){
    const l = anteriores();
    $('ryBody').innerHTML = '<button type="button" class="ry-volver" id="ryVolver">‹ Marcador</button><div class="ry-tit">Ryders anteriores</div>'
      + (l.length ? l.map((r, i) => { const m = r.meta, p = puntos(r);
          return '<button type="button" class="ry-hist" data-i="' + i + '"><small>' + esc((m.date ? fechaLarga(m.date) : 'Sin fecha') + ' · ' + campoDe(m.courseId).name) + '</small><b>' + esc(m.titulo || 'Ryder Cup') + '</b><span>' + esc(m.nombreA) + ' ' + pts(p.A) + ' – ' + pts(p.B) + ' ' + esc(m.nombreB) + ' · ' + esc(resultadoDe(r)) + '</span></button>'; }).join('')
        : '<p class="ry-p">Todavía no hay Ryders terminadas.</p>');
    $('ryVolver').onclick = () => { vista = 'marcador'; pintar(); };
    $('ryBody').querySelectorAll('.ry-hist').forEach(b => b.onclick = () => { pasada = l[+b.dataset.i]; vista = 'pasada'; pintar(); });
  }
  function pintarPasada(){
    const r = pasada, m = r.meta, p = puntos(r);
    let h = '<button type="button" class="ry-volver" id="ryVolver">‹ Ryders anteriores</button>'
      + '<div class="ry-cab" style="--ca:' + esc(m.colorA) + ';--cb:' + esc(m.colorB) + '"><div class="ry-cab-t">' + esc(m.titulo || 'Ryder Cup') + '<small>' + esc((m.date ? fechaLarga(m.date) : '') + ' · ' + campoDe(m.courseId).name) + '</small></div>'
      + '<div class="ry-pts"><div class="ry-eq a">' + esc(m.nombreA) + '</div><div class="ry-num a">' + pts(p.A) + '</div><div class="ry-num b">' + pts(p.B) + '</div><div class="ry-eq b">' + esc(m.nombreB) + '</div></div>'
      + '<div class="ry-meta">🏆 Final · ' + esc(resultadoDe(r)) + '</div></div><div class="ry-cerrada">🔒 Ryder terminada</div>';
    ORDEN_MODOS.forEach(t => {
      const idx = r.duelos.map((d, i) => i).filter(i => r.duelos[i].tipo === t); if(!idx.length) return;
      h += '<div class="ry-sesion">' + MODOS[t].nombre + '</div><div class="ry-lista">' + idx.map(i => {
        const d = r.duelos[i], e = estado(r, d), col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#3A3F46';
        const nom = l => l.map(n => '<span>' + esc(n) + '</span>').join('');
        return '<div class="ry-fila ry-solo"><span class="ry-j a" style="color:' + esc(m.colorA) + ';--c:' + esc(m.colorA) + '">' + nom(d.a) + '</span>'
          + '<span class="ry-est" style="background:' + esc(col) + '"><b>' + esc(e.grande) + '</b><small>' + esc(e.pequeno) + '</small></span>'
          + '<span class="ry-j b" style="color:' + esc(m.colorB) + ';--c:' + esc(m.colorB) + '">' + nom(d.b) + '</span></div>';
      }).join('') + '</div>';
    });
    $('ryBody').innerHTML = h;
    $('ryVolver').onclick = () => { vista = 'historial'; pintar(); };
  }
  // ---------- Entrada a la Ryder: una tarjeta según el momento y un solo botón rojo (Carlos, 28-dic-2026) ----------
  // La inscripción ya está «gastada» si de ella salió una Ryder (marcada o con los mismos equipos y día)
  const yaJugada = x => x.creada || [ryder].concat(pasadas).some(r => r && norm(r.meta.nombreA) === norm(x.nombreA) && norm(r.meta.nombreB) === norm(x.nombreB) && (!x.fecha || r.meta.date === x.fecha));
  const pasosHtml = n => '<div class="ry-pasos">' + ['Apuntarse', 'Elegir', 'Jugar'].map((t, i) => '<div class="' + (i < n ? 'hecho' : '') + (i === n - 1 ? ' ahora' : '') + '"><i></i><span>' + (i + 1) + '. ' + t + '</span></div>').join('') + '</div>';
  const grisHtml = l => '<div class="ry-gris">' + l.map(x => '<button type="button" id="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
  function pintarEntrada(){
    const body = $('ryBody'), API = window.acgolfRyderIns, x = ins && !yaJugada(ins) ? ins : null;
    const esAdmin = x ? x.admin : admin();
    const acabada = !!ryder && ryder.duelos.length > 0 && ryder.duelos.every(d => estado(ryder, d).terminado);
    const hecha = ryder && !(x && acabada) ? ryder : null;  // la Ryder con partidas (una inscripción nueva manda sobre una ya acabada)
    let tit = 'Todavía no hay Ryder', sub = '', pasos = '', texto = '', rojo = null, otro = null;
    const gris = [['ryInfo', 'Cómo se juega']];
    const ir = f => () => { cerrar(); if(API) f(); };
    if(hecha){
      const m = hecha.meta, p = puntos(hecha), golpes = hecha.duelos.some(d => d.cerrado || d.ga.concat(d.gb).some(l => (l || []).some(v => v != null)));
      tit = esc(m.titulo || 'Ryder Cup'); sub = esc([m.date ? fechaLarga(m.date) : '', campoDe(m.courseId).name].filter(Boolean).join(' · '));
      if(!acabada) pasos = pasosHtml(3);
      texto = acabada ? '🏆 Terminada: ' + esc(resultadoDe(hecha)) : golpes ? 'En juego: ' + esc(m.nombreA) + ' ' + (pts(p.A) || '0') + ' – ' + (pts(p.B) || '0') + ' ' + esc(m.nombreB) : 'Las partidas ya están hechas';
      rojo = [acabada ? 'Ver los resultados' : 'Entrar en la Ryder', () => { vista = 'marcador'; pintar(); const o = $('ryOverlay'); if(o) o.scrollTop = 0; }];
      if(x) gris.push(['ryLista', 'Inscripción nueva']);
    } else if(x){
      const verElec = ir(() => API.abrirEleccion(x.code)), verIns = ir(() => API.abrirCodigo(x.code));
      tit = esc(x.titulo); sub = esc([x.fechaTxt, x.campo].filter(Boolean).join(' · '));
      pasos = pasosHtml(x.cerrada || x.elec !== 'no' ? 2 : 1);
      const estoy = x.miEquipo ? '✓ Estás en el ' + esc(x.miEquipo) : '';
      if(!x.cerrada){
        texto = (estoy ? estoy + '<br>' : '') + 'Apuntados: ' + esc(x.nombreA) + ' ' + x.nA + ' · ' + esc(x.nombreB) + ' ' + x.nB;
        if(!x.miEquipo) rojo = ['Apuntarme', verIns];
        else if(x.faltaHcp) rojo = ['Enviar mi hándicap', verIns];
        else if(x.faltanNormas) rojo = ['Leer las normas y elegir', ir(() => API.abrirNormas(x.code))];
      } else if(x.elec === 'no'){
        texto = (estoy || 'La lista está cerrada.') + '<br>' + (x.miEquipo || x.admin ? 'Faltan las partidas' : 'Habla con el organizador.');
        if(x.admin) rojo = ['Empezar la elección', verElec];
        else if(x.capitan) otro = ['Ver la elección', verElec];
      } else if(x.elec === 'turno'){
        texto = (estoy ? estoy + '<br>' : '') + 'Los capitanes están eligiendo las partidas';
        if(x.meToca) rojo = ['Elegir jugador', verElec];
        else if(x.admin) rojo = ['Seguir la elección', verElec];
        else if(x.capitan) otro = ['Ver la elección', verElec];
      } else {
        texto = (estoy ? estoy + '<br>' : '') + 'Las partidas ya están elegidas';
        if(x.admin) rojo = ['Crear las partidas', verElec];
        else if(x.capitan) otro = ['Ver la elección', verElec];
      }
      gris.push(['ryLista', 'Ver apuntados']);
      if(x.admin) gris.push(['ryGestionar', 'Gestionar']);
    } else if(sinLeer){
      tit = 'No se pudo cargar'; texto = 'Revisa la cobertura y vuelve a probar.'; otro = ['Volver a probar', abrir];
    } else {
      texto = esAdmin ? 'Dos equipos frente a frente.' : 'La organiza el administrador de tu grupo.';
      if(esAdmin){ rojo = ['Organizar una Ryder', ir(() => API.nueva())]; gris.push(['ryMas', 'Más opciones']); }
    }
    if(anteriores().length) gris.push(['ryHist', 'Ryders anteriores']);
    body.innerHTML = '<div class="ry-tit">Ryder Cup</div><div class="ry-entrada"><h2>' + tit + '</h2>' + (sub ? '<p class="ry-e-sub">' + sub + '</p>' : '') + pasos + '<p class="ry-e-txt">' + texto + '</p>'
      + (rojo ? '<button type="button" class="ry-btn ry-rojo" id="ryAccion">' + rojo[0] + '</button>' : '')
      + (otro ? '<button type="button" class="ry-btn ry-sec" id="ryOtro">' + otro[0] + '</button>' : '') + '</div>'
      + ((x || hecha) && esAdmin ? '<button type="button" class="ry-btn ry-sec" id="ryOtra">Crear una Ryder</button>' : '')
      + grisHtml(gris)
      + (!x && !hecha && esAdmin ? '<div id="ryMasCaja" hidden><button type="button" class="ry-btn ry-sec" id="ryNueva">Crear sin inscripción, eligiendo jugadores</button></div>' : '');
    if(rojo) $('ryAccion').onclick = rojo[1];
    if(otro) $('ryOtro').onclick = otro[1];
    if($('ryOtra')) $('ryOtra').onclick = async () => {
      // Con una en marcha se avisa: la pantalla pasaría a enseñar la nueva
      if(!acabada && !(await (window.acgolfConfirmar || confirm)('Ya hay una Ryder en marcha. Si creas otra, esta pantalla enseñará la nueva. ¿Seguimos?'))) return;
      cerrar(); if(API) API.nueva(true);
    };
    if($('ryLista')) $('ryLista').onclick = ir(() => API.abrirCodigo(x.code));
    if($('ryGestionar')) $('ryGestionar').onclick = ir(async () => { await API.abrirCodigo(x.code); const a = document.querySelector('#riOverlay .ri-adm'); if(a) a.scrollIntoView(); });
    if($('ryMas')) $('ryMas').onclick = () => { $('ryMasCaja').hidden = !$('ryMasCaja').hidden; };
    if($('ryNueva')) $('ryNueva').onclick = empezarCrear;
    if($('ryHist')) $('ryHist').onclick = () => { vista = 'historial'; pintar(); };
    $('ryInfo').onclick = verInfo;
  }

  function pintarMarcador(){
    const body = $('ryBody');
    if(!ryder) return pintarEntrada();
    const m = ryder.meta, p = puntos(ryder), total = ryder.duelos.length;
    const paraGanar = total / 2 + .5;
    const ganado = p.A >= paraGanar ? 'A' : p.B >= paraGanar ? 'B' : (total && p.A + p.B === total && p.A === p.B ? '=' : null);
    const mio = ryder.duelos.findIndex(d => d.a.includes(yo()) || d.b.includes(yo()));
    let h = '<button type="button" class="ry-volver" id="ryEnt">‹ Ryder Cup</button><div class="ry-cab" style="--ca:' + esc(m.colorA) + ';--cb:' + esc(m.colorB) + '">'
      + '<div class="ry-cab-t">' + esc(m.titulo || 'Ryder Cup') + '<small>' + esc(fechaLarga(m.date)) + (m.hora ? ' · ' + esc(m.hora) : '') + ' · ' + esc(campoDe(m.courseId).name) + '</small></div>'
      + '<div class="ry-pts"><div class="ry-eq a">' + esc(m.nombreA) + '</div><div class="ry-num a">' + pts(p.A) + '</div><div class="ry-num b">' + pts(p.B) + '</div><div class="ry-eq b">' + esc(m.nombreB) + '</div></div>'
      + '<div class="ry-prev"><span>' + pts(p.pa) + '</span> Previsto <span>' + pts(p.pb) + '</span></div>'
      + '<div class="ry-meta">' + (ganado === 'A' ? '🏆 ¡Ganan los ' + esc(m.nombreA) + '!' : ganado === 'B' ? '🏆 ¡Ganan los ' + esc(m.nombreB) + '!' : ganado === '=' ? 'Empate final' : 'Para ganar: ' + pts(paraGanar) + ' puntos de ' + total) + '</div></div>';
    if(!ganado) h += pasosHtml(3);
    if(mio >= 0 && !ryder.duelos[mio].cerrado) h += '<button type="button" class="ry-btn ry-rojo" id="ryMio">Anotar mi partido</button>';
    const hor = horario(ryder);
    if(ryder.duelos.length) h += '<button type="button" class="ry-btn ghost" id="ryHoja">Hoja de salidas</button>';
    if(ryder.duelos.length && !ganado && (admin() || soyCapitan())) h += '<button type="button" class="ry-btn ghost" id="ryImp">⚠ Imprevistos</button>';
    ORDEN_MODOS.forEach(t => {
      const idx = ryder.duelos.map((d, i) => i).filter(i => ryder.duelos[i].tipo === t);
      if(!idx.length) return;
      h += '<div class="ry-sesion">' + MODOS[t].nombre + '<small>' + MODOS[t].explica + '</small></div><div class="ry-lista">' + idx.map(i => {
        const d = ryder.duelos[i], e = estado(ryder, d);
        const col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#3A3F46';
        const nomes = (l, hs, fs) => l.map((n, k) => esc(corto(n)) + '<small>HCP ' + (fs && fs[k] ? 'Fed ' : '') + coma(hs[k]) + '</small>').join('');
        return '<button type="button" class="ry-fila' + (i === mio ? ' mio' : '') + '" data-i="' + i + '">'
          + '<span class="ry-j a" style="color:' + esc(m.colorA) + ';--c:' + esc(m.colorA) + '">' + nomes(d.a, d.ha, d.fa) + '</span>'
          + '<span class="ry-est" style="background:' + esc(col) + '"><b>' + esc(e.grande) + '</b><small>' + esc(e.pequeno) + '</small></span>'
          + '<span class="ry-j b" style="color:' + esc(m.colorB) + ';--c:' + esc(m.colorB) + '">' + nomes(d.b, d.hb, d.fb) + '</span>'
          + '<span class="ry-rec">' + salidaTxt(d, hor[i].hora) + ' · Golpes: ' + esc(recibeTxt(e.g)) + ' · ' + (d.cerrado ? '🔒 finalizado' : 'toca para anotar') + '</span></button>';
      }).join('') + '</div>';
    });
    if(ryder.duelos.length){
      h += '<div class="ry-sesion">Resumen de puntos<small>Cada partido, con el punto (o el medio punto) que da a su equipo</small></div><div class="ry-resumen-puntos">'
        + ryder.duelos.map(d => {
            const e = estado(ryder, d);
            const ptsTxt = !e.terminado ? esc(e.pequeno)
              : e.lider === 'A' ? pts(1) + ' – ' + pts(0) : e.lider === 'B' ? pts(0) + ' – ' + pts(1) : pts(.5) + ' – ' + pts(.5);
            const col = !e.terminado ? '#3A3F46' : e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#6B7280';
            return '<div class="ry-rp-fila"><span class="ry-rp-nom"><b style="color:' + esc(m.colorA) + ';--c:' + esc(m.colorA) + '">' + esc(lado(d.a)) + '</b> – <b style="color:' + esc(m.colorB) + ';--c:' + esc(m.colorB) + '">' + esc(lado(d.b)) + '</b></span>'
              + '<span class="ry-rp-pts" style="background:' + esc(col) + '">' + ptsTxt + '</span></div>';
          }).join('') + '</div>';
    }
    const gris = [['ryInfo', 'Cómo se juega']];
    if(anteriores().length) gris.push(['ryHist', 'Ryders anteriores']);
    if(ins && !yaJugada(ins)) gris.push(['ryLista', 'Inscripción nueva']);
    if(admin()) gris.push(['ryGestionar', 'Gestionar']);
    h += grisHtml(gris) + '<div class="ry-acc">'
      + (admin() ? '<div id="ryGestion"' + (gestionando ? '' : ' hidden') + '>' + (ryder.duelos.length ? '<button type="button" class="ry-btn ghost" id="ryCorreo">Enviar los partidos por correo</button>' : '')
        + '<button type="button" class="ry-btn ghost" id="ryEditar">Editar día, hora y campo</button><button type="button" class="ry-btn ghost" id="ryNueva">Crear otra Ryder</button>'
        + '<button type="button" class="ry-btn borrar" id="ryBorrar">Borrar esta Ryder</button></div>' : '')
      + '<p class="ry-nota">Ganar un partido = 1 punto · Empatarlo = ½ punto para cada equipo. «Previsto» es cómo quedaría si todo acabara como va ahora. Hándicap: individuales al 100 %, fourball al 90 % y foursome la mitad de la suma de la pareja.</p></div>';
    body.innerHTML = h;
    $('ryEnt').onclick = () => { vista = 'entrada'; pintar(); $('ryOverlay').scrollTop = 0; };
    body.querySelectorAll('.ry-fila').forEach(b => b.onclick = () => abrirDuelo(+b.dataset.i));
    if($('ryMio')) $('ryMio').onclick = () => abrirDuelo(mio);
    if($('ryLista')) $('ryLista').onclick = () => { cerrar(); if(window.acgolfRyderIns) window.acgolfRyderIns.abrir(); };
    if($('ryNueva')) $('ryNueva').onclick = empezarCrear;
    if($('ryEditar')) $('ryEditar').onclick = () => { vista = 'editar'; pintar(); };
    if($('ryBorrar')) $('ryBorrar').onclick = borrar;
    if($('ryCorreo')) $('ryCorreo').onclick = enviarPartidos;
    if($('ryImp')) $('ryImp').onclick = imprevistos;
    if($('ryHoja')) $('ryHoja').onclick = () => { vista = 'hoja'; pintar(); const ov = $('ryOverlay'); if(ov) ov.scrollTop = 0; };
    if($('ryInfo')) $('ryInfo').onclick = verInfo;
    if($('ryHist')) $('ryHist').onclick = () => { vista = 'historial'; pintar(); };
    if($('ryGestionar')) $('ryGestionar').onclick = () => { gestionando = !gestionando; $('ryGestion').hidden = !gestionando; if(gestionando) $('ryGestion').scrollIntoView({ block: 'nearest' }); };
  }

  // ---------- Cómo se juega (información completa) ----------
  // Editar día, hora y campo de la Ryder ya creada (solo el administrador). Los partidos y los jugadores no se tocan.
  function pintarEditar(){
    const m = ryder.meta, body = $('ryBody'), horas = horario(ryder);
    body.innerHTML = '<button type="button" class="ry-volver" id="ryVolver">‹ Volver</button><div class="ry-tit">Editar la Ryder</div>'
      + '<div class="ry-dos"><label class="ry-lbl">Día<input type="date" id="ryFecha" value="' + esc(m.date || '') + '"></label>'
      + '<label class="ry-lbl">1ª salida<input type="time" id="ryHora" value="' + esc(m.hora || '') + '"></label></div>'
      + '<label class="ry-lbl">Campo<select id="ryCampo">' + (typeof COURSES !== 'undefined' ? COURSES : []).filter(c => c.id === 'hato-verde' || c.id === 'zaudin' || c.id === m.courseId).map(c => '<option value="' + esc(c.id) + '"' + (c.id === m.courseId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>'
      + '<div class="ry-sub">Hora y hoyo de cada partido</div>'
      + ryder.duelos.map((d, i) => { const jugado = d.ga.concat(d.gb).some(l => l.some(v => v != null)); return '<div class="ry-sal-fila"><b>' + esc(lado(d.a)) + ' – ' + esc(lado(d.b)) + (jugado ? '<small>Ya tiene golpes: no se cambia</small>' : '') + '</b><label class="ry-lbl">Hora<input type="time" class="ry-hp" data-i="' + i + '" value="' + esc(horas[i].hora) + '"></label>' + salidaBtns(i, d.salida, jugado) + '</div>'; }).join('')
      + '<p class="ry-p">Los partidos y los jugadores no se tocan. Los golpes de ventaja se calculan con el campo nuevo.</p>'
      + '<div class="ry-msg" id="ryMsg"></div><button type="button" class="ry-btn" id="rySigEd">Guardar</button>';
    $('ryVolver').onclick = () => { vista = 'marcador'; pintar(); };
    const salidas = ryder.duelos.map(d => d.salida), claves = ryder.duelos.map(claveDuelo);
    body.querySelectorAll('.ry-sal').forEach(x => x.onclick = () => {
      salidas[+x.dataset.i] = +x.dataset.h;
      x.parentNode.querySelectorAll('.ry-sal').forEach(o => o.classList.toggle('sel', o === x));
    });
    $('rySigEd').onclick = async ev => {
      const f = $('ryFecha').value, h = $('ryHora').value || '', c = $('ryCampo').value;
      if(!f){ $('ryMsg').textContent = 'Elige el día.'; return; }
      const btn = ev.target; btn.disabled = true; btn.textContent = 'Guardando…';
      const nuevas = {}; body.querySelectorAll('.ry-hp').forEach(x => { const i = +x.dataset.i; if(x.value !== horas[i].hora) nuevas[i] = x.value; });
      const ok = await cambiar(x => { x.meta = Object.assign({}, x.meta, { date: f, hora: h, courseId: c });
        x.duelos.forEach(d => { const i = claves.indexOf(claveDuelo(d)); if(i in nuevas) d.hora = nuevas[i]; if(i >= 0 && !d.ga.concat(d.gb).some(l => l.some(v => v != null))) d.salida = salidas[i]; }); });
      if(ok){ try { const cl = initSupabase(); if(cl) await cl.from('rounds').update({ course_name: campoDe(c).name }).eq('id', ryder.id); } catch(e){} vista = 'marcador'; pintar(); }
      else { btn.disabled = false; btn.textContent = 'Guardar'; }
    };
  }
  function verInfo(){ vista = 'info'; pintar(); const ov = $('ryOverlay'); if(ov) ov.scrollTop = 0; }
  function pintarInfo(){
    const sec = (t, html) => '<details class="ry-det"><summary>' + t + '</summary><div class="ry-det-c">' + html + '</div></details>';
    $('ryBody').innerHTML = '<button type="button" class="ry-volver" id="ryVolver">‹ ' + (ryder ? 'Marcador' : 'Atrás') + '</button>'
      + '<div class="ry-tit">Cómo se juega la Ryder</div>'
      + '<p class="ry-p">Toca cada apartado para abrirlo.</p>'
      + sec('Qué es y cómo se gana',
          '<p>Dos equipos se enfrentan en varios partidos. Cada partido es un duelo: un jugador o una pareja de cada equipo.</p>'
        + '<ul><li><b>Ganar un partido</b> da <b>1 punto</b> a su equipo.</li><li><b>Empatar</b> da <b>½ punto</b> a cada equipo.</li><li>Gana la Ryder el equipo que suma <b>más de la mitad</b> de los puntos en juego. La app te dice arriba cuántos hacen falta.</li></ul>'
        + '<p>«<b>Previsto</b>» es cómo acabaría si todos los partidos terminaran como van ahora mismo.</p>')
      + sec('Match play: se juega hoyo a hoyo',
          '<p>No se suman los golpes de toda la vuelta: <b>cada hoyo es una pequeña batalla</b>.</p>'
        + '<ul><li>Gana el hoyo quien lo termina en <b>menos golpes netos</b> (descontando los golpes de hándicap que recibe en ese hoyo).</li><li>Si hacen los mismos, el hoyo queda <b>empatado</b> y nadie suma.</li>'
        + '<li>«<b>2 arriba</b>» quiere decir que un lado lleva dos hoyos ganados más que el otro. «<b>Igualados</b>», que van empatados.</li>'
        + '<li>El partido <b>acaba antes</b> cuando uno lleva más hoyos de ventaja que hoyos quedan: por ejemplo, «<b>3 y 2</b>» es que ganó con 3 de ventaja y quedaban 2 hoyos.</li>'
        + '<li>Si tras el 18 siguen igualados, el partido es <b>empate</b> (½ punto para cada equipo).</li></ul>'
        + '<p><b>Dar por buenos golpes o hoyos.</b> En match play puedes concederle al rival un golpe (por ejemplo, un putt cortito), un hoyo o incluso el partido. Lo concedido no se puede retirar.</p>')
      + sec('Foursome: una bola por pareja, golpes alternos',
          '<ul><li>Cada pareja juega <b>una sola bola</b> y los dos compañeros <b>se van turnando</b> los golpes hasta meterla.</li>'
        + '<li><b>Quién sale en cada hoyo:</b> antes de empezar, la pareja decide quién da la salida en los <b>hoyos impares</b> (1, 3, 5…) y el otro la da en los <b>pares</b> (2, 4, 6…). Así durante todo el partido, aunque el hoyo anterior lo terminara cualquiera.</li>'
        + '<li>Después de la salida, se sigue alternando: si salió Pepe, el segundo golpe lo da Juan, el tercero Pepe…</li>'
        + '<li>Los golpes de castigo <b>no cambian el turno</b>.</li>'
        + '<li>En la app se apunta <b>un número por pareja</b>: los golpes que ha necesitado la bola.</li>'
        + '<li>Hándicap: la <b>mitad de la suma</b> de los hándicaps de la pareja.</li></ul>')
      + sec('Fourball: cada uno su bola, cuenta la mejor',
          '<ul><li>Los cuatro juegan <b>su propia bola</b> todo el hoyo.</li><li>En cada hoyo cuenta el <b>mejor resultado neto</b> de cada pareja, y ese es el que se compara con el mejor de la otra pareja.</li>'
        + '<li>Dentro de la pareja podéis jugar en el orden que más os convenga.</li>'
        + '<li>Si un jugador ya no puede mejorar lo de su compañero, puede <b>levantar la bola</b> para no perder tiempo.</li>'
        + '<li>En la app se apuntan <b>los golpes de los cuatro</b>; la app elige sola la mejor de cada pareja.</li>'
        + '<li>Hándicap: el <b>90 %</b> del de cada jugador.</li></ul>')
      + sec('Individuales: uno contra uno',
          '<ul><li>Un jugador de cada equipo, cada uno con su bola, hoyo a hoyo.</li><li>En la app se apuntan los golpes de los dos.</li><li>Hándicap: el <b>100 %</b> de la diferencia.</li></ul>')
      + sec('Quién sale primero en el tee',
          '<ul><li><b>Hoyo 1:</b> se sortea (por ejemplo, con una moneda) qué lado sale primero.</li>'
        + '<li><b>Desde el hoyo 2:</b> sale primero <b>el lado que ganó el hoyo anterior</b> (se dice que «tiene el honor»).</li>'
        + '<li>Si el hoyo anterior quedó <b>empatado</b>, sale primero el mismo lado que salió primero en ese hoyo.</li>'
        + '<li>En <b>foursome</b>, del lado que tiene el honor sale el compañero al que le toca ese hoyo (impares o pares).</li>'
        + '<li><b>Después de la salida</b> juega primero la bola que está <b>más lejos</b> del hoyo.</li>'
        + '<li>Si alguien juega cuando no le tocaba, no hay castigo, pero el rival puede pedirle que <b>repita ese golpe</b> en su turno.</li></ul>')
      + sec('Los golpes de hándicap',
          '<ul><li>En cada partido, quien tiene el hándicap de juego <b>más bajo juega sin golpes</b>. Los demás reciben la diferencia.</li>'
        + '<li>Esos golpes se reciben en los <b>hoyos más difíciles</b> del campo (los de dificultad 1, 2, 3…). Si recibes 5 golpes, los recibes en los hoyos de dificultad 1 a 5.</li>'
        + '<li>No hay que calcular nada: al anotar cada hoyo, la app avisa de <b>quién recibe golpe</b> en ese hoyo y cuenta el resultado neto sola.</li></ul>')
      + sec('Cómo se anota en la app',
          '<ul><li>Toca tu partido en el marcador (o «Anotar mi partido»).</li><li>Toca el <b>+</b> de cada jugador y elige sus golpes. Si recoge la bola, pon <b>12</b>: pierde el hoyo.</li>'
        + '<li>Pulsa «<b>Guardar y siguiente</b>». El botón no funciona hasta que estén todos los golpes.</li><li>Lo puede anotar cualquiera de los jugadores del partido; el marcador se actualiza en todos los móviles.</li>'
        + '<li>Si te equivocas, vuelve a ese hoyo y cámbialo, o pulsa «Borrar este hoyo».</li></ul>')
      + '<button type="button" class="ry-btn" id="ryInfoVolver">' + (ryder ? 'Volver al marcador' : 'Volver') + '</button>';
    const volver = () => { vista = 'marcador'; pintar(); };
    $('ryVolver').onclick = volver; $('ryInfoVolver').onclick = volver;
  }

  // ---------- Aviso al crear la Ryder: al móvil y por correo a todos los jugadores apuntados ----------
  function avisoCreacion(texto){
    const d = document.createElement('div');
    d.textContent = texto; d.className = 'ry-toast';
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:24px;z-index:9999;background:#16191D;color:#F2F4F5;padding:14px 16px;border-radius:14px;font-size:16px;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.4);border:1px solid rgba(198,242,78,.4)';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 4500);
  }
  async function avisarRyderCreada(code){
    if(window.acgolfAvisosMovil) window.acgolfAvisosMovil.partidaNueva(code).then(n => { if(n) avisoCreacion('📳 Avisados en el móvil ' + n + (n === 1 ? ' compañero' : ' compañeros')); });
    // El correo ya no sale solo al crearla: el administrador lo manda con el botón «Enviar los partidos por correo»
    // (correo propio de la Ryder, con el rival y los golpes de cada jugador). Así no llegan dos correos.
  }

  // ---------- Correo a cada jugador con SU partido (botón del administrador) ----------
  async function errorDe(error){
    try { const c = error && error.context; if(c && typeof c.json === 'function'){ const j = await c.json(); if(j && j.error) return j.error; } } catch(e){}
    return (error && error.message) || 'No se pudo.';
  }
  async function enviarPartidos(ev){
    if(!ryder || !ryder.duelos.length) return;
    const btn = ev && ev.currentTarget; if(btn && btn.disabled) return;
    const client = initSupabase(); if(!client || !client.functions) return;
    // Golpes que recibe cada uno: se calculan aquí con la misma cuenta del marcador (solo individuales)
    const hor = horario(ryder);
    const numeros = ryder.duelos.map((d, i) => {
      const base = { hora: hor[i].hora, salida: hor[i].salida, con: hor.map((x, k) => k !== i && x.clave === hor[i].clave ? lado(ryder.duelos[k].a) + ' contra ' + lado(ryder.duelos[k].b) : '').filter(Boolean).join(' · ') };
      if(d.tipo !== 'individual') return base;
      try { const g = golpesRecibidos(ryder, d); return Object.assign(base, { ja: g.BA[0].juego, jb: g.BB[0].juego, ra: g.BA[0].recibe, rb: g.BB[0].recibe }); } catch(e){ return base; }
    });
    if(btn){ btn.disabled = true; btn.textContent = 'Comprobando…'; }
    const volver = () => { if(btn){ btn.disabled = false; btn.textContent = 'Enviar los partidos por correo'; } };
    try {
      // 1.º se cuenta a quién iría (no se manda nada)
      const prev = await client.functions.invoke('avisar-ryder', { body: { code: ryder.code, numeros, simular: true } });
      if(prev.error){ avisoCreacion(await errorDe(prev.error)); return volver(); }
      const p = prev.data || {}, sin = p.sin || [];
      if(!p.total){ avisoCreacion('Ningún jugador puede recibir el correo todavía.'); return volver(); }
      const lista = sin.length ? '\n\nNo lo recibirán (' + sin.length + '):\n' + sin.map(x => '• ' + x.nombre + ' — ' + x.motivo).join('\n') : '';
      const texto = '¿Enviar los partidos por correo?\n\nSe manda un correo a ' + p.total + (p.total === 1 ? ' jugador' : ' jugadores') + '. Cada uno recibe solo su partido, con su rival y los golpes.' + lista;
      const si = window.acgolfConfirmar ? await window.acgolfConfirmar(texto) : await acgolfConfirmar(texto);
      if(!si) return volver();
      if(btn) btn.textContent = 'Enviando…';
      const r = await client.functions.invoke('avisar-ryder', { body: { code: ryder.code, numeros, simular: false } });
      if(r.error){ avisoCreacion(await errorDe(r.error)); return volver(); }
      const d = r.data || {};
      avisoCreacion('✉️ Enviado a ' + d.enviados + (d.enviados === 1 ? ' jugador' : ' jugadores') + (d.fallos && d.fallos.length ? ' · fallaron: ' + d.fallos.join(', ') : ''));
      if(btn){ btn.disabled = false; btn.textContent = 'Enviar otra vez'; }
    } catch(e){ console.error('No se pudo mandar el correo de la Ryder', e); avisoCreacion('No se pudo enviar. Revisa la conexión.'); volver(); }
  }

  async function borrar(){
    if(!ryder || !await acgolfConfirmar('¿Borrar esta Ryder?\nDesaparece para todos y no se puede deshacer.')) return;
    const res = typeof deleteSharedRound === 'function' ? await deleteSharedRound(ryder.code) : { ok: false };
    if(!res || !res.ok){ alert((res && res.msg) || 'No se pudo borrar.'); return; }
    const client = initSupabase();
    if(canal && client){ try { client.removeChannel(canal); } catch(e){} canal = null; }
    ryder = await traerUltima(); if(ryder) vigilar();
    pintar();
  }

  // ---------- Anotar un partido hoyo a hoyo ----------
  // Hora de apertura si todavía no se puede apuntar (norma de las 4 horas; el administrador no tiene candado)
  function sinAbrir(){
    const t4 = window.acgolfTarjeta4h, m = ryder.meta, dia = m.date || m.fecha, horas = m.hora ? [m.hora] : [];
    if(!t4 || !dia || !t4.cerrada(dia, horas)) return '';
    const a = t4.apertura(dia, horas);   // días antes se dice también el día: «el domingo 3 a las 5:00»
    return a.conHora && a.dia.toDateString() !== new Date().toDateString() ? 'el ' + ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][a.dia.getDay()] + ' ' + a.dia.getDate() + ' ' + t4.texto(dia, horas) : t4.texto(dia, horas);
  }
  function abrirDuelo(i){
    if(!ryder || !ryder.duelos[i]) return;
    dueloIdx = i; dueloClave = claveDuelo(ryder.duelos[i]); vista = 'duelo';
    if(juegaEn(ryder.duelos[i]) && !ryder.duelos[i].cerrado) ponerL(ULTIMO, { code: ryder.code, i, t: Date.now() });
    const d = ryder.duelos[i], n = campoDe(ryder.meta.courseId).par.length;
    const hecho = h => [d.ga, d.gb].every((G, k) => bolas(d, k ? 'b' : 'a').every((b, j) => (G[j] || [])[h] != null));
    const ord = ordenDe(d, n); hoyoSel = ord.find(h => !hecho(h)) ?? ord[n - 1];
    pintar(); ponerCapitanes();
  }
  function pintarDuelo(){
    const m = ryder.meta, d = ryder.duelos[dueloIdx], e = estado(ryder, d), g = e.g;
    const par = g.campo.par[hoyoSel];
    const cerrado = !!d.cerrado, abre = sinAbrir();   // antes de las 4 horas se mira, pero no se apunta (Carlos, 26-dic-2026)
    const puedo = juegaEn(d) && !cerrado && !abre;   // quien no juega este partido solo mira: sin «+» ni «Guardar»
    const guardado = (k, j) => ((k === 'a' ? d.ga : d.gb)[j] || [])[hoyoSel] ?? null;
    const hueco = (k, j) => [ryder.code, dueloIdx, hoyoSel, k, j].join(':');
    const aqui = [ryder.code, dueloIdx, hoyoSel].join(':');   // otro móvil ha cambiado un golpe que aquí estaba a medias: manda lo suyo y se avisa
    const valor = (k, j) => {
      const x = borr[hueco(k, j)], g0 = guardado(k, j);
      if(x && x.base !== g0){ if(x.v !== g0) avisoOtro = aqui; delete borr[hueco(k, j)]; return g0; }
      return x ? x.v : g0;
    };
    const cuentas = { a: g.BA.map((b, j) => valor('a', j)), b: g.BB.map((b, j) => valor('b', j)) };
    const col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#3A3F46';
    const recibenAqui = g.BA.concat(g.BB).map(b => [b.nombre, g.enHoyo(b, hoyoSel)]).filter(x => x[1] > 0);
    const recTxt = recibenAqui.length ? recibenAqui.map(x => x[0] + ' recibe ' + (x[1] === 1 ? '1 golpe' : x[1] + ' golpes')).join(' · ') : 'Nadie recibe golpe en este hoyo';
    const fila = (k, j, b, color) => {
      const v = cuentas[k][j], rec = g.enHoyo(b, hoyoSel);
      const nombre = d.tipo === 'foursome' ? d[k].join(' y ') : d[k][j];
      const dif = v == null || v >= RECOGIDA ? null : v - rec - par;
      const rt = v == null ? '—' : dif == null ? '✕' : dif === 0 ? 'PAR' : dif > 0 ? '+' + dif : String(dif);
      return '<div class="rym-fila" style="--c:' + esc(color) + '"><div class="rym-fi"><div class="rym-fn">' + esc(nombre) + '</div>'
        + '<div class="rym-ft">' + '<i></i>'.repeat(Math.min(rec, 3)) + 'Su par <b>' + (par + rec) + '</b></div>'
        + '<div class="rym-fs">' + (rec === 0 ? 'No recibe golpe' : rec === 1 ? 'Recibe 1 golpe' : 'Recibe ' + rec + ' golpes') + '</div></div>'
        + '<button type="button" class="rym-mas' + (v != null ? ' llena' : '') + '" data-k="' + k + '" data-j="' + j + '"' + (puedo ? '' : ' disabled') + ' aria-label="Golpes de ' + esc(nombre) + '">' + (v != null ? v : puedo ? '+' : '–') + '</button>'
        + '<div class="rym-res">' + rt + '</div></div>';
    };
    const falta = cuentas.a.concat(cuentas.b).some(v => v == null);
    const yaGuardado = g.BA.every((b, j) => guardado('a', j) != null) && g.BB.every((b, j) => guardado('b', j) != null);
    // No se pasa de hoyo sin completar el anterior (Carlos, 25-dic-2026): se puede ir a los ya apuntados y al primero que falta
    const completo = h => [d.ga, d.gb].every((G, k) => (k ? g.BB : g.BA).every((b, j) => (G[j] || [])[h] != null));
    const toca = ordenDe(d, g.n).find(h => !completo(h));
    const libre = h => cerrado || !puedo || completo(h) || h === toca;
    const hayHoyo = (d.ga[0] || [])[hoyoSel] != null || (d.gb[0] || [])[hoyoSel] != null;
    let h = '<button type="button" class="ry-volver" id="ryVolver">‹ Marcador</button>'
      + '<div class="ry-sesion">' + MODOS[d.tipo].nombre + '<small>' + MODOS[d.tipo].explica + '</small></div>'
      + '<div class="ry-duelo-t"><span style="color:' + esc(m.colorA) + ';--c:' + esc(m.colorA) + '">' + esc(lado(d.a)) + '</span> contra <span style="color:' + esc(m.colorB) + ';--c:' + esc(m.colorB) + '">' + esc(lado(d.b)) + '</span></div>'
      + '<div class="ry-est grande" style="background:' + esc(col) + '"><b>' + esc(e.lider ? (e.lider === 'A' ? lado(d.a) : lado(d.b)) + ' · ' : '') + esc(e.grande) + '</b><small>' + esc(e.pequeno) + '</small></div>'
      + '<p class="ry-p ry-centro">' + salidaTxt(d, horario(ryder)[dueloIdx].hora) + '</p>'
      + '<div class="ry-hoyos">' + ordenDe(d, g.n).map(k => {
          const w = e.hoyos[k];
          const c = w === 'A' ? m.colorA : w === 'B' ? m.colorB : w === '=' ? '#6B7280' : 'transparent';
          return '<button type="button" class="ry-h' + (k === hoyoSel ? ' sel' : '') + (w ? ' hecho' : '') + (libre(k) ? '' : ' no') + '" data-h="' + k + '" style="--c:' + esc(c) + '">' + (k + 1) + '</button>';
        }).join('') + '</div>'
      + '<div class="ry-msg" id="ryFalta" role="alert"></div>'
      + '<div class="ry-hoyo-info"><b>Hoyo ' + (hoyoSel + 1) + '</b> · Par ' + par + ' · Dificultad ' + ((g.campo.hcp || [])[hoyoSel] || '—') + '<br><span>' + esc(recTxt) + '</span></div>'
      + (d.tipo === 'foursome' ? '<p class="ry-p ry-centro">Una bola por pareja: apunta los golpes de la pareja.</p>' : d.tipo === 'fourball' ? '<p class="ry-p ry-centro">Cada uno su bola: cuenta la mejor de cada pareja.</p>' : '')
      + (avisoOtro === aqui ? '<div class="ry-msg" role="alert">Otro móvil ha apuntado este hoyo. Mira los golpes antes de guardar.</div>' : '')
      + '<div class="rym-lista">'
      + g.BA.map((b, j) => fila('a', j, b, m.colorA)).join('') + g.BB.map((b, j) => fila('b', j, b, m.colorB)).join('') + '</div>'
      + (puedo ? '<p class="ry-p ry-centro rym-pon">' + (falta ? 'Toca el + y pon los golpes. ' : '') + '¿Bola recogida? Pon ' + RECOGIDA + ': pierde el hoyo.</p>' : '')
      + (cerrado ? '<div class="ry-cerrada">🔒 Partido finalizado</div><p class="ry-p ry-centro">' + esc(e.lider ? 'Gana ' + (e.lider === 'A' ? lado(d.a) : lado(d.b)) + ' · ' + e.grande + ' · 1 punto para el equipo' : 'Empate · medio punto para cada equipo') + '</p>'
          + (admin() ? '<button type="button" class="ry-btn ghost" id="ryReabrir">Reabrir el partido (administrador)</button>' : '')
        : abre && juegaEn(d) ? '<div class="ry-cerrada">🔒 Se abre ' + esc(abre) + '</div><p class="ry-p ry-centro">Hasta entonces puedes mirar tu partido, pero no apuntar golpes.</p>' + (soyCapitan() && sinGolpes(d) ? '<button type="button" class="ry-btn ghost" id="ryNoVino">No ha venido un jugador</button>' : '')
        : !puedo ? '<p class="ry-p ry-centro">Solo pueden anotar los jugadores de este partido.</p>' + (soyCapitan() && sinGolpes(d) ? '<button type="button" class="ry-btn ghost" id="ryNoVino">No ha venido un jugador</button>' : '')
        : (sinEnviar(d) ? '<p class="ry-p ry-centro">📵 Guardado en tu móvil, se enviará con cobertura (' + sinEnviar(d) + ')</p>' : '')
        + (e.terminado && !hayHoyo ? '<p class="ry-p">El partido ya está decidido. Podéis seguir apuntando, pero no cambia el resultado.</p>' : '')
        + '<button type="button" class="ry-btn" id="ryGuardar"' + (falta ? ' disabled' : '') + '>' + (yaGuardado ? 'Guardar cambios' : 'Guardar y siguiente ›') + '</button>'
        + (hayHoyo ? '<button type="button" class="ry-btn ghost" id="ryQuitar">Borrar este hoyo</button>' : '')
        + (sinGolpes(d) ? '<button type="button" class="ry-btn ghost" id="ryNoVino">No ha venido un jugador</button>' : '')
        + (e.terminado ? '<button type="button" class="ry-btn ry-fin" id="ryFin">Finalizar partido</button>' : ''));
    $('ryBody').innerHTML = h;
    $('ryVolver').onclick = () => { vista = 'marcador'; pintar(); };
    $('ryBody').querySelectorAll('.ry-h').forEach(b => b.onclick = () => { if(!libre(+b.dataset.h)){ $('ryFalta').textContent = 'Primero apunta y guarda el hoyo ' + (toca + 1) + '.'; return; } hoyoSel = +b.dataset.h; pintar(); });
    $('ryBody').querySelectorAll('.rym-mas').forEach(b => b.onclick = () => {
      const k = b.dataset.k, j = +b.dataset.j, x = (k === 'a' ? g.BA : g.BB)[j], clave = hueco(k, j), h = hoyoSel, base = guardado(k, j);
      const nombre = d.tipo === 'foursome' ? d[k].join(' y ') : d[k][j], suPar = par + g.enHoyo(x, h);
      openNumPad({ name: nombre, hole: h + 1, par: par, tuPar: suPar, value: cuentas[k][j] == null ? '' : String(cuentas[k][j]),
        onPick: v => { borr[clave] = { v: v === '' ? null : +v, base }; pintar(); } });
      const sp = document.querySelector('#npGrid .np-key.is-par small'); if(sp) sp.textContent = 'su par';
      const rc = document.querySelector('#npGrid .np-key[data-v="' + RECOGIDA + '"]'); if(rc && suPar !== RECOGIDA) rc.insertAdjacentHTML('beforeend', '<small>recogida</small>');
      const t = document.querySelector('#npSub b'); if(t) t.textContent = t.textContent.replace('Tu par', 'Su par');
    });
    const limpiar = () => (avisoOtro = '', ['a', 'b']).forEach(k => (k === 'a' ? g.BA : g.BB).forEach((b, j) => { delete borr[hueco(k, j)]; }));
    if($('ryGuardar')) $('ryGuardar').onclick = () => {
      if(falta || !juegaEn(ryder.duelos[dueloIdx] || d)) return;
      const hh = hoyoSel;
      apuntar(ryder.duelos[dueloIdx], hh, cuentas.a.slice(), cuentas.b.slice());   // primero en el móvil
      limpiar();
      // pasa al primer hoyo que falte, en el orden de juego; si no falta ninguno se queda para pulsar «Finalizar partido»
      const x = ryder.duelos[dueloIdx];
      const sig = ordenDe(x, g.n).find(h => ![x.ga, x.gb].every((G, k) => (k ? g.BB : g.BA).every((b, j) => (G[j] || [])[h] != null)));
      hoyoSel = sig ?? hh;
      pintar();
      subir();
    };
    const poner = async (v, texto) => {
      const si = window.acgolfConfirmar ? await window.acgolfConfirmar(texto) : await acgolfConfirmar(texto);
      if(!si) return;
      const i = dueloIdx;
      await subir();
      if(v && sinEnviar(ryder.duelos[i])){ alert('Para finalizar necesitas cobertura: quedan golpes por enviar.'); return; }
      const ok = await cambiar(r => { if(r.duelos[i]){ r.duelos[i].cerrado = v; if(!v){ r.duelos[i].noVino = ''; r.duelos[i].cortado = false; } } });
      if(v && ok){ vista = 'marcador'; } pintar();
    };
    if($('ryFin')) $('ryFin').onclick = () => poner(true, '¿Seguro que quieres finalizar este partido? Después ya no se podrán cambiar los golpes.');
    if($('ryNoVino')) $('ryNoVino').onclick = () => noHaVenido(dueloIdx);
    if($('ryReabrir')) $('ryReabrir').onclick = () => poner(false, '¿Reabrir este partido para poder cambiar los golpes?');
    if($('ryQuitar')) $('ryQuitar').onclick = async () => {
      const sq = window.acgolfConfirmar ? await window.acgolfConfirmar('¿Borrar los golpes del hoyo ' + (hoyoSel + 1) + '?') : await acgolfConfirmar('¿Borrar los golpes del hoyo ' + (hoyoSel + 1) + '?');
      if(!sq) return;
      const hh = hoyoSel, i = dueloIdx;
      const x = ryder.duelos[i];
      apuntar(x, hh, g.BA.map(() => null), g.BB.map(() => null));
      subir();
      limpiar(); pintar();
    };
  }

  // ---------- «Imprevistos» (Carlos, 30-dic-2026): solo capitanes y administrador, y siempre con confirmación ----------
  const elegir = (titulo, texto, lista) => cuadro(titulo, texto, lista.map(x => [x[0], ov => { ov.remove(); x[1](); }]).concat([cerrarCuadro]));
  const avisar = (titulo, texto) => cuadro(titulo, texto, [['Entendido', o => o.remove()]]);
  const confirmarCambio = (titulo, texto, boton, fn) => cuadro(titulo, texto, [[boton, async ov => {
    ov.querySelectorAll('button').forEach(b => b.disabled = true);
    let falla = '';
    const ok = await cambiar(r => { falla = fn(r) || ''; });
    ov.remove(); pintar();
    if(ok && falla) avisar('No se ha cambiado', falla);
  }], cerrarCuadro]);
  const juegan = r => r.duelos.reduce((t, d) => t.concat(d.a, d.b), []);
  const hcpRyder = (r, n) => { const v = (r.meta.hcpFed || {})[n]; if(v != null && String(v).trim() !== ''){ const x = Number(String(v).replace(',', '.')); if(!isNaN(x)) return x; } return hcpDe(n); };
  // Antes de añadir o juntar se dejan escritas la hora y el hoyo de cada partido, para que los demás no se muevan
  const fijarSalidas = r => { const h = horario(r); r.duelos.forEach((d, i) => { d.hora = d.hora || h[i].hora; d.salida = h[i].salida; }); };
  function huecoNuevo(r){
    const ps = partidas(r), libre = ps.filter(p => p.idx.reduce((t, i) => t + r.duelos[i].a.length + r.duelos[i].b.length, 0) <= 2);
    if(libre.length){ const p = libre[libre.length - 1]; return { hora: p.hora, salida: p.salida }; }
    const u = ps[ps.length - 1] || { hora: r.meta.hora || '', salida: 1 };
    return { hora: sumaMin(u.hora, 10), salida: u.salida };
  }
  async function imprevistos(){
    await ponerCapitanes();
    if(!(admin() || soyCapitan())) return avisar('Lo decide el capitán', 'Avisa a un capitán o al administrador.');
    if(!ryderJugadores) await cargarJugadoresRyder();
    elegir('Imprevistos', 'Solo capitanes y administrador. Antes de cambiar nada se pide confirmación.', [
      ['Añadir suplente o partido', () => elegir('Añadir', 'Un suplente queda en el equipo. Un partido nuevo da 1 punto más.', [['Añadir suplente', () => pedirEquipo()], ['Añadir partido', nuevoPartido]])],
      ['Juntar dos partidos', juntar],
      ['Terminar partido (lluvia o abandono)', cortar]]);
    document.querySelectorAll('.pa-ov .cf-bot button[data-b]').forEach(b => { if(b.textContent !== 'Cancelar') b.className = 'cf-si'; });
  }
  const pedirEquipo = () => elegir('¿De qué equipo?', '', ['A', 'B'].map(k => [ryder.meta['nombre' + k], () => suplente(k)]));
  async function suplente(k){
    const nombre = ryder.meta['nombre' + k];
    let apuntados = [], fed = {};
    try {
      const { data } = await initSupabase().from('rounds').select('match_groups').eq('round_name', 'Inscripción Ryder').order('created_at', { ascending: false }).limit(10);
      for(const f of data || []){
        const e = (f.match_groups || []).find(g => g && g.equipo && norm(g.nombre) === norm(nombre) && (g.players || []).length);
        if(e){ apuntados = e.players; fed = ((f.match_groups.find(g => g && g.meta) || {}).meta || {}).hcp_fed || {}; break; }
      }
    } catch(e){ console.error(e); }
    const ya = ryder.A.concat(ryder.B).map(n => norm(n));
    const libres = apuntados.filter(n => ya.indexOf(norm(n)) < 0);
    elegir('Suplente del ' + nombre, libres.length ? 'Apuntados que no están en el equipo.' : 'No queda ningún apuntado fuera del equipo.',
      libres.map(n => [n, () => pedirDatos(k, n, fed[n])]).concat([['Otro jugador (escribir)', () => pedirDatos(k, '', '')]]));
  }
  function pedirDatos(k, n, hc){
    cuadro('Suplente del ' + ryder.meta['nombre' + k], 'Nombre completo y hándicap de Federación.', [['Añadir', ov => {
      const nom = ov.querySelector('#impNom').value.trim(), v = Number(ov.querySelector('#impHcp').value.trim().replace(',', '.'));
      const aviso = ov.querySelector('.pa-aviso');
      if(!nom){ aviso.textContent = 'Escribe el nombre.'; return; }
      if(ov.querySelector('#impHcp').value.trim() === '' || isNaN(v) || v < -10 || v > 54){ aviso.textContent = 'Escribe el hándicap (de -10 a 54).'; return; }
      ov.remove();
      confirmarCambio('¿Añadir a ' + nom + '?', 'Queda como suplente del ' + ryder.meta['nombre' + k] + ' con hándicap ' + coma(v) + '.', 'Sí, añadir', r => {
        if(r.A.concat(r.B).some(x => norm(x) === norm(nom))) return nom + ' ya está en un equipo.';
        r[k].push(nom); r.meta.hcpFed = Object.assign({}, r.meta.hcpFed, { [nom]: v });
      });
    }], cerrarCuadro]);
    const ov = document.querySelector('.pa-ov');
    ov.querySelector('.pa-aviso').insertAdjacentHTML('beforebegin', '<label class="ry-lbl">Nombre<input type="text" id="impNom" value="' + esc(n) + '"></label><label class="ry-lbl">Hándicap<input type="text" inputmode="decimal" id="impHcp" value="' + esc(hc == null ? '' : String(hc).replace('.', ',')) + '"></label>');
  }
  function nuevoPartido(){
    const libres = k => ryder[k].filter(n => juegan(ryder).indexOf(n) < 0 && hcpRyder(ryder, n) != null);
    const falta = ['A', 'B'].find(k => !libres(k).length);
    if(falta) return avisar('Falta un jugador', 'No hay nadie libre en el ' + ryder.meta['nombre' + falta] + '. Añádelo primero como suplente.');
    elegir('Jugador del ' + ryder.meta.nombreA, '', libres('A').map(a => [a, () => elegir('Jugador del ' + ryder.meta.nombreB, a + ' juega contra…', libres('B').map(b => [b, () => {
      const h = huecoNuevo(ryder);
      confirmarCambio('¿Crear este partido?', a + ' contra ' + b + '. ' + salidaTxt(h, h.hora) + '. Habrá 1 punto más en juego.', 'Sí, crear', r => {
        if(juegan(r).some(n => n === a || n === b)) return 'Uno de los dos ya está en otro partido.';
        fijarSalidas(r);
        const s = huecoNuevo(r), fed = r.meta.hcpFed || {};
        r.duelos.push({ tipo: 'individual', a: [a], b: [b], ha: [hcpRyder(r, a)], hb: [hcpRyder(r, b)], fa: [fed[a] != null], fb: [fed[b] != null], ga: [], gb: [], cerrado: false, noVino: '', salida: s.salida, hora: s.hora });
      });
    }]))]));
  }
  // Juntar: falta uno de cada equipo en dos partidos distintos; los dos que han venido juegan entre ellos
  function juntar(){
    const sueltos = () => ryder.duelos.filter(d => d.tipo === 'individual' && sinGolpes(d));
    if(sueltos().length < 2) return avisar('No se puede juntar', 'Hacen falta dos partidos individuales sin ningún golpe apuntado.');
    elegir('¿Quién NO ha venido del ' + ryder.meta.nombreA + '?', '', sueltos().map(x => [x.a[0], () =>
      elegir('¿Quién NO ha venido del ' + ryder.meta.nombreB + '?', '', sueltos().filter(y => claveDuelo(y) !== claveDuelo(x)).map(y => [y.b[0], () => {
        confirmarCambio('¿Juntar los dos partidos?', 'Jugarán ' + y.a[0] + ' contra ' + x.b[0] + '. ' + x.a[0] + ' y ' + y.b[0] + ' se quedan fuera y habrá 1 punto menos en juego.', 'Sí, juntar', r => {
          fijarSalidas(r);
          const i = r.duelos.findIndex(d => claveDuelo(d) === claveDuelo(x)), j = r.duelos.findIndex(d => claveDuelo(d) === claveDuelo(y));
          if(i < 0 || j < 0 || !sinGolpes(r.duelos[i]) || !sinGolpes(r.duelos[j])) return 'Alguno de esos partidos ya ha cambiado o tiene golpes.';
          const X = r.duelos[i], Y = r.duelos[j];
          X.a = Y.a; X.ha = Y.ha; X.fa = Y.fa;
          r.duelos.splice(j, 1);
        });
      }]))]));
  }
  async function cortar(){
    await subir();
    const abiertos = ryder.duelos.filter(d => !d.cerrado && estado(ryder, d).jugados);
    if(!abiertos.length) return avisar('No hay ninguno', 'No hay partidos a medias. Si alguien no ha venido, usa «No ha venido un jugador».');
    elegir('¿Qué partido termina?', 'Gana quien va por delante; si van igualados, medio punto cada uno.', abiertos.map(d => {
      const e = estado(ryder, d), como = e.lider ? 'gana ' + lado(e.lider === 'A' ? d.a : d.b) : 'empate';
      return [lado(d.a) + ' – ' + lado(d.b), () => confirmarCambio('¿Terminar este partido?', lado(d.a) + ' – ' + lado(d.b) + ', tras ' + e.jugados + ' hoyos: ' + como + '.', 'Sí, terminar', r => {
        const x = r.duelos.find(y => claveDuelo(y) === claveDuelo(d));
        if(!x || x.cerrado) return 'El partido ya estaba finalizado.';
        x.cerrado = true; x.cortado = true;
      })];
    }));
  }

  // ---------- «No ha venido un jugador»: lo decide el capitán (Carlos, 26-dic-2026). Primero suplente; si no hay, punto ----------
  const sinGolpes = d => !d.cerrado && !d.ga.concat(d.gb).some(l => (l || []).some(v => v != null));
  const capitanes = () => [ryder.meta.capitanA, ryder.meta.capitanB].filter(Boolean);
  const soyCapitan = () => !!yo() && capitanes().some(c => norm(c) === norm(yo()));
  // Ryder creada antes de guardar los capitanes: se leen de su inscripción
  async function ponerCapitanes(){
    const r = ryder; if(!r || r.meta.capitanA || r.meta.capitanB || r.sinCap) return;
    r.sinCap = true;
    try {
      const { data } = await initSupabase().from('rounds').select('match_groups').eq('round_name', 'Inscripción Ryder').order('created_at', { ascending: false }).limit(5);
      const nn = s => norm(s);
      for(const f of data || []){
        const eq = (f.match_groups || []).filter(g => g && g.equipo);
        const de = lado => { const e = eq.find(x => nn(x.nombre) === nn(r.meta['nombre' + lado])); return e && e.capitan || ''; };
        if(de('A') || de('B')){ r.meta.capitanA = de('A'); r.meta.capitanB = de('B'); if(ryder === r && vista === 'duelo') pintar(); return; }
      }
    } catch(e){ console.error(e); }
  }
  function cuadro(titulo, texto, botones){
    document.querySelectorAll('.pa-ov').forEach(e => e.remove());
    const ov = document.createElement('div'); ov.className = 'cf-ov pa-ov'; ov.style.zIndex = 99999; ov.setAttribute('role', 'dialog');
    ov.innerHTML = '<div class="cf-card"><h2 class="cf-t">' + esc(titulo) + '</h2><p class="cf-p">' + esc(texto) + '</p><p class="cf-p pa-aviso" role="alert"></p><div class="cf-bot">'
      + botones.map((b, i) => '<button type="button" class="' + (i ? 'cf-no' : 'cf-si') + '" data-b="' + i + '">' + esc(b[0]) + '</button>').join('') + '</div></div>';
    ov.querySelectorAll('[data-b]').forEach(el => el.onclick = () => botones[+el.dataset.b][1](ov));
    document.body.appendChild(ov);
  }
  const cerrarCuadro = ['Cancelar', o => o.remove()];
  async function guardarCambio(ov, i, fn){
    ov.querySelectorAll('button').forEach(b => b.disabled = true);
    let hecho = false;
    const ok = await cambiar(r => { const x = r.duelos[i]; hecho = !!x && sinGolpes(x); if(hecho) fn(x); });
    if(ok && hecho){ ov.remove(); pintar(); return; }
    ov.querySelectorAll('button').forEach(b => b.disabled = false);
    ov.querySelector('.pa-aviso').textContent = ok ? 'Este partido ya tiene golpes o está finalizado.' : 'No se pudo guardar. Revisa la cobertura.';
  }
  async function noHaVenido(i){
    await ponerCapitanes();
    const d = ryder.duelos[i];
    if(!(admin() || soyCapitan())){
      return cuadro('Lo decide el capitán', (capitanes().length ? 'Avisa a ' + capitanes().join(' o a ') + ' o al administrador.' : 'Avisa al administrador.'), [['Entendido', o => o.remove()]]);
    }
    const quienes = d.a.map((n, j) => ['a', j, n]).concat(d.b.map((n, j) => ['b', j, n]));
    cuadro('¿Quién no ha venido?', 'Solo antes de apuntar el primer golpe.', quienes.map(q => [q[2], () => sustituir(i, q[0], q[1])]).concat([cerrarCuadro]));
  }
  async function sustituir(i, k, j){
    const d = ryder.duelos[i], eq = k.toUpperCase(), nom = d[k][j];
    const nombreEq = ryder.meta['nombre' + eq], otro = ryder.meta['nombre' + (eq === 'A' ? 'B' : 'A')];
    if(!ryderJugadores) await cargarJugadoresRyder();
    const fed = ryder.meta.hcpFed || {};
    const hc = n => { const v = fed[n]; if(v != null && String(v).trim() !== ''){ const x = Number(String(v).replace(',', '.')); if(!isNaN(x)) return x; } return hcpDe(n); };
    const jugando = ryder.duelos.filter(x => x.tipo === d.tipo).reduce((t, x) => t.concat(x.a, x.b), []);
    const libres = ryder[eq].filter(n => jugando.indexOf(n) < 0 && hc(n) != null);
    if(libres.length){
      return cuadro('Juega un suplente del ' + nombreEq, 'En el sitio de ' + nom + '. Elige quién.', libres.map(n => [n + ' · hándicap ' + coma(hc(n)), ov => guardarCambio(ov, i, x => {
        x[k][j] = n; x['h' + k][j] = hc(n); x['f' + k] = x['f' + k] || []; x['f' + k][j] = fed[n] != null && String(fed[n]).trim() !== '';
      })]).concat([['No puede ningún suplente', () => darPunto(i, k, nombreEq, otro, nom)], cerrarCuadro]));
    }
    darPunto(i, k, nombreEq, otro, nom);
  }
  function darPunto(i, k, nombreEq, otro, nom){
    cuadro('Punto para el ' + otro, nom + ' no ha venido y no hay suplente del ' + nombreEq + '. El partido queda finalizado y el punto es para el ' + otro + '.',
      [['Dar el punto al ' + otro, ov => guardarCambio(ov, i, x => { x.noVino = k; x.cerrado = true; })], cerrarCuadro]);
  }

  // ---------- Crear una Ryder (solo el administrador) ----------
  function empezarCrear(){
    borrador = { paso: 1, titulo: 'Ryder Cup ' + ((window.miPerfil && window.miPerfil.grupo) || ''), nombreA: 'Rojos', colorA: COLORES[0][0], nombreB: 'Azules', colorB: COLORES[1][0],
      date: hoyIso(), courseId: 'hato-verde', modos: { foursome: true, fourball: true, individual: true }, equipo: {}, duelos: [], sobran: [] };
    vista = 'crear'; ryderJugadores = null; cargarJugadoresRyder(); pintar();
  }
  // «Publica tu Ryder»: al cerrar la lista de inscripción se pasa aquí con los equipos, colores, nombres y jugadores ya puestos.
  // Se empieza en el paso 2 (hándicap de cada uno) y la app propone los partidos por hándicap en el paso 3.
  function desdeLista(x){
    const ov = ventana(); ov.hidden = false; document.body.classList.add('ry-abierta');
    const nn = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const l = typeof COURSES !== 'undefined' ? COURSES : [];
    const campo = x.campo ? l.find(c => nn(c.name).includes(nn(x.campo)) || nn(x.campo).includes(nn(c.name.replace(/^Club\s+/i, '')))) : null;
    const [E1, E2] = x.equipos;
    borrador = { paso: 1, deLista: true, hora: x.hora || '', titulo: x.titulo || ((E1.nombre + ' – ' + E2.nombre)), nombreA: E1.nombre, colorA: E1.color, nombreB: E2.nombre, colorB: E2.color,
      date: x.fecha || hoyIso(), courseId: campo ? campo.id : 'hato-verde', modos: { foursome: false, fourball: false, individual: true }, equipo: {}, duelos: [], sobran: [] };
    borrador.hcpFed = Object.assign({}, x.hcpFed || {});
    borrador.capitanA = E1.capitan || ''; borrador.capitanB = E2.capitan || '';
    E1.players.forEach(n => { borrador.equipo[n] = 'A'; }); E2.players.forEach(n => { borrador.equipo[n] = 'B'; });
    // Si los capitanes ya eligieron las partidas por turnos, se respetan tal cual (no se empareja por hándicap)
    const el = x.eleccion && x.eleccion.partidas.filter(p => p.a && p.b);
    if(el && el.length) borrador.elegidos = el.map(p => ({ tipo: 'individual', a: [p.a], b: [p.b] }));
    // Partidas ya elegidas por los capitanes: una sola pantalla de «Confirmar», sin volver a enseñar los jugadores
    const todas = el && el.length && el.length === x.eleccion.partidas.length && el.every(p => E1.players.includes(p.a) && E2.players.includes(p.b));
    if(todas){
      const usados = el.reduce((s, p) => s.concat(p.a, p.b), []), fuera = E1.players.concat(E2.players).filter(n => !usados.includes(n));
      borrador.paso = 'confirmar'; borrador.porCapitanes = true; borrador.insCode = x.code;
      borrador.duelos = borrador.elegidos.map(d => Object.assign({}, d));
      borrador.sobran = fuera.length ? ['Individuales: ' + fuera.map(corto).join(', ')] : [];
    }
    vista = 'crear'; ryderJugadores = null; cargarJugadoresRyder(); pintar();
  }
  // Empareja por hándicap: individuales, el 1º contra el 1º…; parejas, los dos mejores juntos contra los dos mejores del otro…
  function emparejar(){
    const b = borrador;
    const A = ordenHcp(Object.keys(b.equipo).filter(n => b.equipo[n] === 'A'), hcpFedDe), B = ordenHcp(Object.keys(b.equipo).filter(n => b.equipo[n] === 'B'), hcpFedDe);
    b.duelos = []; b.sobran = [];
    ORDEN_MODOS.forEach(t => {
      if(!b.modos[t]) return;
      const tam = MODOS[t].porPareja ? 2 : 1;
      const nPart = Math.floor(Math.min(A.length, B.length) / tam);
      for(let i = 0; i < nPart; i++) b.duelos.push({ tipo: t, a: A.slice(i * tam, i * tam + tam), b: B.slice(i * tam, i * tam + tam) });
      const fuera = A.slice(nPart * tam).concat(B.slice(nPart * tam));
      if(fuera.length) b.sobran.push(MODOS[t].nombre + ': ' + fuera.map(corto).join(', '));
    });
  }
  function pintarCrear(){
    const b = borrador, body = $('ryBody');
    const paleta = k => '<div class="ry-colores">' + COLORES.map(([c, n]) => '<button type="button" class="ry-col' + (b['color' + k] === c ? ' sel' : '') + '" data-k="' + k + '" data-c="' + c + '" style="background:' + c + '" aria-label="' + n + '"></button>').join('') + '</div>';
    const conf = b.paso === 'confirmar';
    let h = '<button type="button" class="ry-volver" id="ryVolver">‹ ' + (b.paso === 1 ? 'Cancelar' : 'Atrás') + '</button>'
      + '<div class="ry-tit">' + (conf ? 'Confirmar la Ryder' : 'Crear una Ryder · paso ' + b.paso + ' de 3') + '</div>';
    if(conf){
      const hor = horario({ meta: { hora: b.hora }, duelos: b.duelos });
      const nom = (n, color) => '<div class="ry-conf-j" style="--c:' + esc(color) + '"><span>' + esc(n) + '</span><small>' + (hcpFedDe(n) == null ? 'Sin hándicap' : (tieneFed(n) ? 'HCP Fed ' : 'HCP liga ') + coma(hcpFedDe(n))) + '</small></div>';
      const grupos = []; let libres = 0;
      b.duelos.forEach((d, i) => { if(libres < 2){ grupos.push([]); libres = 4; } grupos[grupos.length - 1].push(i); libres -= 2; });
      const sinHcp = b.duelos.reduce((l, d) => l.concat(d.a, d.b), []).filter(n => hcpFedDe(n) == null || (b.faltaban || []).includes(n));
      b.faltaban = sinHcp;
      h += '<p class="ry-p"><b>' + esc(b.titulo) + '</b><br>' + esc(fechaLarga(b.date)) + ' · ' + esc(campoDe(b.courseId).name) + '</p>'
        + '<label class="ry-lbl">Hora de la 1ª salida<input type="time" id="ryHora" value="' + esc(b.hora || '') + '"></label>'
        + (sinHcp.length ? '<div class="ry-sub">Falta el hándicap</div><div class="ry-fedlist">' + sinHcp.map(n => '<div class="ry-fed-row"><span>' + esc(n) + '</span><input class="ry-fed-inp" type="text" inputmode="decimal" data-n="' + esc(n) + '" value="' + esc((b.hcpFed || {})[n] || '') + '" aria-label="Hándicap de ' + esc(n) + '"></div>').join('') + '</div>' : '')
        + grupos.map((g, k) => '<div class="ry-partida"><div class="ry-partida-t">Partida ' + (k + 1) + (hor[g[0]].hora ? ' · ' + esc(hor[g[0]].hora) : '') + '</div><div class="ry-lista">'
          + g.map(i => '<div class="ry-par">' + nom(b.duelos[i].a[0], b.colorA) + '<span class="ry-vs">contra</span>' + nom(b.duelos[i].b[0], b.colorB) + '</div>').join('') + '</div>'
          + salidaBtns(g.join(','), b.duelos[g[0]].salida === 10 ? 10 : 1) + '</div>').join('')
        + (b.sobran.length ? '<p class="ry-aviso">Se quedan sin jugar: ' + esc(b.sobran.join(' · ')) + '.</p>' : '')
        + '<div class="ry-msg" id="ryMsg"></div><button type="button" class="ry-btn" id="ryCrear">Crear la Ryder (' + b.duelos.length + (b.duelos.length === 1 ? ' partido' : ' partidos') + ')</button>';
    } else if(b.paso === 1){
      h += '<label class="ry-lbl">Nombre del torneo<input id="ryTitulo" value="' + esc(b.titulo) + '"></label>'
        + '<div class="ry-dos"><label class="ry-lbl">Día<input type="date" id="ryFecha" value="' + esc(b.date) + '"></label>'
        + '<label class="ry-lbl">1ª salida<input type="time" id="ryHora" value="' + esc(b.hora || '') + '"></label></div><div class="ry-dos"><label class="ry-lbl">Campo<select id="ryCampo"><option value="hato-verde"' + (b.courseId === 'hato-verde' ? ' selected' : '') + '>Club Hato Verde</option><option value="zaudin"' + (b.courseId === 'zaudin' ? ' selected' : '') + '>Club Zaudín Golf</option></select></label></div>'
        + '<label class="ry-lbl">Equipo 1<input id="ryNomA" value="' + esc(b.nombreA) + '"></label>' + paleta('A')
        + '<label class="ry-lbl">Equipo 2<input id="ryNomB" value="' + esc(b.nombreB) + '"></label>' + paleta('B')
        + '<div class="ry-sub">Modalidades que se juegan</div>'
        + ORDEN_MODOS.map(t => '<label class="ry-check"><input type="checkbox" data-modo="' + t + '"' + (b.modos[t] ? ' checked' : '') + '><span><b>' + MODOS[t].nombre + '</b><br>' + MODOS[t].explica + '</span></label>').join('')
        + '<div class="ry-msg" id="ryMsg"></div><button type="button" class="ry-btn" id="rySig">Siguiente: elegir jugadores</button>';
    } else if(b.paso === 2){
      const n = k => Object.values(b.equipo).filter(v => v === k).length;
      const media = k => { const hs = Object.keys(b.equipo).filter(x => b.equipo[x] === k).map(hcpFedDe).filter(v => v != null); return hs.length ? coma(Math.round(hs.reduce((s, v) => s + v, 0) / hs.length * 10) / 10) : '—'; };
      const asignados = Object.keys(b.equipo);
      const fedVal = x => { const v = b.hcpFed && b.hcpFed[x]; if(v != null && String(v).trim() !== '') return v; const h = hcpDe(x); return h == null ? '' : String(h); };
      h += '<p class="ry-p">Toca cada nombre para pasarlo de equipo: <b style="color:' + esc(b.colorA) + ';--c:' + esc(b.colorA) + '">' + esc(b.nombreA) + '</b> → <b style="color:' + esc(b.colorB) + ';--c:' + esc(b.colorB) + '">' + esc(b.nombreB) + '</b> → no juega.</p>'
        + '<div class="ry-resumen"><span style="border-color:' + esc(b.colorA) + '">' + esc(b.nombreA) + ': <b>' + n('A') + '</b> · HCP medio ' + media('A') + '</span>'
        + '<span style="border-color:' + esc(b.colorB) + '">' + esc(b.nombreB) + ': <b>' + n('B') + '</b> · HCP medio ' + media('B') + '</span></div>'
        + '<div class="ry-jugs">' + nombresGrupo().map(x => {
            const e = b.equipo[x];
            const c = e === 'A' ? b.colorA : e === 'B' ? b.colorB : '';
            return '<button type="button" class="ry-jug' + (e ? ' en' : '') + '" data-n="' + esc(x) + '"' + (c ? ' style="background:' + esc(c) + ';border-color:' + esc(c) + '"' : '') + '>'
              + '<span>' + esc(x) + '</span><small>' + (e ? esc(e === 'A' ? b.nombreA : b.nombreB) + ' · ' : '') + (tieneFed(x) ? 'HCP Fed ' + coma(hcpFedDe(x)) : 'HCP liga ' + coma(hcpDe(x))) + '</small></button>';
          }).join('') + '</div>'
        + (asignados.length ? '<div class="ry-sub">Hándicap para esta Ryder</div>'
          + '<p class="ry-p" style="margin-top:-6px">El de la federación, independiente del de la liga. Sale puesto el de la liga como referencia; cámbialo si quieres.</p>'
          + '<div class="ry-fedlist">' + asignados.map(x => '<div class="ry-fed-row"><span>' + esc(corto(x)) + '</span><input class="ry-fed-inp" type="text" inputmode="decimal" data-n="' + esc(x) + '" value="' + esc(fedVal(x)) + '" aria-label="Hándicap de ' + esc(x) + ' para esta Ryder"></div>').join('') + '</div>'
          : '')
        + '<div class="ry-msg" id="ryMsg"></div><button type="button" class="ry-btn" id="rySig">Siguiente: emparejar</button>';
    } else {
      h += '<p class="ry-p">' + (b.porCapitanes ? 'Estas son las partidas que han elegido los capitanes.' : 'La app ha emparejado por hándicap.') + ' Los dos partidos de cada <b>Partida</b> salen juntos. Para cambiar a alguien, elígelo en la lista: se intercambia con el que estaba en ese sitio, dentro de la misma modalidad.</p>';
      let numPartida = 0;
      ORDEN_MODOS.forEach(t => {
        const idx = b.duelos.map((d, i) => i).filter(i => b.duelos[i].tipo === t);
        if(!idx.length) return;
        const deLado = k => { const s = new Set(); idx.forEach(i => b.duelos[i][k].forEach(n => s.add(n))); return ordenHcp([...s], hcpFedDe); };
        const LA = deLado('a'), LB = deLado('b');
        const sel = (i, k, j, lista, color) => '<select class="ry-sel" data-i="' + i + '" data-k="' + k + '" data-j="' + j + '" style="color:' + esc(color) + ';--c:' + esc(color) + '">'
          + lista.map(n => '<option value="' + esc(n) + '"' + (n === b.duelos[i][k][j] ? ' selected' : '') + '>' + esc(corto(n)) + '</option>').join('') + '</select>';
        const grupos = []; let libres = 0;
        idx.forEach(i => { const j = b.duelos[i].a.length + b.duelos[i].b.length; if(j > libres){ grupos.push([]); libres = 4; } grupos[grupos.length - 1].push(i); libres -= j; });
        const hor = horario({ meta: { hora: b.hora }, duelos: b.duelos });
        h += '<div class="ry-sesion">' + MODOS[t].nombre + '<small>' + MODOS[t].explica + '</small></div>'
          + grupos.map(g => { const s = b.duelos[g[0]].salida === 10 ? 10 : 1; return '<div class="ry-partida"><div class="ry-partida-t">Partida ' + (++numPartida) + (hor[g[0]].hora ? ' · ' + esc(hor[g[0]].hora) : '') + '</div><div class="ry-lista">'
            + g.map(i => '<div class="ry-par"><div class="ry-par-l">' + b.duelos[i].a.map((n, j) => sel(i, 'a', j, LA, b.colorA)).join('') + '</div>'
              + '<span class="ry-vs">contra</span><div class="ry-par-l">' + b.duelos[i].b.map((n, j) => sel(i, 'b', j, LB, b.colorB)).join('') + '</div></div>').join('') + '</div>'
            + salidaBtns(g.join(','), s) + '</div>'; }).join('');
      });
      if(!b.duelos.length) h += '<p class="ry-aviso">No sale ningún partido: revisa los equipos y las modalidades.</p>';
      if(b.sobran.length) h += '<p class="ry-aviso">Se quedan sin jugar (los equipos no tienen los mismos jugadores): ' + esc(b.sobran.join(' · ')) + '. Vuelve atrás para cuadrarlos si quieres.</p>';
      h += '<div class="ry-msg" id="ryMsg"></div>' + (b.duelos.length ? '<button type="button" class="ry-btn" id="ryCrear">Crear la Ryder (' + b.duelos.length + (b.duelos.length === 1 ? ' partido' : ' partidos') + ')</button>' : '');
    }
    body.innerHTML = h;
    const msg = t => { const el = $('ryMsg'); if(el) el.textContent = t; };
    const leer = () => {
      if($('ryTitulo')) b.titulo = $('ryTitulo').value.trim();
      if($('ryFecha')) b.date = $('ryFecha').value;
      if($('ryCampo')) b.courseId = $('ryCampo').value;
      if($('ryHora')) b.hora = $('ryHora').value;
      if($('ryNomA')) b.nombreA = $('ryNomA').value.trim();
      if($('ryNomB')) b.nombreB = $('ryNomB').value.trim();
      body.querySelectorAll('[data-modo]').forEach(c => { b.modos[c.dataset.modo] = c.checked; });
    };
    if(conf && $('ryHora')) $('ryHora').onchange = () => { leer(); const ov = $('ryOverlay'), sc = ov.scrollTop; pintar(); ov.scrollTop = sc; };
    $('ryVolver').onclick = () => { leer(); if(conf){ const c = b.insCode; borrador = null; vista = 'marcador'; cerrar(); window.acgolfRyderIns.abrirEleccion(c); } else if(b.paso === 1){ vista = 'marcador'; borrador = null; pintar(); } else { b.paso--; pintar(); } };
    body.querySelectorAll('.ry-col').forEach(x => x.onclick = () => { leer(); b['color' + x.dataset.k] = x.dataset.c; pintar(); });
    body.querySelectorAll('.ry-jug').forEach(x => x.onclick = () => {
      const n = x.dataset.n, e = b.equipo[n];
      if(!e) b.equipo[n] = 'A'; else if(e === 'A') b.equipo[n] = 'B'; else delete b.equipo[n];
      const ov = $('ryOverlay'), sc = ov.scrollTop; pintar(); ov.scrollTop = sc;
    });
    body.querySelectorAll('.ry-fed-inp').forEach(inp => inp.onchange = () => {
      b.hcpFed = b.hcpFed || {};
      b.hcpFed[inp.dataset.n] = inp.value;
      const ov = $('ryOverlay'), sc = ov.scrollTop; pintar(); ov.scrollTop = sc;
    });
    body.querySelectorAll('.ry-sal').forEach(x => x.onclick = () => {
      x.dataset.i.split(',').forEach(i => { b.duelos[+i].salida = +x.dataset.h; });
      const ov = $('ryOverlay'), sc = ov.scrollTop; pintar(); ov.scrollTop = sc;
    });
    body.querySelectorAll('.ry-sel').forEach(s => s.onchange = () => {
      // intercambia ese jugador con el que estaba en ese sitio, dentro de la misma modalidad
      const i = +s.dataset.i, k = s.dataset.k, j = +s.dataset.j, nuevo = s.value, viejo = b.duelos[i][k][j], t = b.duelos[i].tipo;
      b.duelos.forEach(d => { if(d.tipo !== t) return; d[k] = d[k].map(n => n === nuevo ? viejo : n); });
      b.duelos[i][k][j] = nuevo;
      const ov = $('ryOverlay'), sc = ov.scrollTop; pintar(); ov.scrollTop = sc;
    });
    if($('rySig')) $('rySig').onclick = () => {
      leer();
      if(b.paso === 1){
        if(!b.nombreA || !b.nombreB) return msg('Pon el nombre de los dos equipos.');
        if(b.colorA === b.colorB) return msg('Elige un color distinto para cada equipo.');
        if(!b.date) return msg('Elige el día.');
        if(!ORDEN_MODOS.some(t => b.modos[t])) return msg('Elige al menos una modalidad.');
        b.paso = 2; return pintar();
      }
      const nA = Object.values(b.equipo).filter(v => v === 'A').length, nB = Object.values(b.equipo).filter(v => v === 'B').length;
      if(!nA || !nB) return msg('Cada equipo tiene que tener al menos un jugador.');
      if(Math.min(nA, nB) < 2 && (b.modos.foursome || b.modos.fourball) && !b.modos.individual) return msg('Para jugar por parejas, cada equipo necesita al menos 2 jugadores.');
      if(b.elegidos && b.modos.individual && !b.modos.foursome && !b.modos.fourball && b.elegidos.every(d => b.equipo[d.a[0]] === 'A' && b.equipo[d.b[0]] === 'B')){
        b.duelos = b.elegidos.map(d => Object.assign({}, d)); const en = b.duelos.reduce((l, d) => l.concat(d.a, d.b), []), fuera = Object.keys(b.equipo).filter(n => !en.includes(n));
        b.sobran = fuera.length ? ['Individuales: ' + fuera.map(corto).join(', ')] : [];
      b.porCapitanes = true;
      } else { emparejar(); b.porCapitanes = false; }
      b.paso = 3; pintar();
    };
    if($('ryCrear')) $('ryCrear').onclick = async ev => {
      leer();
      if(conf && !b.hora) return msg('Pon la hora de la 1ª salida.');
      const btn = ev.target; btn.disabled = true; btn.textContent = 'Creando…';
      const client = initSupabase();
      const nuevo = { meta: { ryder: true, titulo: b.titulo || 'Ryder Cup', nombreA: b.nombreA, colorA: b.colorA, nombreB: b.nombreB, colorB: b.colorB, date: b.date, courseId: b.courseId, hora: b.hora || '', capitanA: b.capitanA || '', capitanB: b.capitanB || '', hcpFed: b.hcpFed || {} },
        A: Object.keys(b.equipo).filter(n => b.equipo[n] === 'A'), B: Object.keys(b.equipo).filter(n => b.equipo[n] === 'B'),
        duelos: b.duelos.map(d => ({ tipo: d.tipo, a: d.a, b: d.b, ha: d.a.map(hcpFedDe), hb: d.b.map(hcpFedDe), fa: d.a.map(tieneFed), fb: d.b.map(tieneFed), salida: d.salida, ga: [], gb: [] })) };
      try {
        const { data, error } = await client.from('rounds').insert({
          code: genRoundCode(), course_id: null, course_name: campoDe(b.courseId).name,
          round_name: TAG, scoring_type: 'matchplay', match_groups: aGrupos(nuevo),
        }).select('id, code, match_groups, updated_at').single();
        if(error) throw error;
        if(b.insCode && window.acgolfRyderIns) await window.acgolfRyderIns.marcarCreada(b.insCode, data.code).catch(e => console.error(e));
        ryder = deFila(data); borrador = null; vista = 'marcador'; vigilar(); pintar();
        avisarRyderCreada(data.code);
      } catch(e){ console.error(e); btn.disabled = false; btn.textContent = 'Crear la Ryder'; msg('No se pudo crear. Revisa la conexión.'); }
    };
  }

  // ---------- Botón en la portada ----------
  function ponerBoton(){
    if($('hmRyder')) return;
    const ref = $('hmDerbi') || document.querySelector('.home-menu-btn:last-of-type');
    if(!ref) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'home-menu-btn hm-ryder'; b.id = 'hmRyder';
    b.innerHTML = '<svg class="ico ry-ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0 0 19z" fill="#C8102E"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z" fill="#1F4E9C"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Ryder Cup</span>' + (typeof icono === 'function' ? icono('flecha', 'hm-flecha') : '');
    b.onclick = abrir;
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ponerBoton); else ponerBoton();
  // Para el Inicio: puntos de cada equipo y cómo va cada partido (solo lectura)
  function resumenFila(row){
    try { const r = deFila(row); const p = puntos(r); return { meta: r.meta, p, estado: i => estado(r, r.duelos[i]), salida: i => { try { return salidaDe(r, i); } catch(e){ return null; } } }; } catch(e){ return null; }
  }
  window.acgolfRyder = { traerUltima, traer, deFila, estado, puntos, pts, MODOS, ORDEN_MODOS, abrir, abrirPartido, resumenFila, desdeLista, _estado: estado, _puntos: puntos };
})();
