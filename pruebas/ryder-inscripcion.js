/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Inscripción a una Ryder por equipos (ej. Sevilla – Betis) ---
// El administrador abre la inscripción y manda por WhatsApp un mensaje con DOS enlaces, uno por equipo.
// Quien pulsa su enlace entra en acgolf (si no tiene sesión, primero entra) y ve una pantalla con un solo botón
// para apuntarse a ese equipo. Todos ven los dos equipos con los nombres completos. El administrador puede
// pasar a alguien de equipo, quitarlo, cerrar la lista o borrar la inscripción.
// Se guarda como una fila de «rounds» sin campo (igual que las convocatorias): no sale en «Últimas partidas» ni cuenta para la liga.
(function(){
  const TAG = 'Inscripción Ryder';
  const COLORES = ['#D7263D', '#2E9E4F'];
  const PALETA = [['#C8102E','Rojo'],['#1F4E9C','Azul'],['#0A9B4E','Verde'],['#E0A800','Amarillo'],['#6B3FA0','Morado'],['#E06A1B','Naranja'],['#2B2F36','Negro'],['#0E8C9A','Turquesa']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  // Manda solo el administrador del grupo QUE ORGANIZA la Ryder, estando en ese grupo (cada grupo, sus competiciones)
  const admin = () => !!(window.miPerfil && window.miPerfil.es_admin && (!r || !r.grupoId || r.grupoId === window.miPerfil.grupo_id));
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || '';
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const base = () => location.origin + location.pathname;
  const enlaceEquipo = (r, i) => base() + '?ryder=' + r.code + '&equipo=' + norm(r.equipos[i].nombre);

  let r = null;          // la inscripción que se está viendo
  let canal = null;
  let elegido = '';      // equipo que venía en el enlace (se guarda sin acentos ni espacios)
  let creando = false;
  let editando = false;   // el administrador cambia el día y el campo
  let anadiendo = -1;     // el administrador añade un jugador a este equipo (0 o 1)
  let miembrosN = [];     // nombres de los miembros del grupo, para elegirlos al añadir
   // la Ryder es solo para tres grupos
  let pedida = false;    // se pidió una inscripción concreta (por enlace)
  const esInvitado = () => document.documentElement.classList.contains('es-invitado');
  const PEND = 'acgolfRyderPendiente';
  const leerPend = () => { try { const v = JSON.parse(localStorage.getItem(PEND) || 'null'); return v && Date.now() - v.t < 7 * 864e5 ? v : null; } catch(e){ return null; } };
  const borrarPend = () => { try { localStorage.removeItem(PEND); } catch(e){} };
  let ov = null;
  let verNormas = false;  // pantalla de las normas
  let selN = { p1: '', p4: '', p6: '' };
  let verElec = false;  // pantalla «Elección de capitanes»

  function deFila(row){
    const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
    const meta = (mg.find(g => g && g.meta) || {}).meta || {};
    const eqs = mg.filter(g => g && g.equipo).slice(0, 2).map((g, i) => ({ nombre: String(g.nombre || ('Equipo ' + (i + 1))), color: g.color || COLORES[i], capitan: String(g.capitan || ''), players: Array.isArray(g.players) ? g.players.slice() : [] }));
    while(eqs.length < 2) eqs.push({ nombre: 'Equipo ' + (eqs.length + 1), color: COLORES[eqs.length], capitan: '', players: [] });
    return { id: row.id, grupoId: row.grupo_id || (r && r.id === row.id ? r.grupoId : undefined), code: row.code, updatedAt: row.updated_at, hcpFed: (meta.hcp_fed && typeof meta.hcp_fed === 'object') ? meta.hcp_fed : {}, normas: (meta.normas && typeof meta.normas === 'object') ? meta.normas : {}, titulo: meta.titulo || '', fecha: meta.fecha || '', campo: meta.campo || '', cerrada: !!meta.cerrada, eleccion: meta.eleccion || null, abierta: (meta.abierta === undefined ? undefined : !!meta.abierta), equipos: eqs };
  }
  function aGrupos(x){
    return x.equipos.map((e, i) => ({ equipo: String(i + 1), nombre: e.nombre, color: e.color, capitan: e.capitan || '', players: e.players, handicaps: [], scores: {} }))
      .concat([{ players: [], handicaps: [], scores: {}, meta: Object.assign({ titulo: x.titulo, fecha: x.fecha, campo: x.campo, cerrada: !!x.cerrada }, x.abierta === undefined ? {} : { abierta: !!x.abierta }, x.hcpFed && Object.keys(x.hcpFed).length ? { hcp_fed: x.hcpFed } : {}, x.normas && Object.keys(x.normas).length ? { normas: x.normas } : {}, x.eleccion ? { eleccion: x.eleccion } : {}) }]);
  }
  const esCap = (x, n) => x.equipos.some(e => e.capitan && norm(e.capitan) === norm(n));
  const tituloDe = x => x.titulo || (x.equipos[0].nombre + ' – ' + x.equipos[1].nombre);
  function fechaLarga(iso){
    if(!iso) return '';
    const s = new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const datosTxt = x => 'Fecha: ' + (fechaLarga(x.fecha) || 'por confirmar') + ' · Campo: ' + (x.campo || 'por confirmar');

  // Se lee con una función de la base: así la ven jugadores de cualquier grupo (el mismo WhatsApp va a varios grupos)
  async function traer(code){
    const client = initSupabase(); if(!client) return null;
    const { data, error } = await client.rpc('ryder_ins_leer', { p_code: code || null });
    if(error || !data) return null;
    return deFila(data);
  }
  // Cambia la inscripción sin pisar lo que haga otro a la vez (se relee, se aplica y se guarda si nadie la tocó)
  async function cambiar(fn){
    const client = initSupabase(); if(!client || !r) return false;
    for(let n = 0; n < 4; n++){
      const fresca = await traer(r.code); if(!fresca) return false;
      const msg = fn(fresca);
      if(msg){ r = fresca; pintar(); alert(msg); return false; }
      const ahora = new Date().toISOString();
      const { data, error } = await client.from('rounds').update({ match_groups: aGrupos(fresca), updated_at: ahora }).eq('id', fresca.id).eq('updated_at', fresca.updatedAt).select('id');
      if(error){ console.error(error); break; }
      if(data && data.length){ fresca.updatedAt = ahora; r = fresca; pintar(); return true; }
    }
    alert('No se pudo guardar. Revisa la conexión e inténtalo otra vez.');
    return false;
  }
  function vigilar(){
    const client = initSupabase(); if(!client || !r) return;
    if(canal){ try { client.removeChannel(canal); } catch(e){} }
    canal = client.channel('ryins-' + r.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rounds', filter: 'id=eq.' + r.id }, p => {
      if(p.new && ov && !ov.hidden && !creando && !editando && anadiendo < 0){ r = deFila(p.new); pintar(); }
    }).subscribe();
  }

  const dondeEstoy = x => x.equipos.findIndex(e => e.players.some(n => norm(n) === norm(yo())));
  // Apuntarse, cambiarse o quitarse uno mismo: lo hace la base con el nombre del perfil (equipo 1 o 2; 0 = quitarse)
  async function conmigo(equipo){
    const client = initSupabase(); if(!client || !r) return false;
    if(!yo()){ alert('Primero completa tu nombre en «Mi cuenta».'); return false; }
    const { data, error } = await client.rpc('ryder_ins_apuntar', { p_code: r.code, p_equipo: equipo });
    if(error){ alert(error.message || 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.'); const f = await traer(r.code).catch(() => null); if(f){ r = f; pintar(); } return false; }
    r = deFila(data); pintar(); return true;
  }
  const apuntar = i => conmigo(i + 1);
  const miNombreLista = x => { for(const e of x.equipos){ const n = e.players.find(p => norm(p) === norm(yo())); if(n) return n; } return ''; };
  const hcpTxt = v => String(v).replace('.', ',');
  async function enviarHcp(txt){
    const client = initSupabase(); if(!client || !r) return false;
    const v = Number(String(txt || '').trim().replace(',', '.'));
    if(!String(txt || '').trim() || isNaN(v) || v < -10 || v > 54){ alert('Escribe tu hándicap de federación, por ejemplo 14,3'); return false; }
    if(!await acgolfConfirmar('¿Tu hándicap de federación es ' + hcpTxt(Math.round(v * 10) / 10) + '?\nDespués ya no lo podrás cambiar tú.')) return false;
    const { data, error } = await client.rpc('ryder_hcp_enviar', { p_code: r.code, p_hcp: v });
    if(error){ alert(error.message || 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.'); const f = await traer(r.code).catch(() => null); if(f){ r = f; pintar(); } return false; }
    r = deFila(data); pintar(); return true;
  }
  async function hcpAdmin(nombre){
    const ya = r.hcpFed[nombre];
    const t = prompt('Hándicap de federación de ' + nombre + (ya != null ? ' (ahora ' + hcpTxt(ya) + '). Déjalo vacío para borrarlo' : ''), ya != null ? hcpTxt(ya) : '');
    if(t === null) return;
    const v = Number(String(t).trim().replace(',', '.'));
    if(String(t).trim() && (isNaN(v) || v < -10 || v > 54)){ alert('Número no válido'); return; }
    await cambiar(x => { x.hcpFed = Object.assign({}, x.hcpFed); if(String(t).trim()) x.hcpFed[nombre] = Math.round(v * 10) / 10; else delete x.hcpFed[nombre]; return null; });
  }
  async function quitar(nombre){
    await cambiar(x => { if(esCap(x, nombre)) return 'Un capitán no se puede quitar de la lista.'; x.equipos.forEach(e => { e.players = e.players.filter(n => n !== nombre); }); return null; });
  }
  async function pasar(nombre, i){
    await cambiar(x => { if(esCap(x, nombre)) return 'Un capitán no se puede pasar de equipo.'; x.equipos.forEach(e => { e.players = e.players.filter(n => n !== nombre); }); x.equipos[i].players.push(nombre); return null; });
  }


  // ---------- Añadir un jugador (solo el administrador) ----------
  async function abrirAnadir(i){
    anadiendo = i;
    const client = initSupabase();
    try {
      const { data } = await client.from('miembros').select('player_name').eq('grupo_id', r.grupoId || window.miPerfil.grupo_id);
      miembrosN = (data || []).map(m => m.player_name).filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));
    } catch(e){ miembrosN = []; }
    pintar();
    const n = document.getElementById('riAN'); if(n){ n.scrollIntoView({ block: 'center' }); }
  }
  function formAnadir(x){
    const e = x.equipos[anadiendo], dentro = x.equipos.reduce((a, q) => a.concat(q.players), []).map(norm);
    return '<div class="ri-tj ri-hcp ri-nuevo"><b>Añadir jugador al ' + esc(e.nombre) + '</b>'
      + '<label class="ri-lab" for="riAN">Nombre y apellidos</label><input id="riAN" class="ri-inp" type="text" list="riNombres" maxlength="60" autocomplete="off" placeholder="Escribe y elige">'
      + '<datalist id="riNombres">' + miembrosN.filter(n => dentro.indexOf(norm(n)) < 0).map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>'
      + '<label class="ri-lab" for="riAH">Hándicap de federación (si lo sabes)</label><input id="riAH" class="ri-inp" type="text" inputmode="decimal" maxlength="5" autocomplete="off" placeholder="Por ejemplo 14,3">'
      + '<button type="button" class="ri-btn ri-pri" data-ri="anadirok">Añadir</button>'
      + '<button type="button" class="ri-link" data-ri="anadirno">Cancelar</button></div>';
  }
  async function anadirJugador(){
    let nombre = String((document.getElementById('riAN') || {}).value || '').trim().replace(/\s+/g, ' ');
    const t = String((document.getElementById('riAH') || {}).value || '').trim(), v = Number(t.replace(',', '.'));
    if(!nombre){ alert('Escribe el nombre del jugador.'); return; }
    if(t && (isNaN(v) || v < -10 || v > 54)){ alert('Hándicap no válido'); return; }
    const socio = miembrosN.find(n => norm(n) === norm(nombre));
    if(socio) nombre = socio;
    else if(!await acgolfConfirmar(nombre + ' no está en tu grupo. Si no tiene cuenta, no le llegará el correo ni verá su partido. ¿Lo añado igualmente?')) return;
    const i = anadiendo;
    const ok = await cambiar(x => {
      if(x.equipos.some(e => e.players.some(n => norm(n) === norm(nombre)))) return nombre + ' ya está en la lista.';
      x.equipos[i].players.push(nombre);
      if(t){ x.hcpFed = Object.assign({}, x.hcpFed); x.hcpFed[nombre] = Math.round(v * 10) / 10; }
      return null;
    });
    if(ok){ anadiendo = -1; pintar(); }
  }

  // ---------- Normas de la Ryder (las eligen los dos capitanes; las ve el administrador) ----------
  const OPC = {
    p1: ['1. Tipo de partidos', [['ind', 'Todos individuales (uno contra uno)'], ['mix', 'Individuales y algunos por parejas']]],
    p4: ['4. Hándicap con el que se juega', [['fed', 'El de la Federación (cada jugador escribe el suyo en la app, antes de empezar)'], ['app', 'El de la app de golf']]],
    p6: ['6. Si los dos equipos terminan con los mismos puntos', [['copa', 'La copa se comparte'], ['hoyos', 'Gana quien haya ganado más hoyos en total'], ['desempate', 'Un hoyo de desempate entre un jugador de cada equipo']]]
  };
  const CORTO = { ind: 'Individuales', mix: 'Individuales y parejas', fed: 'Federación', app: 'App de golf', copa: 'Copa compartida', hoyos: 'Más hoyos ganados', desempate: 'Hoyo de desempate' };
  const miEquipoCap = x => x.equipos.findIndex(e => e.capitan && norm(e.capitan) === norm(yo()));
  function tarjetaNormas(x){
    const mi = miEquipoCap(x), hechas = [1, 2].filter(k => x.normas[k] && x.normas[k].p1).length;
    return '<div class="ri-tj ri-hcp"><b>Normas de la Ryder</b><small>' + (mi >= 0
      ? (x.normas[mi + 1] ? 'Ya has enviado tu elección. La puedes cambiar hasta que se preparen los partidos.' : 'Eres capitán del ' + esc(x.equipos[mi].nombre) + '. Lee las normas y elige.')
      : 'Han elegido ' + hechas + ' de 2 capitanes.') + '</small>'
      + '<button type="button" class="ri-btn ri-pri" data-ri="normas">' + (mi >= 0 ? (x.normas[mi + 1] ? 'Ver o cambiar mi elección' : 'Leer las normas y elegir') : 'Ver las normas y lo que han elegido') + '</button>'
      + (admin() ? '<button type="button" class="ri-btn ri-sec" data-ri="normaswa">Mandar el enlace de las normas a los capitanes</button>' : '') + '</div>';
  }
  function tablaNormas(x){
    const [A, B] = x.equipos, nA = x.normas[1] || {}, nB = x.normas[2] || {};
    const fila = (t, k) => '<span class="rn-t">' + t + '</span><span>' + (nA[k] ? esc(CORTO[nA[k]]) : '<i>Sin elegir</i>') + '</span><span>' + (nB[k] ? esc(CORTO[nB[k]]) : '<i>Sin elegir</i>') + '</span>';
    const dif = ['p1', 'p4', 'p6'].filter(k => nA[k] && nB[k] && nA[k] !== nB[k]).map(k => OPC[k][0].split('. ')[0]);
    const listo = ['p1', 'p4', 'p6'].every(k => nA[k] && nB[k] && nA[k] === nB[k]);
    return '<div class="ri-tj"><b style="font:900 19px Archivo,system-ui,sans-serif">Normas: lo que han elegido</b><div class="rn-tab">'
      + '<span></span><span class="rn-h" style="color:' + esc(A.color) + '">' + esc(A.nombre) + '</span><span class="rn-h" style="color:' + esc(B.color) + '">' + esc(B.nombre) + '</span>'
      + fila('1. Partidos', 'p1') + fila('4. Hándicap', 'p4') + fila('6. Empate', 'p6')
      + '<span class="rn-t">Aprobado</span><span>' + (nA.t ? 'Sí' : '<i>Falta</i>') + '</span><span>' + (nB.t ? 'Sí' : '<i>Falta</i>') + '</span></div>'
      + (dif.length ? '<div class="rn-av">En el punto ' + dif.join(' y ') + ' no coinciden. Hay que hablarlo.</div>'
        : listo ? '<div class="rn-av rn-ok">Los dos capitanes están de acuerdo en todo.</div>' : '') + '</div>';
  }
  function pintarNormas(o){
    const x = r, mi = miEquipoCap(x), puede = mi >= 0;
    const fijo = (t, c) => '<div class="ri-tj rn-n"><b>' + t + '</b> ' + c + '</div>';
    const grupo = k => '<div class="ri-tj rn-n"><b>' + OPC[k][0] + '</b>' + OPC[k][1].map(([v, t]) => '<button type="button" class="rn-op' + (selN[k] === v ? ' sel' : '') + '"' + (puede ? ' data-ri="nopt" data-k="' + k + '" data-v="' + v + '"' : ' disabled') + '><span class="rn-pt"></span>' + esc(t) + '</button>').join('')
      + (k === 'p4' ? '<small>En cada partido, quien tiene menos hándicap sale con 0 golpes. El otro recibe la diferencia, en los hoyos más difíciles.</small>' : '') + '</div>';
    o.innerHTML = '<div class="ri-in">' + cabecera(x).replace('Ryder Cup</div>', 'Normas de la Ryder</div>')
      + (mi >= 0 ? '<div class="ri-dat">Eres capitán del <b style="color:' + esc(x.equipos[mi].color) + '">' + esc(x.equipos[mi].nombre) + '</b>. Lee las normas y elige.</div>' : '')
      + (mi < 0 ? tablaNormas(x) : '') + grupo('p1')
      + fijo('2. Modo de juego: match play.', 'Se juega hoyo a hoyo. No se suman los golpes de toda la vuelta.')
      + fijo('3. Puntos por partido.', 'Partido ganado: 1 punto para su equipo. Partido empatado: medio punto para cada equipo.')
      + grupo('p4')
      + fijo('5. Cómo se puntúa un partido.', 'Gana cada hoyo quien lo hace en menos golpes netos. Si empatan, nadie suma. Gana el partido quien gane más hoyos. Se dice «2 arriba», o «3 y 2» si gana con 3 de ventaja y quedaban 2 hoyos. Si tras el 18 van igualados, es empate.')
      + grupo('p6')
      + fijo('7. Cómo se apunta el partido.', 'Cada partido tiene su propia pantalla en la app. Cualquiera de los dos jugadores apunta los golpes de los dos, hoyo a hoyo, y los dos lo comprueban antes de guardar. Al terminar se pulsa «Finalizar partido».')
      + (puede ? '<button type="button" class="ri-btn ri-pri" data-ri="norenviar">' + (x.normas[mi + 1] ? 'Apruebo y cambio mi elección' : 'Apruebo y envío mi elección') + '</button>' : '')
      + (mi >= 0 ? tablaNormas(x) : '')
      + '<button type="button" class="ri-link" data-ri="volverNormas">Volver</button></div>';
  }
  async function enviarNormas(){
    const client = initSupabase(); if(!client || !r) return false;
    const faltan = ['p1', 'p4', 'p6'].filter(k => !selN[k]).map(k => OPC[k][0].split('. ')[0]);
    if(faltan.length){ alert('Te falta elegir en el punto ' + faltan.join(', ') + '.'); return false; }
    const { data, error } = await client.rpc('ryder_normas_enviar', { p_code: r.code, p_p1: selN.p1, p_p4: selN.p4, p_p6: selN.p6 });
    if(error){ alert(error.message || 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.'); return false; }
    r = deFila(data); alert('¡Hecho! Tu elección está enviada.'); pintar(); return true;
  }

  // ---------- Elección de capitanes: las partidas se eligen por turnos ----------
  // Un capitán pone un jugador y el otro contesta; en la partida siguiente empieza el contrario.
  function turno(x){
    const el = x.eleccion, ps = (el && el.partidas) || [], usados = [];
    ps.forEach(p => { if(p.a) usados.push(p.a); if(p.b) usados.push(p.b); });
    const ult = ps[ps.length - 1], abierta = !!ult && (!ult.a || !ult.b);
    const total = Math.min(x.equipos[0].players.length, x.equipos[1].players.length);
    const lado = abierta ? (ult.a ? 1 : 0) : ((el ? el.empieza : 0) + ps.length) % 2;
    const fuera = ps.reduce((a, p) => a.concat([p.a, p.b].filter((n, k) => n && !x.equipos[k].players.includes(n))), []);
    return { ps, abierta, total, lado, usados, fuera, hechas: usados.length, fin: !abierta && ps.length >= total,
      libres: k => x.equipos[k].players.filter(n => !usados.includes(n)) };
  }
  const hcpFedTxt = (x, n) => x.hcpFed[n] != null ? 'HCP Fed ' + hcpTxt(x.hcpFed[n]) : 'HCP Fed sin poner';
  function tarjetaElec(x){
    const mi = miEquipoCap(x);
    if(!admin() && mi < 0) return '';
    if(!x.eleccion && !admin()) return '';
    let t = 'Los capitanes eligen las partidas por turnos, cada uno desde su móvil.';
    if(x.eleccion){ const u = turno(x); t = u.fin ? 'Ya están elegidas las ' + u.ps.length + ' partidas.' : (u.lado === mi ? '¡Te toca elegir!' : 'Le toca al capitán del ' + esc(x.equipos[u.lado].nombre) + '.'); }
    return '<div class="ri-tj ri-hcp"><b>Elección de capitanes</b><small>' + t + '</small><button type="button" class="ri-btn ri-pri" data-ri="elec">Ver la elección</button></div>';
  }
  function filaPartida(x, p, i){
    const lado = (n, k) => '<span class="re-j" style="--c:' + esc(x.equipos[k].color) + '">' + (n ? esc(n) : '<i>Falta</i>') + '</span>';
    return '<div class="re-p"><small>Partida ' + (i + 1) + '</small><div class="re-d">' + lado(p.a, 0) + lado(p.b, 1) + '</div></div>';
  }
  function pintarElec(o){
    const x = r, mi = miEquipoCap(x);
    let h = '<div class="ri-in re"><button type="button" class="ri-x" data-ri="cerrar" aria-label="Cerrar">✕</button><div class="ri-k">Ryder Cup</div><h1 class="ri-h">Elegir partidas</h1><div class="ri-dat">' + esc(datosTxt(x)) + '</div>';
    if(!x.eleccion){
      const [A, B] = x.equipos, a = A.players.length, b = B.players.length;
      h += '<div class="ri-tj"><div class="ri-dat" style="color:#F2F4F5">' + esc(A.nombre) + ': <b>' + a + '</b> jugadores · ' + esc(B.nombre) + ': <b>' + b + '</b> jugadores.<br>Saldrán <b>' + Math.min(a, b) + '</b> partidas individuales.' + (a !== b ? ' Sobran ' + Math.abs(a - b) + ' del ' + esc((a > b ? A : B).nombre) + '.' : '') + '</div></div>';
      h += admin() ? '<div class="ri-dat">Antes de empezar, quita de la lista a quien no venga. ¿Quién empieza?</div>'
        + '<button type="button" class="ri-btn ri-pri" data-ri="elecempezar" data-i="2">Sortear quién empieza</button>'
        + x.equipos.map((e, k) => '<button type="button" class="ri-btn ri-sec" data-ri="elecempezar" data-i="' + k + '">Empieza ' + esc(e.nombre) + '</button>').join('')
        : '<div class="ri-vacio">Todavía no ha empezado.</div>';
    } else {
      const u = turno(x), e = x.equipos[u.lado], puede = !u.fin && !u.fuera.length && (admin() || mi === u.lado);
      if(u.fuera.length) h += '<div class="rn-av">' + esc(u.fuera.join(', ')) + ' ya no está en la lista. ' + (admin() ? 'Deshaz su elección.' : 'Avisa al organizador.') + '</div>';
      if(u.fin) h += '<div class="ri-tj ri-ok"><b>¡Partidas elegidas!</b><span>' + (admin() ? 'Revísalas y pulsa «Crear las partidas».' : 'El organizador las creará.') + '</span></div>';
      else {
        const rival = u.abierta ? (u.lado ? u.ps[u.ps.length - 1].a : u.ps[u.ps.length - 1].b) : '';
        const num = u.abierta ? u.ps.length : u.ps.length + 1;
        h += '<div class="ri-tj re-t" style="--c:' + esc(e.color) + '"><b>' + (mi === u.lado ? 'Te toca elegir' : 'Elige el capitán del ' + esc(e.nombre)) + '</b><small>Partida ' + num + ' de ' + u.total + ': '
          + (rival ? 'quién juega contra ' + esc(rival) + ' (' + esc(hcpFedTxt(x, rival)) + ')' : 'poner el primer jugador') + '</small></div>';
      }
      if(puede) h += '<div class="ri-tj"><small class="re-k">Jugadores libres del ' + esc(e.nombre) + '</small><div class="ri-li">'
        + u.libres(u.lado).map(n => '<div><span>' + esc(n) + '<small class="re-h">' + esc(hcpFedTxt(x, n)) + '</small></span><button type="button" class="re-el" data-ri="elecop" data-n="' + esc(n) + '">Elegir</button></div>').join('') + '</div></div>';
      if(u.ps.length) h += '<div class="ri-tj"><small class="re-k">Partidas elegidas</small>' + u.ps.map((p, i) => filaPartida(x, p, i)).join('') + '</div>';
      if(admin()){
        h += '<div class="ri-adm"><h3>Solo administrador</h3>'
          + (u.fin && !u.fuera.length ? '<button type="button" class="ri-btn ri-pri" data-ri="eleccrear">Crear las partidas</button>' : '')
          + '<button type="button" class="ri-btn ri-sec" data-ri="elecwa">Mandar el enlace a los capitanes</button>'
          + (u.hechas ? '<button type="button" class="ri-btn ri-sec" data-ri="elecdeshacer">Deshacer la última elección</button>' : '')
          + '<button type="button" class="ri-link" data-ri="elecborrar">Empezar de cero</button></div>';
      }
    }
    o.innerHTML = h + '<button type="button" class="ri-link" data-ri="elecvolver">Volver</button></div>';
  }
  async function elegir(nombre){
    const client = initSupabase(); if(!client || !r || !r.eleccion) return;
    if(!await acgolfConfirmar('¿Eliges a ' + nombre + '?')) return;
    const { data, error } = await client.rpc('ryder_elegir', { p_code: r.code, p_jugador: nombre, p_paso: turno(r).hechas });
    if(error){ alert(error.message || 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.'); const f = await traer(r.code).catch(() => null); if(f) r = f; }
    else r = deFila(data);
    pintar();
  }
  async function deshacer(){
    await cambiar(x => {
      if(!x.eleccion) return 'No hay nada que deshacer.';
      const ps = x.eleccion.partidas.map(p => Object.assign({}, p)), p = ps[ps.length - 1];
      if(!p) return 'No hay nada que deshacer.';
      if(p.a && p.b) delete p[((x.eleccion.empieza + ps.length - 1) % 2) ? 'a' : 'b'];  // se quita la contestación
      else ps.pop();
      x.eleccion = { empieza: x.eleccion.empieza, partidas: ps }; return null;
    });
  }

  // ---------- Pantalla ----------
  function ventana(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.className = 'ri-ov'; ov.id = 'riOverlay'; ov.hidden = true;
    ov.addEventListener('click', alTocar);
    document.body.appendChild(ov);
    return ov;
  }
  function cabecera(x){
    return '<button type="button" class="ri-x" data-ri="cerrar" aria-label="Cerrar">✕</button><div class="ri-k">Ryder Cup</div>'
      + '<h1 class="ri-h">' + esc(x ? tituloDe(x) : 'Ryder Cup') + '</h1>' + (x ? '<div class="ri-dat">' + esc(datosTxt(x)) + '</div>' : '');
  }
  function pintar(){
    const o = ventana();
    if(creando){ pintarCrear(o); return; }
    if(editando && r){ pintarEditar(o); return; }
    if(verNormas && r && !esInvitado()){ pintarNormas(o); return; }
    if(verElec && r && !esInvitado() && (admin() || miEquipoCap(r) >= 0)){ pintarElec(o); return; }
    if(esInvitado()){
      o.innerHTML = '<div class="ri-in">' + cabecera(null) + '<div class="ri-tj"><b style="font:900 21px Archivo,system-ui,sans-serif">Para apuntarte necesitas tu cuenta</b>'
        + '<div class="ri-dat" style="color:#F2F4F5">En la Ryder no se admiten invitados. Crea tu cuenta en acgolf (es gratis y lleva un minuto) y vuelve a pulsar tu enlace de WhatsApp. Si ya la has creado y confirmado, te llevaremos a tu equipo.</div></div>'
        + '<button type="button" class="ri-btn ri-pri" data-ri="cuenta">Crear mi cuenta</button></div>';
      return;
    }
    if(!r){
      o.innerHTML = '<div class="ri-in">' + cabecera(null) + '<div class="ri-vacio">' + (pedida
        ? 'No encontramos esta inscripción.<br>Puede que sea de un grupo en el que no estás, que el organizador la haya borrado o que el enlace esté cortado. Pídele que te lo mande otra vez.'
        : 'Todavía no hay ninguna inscripción abierta.') + '</div>'
        + (admin() ? '<button type="button" class="ri-btn ri-pri" data-ri="nueva">Abrir una inscripción</button>' : '') + '</div>';
      return;
    }
    const mi = dondeEstoy(r), x = r;
    const idxElegido = elegido ? x.equipos.findIndex(e => norm(e.nombre) === elegido) : -1;
    const todos = x.equipos.reduce((a, e) => a.concat(e.players), []), faltan = todos.filter(n => x.hcpFed[n] == null).length;
    let h = '<div class="ri-in">' + cabecera(x)
      + (admin() ? '<div class="ri-tj ri-hcp"><b>Hándicap de federación</b><small>Enviados: <b style="display:inline;font-size:15px;color:#C6F24E">' + (todos.length - faltan) + ' de ' + todos.length + '</b>. Toca «HCP» junto a un nombre para escribirlo o corregirlo.</small>'
        + '<button type="button" class="ri-btn ri-pri" data-ri="hcpwa">Pedir el hándicap por WhatsApp</button></div>' : '')
      + bandaCapitanes(x) + tarjetaElec(x) + ((admin() || miEquipoCap(x) >= 0) ? tarjetaNormas(x) : '') + marcador(x);
    if(x.cerrada && mi < 0){
      h += '<div class="ri-tj"><b style="font:900 19px Archivo,system-ui,sans-serif">La lista está cerrada</b><div class="ri-dat">Ya no se admiten más jugadores. Habla con el organizador.</div></div>';
    } else if(mi >= 0){
      h += '<div class="ri-tj ri-ok"><b>¡Estás apuntado con el ' + esc(x.equipos[mi].nombre.toUpperCase()) + '!</b><span>Te avisaremos cuando se cierre la lista.</span></div>';
      const mio = miNombreLista(x), fed = mio ? x.hcpFed[mio] : undefined;
      h += fed != null
        ? '<div class="ri-tj ri-hcp"><b>🔒 Tu hándicap de federación: ' + esc(hcpTxt(fed)) + '</b><small>Ya está enviado. Si hay un error, díselo al organizador.</small></div>'
        : '<div class="ri-tj ri-hcp"><b>Tu hándicap de federación</b><small>Escríbelo tal como sale en tu app de la Federación. Solo puedes enviarlo una vez.</small>'
          + '<input id="riHcp" class="ri-inp" type="text" inputmode="decimal" maxlength="5" placeholder="Por ejemplo 14,3" autocomplete="off">'
          + '<button type="button" class="ri-btn ri-pri" data-ri="hcpenviar">Enviar mi hándicap</button></div>';
      if(!x.cerrada) h += '<button type="button" class="ri-btn ri-sec" data-ri="ap" data-i="' + (1 - mi) + '">Cambiarme al ' + esc(x.equipos[1 - mi].nombre.toUpperCase()) + '</button>'
        + '<button type="button" class="ri-link" data-ri="salir">Quitarme de la lista</button>';
    } else {
      const i = idxElegido >= 0 ? idxElegido : -1;
      if(i >= 0){
        h += '<div class="ri-tj"><div class="ri-eq"><span class="ri-pt" style="background:' + esc(x.equipos[i].color) + '"></span><div><b>Vas con el ' + esc(x.equipos[i].nombre.toUpperCase()) + '</b><small>Equipo elegido desde el enlace</small></div></div>'
          + '<div class="ri-nom">' + esc(yo() || 'Falta tu nombre') + '</div></div>'
          + '<button type="button" class="ri-btn ri-pri" data-ri="ap" data-i="' + i + '">Apuntarme al ' + esc(x.equipos[i].nombre.toUpperCase()) + '</button>'
          + '<button type="button" class="ri-btn ri-sec" data-ri="ap" data-i="' + (1 - i) + '">Cambiar al ' + esc(x.equipos[1 - i].nombre.toUpperCase()) + '</button>';
      } else {
        h += '<div class="ri-tj"><div class="ri-nom" style="margin-top:0">¿Con quién juegas?</div><div class="ri-dat">' + esc(yo()) + '</div></div>'
          + x.equipos.map((e, k) => '<button type="button" class="ri-btn ' + (k ? 'ri-sec' : 'ri-pri') + '" data-ri="ap" data-i="' + k + '">Soy del ' + esc(e.nombre.toUpperCase()) + '</button>').join('');
      }
    }
    if(admin() && anadiendo >= 0) h += formAnadir(x);
    h += '<div class="ri-dos">' + x.equipos.map((e, k) => '<div class="ri-tj"><div class="ri-eq"><span class="ri-pt" style="background:' + esc(e.color) + '"></span><b style="font-size:18px">' + esc(e.nombre.toUpperCase()) + '</b></div>'
      + '<div class="ri-cnt">' + e.players.length + '</div><div class="ri-li">'
      + (e.players.filter(n => !(e.capitan && norm(n) === norm(e.capitan))).length ? e.players.filter(n => !(e.capitan && norm(n) === norm(e.capitan))).map(n => '<div><span class="' + (norm(n) === norm(yo()) ? 'yo' : '') + '">' + esc(n) + (x.hcpFed[n] != null ? ' <small class="ri-hc">HCP Fed ' + esc(hcpTxt(x.hcpFed[n])) + '</small>' : '') + '</span>'
        + (admin() ? '<span><button type="button" class="ri-mini" data-ri="hcp" data-n="' + esc(n) + '" title="Hándicap de federación">HCP</button> <button type="button" class="ri-mini" data-ri="pasar" data-n="' + esc(n) + '" data-i="' + (1 - k) + '" title="Pasar al otro equipo">↔</button> <button type="button" class="ri-mini" data-ri="quitar" data-n="' + esc(n) + '" title="Quitar">✕</button></span>' : '') + '</div>').join('') : '<div class="vacio">Nadie más todavía</div>')
      + '</div>' + (admin() ? '<button type="button" class="ri-btn ri-sec ri-mas" data-ri="anadir" data-i="' + k + '">＋ Añadir jugador</button>' : '') + '</div>').join('') + '</div>';
    if(admin()){
      h += '<div class="ri-adm"><h3>Solo administrador</h3>'
        + '<button type="button" class="ri-btn ri-pri" data-ri="wa">Mandar al WhatsApp</button>'
        + '<button type="button" class="ri-btn ri-sec" data-ri="watexto">Mandar solo el texto al WhatsApp</button>'
        + '<button type="button" class="ri-btn ri-sec" data-ri="copiar">Copiar el mensaje</button>'
        + '<button type="button" class="ri-btn ri-pri" data-ri="preparar">' + (x.cerrada ? 'Preparar los partidos' : 'Cerrar la lista y preparar los partidos') + '</button>'
        + '<button type="button" class="ri-btn ri-sec" data-ri="editar">Cambiar día y campo</button>'
        + '<button type="button" class="ri-btn ri-sec" data-ri="cerrarlista">' + (x.cerrada ? 'Abrir la lista otra vez' : 'Cerrar la lista') + '</button>'
        + '<button type="button" class="ri-link" data-ri="borrar">Borrar esta inscripción</button></div>';
    }
    o.innerHTML = h + '</div>';
    prepararImagen();
  }
  const iniciales = n => String(n || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join('');
  function bandaCapitanes(x){
    if(!x.equipos.some(e => e.capitan)) return '';
    return '<div class="ri-caps">' + x.equipos.map(e => e.capitan
      ? '<div class="ri-capt" style="--c:' + esc(e.color) + '"><span class="ri-ini">' + esc(iniciales(e.capitan)) + '</span>'
        + '<small>Capitán del ' + esc(e.nombre) + '</small><b>' + esc(e.capitan) + '</b>'
        + '<div class="ri-caph"><span>HCP Fed ' + (x.hcpFed[e.capitan] != null ? '<b class="ri-hc">' + esc(hcpTxt(x.hcpFed[e.capitan])) + '</b>' : '<em>sin poner</em>') + '</span>'
        + (admin() ? '<button type="button" class="ri-mini ri-caph-b" data-ri="hcp" data-n="' + esc(e.capitan) + '" title="Hándicap de federación">HCP</button>' : '') + '</div></div>' : '').join('<span class="ri-vs">VS</span>') + '</div>';
  }
  // ---------- Marcador de apuntados (pica a los del otro equipo, siempre con buen humor) ----------
  function frase(x){
    const [A, B] = x.equipos, a = A.players.length, b = B.players.length, d = Math.abs(a - b);
    if(a + b === 0) return '¡Nadie se ha apuntado todavía! ¿Quién será el primero?';
    if(a === b) return '¡Empate a ' + a + '! Quien se apunte ahora inclina la balanza.';
    const [L, P] = a > b ? [A, B] : [B, A];
    if(d === 1) return '¡Muy igualado! El ' + L.nombre + ' va por delante por uno solo. ' + P.nombre + ', ¿os vais a dejar?';
    if(d <= 3) return '¡El ' + L.nombre + ' va por delante por ' + d + '! ' + P.nombre + ', ¿os vais a dejar?';
    return '¡El ' + L.nombre + ' arrasa, ' + d + ' de ventaja! ' + P.nombre + ', ¿os quedáis mirando?';
  }
  function marcador(x){
    const [A, B] = x.equipos, a = A.players.length, b = B.players.length, t = (a + b) || 1;
    return '<div class="ri-tj ri-mar"><div class="ri-k" style="text-align:center">Marcador de apuntados</div>'
      + '<div class="ri-nums"><div><small>' + esc(A.nombre.toUpperCase()) + '</small><span>' + a + '</span></div><div style="text-align:right"><small>' + esc(B.nombre.toUpperCase()) + '</small><span>' + b + '</span></div></div>'
      + '<div class="ri-tira"><i style="width:' + (a + b ? a / t * 100 : 50) + '%;background:' + esc(A.color) + '"></i><i style="flex:1;background:' + esc(B.color) + '"></i></div>'
      + '<div class="ri-pica">' + esc(frase(x)) + '</div>'
      + (admin() ? '<button type="button" class="ri-btn ri-sec" data-ri="marcador" style="margin-top:14px">Mandar el marcador al WhatsApp</button>' : '') + '</div>';
  }
  function mensajeMarcador(){
    const e = r.equipos;
    return 'Marcador de la Ryder ' + e[0].nombre + ' – ' + e[1].nombre + ': ' + e[0].nombre + ' ' + e[0].players.length + ' – ' + e[1].nombre + ' ' + e[1].players.length + '.\n' + frase(r)
      + '\n\nElige tu equipo y apúntate en acgolf:\n→ Soy del ' + e[0].nombre.toUpperCase() + ': ' + enlaceEquipo(r, 0) + '\n→ Soy del ' + e[1].nombre.toUpperCase() + ': ' + enlaceEquipo(r, 1)
      + '\n\n¿No tienes cuenta? Créala gratis en acgolf.es y vuelve a pulsar tu enlace. No se admiten invitados.';
  }
  function pintarEditar(o){
    const hoy = new Date().toISOString().slice(0, 10);
    o.innerHTML = '<div class="ri-in">' + cabecera(r).replace('Ryder Cup</div>', 'Cambiar día y campo</div>')
      + '<label class="ri-lab">Día (déjalo vacío si aún no se sabe)<input id="riF" type="date" class="ri-inp" value="' + esc(r.fecha) + '" min="' + hoy + '"></label>'
      + '<label class="ri-lab">Campo (déjalo vacío si aún no se sabe)<input id="riC" class="ri-inp" maxlength="60" placeholder="Por confirmar" value="' + esc(r.campo) + '"></label>'
      + (r.abierta === undefined ? '' : '<label class="ri-check"><input type="checkbox" id="riAb"' + (r.abierta ? ' checked' : '') + '><span><b>Abrir a jugadores de otros grupos</b><br>Si lo dejas apagado, solo se apuntan los de tu grupo.</span></label>')
      + '<button type="button" class="ri-btn ri-pri" data-ri="guardarEd">Guardar</button>'
      + '<button type="button" class="ri-link" data-ri="volverEd">Volver</button></div>';
  }
  function pintarCrear(o){
    const hoy = new Date().toISOString().slice(0, 10);
    const paleta = k => '<div class="ri-cols">' + PALETA.map(([c, n]) => '<button type="button" class="ri-col' + (nuevoCol[k] === c ? ' sel' : '') + '" data-ri="col" data-k="' + k + '" data-c="' + c + '" style="background:' + c + '" aria-label="' + n + '"></button>').join('') + '</div>';
    o.innerHTML = '<div class="ri-in">' + cabecera(null).replace('Ryder Cup</h1>', 'Publica tu Ryder</h1>')
      + '<div class="ri-dat">Pones los equipos y mandas dos enlaces al WhatsApp: cada jugador pulsa el suyo y elige con quién juega.</div>'
      + '<label class="ri-lab">Nombre del evento (puedes dejarlo vacío)<input id="riT" class="ri-inp" maxlength="40" placeholder="Ryder Cup" value="' + esc(nuevoTxt.t) + '"></label>'
      + '<label class="ri-lab">Equipo 1<input id="riE1" class="ri-inp" maxlength="24" value="' + esc(nuevoTxt.e1) + '"></label>' + paleta(0)
      + '<label class="ri-lab">Capitán del equipo 1 (nombre completo, puedes dejarlo vacío)<input id="riK1" class="ri-inp" maxlength="60" value="' + esc(nuevoTxt.k1) + '"></label>'
      + '<label class="ri-lab">Equipo 2<input id="riE2" class="ri-inp" maxlength="24" value="' + esc(nuevoTxt.e2) + '"></label>' + paleta(1)
      + '<label class="ri-lab">Capitán del equipo 2 (nombre completo, puedes dejarlo vacío)<input id="riK2" class="ri-inp" maxlength="60" value="' + esc(nuevoTxt.k2) + '"></label>'
      + '<label class="ri-lab">Día (puedes dejarlo vacío)<input id="riF" type="date" class="ri-inp" min="' + hoy + '" value="' + esc(nuevoTxt.f) + '"></label>'
      + '<label class="ri-lab">Campo (puedes dejarlo vacío)<input id="riC" class="ri-inp" maxlength="60" placeholder="Por confirmar" value="' + esc(nuevoTxt.c) + '"></label>'
      + '<label class="ri-check"><input type="checkbox" id="riAb"' + (nuevoTxt.ab ? ' checked' : '') + '><span><b>Abrir a jugadores de otros grupos</b><br>Apagado: cada grupo tiene su propia Ryder y solo se apuntan los de tu grupo.</span></label>'
      + '<button type="button" class="ri-btn ri-pri" data-ri="crear">Abrir la inscripción</button>'
      + '<button type="button" class="ri-link" data-ri="atras">Volver</button></div>';
  }
  const nuevoCol = ['#C8102E', '#1F4E9C'];
  const nuevoTxt = { t: '', e1: 'Rojos', e2: 'Azules', k1: '', k2: '', f: '', c: '', ab: false };
  function guardarForm(){
    const g = id => { const e = document.getElementById(id); return e ? e.value : ''; };
    nuevoTxt.t = g('riT'); nuevoTxt.e1 = g('riE1'); nuevoTxt.e2 = g('riE2'); nuevoTxt.k1 = g('riK1'); nuevoTxt.k2 = g('riK2'); nuevoTxt.f = g('riF'); nuevoTxt.c = g('riC');
    const ab = document.getElementById('riAb'); if(ab) nuevoTxt.ab = ab.checked;
  }
  function mensaje(){
    const e = r.equipos;
    return '¡Se abre la Ryder ' + e[0].nombre + ' – ' + e[1].nombre + '! Elige tu equipo y apúntate en acgolf. Un toque y listo:\n\n'
      + '→ Soy del ' + e[0].nombre.toUpperCase() + ': ' + enlaceEquipo(r, 0) + '\n'
      + '→ Soy del ' + e[1].nombre.toUpperCase() + ': ' + enlaceEquipo(r, 1) + '\n\n'
      + '¿No tienes cuenta? Créala gratis en acgolf.es y vuelve a pulsar tu enlace. No se admiten invitados.\n\n'
      + (e[0].capitan && e[1].capitan ? 'Capitanes: ' + e[0].capitan + ' (' + e[0].nombre + ') y ' + e[1].capitan + ' (' + e[1].nombre + ')\n' : '') + datosTxt(r);
  }
  // ---------- Imagen para WhatsApp (igual que la pantalla: capitanes, marcador y equipos) ----------
  function imagenPantalla(x){
    if(!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, rad){ const q = Array.isArray(rad) ? rad : [rad, rad, rad, rad], a = q[0], b = q.length > 1 ? q[1] : a, c = q.length > 2 ? q[2] : a, d = q.length > 3 ? q[3] : b; this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, b); this.arcTo(x + w, y + h, x, y + h, c); this.arcTo(x, y + h, x, y, d); this.arcTo(x, y, x + w, y, a); this.closePath(); };
    // Colores de la imagen: los del diseño nuevo cuando está puesto (los de cada equipo no cambian)
    const K = document.documentElement.classList.contains('in-on')
      ? { bg: '#0A0C10', card: '#17233D', line: 'rgba(217,190,122,.45)', acc: '#E9CF8C', ink: '#F4F1E8', mut: '#B5BFD0', aro: '#0A0C10' }
      : { bg: K.bg, card: K.card, line: K.line, acc: K.acc, ink: K.ink, mut: K.mut, aro: K.aro };
    const W = 1080, P = 48, F = 'Archivo, system-ui, sans-serif';
    const lista = x.equipos.map(e => e.players.filter(n => !(e.capitan && norm(n) === norm(e.capitan))));
    const filas = Math.max(1, ...lista.map(l => Math.min(l.length, 14)));
    const tieneCap = x.equipos.some(e => e.capitan);
    const H = 150 + 160 + (tieneCap ? 250 : 0) + 330 + 110 + filas * 46 + 150;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rr = (px, py, w, h, rad, fill, line, lw) => { g.beginPath(); g.roundRect(px, py, w, h, rad); if(fill){ g.fillStyle = fill; g.fill(); } if(line){ g.strokeStyle = line; g.lineWidth = lw || 2; g.stroke(); } };
    const tx = (t, px, py, font, col, al) => { g.font = font; g.fillStyle = col; g.textAlign = al || 'left'; g.fillText(t, px, py); };
    const corta = (t, max, font) => { g.font = font; while(g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2); return t; };
    g.fillStyle = K.bg; g.fillRect(0, 0, W, H);
    let y = 90;
    tx('RYDER CUP', P, y, '800 28px ' + F, K.acc); y += 66;
    tx((x.equipos[0].nombre + ' – ' + x.equipos[1].nombre).toUpperCase(), P, y, '900 66px ' + F, K.ink); y += 46;
    tx(datosTxt(x), P, y, '500 30px Barlow, system-ui, sans-serif', K.mut); y += 40;
    if(tieneCap){
      const w = (W - 2 * P - 20) / 2;
      x.equipos.forEach((e, k) => {
        const px = P + k * (w + 20);
        rr(px, y, w, 210, 26, K.card, K.line, 2);
        g.fillStyle = e.color; g.beginPath(); g.roundRect(px, y, w, 10, [26, 26, 0, 0]); g.fill();
        g.beginPath(); g.arc(px + w / 2, y + 66, 38, 0, 7); g.fillStyle = K.aro; g.fill(); g.lineWidth = 5; g.strokeStyle = e.color; g.stroke();
        tx(iniciales(e.capitan), px + w / 2, y + 78, '900 30px ' + F, K.ink, 'center');
        tx(('CAPITÁN DEL ' + e.nombre).toUpperCase(), px + w / 2, y + 140, '800 20px ' + F, K.acc, 'center');
        tx(corta(e.capitan || '', w - 30, '900 26px ' + F), px + w / 2, y + 180, '900 26px ' + F, K.ink, 'center');
      });
      y += 250;
    }
    // marcador
    const [A, B] = x.equipos, a = A.players.length, b = B.players.length, t = (a + b) || 1;
    rr(P, y, W - 2 * P, 300, 26, K.card, K.line, 2);
    tx('MARCADOR DE APUNTADOS', W / 2, y + 52, '800 22px ' + F, K.acc, 'center');
    tx(A.nombre.toUpperCase(), P + 34, y + 104, '800 22px ' + F, K.mut);
    tx(B.nombre.toUpperCase(), W - P - 34, y + 104, '800 22px ' + F, K.mut, 'right');
    tx(String(a), P + 34, y + 176, '900 84px ' + F, K.ink);
    tx(String(b), W - P - 34, y + 176, '900 84px ' + F, K.ink, 'right');
    const bw = W - 2 * P - 68, bx = P + 34, by = y + 200;
    rr(bx, by, bw, 18, 9, B.color); g.save(); g.beginPath(); g.roundRect(bx, by, bw, 18, 9); g.clip(); g.fillStyle = A.color; g.fillRect(bx, by, a + b ? bw * a / t : bw / 2, 18); g.restore();
    const fr = frase(x).split(' '); let l1 = '', l2 = '';
    fr.forEach(w2 => { g.font = '700 26px Barlow, system-ui, sans-serif'; if(g.measureText(l1 + ' ' + w2).width < bw && !l2) l1 += (l1 ? ' ' : '') + w2; else l2 += (l2 ? ' ' : '') + w2; });
    tx(l1, W / 2, y + 252, '700 26px Barlow, system-ui, sans-serif', K.ink, 'center');
    if(l2) tx(l2, W / 2, y + 284, '700 26px Barlow, system-ui, sans-serif', K.ink, 'center');
    y += 340;
    // equipos
    const w = (W - 2 * P - 20) / 2, alto = 110 + filas * 46;
    x.equipos.forEach((e, k) => {
      const px = P + k * (w + 20);
      rr(px, y, w, alto, 26, K.card, K.line, 2);
      g.beginPath(); g.arc(px + 36, y + 44, 10, 0, 7); g.fillStyle = e.color; g.fill();
      tx(e.nombre.toUpperCase(), px + 58, y + 53, '900 28px ' + F, K.ink);
      tx(String(e.players.length), px + w - 28, y + 56, '900 40px ' + F, K.acc, 'right');
      const l = lista[k];
      if(!l.length) tx('Nadie más todavía', px + 28, y + 112, '500 24px Barlow, system-ui, sans-serif', K.mut);
      l.slice(0, 14).forEach((n, i) => tx(corta(n, w - 56, '600 25px Barlow, system-ui, sans-serif'), px + 28, y + 112 + i * 46, '600 25px Barlow, system-ui, sans-serif', K.ink));
      if(l.length > 14) tx('… y ' + (l.length - 14) + ' más', px + 28, y + 112 + 14 * 46, '500 22px Barlow, system-ui, sans-serif', K.mut);
    });
    y += alto + 56;
    tx('Apúntate en acgolf.es · Solo Iscariotes, Cajapollos y Domingueros', W / 2, y, '700 24px Barlow, system-ui, sans-serif', K.mut, 'center');
    return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  // La imagen se prepara de antemano (así, al pulsar el botón, el móvil deja compartirla sin bloquearse)
  let imgClave = '', imgBlob = null, imgCalc = '';
  function prepararImagen(){
    if(!r || typeof imagenPantalla !== 'function') return;
    const clave = JSON.stringify(r.equipos.map(e => [e.nombre, e.capitan, e.players]));
    if(clave === imgClave || clave === imgCalc) return;
    imgCalc = clave;
    Promise.resolve(document.fonts && document.fonts.ready).catch(() => {}).then(() => imagenPantalla(r)).then(b => { imgBlob = b; imgClave = clave; }).catch(() => { imgBlob = null; });
  }
  function aviso(t){
    const d = document.createElement('div'); d.textContent = t; d.className = 'ri-toast';
    d.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:99999;background:#C6F24E;color:#111316;font:800 18px Archivo,system-ui,sans-serif;padding:16px 22px;border-radius:999px;max-width:90vw;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.5)';
    document.body.appendChild(d); setTimeout(() => d.remove(), 9000);
  }
  function soloTexto(texto){
    const u = 'https://wa.me/?text=' + encodeURIComponent(texto);
    if(!window.open(u, '_blank')) location.href = u;
  }
  // Manda imagen + enlaces. Todo síncrono al pulsar; si el móvil no deja compartir la foto, se manda el texto con los enlaces
  function mandarWA(texto){
    const blob = imgBlob;
    const movil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || '') && matchMedia('(pointer:coarse)').matches);
    if(blob && movil && navigator.share && navigator.canShare){
      let f = null; try { f = new File([blob], 'ryder.png', { type: 'image/png' }); } catch(e){}
      if(f && navigator.canShare({ files: [f] })){
        navigator.share({ files: [f], text: texto }).catch(e => { if(!(e && e.name === 'AbortError')) soloTexto(texto); });
        return;
      }
    }
    if(blob){ // ordenador: la foto se copia (para pegarla con Ctrl/Cmd+V en el chat) y también se baja; se abre WhatsApp con el texto
      try { if(navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => aviso('Foto copiada. En WhatsApp, pégala con Cmd+V (o Ctrl+V).')).catch(() => {}); } catch(e){}
      try { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = 'ryder.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); } catch(e){}
    }
    soloTexto(texto);
  }
  async function crear(){
    const client = initSupabase(); if(!client) return;
    const n1 = (document.getElementById('riE1').value || '').trim(), n2 = (document.getElementById('riE2').value || '').trim();
    if(!n1 || !n2 || norm(n1) === norm(n2)){ alert('Pon dos nombres de equipo distintos.'); return; }
    if(nuevoCol[0] === nuevoCol[1]){ alert('Elige un color distinto para cada equipo.'); return; }
    const x = { titulo: (document.getElementById('riT').value || '').trim(), fecha: document.getElementById('riF').value || '', campo: (document.getElementById('riC').value || '').trim(), cerrada: false,
      abierta: !!(document.getElementById('riAb') && document.getElementById('riAb').checked),
      equipos: [{ nombre: n1, color: nuevoCol[0] }, { nombre: n2, color: nuevoCol[1] }].map((e, k) => { const c = (document.getElementById(k ? 'riK2' : 'riK1').value || '').trim(); return Object.assign(e, { capitan: c, players: c ? [c] : [] }); }) };
    const { data, error } = await client.from('rounds').insert({ code: genRoundCode(), course_id: null, course_name: 'Ryder Cup', round_name: TAG, scoring_type: 'stableford', match_groups: aGrupos(x) })
      .select('id, code, match_groups, updated_at').single();
    if(error){ console.error(error); alert('No se pudo abrir la inscripción. Revisa la conexión.'); return; }
    r = deFila(data); creando = false; vigilar(); pintar();
  }
  async function alTocar(ev){
    const b = ev.target.closest('[data-ri]'); if(!b) return;
    const a = b.dataset.ri, i = Number(b.dataset.i);
    if(a === 'cerrar') return cerrar();
    if(a === 'cuenta'){ if(window.acgolfGuardarCuenta){ cerrar(); window.acgolfGuardarCuenta(); } return; }
    if(a === 'nueva'){ creando = true; return pintar(); }
    if(a === 'col'){ guardarForm(); nuevoCol[Number(b.dataset.k)] = b.dataset.c; return pintar(); }
    if(a === 'atras'){ creando = false; return pintar(); }
    if(a === 'crear') return crear();
    if(a === 'editar'){ editando = true; return pintar(); }
    if(a === 'volverEd'){ editando = false; return pintar(); }
    if(a === 'guardarEd'){
      const f = document.getElementById('riF').value || '', c = (document.getElementById('riC').value || '').trim();
      b.disabled = true;
      const ab = document.getElementById('riAb');
      const ok = await cambiar(x => { x.fecha = f; x.campo = c; if(ab && x.abierta !== undefined) x.abierta = ab.checked; return null; });
      if(ok) editando = false; else b.disabled = false;
      return pintar();
    }
    if(b.dataset.busy) return; b.dataset.busy = '1';
    try {
      if(a === 'ap') await apuntar(i);
      else if(a === 'salir'){ if(await acgolfConfirmar('¿Quitarte de la lista?')) await conmigo(0); }
      else if(a === 'normas'){ const mi = miEquipoCap(r), n = mi >= 0 ? (r.normas[mi + 1] || {}) : {}; selN = { p1: n.p1 || '', p4: n.p4 || '', p6: n.p6 || '' }; verNormas = true; pintar(); const o = ventana(); o.scrollTop = 0; }
      else if(a === 'nopt'){ selN[b.dataset.k] = b.dataset.v; const y = ov.scrollTop; pintar(); ov.scrollTop = y; }
      else if(a === 'norenviar') await enviarNormas();
      else if(a === 'volverNormas'){ verNormas = false; pintar(); }
      else if(a === 'hcpenviar'){ const i2 = document.getElementById('riHcp'); await enviarHcp(i2 ? i2.value : ''); }
      else if(a === 'hcp') await hcpAdmin(b.dataset.n);
      else if(a === 'quitar'){ if(await acgolfConfirmar('¿Quitar a ' + b.dataset.n + ' de la lista?')) await quitar(b.dataset.n); }
      else if(a === 'pasar') await pasar(b.dataset.n, i);
      else if(a === 'anadir') await abrirAnadir(i);
      else if(a === 'anadirok') await anadirJugador();
      else if(a === 'anadirno'){ anadiendo = -1; pintar(); }
      else if(a === 'preparar' && r.eleccion && !turno(r).fin){ alert('Los capitanes están eligiendo las partidas. Esperad a que terminen, o pulsa «Empezar de cero» en la elección.'); }
      else if(a === 'preparar'){
        if(!window.acgolfRyder || !window.acgolfRyder.desdeLista){ alert('No está disponible ahora mismo.'); }
        else if(!r.cerrada && !await acgolfConfirmar('Se cierra la lista y pasas a preparar los partidos. ¿Seguimos?')) { /* nada */ }
        else { const ok = r.cerrada || await cambiar(x => { x.cerrada = true; return null; }); if(ok){ const lista = r; cerrar(); window.acgolfRyder.desdeLista(lista); } }
      }
      else if(a === 'elec'){ verElec = true; pintar(); ventana().scrollTop = 0; }
      else if(a === 'elecvolver'){ verElec = false; pintar(); }
      else if(a === 'elecempezar'){
        const k = i === 2 ? (Math.random() < .5 ? 0 : 1) : i;
        if(await acgolfConfirmar('Empieza el ' + r.equipos[k].nombre + '. La lista se cierra y empieza la elección. ¿Seguimos?')) await cambiar(x => { if(x.eleccion) return 'La elección ya había empezado.'; x.cerrada = true; x.eleccion = { empieza: k, partidas: [] }; return null; });
      }
      else if(a === 'elecop') await elegir(b.dataset.n);
      else if(a === 'elecdeshacer') await deshacer();
      else if(a === 'elecborrar'){ if(await acgolfConfirmar('¿Borrar todas las partidas elegidas y empezar de cero?')) await cambiar(x => { x.eleccion = null; return null; }); }
      else if(a === 'elecwa') soloTexto('Capitanes: es hora de elegir las partidas de la Ryder. Pulsa el enlace, entra con tu cuenta y elige cuando te toque:\n' + base() + '?ryder=' + r.code + '&eleccion=1\n\nGracias.');
      else if(a === 'eleccrear'){
        if(!window.acgolfRyder || !window.acgolfRyder.desdeLista){ alert('No está disponible ahora mismo.'); }
        else if(!r.eleccion.creada || await acgolfConfirmar('¿Crear otra Ryder? Ya creaste una con estas partidas.')){ const lista = r; verElec = false; cerrar(); window.acgolfRyder.desdeLista(lista); }
      }
      else if(a === 'cerrarlista') await cambiar(x => { x.cerrada = !x.cerrada; return null; });
      else if(a === 'marcador') mandarWA(mensajeMarcador());
      else if(a === 'normaswa') soloTexto('Capitanes: aquí están las normas de la Ryder. Pulsa el enlace, entra con tu cuenta, lee las normas, elige y pulsa «Apruebo y envío mi elección»:\n' + base() + '?ryder=' + r.code + '&normas=1\n\nGracias.');
      else if(a === 'hcpwa') soloTexto('Para la Ryder necesito el hándicap de la FEDERACIÓN de cada uno. Pulsa el enlace, entra con tu cuenta y escríbelo en «Tu hándicap de federación» (solo se puede enviar una vez):\n' + base() + '?ryder=' + r.code + '\n\nLo tienes en tu app de la Federación. Gracias.');
      else if(a === 'wa') mandarWA(mensaje());
      else if(a === 'watexto') soloTexto(mensaje());
      else if(a === 'copiar'){ try { await navigator.clipboard.writeText(mensaje()); b.textContent = '¡Copiado!'; } catch(e){ prompt('Copia este mensaje:', mensaje()); } }
      else if(a === 'borrar'){
        if(await acgolfConfirmar('¿Borrar la inscripción?\nDesaparece para todos y no se puede deshacer.')){
          const res = await deleteSharedRound(r.code);
          if(!res || !res.ok) alert((res && res.msg) || 'No se pudo borrar');
          else { r = null; pintar(); }
        }
      }
    } finally { delete b.dataset.busy; }
  }

  async function abrir(code, equipo, porEnlace, aNormas, aElec){
    const o = ventana(); o.hidden = false; document.body.style.overflow = 'hidden'; creando = false; editando = false; verNormas = false; verElec = !!aElec;
    if(equipo !== undefined) elegido = norm(equipo);
    o.innerHTML = '<div class="ri-in"><div class="ri-vacio">Cargando…</div></div>';
    pedida = !!code && !!porEnlace;
    if(esInvitado()){ r = null; pedida = false; pintar(); return; }
    try { r = await traer(code || null); if(!r && code && !porEnlace) r = await traer(null); } catch(e){ r = null; }
    if(r){ vigilar() }
    borrarPend();
    if(r && aNormas && (admin() || miEquipoCap(r) >= 0)){ const mi = miEquipoCap(r), n = mi >= 0 ? (r.normas[mi + 1] || {}) : {}; selN = { p1: n.p1 || '', p4: n.p4 || '', p6: n.p6 || '' }; verNormas = true; }
    pintar();
  }
  function cerrar(){
    if(ov) ov.hidden = true; document.body.style.overflow = '';
    if(/[?&]ryder=/.test(location.search)){ try { history.replaceState(null, '', location.pathname); } catch(e){} }
  }
  // Para la entrada «Ryder Cup» (ryder.js): en qué momento está la inscripción de mi grupo (Carlos, 28-dic-2026)
  async function estadoEntrada(){
    const client = initSupabase(); if(!client) throw new Error('sin conexion');
    const { data, error } = await client.rpc('ryder_ins_leer', { p_code: null });
    if(error) throw error;
    if(!data) return null;
    const x = deFila(data), mi = dondeEstoy(x), cap = miEquipoCap(x), mio = miNombreLista(x);
    const manda = !!(window.miPerfil && window.miPerfil.es_admin && (!x.grupoId || x.grupoId === window.miPerfil.grupo_id));
    const [A, B] = x.equipos;
    let elec = 'no', meToca = false;
    if(x.eleccion){ const u = turno(x); elec = u.fin ? 'fin' : 'turno'; meToca = !u.fin && !u.fuera.length && cap === u.lado; }
    return { code: x.code, titulo: tituloDe(x), fecha: x.fecha, fechaTxt: fechaLarga(x.fecha), campo: x.campo, cerrada: x.cerrada, creada: !!(x.eleccion && x.eleccion.creada),
      nombreA: A.nombre, nombreB: B.nombre, nA: A.players.length, nB: B.players.length, miEquipo: mi >= 0 ? x.equipos[mi].nombre : '',
      faltaHcp: mi >= 0 && x.hcpFed[mio] == null, faltanNormas: cap >= 0 && !x.cerrada && !x.normas[cap + 1], admin: manda, capitan: cap >= 0, elec, meToca };
  }
  window.acgolfRyderIns = { estadoEntrada, _imagen: x => imagenPantalla(x || r), abrir: () => abrir(null, ''), abrirCodigo: code => abrir(code, '', true), abrirEleccion: code => abrir(code, '', false, false, true), abrirNormas: code => abrir(code, '', false, true),
    marcarCreada: async (code, ryderCode) => { if(r && r.code === code) await cambiar(x => { if(x.eleccion) x.eleccion.creada = ryderCode; return null; }); }, nueva: async otra => { await abrir(null, ''); if(!r || otra){ creando = true; pintar(); } else { editando = false; } }, cerrar };

  // Enlace de WhatsApp: ?ryder=CODIGO&equipo=betis. Se recuerda en el móvil (como la invitación del grupo) porque quien
  // no tiene cuenta tiene que registrarse y confirmar su correo, y en esa vuelta el enlace se pierde. Se abre en cuanto hay sesión.
  const qs = new URLSearchParams(location.search), cq = (qs.get('ryder') || '').trim().toUpperCase();
  if(cq){ try { localStorage.setItem(PEND, JSON.stringify({ c: cq, e: (qs.get('equipo') || ''), n: qs.get('normas') === '1', el: qs.get('eleccion') === '1', t: Date.now() })); } catch(e){} }
  const pend = leerPend();
  if(pend){
    let n = 0;
    const t = setInterval(() => {
      if(++n > 120){ clearInterval(t); return; }
      if(typeof initSupabase !== 'function' || !(window.miPerfil || esInvitado())) return;
      clearInterval(t);
      abrir(pend.c, pend.e || '', true, !!pend.n, !!pend.el);
    }, 500);
  }
  // Botón en el menú del Inicio, junto a «Ryder Cup» (en la app nueva de pruebas lo cubre la fila de «Jugar»)
  function ponerBoton(){
    if(document.getElementById('hmRyderIns')) return true;
    const ref = document.getElementById('hmRyder'); if(!ref) return false;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'home-menu-btn hm-ryder'; b.id = 'hmRyderIns';
    b.innerHTML = '<svg class="ico ry-ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0 0 19z" fill="#C8102E"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z" fill="#1F4E9C"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Apuntarme a la Ryder</span>' + (typeof icono === 'function' ? icono('flecha', 'hm-flecha') : '');
    b.onclick = () => window.acgolfRyderIns.abrir();
    ref.parentNode.insertBefore(b, ref.nextSibling);
    return true;
  }
  let nb = 0;
  const tb = setInterval(() => { if(ponerBoton() || ++nb > 120) clearInterval(tb); }, 1000);
  // Quien es de otro grupo no recibe avisos en directo: se refresca solo cada 10 segundos mientras está abierta
  setInterval(async () => {
    if(document.hidden || !r || !ov || ov.hidden || creando || editando || verNormas) return;
    const f = await traer(r.code).catch(() => null);
    if(f && f.updatedAt !== r.updatedAt){ r = f; pintar(); }
  }, 10000);
  // Durante la elección se refresca cada 3 segundos para que el turno pase solo de un capitán al otro
  setInterval(async () => {
    if(document.hidden || !verElec || !r || !ov || ov.hidden) return;
    const f = await traer(r.code).catch(() => null);
    if(f && verElec && f.updatedAt !== r.updatedAt){ const y = ov.scrollTop; r = f; pintar(); ov.scrollTop = y; }
  }, 3000);
  // Al volver a la app desde WhatsApp se refresca
  document.addEventListener('visibilitychange', async () => {
    if(document.hidden || !r || !ov || ov.hidden || creando || editando) return;
    const f = await traer(r.code).catch(() => null); if(f){ r = f; pintar(); }
  });
})();
