/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Control de partida del administrador (norma de Carlos, 10-dic-2026).
// Solo el administrador. Grupos → jugadores (RETIRAR) → tarjeta del jugador (apuntar golpes, abrir y cerrar tarjeta).
// Usa: retirar_jugador_admin (pasa el marcador solo a otro del grupo), apuntar_golpe_admin, abrir_tarjeta_admin, cerrar_tarjeta_admin.
(function(){
  'use strict';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const sb = () => initSupabase();
  const esAdmin = () => { const p = window.miPerfil || {}; return !!(p.es_admin || p.es_super); };
  const nombre = n => String(n || '').trim().replace(/\s+/g, ' ');
  const pantallaInicio = () => document.querySelector('.screen.active[data-screen="0"]');
  let lista = [];                 // partidas recientes del grupo, con o sin marcadores
  let ov = null, vista = { t: 'lista' }, datos = null, msg = '', hoyoSel = null, resumen = {};

  // ---------- datos ----------
  const total = r => (/-9v?$/.test(String(r && r.course_id || '')) ? 9 : 18);
  const grupos = r => (Array.isArray(r && r.match_groups) ? r.match_groups : []).map((g, i) => ({ g, i })).filter(x => x.g && Array.isArray(x.g.players) && x.g.players.length);
  async function cargarLista(){
    try {
      if(!window.miPerfilId || !esAdmin()) return;
      const { data, error } = await sb().from('rounds').select('code,round_name,course_id,course_name,match_groups,updated_at').order('updated_at', { ascending: false }).limit(30);
      if(error || !Array.isArray(data)) return;
      const limite = Date.now() - 2 * 86400000, out = [];   // Carlos 10-dic: salen las partidas de los últimos 2 días y se quitan solas (ya estarán cerradas)
      for(const r of data){
        if(!r.course_id || new Date(r.updated_at).getTime() < limite || !grupos(r).length) continue;
        const sin = await sinMarcadores(r.code);
        if(sin && !grupos(r).some(({ g }) => g.players.some((_, k) => hechos(g, k, total(r))))) continue;   // sin marcadores: solo si tiene algún golpe (Carlos, 26-dic)
        out.push(Object.assign(r, { sin }));
      }
      lista = out;
    } catch(e){}
  }
  async function sinMarcadores(code){
    const M = window.acgolfModoMarcador; if(!M) return false;
    await M.cargar(code); return !M.con(code);
  }
  // Entrada desde Cuenta → Administrador (Carlos, 10-dic-2026 19:16): busca la partida de liga más reciente y abre su control
  function aviso(t){
    let a = document.getElementById('cpAviso'); if(!a){ a = document.createElement('div'); a.id = 'cpAviso'; document.body.appendChild(a); }
    a.textContent = t; a.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('on'), 4500);
  }
  const quien = r => grupos(r).reduce((t, x) => t + x.g.players.length, 0);
  async function resumenes(){
    resumen = {};
    try {
      const codes = lista.map(r => r.code);
      const [va, en] = await Promise.all([sb().from('tarjetas_validadas').select('round_code,grupo,jugador_idx').in('round_code', codes), sb().from('entregas').select('round_code,grupo,jugador_idx').in('round_code', codes)]);
      const set = {}; [].concat(va.data || [], en.data || []).forEach(x => { (set[x.round_code] = set[x.round_code] || new Set()).add(x.grupo + ':' + x.jugador_idx); });
      lista.forEach(r => { const ok = new Set(); grupos(r).forEach(({ g, i }) => g.players.forEach((_, k) => { if(set[r.code] && set[r.code].has(i + ':' + k)) ok.add(i + ':' + k); })); resumen[r.code] = ok.size; });
    } catch(e){}
  }
  const diaTxt = f => { const d = new Date(f), h = new Date(), ayer = new Date(Date.now() - 86400000); const m = x => x.getFullYear() * 400 + x.getMonth() * 32 + x.getDate(); return m(d) === m(h) ? 'Hoy' : m(d) === m(ayer) ? 'Ayer' : ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]; };
  function pintarPartidas(){
    asegurar(); vista = { t: 'partidas' };
    ov.innerHTML = cabecera('Volver') + '<h1>CONTROL DE PARTIDA</h1><p class="cp-sub">Las partidas de los últimos 2 días. Después se quitan solas.</p>'
      + lista.map((r, i) => { const n = quien(r), c = resumen[r.code] || 0, fin = n > 0 && c >= n;
        return '<button type="button" class="cp-card" data-cp="partida" data-i="' + i + '"><div class="cp-gr"><b>' + esc(r.round_name || 'Partida') + '</b><span class="cp-tag' + (fin ? ' cp-fin' : '') + '">' + (fin ? 'TERMINADA' : diaTxt(r.updated_at).toUpperCase()) + '</span></div>'
          + '<small>' + (r.course_name ? esc(r.course_name) + ' · ' : '') + grupos(r).length + (grupos(r).length === 1 ? ' grupo' : ' grupos') + ' · ' + n + (n === 1 ? ' jugador' : ' jugadores') + '</small>'
          + '<small>' + (fin ? 'Todas las tarjetas cerradas' : c + ' de ' + n + ' tarjetas cerradas') + '</small>' + (r.sin ? '<span class="cp-sin">Sin marcadores</span>' : '') + '</button>'; }).join('');
    ov.hidden = false;
  }
  async function entrar(){
    if(!esAdmin()) return;
    await cargarLista();
    if(!lista.length) return aviso('Ahora no hay ninguna partida de los últimos 2 días.');
    await resumenes(); datos = null; pintarPartidas();
  }
  async function cargarPartida(code){
    const q = (t, cols) => sb().from(t).select(cols).eq('round_code', code);
    const [r, mk, ma, va, en] = await Promise.all([
      sb().from('rounds').select('code,round_name,course_id,course_name,match_groups,updated_at').eq('code', code).maybeSingle(),
      q('marcas', 'grupo,jugador_idx,hoyo,golpes'), q('marcadores', 'grupo,jugador_idx,marcador_idx'),
      q('tarjetas_validadas', 'grupo,jugador_idx'), q('entregas', 'grupo,jugador_idx,tipo')]);
    if(r.error || !r.data) throw new Error('No se pudo cargar la partida. Revisa la cobertura.');
    datos = { sin: await sinMarcadores(code), r: r.data, marcas: mk.data || [], marcadores: ma.data || [], validadas: va.data || [], entregas: en.data || [] };
  }
  const cerrada = (gi, idx) => !!datos && (datos.validadas.some(x => +x.grupo === +gi && +x.jugador_idx === +idx) || datos.entregas.some(x => +x.grupo === +gi && +x.jugador_idx === +idx));
  const propio = (g, idx, h) => { const v = g && g.scores && g.scores[idx] && g.scores[idx][h]; const n = parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10); return isNaN(n) ? null : n; };
  const deMarcador = (gi, idx, h) => { const m = datos.marcas.find(x => +x.grupo === +gi && +x.jugador_idx === +idx && +x.hoyo === +h); return m ? +m.golpes : null; };
  const hechos = (g, idx, n) => { let c = 0; for(let h = 1; h <= n; h++) if(propio(g, idx, h) != null) c++; return c; };
  const aQuienMarca = (gi, idx) => { if(datos.sin) return null; const g = (datos.r.match_groups || [])[gi] || {}; const l = datos.marcadores.filter(x => +x.grupo === +gi && +x.marcador_idx === +idx).map(x => (g.players || [])[x.jugador_idx]).filter(Boolean).map(nombre); return l.length ? l.join(' y ') : null; };   // puede marcar a dos (jugador sin móvil)

  // ---------- pantallas ----------
  function asegurar(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.id = 'cpOv'; ov.hidden = true; document.body.appendChild(ov);
    return ov;
  }
  function cabecera(atras, etq){ return '<div class="cp-top"><button type="button" class="cp-atras" data-cp="atras">‹ ' + esc(atras) + '</button><span class="cp-tag">SOLO ADMINISTRADOR</span></div>'; }
  function pintar(){
    asegurar(); if(!datos) return;
    const r = datos.r, n = total(r), yo = nombre(window.miPerfil && window.miPerfil.player_name);
    let h = '';
    if(vista.t === 'lista'){
      h = cabecera('Volver') + '<h1>CONTROL DE PARTIDA</h1><p class="cp-sub">' + esc(r.round_name || 'Partida') + (r.course_name ? ' · ' + esc(r.course_name) : '') + '</p>'
        + grupos(r).map(({ g, i }) => '<button type="button" class="cp-card' + (g.players.some(p => nombre(p) === yo) ? ' mio' : '') + '" data-cp="grupo" data-g="' + i + '"><div class="cp-gr"><b>Grupo ' + (i + 1) + (g.time ? ' · ' + esc(g.time) : '') + '</b><span class="cp-tag">' + g.players.length + (g.players.length === 1 ? ' JUGADOR' : ' JUGADORES') + '</span></div><small>' + g.players.map(p => esc(nombre(p))).join(', ') + '</small></button>').join('');
    } else {
      const gi = vista.g, g = (r.match_groups || [])[gi];
      if(!g){ vista = { t: 'lista' }; return pintar(); }
      if(vista.t === 'grupo'){
        h = cabecera('Grupos') + '<h1>GRUPO ' + (gi + 1) + (g.time ? ' · ' + esc(g.time) : '') + '</h1><p class="cp-sub">Toca a un jugador para ver su tarjeta</p>'
          + g.players.map((p, i) => { const mk = aQuienMarca(gi, i), hc = hechos(g, i, n);
            return '<div class="cp-fila' + (nombre(p) === yo ? ' mio' : '') + '" role="button" tabindex="0" data-cp="tarjeta" data-i="' + i + '"><div><b>' + esc(nombre(p)) + '</b><small>' + (mk ? 'Marca a ' + esc(mk) + ' · ' : '') + (cerrada(gi, i) ? 'tarjeta cerrada' : (hc ? 'va por el hoyo ' + hc : 'sin golpes')) + '</small></div>' + (datos.sin ? '' : '<button type="button" class="cp-rojo" data-cp="retirar" data-i="' + i + '">RETIRAR</button>') + '</div>'; }).join('')
          + '<div class="cp-alerta">' + (datos.sin ? 'Partida sin marcadores: puedes apuntar y corregir golpes. Aquí no se puede retirar a nadie.' : 'Al retirar a un jugador, el marcador pasa solo a otro del grupo. Los demás grupos no cambian.') + '</div>' + (msg ? '<p class="cp-msg">' + esc(msg) + '</p>' : '');
      } else {
        const i = vista.i, p = g.players[i]; if(p == null){ vista = { t: 'grupo', g: gi }; return pintar(); }
        const cer = cerrada(gi, i), mk = aQuienMarca(gi, i);
        let tope = 0; for(let q = 0; q < g.players.length; q++) for(let k = 1; k <= n; k++) if(propio(g, q, k) != null && k > tope) tope = k;
        const faltan = []; for(let k = 1; k <= tope; k++) if(propio(g, i, k) == null) faltan.push(k);   // solo los hoyos que ya se han jugado en el grupo
        const completa = hechos(g, i, n) === n;
        const celdas = Array.from({ length: n }, (_, k) => { const hh = k + 1, v = propio(g, i, hh), m = datos.marcas.some(x => +x.grupo === +gi && +x.jugador_idx === +i) ? deMarcador(gi, i, hh) : v;
          const cl = (hoyoSel === hh ? ' sel' : '') + (v == null && hh <= tope ? ' vacio' : '') + (v != null && m != null && m !== v ? ' dif' : '');
          return '<button type="button" class="' + cl.trim() + '" data-cp="hoyo" data-h="' + hh + '"' + (cer ? ' disabled' : '') + '><i>' + hh + '</i>' + (v == null ? '–' : v) + '</button>'; }).join('');
        h = cabecera('Grupo ' + (gi + 1)) + '<h1>TARJETA DE ' + esc(nombre(p)).toUpperCase() + '</h1><p class="cp-sub">Grupo ' + (gi + 1) + (mk ? ' · Marca a ' + esc(mk) : '') + '</p>'
          + '<div class="cp-card" style="cursor:default"><b>Hoyos 1 a ' + n + '</b><div class="cp-hoyos"' + (n > 9 ? ' style="grid-template-columns:repeat(9,1fr)"' : '') + '>' + celdas + '</div></div>'
          + (faltan.length && !cer ? '<div class="cp-alerta">Faltan ' + (faltan.length === 1 ? 'el hoyo ' + faltan[0] : 'los hoyos ' + faltan.join(', ')) + '. Toca un hoyo para apuntar el golpe.</div>' : '')
          + (hoyoSel && !cer ? '<div class="cp-teclas">' + Array.from({ length: 10 }, (_, k) => '<button type="button" data-cp="golpe" data-v="' + (k + 1) + '">' + (k + 1) + '</button>').join('') + '<button type="button" class="quitar" data-cp="golpe" data-v="">QUITAR EL GOLPE DEL HOYO ' + hoyoSel + '</button></div>' : '')
          + (cer ? '<div class="cp-card" style="cursor:default;margin-top:14px"><b>Tarjeta cerrada</b><small>Entregada. Para cambiarla hay que abrirla.</small></div><button type="button" class="cp-rj" data-cp="abrir">ABRIR TARJETA</button>'
                 : (completa ? '<div class="cp-alerta cp-ok">Tarjeta completa.</div>' : '') + '<button type="button" class="cp-oro" data-cp="cerrar">CERRAR TARJETA</button>')
          + (msg ? '<p class="cp-msg">' + esc(msg) + '</p>' : '');
      }
    }
    ov.innerHTML = h; ov.hidden = false;
  }
  const errTxt = e => { const m = String((e && e.message) || e || ''); if(/Ya entregaste/.test(m)) return 'Esa tarjeta ya está cerrada. Ábrela primero y después podrás retirarlo.'; if(/cerrada: ábrela/.test(m)) return 'La tarjeta está cerrada: ábrela primero.'; if(/ya no se puede modificar/.test(m)) return 'La partida está cerrada y ya no se puede cambiar.'; return m || 'No se pudo. Revisa la cobertura.'; };
  async function refrescar(){ try { await cargarPartida(datos.r.code); } catch(e){ msg = errTxt(e); } pintar(); }
  async function abrir(code){
    try { await cargarPartida(code); } catch(e){ alert(errTxt(e)); return; }
    vista = { t: 'lista' }; msg = ''; hoyoSel = null; pintar();
  }

  // ---------- acciones ----------
  document.addEventListener('click', async ev => {
    const b = ev.target.closest && ev.target.closest('#cpOv [data-cp]'); if(!b) return;
    if(vista.t === 'partidas'){
      if(b.dataset.cp === 'atras'){ ov.hidden = true; vista = { t: 'lista' }; return; }
      if(b.dataset.cp === 'partida'){ const r = lista[+b.dataset.i]; if(r) await abrir(r.code); }
      return;
    }
    if(!datos) return;
    const a = b.dataset.cp, code = datos.r.code; msg = '';
    if(a === 'atras'){ hoyoSel = null; vista = vista.t === 'tarjeta' ? { t: 'grupo', g: vista.g } : vista.t === 'grupo' ? { t: 'lista' } : null; if(!vista){ if(lista.length){ await resumenes(); datos = null; return pintarPartidas(); } ov.hidden = true; vista = { t: 'lista' }; cargarLista(); return; } return pintar(); }
    if(a === 'grupo'){ vista = { t: 'grupo', g: +b.dataset.g }; return pintar(); }
    if(a === 'tarjeta'){ if(ev.target.closest('[data-cp="retirar"]')) return; hoyoSel = null; vista = { t: 'tarjeta', g: vista.g, i: +b.dataset.i }; return pintar(); }
    if(a === 'hoyo'){ hoyoSel = +b.dataset.h === hoyoSel ? null : +b.dataset.h; return pintar(); }
    const gi = vista.g, g = datos.r.match_groups[gi];
    if(a === 'retirar'){
      ev.stopPropagation(); const i = +b.dataset.i, nom = nombre(g.players[i]);
      if(!await window.acgolfConfirmar('¿Retirar a ' + nom + ' de la partida?\n\nNo se guarda nada suyo. El marcador pasa solo a otro jugador del grupo. Los demás grupos no cambian.')) return;
      b.disabled = true;
      const { error } = await sb().rpc('retirar_jugador_admin', { p_code: code, p_grupo: gi, p_idx: i });
      if(error) msg = errTxt(error);
      await refrescar(); if(window.acgolfMarcadorRecargar) try { window.acgolfMarcadorRecargar(); } catch(e){}
      return;
    }
    if(a === 'golpe'){
      const v = b.dataset.v === '' ? null : +b.dataset.v;
      const { error } = await sb().rpc('apuntar_golpe_admin', { p_code: code, p_grupo: gi, p_idx: vista.i, p_hoyo: hoyoSel, p_golpes: v });
      if(error) msg = errTxt(error); else hoyoSel = null;
      return refrescar();
    }
    if(a === 'abrir'){
      const nom = nombre(g.players[vista.i]);
      if(!await window.acgolfConfirmar('¿Abrir la tarjeta de ' + nom + '?\n\nPodrás corregir sus golpes. Después hay que volver a cerrarla.')) return;
      const { error } = await sb().rpc('abrir_tarjeta_admin', { p_code: code, p_grupo: gi, p_idx: vista.i });
      if(error) msg = errTxt(error);
      return refrescar();
    }
    if(a === 'cerrar'){
      const nom = nombre(g.players[vista.i]);
      if(!await window.acgolfConfirmar('¿Cerrar la tarjeta de ' + nom + '?\n\nQueda dada por válida y anotado que la cerraste tú. Ya no se podrá cambiar.')) return;
      const { error } = await sb().rpc('cerrar_tarjeta_admin', { p_code: code, p_grupo: gi, p_idx: vista.i });
      if(error) msg = errTxt(error);
      return refrescar();
    }
  });
  window.acgolfControlPartida = { abrir, entrar, recargar: cargarLista, _estado: () => ({ lista, vista }) };
  setTimeout(cargarLista, 4200);
})();
