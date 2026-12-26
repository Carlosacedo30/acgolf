/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Marcador y validación cruzada (versión de pruebas, estilo NextCaddy) ---
// Cada jugador, con su móvil y su cuenta, apunta sus golpes y los del jugador al que marca.
// Hoyo a hoyo se compara lo que apunta cada uno: ✅ coincide / ⚠️ no coincide.
// Al final se entrega la tarjeta: es oficial cuando la entrega el jugador y la confirma su marcador.
// Solo en las partidas de una liga creada en «Crear liga»; las partidas normales cuentan sin marcador.
(function(){
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const corto = n => String(n || '').trim().replace(/\s+/g, ' ');   // norma de Carlos: en los marcadores siempre el nombre completo
  let est = null, estCode = null, estJson = '', cargando = false, aviso = '';
  let elegidos = null, elegidosKey = '';       // marcadores elegidos en pantalla antes de confirmar
  let llegada = { hoyo: null, completo: false }, avanceTimer = null, entradaHecha = '';
  // Al salir de la pantalla de golpes se olvida, para que la próxima vez que entres vaya al hoyo que falta
  setInterval(() => { try { if(!document.querySelector('.screen.active[data-screen="3"]')) entradaHecha = ''; } catch(e){} }, 1000);

  // ---------- ¿Hace falta marcador? ----------
  // Solo en las partidas que salen de una liga creada en «Crear liga».
  // Las partidas normales no llevan marcador y cuentan solas para la liga semanal y mensual.
  const modos = {};                       // código de partida → true (de una liga creada) / false (normal)
  const conMarcadorEn = code => modos[code] === true;
  // Un «sí» (liga con marcadores) se guarda para siempre; un «no» solo 15 s: una liga recién creada puede tardar un momento en
  // reconocerse y, si el «no» se quedara guardado, saldría el marcador de partida normal hasta cerrar la app (Carlos, 3-dic-2026)
  const modoNoHasta = {}, recomprobando = {};
  // Sin cobertura: copia de quién marca a quién en las partidas con marcadores (las 3 últimas)
  const GUARDADAS = 'acgolfMarcadoresGuardados';
  const leerGuardadas = () => { try { return JSON.parse(localStorage.getItem(GUARDADAS)) || {}; } catch(e){ return {}; } };
  function guardarEst(code, datos){
    try {
      const todo = leerGuardadas();
      todo[code] = { t: Date.now(), est: datos };
      Object.keys(todo).sort((a, b) => todo[b].t - todo[a].t).slice(3).forEach(k => delete todo[k]);
      localStorage.setItem(GUARDADAS, JSON.stringify(todo));
    } catch(e){}
  }
  function sinRespuesta(code){ if(leerGuardadas()[code]) modos[code] = true; }
  async function cargarModo(code){
    if(modos[code] === true) return;
    if(navigator.onLine === false){ sinRespuesta(code); if(modos[code] === true) return; }
    if(code in modos && Date.now() < (modoNoHasta[code] || 0)) return;
    try {
      const { data, error } = await initSupabase().rpc('es_partida_liga', { p_code: code });
      if(!error){ modos[code] = data === true; modoNoHasta[code] = Date.now() + 15000; }
      else sinRespuesta(code);
    } catch(e){ sinRespuesta(code); }
  }
  // Para que otros archivos (el caddie Curro y Lola) sepan si esta partida es de la liga con marcadores
  window.acgolfModoMarcador = { cargar: cargarModo, con: conMarcadorEn };
  window.acgolfMarcadorRecargar = () => cargar(true);   // lo usa la mesa para refrescar al momento

  const yo = () => window.miPerfil && window.miPerfil.player_name;
  const grupoEst = () => (est || []).find(g => +g.grupo === +activeGroup);
  const miIdx = () => players.findIndex(n => n === yo());
  function propio(idx, h){
    const inp = document.querySelector('.golpes-input[data-hole="' + h + '"][data-player-index="' + idx + '"]');
    const v = inp ? parseInt(inp.value, 10) : NaN;
    return isNaN(v) || v <= 0 ? null : v;
  }
  // ---------- Sin cobertura: las marcas se guardan en el móvil y se envían solas al volver ----------
  const COLA = 'acgolfColaMarcas';
  let colaMem = [], vaciando = false;
  try { colaMem = JSON.parse(localStorage.getItem(COLA) || '[]'); if(!Array.isArray(colaMem)) colaMem = []; } catch(e){ colaMem = []; }
  const guardarCola = () => { try { localStorage.setItem(COLA, JSON.stringify(colaMem)); } catch(e){} };
  const esRed = err => !navigator.onLine || /fetch|network|load failed|timeout|offline/i.test(String(err && (err.message || err)));
  function pintarCola(){
    let b = document.getElementById('mkCola');
    if(!colaMem.length){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement('div'); b.id = 'mkCola'; b.className = 'mk-cola'; document.body.appendChild(b); }
    b.textContent = '📵 Guardado en tu móvil, se enviará con cobertura (' + colaMem.length + ')';
  }
  function encolar(m){
    colaMem = colaMem.filter(x => !(x.code === m.code && x.grupo === m.grupo && x.i === m.i && x.h === m.h));
    colaMem.push(m); guardarCola(); pintarCola();
  }
  async function vaciarCola(){
    if(vaciando || !colaMem.length) return;
    vaciando = true;
    const resto = [];
    for(const m of colaMem.slice()){
      try {
        const { error } = await initSupabase().rpc('anotar_marca', { p_code: m.code, p_grupo: m.grupo, p_jugador: m.i, p_hoyo: m.h, p_golpes: m.v });
        if(error && esRed(error)) resto.push(m);       // sigue sin cobertura: se queda guardada
      } catch(e){ resto.push(m); }                       // (si es otro error, por ejemplo tarjeta ya entregada, se descarta)
    }
    colaMem = resto; guardarCola(); vaciando = false; pintarCola();
    if(!resto.length) cargar(true);
  }
  window.addEventListener('online', vaciarCola);
  setInterval(vaciarCola, 15000);
  setTimeout(() => { pintarCola(); vaciarCola(); }, 3000);

  function marca(g, idx, h){
    const q = colaMem.find(x => x.code === currentRoundCode && x.grupo === +activeGroup && x.i === +idx && x.h === +h);
    if(q) return q.v;
    const j = g && g.jugadores.find(x => +x.idx === +idx);
    const v = j && j.marcas ? j.marcas[String(h)] : null;
    return v == null ? null : +v;
  }
  const marcados = g => g ? g.jugadores.filter(j => +j.marcador_idx === miIdx()).map(j => +j.idx) : [];
  // Jugador «sin móvil» (Carlos, 26-dic-2026): no apunta lo suyo; vale lo que apunta quien le marca, así que no hay nada que comparar
  const sinM = (g, i) => !!(g && g.jugadores.some(j => +j.idx === +i && j.sin_movil && +j.idx !== miIdx()));
  const nombreCompleto = n => String(n || '').trim().replace(/\s+/g, ' ');
  const nHoyos = () => typeof hoyosPartida === 'function' ? hoyosPartida() : 18;
  // ¿En este hoyo, lo que apunto yo (o lo que apunto de quien marco) NO coincide con lo del otro?
  function malEn(g, h){
    return [miIdx()].concat(marcados(g)).some(i => { if(sinM(g, i)) return false; const a = propio(i, h), b = marca(g, i, h); return a != null && b != null && a !== b; });
  }
  // Primer hoyo, en el orden en que se juega (según por dónde sale el grupo), donde aún falta algo mío o de quien marco
  function primerHoyoPorApuntar(g){
    let h = typeof hoyoSalidaActual === 'function' ? hoyoSalidaActual() : 1;
    for(let i = 0; i < nHoyos(); i++){
      if(!hoyoMioCompleto(g, h)) return h;
      const sig = typeof hoyoSiguiente === 'function' ? hoyoSiguiente(h) : h + 1;
      if(!sig || sig === h) break; h = sig;
    }
    return null;
  }
  function primerMal(g){ for(let h = 1; h <= nHoyos(); h++) if(malEn(g, h)) return h; return null; }
  const soyJugador = g => !!g && miIdx() >= 0 && g.jugadores.some(j => +j.idx === miIdx() && j.marcador_idx != null);
  // Mis hoyos y los de quien marco, todos apuntados por mí
  function todoApuntado(g){
    const ids = [miIdx()].concat(marcados(g));
    for(let h = 1; h <= nHoyos(); h++) if(propio(miIdx(), h) == null || marcados(g).some(i => marca(g, i, h) == null)) return false;
    return ids.length > 0;
  }

  async function cargar(forzar){
    if(!currentRoundCode || cargando) return;
    cargando = true;
    try {
      // Partida normal recién creada con el interruptor «Partida con marcador» encendido
      const pend = window.acgolfMarcadorPendiente;
      if(pend && currentRoundCode !== pend.antes){
        window.acgolfMarcadorPendiente = null;
        try { const r = await initSupabase().rpc('poner_marcador', { p_code: currentRoundCode }); if(!r.error && r.data === true) modos[currentRoundCode] = true; } catch(e){}
      }
      await cargarModo(currentRoundCode);
      if(!conMarcadorEn(currentRoundCode)){ est = []; estCode = currentRoundCode; estJson = '[]'; cargando = false; if(forzar){ repintarHoyo(); pintarEntrega(); } return; }
      const { data, error } = await initSupabase().rpc('estado_marcas', { p_code: currentRoundCode });
      if(error) throw error;
      const json = JSON.stringify(data || []);
      const cambio = json !== estJson || estCode !== currentRoundCode;
      est = data || []; estCode = currentRoundCode; estJson = json;
      guardarEst(estCode, est);
      if(cambio || forzar){ repintarHoyo(); pintarEntrega(); pintarFirma(); }
    } catch(e){
      // Sin respuesta del servidor y sin datos en pantalla: se usa la copia del móvil
      const copia = leerGuardadas()[currentRoundCode];
      if(copia && conMarcadorEn(currentRoundCode) && estCode !== currentRoundCode){
        est = copia.est; estCode = currentRoundCode; estJson = JSON.stringify(est); repintarHoyo();
      }
    }
    cargando = false;
  }
  function repintarHoyo(){
    const scr = document.querySelector('.screen.active[data-screen="3"]');
    if(scr && typeof window.renderHoleView === 'function') window.renderHoleView();
  }
  setInterval(() => { if(document.visibilityState === 'visible' && currentRoundCode) cargar(); }, 5000);
  // Si la partida ya se sabe «con marcadores» pero la hoja de golpes sigue en modo normal, se repinta sola (una vez por cambio)
  let vigiaFirma = '';
  setInterval(() => { try {
    if(document.visibilityState !== 'visible' || !currentRoundCode || !conMarcadorEn(currentRoundCode) || !pantallaActiva(3)) return;
    const w = document.getElementById('hvPlayers');
    if(!w || !w.querySelector('.hv-scores')) { vigiaFirma = ''; return; }
    if(players.filter(Boolean).length < 2) return;
    const f = currentRoundCode + ':' + activeGroup + ':' + (est ? est.length : -1);
    if(f === vigiaFirma) return;
    vigiaFirma = f; repintarHoyo();
  } catch(e){} }, 1500);

  // ---------- Elegir quién marca a quién (antes de empezar) ----------
  function htmlElegir(n){
    const key = currentRoundCode + ':' + activeGroup + ':' + players.join('|');
    if(elegidosKey !== key){ elegidosKey = key; elegidos = players.map((_, i) => (i + 1) % n); }
    return '<div class="mk-elegir">'
      + '<div class="mk-tit">Confirma los marcadores antes de empezar</div>'
      + '<p class="mk-p">Esta partida es de liga: no se puede apuntar ningún golpe hasta que confirméis quién marca a quién. Cada uno apunta en su móvil sus golpes y los del jugador al que marca. Toca para cambiarlo.</p>'
      + players.map((name, i) => '<div class="mk-fila"><div class="mk-q">A <b>' + esc(name) + '</b> le marca:</div><div class="mk-ops">'
          + players.map((m, j) => j === i ? '' : '<button type="button" class="mk-op' + (elegidos[i] === j ? ' on' : '') + '" data-i="' + i + '" data-j="' + j + '">' + esc(corto(m)) + '</button>').join('')
          + '</div></div>').join('')
      + (aviso ? '<p class="mk-aviso">' + esc(aviso) + '</p>' : '')
      + '<button type="button" class="mk-btn" id="mkEmpezar">Empezar a jugar</button></div>';
  }
  function enlazarElegir(wrap){
    wrap.querySelectorAll('.mk-op').forEach(b => b.onclick = () => { elegidos[+b.dataset.i] = +b.dataset.j; aviso = ''; window.renderHoleView(); });
    const go = wrap.querySelector('#mkEmpezar');
    if(go) go.onclick = async () => {
      go.disabled = true; go.textContent = 'Guardando…';
      const { error } = await initSupabase().rpc('fijar_marcadores', { p_code: currentRoundCode, p_grupo: +activeGroup, p_marcadores: elegidos });
      aviso = error ? String(error.message) : '';
      await cargar(true);
      window.renderHoleView();
    };
  }

  // ---------- Hoyo: tarjeta «Marcas a», teclado a la vista y «Tu grupo» (diseño aprobado por Carlos, 15-nov-2026) ----------
  // Se apunta lo mismo que antes (mis golpes y los del jugador al que marco). Cambia la forma: una tarjeta azul dice
  // a quién se le están poniendo los golpes, el teclado está siempre a la vista y debajo sale la lista del grupo.
  function estadoTxt(mio, otro, quien){
    if(mio == null) return { cls:'', txt:'&nbsp;' };
    if(otro == null) return { cls:'espera', txt: quien === 'tu marcador' ? 'Falta que lo apunte tu marcador' : 'Falta que lo apunte él' };
    return mio === otro ? { cls:'ok', txt:'✓ Coincide' } : { cls:'mal', txt:(quien === 'tu marcador' ? 'Tu marcador puso ' : 'Él se puso ') + '<b>' + otro + '</b>' };
  }
  let selI = null, selClave = '', selSalta = false;   // a quién le estoy poniendo los golpes en este hoyo
  const claseRes = (v, par) => { if(v == null || par == null || isNaN(par)) return ''; const d = v - par; return d <= -2 ? 'tb-eagle' : d === -1 ? 'tb-birdie' : d === 0 ? 'tb-par' : d === 1 ? 'tb-bogey' : 'tb-doble'; };
  const valDe = (g, i, h) => i === miIdx() ? propio(i, h) : marca(g, i, h);   // lo que he apuntado YO a ese jugador
  function elegirColumna(g, h){
    const cols = [miIdx()].concat(marcados(g));
    const clave = currentRoundCode + ':' + activeGroup + ':' + h;
    const falta = cols.find(i => valDe(g, i, h) == null);
    if(selClave !== clave || cols.indexOf(selI) < 0){ selClave = clave; selI = falta != null ? falta : cols[cols.length > 1 ? 1 : 0]; }
    else if(selSalta && falta != null && valDe(g, selI, h) != null) selI = falta;   // apuntado uno, pasa solo al que falta
    selSalta = false;
    return selI;
  }
  const recibeEn = (i, si) => Math.max(0, si != null ? strokesForHole(hcpJuego(i), si) : 0);
  // Liga con marcadores (norma de Carlos, 3-dic-2026): DOS filas con el diseño de las partidas normales: la tuya y la del jugador al que marcas
  // («Marcas a»). El teclado de golpes está ESCONDIDO: sale al pulsar el + de la fila.
  function fila(g, i, h, par, si){
    const me = miIdx(), esYo = i === me;
    const val = valDe(g, i, h);
    const otro = esYo ? marca(g, i, h) : sinM(g, i) ? null : propio(i, h);
    const st = sinM(g, i) ? { cls: '', txt: val == null ? '&nbsp;' : 'Apuntado' } : estadoTxt(val, otro, esYo ? 'tu marcador' : corto(players[i]));
    const rec = recibeEn(i, si), n = Math.max(0, rec);
    const pips = n ? Array.from({ length: Math.min(n, 3) }, () => '<i></i>').join('') : '<i class="off"></i>';
    let rc = '', rt = '—';
    if(val != null && par != null && !isNaN(par)){
      const diff = (val - rec) - par;
      rt = diff === 0 ? 'PAR' : (diff > 0 ? '+' + diff : String(diff));
      rc = (diff === 0 ? 'par' : (diff > 0 ? 'over' : 'under')) + ' ' + (diff <= -2 ? 'r-eagle' : diff === -1 ? 'r-birdie' : diff === 0 ? 'r-par' : diff === 1 ? 'r-bogey' : 'r-doble');
    }
    const marcadorDe = g.jugadores.find(x => +x.idx === i);
    const sub = esYo ? 'Te marca ' + esc(corto(players[(marcadorDe || {}).marcador_idx])) : (rec === 0 ? 'No recibe golpes' : rec === 1 ? 'Recibe 1 golpe' : 'Recibe ' + rec + ' golpes');
    const nom = esc(players[i]);
    return '<div class="hv-cell mn-fila' + (esYo ? ' yo' : ' cuenta marca') + (st.cls ? ' ' + st.cls : '') + '" data-i="' + i + '">'
      + '<div class="hv-info">'
      + (esYo ? '' : '<div class="mn-ma">Marcas a' + (sinM(g, i) ? ' <em>Sin móvil</em>' : '') + '</div>')
      + '<div class="hv-n" title="' + nom + '">' + esc(corto(players[i])) + '</div>'
      + '<div class="hv-tp' + (n ? '' : ' cero') + '"><span class="gr-pips" aria-hidden="true">' + pips + '</span><span>' + (esYo ? 'Tu par' : 'Su par') + ' <b>' + (par != null && !isNaN(par) ? par + n : '—') + '</b></span></div>'
      + '<div class="mn-sub">' + sub + '</div>'
      + '<div class="mn-est">' + (val == null ? '&nbsp;' : st.txt) + '</div>'
      + '</div>'
      + '<input class="stroke-box' + (val != null ? ' filled' : '') + '" type="text" inputmode="none" readonly placeholder="+" value="' + (val != null ? val : '') + '" data-i="' + i + '" aria-label="Golpes de ' + nom + ' (toca para anotar)">'
      + '<div class="result-box ' + rc + '">' + rt + '</div>'
      + '</div>';
  }
  function htmlColumnas(g, h, par, si){
    const me = miIdx();
    const cols = [me].concat(marcados(g));
    return '<div class="mk-cols mn-marca mn-filas">'
      + '<div class="hv-scores' + (cols.length > 2 ? ' mn-tres' : '') + '" style="--n:' + cols.length + '">' + cols.map(c => fila(g, c, h, par, si)).join('') + '</div>'
      + '</div>';
  }
  // Teclado grande de siempre (del 1 al 12 y «Borrar golpes»): para 10 o más golpes y para borrar
  function abrirTeclado(g, i, h, par, si){
    const esYo = i === miIdx();
    const actual = valDe(g, i, h);
    openNumPad({ name: esYo ? players[i] + ' (tú)' : players[i] + ' · le marcas tú', hole: h, par: par, tuPar: par != null && !isNaN(par) ? par + recibeEn(i, si) : null, value: actual == null ? '' : String(actual),
      onPick: v => { if(v !== '') selSalta = true; return esYo ? apuntarPropio(i, h, v) : apuntarMarca(g, i, h, v); } });
    if(!esYo){   // a otro jugador se le dice «su par»
      const s = document.querySelector('#npGrid .np-key.is-par small'); if(s) s.textContent = 'su par';
      const b = document.querySelector('#npSub b'); if(b) b.textContent = b.textContent.replace('Tu par', 'Su par');
    }
  }
  function enlazarColumnas(wrap, g, h, par, si){
    wrap.querySelectorAll('.stroke-box').forEach(b => {
      const abrir = ev => { if(ev) ev.preventDefault(); const i = +b.dataset.i; selI = i; abrirTeclado(g, i, h, par, si); };
      b.onclick = abrir;
      b.onkeydown = ev => { if(ev.key === 'Enter' || ev.key === ' ') abrir(ev); };
    });
  }
  // Tarjeta entregada = cerrada: ya no se puede cambiar ningún golpe (Carlos, 23-nov-2026)
  const cerrada = g => { try { return !!g && conMarcadorEn(currentRoundCode) && (entregadaYa(g) || (g.jugadores.length > 0 && g.jugadores.every(j => j.validada))); } catch(e){ return false; } };
  function apuntarPropio(i, h, v){
    if(cerrada(grupoEst())) return;
    const real = document.querySelector('.golpes-input[data-hole="' + h + '"][data-player-index="' + i + '"]');
    if(real){ real.value = v; real.dispatchEvent(new Event('input', { bubbles: true })); }
    window.renderHoleView(); quizaAvanzar(h);
  }
  async function apuntarMarca(g, i, h, v){
    if(cerrada(g)) return;
    const j = g.jugadores.find(x => +x.idx === i);
    if(j){ j.marcas = j.marcas || {}; if(v === '') delete j.marcas[String(h)]; else j.marcas[String(h)] = +v; }
    if(sinM(g, i)){   // sin móvil: lo que apunto es también su tarjeta (así cuenta en la clasificación, también sin cobertura)
      const real = document.querySelector('.golpes-input[data-hole="' + h + '"][data-player-index="' + i + '"]');
      if(real){ real.value = v; real.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    window.renderHoleView(); quizaAvanzar(h);
    const val = v === '' ? null : +v;
    let error = null;
    try { ({ error } = await initSupabase().rpc('anotar_marca', { p_code: currentRoundCode, p_grupo: +activeGroup, p_jugador: i, p_hoyo: h, p_golpes: val })); }
    catch(e){ error = e; }
    if(error){
      if(esRed(error)){ encolar({ code: currentRoundCode, grupo: +activeGroup, i: i, h: h, v: val }); window.renderHoleView(); return; }
      alert(error.message || 'No se pudo guardar. Revisa la cobertura.');
    }
    cargar(true);
  }
  function hoyoMioCompleto(g, h){
    const me = miIdx();
    return propio(me, h) != null && marcados(g).every(i => marca(g, i, h) != null);
  }
  function quizaAvanzar(h){
    clearTimeout(avanceTimer);
    const g = grupoEst();
    if(!g || llegada.completo || h >= nHoyos() || !hoyoMioCompleto(g, h) || malEn(g, h) || todoApuntado(g) || cerrada(g)) return;
    avanceTimer = setTimeout(() => {
      if(currentHole !== h || !hoyoMioCompleto(grupoEst(), h) || malEn(grupoEst(), h)) return;
      currentHole = h + 1; window.renderHoleView();
    }, 1500);
  }
  function marcarFichasHoyos(g){
    const me = miIdx();
    document.querySelectorAll('#holeStrip .hole-chip').forEach(c => {
      const h = +c.dataset.hole;
      const mal = [me].concat(marcados(g)).some(i => { if(sinM(g, i)) return false; const a = propio(i, h), b = marca(g, i, h); return a != null && b != null && a !== b; });
      c.classList.toggle('mk-mal', mal);
      const pm = primerMal(g);
      c.classList.toggle('mk-bloq', pm != null && h > pm);
    });
  }

  if(typeof window.renderHoleView === 'function'){
    const orig = window.renderHoleView;
    window.renderHoleView = function(){
      const r = orig.apply(this, arguments);
      try { pintarHoyo(); } catch(e){ console.error(e); }
      return r;
    };
  }
  function pintarHoyo(){
    const wrap = document.getElementById('hvPlayers');
    const scores = wrap && wrap.querySelector('.hv-scores');
    if(!scores || !currentRoundCode || !yo()) return;
    if(!(currentRoundCode in modos)){ cargar(true); return; }
    if(!conMarcadorEn(currentRoundCode)){
      // Una liga recién creada puede tardar un momento en reconocerse: se vuelve a preguntar cada 15 s y, si ya es liga, se repinta
      const c0 = currentRoundCode;
      if(!recomprobando[c0] && (recomprobando['n' + c0] = (recomprobando['n' + c0] || 0) + 1) <= 12){
        recomprobando[c0] = true;
        setTimeout(async () => {
          recomprobando[c0] = false;
          try { modoNoHasta[c0] = 0; await cargarModo(c0); if(conMarcadorEn(c0) && currentRoundCode === c0){ cargar(true); window.renderHoleView(); } } catch(e){}
        }, 4000);
      }
      return; // sin marcador: se apunta como siempre
    }
    const n = players.filter(Boolean).length;
    if(n < 2){
      return; // juega solo: se apunta como siempre
    }
    if(estCode !== currentRoundCode){ cargar(true); scores.outerHTML = '<div class="mk-p">Cargando marcadores…</div>'; return; }
    const g = grupoEst();
    if(!g) return;
    const conMarcadores = g.jugadores.every(j => j.marcador_idx != null);
    if(!conMarcadores){
      // Mientras no se confirmen los marcadores, no se puede apuntar ningún golpe (mire quien mire, apunte quien apunte)
      // Quien no juega esta partida (administrador, espectador) no recibe nada ni puede fijar marcadores: eligen solo los jugadores, con la ruleta (Carlos, 4-dic-2026)
      if(miIdx() < 0){ const vacio = document.createElement('div'); vacio.className = 'mk-nada'; scores.replaceWith(vacio); return; }
      const div = document.createElement('div');
      div.innerHTML = htmlElegir(n);
      scores.replaceWith(div.firstElementChild);
      enlazarElegir(wrap);
      return;
    }
    const me = miIdx();
    if(me < 0) return; // marcadores ya confirmados, pero este usuario no juega en este grupo: se ve como siempre
    // BLOQUEO: no se puede pasar del primer hoyo que no coincide hasta arreglarlo
    const pm = primerMal(g);
    if(pm != null && currentHole > pm){ currentHole = pm; window.renderHoleView(); return; }
    // AL ENTRAR en la partida: se va directo al primer hoyo que falta por apuntar (si saliste en el 4, entras en el 5).
    // Solo una vez por entrada: después cada uno se mueve por los hoyos como quiera.
    if(estCode === currentRoundCode && entradaHecha !== currentRoundCode + ':' + activeGroup){
      entradaHecha = currentRoundCode + ':' + activeGroup;
      if(!cerrada(g) && !todoApuntado(g)){
        const falta = primerHoyoPorApuntar(g);
        if(falta != null && falta !== currentHole){ currentHole = falta; window.renderHoleView(); return; }
      }
    }
    const h = currentHole;
    const input0 = document.querySelector('.golpes-input[data-hole="' + h + '"]');
    const par = input0 ? parseInt(input0.dataset.par, 10) : null;
    const si = input0 ? parseInt(input0.dataset.strokeIndex, 10) : null;
    if(llegada.hoyo !== h){ llegada = { hoyo: h, completo: hoyoMioCompleto(g, h) }; clearTimeout(avanceTimer); }
    const div = document.createElement('div');
    div.innerHTML = htmlColumnas(g, h, par, isNaN(si) ? null : si);
    scores.replaceWith(div.firstElementChild);
    enlazarColumnas(wrap, g, h, par, isNaN(si) ? null : si); marcarFichasHoyos(g);
    if(cerrada(g)){
      const caja = wrap.querySelector('.mk-cols');
      if(caja){
        caja.querySelectorAll('.stroke-box').forEach(e => { e.disabled = true; e.onclick = null; e.onkeydown = null; });
        const nota = document.createElement('div'); nota.className = 'mk-cerrada';
        nota.innerHTML = '✓ Tarjeta entregada: los golpes ya no se pueden cambiar.';
        caja.parentNode.insertBefore(nota, caja);
      }
    }
    const cols = wrap.querySelector('.mk-cols');
    if(cols && malEn(g, h)){
      // «No coincide»: se ven los dos números y cada uno puede cambiar el suyo o dejar el del otro con un toque (no hace falta administrador)
      const me = miIdx();
      const items = [me].concat(marcados(g)).map(i => {
        const esYo = i === me;
        const mio = esYo ? propio(i, h) : marca(g, i, h), otro = esYo ? marca(g, i, h) : propio(i, h);
        if(sinM(g, i) || mio == null || otro == null || mio === otro) return null;
        const mj = g.jugadores.find(x => +x.idx === i);
        const quien = esYo ? corto(players[(mj || {}).marcador_idx]) : corto(players[i]);
        return { i, esYo, mio, otro, quien };
      }).filter(Boolean);
      const b = document.createElement('div'); b.className = 'tf-mal mk-mal-card';
      b.innerHTML = '<b>⚠️ NO COINCIDE</b>'
        + items.map((it, k) => '<div class="mk-mal-fila"><p>' + (it.esYo
            ? 'Tú pusiste <b>' + it.mio + '</b> y ' + esc(it.quien) + ' apuntó <b>' + it.otro + '</b>.'
            : 'Tú apuntaste <b>' + it.mio + '</b> a ' + esc(it.quien) + ' y él se puso <b>' + it.otro + '</b>.') + '</p>'
          + '<div class="mk-mal-bot"><button type="button" class="mk-mal-cambia" data-k="' + k + '">Cambiar el mío</button>'
          + '<button type="button" class="mk-mal-deja" data-k="' + k + '">Dejar el de ' + esc(it.quien) + ' (' + it.otro + ')</button></div></div>').join('')
        + '<span>El hoyo ' + (h + 1 <= nHoyos() ? (h + 1) : 'siguiente') + ' queda BLOQUEADO hasta que lo arregléis. Habladlo entre los dos: cada uno corrige solo su número, o acepta el del otro con un toque. No hace falta administrador.</span>';
      cols.parentNode.insertBefore(b, cols);
      b.querySelectorAll('.mk-mal-cambia').forEach(btn => btn.onclick = () => {
        const it = items[+btn.dataset.k]; selI = it.i; window.renderHoleView();
      });
      b.querySelectorAll('.mk-mal-deja').forEach(btn => btn.onclick = () => {
        const it = items[+btn.dataset.k]; btn.disabled = true;
        if(it.esYo) apuntarPropio(it.i, h, String(it.otro)); else apuntarMarca(g, it.i, h, String(it.otro));
      });
    }
    ponerFlechas(g, h); try{ cartelGrupo(); }catch(e){}
    pintarFirma();
  }
  // ---- Reforma: flechas grandes, cartel de grupo y cambio de hoyo solo si todo coincide ----
  function ponerFlechas(g, h){
    const ok = hoyoMioCompleto(g, h) && !malEn(g, h);
    const nx = document.getElementById('holeNextBtn'), pv = document.getElementById('holePrevBtn');
    const sig = typeof hoyoSiguiente === 'function' ? hoyoSiguiente(h) : h + 1, ant = typeof hoyoAnterior === 'function' ? hoyoAnterior(h) : h - 1;
    const ultimo = h >= nHoyos();
    if(nx){ nx.classList.toggle('mk-off', !ok && !ultimo); nx.classList.toggle('mk-go', ok && !ultimo); }
    const w = document.getElementById('hvPlayers'); if(!w) return;
    let a = document.getElementById('mkAvisoHoyo'); if(a) a.remove();
    if(cerrada(g) || todoApuntado(g)) return;   // partida terminada o tarjeta entregada: ningún cartel de «pasando al hoyo» (solo sale mientras se juega)
    a = document.createElement('div'); a.id = 'mkAvisoHoyo';
    if(ok && !ultimo){
      a.className = 'mk-aviso ok';
      a.innerHTML = '✓ Todo correcto. Pasando al hoyo ' + sig + '…<div class="mk-barra"><i></i></div><button type="button" id="mkQuedar">Quedarme en el hoyo ' + h + '</button>';
      w.appendChild(a);
      a.querySelector('#mkQuedar').onclick = () => { clearTimeout(avanceTimer); llegada.completo = true; a.remove(); };
    } else if(!ok){
      const f = [];
      if(propio(miIdx(), h) == null) f.push('tú');
      marcados(g).forEach(i => { if(marca(g, i, h) == null) f.push(corto(players[i])); });
      const sinMarcador = g.jugadores.filter(j => propio(+j.idx, h) == null || marca(g, +j.idx, h) == null);
      if(malEn(g, h)) return;
      a.className = 'mk-aviso espera';
      a.innerHTML = 'No puedes pasar todavía: faltan marcas en este hoyo.';
      w.appendChild(a);
    }
  }
  function cartelGrupo(){
    const sec = document.getElementById('marcadorSection'); if(!sec) return;
    let c = document.getElementById('mkCartelGrupo');
    const g = est && typeof grupoEst === 'function' ? grupoEst() : null;
    const multi = est && est.length > 1;
    if(!g || !multi || typeof miIdx !== 'function' || miIdx() < 0){ if(c) c.remove(); return; }
    if(!c){ c = document.createElement('div'); c.id = 'mkCartelGrupo'; c.className = 'mk-cartel'; sec.parentNode.insertBefore(c, sec); }
    const mg = (typeof matchGroups !== 'undefined' && matchGroups[activeGroup]) || {};
    const sal = mg.hora ? ' · sales a las ' + mg.hora.padStart(5, '0') : (Number(mg.hoyoSalida) > 1 ? ' · sales por el hoyo ' + mg.hoyoSalida : '');
    c.textContent = 'Estás en el Grupo ' + (+activeGroup + 1) + sal;
  }

  // ---------- FIRMAR LA TARJETA: pantalla grande al terminar (estilo GolfDirecto) ----------
  let firmaOculta = '', mostrarEntregada = false, firmando = false;
  const pantallaActiva = n => document.querySelector('.screen.active[data-screen="' + n + '"]');
  const entregadaYa = g => { const mia = g && g.jugadores.find(j => +j.idx === miIdx()); return !!mia && (mia.validada || (mia.entregada && marcados(g).every(i => (g.jugadores.find(j => +j.idx === i) || {}).confirmada))); };
  const hayCola = () => colaMem.some(x => x.code === currentRoundCode);
  const tarjetaCuadra = g => { const mia = g && g.jugadores.find(j => +j.idx === miIdx()); return !!mia && mia.ok && marcados(g).every(i => (g.jugadores.find(j => +j.idx === i) || {}).ok); };
  function sumaPropia(a, b){ let t = 0; for(let h = a; h <= b; h++) t += propio(miIdx(), h) || 0; return t; }
  function faltanTodos(){ const l = []; (est || []).forEach(gr => gr.jugadores.forEach(j => { if(!j.validada) l.push(corto(j.nombre)); })); return l; }
  function cerrarFirma(){ const e = document.getElementById('tfFirma'); if(e) e.remove(); }
  function pintarFirma(){
    try {
      const g = grupoEst();
      const enHoyo = pantallaActiva(3), enResumen = pantallaActiva(4);
      if(!currentRoundCode || !conMarcadorEn(currentRoundCode) || !g || !soyJugador(g) || (!enHoyo && !enResumen)){ cerrarFirma(); return; }
      let estado = null;
      if(mostrarEntregada && entregadaYa(g)) estado = 'entregada';
      else if(!entregadaYa(g) && todoApuntado(g)){
        // Norma de Carlos (14-nov): al anotar el último hoyo sale VERIFICADA + ENTREGAR; sin salida hasta entregar
        if(hayCola()) estado = 'cola';
        else if(tarjetaCuadra(g)) estado = 'firmar';
        else if(enResumen) estado = 'bloqueo';
        else if(enHoyo && !primerMal(g)) estado = firmaOculta === currentRoundCode ? null : 'espera';
      }
      if(!estado){ cerrarFirma(); return; }
      let f = document.getElementById('tfFirma');
      const clave = estado + ':' + (est ? estJson.length : 0) + ':' + (aviso || '') + ':' + firmando;
      if(f && f.dataset.clave === clave) return;
      if(!f){ f = document.createElement('div'); f.id = 'tfFirma'; f.className = 'tf-fondo'; document.body.appendChild(f); }
      f.dataset.clave = clave;
      const n = nHoyos();
      let h = '';
      const mia = g.jugadores.find(j => +j.idx === miIdx()) || {};
      const miMarc = mia.marcador_idx != null ? esc(nombreCompleto(players[+mia.marcador_idx])) : 'tu marcador';
      const aQuien = marcados(g).map(i => esc(nombreCompleto(players[i])));
      if(estado === 'firmar'){
        h = '<div class="tf-caja"><div class="tf-ic ok">✓</div><div class="tf-t">VERIFICADA</div>'
          + '<div class="tf-sub">Tu tarjeta coincide con la que te ha apuntado ' + miMarc + '.</div>'
          + (n > 9 ? '<div class="tf-fila"><span>Ida (9 hoyos)</span><b>' + sumaPropia(1, 9) + '</b></div><div class="tf-fila"><span>Vuelta (9 hoyos)</span><b>' + sumaPropia(10, n) + '</b></div>' : '')
          + '<div class="tf-fila tot"><span>TOTAL' + (n <= 9 ? ' (' + n + ' hoyos)' : '') + '</span><b>' + sumaPropia(1, n) + '</b></div>'
          + (aQuien.length ? '<div class="tf-bien">Al entregar, también confirmas la tarjeta de ' + aQuien.join(' y ') + ', que has marcado tú.</div>' : '')
          + '<button type="button" class="tf-btn" id="tfFirmar"' + (firmando ? ' disabled' : '') + '>' + (firmando ? 'ENTREGANDO…' : 'ENTREGAR TARJETA') + '</button>'
          + '<p class="tf-p">Una vez entregada, nadie la puede cambiar. Sin entregarla no se abre el Resumen y no cuenta para la liga ni para el hándicap.</p>'
          + (aviso ? '<p class="tf-aviso">' + esc(aviso) + '</p>' : '') + '</div>';
      } else if(estado === 'cola'){
        h = '<div class="tf-caja"><div class="tf-ic" style="background:#F5B83D">…</div><div class="tf-t">FALTA ENVIAR TUS GOLPES</div>'
          + '<p class="tf-p">Tus golpes están guardados en el móvil, pero aún no han llegado. Busca cobertura: en cuanto lleguen se comprueba la tarjeta.</p></div>';
      } else if(estado === 'espera'){
        const hechos = mia.marcas ? Object.keys(mia.marcas).length : 0;
        h = '<div class="tf-caja"><div class="tf-ic" style="background:#F5B83D">…</div><div class="tf-t">ESPERANDO</div>'
          + '<div class="tf-sub">' + miMarc + ' todavía no ha terminado de apuntarte los hoyos.</div>'
          + '<div class="tf-fila"><span>Tus ' + n + ' hoyos</span><b>apuntados ✓</b></div>'
          + '<div class="tf-fila"><span>Te ha apuntado</span><b>' + hechos + ' de ' + n + '</b></div>'
          + '<p class="tf-p">El botón ENTREGAR TARJETA sale solo cuando tu marcador termine y todo coincida.</p>'
          + '<button type="button" class="tf-link" id="tfMirar">Volver a mirar mis hoyos</button></div>';
      } else if(estado === 'bloqueo'){
        h = '<div class="tf-caja"><div class="tf-ic mal">!</div><div class="tf-t">PRIMERO ENTREGA TU TARJETA</div>'
          + '<p class="tf-p">' + (primerMal(g) ? 'El hoyo ' + primerMal(g) + ' no coincide con tu marcador. Arréglalo y después entrega.' : 'Tu marcador todavía no ha apuntado todos los hoyos. Cuando coincidan, podrás entregar.') + '</p>'
          + '<button type="button" class="tf-btn naranja" id="tfVolver">VOLVER A LA PARTIDA</button></div>';
      } else {
        const faltan = faltanTodos();
        const txt = 'Faltan por entregar la tarjeta de la liga: ' + faltan.join(', ') + '. Abrid acgolf y pulsad ENTREGAR TARJETA.';
        h = '<div class="tf-caja"><div class="tf-ic ok">✓</div><div class="tf-t">TARJETA ENTREGADA</div><div class="tf-sub">Verificada por ' + miMarc + '</div>'
          + (faltan.length ? '<div class="tf-lista"><div class="tf-sub">Falta que entreguen:</div>' + faltan.map(x => '<div class="tf-fila"><span>' + esc(x) + '</span><b class="mal">falta</b></div>').join('') + '</div>'
              + '<a class="tf-btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">AVISAR A LOS QUE FALTAN</a>'
            : '<div class="tf-bien">¡Todas las tarjetas entregadas!</div>')
          + '<button type="button" class="tf-btn gris" id="tfResumen">IR AL INICIO</button></div>';
      }
      f.innerHTML = h;
      const q = id => f.querySelector('#' + id);
      if(q('tfMirar')) q('tfMirar').onclick = () => { firmaOculta = currentRoundCode; cerrarFirma(); };
      if(q('tfVolver')) q('tfVolver').onclick = () => { cerrarFirma(); const b = document.getElementById('s4Back'); if(b) b.click(); };
      if(q('tfResumen')) q('tfResumen').onclick = () => { mostrarEntregada = false; cerrarFirma(); window.__finCode = currentRoundCode; if(typeof goTo === 'function'){ goTo(0); window.dispatchEvent(new Event('acgolf-fin-inicio')); } };
      if(q('tfFirmar')) q('tfFirmar').onclick = async () => {
        if(firmando) return;
        firmando = true; aviso = ''; pintarFirma();
        const { data, error } = await initSupabase().rpc('entregar_tarjeta', { p_code: currentRoundCode, p_grupo: +activeGroup });
        firmando = false;
        if(error) aviso = String(error.message || 'No se pudo entregar. Revisa la cobertura y vuelve a pulsar.');
        else { est = data || []; estJson = JSON.stringify(est); estCode = currentRoundCode; mostrarEntregada = true; }
        pintarFirma(); pintarEntrega();
      };
    } catch(e){ console.error(e); }
  }
  setInterval(() => { if(document.visibilityState === 'visible') pintarFirma(); }, 2000);
  // el Hoyo 19 y el resumen no se abren con una tarjeta sin firmar
  // ¿La partida ya está terminada para mí? (todos los hoyos apuntados o tarjeta entregada)
  window.acgolfPartidaTerminada = () => { try { const g = grupoEst(); return !!g && conMarcadorEn(currentRoundCode) && (todoApuntado(g) || cerrada(g)); } catch(e){ return false; } };
  // ¿me falta entregar MI tarjeta? (lo usa «terminar partida → Inicio»)
  window.acgolfEntregaPendiente = () => { try { const g = grupoEst(); return !!(currentRoundCode && conMarcadorEn(currentRoundCode) && soyJugador(g) && !entregadaYa(g)); } catch(e){ return false; } };
  window.acgolfTarjetaPendiente = () => pendientesInicio.find(p => p.mia_pendiente) || null;

  // ---------- Cartel rojo en el Inicio ----------
  let pendientesInicio = [];
  async function cargarPendientes(){
    try {
      if(!window.miPerfilId || !pantallaActiva(0)) return;
      const { data, error } = await initSupabase().rpc('mis_tarjetas_pendientes');
      if(error) return;
      pendientesInicio = Array.isArray(data) ? data : [];
      pintarInicio();
    } catch(e){}
  }
  function pintarInicio(){
    const home = pantallaActiva(0);
    let c = document.getElementById('tfInicio');
    if(!home || !pendientesInicio.length){ if(c) c.remove(); return; }
    if(!c){ c = document.createElement('div'); c.id = 'tfInicio'; home.insertBefore(c, home.firstChild); }
    c.innerHTML = pendientesInicio.map(p => '<div class="tf-banda' + (p.mia_pendiente ? '' : ' suave') + '">'
      + '<b>' + (p.mia_pendiente ? '✍️ FALTA ENTREGAR TU TARJETA' : '⏳ FALTAN TARJETAS POR ENTREGAR') + '</b>'
      + '<span>' + esc(p.nombre || 'Liga') + ' · faltan: ' + esc((p.faltan || []).map(corto).join(', ')) + '</span>'
      + (p.mia_pendiente ? '<button type="button" class="tf-btn" data-code="' + esc(p.code) + '">ENTREGAR AHORA</button>' : '') + '</div>').join('');
    c.querySelectorAll('button[data-code]').forEach(b => b.onclick = () => { location.href = location.pathname + '?partida=' + encodeURIComponent(b.dataset.code); });
  }
  // ---------- Lista del administrador: tarjetas sin cerrar (solo la ve el administrador) ----------
  let adminLista = [], adminAbierto = false;
  const MOTIVO = { faltan_hoyos: 'Le faltan hoyos por apuntar', no_coincide: 'No coincide algún hoyo con su marcador', sin_marcador: 'Jugó sin marcador', sin_firmar: 'Coincide, pero no la ha entregado (se entregará sola a la hora)' };
  async function cargarAdmin(){
    try {
      if(!window.miPerfilId || !pantallaActiva(0)) return;
      const { data, error } = await initSupabase().rpc('tarjetas_sin_cerrar_admin');
      if(error) return;
      adminLista = Array.isArray(data) ? data : [];
      pintarAdmin();
    } catch(e){}
  }
  function pintarAdmin(){
    const home = pantallaActiva(0);
    let c = document.getElementById('tfAdmin');
    if(!home || !adminLista.length){ if(c) c.remove(); return; }
    if(!c){ c = document.createElement('div'); c.id = 'tfAdmin'; const ref = document.getElementById('tfInicio'); home.insertBefore(c, ref ? ref.nextSibling : home.firstChild); }
    c.innerHTML = '<button type="button" class="tf-resumen" id="tfAbrir" aria-expanded="' + (adminAbierto ? 'true' : 'false') + '">Tarjetas por cerrar · <b>' + adminLista.length + '</b> <i>' + (adminAbierto ? '▴' : '›') + '</i></button>'
      + '<div class="tf-lista"' + (adminAbierto ? '' : ' hidden') + '><p class="tf-solo">Solo la ves tú, el administrador.</p>' + adminLista.map((p, i) => '<div class="tf-item"><b>' + esc(p.jugador) + '</b><small>' + esc(p.nombre || 'Liga') + '</small>'
        + '<span class="tf-motivo">' + esc(MOTIVO[p.motivo] || 'Sin cerrar') + '</span>'
        + '<div class="tf-dos"><a class="tf-btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(corto(p.jugador) + ', te falta cerrar la tarjeta de la liga en acgolf. ' + (MOTIVO[p.motivo] || '') + '.') + '">AVISAR</a>'
        + '<button type="button" class="tf-btn" data-i="' + i + '">CERRAR YO</button></div></div>').join('') + '</div>';
    const ab = c.querySelector('#tfAbrir'); if(ab) ab.onclick = () => { adminAbierto = !adminAbierto; pintarAdmin(); };
    c.querySelectorAll('button[data-i]').forEach(b => b.onclick = async () => {
      const p = adminLista[+b.dataset.i]; if(!p) return;
      if(!await acgolfConfirmar('¿Cerrar la tarjeta de ' + p.jugador + '?\n\nQueda dada por válida y anotado que la cerraste tú. Ya no se podrá cambiar.')) return;
      b.disabled = true; b.textContent = 'CERRANDO…';
      const { error } = await initSupabase().rpc('cerrar_tarjeta_admin', { p_code: p.code, p_grupo: p.grupo, p_idx: p.idx });
      if(error) alert(String(error.message || 'No se pudo cerrar. Revisa la cobertura.'));
      cargarAdmin();
    });
  }
  setInterval(() => { if(document.visibilityState === 'visible') cargarAdmin(); }, 30000);
  setTimeout(cargarAdmin, 3500);
  setInterval(() => { if(document.visibilityState === 'visible') cargarPendientes(); }, 20000);
  setTimeout(cargarPendientes, 3000);
  setTimeout(cargarPendientes, 8000);

  // ---------- Entregar la tarjeta (pantalla de resultados) ----------
  const share = document.getElementById('s4ShareSection');
  const sec = document.createElement('section');
  sec.id = 'entregaSection'; sec.className = 'fm'; sec.style.display = 'none';
  if(share) share.parentNode.insertBefore(sec, share.nextSibling);

  function pintarEntrega(){
    if(!share) return;
    const terminada = (typeof roundMarkedFinished !== 'undefined' && roundMarkedFinished) || (typeof isRoundFinished === 'function' && isRoundFinished(matchGroups));
    if(!currentRoundCode || !terminada || !yo()){ sec.style.display = 'none'; return; }
    sec.style.display = '';
    if(!(currentRoundCode in modos)){ sec.style.display = 'none'; cargar(true); return; }
    if(!conMarcadorEn(currentRoundCode)){ sec.style.display = 'none'; return; } // partida normal: no hay que entregar nada

    if(estCode !== currentRoundCode){ sec.innerHTML = '<div class="eyebrow">Entrega de tarjetas</div><p class="fm-p">Comprobando…</p>'; cargar(true); return; }
    const g = grupoEst();
    if(!g){ sec.style.display = 'none'; return; }
    const me = miIdx();
    const nombre = i => esc(players[i] || '');
    let h = '<div class="eyebrow">Entrega de tarjetas</div><div class="fm-tabla">' + g.jugadores.map(j => {
      const e = j.validada ? '✅ Oficial' : j.marcador_idx == null ? 'Sin marcador' : !j.ok ? '⚠️ No coincide' : (j.entregada ? 'Falta su marcador' : j.confirmada ? 'Falta que la entregue' : 'Lista para entregar');
      return '<div class="fm-fila"><span>' + nombre(+j.idx) + '</span><b>' + e + '</b></div>';
    }).join('') + '</div>';
    const mia = g.jugadores.find(j => +j.idx === me);
    const misMarcados = g.jugadores.filter(j => +j.marcador_idx === me);
    const yaHecho = mia && (mia.validada || (mia.entregada && misMarcados.every(j => j.confirmada)));
    if(me < 0){ h += '<p class="fm-p">Las entregan los jugadores de este grupo desde su móvil.</p>'; }
    else if(!mia || mia.marcador_idx == null){ h += '<p class="fm-p">Has jugado sin marcador: en las partidas de una liga creada, la tarjeta solo cuenta con marcador.</p>'; }
    else if(yaHecho){ h += '<div class="fm-ok">✅ Has entregado tu tarjeta' + (misMarcados.length ? ' y confirmado la de ' + misMarcados.map(j => esc(corto(j.nombre))).join(' y ') : '') + '.<br><small>Cuenta para la liga cuando también la confirme tu marcador.</small></div>'; }
    else if(!mia.ok || misMarcados.some(j => !j.ok)){ h += '<p class="fm-p">Para entregar, tus ' + (typeof hoyosPartida === 'function' ? hoyosPartida() : 18) + ' hoyos y los del jugador que marcas tienen que coincidir con lo que apuntó el otro. Revisa los hoyos en naranja.</p>'; }
    else { h += '<button type="button" class="fm-btn" id="mkEntregar">Entregar mi tarjeta</button>'; }
    h += '<button type="button" class="fm-link" id="mkRecargar">Comprobar otra vez</button>';
    if(aviso) h += '<p class="fm-aviso">' + esc(aviso) + '</p>';
    sec.innerHTML = h;
    const rc = document.getElementById('mkRecargar'); if(rc) rc.onclick = () => { aviso = ''; cargar(true); };
    const en = document.getElementById('mkEntregar');
    if(en) en.onclick = async () => {
      if(!await acgolfConfirmar('¿Entregas tu tarjeta?\n\nDespués ya no se puede cambiar.')) return;
      en.disabled = true; en.textContent = 'Entregando…'; aviso = '';
      const { data, error } = await initSupabase().rpc('entregar_tarjeta', { p_code: currentRoundCode, p_grupo: +activeGroup });
      if(error) aviso = String(error.message || 'No se pudo entregar. Revisa la cobertura.');
      else { est = data || []; estJson = JSON.stringify(est); estCode = currentRoundCode; }
      pintarEntrega();
    };
  }
  if(typeof window.renderDiagnostico === 'function'){
    const origD = window.renderDiagnostico;
    window.renderDiagnostico = function(){ const r = origD.apply(this, arguments); try { pintarEntrega(); } catch(e){} return r; };
  }
})();
