/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Americana: tres jugadores, cada uno con su bola, 6 puntos por hoyo ---
// Cada jugador la sigue en su móvil: uno crea la partida y a los tres les sale una tarjeta en el Inicio para entrar y jugar.
// CUALQUIERA de los tres anota (o corrige) los golpes de todos; se ve al momento en los tres móviles.
// No se puede pasar de hoyo sin tener anotados los tres. Tras el último hoyo, el primero que pulsa «Finalizar partida» la cierra para los tres.
// Las partidas cerradas se ven en Jugar > Americana > «Cerradas». No sale nada en acgolf TV, clasificación ni últimas partidas: solo esa tarjeta.
// NO cuenta para el hándicap, la liga ni ninguna clasificación. La app solo hace la cuenta: no mueve dinero.
// Se guarda como una fila de «rounds» sin campo (round_name «Americana»), igual que Cartas. Las cuentas están en americana-motor.js.
(function(){
  const M = window.AmericanaMotor;
  if(!M) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const $ = id => document.getElementById(id);
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const diaDe = iso => { const d = new Date(iso); return isNaN(d) ? '' : DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()]; };
  const euros = x => (Math.round(x * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const num = x => String(x).replace('.', ',');
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || '';
  const campos = () => (typeof COURSES !== 'undefined' ? COURSES : []);
  const campoDe = id => { const l = campos(); return l.find(c => c.id === id) || l.find(c => c.id === 'hato-verde') || l[0]; };

  let jugadoresGrupo = null; // { nombre: hándicap }
  async function cargarJugadores(){
    try {
      const client = initSupabase(); if(!client) return;
      const { data, error } = await client.rpc('jugadores_ryder');
      if(error || !data) return;
      jugadoresGrupo = {}; data.forEach(p => { jugadoresGrupo[p.name] = p.hcp == null ? null : Number(p.hcp); });
      if(vista === 'ajustes') pintar();
    } catch(e){ console.error('No se pudieron cargar los jugadores para la Americana', e); }
  }
  const nombresGrupo = () => (jugadoresGrupo && Object.keys(jugadoresGrupo).length ? Object.keys(jugadoresGrupo) : (typeof FAVORITE_PLAYERS !== 'undefined' ? FAVORITE_PLAYERS.slice() : [])).sort((a, b) => a.localeCompare(b, 'es'));
  const hcpDe = n => {
    if(jugadoresGrupo && Object.prototype.hasOwnProperty.call(jugadoresGrupo, n) && jugadoresGrupo[n] != null) return jugadoresGrupo[n];
    const h = Number((typeof FAVORITE_HANDICAPS !== 'undefined' ? FAVORITE_HANDICAPS : {})[n]); return isNaN(h) ? 0 : h;
  };

  // ---------- Estado ----------
  // p = { campo, cuantos:'18'|'ida'|'vuelta', neto, arrastre, valor, jug:[{nombre,hcp}×3], golpes:[[a,b,c]|null…], tocados:[[b,b,b]…], hoyo }
  let p = null, vista = 'ajustes', ov = null, borrador = null;
  const TAG = 'Americana', COLS = 'id, code, match_groups, updated_at, created_at';
  let fila = null, canal = null, pend = 0, cola = Promise.resolve(), aviso = '';
  // Lo que se comparte entre los tres móviles (el hoyo que se mira es de cada móvil)
  const COMPARTIDO = ['campo', 'cuantos', 'salida', 'neto', 'arrastre', 'valor', 'jug', 'golpes', 'tocados', 'cerrada', 'cerradaPor', 'creador', 'borrada'];
  const aMeta = q => { const m = { americana: true }; COMPARTIDO.forEach(k => { m[k] = q[k]; }); return m; };
  const aGrupos = q => [{ meta: aMeta(q), players: [], scores: {}, handicaps: [] }];
  function deFila(row){
    const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
    const m = (mg.find(g => g && g.meta) || {}).meta;
    if(!m || !m.americana) return null;
    const q = { hoyo: 0 }; COMPARTIDO.forEach(k => { q[k] = m[k]; });
    q.cerrada = !!q.cerrada; q.borrada = !!q.borrada;
    return { fila: { id: row.id, code: row.code, updatedAt: row.updated_at, createdAt: row.created_at }, p: q };
  }
  async function traer(code){
    const client = initSupabase(); if(!client) return null;
    const { data } = await client.from('rounds').select(COLS).eq('code', String(code || '').trim().toUpperCase()).eq('round_name', TAG).maybeSingle();
    return data ? deFila(data) : null;
  }
  const aplicar = q => { const h = p ? p.hoyo : 0; p = Object.assign(q, { hoyo: Math.min(h, (q.golpes || []).length - 1) }); };
  // Cambia la partida sin pisar lo que haya guardado otro móvil a la vez
  async function cambiar(fn){
    const client = initSupabase(); if(!client || !fila) return false;
    for(let i = 0; i < 5; i++){
      const r = await traer(fila.code); if(!r) break;
      if(fn(r.p) === false) return true;
      const ahora = new Date().toISOString();
      const { data, error } = await client.from('rounds').update({ match_groups: aGrupos(r.p), updated_at: ahora }).eq('id', r.fila.id).eq('updated_at', r.fila.updatedAt).select('id');
      if(error){ console.error(error); break; }
      if(data && data.length){ fila.updatedAt = ahora; if(pend <= 1) aplicar(r.p); return true; }
    }
    return false;
  }
  function enviar(fn){
    if(!fila || !fila.id) return; // (modo de prueba del revisor: no se guarda)
    pend++;
    cola = cola.then(() => cambiar(fn)).then(ok => {
      pend--; aviso = ok ? '' : 'No se pudo guardar. Revisa la conexión y vuelve a probar.';
      if(ov && !ov.hidden && (vista === 'hoyo' || vista === 'resultado') && pend === 0) pintar();
    });
  }
  function vigilar(){
    const client = initSupabase(); if(!client || !fila) return;
    if(canal){ try { client.removeChannel(canal); } catch(e){} }
    canal = client.channel('americana-' + fila.id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rounds', filter: 'id=eq.' + fila.id }, ev => {
        const r = ev.new && deFila(ev.new); if(!r || pend > 0) return;
        fila.updatedAt = r.fila.updatedAt; aplicar(r.p);
        if(ov && !ov.hidden && (vista === 'hoyo' || vista === 'resultado')) pintar();
      }).subscribe();
  }
  function dejar(){ const client = initSupabase(); if(canal && client){ try { client.removeChannel(canal); } catch(e){} } canal = null; fila = null; p = null; }
  const primerPendiente = q => { const n = (q.golpes || []).length; for(let i = 0; i < n; i++) if(!(q.tocados[i] || []).every(Boolean)) return i; return n - 1; };
  function guardar(){}
  function nuevoBorrador(){
    const lista = nombresGrupo(), mi = yo(), pri = lista.includes(mi) ? mi : (lista[0] || '');
    const otros = lista.filter(n => n !== pri);
    return { campo: (campoDe('hato-verde') || {}).id, cuantos: '18', salida: '1', neto: true, arrastre: true, valor: 0.5, nombres: [pri, otros[0] || '', otros[1] || ''], msg: '' };
  }

  // ---------- De los datos de la partida a las cuentas ----------
  function estado(q){
    q = q || p;
    const campo = campoDe(q.campo), n = q.cuantos === '18' ? 18 : 9, desde = q.cuantos === 'vuelta' ? 10 : 1;
    // Salida por el 10 (solo 18 hoyos): se juega 10…18 y luego 1…9; el último hoyo es el 9
    const ini = (n === 18 && Number(q.salida) === 10) ? 9 : 0;
    const reales = []; for(let i = 0; i < n; i++) reales.push(n === 18 ? (ini + i) % 18 : desde - 1 + i);
    const par = reales.map(i => campo.par[i]);
    const si = reales.map(i => Number((campo.hcp || [])[i]) || 99);
    const orden = si.map((v, i) => i).sort((a, b) => si[a] - si[b] || a - b);
    const rango = []; orden.forEach((i, k) => { rango[i] = k + 1; });
    const jug = q.jug.map(j => {
      const h = typeof hcpCampo === 'function' ? hcpCampo(j.hcp, campo) : Math.round(j.hcp || 0);
      return { nombre: j.nombre, hcp: n === 9 ? Math.round(h / 2) : h };
    });
    return { n, par, rango, reales, campo, neto: !!q.neto, arrastre: !!q.arrastre, jug, golpes: q.golpes };
  }
  const nHoyo = (est, i) => est.reales[i] + 1;

  // ---------- Ventana ----------
  function ventana(){
    if(ov) return ov;
    ov = document.createElement('div');
    ov.id = 'amOverlay'; ov.className = 'ame-ov'; ov.hidden = true;
    ov.innerHTML = '<div class="ame-caja" id="amCaja"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', ev => {
      const b = ev.target.closest('[data-am]'); if(!b || b.disabled) return;
      accion(b.dataset.am, b);
    });
    ov.addEventListener('change', ev => {
      const s = ev.target.closest('[data-cambia]'); if(!s || !borrador) return;
      const k = s.dataset.cambia;
      if(k.charAt(0) === 'j') borrador.nombres[Number(k.slice(1))] = s.value;
      else borrador[k] = s.value;
      borrador.msg = ''; pintar();
    });
    return ov;
  }
  let lista = [], filtro = 'juego', volverA = 'lista', pidoBorrar = '';
  const soyYo = n => !!yo() && norm(n) === norm(yo());
  // Mis americanas (las de los últimos 4 meses donde juego)
  async function misPartidas(){
    const client = initSupabase(); if(!client) return [];
    const desde = new Date(Date.now() - 120 * 86400000).toISOString();
    const { data, error } = await client.from('rounds').select(COLS).eq('round_name', TAG).gte('created_at', desde).order('created_at', { ascending: false }).limit(60);
    if(error || !data) return [];
    return data.map(deFila).filter(Boolean).filter(r => !r.p.borrada).filter(r => (r.p.jug || []).some(j => soyYo(j.nombre)));
  }
  async function abrir(){
    ventana(); ov.hidden = false; document.body.classList.add('ame-abierta');
    if(!jugadoresGrupo || !Object.keys(jugadoresGrupo).length) cargarJugadores();
    dejar(); vista = 'carga'; pintar(); subir();
    lista = await misPartidas().catch(() => []);
    vista = 'lista'; pintar(); subir();
  }
  // Se abre una partida concreta (desde la tarjeta del Inicio)
  async function abrirCodigo(code){
    ventana(); ov.hidden = false; document.body.classList.add('ame-abierta');
    dejar(); vista = 'carga'; pintar(); subir();
    const r = await traer(code).catch(() => null);
    if(!r){ lista = await misPartidas().catch(() => []); vista = 'lista'; pintar(); return; }
    entrarEn(r); aviso = ''; pintar(); subir();
  }
  function entrarEn(r){ fila = r.fila; p = r.p; p.hoyo = primerPendiente(p); vigilar(); vista = p.cerrada ? 'resultado' : 'hoyo'; }
  function cerrar(){ if(ov) ov.hidden = true; document.body.classList.remove('ame-abierta'); dejar(); setTimeout(refrescarInicio, 300); }
  function subir(){ if(ov) ov.scrollTop = 0; }
  const volverBtn = (act, txt) => '<button type="button" class="ame-volver" data-am="' + act + '">‹ ' + (txt || 'Volver') + '</button>';

  function pintar(){
    const c = $('amCaja'); if(!c) return;
    if(vista === 'carga') c.innerHTML = '<div class="ame-cargando">Cargando la partida…</div>';
    else if(vista === 'lista') c.innerHTML = htmlLista();
    else if(vista === 'ajustes') c.innerHTML = htmlAjustes();
    else if(vista === 'hoyo') c.innerHTML = htmlHoyo();
    else if(vista === 'resultado') c.innerHTML = htmlResultado();
    else if(vista === 'info') c.innerHTML = htmlInfo();
  }

  // ---------- 0 · Mis americanas ----------
  function htmlLista(){
    const vivas = lista.filter(r => !r.p.cerrada), cerradas = lista.filter(r => r.p.cerrada);
    const items = filtro === 'juego' ? vivas : cerradas;
    const fila = r => {
      const est = estado(r.p), res = M.calcular(est), nombres = r.p.jug.map(j => j.nombre);
      let sub;
      if(r.p.cerrada){
        const ord = [0, 1, 2].sort((a, b) => res.total[b] - res.total[a] || a - b);
        sub = 'Gana ' + esc(nombres[ord[0]]) + ' · ' + num(res.total[ord[0]]) + ' pts';
      } else sub = 'Hoyo ' + nHoyo(est, primerPendiente(r.p)) + ' de ' + est.n + ' · ' + nombres.map(esc).join(', ');
      const tarj = '<button type="button" class="ame-item" data-am="abrir:' + esc(r.fila.code) + '"><span class="ame-item-t"><b>' + esc(diaDe(r.fila.createdAt)) + '</b><em>' + (r.p.cerrada ? 'Cerrada' : 'En juego') + '</em></span><span class="ame-item-s">' + sub + '</span></button>';
      const cod = esc(r.fila.code);
      const borrar = pidoBorrar === r.fila.code
        ? '<div class="ame-borrar-q"><span>¿Borrar esta partida? No se puede deshacer.</span><div class="ame-dos"><button type="button" class="ame-op ame-op-no" data-am="borrarNo">No</button><button type="button" class="ame-op ame-op-si" data-am="borrarSi:' + cod + '">Sí, borrar</button></div></div>'
        : '<button type="button" class="ame-borrar" data-am="borrar:' + cod + '">Borrar partida</button>';
      return '<div class="ame-fila">' + tarj + borrar + '</div>';
    };
    const vacio = filtro === 'juego' ? 'No tienes ninguna americana en juego.' : 'Todavía no tienes ninguna americana cerrada.';
    return '<div class="ame-cab">' + volverBtn('cerrar', 'Volver') + '</div>'
      + '<div class="ame-etq">OTRAS FORMAS DE JUGAR</div><h1 class="ame-tit">Mis americanas</h1>'
      + '<div class="ame-dos ame-filtro"><button type="button" class="ame-op' + (filtro === 'juego' ? ' on' : '') + '" data-am="filtro:juego">En juego' + (vivas.length ? ' (' + vivas.length + ')' : '') + '</button><button type="button" class="ame-op' + (filtro === 'cerradas' ? ' on' : '') + '" data-am="filtro:cerradas">Cerradas' + (cerradas.length ? ' (' + cerradas.length + ')' : '') + '</button></div>'
      + (items.length ? items.map(fila).join('') : '<p class="ame-p ame-cen">' + vacio + '</p>')
      + '<button type="button" class="ame-rojo" data-am="crear">Crear una americana</button>'
      + '<button type="button" class="ame-info" data-am="info"><span>?</span>Cómo se reparten los puntos</button>';
  }

  // ---------- 1 · Ajustes ----------
  function selJugador(i){
    const mi = borrador.nombres[i], lista = nombresGrupo();
    const ops = ['<option value="">Elige jugador</option>'].concat(lista.map(n => '<option value="' + esc(n) + '"' + (n === mi ? ' selected' : '') + '>' + esc(n) + '</option>'));
    return '<label class="ame-lab" for="amJ' + i + '">Jugador ' + (i + 1) + '</label><select id="amJ' + i + '" class="ame-sel" data-cambia="j' + i + '">' + ops.join('') + '</select>';
  }
  function htmlAjustes(){
    const b = borrador, cs = campos();
    const opsCampo = cs.map(c => '<option value="' + esc(c.id) + '"' + (c.id === b.campo ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
    const tres = (k, a, bb, ta, tb) => '<div class="ame-dos"><button type="button" class="ame-op' + (b[k] === a ? ' on' : '') + '" data-am="' + k + ':' + a + '">' + ta + '</button><button type="button" class="ame-op' + (b[k] === bb ? ' on' : '') + '" data-am="' + k + ':' + bb + '">' + tb + '</button></div>';
    const cu = (a, t) => '<button type="button" class="ame-op' + (b.cuantos === a ? ' on' : '') + '" data-am="cuantos:' + a + '">' + t + '</button>';
    return '<div class="ame-cab">' + volverBtn('alista', 'Volver') + '</div>'
      + '<div class="ame-etq">AMERICANA</div><h1 class="ame-tit">Tres jugadores</h1>'
      + '<p class="ame-p">Cada uno con su bola. En cada hoyo se reparten 6 puntos. No cuenta para el hándicap ni para la liga.</p>'
      + '<button type="button" class="ame-info" data-am="info"><span>?</span>Cómo se reparten los puntos</button>'
      + '<div class="ame-card"><div class="ame-ct">Campo</div><select id="amCampo" class="ame-sel" data-cambia="campo">' + opsCampo + '</select>'
      + '<div class="ame-tres">' + cu('18', '18 hoyos') + cu('ida', '9 · ida') + cu('vuelta', '9 · vuelta') + '</div>'
      + (b.cuantos === '18' ? '<div class="ame-ct" style="margin-top:16px">¿Por qué hoyo salís?</div>' + tres('salida', '1', '10', 'Por el 1', 'Por el 10') : '') + '</div>'
      + '<div class="ame-card"><div class="ame-ct">Jugadores</div>' + selJugador(0) + selJugador(1) + selJugador(2) + '</div>'
      + '<div class="ame-card"><div class="ame-ct">¿Cómo se cuenta?</div>' + tres('neto', true, false, 'Neto', 'Bruto')
      + '<div class="ame-nota">Neto: con el hándicap descontado.</div></div>'
      + '<div class="ame-card"><div class="ame-ct">Si los tres empatan</div>' + tres('arrastre', true, false, 'Arrastrar', 'Repartir 2-2-2')
      + '<div class="ame-nota">' + (b.arrastre ? 'Nadie cobra ese hoyo y el siguiente vale el doble.' : 'Cada uno se lleva 2 puntos.') + '</div></div>'
      + '<div class="ame-card"><div class="ame-ct">Valor de cada punto</div><div class="ame-valor"><button type="button" class="ame-mm" data-am="menos" aria-label="Menos">−</button><b>' + euros(b.valor) + '</b><button type="button" class="ame-mm" data-am="mas" aria-label="Más">+</button></div></div>'
      + '<div class="ame-msg" role="alert">' + esc(b.msg) + '</div>'
      + '<button type="button" class="ame-rojo" data-am="empezar">Crear la partida</button>'
      + '<p class="ame-nota ame-peq">Al crearla, a los tres jugadores les sale una tarjeta en el Inicio para entrar y jugar. Cualquiera de los tres puede anotar los golpes. La app solo hace la cuenta: no mueve dinero.</p>';
  }

  // Solo en 18 hoyos y mientras no se haya anotado ni un golpe (si no, se descuadrarían los hoyos)
  const puedeCambiarSalida = () => !p.cerrada && p.cuantos === '18' && (p.tocados || []).every(t => (t || []).every(x => !x));

  // ---------- 2 · Un hoyo ----------
  function htmlHoyo(){
    const est = estado(), i = p.hoyo, par = est.par[i];
    const antes = M.calcular(Object.assign({}, est, { golpes: est.golpes.slice(0, i) })); // lo de los hoyos anteriores
    const tocados = p.tocados[i] || [false, false, false];
    const g = p.golpes[i] || [par, par, par], listo = tocados.every(Boolean);
    const rec = est.jug.map(j => est.neto ? M.golpesRecibidos(j.hcp, est.rango[i], est.n) : 0);
    const pts = listo ? M.puntosHoyo(g.map((x, k) => x - rec[k]), antes.arrastre, { arrastre: est.arrastre, ultimo: i === est.n - 1 }) : null;
    const arrastreAqui = antes.arrastre;
    const acum = antes.total;
    const dis = p.cerrada ? ' disabled' : '';
    const filas = est.jug.map((j, k) => {
      const neto = g[k] - rec[k], t = tocados[k];
      return '<div class="ame-jug"><div class="ame-jn"><b>' + esc(j.nombre) + '</b><span>' + (est.neto && rec[k] ? 'recibe ' + rec[k] + (rec[k] === 1 ? ' golpe' : ' golpes') : (est.neto ? 'sin golpes de ventaja' : 'bruto')) + '</span></div>'
        + '<div class="ame-step"><button type="button" class="ame-mm" data-am="g:' + k + ':-1" aria-label="Un golpe menos"' + dis + '>−</button>'
        + '<button type="button" class="ame-num' + (t ? ' ok' : '') + '" data-am="g:' + k + ':0" aria-label="Golpes de ' + esc(j.nombre) + '"' + dis + '>' + g[k] + '</button>'
        + '<button type="button" class="ame-mm" data-am="g:' + k + ':1" aria-label="Un golpe más"' + dis + '>+</button></div>'
        + '<div class="ame-res"><span>' + (est.neto ? 'Neto <b>' + (t ? neto : '–') + '</b>' : '&nbsp;') + '</span><span>Puntos <b class="ame-pt">' + (pts ? num(pts.pts[k]) : '–') + '</b></span></div></div>';
    }).join('');
    const acumFila = est.jug.map((j, k) => '<div class="ame-pago"><span>' + esc(j.nombre) + '</span><b>' + num(acum[k] + (pts ? pts.pts[k] : 0)) + '</b></div>').join('');
    const ultimo = i === est.n - 1;
    return '<div class="ame-cab">' + volverBtn('atras', 'Salir') + '<span class="ame-prog">' + (i + 1) + ' de ' + est.n + '</span></div>'
      + '<div class="ame-etq">AMERICANA</div><h1 class="ame-tit">Hoyo ' + nHoyo(est, i) + ' <small>· Par ' + par + '</small></h1>'
      + (p.cerrada ? '<div class="ame-cerrada">🔒 Partida cerrada. Ya no se pueden cambiar los golpes.</div>' : '')
      + (arrastreAqui > 0 ? '<div class="ame-arr">Este hoyo vale <b>' + (6 + arrastreAqui) + ' puntos</b> (6 + ' + arrastreAqui + ' que se arrastran)</div>' : '')
      + (pts && pts.empate3 && p.arrastre && !ultimo ? '<div class="ame-arr">Triple empate: nadie cobra. El siguiente hoyo vale <b>' + pts.vale + ' + 6</b>.</div>' : '')
      + (puedeCambiarSalida() ? '<button type="button" class="ame-sec ame-ancho" style="margin:0 0 12px" data-am="salida:' + (Number(p.salida) === 10 ? 1 : 10) + '">' + (Number(p.salida) === 10 ? 'Salimos por el hoyo 1' : 'Salimos por el hoyo 10') + '</button>' : '')
      + '<div class="ame-card ame-hoyo">' + filas + '</div>'
      + '<div class="ame-card ame-acum"><div class="ame-ct">Puntos hasta ahora</div>' + acumFila + '</div>'
      + (!listo ? '<div class="ame-nota ame-cen">No se puede pasar de hoyo hasta que estén anotados los tres. Toca el número de cada jugador para confirmar sus golpes.</div>' : '')
      + (aviso ? '<div class="ame-msg" role="alert">' + esc(aviso) + '</div>' : '')
      + '<div class="ame-doble">' + (i > 0 ? '<button type="button" class="ame-sec" data-am="ant">‹ Anterior</button>' : '<span></span>')
      + '<button type="button" class="ame-rojo ame-sig" data-am="sig"' + (listo ? '' : ' disabled') + '>' + (ultimo ? 'Ver resultado' : 'Siguiente hoyo ›') + '</button></div>';
  }

  // ---------- 3 · Resultado y cuentas ----------
  function htmlResultado(){
    const est = estado(), r = M.calcular(est), nombres = est.jug.map(j => j.nombre);
    const pg = M.pagos(r.total, nombres, p.valor);
    const completa = p.tocados.every(t => (t || []).length === 3 && t.every(Boolean));
    const pos = pg.orden.map((k, i) => {
      const igual = i > 0 && r.total[k] === r.total[pg.orden[i - 1]];
      return { k, pos: igual ? '=' : (i + 1) + '.º' };
    });
    const tabla = pos.map(o => '<div class="ame-rk"><span><b>' + o.pos + '</b> ' + esc(nombres[o.k]) + '</span><b>' + num(r.total[o.k]) + ' pts</b></div>').join('');
    const cuentas = pg.lista.length
      ? pg.lista.map(x => '<div class="ame-pago"><span>' + esc(x.de) + ' paga a ' + esc(x.a) + '</span><b>' + euros(x.euros) + '</b></div>').join('')
      : '<div class="ame-pago"><span>Empate total: nadie paga nada.</span></div>';
    const saldo = nombres.map((n, k) => '<div class="ame-pago"><span>' + esc(n) + '</span><b class="' + (pg.saldo[k] > 0 ? 'ame-mas' : (pg.saldo[k] < 0 ? 'ame-menos' : '')) + '">' + (pg.saldo[k] > 0 ? '+' : '') + euros(pg.saldo[k]) + '</b></div>').join('');
    const detalle = r.hoyos.map((h, i) => '<tr><td>' + nHoyo(est, i) + '</td><td>' + h.neto.join(' · ') + '</td><td>' + h.pts.map(num).join(' · ') + '</td></tr>').join('');
    return '<div class="ame-cab">' + volverBtn('revisar', 'Revisar hoyos') + '</div>'
      + '<div class="ame-etq">AL TERMINAR</div><h1 class="ame-tit">Resultado</h1>'
      + '<div class="ame-card">' + tabla + '</div>'
      + '<div class="ame-card"><div class="ame-ct">Cuentas · ' + euros(p.valor) + ' por punto</div>' + cuentas + '</div>'
      + '<div class="ame-card"><div class="ame-ct">Saldo de cada uno</div>' + saldo + '</div>'
      + '<div class="ame-card"><div class="ame-ct">Hoyo a hoyo</div><table class="ame-tabla"><thead><tr><th>Hoyo</th><th>' + (est.neto ? 'Neto' : 'Golpes') + '</th><th>Puntos</th></tr></thead><tbody>' + detalle + '</tbody></table>'
      + '<div class="ame-nota">Orden: ' + nombres.map(esc).join(' · ') + '</div></div>'
      + '<p class="ame-nota ame-peq">La app solo hace la cuenta. No mueve dinero.</p>'
      + (p.cerrada
        ? '<div class="ame-cerrada">🔒 Partida cerrada' + (p.cerradaPor ? ' por ' + esc(p.cerradaPor) : '') + '.</div><button type="button" class="ame-rojo" data-am="cerrar">Salir</button>'
        : (completa
          ? '<button type="button" class="ame-rojo" data-am="finalizar">Finalizar partida</button><p class="ame-nota ame-peq">Con que uno la finalice, se cierra para los tres.</p>'
          : '<p class="ame-nota ame-cen">Faltan hoyos por anotar. Cuando estén los ' + est.n + ' anotados podrás finalizar la partida.</p>')
        + '<button type="button" class="ame-sec ame-ancho" data-am="cerrar">Salir</button>');
  }

  // ---------- Cómo se juega ----------
  function htmlInfo(){
    return '<div class="ame-cab">' + volverBtn('infoVolver', 'Volver') + '</div>'
      + '<div class="ame-etq">AMERICANA</div><h1 class="ame-tit">Cómo se juega</h1>'
      + '<div class="ame-card"><div class="ame-ct">Los 6 puntos de cada hoyo</div>'
      + '<div class="ame-pago"><span>Los tres empatan</span><b>2 · 2 · 2</b></div>'
      + '<div class="ame-pago"><span>Dos empatan arriba</span><b>3 · 3 · 0</b></div>'
      + '<div class="ame-pago"><span>Uno gana y los otros dos empatan</span><b>4 · 1 · 1</b></div>'
      + '<div class="ame-pago"><span>Los tres resultados distintos</span><b>4 · 2 · 0</b></div></div>'
      + '<div class="ame-card"><div class="ame-ct">Si activas «Arrastrar»</div><p class="ame-p ame-sinm">Cuando los tres empatan, nadie cobra ese hoyo y el siguiente vale 6 puntos más (12 en total). Si vuelven a empatar, vale 18, y así. En el último hoyo no se arrastra: se reparte 2-2-2.</p></div>'
      + '<div class="ame-card"><div class="ame-ct">Al terminar</div><p class="ame-p ame-sinm">Gana quien más puntos suma. El de abajo paga la diferencia de puntos, multiplicada por el valor del punto, a cada uno de los que tiene por encima. La app solo hace la cuenta.</p></div>';
  }

  // ---------- Acciones ----------
  async function borrarPartida(code){
    fila = { code: code, updatedAt: '' };
    await cambiar(q => { q.borrada = true; });
    fila = null; p = null;
    lista = lista.filter(r => r.fila.code !== code);
    pintar(); setTimeout(refrescarInicio, 300);
  }
  function accion(a, el){
    if(a === 'cerrar'){ cerrar(); return; }
    if(a === 'info'){ volverA = vista; vista = 'info'; pintar(); subir(); return; }
    if(a === 'infoVolver'){ vista = volverA; pintar(); subir(); return; }
    if(a === 'alista'){ abrir(); return; }
    if(a === 'crear'){ borrador = nuevoBorrador(); vista = 'ajustes'; pintar(); subir(); return; }
    if(a.indexOf('filtro:') === 0){ filtro = a.slice(7); pintar(); return; }
    if(a.indexOf('abrir:') === 0) return abrirCodigo(a.slice(6));
    if(a.indexOf('borrar:') === 0){ pidoBorrar = a.slice(7); pintar(); return; }
    if(a === 'borrarNo'){ pidoBorrar = ''; pintar(); return; }
    if(a.indexOf('borrarSi:') === 0){ const c = a.slice(9); pidoBorrar = ''; return borrarPartida(c); }
    if(a === 'finalizar') return finalizar();
    if(a.indexOf('salida:') === 0 && p && vista === 'hoyo') return cambiarSalida(Number(a.slice(7)) === 10 ? 10 : 1);
    if(a.indexOf(':') > 0 && vista === 'ajustes' && /^(neto|arrastre|cuantos|salida):/.test(a)){
      const [k, v] = a.split(':');
      borrador[k] = (k === 'neto' || k === 'arrastre') ? v === 'true' : v; borrador.msg = ''; pintar(); return;
    }
    if(a === 'menos' || a === 'mas'){ borrador.valor = Math.max(0, Math.round((borrador.valor + (a === 'mas' ? .25 : -.25)) * 100) / 100); pintar(); return; }
    if(a === 'empezar') return empezar();
    if(a === 'atras'){ cerrar(); return; }
    if(a === 'revisar'){ p.hoyo = 0; vista = 'hoyo'; pintar(); subir(); return; }
    if(a.charAt(0) === 'g' && a.charAt(1) === ':') return golpe(a.split(':'));
    if(a === 'ant'){ p.hoyo = Math.max(0, p.hoyo - 1); pintar(); subir(); return; }
    if(a === 'sig') return siguiente();
  }
  async function empezar(){
    const b = borrador, n = b.nombres.filter(Boolean);
    if(n.length < 3){ b.msg = 'Elige los tres jugadores.'; pintar(); return; }
    if(new Set(n).size < 3){ b.msg = 'Los tres jugadores tienen que ser distintos.'; pintar(); return; }
    const client = initSupabase(); if(!client){ b.msg = 'No hay conexión. Vuelve a probar.'; pintar(); return; }
    const nh = b.cuantos === '18' ? 18 : 9;
    const q = { campo: b.campo, cuantos: b.cuantos, salida: (b.cuantos === '18' && b.salida === '10') ? 10 : 1, neto: b.neto, arrastre: b.arrastre, valor: b.valor, creador: yo(),
      jug: b.nombres.map(nm => ({ nombre: nm, hcp: hcpDe(nm) })), golpes: new Array(nh).fill(null), tocados: new Array(nh).fill(null).map(() => [false, false, false]), cerrada: false };
    b.msg = 'Creando la partida…'; pintar();
    try {
      const { data, error } = await client.from('rounds').insert({ code: genRoundCode(), course_id: null, course_name: campoDe(b.campo).name, round_name: TAG, scoring_type: 'stableford', match_groups: aGrupos(q) }).select(COLS).single();
      if(error) throw error;
      entrarEn(deFila(data)); aviso = ''; pintar(); subir(); refrescarInicio();
    } catch(e){ console.error(e); b.msg = 'No se pudo crear. Revisa la conexión.'; pintar(); }
  }
  async function finalizar(){
    const completa = p.tocados.every(t => (t || []).length === 3 && t.every(Boolean));
    if(p.cerrada || !completa) return;
    p.cerrada = true; p.cerradaPor = yo(); aviso = ''; pintar(); subir();
    enviar(q => { if(q.cerrada) return false; q.cerrada = true; q.cerradaPor = yo(); });
    setTimeout(refrescarInicio, 1500);
  }
  function cambiarSalida(v){
    if(!puedeCambiarSalida()) return;
    const fn = q => { if((q.tocados || []).some(t => (t || []).some(Boolean))) return false; q.salida = v; };
    p.salida = v; p.hoyo = 0; pintar(); subir(); enviar(fn); // se ve al momento y se guarda para los otros dos móviles
  }
  function golpe(partes){
    if(p.cerrada) return;
    const i = p.hoyo, k = Number(partes[1]), d = Number(partes[2]), par = estado().par[i];
    const fn = q => {
      const g = (q.golpes[i] || [par, par, par]).slice(), t = (q.tocados[i] || [false, false, false]).slice();
      if(d) g[k] = Math.max(1, Math.min(15, g[k] + d));
      t[k] = true; q.golpes[i] = g; q.tocados[i] = t;
    };
    fn(p); pintar(); enviar(fn); // se ve al momento y se guarda para los otros dos móviles
  }
  function siguiente(){
    const est = estado(), i = p.hoyo;
    if(!(p.tocados[i] || []).every(Boolean)) return;
    if(i < est.n - 1){ p.hoyo = i + 1; vista = 'hoyo'; }
    else { vista = 'resultado'; }
    pintar(); subir();
  }

  // ---------- Tarjeta en el Inicio de los tres jugadores ----------
  // Sale como las de «Juegas la Ryder» dentro de #convHome, la primera (es una partida que se está jugando). Solo se enseñan las de los últimos 3 días.
  let nodosInicio = [], refrescando = false;
  async function refrescarInicio(){
    const box = document.getElementById('convHome');
    if(!box || !yo() || refrescando || typeof initSupabase !== 'function') return;
    refrescando = true;
    try {
      const hace3 = Date.now() - 3 * 86400000;
      const vivas = (await misPartidas()).filter(r => !r.p.cerrada && new Date(r.fila.createdAt).getTime() > hace3);
      nodosInicio.forEach(n => n.remove());
      nodosInicio = vivas.map(r => {
        const est = estado(r.p), n = document.createElement('button');
        n.type = 'button'; n.className = 'og-card og-juego og-ame'; n.dataset.fecha = String(r.fila.createdAt).slice(0, 10); n.dataset.hora = '00:00';
        n.innerHTML = '<span class="og-etq">Americana · en juego</span><span class="og-tit">Hoyo ' + nHoyo(est, primerPendiente(r.p)) + ' de ' + est.n + '</span><span class="og-sub">' + r.p.jug.map(j => esc(j.nombre)).join(' · ') + '</span><span class="og-btn">Entrar y jugar ›</span>';
        n.addEventListener('click', () => abrirCodigo(r.fila.code));
        return n;
      });
      nodosInicio.slice().reverse().forEach(n => box.insertBefore(n, box.firstChild));
    } catch(e){ console.error('No se pudieron cargar las americanas del Inicio', e); }
    refrescando = false;
  }
  function vigilarInicio(){
    setTimeout(refrescarInicio, 3000);
    setInterval(() => { if(!document.hidden && !(ov && !ov.hidden)){ const box = document.getElementById('convHome'); if(nodosInicio.length && box && !nodosInicio.every(n => n.isConnected)) box.prepend(...nodosInicio); refrescarInicio(); } }, 20000);
    document.addEventListener('visibilitychange', () => { if(!document.hidden) setTimeout(refrescarInicio, 500); });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilarInicio); else vigilarInicio();

  // Solo para el revisor de diseño: abre una partida de ejemplo sin tocar la base de datos
  function _probar(q){ ventana(); fila = { id: 0, code: 'K7P2QX', updatedAt: '', createdAt: new Date().toISOString() }; p = Object.assign({ hoyo: 0, cerrada: false, creador: '' }, q); vista = q.verResultado ? 'resultado' : 'hoyo'; ov.hidden = false; document.body.classList.add('ame-abierta'); pintar(); }
  window.acgolfAmericana = { abrir, abrirCodigo, cerrar, refrescarInicio, _probar, _ajustes: () => { ventana(); borrador = nuevoBorrador(); vista = 'ajustes'; ov.hidden = false; document.body.classList.add('ame-abierta'); pintar(); }, _lista: (l, f) => { if(f) filtro = f; lista = l; vista = 'lista'; ventana(); ov.hidden = false; document.body.classList.add('ame-abierta'); pintar(); } };
})();
