/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Las Vegas: pantallas. Mismo aspecto que la Americana (americana.css) y se guarda igual (tabla rounds) ---
(function(){
  'use strict';
  const M = window.VegasMotor; if(!M) return;
  const TAG = 'Las Vegas', COLS = 'id, code, match_groups, updated_at, created_at';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const $ = id => document.getElementById(id);
  const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const num = x => (x > 0 ? '+' : '') + x;
  const euros = x => (Math.round(x * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits:2, maximumFractionDigits:2 }) + ' €';
  const diaDe = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'short' }); };
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || '';
  const soyYo = n => !!yo() && norm(n) === norm(yo());
  const campos = () => typeof COURSES < 'u' ? COURSES : [];
  const campoDe = (id, datos) => campos().find(c => c.id === id) || (datos && datos.id === id ? datos : null) || campos().find(c => c.id === 'hato-verde') || campos()[0];
  const COMPARTIDO = ['campo','campoDatos','cuantos','salida','parejas','hcpModo','giro','birdie','anula','multi','diez','tope','arrastre','cuenta','conExtras','valor','jug','golpes','tocados','eleccion','doble','extras','cerrada','cerradaPor','creador','borrada'];

  let grupo = null, p = null, fila = null, canal = null, ov = null, vista = 'lista', borrador = null, lista = [], aviso = '', volverA = 'lista', pidoBorrar = '', pend = 0, cola = Promise.resolve();

  async function cargarJugadores(){
    try{
      const c = initSupabase(); if(!c) return;
      const { data, error } = await c.rpc('jugadores_ryder'); if(error || !data) return;
      grupo = {}; data.forEach(j => { grupo[j.name] = j.hcp == null ? null : Number(j.hcp); });
      if(vista === 'ajustes') pintar();
    }catch(e){ console.error('No se pudieron cargar los jugadores para Las Vegas', e); }
  }
  const nombresGrupo = () => (grupo && Object.keys(grupo).length ? Object.keys(grupo) : (typeof FAVORITE_PLAYERS < 'u' ? FAVORITE_PLAYERS.slice() : [])).sort((a, b) => a.localeCompare(b, 'es'));
  const hcpDe = n => {
    if(grupo && grupo[n] != null) return grupo[n];
    const h = Number((typeof FAVORITE_HANDICAPS < 'u' ? FAVORITE_HANDICAPS : {})[n]);
    return isNaN(h) ? 0 : h;
  };

  // ---------- Guardar y compartir ----------
  const aGrupos = q => { const meta = { vegas:true }; COMPARTIDO.forEach(k => { meta[k] = q[k]; }); return [{ meta, players:[], scores:{}, handicaps:[] }]; };
  function deFila(row){
    const meta = ((Array.isArray(row.match_groups) ? row.match_groups : []).find(g => g && g.meta) || {}).meta;
    if(!meta || !meta.vegas) return null;
    const q = { hoyo:0 }; COMPARTIDO.forEach(k => { q[k] = meta[k]; });
    q.eleccion = q.eleccion || {}; q.doble = q.doble || {}; q.extras = q.extras || {};
    return { fila:{ id:row.id, code:row.code, updatedAt:row.updated_at, createdAt:row.created_at }, p:q };
  }
  async function traer(code){
    const c = initSupabase(); if(!c) return null;
    const { data } = await c.from('rounds').select(COLS).eq('code', String(code || '').trim().toUpperCase()).eq('round_name', TAG).maybeSingle();
    return data ? deFila(data) : null;
  }
  const aplicar = q => { const h = p ? p.hoyo : 0; p = Object.assign(q, { hoyo: Math.min(h, q.golpes.length - 1) }); };
  // Se vuelve a leer antes de escribir para no pisar lo que anota otro móvil
  async function cambiar(fn){
    const c = initSupabase(); if(!c || !fila) return false;
    for(let i = 0; i < 5; i++){
      const r = await traer(fila.code); if(!r) break;
      if(fn(r.p) === false) return true;
      const ahora = new Date().toISOString();
      const { data, error } = await c.from('rounds').update({ match_groups:aGrupos(r.p), updated_at:ahora }).eq('id', r.fila.id).eq('updated_at', r.fila.updatedAt).select('id');
      if(error){ console.error(error); break; }
      if(data && data.length){ fila.updatedAt = ahora; if(pend <= 1) aplicar(r.p); return true; }
    }
    return false;
  }
  const enJuego = () => ov && !ov.hidden && (vista === 'hoyo' || vista === 'resultado');
  function enviar(fn){
    if(!fila || !fila.id) return;
    pend++;
    cola = cola.then(() => cambiar(fn)).then(ok => { pend--; aviso = ok ? '' : 'No se pudo guardar. Revisa la conexión y vuelve a probar.'; if(enJuego() && !pend) pintar(); });
  }
  function vigilar(){
    const c = initSupabase(); if(!c || !fila) return;
    if(canal) try{ c.removeChannel(canal); }catch(e){}
    canal = c.channel('vegas-' + fila.id).on('postgres_changes', { event:'UPDATE', schema:'public', table:'rounds', filter:'id=eq.' + fila.id }, ev => {
      const r = ev.new && deFila(ev.new);
      if(!r || pend > 0) return;
      fila.updatedAt = r.fila.updatedAt; aplicar(r.p); if(enJuego()) pintar();
    }).subscribe();
  }
  function dejar(){ const c = initSupabase(); if(canal && c) try{ c.removeChannel(canal); }catch(e){} canal = null; fila = null; p = null; }

  // ---------- Datos de la partida ----------
  function estado(q){
    q = q || p;
    const campo = campoDe(q.campo, q.campoDatos), n = q.cuantos === '18' ? 18 : 9, desde = q.cuantos === 'vuelta' ? 9 : 0, ini = n === 18 && Number(q.salida) === 10 ? 9 : 0;
    const reales = []; for(let i = 0; i < n; i++) reales.push(n === 18 ? (ini + i) % 18 : desde + i);
    const par = reales.map(i => campo.par[i % campo.par.length]), si = reales.map(i => Number((campo.hcp || [])[i % campo.par.length]) || 99); // campos de 9 hoyos: se repiten
    const rango = []; si.map((v, i) => i).sort((a, b) => si[a] - si[b] || a - b).forEach((i, k) => { rango[i] = k + 1; });
    const jug = q.jug.map(j => { const h = typeof hcpCampo === 'function' ? hcpCampo(j.hcp, campo) : Math.round(j.hcp || 0); return { nombre:j.nombre, hcp: n === 9 ? Math.round(h / 2) : h }; });
    return Object.assign({}, q, { n, par, rango, reales, campo, jug });
  }
  const hoyoNum = (est, i) => est.reales[i] + 1;
  const primerPendiente = q => { for(let i = 0; i < q.golpes.length; i++) if(!(q.tocados[i] || []).every(Boolean)) return i; return q.golpes.length - 1; };
  const completa = () => p.tocados.every(t => t.every(Boolean));

  // ---------- Pantallas ----------
  function ventana(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.id = 'veOverlay'; ov.className = 'ame-ov'; ov.hidden = true;
    ov.innerHTML = '<div class="ame-caja" id="veCaja"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', ev => { const b = ev.target.closest('[data-ve]'); if(b && !b.disabled) accion(b.dataset.ve); });
    ov.addEventListener('change', ev => {
      const s = ev.target.closest('[data-cambia]'); if(!s || !borrador) return;
      const k = s.dataset.cambia;
      if(k === 'campo') borrador.campo = s.value; else borrador.nombres[Number(k.slice(1))] = s.value;
      borrador.msg = ''; pintar();
    });
    return ov;
  }
  const mostrar = () => { ventana(); ov.hidden = false; document.body.classList.add('ame-abierta'); };
  const subir = () => { if(ov) ov.scrollTop = 0; };
  function cerrar(){ if(ov) ov.hidden = true; document.body.classList.remove('ame-abierta'); dejar(); setTimeout(refrescarInicio, 300); }
  function pintar(){
    const c = $('veCaja'); if(!c) return;
    c.innerHTML = vista === 'carga' ? '<div class="ame-cargando">Cargando la partida…</div>' : vista === 'lista' ? htmlLista() : vista === 'ajustes' ? htmlAjustes() : vista === 'hoyo' ? htmlHoyo() : vista === 'resultado' ? htmlResultado() : htmlInfo();
  }
  const volverBtn = (act, txt) => '<button type="button" class="ame-volver" data-ve="' + act + '">‹ ' + (txt || 'Volver') + '</button>';
  const cab = (act, txt, extra) => '<div class="ame-cab">' + volverBtn(act, txt) + (extra || '') + '</div>';
  const op = (act, on, txt) => '<button type="button" class="ame-op' + (on ? ' on' : '') + '" data-ve="' + act + '">' + txt + '</button>';
  // Una pregunta con sus opciones: [valor, texto]
  function pregunta(titulo, k, opciones, nota){
    return (titulo ? '<div class="ame-ct ve-ct">' + titulo + '</div>' : '') + '<div class="' + (opciones.length === 3 ? 'ame-tres' : 'ame-dos') + '">'
      + opciones.map(o => op('pon:' + k + ':' + o[0], String(borrador[k]) === String(o[0]), o[1])).join('') + '</div>' + (nota ? '<div class="ame-nota">' + nota + '</div>' : '');
  }
  const tarjeta = (titulo, dentro) => '<div class="ame-card"><div class="ame-ct">' + titulo + '</div>' + dentro + '</div>';

  function htmlLista(){
    const items = lista.map(r => {
      const est = estado(r.p), res = M.calcular(est);
      let sub = 'Hoyo ' + hoyoNum(est, primerPendiente(r.p)) + ' de ' + est.n + ' · ' + r.p.jug.map(j => esc(j.nombre)).join(', ');
      if(r.p.cerrada){ const k = res.total.indexOf(Math.max(...res.total)); sub = 'Gana ' + esc(r.p.jug[k].nombre) + ' · ' + num(res.total[k]) + ' pts'; }
      const cod = esc(r.fila.code);
      return '<div class="ame-fila"><button type="button" class="ame-item" data-ve="abrir:' + cod + '"><span class="ame-item-t"><b>' + esc(diaDe(r.fila.createdAt)) + '</b><em>' + (r.p.cerrada ? 'Cerrada' : 'En juego') + '</em></span><span class="ame-item-s">' + sub + '</span></button>'
        + (pidoBorrar === r.fila.code ? '<div class="ame-borrar-q"><span>¿Borrar esta partida? No se puede deshacer.</span><div class="ame-dos"><button type="button" class="ame-op" data-ve="borrarNo">No</button><button type="button" class="ame-op ame-op-si" data-ve="borrarSi:' + cod + '">Sí, borrar</button></div></div>'
          : '<button type="button" class="ame-borrar" data-ve="borrar:' + cod + '">Borrar partida</button>') + '</div>';
    }).join('');
    return cab('cerrar') + '<div class="ame-etq">OTRAS FORMAS DE JUGAR</div><h1 class="ame-tit">Las Vegas</h1>'
      + (items || '<p class="ame-p ame-cen">Todavía no tienes partidas de Las Vegas.</p>')
      + '<button type="button" class="ame-rojo" data-ve="crear">Crear una partida</button><button type="button" class="ame-info" data-ve="info"><span>?</span>Cómo se juega</button>';
  }

  function selJugador(i){
    const mi = borrador.nombres[i];
    return '<label class="ame-lab" for="veJ' + i + '">Jugador ' + (i + 1) + '</label><select id="veJ' + i + '" class="ame-sel" data-cambia="j' + i + '"><option value="">Elige jugador</option>'
      + nombresGrupo().map(n => '<option value="' + esc(n) + '"' + (n === mi ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>';
  }
  function htmlAjustes(){
    const b = borrador, cuatro = Number(b.cuantosJug) === 4, idx = cuatro ? [0,1,2,3] : [0,1,2];
    const fijas = cuatro ? 'Fijas: jugadores 1 y 2 contra 3 y 4.' : 'El jugador 3 va solo todo el partido.';
    const notaPar = b.parejas === 'rotan' ? (cuatro ? 'Cada tercio del partido cambias de compañero.' : 'Cada tercio del partido va solo uno distinto.') : b.parejas === 'hoyo' ? (cuatro ? 'En cada hoyo elegís quién va con quién.' : 'En cada hoyo elegís quién va solo.') : fijas;
    let h = cab('alista') + '<div class="ame-etq">LAS VEGAS</div><h1 class="ame-tit">Nueva partida</h1><p class="ame-p">Las reglas vienen ya puestas. Cambia solo lo que quieras.</p>'
      + tarjeta('Campo', '<select class="ame-sel" data-cambia="campo">' + campos().map(c => '<option value="' + esc(c.id) + '"' + (c.id === b.campo ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>'
        + '<button type="button" class="ame-sec ame-ancho ve-buscar" data-ve="buscarCampo">🔍 Buscar otro campo</button>'
        + pregunta('', 'cuantos', [['18','18 hoyos'],['ida','9 · ida'],['vuelta','9 · vuelta']]) + (b.cuantos === '18' ? pregunta('¿Por qué hoyo salís?', 'salida', [[1,'Por el 1'],[10,'Por el 10']]) : ''))
      + tarjeta('Jugadores', pregunta('', 'cuantosJug', [[4,'4 · parejas'],[3,'3 · uno solo']], cuatro ? '' : 'El que va solo repite su golpe: un 5 cuenta 55.') + idx.map(selJugador).join(''))
      + tarjeta('Parejas', pregunta('', 'parejas', [['fijas','Fijas'],['rotan','Rotan'],['hoyo','Cada hoyo']], notaPar))
      + tarjeta('Hándicap', pregunta('', 'hcpModo', [['dif','Diferencia'],['completo','Completo'],['no','Sin']], b.hcpModo === 'dif' ? 'El más bajo juega sin golpes y los demás reciben la diferencia.' : b.hcpModo === 'completo' ? 'Cada uno recibe todos sus golpes.' : 'Se cuentan los golpes tal cual.'))
      + tarjeta('Reglas',
          pregunta('¿Cómo se unen los golpes?', 'cuenta', [['juntar','Juntar (45)'],['multiplicar','Multiplicar (20)']], b.cuenta === 'juntar' ? 'La clásica de Las Vegas.' : 'Variante «Montecarlo»: aquí no se da la vuelta.')
        + (b.cuenta === 'juntar' ? pregunta('Birdie: dar la vuelta al rival', 'giro', [[true,'Sí'],[false,'No']]) : '')
        + (b.cuenta === 'juntar' && b.giro ? pregunta('Si los dos equipos hacen birdie', 'anula', [[false,'Se giran los dos'],[true,'Se anulan']]) : '')
        + pregunta('Puntos dobles y triples', 'multi', [[true,'Sí'],[false,'No']], 'Dos birdies o un eagle: doble. Eagle y birdie: triple. Dos eagles: por cuatro.')
        + pregunta('Birdie y eagle cuentan', 'birdie', [['neto','Con hándicap'],['bruto','Solo de verdad']])
        + (b.cuenta === 'juntar' ? pregunta('Con 10 golpes o más, va delante', 'diez', [[true,'Sí'],[false,'No']], 'Un 4 y un 10 cuentan 104.') : '')
        + pregunta('Máximo por hoyo', 'tope', [[0,'Sin tope'],[2,'Par +2'],[3,'Par +3']])
        + pregunta('Si el hoyo se empata', 'arrastre', [[false,'Nada'],[true,'Se acumula']], b.arrastre ? 'El hoyo siguiente vale el doble (y así).' : 'Nadie suma puntos.')
        + pregunta('Premios extra (4 puntos)', 'conExtras', [[false,'No'],[true,'Sí']], 'Más cerca en un par 3, salvar desde el búnker y drive más largo en un par 5.'))
      + tarjeta('Valor de cada punto', '<div class="ame-valor"><button type="button" class="ame-mm" data-ve="menos" aria-label="Menos">−</button><b>' + (b.valor ? euros(b.valor) : 'Solo puntos') + '</b><button type="button" class="ame-mm" data-ve="mas" aria-label="Más">+</button></div>')
      + '<div class="ame-msg" role="alert">' + esc(b.msg) + '</div><button type="button" class="ame-rojo" data-ve="empezar">Crear la partida</button><p class="ame-nota ame-peq">La app solo hace la cuenta: no mueve dinero. No cuenta para el hándicap ni para la liga.</p>';
    return h;
  }

  function htmlHoyo(){
    const est = estado(), i = p.hoyo, par = est.par[i];
    const antes = M.calcular(Object.assign({}, est, { golpes: est.golpes.slice(0, i) }));
    const tocados = p.tocados[i], g = p.golpes[i] || p.jug.map(() => par), listo = tocados.every(Boolean), dis = p.cerrada ? ' disabled' : '';
    const r = M.puntosHoyo(est, i, g, antes.arrastre), n4 = p.jug.length === 4;
    const jugador = k => {
      const j = est.jug[k], rec = r.recibe[k], t = tocados[k];
      return '<div class="ame-jug"><div class="ame-jn"><b>' + esc(j.nombre) + '</b><span>' + (rec ? 'recibe ' + rec + (rec === 1 ? ' golpe' : ' golpes') + (t ? ' · neto ' + r.neto[k] : '') : 'sin golpes de ventaja') + '</span></div><div class="ame-step">'
        + '<button type="button" class="ame-mm" data-ve="g:' + k + ':-1" aria-label="Un golpe menos"' + dis + '>−</button><button type="button" class="ame-num' + (t ? ' ok' : '') + '" data-ve="g:' + k + ':0" aria-label="Golpes de ' + esc(j.nombre) + '"' + dis + '>' + g[k] + '</button><button type="button" class="ame-mm" data-ve="g:' + k + ':1" aria-label="Un golpe más"' + dis + '>+</button></div></div>';
    };
    const nombreEq = t => r.eq[t].map(k => esc(est.jug[k].nombre)).join(' y ');
    const equipo = t => '<div class="ame-card ame-hoyo"><div class="ve-eq"><span>' + (r.eq[t].length === 1 ? 'Va solo' : 'Pareja ' + 'AB'[t]) + '</span><b>' + (listo ? r.nums[t] : '–') + '</b></div>'
      + (listo && r.vuelta[t] ? '<div class="ve-giro">🔄 Le dan la vuelta</div>' : '') + r.eq[t].map(jugador).join('') + '</div>';
    let elegir = '';
    if(p.parejas === 'hoyo' && !p.cerrada){
      const act = n4 ? r.eq[0][1] : r.eq[1][0];
      elegir = '<div class="ame-card"><div class="ame-ct">' + (n4 ? '¿Quién va con ' + esc(est.jug[0].nombre) + '?' : '¿Quién va solo?') + '</div><div class="ame-tres">'
        + (n4 ? [1,2,3] : [0,1,2]).map(k => op('eleg:' + k, k === act, esc(est.jug[k].nombre))).join('') + '</div></div>';
    }
    const doble = (p.doble[i]) || 1;
    let extras = '';
    if(p.conExtras && !p.cerrada){
      const ex = p.extras[i] || {};
      const tipos = [['green','Más cerca de la bandera', par === 3], ['sandy','Salva desde el búnker', true], ['drive','Drive más largo', par === 5]].filter(x => x[2]);
      extras = '<div class="ame-card"><div class="ame-ct">Premios extra · toca quién</div>' + tipos.map(x => '<div class="ame-lab">' + x[1] + '</div><div class="ame-dos">' + p.jug.map((j, k) => op('ex:' + x[0] + ':' + k, ex[x[0]] === k, esc(j.nombre))).join('') + '</div>').join('') + '</div>';
    }
    let res = '';
    if(listo){
      const gana = r.a > 0 ? 0 : r.a < 0 ? 1 : -1;
      res = '<div class="ame-arr ve-res">' + (gana < 0 ? '<b>Empate</b>. Nadie suma' + (r.nuevoArrastre && i < est.n - 1 ? ': el siguiente hoyo vale más.' : '.') : '<b>' + nombreEq(gana) + '</b> ' + (r.eq[gana].length === 1 ? 'gana' : 'ganan') + ' <b>' + Math.abs(r.a) + ' puntos</b>' + (r.factor > 1 ? ' (×' + r.factor + ')' : '')) + '</div>';
    }
    const acum = est.jug.map((j, k) => '<div class="ame-pago"><span>' + esc(j.nombre) + '</span><b>' + num(antes.total[k] + (listo ? r.pts[k] : 0)) + '</b></div>').join('');
    const ultimo = i === est.n - 1;
    return cab('cerrar', 'Salir', '<span class="ame-prog">' + (i + 1) + ' de ' + est.n + '</span>') + '<div class="ame-etq">LAS VEGAS</div><h1 class="ame-tit">Hoyo ' + hoyoNum(est, i) + ' <small>· Par ' + par + '</small></h1>'
      + (p.cerrada ? '<div class="ame-cerrada">🔒 Partida cerrada. Ya no se pueden cambiar los golpes.</div>' : '')
      + (antes.arrastre ? '<div class="ame-arr">Empates acumulados: este hoyo vale <b>×' + (1 + antes.arrastre) + '</b></div>' : '')
      + elegir + equipo(0) + equipo(1) + res
      + (p.cerrada ? '' : '<div class="ame-card"><div class="ame-ct">¿Doblar este hoyo?</div><div class="ame-tres">' + op('dob:1', doble === 1, 'Normal') + op('dob:2', doble === 2, '×2') + op('dob:3', doble === 3, '×3') + '</div><div class="ame-nota">Acordadlo antes de jugar el hoyo.</div></div>')
      + extras
      + '<div class="ame-card"><div class="ame-ct">Puntos hasta ahora</div>' + acum + '</div>'
      + (listo ? '' : '<div class="ame-nota ame-cen">Toca el número de cada jugador para confirmar sus golpes.</div>')
      + (aviso ? '<div class="ame-msg" role="alert">' + esc(aviso) + '</div>' : '')
      + '<div class="ame-doble">' + (i > 0 ? '<button type="button" class="ame-sec" data-ve="ant">‹ Anterior</button>' : '<span></span>') + '<button type="button" class="ame-rojo ame-sig" data-ve="sig"' + (listo ? '' : ' disabled') + '>' + (ultimo ? 'Ver resultado' : 'Siguiente hoyo ›') + '</button></div>';
  }

  function htmlResultado(){
    const est = estado(), r = M.calcular(est), nombres = est.jug.map(j => j.nombre);
    const orden = nombres.map((n, k) => k).sort((a, b) => r.total[b] - r.total[a]);
    const tabla = orden.map((k, i) => '<div class="ame-rk"><span><b>' + (orden.findIndex(x => r.total[x] === r.total[k]) + 1) + '.º</b> ' + esc(nombres[k]) + '</span><b>' + num(r.total[k]) + ' pts</b></div>').join('');
    const pg = M.pagos(r.total, nombres, p.valor);
    const cuentas = !p.valor ? '' : tarjeta('Cuentas · ' + euros(p.valor) + ' por punto', pg.length ? pg.map(x => '<div class="ame-pago"><span>' + esc(x.de) + ' paga a ' + esc(x.a) + '</span><b>' + euros(x.euros) + '</b></div>').join('') : '<div class="ame-pago"><span>Empate: nadie paga nada.</span></div>');
    const corto = n => esc(String(n).split(' ')[0]);
    const detalle = r.hoyos.map((h, i) => '<tr><td>' + hoyoNum(est, i) + '</td><td>' + h.nums[0] + ' · ' + h.nums[1] + '</td><td>' + (h.a ? h.eq[h.a > 0 ? 0 : 1].map(k => corto(nombres[k])).join(' y ') + ' +' + Math.abs(h.a) : 'Empate') + '</td></tr>').join('');
    return cab('revisar', 'Revisar hoyos') + '<div class="ame-etq">AL TERMINAR</div><h1 class="ame-tit">Resultado</h1><div class="ame-card">' + tabla + '</div>' + cuentas
      + tarjeta('Hoyo a hoyo', '<table class="ame-tabla ve-tabla"><thead><tr><th>Hoyo</th><th>Números</th><th>Gana</th></tr></thead><tbody>' + detalle + '</tbody></table>')
      + '<p class="ame-nota ame-peq">La app solo hace la cuenta. No mueve dinero.</p>'
      + (p.cerrada ? '<div class="ame-cerrada">🔒 Partida cerrada' + (p.cerradaPor ? ' por ' + esc(p.cerradaPor) : '') + '.</div><button type="button" class="ame-rojo" data-ve="cerrar">Salir</button>'
        : (completa() ? '<button type="button" class="ame-rojo" data-ve="finalizar">Finalizar partida</button>' : '<p class="ame-nota ame-cen">Faltan hoyos por anotar.</p>') + '<button type="button" class="ame-sec ame-ancho" data-ve="cerrar">Salir</button>');
  }

  function htmlInfo(){
    const t = (titulo, texto) => tarjeta(titulo, '<p class="ame-p ame-sinm">' + texto + '</p>');
    return cab('infoVolver') + '<div class="ame-etq">LAS VEGAS</div><h1 class="ame-tit">Cómo se juega</h1>'
      + t('Lo básico', 'Dos parejas. Cada uno juega su bola. Los dos golpes de la pareja se ponen juntos, el menor delante: con un 4 y un 5 sale 45. Gana el número más bajo la diferencia: 45 contra 56 son 11 puntos.')
      + t('La vuelta (birdie)', 'Si una pareja hace birdie o mejor, el número de la otra se da la vuelta: 46 pasa a 64.')
      + t('Dobles y triples', 'Dos birdies de la misma pareja o un eagle: el hoyo vale doble. Eagle y birdie: triple. Dos eagles: por cuatro. Si las dos parejas lo consiguen, se multiplican.')
      + t('Diez o más', 'Ese número va delante: un 4 y un 10 cuentan 104.')
      + t('Tres jugadores', 'Uno va solo contra los otros dos y repite su golpe (5 = 55). Gana o pierde la diferencia con cada uno de los dos.')
      + t('Al terminar', 'Cada jugador suma los puntos de los equipos en los que ha estado. La app solo hace la cuenta.');
  }

  // ---------- Acciones ----------
  async function misPartidas(){
    const c = initSupabase(); if(!c) return [];
    const { data, error } = await c.from('rounds').select(COLS).eq('round_name', TAG).gte('created_at', new Date(Date.now() - 120 * 864e5).toISOString()).order('created_at', { ascending:false }).limit(60);
    return error || !data ? [] : data.map(deFila).filter(Boolean).filter(r => !r.p.borrada && r.p.jug.some(j => soyYo(j.nombre)));
  }
  async function abrir(){
    mostrar(); if(!grupo) cargarJugadores(); dejar(); vista = 'carga'; pintar(); subir();
    lista = await misPartidas().catch(() => []); vista = 'lista'; pintar(); subir();
  }
  async function abrirCodigo(code){
    mostrar(); dejar(); vista = 'carga'; pintar(); subir();
    const r = await traer(code).catch(() => null);
    if(!r) return abrir();
    entrarEn(r); aviso = ''; pintar(); subir();
  }
  function entrarEn(r){ fila = r.fila; p = r.p; p.hoyo = primerPendiente(p); vigilar(); vista = p.cerrada ? 'resultado' : 'hoyo'; }
  function nuevoBorrador(){
    const l = nombresGrupo(), mi = yo(), pri = l.includes(mi) ? mi : l[0] || '', otros = l.filter(n => n !== pri);
    return { campo:(campoDe('hato-verde') || {}).id, cuantos:'18', salida:1, cuantosJug:4, parejas:'fijas', hcpModo:'dif', cuenta:'juntar', giro:true, anula:false, multi:true, birdie:'neto', diez:true, tope:0, arrastre:false, conExtras:false, valor:0, nombres:[pri, otros[0] || '', otros[1] || '', otros[2] || ''], msg:'' };
  }
  async function empezar(){
    const b = borrador, total = Number(b.cuantosJug), nombres = b.nombres.slice(0, total);
    if(nombres.some(n => !n)){ b.msg = 'Elige los ' + (total === 4 ? 'cuatro' : 'tres') + ' jugadores.'; return pintar(); }
    if(new Set(nombres).size < total){ b.msg = 'Los jugadores tienen que ser distintos.'; return pintar(); }
    const c = initSupabase();
    if(!c){ b.msg = 'No hay conexión. Vuelve a probar.'; return pintar(); }
    const nh = b.cuantos === '18' ? 18 : 9;
    const elegido = campoDe(b.campo);
    const q = Object.assign({}, b, { campoDatos: elegido.externo ? elegido : null, salida: nh === 18 && Number(b.salida) === 10 ? 10 : 1, creador:yo(), jug:nombres.map(n => ({ nombre:n, hcp:hcpDe(n) })), golpes:new Array(nh).fill(null), tocados:Array.from({ length:nh }, () => nombres.map(() => false)), eleccion:{}, doble:{}, extras:{}, cerrada:false });
    b.msg = 'Creando la partida…'; pintar();
    try{
      const { data, error } = await c.from('rounds').insert({ code:genRoundCode(), course_id:null, course_name:campoDe(b.campo).name, round_name:TAG, scoring_type:'stableford', match_groups:aGrupos(q) }).select(COLS).single();
      if(error) throw error;
      entrarEn(deFila(data)); aviso = ''; pintar(); subir(); refrescarInicio();
    }catch(e){ console.error(e); b.msg = 'No se pudo crear. Revisa la conexión.'; pintar(); }
  }
  // Cambio en la partida: se aplica aquí y se manda a la base
  function hacer(fn){ fn(p); pintar(); enviar(fn); }
  function accion(a){
    const [k, x, y] = a.split(':');
    if(k === 'cerrar') return cerrar();
    if(k === 'info'){ volverA = vista; vista = 'info'; pintar(); return subir(); }
    if(k === 'infoVolver'){ vista = volverA; pintar(); return subir(); }
    if(k === 'alista') return abrir();
    if(k === 'crear'){ borrador = nuevoBorrador(); vista = 'ajustes'; pintar(); return subir(); }
    if(k === 'abrir') return abrirCodigo(x);
    if(k === 'borrar'){ pidoBorrar = x; return pintar(); }
    if(k === 'borrarNo'){ pidoBorrar = ''; return pintar(); }
    if(k === 'borrarSi'){
      pidoBorrar = ''; fila = { code:x, updatedAt:'' };
      return cambiar(q => { q.borrada = true; }).then(() => { fila = null; p = null; lista = lista.filter(r => r.fila.code !== x); pintar(); setTimeout(refrescarInicio, 300); });
    }
    if(k === 'pon'){ borrador[x] = y === 'true' ? true : y === 'false' ? false : /^\d+$/.test(y) && x !== 'cuantos' ? Number(y) : y; borrador.msg = ''; return pintar(); }
    if(k === 'menos' || k === 'mas'){ borrador.valor = Math.max(0, Math.round((borrador.valor + (k === 'mas' ? .05 : -.05)) * 100) / 100); return pintar(); }
    if(k === 'buscarCampo'){ // el mismo buscador que «Crear partida»
      if(window.acgolfCampos) window.acgolfCampos.elegir(curso => { borrador.campo = curso.id; borrador.msg = ''; pintar(); }, 'buscar');
      return;
    }
    if(k === 'empezar') return empezar();
    if(!p) return;
    if(k === 'revisar'){ p.hoyo = 0; vista = 'hoyo'; pintar(); return subir(); }
    if(k === 'ant'){ p.hoyo = Math.max(0, p.hoyo - 1); pintar(); return subir(); }
    if(k === 'sig'){
      if(!p.tocados[p.hoyo].every(Boolean)) return;
      if(p.hoyo < p.golpes.length - 1) p.hoyo++; else vista = 'resultado';
      pintar(); return subir();
    }
    if(p.cerrada) return;
    const i = p.hoyo;
    if(k === 'finalizar'){
      if(!completa()) return;
      p.cerradaPor = yo(); hacer(q => { if(q.cerrada) return false; q.cerrada = true; q.cerradaPor = yo(); }); subir(); return setTimeout(refrescarInicio, 1500);
    }
    if(k === 'g'){
      const par = estado().par[i];
      return hacer(q => {
        const g = (q.golpes[i] || q.jug.map(() => par)).slice(), t = q.tocados[i].slice();
        g[x] = Math.max(1, Math.min(15, g[x] + Number(y))); t[x] = true; q.golpes[i] = g; q.tocados[i] = t;
      });
    }
    if(k === 'eleg') return hacer(q => { q.eleccion[i] = Number(x); });
    if(k === 'dob') return hacer(q => { q.doble[i] = Number(x); });
    if(k === 'ex') return hacer(q => { const e = Object.assign({}, q.extras[i]); e[x] = e[x] === Number(y) ? -1 : Number(y); q.extras[i] = e; });
  }

  // ---------- Tarjeta en el Inicio ----------
  let nodos = [], refrescando = false;
  async function refrescarInicio(){
    const box = $('convHome');
    if(!box || !yo() || refrescando || typeof initSupabase !== 'function') return;
    refrescando = true;
    try{
      const vivas = (await misPartidas()).filter(r => !r.p.cerrada && new Date(r.fila.createdAt).getTime() > Date.now() - 2592e5);
      nodos.forEach(n => n.remove());
      nodos = vivas.map(r => {
        const est = estado(r.p), n = document.createElement('button');
        n.type = 'button'; n.className = 'og-card og-juego og-ame';
        n.dataset.fecha = String(r.fila.createdAt).slice(0, 10); n.dataset.hora = '00:00';
        n.innerHTML = '<span class="og-etq">Las Vegas · en juego</span><span class="og-tit">Hoyo ' + hoyoNum(est, primerPendiente(r.p)) + ' de ' + est.n + '</span><span class="og-sub">' + r.p.jug.map(j => esc(j.nombre)).join(' · ') + '</span><span class="og-btn">Entrar y jugar ›</span>';
        n.addEventListener('click', () => abrirCodigo(r.fila.code));
        return n;
      });
      nodos.slice().reverse().forEach(n => box.insertBefore(n, box.firstChild));
    }catch(e){ console.error('No se pudieron cargar las partidas de Las Vegas del Inicio', e); }
    refrescando = false;
  }
  function vigilarInicio(){
    setTimeout(refrescarInicio, 3500);
    setInterval(() => {
      if(document.hidden || (ov && !ov.hidden)) return;
      const box = $('convHome');
      if(nodos.length && box && !nodos.every(n => n.isConnected)) box.prepend(...nodos);
      refrescarInicio();
    }, 20000);
    document.addEventListener('visibilitychange', () => { if(!document.hidden) setTimeout(refrescarInicio, 500); });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilarInicio); else vigilarInicio();

  window.acgolfVegas = { abrir, abrirCodigo, cerrar, refrescarInicio,
    _ajustes: () => { mostrar(); borrador = nuevoBorrador(); vista = 'ajustes'; pintar(); },
    _probar: q => { mostrar(); fila = { id:0, code:'V3GAS1', updatedAt:'', createdAt:new Date().toISOString() }; p = Object.assign({ hoyo:0, cerrada:false, creador:'', eleccion:{}, doble:{}, extras:{} }, q); vista = q.verResultado ? 'resultado' : 'hoyo'; pintar(); } };
})();
