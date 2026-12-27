/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// «Modo entrenamiento» (dibujo aprobado por Carlos, 27-dic-2026). Se abre desde «Jugar».
// Antes de salir (tus hoyos más difíciles) → hoyo a hoyo (distancia, peligros y apuntes) → resumen con un consejo.
// No crea partidas ni toca el hándicap: todo se guarda en este móvil.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const clave = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const suma = a => a.reduce((x, y) => x + y, 0);
  const coma = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
  const signo = v => v > 0 ? '+' + v : v === 0 ? 'E' : '−' + Math.abs(v);
  const leer = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } };
  const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  const cliente = () => { try { return typeof initSupabase === 'function' ? initSupabase() : null; } catch(e){ return null; } };
  const campos = () => typeof COURSES !== 'undefined' ? COURSES : [];
  const nombre = () => (window.miPerfil && window.miPerfil.player_name) || (() => { try { return localStorage.getItem('golfAppConvMe') || ''; } catch(e){ return ''; } })();
  const dist = (a, b) => typeof metersBetween === 'function' ? metersBetween(a, b) : Math.hypot(a.lat - b.lat, (a.lng - b.lng) * .8) * 111000;
  const CUR = 'acgolfEntreno', HIST = 'acgolfEntrenos';

  let ov = null, vista = 'antes', e = null, tarjetas = null, campoId = 'hato-verde', puntos = {}, puntosDe = '', tiempo = null, pos = null, gpsId = null;

  // ---------- Campo ----------
  const campo = () => campos().find(c => c.id === campoId) || campos().find(c => c.id === 'hato-verde') || campos()[0];
  const nHoyos = c => c.par.length >= 18 || (c.holes9 && !c.nueve) ? 18 : 9;
  const vueltaDe = c => /-9v$/.test(c.id) ? 9 : 0;                 // la vuelta de 9 hoyos es del 10 al 18
  const base = c => campos().find(x => x.id === c.id.replace(/-9v?$/, '')) || c;
  const parDe = (c, i) => c.par[i % c.par.length];
  const hcpDe = (c, i) => (c.hcp || [])[i % (c.hcp || [1]).length];
  const num = (c, i) => i + 1 + vueltaDe(c);                       // número del hoyo tal como se juega

  // ---------- Tus tarjetas ----------
  async function cargarTarjetas(){
    tarjetas = null;
    const n = nombre(), c = cliente();
    let lista = [];
    if(n && c){
      try {
        const r = await c.rpc('ultimas_tarjetas', { p_jugador: n, p_limite: 60 });
        lista = (Array.isArray(r.data) ? r.data : []).filter(t => Array.isArray(t.golpes) && t.golpes.length === 18);
      } catch(err){ /* sin conexión */ }
    }
    tarjetas = lista;
  }
  // En la versión de pruebas no hay tarjetas de verdad: se enseñan unas de EJEMPLO, avisando
  function tarjetasCampo(c){
    const b = base(c);
    let l = (tarjetas || []).filter(t => clave(t.campo) === clave(b.name));
    let ejemplo = false;
    if(l.length < 3 && /\/pruebas\//.test(location.pathname) && b.par.length === 18){
      ejemplo = true;
      const extra = [2,1,1,1,1,1,0,1,1, 1,0,1,2,1,1,2,0,1];
      l = [0,1,2,3,4].map(k => ({ campo: b.name, golpes: b.par.map((p, i) => Math.max(2, p + extra[i] + ((i * 7 + k * 3) % 3) - 1)) }));
    }
    return { l, ejemplo };
  }
  function dificiles(c){
    const { l, ejemplo } = tarjetasCampo(c);
    if(l.length < 3) return { lista: [], total: l.length, ejemplo, media: null };
    const des = vueltaDe(c), n = nHoyos(c);
    const hoyos = [];
    for(let i = 0; i < n; i++){
      const media = suma(l.map(t => Number(t.golpes[i + des]))) / l.length, par = parDe(c, i);
      hoyos.push({ i, par, media, objetivo: Math.max(par, Math.min(par + 1, Math.floor(media))) });
    }
    const lista = hoyos.filter(h => h.media - h.par > .5).sort((a, b) => (b.media - b.par) - (a.media - a.par)).slice(0, n === 18 ? 4 : 2);
    return { lista, total: l.length, ejemplo, media: suma(hoyos.map(h => h.media - h.par)), hoyos };
  }

  // ---------- Distancias, peligros y tiempo ----------
  async function cargarPuntos(c){
    const id = base(c).id;
    if(puntosDe === id) return;
    puntosDe = id; puntos = {}; tiempo = null;
    const db = cliente(); if(!db) return;
    try {
      const [g, t, o] = await Promise.all([
        db.from('hole_greens').select('hole, lat, lng').eq('course_id', id),
        db.from('hole_tees').select('hole, lat, lng').eq('course_id', id),
        db.from('hole_obstacles').select('hole, tipo, lat, lng').eq('course_id', id)]);
      const de = h => puntos[h] = puntos[h] || { obst: [] };
      (g.data || []).forEach(r => { de(r.hole).green = r; });
      (t.data || []).forEach(r => { de(r.hole).tee = r; });
      (o.data || []).forEach(r => { de(r.hole).obst.push(r); });
    } catch(err){ puntosDe = ''; }
    const g = Object.values(puntos).find(p => p.green);
    if(!g) return;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + g.green.lat + '&longitude=' + g.green.lng
        + '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh');
      tiempo = (await r.json()).current || null;
    } catch(err){ /* sin tiempo */ }
    if(vista === 'hoyo') pintar();
  }
  function textoViento(p){
    if(!tiempo) return '';
    let v = 'Viento ' + Math.round(tiempo.wind_speed_10m) + '\u00a0km/h';
    if(p && p.tee && p.green && tiempo.wind_speed_10m >= 5){
      const rumbo = (Math.atan2((p.green.lng - p.tee.lng) * Math.cos(p.tee.lat * Math.PI / 180), p.green.lat - p.tee.lat) * 180 / Math.PI + 360) % 360;
      const dif = Math.abs(((tiempo.wind_direction_10m - rumbo + 540) % 360) - 180); // 0 = viene de frente
      v += dif <= 50 ? ' en contra' : dif >= 130 ? ' a favor' : ' de lado';
    }
    return v + ' · ' + Math.round(tiempo.temperature_2m) + '\u00a0°C · Humedad\u00a0' + Math.round(tiempo.relative_humidity_2m) + '\u00a0%';
  }
  function tarjetaDistancia(c, i){
    const p = puntos[i + 1 + vueltaDe(c)];
    if(!p || !p.green) return tiempo ? '<div class="en-azul"><p class="en-viento en-solo">' + textoViento(p) + '</p></div>' : '';
    const cerca = pos && dist(pos, p.green) <= 2000, desde = cerca ? pos : p.tee;
    let h = '<div class="en-azul">';
    if(desde){
      const g = dist(desde, p.green);
      h += '<small>' + (cerca ? 'AL CENTRO DEL GREEN' : 'DESDE LA SALIDA AL GREEN') + '</small><b class="en-m">' + Math.round(g) + ' m</b>';
      const tipos = { bunker: 'Bunker', agua: 'Agua', arbol: 'Árbol', fuera: 'Fuera de límites' };
      const delante = p.obst.filter(o => dist(o, p.green) < g + 5).map(o => ({ t: tipos[o.tipo] || 'Obstáculo', m: Math.round(dist(desde, o)) })).sort((a, b) => a.m - b.m).slice(0, 3);
      if(delante.length) h += '<p class="en-obst">' + delante.map(o => '<span>' + o.t + ' a ' + o.m + ' m</span>').join(' · ') + '</p>';
    }
    if(gpsId === null) h += '<button type="button" class="en-gps" data-gps="1">📍 Activar mi posición</button>';
    const v = textoViento(p);
    if(v) h += '<p class="en-viento">' + v + '</p>';
    return h + '</div>';
  }
  function activarGps(){
    if(gpsId !== null || !navigator.geolocation) return;
    gpsId = navigator.geolocation.watchPosition(p => {
      const nueva = { lat: p.coords.latitude, lng: p.coords.longitude };
      const mover = !pos || dist(pos, nueva) > 4;
      pos = nueva;
      if(mover && vista === 'hoyo') pintar(true);
    }, () => { apagarGps(); aviso('No se ha podido leer tu posición'); }, { enableHighAccuracy: true, maximumAge: 5000 });
    pintar(true);
  }
  function apagarGps(){ if(gpsId !== null){ navigator.geolocation.clearWatch(gpsId); gpsId = null; } pos = null; }

  // ---------- Pantallas ----------
  const cabecera = (arriba, abajo) => '<div class="en-top"><button type="button" class="en-salir" data-salir="1">‹ Salir</button>'
    + '<div class="en-cnt">ENTRENO<b>' + abajo + '</b></div></div>' + arriba;
  const titulo = (t, s) => '<h1 class="en-h1">' + t + '</h1><p class="en-sub">' + s + '</p>';
  const fila = (a, sub, v, cl) => '<div class="en-f"><div>' + a + '<small>' + sub + '</small></div><span class="' + (cl || '') + '">' + v + '</span></div>';
  const rotulo = t => '<p class="en-k">' + t + '</p>';
  const botones = (campoN, ops, sel, cl) => '<div class="en-r ' + (cl || '') + '">' + ops.map(o => '<button type="button" data-c="' + campoN + '" data-v="' + o + '" class="' + (sel === o || (Array.isArray(sel) && sel.includes(o)) ? 'en-si' : '') + '">' + o + '</button>').join('') + '</div>';
  const tip = (t, x) => '<div class="en-tip"><b>' + t + '</b>' + x + '</div>';

  function vAntes(){
    const c = campo(), pendiente = leer(CUR);
    const lista = campos().slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
    let h = cabecera(titulo('OJO HOY', 'Tus hoyos más difíciles'), 'Antes de salir');
    h += '<label class="en-campo">Campo<select id="enCampo">' + lista.map(x => '<option value="' + esc(x.id) + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>';
    if(tarjetas === null) h += '<p class="en-nota">Mirando tus tarjetas…</p>';
    else {
      const d = dificiles(c);
      if(d.ejemplo) h += '<p class="en-ejemplo">Versión de pruebas: estas tarjetas son de EJEMPLO.</p>';
      if(!d.lista.length) h += '<p class="en-nota">' + (d.total < 3 ? 'Con 3 tarjetas completas en este campo te diré cuáles son tus hoyos difíciles. Ya puedes entrenar.' : 'No tienes hoyos que se te resistan en este campo. ¡Bien!') + '</p>';
      else {
        h += d.lista.map(x => fila('Hoyo ' + num(c, x.i) + ' · Par ' + x.par, 'Sueles hacer ' + coma(x.media) + ' golpes', 'Objetivo ' + x.objetivo)).join('');
        const gana = suma(d.lista.map(x => x.media - x.objetivo));
        h += tip('TU PLAN', 'En estos hoyos juega seguro.' + (gana >= 1 ? ' Si cumples, son unos ' + Math.round(gana) + ' golpes menos que tu media.' : ''));
      }
    }
    if(pendiente && pendiente.hoyos && pendiente.hoyos.some(x => x.golpes)){
      h += '<button type="button" class="en-rojo" data-seguir="1">SEGUIR EL ENTRENO ›</button><button type="button" class="en-sec" data-empezar="1">Empezar uno nuevo</button>';
    } else h += '<button type="button" class="en-rojo" data-empezar="1">EMPEZAR EL HOYO ' + num(c, 0) + ' ›</button>';
    const hist = leer(HIST) || [];
    if(hist.length) h += rotulo('Tus entrenos guardados') + hist.slice(0, 5).map((x, k) => fila(esc(x.campo), esc(x.fecha) + ' · ' + x.hoyos + ' hoyos · ' + x.golpes + ' golpes', '<button type="button" class="en-borrar" data-borrar="' + k + '">Borrar</button>')).join('');
    return h;
  }

  function vHoyo(){
    const c = campo(), i = e.i, n = e.hoyos.length, x = e.hoyos[i], par = parDe(c, i);
    let h = cabecera(titulo('HOYO ' + num(c, i), 'Par ' + par + ' · Hcp ' + hcpDe(c, i)), (i + 1) + ' de ' + n);
    h += '<div class="en-prog">' + e.hoyos.map((y, k) => '<i class="' + (k === i ? 'a' : y.golpes ? 'h' : '') + '"></i>').join('') + '</div>';
    const d = dificiles(c), dif = d.lista.find(y => y.i === i);
    if(dif) h += '<div class="en-obj"><b>OBJETIVO: ' + dif.objetivo + ' GOLPES</b>Aquí haces ' + coma(dif.media) + ' de media. Juega seguro.</div>';
    h += tarjetaDistancia(c, i);
    if(par >= 4) h += rotulo('Salida') + botones('salida', ['Izquierda', 'Calle', 'Derecha'], x.salida);
    if(par >= 5) h += rotulo('Segundo golpe') + botones('segundo', ['Izquierda', 'Calle', 'Derecha'], x.segundo);
    h += rotulo('Golpe a green') + botones('green', ['Izquierda', 'Green', 'Derecha'], x.green) + botones('largo', ['Corto', 'Bien', 'Largo'], x.largo);
    h += '<div class="en-dos"><div>' + rotulo('Golpes cerca') + botones('cerca', ['0', '1', '2+'], x.cerca) + '</div><div>' + rotulo('Putts') + botones('putts', ['1', '2', '3+'], x.putts) + '</div></div>';
    h += rotulo('Si ha pasado') + botones('paso', ['Bunker', 'Agua', 'Fuera'], x.paso);
    h += '<div class="en-g"><span>GOLPES DEL HOYO</span><em><button type="button" data-g="-1" aria-label="Un golpe menos">−</button><big>' + (x.golpes || '—') + '</big><button type="button" data-g="1" aria-label="Un golpe más">+</button></em></div>';
    h += '<input class="en-notaHoyo" id="enNota" maxlength="140" placeholder="✎ Añadir nota de este hoyo" value="' + esc(x.nota || '') + '">';
    h += '<div class="en-nav">' + (i > 0 ? '<button type="button" class="en-ant" data-ir="-1">‹ Hoyo ' + num(c, i - 1) + '</button>' : '')
      + (i < n - 1 ? '<button type="button" class="en-rojo" data-ir="1">SIGUIENTE HOYO ›</button>' : '<button type="button" class="en-rojo" data-fin="1">TERMINAR ›</button>') + '</div>';
    if(i < n - 1) h += '<button type="button" class="en-link" data-fin="1">Terminar aquí</button>';
    return h;
  }

  function numeros(c){
    const jug = e.hoyos.map((x, i) => Object.assign({ i, par: parDe(c, i) }, x)).filter(x => x.golpes);
    const putts = x => x.putts === '3+' ? 3 : Number(x.putts || 0);
    const conSalida = jug.filter(x => x.par >= 4 && x.salida);
    const conPutts = jug.filter(x => x.putts);
    const aTiempo = x => x.golpes - putts(x) <= x.par - 2;
    const sinGreen = conPutts.filter(x => !aTiempo(x));
    return {
      jug, golpes: suma(jug.map(x => x.golpes)), par: suma(jug.map(x => x.par)),
      calles: [conSalida.filter(x => x.salida === 'Calle').length, conSalida.length],
      izq: conSalida.filter(x => x.salida === 'Izquierda').length, der: conSalida.filter(x => x.salida === 'Derecha').length,
      greens: [conPutts.filter(aTiempo).length, conPutts.length],
      salvados: [sinGreen.filter(x => x.golpes <= x.par).length, sinGreen.length],
      putts: suma(conPutts.map(putts)), hayPutts: conPutts.length, tres: conPutts.filter(x => x.putts === '3+').length,
      penal: jug.reduce((a, x) => a + (x.paso || []).filter(p => p !== 'Bunker').length, 0),
      cortos: jug.filter(x => x.largo === 'Corto').length, conLargo: jug.filter(x => x.largo).length
    };
  }
  function consejo(c, s, d){
    const fallo = d.lista.map(o => ({ o, x: s.jug.find(x => x.i === o.i) })).filter(z => z.x && z.x.golpes > z.o.objetivo).sort((a, b) => (b.x.golpes - b.o.objetivo) - (a.x.golpes - a.o.objetivo))[0];
    const extra = fallo ? fallo.x.golpes - fallo.o.objetivo : 0;
    if(extra >= 2) return 'En el hoyo ' + num(c, fallo.o.i) + ' perdiste ' + extra + ' golpes sobre tu objetivo. Sal con el palo que mejor domines.';
    if(s.penal >= 2) return 'Llevas ' + s.penal + ' penalidades. Ante agua o fuera de límites, juega al lado seguro.';
    const fallos = s.calles[1] - s.calles[0], lado = s.der >= s.izq ? ['derecha', s.der, 'izquierda'] : ['izquierda', s.izq, 'derecha'];
    if(lado[1] >= 3 && lado[1] > fallos / 2) return 'De ' + fallos + ' calles falladas, ' + lado[1] + ' fueron a la ' + lado[0] + '. Apunta un poco más a la ' + lado[2] + '.';
    if(s.cortos >= 3 && s.cortos > s.conLargo / 2) return 'Casi siempre te quedas corto en el golpe a green. Prueba con un palo más.';
    if(s.tres >= 3) return 'Has hecho ' + s.tres + ' veces tres putts. Entrena los putts largos, para dejarla cerca.';
    if(extra === 1) return 'En el hoyo ' + num(c, fallo.o.i) + ' te sobró 1 golpe. Juega ahí con más margen.';
    return 'Buen entreno. Sigue apuntando salida, green y putts para afinar el consejo.';
  }
  const celda = (g, p) => '<b class="' + (!g ? 'en-v' : g - p <= -2 ? 'en-ea' : g - p === -1 ? 'en-bi' : g === p ? 'en-pa' : g - p === 1 ? 'en-bo' : 'en-do') + '">' + (g || '·') + '</b>';
  function marcador(c, a, z, et){
    const hs = e.hoyos.slice(a, z), pares = hs.map((x, k) => parDe(c, a + k));
    return '<div class="en-t">' + hs.map((x, k) => '<div><s>' + num(c, a + k) + '</s><i>' + pares[k] + '</i>' + celda(x.golpes, pares[k]) + '</div>').join('')
      + '<div class="en-tot"><s>' + et + '</s><i>' + suma(pares) + '</i><b>' + (suma(hs.map(x => x.golpes || 0)) || '·') + '</b></div></div>';
  }
  function vFin(){
    const c = campo(), s = numeros(c), d = dificiles(c), n = e.hoyos.length, todo = s.jug.length === n;
    let sub = signo(s.golpes - s.par) + ' sobre el par';
    if(todo && d.media != null){
      const dif = s.golpes - s.par - d.media;
      sub += dif < -2 ? ' · mejor que tu media' : dif > 2 ? ' · peor que tu media' : ' · un día normal para ti';
    } else if(!todo) sub += ' · ' + s.jug.length + ' hoyos';
    let h = cabecera(titulo(s.golpes + ' GOLPES', sub), 'Terminado');
    if(d.ejemplo) h += '<p class="en-ejemplo">Versión de pruebas: tu media y tus hoyos difíciles son de EJEMPLO.</p>';
    h += rotulo('Tu marcador') + marcador(c, 0, Math.min(9, n), n === 18 ? 'IDA' : 'TOT') + (n === 18 ? marcador(c, 9, 18, 'VTA') : '');
    const hoyos = d.lista.map(o => ({ o, x: s.jug.find(x => x.i === o.i) })).filter(z => z.x);
    if(hoyos.length) h += rotulo('Tus hoyos difíciles') + hoyos.map(z => fila('Hoyo ' + num(c, z.o.i), 'Objetivo ' + z.o.objetivo + ' · hiciste ' + z.x.golpes,
      z.x.golpes <= z.o.objetivo ? 'Conseguido' : '+' + (z.x.golpes - z.o.objetivo), z.x.golpes <= z.o.objetivo ? 'en-bien' : 'en-mal')).join('');
    let nums = '';
    const de = (a, v) => '<div class="en-f"><div>' + a + '</div><span>' + v + '</span></div>';
    if(s.calles[1]) nums += de('Calles acertadas', s.calles[0] + ' de ' + s.calles[1]);
    if(s.greens[1]) nums += de('Greens a tiempo', s.greens[0] + ' de ' + s.greens[1]);
    if(s.salvados[1]) nums += de('Par salvado sin green', s.salvados[0] + ' de ' + s.salvados[1]);
    if(s.hayPutts) nums += de('Putts', s.putts);
    nums += de('Penalidades', s.penal);
    h += rotulo('Tus números') + nums + tip('CONSEJO DE HOY', consejo(c, s, d));
    const notas = s.jug.filter(x => x.nota);
    if(notas.length) h += rotulo('Tus notas') + notas.map(x => '<p class="en-nota en-izq"><b>Hoyo ' + num(c, x.i) + ':</b> ' + esc(x.nota) + '</p>').join('');
    if(window.cmjEmbed && nombre()) h += '<button type="button" class="en-sec" data-como="1">VER ¿CÓMO JUGUÉ? ›</button>';
    h += '<button type="button" class="en-rojo" data-guardar="1">GUARDAR ENTRENAMIENTO</button>';
    h += '<button type="button" class="en-link" data-volver="1">‹ Volver a los hoyos</button>';
    return h;
  }

  function pintar(quieto){
    if(!ov || ov.hidden) return;
    const caja = $('enCaja'), y = ov.scrollTop;
    if(vista === 'como'){
      caja.innerHTML = cabecera('', 'Terminado') + '<h1 class="en-h1 en-h1b">¿Cómo jugué?</h1><p class="en-nota">Tus partidas apuntadas en la app.</p><div id="enComo"></div><button type="button" class="en-sec" data-resumen="1">‹ Volver al resumen</button>';
      window.cmjEmbed($('enComo'), nombre());
    } else {
      if(window.cmjVista && $('enComo')) $('enComo').innerHTML = '';
      caja.innerHTML = vista === 'hoyo' ? vHoyo() : vista === 'fin' ? vFin() : vAntes();
    }
    ov.scrollTop = quieto ? y : 0;
  }
  function aviso(t){
    let a = $('enAviso');
    if(!a){ a = document.createElement('div'); a.id = 'enAviso'; a.className = 'en-aviso'; ov.appendChild(a); }
    a.textContent = t; a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, 2600);
  }
  const guardar = () => escribir(CUR, e);

  // Contador para el super administrador: solo quién y qué día (nunca golpes ni notas). Los entrenos que ya estaban
  // guardados en el móvil se cuentan una vez; a cada uno se le pone una hora fija para no contarlo dos veces.
  const ENVIADOS = 'acgolfEntrenosContados';
  let contando = false;
  async function contar(){
    const c = cliente(); if(contando || !c || navigator.onLine === false) return;
    const hist = leer(HIST) || [];
    let cambiado = false;
    hist.forEach((x, k) => {
      if(x.inicio) return;
      const m = /^(\d+)\/(\d+)\/(\d{4})$/.exec(x.fecha || ''); if(!m) return;
      x.inicio = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 11, 0, hist.length - k)).toISOString(); cambiado = true;
    });
    if(cambiado) escribir(HIST, hist);
    const cur = leer(CUR), enMarcha = cur && cur.hoyos && cur.hoyos.some(h => h.golpes) ? [cur.fecha] : [];
    const ya = leer(ENVIADOS) || [];
    const faltan = hist.map(x => x.inicio).concat(enMarcha).filter(f => f && !ya.includes(f));
    if(!faltan.length) return;
    contando = true;
    try {
      const r = await c.rpc('entreno_apuntar', { p_inicios: faltan });
      if(r && r.data === true) escribir(ENVIADOS, ya.concat(faltan).slice(-80));
    } catch(err){ /* sin conexión: se manda otro día */ }
    contando = false;
  }
  setTimeout(contar, 9000);
  window.addEventListener('online', contar);

  function empezar(){
    const c = campo();
    e = { campoId: c.id, i: 0, fecha: new Date().toISOString(), hoyos: Array.from({ length: nHoyos(c) }, () => ({ paso: [] })) };
    guardar(); vista = 'hoyo'; cargarPuntos(c); pintar();
  }
  async function borrar(k){
    const hist = leer(HIST) || [], x = hist[Number(k)]; if(!x) return;
    const texto = '¿Borrar este entrenamiento?\n' + x.campo + ', ' + x.fecha + ', ' + x.golpes + ' golpes. No se puede recuperar.';
    if(!await (window.acgolfConfirmar ? window.acgolfConfirmar(texto) : Promise.resolve(await acgolfConfirmar(texto)))) return;
    await contar();
    const actual = leer(HIST) || [];
    actual.splice(Number(k), 1); escribir(HIST, actual); pintar(true); aviso('✓ Entrenamiento borrado');
  }
  function pulsar(ev){
    const b = ev.target.closest('button'); if(!b) return;
    const d = b.dataset;
    if(d.salir) return cerrar();
    if(d.empezar) return empezar();
    if(d.borrar) return borrar(d.borrar);
    if(d.seguir){ e = leer(CUR); campoId = e.campoId; vista = 'hoyo'; cargarPuntos(campo()); return pintar(); }
    if(d.gps) return activarGps();
    if(d.como){ vista = 'como'; return pintar(); }
    if(d.resumen){ vista = 'fin'; return pintar(); }
    if(d.volver){ vista = 'hoyo'; return pintar(); }
    if(d.guardar){
      const c = campo(), s = numeros(c);
      const hist = leer(HIST) || [];
      hist.unshift({ inicio: e.fecha, campo: c.name, campoId: c.id, fecha: new Date(e.fecha).toLocaleDateString('es-ES'), golpes: s.golpes, hoyos: s.jug.length, detalle: e.hoyos });
      escribir(HIST, hist.slice(0, 40)); escribir(CUR, null); e = null; contar(); vista = 'antes'; pintar(); return aviso('✓ Entrenamiento guardado');
    }
    if(!e) return;
    const x = e.hoyos[e.i], par = parDe(campo(), e.i);
    if(d.c){
      if(d.c === 'paso') x.paso = x.paso.includes(d.v) ? x.paso.filter(p => p !== d.v) : x.paso.concat(d.v);
      else x[d.c] = x[d.c] === d.v ? undefined : d.v;
      guardar(); return pintar(true);
    }
    if(d.g){
      x.golpes = x.golpes ? Math.min(15, Math.max(1, x.golpes + Number(d.g))) : Number(d.g) > 0 ? par : par - 1;
      guardar(); contar(); return pintar(true);
    }
    if(d.ir){
      if(Number(d.ir) > 0 && !x.golpes) return aviso('Pon los golpes del hoyo con + o −');
      e.i = Math.min(e.hoyos.length - 1, Math.max(0, e.i + Number(d.ir))); guardar(); return pintar();
    }
    if(d.fin){
      if(!e.hoyos.some(y => y.golpes)) return aviso('Apunta al menos un hoyo');
      vista = 'fin'; apagarGps(); return pintar();
    }
  }

  function construir(){
    ov = document.createElement('div'); ov.id = 'enOv'; ov.className = 'en-ov'; ov.hidden = true;
    ov.innerHTML = '<div class="en-caja" id="enCaja"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', pulsar);
    ov.addEventListener('change', ev => {
      if(ev.target.id === 'enCampo'){ campoId = ev.target.value; pintar(); }
    });
    ov.addEventListener('input', ev => {
      if(ev.target.id === 'enNota' && e){ e.hoyos[e.i].nota = ev.target.value; guardar(); }
    });
  }
  async function abrir(){
    if(!ov) construir();
    const p = leer(CUR); if(p && p.campoId) campoId = p.campoId;
    vista = 'antes'; ov.hidden = false; document.documentElement.classList.add('en-on');
    tarjetas = null; pintar();
    await cargarTarjetas();
    if(vista === 'antes') pintar(true); else if(vista === 'hoyo') pintar(true);
  }
  function cerrar(){
    apagarGps(); if(ov) ov.hidden = true; document.documentElement.classList.remove('en-on');
  }
  window.acgolfEntreno = { abrir, cerrar };
})();
