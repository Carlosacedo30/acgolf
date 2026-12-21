/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Clasificación liga (norma de Carlos, 14-nov-2026): dos pestañas, «Esta liga» y «General del año».
// - Esta liga: la clasificación de una liga del grupo (puntos de la propia liga: F1 o Stableford).
// - General del año: al terminar cada liga, todos los que han jugado suman 100 × (jugadores − puesto + 1) ÷ jugadores
//   (empates: se reparten); cuenta el 80 % de las ligas de cada uno (hacia abajo, mínimo 1), las mejores.
// El nombre de cada liga es el que se puso al crearla. Sustituye a la clasificación del mes.
(function(){
  'use strict';
  if(typeof ligaResultados !== 'function' || typeof ligaTabla !== 'function' || typeof ligaDesdeFila !== 'function') return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const miNombre = () => (window.miPerfil && window.miPerfil.player_name) || '';
  const soyYo = n => !!miNombre() && norm(n) === norm(miNombre());
  const hoyIso = () => (typeof ligaHoy === 'function' ? ligaHoy() : new Date().toISOString().slice(0, 10));

  let ligas = [], datos = {}, cargado = false, cargando = false;
  let vista = { tab: 'esta', code: null, anio: new Date().getFullYear(), detalle: false };

  async function cargarLigas(){
    const client = initSupabase(); if(!client) return [];
    let q = client.from('rounds').select('id, code, grupo_id, match_groups, updated_at, created_at').is('course_id', null).eq('round_name', LIGA_TAG);
    const gid = window.miPerfil && window.miPerfil.grupo_id;
    if(gid) q = q.eq('grupo_id', gid);
    const { data, error } = await q.order('created_at', { ascending: false });
    if(error) throw error;
    return (data || []).map(r => Object.assign(ligaDesdeFila(r), { grupo_id: r.grupo_id }));
  }
  const parTotal = j => { try { const c = ligaCampo(j.courseId); return (c.par || []).reduce((a, b) => a + Number(b || 0), 0); } catch(e){ return 72; } };

  // Resumen de una liga: tabla, estado y resultados
  function resumen(l, res){
    const hoy = hoyIso();
    const toda = ligaTabla(l, res, l.regla || 'todas');
    const tabla = toda.filter(f => f.entra && f.jugadas > 0);
    const sinPuesto = l.formato === 'suma' ? toda.filter(f => f.sinPuesto) : [];
    const jugadasJ = l.jornadas.filter(j => (res[j.n] || []).length).length;
    const terminada = jugadasJ > 0 && l.jornadas.every(j => (res[j.n] || []).length || j.date < hoy);
    const fechas = l.jornadas.map(j => j.date).sort();
    const ultima = fechas[fechas.length - 1] || '';
    return { l, res, tabla, sinPuesto, jugadasJ, total: l.jornadas.length, terminada, ultima, anio: Number(String(ultima).slice(0, 4)) || new Date().getFullYear() };
  }
  async function cargarTodo(){
    if(cargando) return; cargando = true;
    try {
      ligas = await cargarLigas();
      datos = {};
      for(const l of ligas){
        let res = {}; try { res = await ligaResultados(l); } catch(e){ console.error(e); }
        datos[l.code] = resumen(l, res);
      }
      cargado = true;
    } catch(e){ console.error('No se pudo cargar las ligas', e); ligas = []; cargado = true; }
    cargando = false;
  }

  // ---- General del año ----
  function puntosGeneral(r){
    // r.tabla ya viene ordenada; empates = mismos puntos de liga → se reparten los puntos de los puestos que ocupan
    const n = r.tabla.length, out = [];
    let i = 0;
    while(i < n){
      let j = i; while(j + 1 < n && r.tabla[j + 1].puntos === r.tabla[i].puntos) j++;
      let suma = 0; for(let k = i; k <= j; k++) suma += 100 * (n - (k + 1) + 1) / n;
      const p = Math.round(suma / (j - i + 1));
      for(let k = i; k <= j; k++) out.push({ jugador: r.tabla[k].jugador, pos: i + 1, pts: p });
      i = j + 1;
    }
    return out;
  }
  function general(anio){
    const fin = Object.values(datos).filter(r => r.terminada && r.anio === anio).sort((a, b) => a.ultima.localeCompare(b.ultima));
    const por = {};
    fin.forEach(r => {
      const mejorNeto = {};
      r.l.jornadas.forEach(j => (r.res[j.n] || []).forEach(f => { const d = f.neto - parTotal(j); if(mejorNeto[f.jugador] == null || d < mejorNeto[f.jugador]) mejorNeto[f.jugador] = d; }));
      puntosGeneral(r).forEach(x => {
        (por[x.jugador] = por[x.jugador] || { jugador: x.jugador, ligas: [], neto: null, ultima: '' });
        por[x.jugador].ligas.push({ code: r.l.code, nombre: r.l.nombre, pts: x.pts, pos: x.pos, fecha: r.ultima });
        const d = mejorNeto[x.jugador]; if(d != null && (por[x.jugador].neto == null || d < por[x.jugador].neto)) por[x.jugador].neto = d;
        if(r.ultima > por[x.jugador].ultima) por[x.jugador].ultima = r.ultima;
      });
    });
    const filas = Object.values(por).map(p => {
      const cuentan = Math.max(1, Math.floor(p.ligas.length * 0.8));
      const orden = p.ligas.slice().sort((a, b) => b.pts - a.pts || b.fecha.localeCompare(a.fecha));
      const set = new Set(orden.slice(0, cuentan).map(x => x.code));
      p.cuentan = cuentan; p.valen = set; p.total = orden.slice(0, cuentan).reduce((a, x) => a + x.pts, 0);
      return p;
    });
    filas.sort((a, b) => b.total - a.total || (a.neto ?? 99) - (b.neto ?? 99) || b.ultima.localeCompare(a.ultima));
    filas.forEach((f, i) => f.pos = i + 1);
    const todasAnio = Object.values(datos).filter(r => r.anio === anio);
    return { filas, fin, todasAnio };
  }
  const aniosConLigas = () => Array.from(new Set(Object.values(datos).map(r => r.anio))).sort();

  // ---- Pintado ----
  // Dos reglas de desempate (norma de Carlos): en una liga gana el de hándicap más bajo; en el general del año, el mejor neto del año.
  const DESEMPATE_LIGA = 'Con empate va delante el de hándicap más bajo.', DESEMPATE_ANIO = 'Con empate va delante quien tiene mejor neto del año.';
  function tarjetaPosicion(filas, valor, titulo, etiquetaPts, desempate){
    const yo = filas.find(f => soyYo(f.jugador));
    if(!yo) return '<div class="cl-yo cl-yo-no"><small>' + titulo + '</small><p>Todavía no has sumado puntos aquí.</p></div>';
    const i = filas.indexOf(yo), v = valor(yo), ant = filas[i - 1], sig = filas[i + 1];
    let linea;
    if(ant && valor(ant) === v) linea = 'Mismos puntos que <b>' + esc(ant.jugador) + '</b>. ' + desempate;
    else if(sig && valor(sig) === v) linea = (i === 0 ? 'Vas líder con' : 'Vas por delante, con') + ' los mismos puntos que <b>' + esc(sig.jugador) + '</b>. ' + desempate;
    else if(i === 0) linea = sig ? 'Vas líder, <b>' + (v - valor(sig)) + ' puntos</b> por delante de ' + esc(sig.jugador) + '.' : 'Vas líder.';
    else linea = 'Te faltan <b>' + (valor(ant) - v) + ' puntos</b> para alcanzar a ' + esc(ant.jugador) + '.';
    return '<div class="cl-yo"><small>' + titulo + '</small><div class="cl-yo-g"><b>' + (i + 1) + '.º</b><span>' + v + ' ' + etiquetaPts + '</span></div><p>' + linea + '</p></div>';
  }
  // Suma de resultados: golpes netos sobre el par. «puntos» va con el signo cambiado, así que el golpe de cada jugador es −puntos.
  const golpes = f => -f.puntos, sg = n => (typeof ligaSigno === 'function' ? ligaSigno(n) : String(n));
  const nGolpes = n => n + (n === 1 ? ' golpe' : ' golpes');
  function tarjetaPosicionSuma(r, titulo){
    const filas = r.tabla, yo = filas.find(f => soyYo(f.jugador));
    if(!yo){
      const sp = (r.sinPuesto || []).find(f => soyYo(f.jugador));
      return '<div class="cl-yo cl-yo-no"><small>' + titulo + '</small><p>' + (sp ? 'Has jugado ' + sp.jugadas + ' de ' + r.total + ' jornadas y ya no llegas al mínimo de ' + (r.l.minimo || 0) + ': no tienes puesto.' : 'Todavía no has jugado ninguna jornada aquí.') + '</p></div>';
    }
    const i = filas.indexOf(yo), v = golpes(yo), ant = filas[i - 1], sig = filas[i + 1];
    let linea;
    if(ant && golpes(ant) === v) linea = 'Mismo total que <b>' + esc(ant.jugador) + '</b>. ' + DESEMPATE_LIGA;
    else if(sig && golpes(sig) === v) linea = (i === 0 ? 'Vas líder con' : 'Vas por delante, con') + ' el mismo total que <b>' + esc(sig.jugador) + '</b>. ' + DESEMPATE_LIGA;
    else if(i === 0) linea = sig ? 'Vas líder, <b>' + nGolpes(golpes(sig) - v) + '</b> por delante de ' + esc(sig.jugador) + '.' : 'Vas líder.';
    else linea = 'Te faltan <b>' + nGolpes(v - golpes(ant)) + '</b> para alcanzar a ' + esc(ant.jugador) + '.';
    return '<div class="cl-yo"><small>' + titulo + '</small><div class="cl-yo-g"><b>' + (i + 1) + '.º</b><span>' + sg(v) + ' golpes</span></div><p>' + linea + '</p></div>';
  }
  function textoSuma(l){
    const n = Math.min(l.cuentan || l.jornadas.length, l.jornadas.length), t = l.jornadas.length;
    const r = l.regla || 'todas';
    const cuenta = r === 'mejores' ? 'Cuentan tus ' + n + ' mejores jornadas de ' + t + '.' : r === 'peor' ? 'Se quita tu peor jornada de ' + t + '.'
      : r === 'primeras' ? 'Cuentan tus ' + n + ' primeras jornadas de ' + t + '.' : r === 'fijas' ? 'Cuentan las jornadas elegidas.' : 'Cuentan todas las jornadas.';
    return cuenta + ' Gana el total más bajo.';
  }
  function sinPuestoHtml(r){
    if(!r.sinPuesto || !r.sinPuesto.length) return '';
    const m = r.l.minimo || 0;
    return '<div class="cl-sinpuesto"><div class="cl-sp-t">Sin puesto · menos de ' + m + (m === 1 ? ' jornada' : ' jornadas') + '</div><p>Para clasificar hay que haber jugado al menos ' + m + (m === 1 ? ' jornada.' : ' jornadas.') + '</p>'
      + r.sinPuesto.map(f => '<div class="cl-sp-f"><span>' + esc(f.jugador) + (soyYo(f.jugador) ? ' · TÚ' : '') + '</span><span>jugadas ' + f.jugadas + ' de ' + r.total + '</span></div>').join('') + '</div>';
  }
  // Podio (1.º más alto, luego 2.º y 3.º) y, aparte, el resto desde el 4.º. «TÚ» se marca igual en los dos sitios; los empatados lo dicen.
  function podioYLista(filas, valor, op){
    op = op || {};
    const jug = f => (op.total && f.jugadas < op.jugadasJ ? '<small class="cl-jug">jugadas ' + f.jugadas + ' de ' + op.total + '</small>' : '');
    const emp = i => (i > 0 && valor(filas[i]) === valor(filas[i - 1])) || (i < filas.length - 1 && valor(filas[i]) === valor(filas[i + 1]));
    const celda = (i, cls) => { const f = filas[i]; if(!f) return '<div class="cl2-vacio"></div>'; const yo = soyYo(f.jugador);
      return '<div class="cl2-pc ' + cls + (yo ? ' cl2-soy' : '') + '">' + (yo ? '<em>TÚ</em>' : '') + '<i>' + (i + 1) + '</i><b>' + esc(f.jugador) + '</b><span>' + valor(f) + '</span><small>' + (emp(i) ? 'EMPATE' : (op.etiqueta || 'PUNTOS')) + '</small>' + jug(f) + '</div>'; };
    let h = '<div class="cl2-pod">' + celda(1, 'p2') + celda(0, 'p1') + celda(2, 'p3') + '</div>';
    if(filas.length > 3){
      h += '<div class="cl2-lis"><div class="cl2-e">DEL 4.º EN ADELANTE</div>' + filas.slice(3).map((f, k) => { const yo = soyYo(f.jugador);
        return '<div class="cl2-f' + (yo ? ' cl2-soy' : '') + '"><i>' + (k + 4) + '</i><b>' + esc(f.jugador) + (yo ? '<em>TÚ</em>' : '') + jug(f) + '</b><span>' + valor(f) + '</span></div>'; }).join('') + '</div>';
    }
    return h;
  }
  function pestanas(){
    return '<div class="cl-tabs"><button type="button" class="cl-tab' + (vista.tab === 'esta' ? ' on' : '') + '" data-tab="esta">Esta liga</button>'
      + '<button type="button" class="cl-tab' + (vista.tab === 'gen' ? ' on' : '') + '" data-tab="gen">General ' + vista.anio + '</button></div>';
  }

  function pintarEsta(c){
    if(!ligas.length){ return '<div class="cl-vacio-msg">Todavía no hay ninguna liga en tu grupo. Cuando se cree una, su clasificación saldrá aquí.</div>'; }
    if(!vista.code || !datos[vista.code]){
      const orden = Object.values(datos).slice().sort((a, b) => (a.terminada - b.terminada) || b.ultima.localeCompare(a.ultima));
      vista.code = (orden[0] || { l: ligas[0] }).l.code;
    }
    const r = datos[vista.code];
    const stb = r.l.formato === 'stableford', suma = r.l.formato === 'suma';
    const valor = suma ? (f => sg(golpes(f))) : (f => f.puntos);
    const opciones = ligas.map(l => '<option value="' + esc(l.code) + '"' + (l.code === vista.code ? ' selected' : '') + '>' + esc(l.nombre) + '</option>').join('');
    let h = '<label class="cl-sel"><small>LIGA</small><select id="clSel">' + opciones + '</select></label>';
    if(vista.detalle){
      h += '<h2 class="cl-h2">' + (suma ? 'Resultado por jornada' : 'Puntos por jornada') + '</h2><p class="cl-sub">' + (suma ? 'Golpes netos sobre el par de cada jornada. ' + textoSuma(r.l) : stb ? 'Puntos Stableford' : 'Puntos por puesto (neto, con hándicap): 25 · 18 · 15 · 12 · 10 · 8 · 6 · 4 · 2 · 1') + '</p>';
      h += r.tabla.map((f, i) => '<div class="cl-fila cl-fila-d' + (soyYo(f.jugador) ? ' cl-soy' : '') + '"><div class="cl-fila-top"><span class="cl-pos">' + (i + 1) + '</span><b>' + esc(f.jugador) + '</b><span class="cl-pt">' + (suma ? sg(golpes(f)) : f.puntos) + '</span></div><div class="cl-chips">'
        + r.l.jornadas.map(j => { const x = (r.res[j.n] || []).find(z => z.jugador === f.jugador); const desc = f.descartadas.some(d => d.n === j.n); return '<span class="cl-chip' + (x ? (desc ? ' no' : ' ok') : ' no') + '">J' + j.n + ' ' + (x ? (suma ? sg(-x.puntos) : x.puntos) : '–') + '</span>'; }).join('') + '</div></div>').join('');
      h += '<button type="button" class="cl-btn" id="clVolverD">‹ VOLVER</button>';
      return h;
    }
    h += '<p class="cl-sub">Jornadas jugadas: ' + r.jugadasJ + ' de ' + r.total + (r.terminada ? ' · liga terminada' : '') + '</p>';
    if(suma) h += '<p class="cl-sub">' + esc(textoSuma(r.l)) + '</p>';
    if(!r.tabla.length) return h + '<div class="cl-vacio-msg">' + (suma ? 'Los resultados empiezan a contar cuando se juegue la primera jornada.' : 'Los puntos empiezan a contar cuando se juegue la primera jornada.') + '</div>';
    h += suma ? tarjetaPosicionSuma(r, 'TU POSICIÓN · JORNADA ' + r.jugadasJ + ' DE ' + r.total) : tarjetaPosicion(r.tabla, valor, 'TU POSICIÓN · JORNADA ' + r.jugadasJ + ' DE ' + r.total, 'puntos', DESEMPATE_LIGA);
    h += podioYLista(r.tabla, valor, suma ? { etiqueta: 'GOLPES', jugadasJ: r.jugadasJ, total: r.total } : null);
    if(suma) h += sinPuestoHtml(r);
    h += '<button type="button" class="cl-btn" id="clDetalle">' + (suma ? 'VER RESULTADO POR JORNADA' : 'VER PUNTOS POR JORNADA') + '</button>';
    return h;
  }

  function pintarGeneral(c){
    const g = general(vista.anio);
    const anios = aniosConLigas();
    let h = '';
    if(anios.length > 1) h += '<div class="cl-anio"><button type="button" data-a="-1"' + (vista.anio <= anios[0] ? ' disabled' : '') + '>‹</button><b>' + vista.anio + '</b><button type="button" data-a="1"' + (vista.anio >= anios[anios.length - 1] ? ' disabled' : '') + '>›</button></div>';
    if(vista.detalle){
      h += '<h2 class="cl-h2">Puntos por liga</h2><p class="cl-sub">Resaltado cuenta · tachado no cuenta (regla del 80 %)</p>';
      h += g.filas.map(f => '<div class="cl-fila cl-fila-d' + (soyYo(f.jugador) ? ' cl-soy' : '') + '"><div class="cl-fila-top"><span class="cl-pos">' + f.pos + '</span><b>' + esc(f.jugador) + '</b><span class="cl-pt">' + f.total + '</span></div><div class="cl-chips">'
        + f.ligas.map(x => '<span class="cl-chip' + (f.valen.has(x.code) ? ' ok' : ' no') + '">' + esc(x.nombre) + ' ' + x.pts + '</span>').join('') + '</div></div>').join('');
      h += '<button type="button" class="cl-btn" id="clVolverD">‹ VOLVER</button>';
      return h;
    }
    if(!g.filas.length){
      h += '<div class="cl-vacio-msg">Todavía no hay ligas terminadas en ' + vista.anio + '. Cuando termine la primera, sus puntos salen aquí.</div>';
    } else {
      h += '<p class="cl-sub">Año ' + vista.anio + ' · suman las ligas terminadas. Cuenta el 80 % de las ligas que juega cada uno.</p>';
      h += tarjetaPosicion(g.filas, f => f.total, 'TU POSICIÓN', 'puntos', DESEMPATE_ANIO);
      h += podioYLista(g.filas, f => f.total);
      h += '<button type="button" class="cl-btn" id="clDetalle">VER TODOS LOS PUNTOS POR LIGA</button>';
    }
    // Cómo va el año
    const tot = g.todasAnio.length, fin = g.fin.length;
    if(tot){
      const faltan = g.todasAnio.filter(r => !r.terminada).map(r => esc(r.l.nombre));
      h += '<div class="cl-card"><b>Ligas terminadas:</b> ' + fin + ' de ' + tot + '<div class="cl-barra"><i style="width:' + Math.round(100 * fin / tot) + '%"></i></div>'
        + (faltan.length ? 'Falta: <b>' + faltan.join(', ') + '</b>. Después, el Campeonato final.' : 'Todas las ligas están terminadas. Toca el Campeonato final.') + '</div>';
    }
    h += '<div class="cl-card"><b>Campeonato de campeones</b><br>Una ronda a golpes, siempre con hándicap al 95 %, en el campo de la liga más reciente. La fecha la fija el organizador antes del 31 de diciembre; si no, es el último domingo de diciembre.</div>';
    return h;
  }

  function cuerpo(){
    const el = document.getElementById('clNuevo'); if(!el) return;
    if(!cargado){ el.innerHTML = '<div class="cl-vacio-msg">Cargando…</div>'; return; }
    el.innerHTML = pestanas() + (vista.tab === 'esta' ? pintarEsta() : pintarGeneral());
    el.querySelectorAll('.cl-tab').forEach(b => b.onclick = () => { vista.tab = b.dataset.tab; vista.detalle = false; cuerpo(); });
    const s = document.getElementById('clSel'); if(s) s.onchange = () => { vista.code = s.value; vista.detalle = false; cuerpo(); };
    const d = document.getElementById('clDetalle'); if(d) d.onclick = () => { vista.detalle = true; cuerpo(); window.scrollTo(0, 0); };
    const v = document.getElementById('clVolverD'); if(v) v.onclick = () => { vista.detalle = false; cuerpo(); };
    el.querySelectorAll('.cl-anio button').forEach(b => b.onclick = () => { vista.anio += Number(b.dataset.a); cuerpo(); });
  }

  function asegurarCaja(){
    const cont = document.querySelector('.screen[data-screen="6"] .screen-content'); if(!cont) return null;
    let el = document.getElementById('clNuevo');
    if(!el){ el = document.createElement('div'); el.id = 'clNuevo'; const b = cont.querySelector('.home-volver') || cont.querySelector('.app-bar'); b.insertAdjacentElement('afterend', el); }
    return el;
  }
  window.renderLigaStandings = async function(){
    if(!asegurarCaja()) return;
    vista.detalle = false;
    cargado = false; cuerpo();
    await cargarTodo();
    // si no hay ligas terminadas este año pero sí en otro, abre el más reciente
    const an = aniosConLigas(); if(an.length && !an.includes(vista.anio)) vista.anio = an[an.length - 1];
    cuerpo();
    if(window.acgolfSalon) window.acgolfSalon.pintar(Object.values(datos));
  };
  window.acgolfClasifLiga = { general, datos: () => datos, cargarTodo, puntosGeneral };
})();
