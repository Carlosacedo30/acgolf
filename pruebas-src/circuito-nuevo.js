/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Circuito 2027 de Los Iscariotes (diseño aprobado por Carlos, 19-dic-2026) ---
// Pantalla de SOLO LECTURA dentro de la pestaña «Liga». No guarda nada ni cambia ligas ni clasificaciones.
// Son 7 competiciones (3 ligas de domingo, 2 ligas de Los Gurumelos entre semana y 2 Ryder), 2 plazas cada una = 14 plazas
// para la final del domingo 5 de diciembre de 2027 (a golpes, hándicap al 95 %).
// Una liga entra en su hueco del circuito si en su meta lleva `circuito: '<id del hueco>'` (lo marcará el administrador; aún no hay botón).
// Los 2 primeros de cada liga se leen con las mismas funciones que «Clasificación liga» (ligaResultados + ligaTabla).
// Enlace de ejemplo para ver el dibujo con datos inventados: ?circuito=demo
(function arrancar(){
  'use strict';
  const nav = document.getElementById('inNav');
  const pantLiga = document.getElementById('lgPant');
  // Si la app aún no ha pintado la barra o la pestaña Liga, se espera y se vuelve a intentar
  if(!nav || !pantLiga){ setTimeout(arrancar, 700); return; }
  if(document.getElementById('cirPant')) return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const hoyIso = () => (typeof ligaHoy === 'function' ? ligaHoy() : new Date().toISOString().slice(0, 10));
  const DEMO = /[?&]circuito=demo/.test(location.search);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const corta = iso => { const p = String(iso).split('-'); return Number(p[2]) + ' ' + MES[Number(p[1]) - 1]; };
  const larga = iso => { const p = String(iso).split('-'); return Number(p[2]) + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][Number(p[1]) - 1]; };

  // El calendario decidido por Carlos (documento del proyecto «circuito-2027-calendario-19-dic»)
  const FINAL = '2027-12-05';
  const COMP = [
    { id: 'ryder1', tipo: 'ryder', nombre: 'Ryder 1 Sevilla–Betis', desde: '2027-01-03', hasta: '2027-01-03', txt: 'Mejor de Sevilla y mejor de Betis' },
    { id: 'navidad', tipo: 'liga', nombre: 'Liga de Navidad', desde: '2027-01-17', hasta: '2027-04-11', txt: '17 ene a 11 abr · cada 15 días · cuentan 5 de 6' },
    { id: 'gur1', tipo: 'liga', nombre: 'Los Gurumelos 1', desde: '2026-11-01', hasta: '2027-02-28', txt: 'Entre semana · cuentan 5 de 6' },
    { id: 'liga2', tipo: 'liga', nombre: 'Liga 2', desde: '2027-04-25', hasta: '2027-07-04', txt: '25 abr a 4 jul · cada 15 días · cuentan 5 de 6' },
    { id: 'gur2', tipo: 'liga', nombre: 'Los Gurumelos 2', desde: '2027-04-28', hasta: '2027-06-02', txt: '28 abr a 2 jun · miércoles · cuentan 5 de 6' },
    { id: 'ryder2', tipo: 'ryder', nombre: 'Ryder 2 · revancha', desde: '2027-06-13', hasta: '2027-06-13', txt: 'Mejor de cada equipo' },
    { id: 'liga3', tipo: 'liga', nombre: 'Liga 3', desde: '2027-09-12', hasta: '2027-11-21', txt: '12 sep a 21 nov · cada 15 días · cuentan 5 de 6' }
  ];
  const DEMO_PODIO = { gur1: ['Pepe Ruiz', 'Carlos Acedo'] };

  let podios = {};     // id del hueco → ['1.º', '2.º']
  let cargado = false, cargando = false;

  const miNombre = () => (window.miPerfil && window.miPerfil.player_name) || (DEMO ? 'Carlos Acedo' : '');
  const soyYo = n => !!miNombre() && norm(n) === norm(miNombre());
  const estado = c => { const h = hoyIso(); return h > c.hasta ? 'fin' : (h >= c.desde ? 'juego' : 'pronto'); };

  async function cargar(){
    if(cargando) return; cargando = true;
    try {
      if(DEMO){ podios = JSON.parse(JSON.stringify(DEMO_PODIO)); cargado = true; return; }
      if(typeof initSupabase !== 'function' || typeof ligaDesdeFila !== 'function') return;
      const client = initSupabase(); if(!client) return;
      let q = client.from('rounds').select('id, code, grupo_id, match_groups, updated_at, created_at').is('course_id', null).eq('round_name', LIGA_TAG);
      const gid = window.miPerfil && window.miPerfil.grupo_id;
      if(gid) q = q.eq('grupo_id', gid);
      const { data, error } = await q;
      if(error) throw error;
      const nuevo = {};
      for(const row of (data || [])){
        const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
        const meta = ((mg.find(g => g && g.meta) || {}).meta || {}).liga || {};
        const hueco = meta.circuito; if(!hueco || nuevo[hueco]) continue;
        const l = ligaDesdeFila(row);
        let res = {}; try { res = await ligaResultados(l); } catch(e){ console.error(e); }
        const toda = ligaTabla(l, res, l.regla || 'todas');
        nuevo[hueco] = toda.filter(f => f.entra && f.jugadas > 0).slice(0, 2).map(f => f.jugador);
      }
      podios = nuevo; cargado = true;
    } catch(e){ console.error('Circuito: no se pudo leer las ligas', e); cargado = true; }
    finally { cargando = false; }
  }

  // ---- La pantalla ----
  const caja = document.createElement('div');
  caja.id = 'cirPant'; caja.className = 'ci'; caja.hidden = true;
  pantLiga.parentNode.insertBefore(caja, nav);

  function pintar(){
    const yo = [];
    const filas = COMP.map(c => {
      const est = estado(c), pod = podios[c.id] || null;
      const et = { fin: 'Terminada', juego: 'En juego', pronto: 'Por jugar' }[est];
      const fecha = c.tipo === 'ryder' ? '<i class="ci-et ci-f">' + corta(c.desde) + '</i>' : '<i class="ci-et ci-' + (est === 'fin' ? 'term' : est) + '">' + et + '</i>';
      let sub = '';
      if(pod && pod.length){
        sub = '<div class="ci-pod">' + pod.map((n, i) => (i + 1) + '.º ' + (soyYo(n) ? '<b>Tú</b>' : esc(n))).join(' · ') + '</div>';
        pod.forEach((n, i) => { if(soyYo(n)) yo.push({ c, pos: i + 1 }); });
      } else if(est !== 'pronto' && c.tipo === 'liga') sub = '<div class="ci-pod ci-nada">Aún sin clasificar</div>';
      return '<div class="ci-fila"><div class="ci-fh"><b>' + esc(c.nombre) + '</b>' + fecha + '</div><div class="ci-tx">' + esc(c.txt) + '</div>' + sub + '</div>';
    }).join('');
    const tu = yo.length
      ? '<div class="ci-k">TU CIRCUITO</div><div class="ci-g">Ahora tendrías plaza en la final</div><div class="ci-p">Vas ' + yo[0].pos + '.º en ' + esc(yo[0].c.nombre) + '</div>'
      : '<div class="ci-k">TU CIRCUITO</div><div class="ci-g">Aún no tienes plaza en la final</div><div class="ci-p">Quedando entre los 2 primeros de una competición, vas a la final.</div>';
    caja.innerHTML = '<div class="ci-in"><button type="button" class="ci-volver" id="ciVolver">‹ Volver</button>'
      + '<h1 class="ci-t">Circuito 2027</h1><p class="ci-s">Los Iscariotes</p>'
      + '<div class="ci-tu">' + tu + '<div class="ci-fin">Final: domingo ' + larga(FINAL) + '</div></div>'
      + '<div class="ci-sec">LAS 7 COMPETICIONES · 2 PLAZAS CADA UNA</div><div class="ci-lista">' + filas + '</div>'
      + '<button type="button" class="ci-bot" id="ciFinal">Ver la final · 14 plazas</button>'
      + '<p class="ci-nota">Si alguien se clasifica dos veces, la plaza pasa al siguiente.</p>'
      + '<div class="ci-clas" id="ciClas" hidden></div></div>';
  }
  function pintarFinal(){
    const cl = document.getElementById('ciClas'); if(!cl) return;
    const items = COMP.map(c => {
      const pod = podios[c.id] || [];
      const nom = i => pod[i] ? (soyYo(pod[i]) ? '<b>Tú</b>' : esc(pod[i])) : '<span class="ci-nada">Por decidir</span>';
      return '<div class="ci-cl"><b>' + esc(c.nombre) + '</b><span>' + nom(0) + '</span><span>' + nom(1) + '</span></div>';
    }).join('');
    cl.innerHTML = '<div class="ci-sec">LOS 14 DE LA FINAL</div><p class="ci-nota">Final a golpes con el hándicap al 95 %.</p>' + items;
    cl.hidden = !cl.hidden;
  }

  function abrir(){
    caja.hidden = false; pintar(); caja.scrollTop = 0;
    cargar().then(() => { if(!caja.hidden) pintar(); });
  }
  function cerrar(){ caja.hidden = true; }
  window.acgolfCircuito = { abrir, cerrar };

  caja.addEventListener('click', ev => {
    if(ev.target.closest('#ciVolver')) cerrar();
    else if(ev.target.closest('#ciFinal')) pintarFinal();
  });

  // La fila nueva en la pestaña Liga: tarjeta aparte, encima de «Premios»
  function ponerFila(){
    const cab = pantLiga.querySelector('.lg-cab'); if(!cab) return;
    let tarj = document.getElementById('lgCircuito');
    if(!tarj){
      tarj = document.createElement('div'); tarj.className = 'lg-card'; tarj.id = 'lgCircuito';
      tarj.innerHTML = '<button type="button" class="lg-row" id="lgCircuitoBtn"><span class="lg-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#E9CF8C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V4M5 5h11l-2 3.5 2 3.5H5"/></svg></span>'
      + '<span class="lg-tx"><b>Circuito 2027</b><span>7 competiciones y la final</span></span><i class="lg-fl" aria-hidden="true"></i></button>';
      tarj.querySelector('button').addEventListener('click', abrir);
    }
    // Siempre justo debajo de la cabecera (encima del árbol de Navidad y de las ligas)
    if(tarj.previousElementSibling !== cab) cab.after(tarj);
  }
  ponerFila();
  // Si la pestaña Liga se pinta más tarde o se rehace, la tarjeta se vuelve a poner
  setInterval(ponerFila, 700);
  // Al salir de la pestaña Liga se cierra también el Circuito
  setInterval(() => { if(!caja.hidden && pantLiga.hidden) cerrar(); }, 800);
})();
