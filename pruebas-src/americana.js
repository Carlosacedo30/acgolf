/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Americana: tres jugadores, cada uno con su bola, 6 puntos por hoyo ---
// Se juega con UN solo móvil que anota los golpes de los tres (es un juego de apuestas entre amigos).
// NO cuenta para el hándicap, la liga ni ninguna clasificación. La app solo hace la cuenta: no mueve dinero.
// Se guarda solo en este móvil (una partida en curso). Las cuentas están en americana-motor.js.
(function(){
  const M = window.AmericanaMotor;
  if(!M) return;
  const CLAVE = 'acgolf.americana.v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const $ = id => document.getElementById(id);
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
  function guardar(){ try { if(p) localStorage.setItem(CLAVE, JSON.stringify(p)); else localStorage.removeItem(CLAVE); } catch(e){} }
  function leer(){ try { const s = localStorage.getItem(CLAVE); return s ? JSON.parse(s) : null; } catch(e){ return null; } }
  function nuevoBorrador(){
    const lista = nombresGrupo(), mi = yo(), pri = lista.includes(mi) ? mi : (lista[0] || '');
    const otros = lista.filter(n => n !== pri);
    return { campo: (campoDe('hato-verde') || {}).id, cuantos: '18', neto: true, arrastre: true, valor: 0.5, nombres: [pri, otros[0] || '', otros[1] || ''], msg: '' };
  }

  // ---------- De los datos de la partida a las cuentas ----------
  function estado(){
    const campo = campoDe(p.campo), n = p.cuantos === '18' ? 18 : 9, desde = p.cuantos === 'vuelta' ? 10 : 1;
    const reales = []; for(let i = 0; i < n; i++) reales.push(desde - 1 + i);
    const par = reales.map(i => campo.par[i]);
    const si = reales.map(i => Number((campo.hcp || [])[i]) || 99);
    const orden = si.map((v, i) => i).sort((a, b) => si[a] - si[b] || a - b);
    const rango = []; orden.forEach((i, k) => { rango[i] = k + 1; });
    const jug = p.jug.map(j => {
      const h = typeof hcpCampo === 'function' ? hcpCampo(j.hcp, campo) : Math.round(j.hcp || 0);
      return { nombre: j.nombre, hcp: n === 9 ? Math.round(h / 2) : h };
    });
    return { n, par, rango, reales, campo, neto: !!p.neto, arrastre: !!p.arrastre, jug, golpes: p.golpes };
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
  function abrir(){
    ventana(); p = leer();
    vista = p ? (p.fin ? 'resultado' : 'hoyo') : 'ajustes';
    if(!p) borrador = nuevoBorrador();
    ov.hidden = false; document.body.classList.add('ame-abierta');
    if(!jugadoresGrupo || !Object.keys(jugadoresGrupo).length) cargarJugadores();
    pintar(); subir();
  }
  function cerrar(){ if(ov) ov.hidden = true; document.body.classList.remove('ame-abierta'); }
  function subir(){ if(ov) ov.scrollTop = 0; }
  const volverBtn = (act, txt) => '<button type="button" class="ame-volver" data-am="' + act + '">‹ ' + (txt || 'Volver') + '</button>';

  function pintar(){
    const c = $('amCaja'); if(!c) return;
    if(vista === 'ajustes') c.innerHTML = htmlAjustes();
    else if(vista === 'hoyo') c.innerHTML = htmlHoyo();
    else if(vista === 'resultado') c.innerHTML = htmlResultado();
    else if(vista === 'info') c.innerHTML = htmlInfo();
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
    return '<div class="ame-cab">' + volverBtn('cerrar', 'Volver') + '</div>'
      + '<div class="ame-etq">AMERICANA</div><h1 class="ame-tit">Tres jugadores</h1>'
      + '<p class="ame-p">Cada uno con su bola. En cada hoyo se reparten 6 puntos. No cuenta para el hándicap ni para la liga.</p>'
      + '<button type="button" class="ame-info" data-am="info"><span>?</span>Cómo se reparten los puntos</button>'
      + '<div class="ame-card"><div class="ame-ct">Campo</div><select id="amCampo" class="ame-sel" data-cambia="campo">' + opsCampo + '</select>'
      + '<div class="ame-tres">' + cu('18', '18 hoyos') + cu('ida', '9 · ida') + cu('vuelta', '9 · vuelta') + '</div></div>'
      + '<div class="ame-card"><div class="ame-ct">Jugadores</div>' + selJugador(0) + selJugador(1) + selJugador(2) + '</div>'
      + '<div class="ame-card"><div class="ame-ct">¿Cómo se cuenta?</div>' + tres('neto', true, false, 'Neto', 'Bruto')
      + '<div class="ame-nota">Neto: con el hándicap descontado.</div></div>'
      + '<div class="ame-card"><div class="ame-ct">Si los tres empatan</div>' + tres('arrastre', true, false, 'Arrastrar', 'Repartir 2-2-2')
      + '<div class="ame-nota">' + (b.arrastre ? 'Nadie cobra ese hoyo y el siguiente vale el doble.' : 'Cada uno se lleva 2 puntos.') + '</div></div>'
      + '<div class="ame-card"><div class="ame-ct">Valor de cada punto</div><div class="ame-valor"><button type="button" class="ame-mm" data-am="menos" aria-label="Menos">−</button><b>' + euros(b.valor) + '</b><button type="button" class="ame-mm" data-am="mas" aria-label="Más">+</button></div></div>'
      + '<div class="ame-msg" role="alert">' + esc(b.msg) + '</div>'
      + '<button type="button" class="ame-rojo" data-am="empezar">Empezar partida</button>'
      + '<p class="ame-nota ame-peq">La app solo hace la cuenta de lo que paga cada uno. No mueve dinero.</p>';
  }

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
    const filas = est.jug.map((j, k) => {
      const neto = g[k] - rec[k], t = tocados[k];
      return '<div class="ame-jug"><div class="ame-jn"><b>' + esc(j.nombre) + '</b><span>' + (est.neto && rec[k] ? 'recibe ' + rec[k] + (rec[k] === 1 ? ' golpe' : ' golpes') : (est.neto ? 'sin golpes de ventaja' : 'bruto')) + '</span></div>'
        + '<div class="ame-step"><button type="button" class="ame-mm" data-am="g:' + k + ':-1" aria-label="Un golpe menos">−</button>'
        + '<button type="button" class="ame-num' + (t ? ' ok' : '') + '" data-am="g:' + k + ':0" aria-label="Golpes de ' + esc(j.nombre) + '">' + g[k] + '</button>'
        + '<button type="button" class="ame-mm" data-am="g:' + k + ':1" aria-label="Un golpe más">+</button></div>'
        + '<div class="ame-res"><span>' + (est.neto ? 'Neto <b>' + (t ? neto : '–') + '</b>' : '&nbsp;') + '</span><span>Puntos <b class="ame-pt">' + (pts ? num(pts.pts[k]) : '–') + '</b></span></div></div>';
    }).join('');
    const acumFila = est.jug.map((j, k) => '<div class="ame-pago"><span>' + esc(j.nombre) + '</span><b>' + num(acum[k] + (pts ? pts.pts[k] : 0)) + '</b></div>').join('');
    const ultimo = i === est.n - 1;
    return '<div class="ame-cab">' + volverBtn('atras', 'Salir') + '<span class="ame-prog">' + (i + 1) + ' de ' + est.n + '</span></div>'
      + '<div class="ame-etq">AMERICANA</div><h1 class="ame-tit">Hoyo ' + nHoyo(est, i) + ' <small>· Par ' + par + '</small></h1>'
      + (arrastreAqui > 0 ? '<div class="ame-arr">Este hoyo vale <b>' + (6 + arrastreAqui) + ' puntos</b> (6 + ' + arrastreAqui + ' que se arrastran)</div>' : '')
      + (pts && pts.empate3 && p.arrastre && !ultimo ? '<div class="ame-arr">Triple empate: nadie cobra. El siguiente hoyo vale <b>' + pts.vale + ' + 6</b>.</div>' : '')
      + '<div class="ame-card ame-hoyo">' + filas + '</div>'
      + '<div class="ame-card ame-acum"><div class="ame-ct">Puntos hasta ahora</div>' + acumFila + '</div>'
      + (!listo ? '<div class="ame-nota ame-cen">Toca el número de cada jugador para confirmar sus golpes.</div>' : '')
      + '<div class="ame-doble">' + (i > 0 ? '<button type="button" class="ame-sec" data-am="ant">‹ Anterior</button>' : '<span></span>')
      + '<button type="button" class="ame-rojo ame-sig" data-am="sig"' + (listo ? '' : ' disabled') + '>' + (ultimo ? 'Ver resultado' : 'Siguiente hoyo ›') + '</button></div>';
  }

  // ---------- 3 · Resultado y cuentas ----------
  function htmlResultado(){
    const est = estado(), r = M.calcular(est), nombres = est.jug.map(j => j.nombre);
    const pg = M.pagos(r.total, nombres, p.valor);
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
      + '<button type="button" class="ame-rojo" data-am="nueva">Nueva partida</button>'
      + '<button type="button" class="ame-sec ame-ancho" data-am="cerrar">Salir</button>';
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
  function accion(a, el){
    if(a === 'cerrar'){ cerrar(); return; }
    if(a === 'info'){ vista = 'info'; pintar(); subir(); return; }
    if(a === 'infoVolver'){ vista = 'ajustes'; pintar(); subir(); return; }
    if(a.indexOf(':') > 0 && vista === 'ajustes'){
      const [k, v] = a.split(':');
      borrador[k] = (k === 'neto' || k === 'arrastre') ? v === 'true' : v; borrador.msg = ''; pintar(); return;
    }
    if(a === 'menos' || a === 'mas'){ borrador.valor = Math.max(0, Math.round((borrador.valor + (a === 'mas' ? .25 : -.25)) * 100) / 100); pintar(); return; }
    if(a === 'empezar') return empezar();
    if(a === 'atras'){ cerrar(); return; }
    if(a === 'nueva'){ p = null; guardar(); borrador = nuevoBorrador(); vista = 'ajustes'; pintar(); subir(); return; }
    if(a === 'revisar'){ p.fin = false; p.hoyo = 0; guardar(); vista = 'hoyo'; pintar(); subir(); return; }
    if(a.charAt(0) === 'g' && a.charAt(1) === ':') return golpe(a.split(':'));
    if(a === 'ant'){ p.hoyo = Math.max(0, p.hoyo - 1); guardar(); pintar(); subir(); return; }
    if(a === 'sig') return siguiente();
  }
  function empezar(){
    const b = borrador, n = b.nombres.filter(Boolean);
    if(n.length < 3){ b.msg = 'Elige los tres jugadores.'; pintar(); return; }
    if(new Set(n).size < 3){ b.msg = 'Los tres jugadores tienen que ser distintos.'; pintar(); return; }
    const nh = b.cuantos === '18' ? 18 : 9;
    p = { campo: b.campo, cuantos: b.cuantos, neto: b.neto, arrastre: b.arrastre, valor: b.valor,
      jug: b.nombres.map(nm => ({ nombre: nm, hcp: hcpDe(nm) })), golpes: new Array(nh).fill(null), tocados: new Array(nh).fill(null).map(() => [false, false, false]), hoyo: 0, fin: false };
    guardar(); vista = 'hoyo'; pintar(); subir();
  }
  function golpe(partes){
    const i = p.hoyo, k = Number(partes[1]), d = Number(partes[2]), est = estado(), par = est.par[i];
    const g = (p.golpes[i] || [par, par, par]).slice(), t = (p.tocados[i] || [false, false, false]).slice();
    if(d) g[k] = Math.max(1, Math.min(15, g[k] + d));
    t[k] = true; p.golpes[i] = g; p.tocados[i] = t;
    // Si se cambia un hoyo anterior, lo de después se recalcula solo (no se borra nada)
    guardar(); pintar();
  }
  function siguiente(){
    const est = estado(), i = p.hoyo;
    if(!(p.tocados[i] || []).every(Boolean)) return;
    if(i < est.n - 1){ p.hoyo = i + 1; vista = 'hoyo'; }
    else { p.fin = true; vista = 'resultado'; }
    guardar(); pintar(); subir();
  }

  window.acgolfAmericana = { abrir, cerrar };
})();
