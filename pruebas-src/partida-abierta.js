/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
/* La partida no depende del administrador (Carlos, 26-dic-2026). Publicado el 26-dic-2026.
   1) «Ya hay una partida de hoy»: si al crear una partida ya hay otra hoy en ese campo (del grupo) con alguno
      de los mismos jugadores, se ofrece añadir a esa a los que falten, en vez de crear otra.
   2) «Añadir jugador»: cualquiera de la partida apunta al que llega tarde, sin borrar ningún golpe.
      (De momento solo en partidas sin marcadores.)
   3) Quien lleva 3 hoyos sin ningún golpe: se pregunta al grupo y, si no ha venido, se quita (quitar_sin_golpes). */
(function(){
  'use strict';
  if(typeof joinSharedRound !== 'function' || typeof findUnfinishedRoundForCourse !== 'function') return;

  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  const igual = n => String(n || '').trim().toLowerCase();
  const nombresDe = mg => (mg || []).reduce((a, g) => a.concat((g && g.players) || []), []).filter(Boolean);
  const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];

  function ventana(titulo, cuerpo, botones){
    document.querySelectorAll('.pa-ov').forEach(e => e.remove());
    const ov = document.createElement('div'); ov.className = 'cf-ov pa-ov'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = '<div class="cf-card"><h2 class="cf-t">' + esc(titulo) + '</h2>' + cuerpo
      + '<div class="cf-bot">' + botones.map((b, i) => '<button type="button" class="' + b[1] + '" data-b="' + i + '">' + esc(b[0]) + '</button>').join('') + '</div></div>';
    ov.querySelectorAll('[data-b]').forEach(el => el.onclick = () => botones[+el.dataset.b][2](ov));
    document.body.appendChild(ov);
    return ov;
  }

  // ---------- Apuntar jugadores a la partida abierta ----------
  async function anadir(nuevos){          // [{ nombre, hcp }]
    const client = initSupabase(); if(!client || !currentRoundId) return false;
    const id = currentRoundId;
    if(!(await sinMarcadores(currentRoundCode))) return anadirConMarcadores(client, nuevos);
    if(typeof gpSubir === 'function') await gpSubir();                 // primero suben los golpes de este móvil
    const { data, error } = await client.from('rounds').select('match_groups').eq('id', id).single();
    if(error || !data || id !== currentRoundId) return false;
    const mg = normalizeMatchGroups(data.match_groups);
    const tocados = new Set();
    let destino = activeGroup;
    for(const n of nuevos){
      if(nombresDe(mg).some(x => igual(x) === igual(n.nombre))) continue;
      const cabe = g => g.players.length > 0 && g.players.length < 4 && !g.modo;
      let gi = mg[activeGroup] && cabe(mg[activeGroup]) ? activeGroup : mg.findIndex(cabe);
      if(gi < 0){                                                       // todos llenos: grupo nuevo de la misma partida
        gi = mg.findIndex(g => !g.players.length);
        if(gi < 0) return false;
        const ult = mg.filter(g => g.players.length).pop() || {};
        mg[gi] = { players: [], handicaps: [], scores: {} };
        if(ult.hoyoSalida) mg[gi].hoyoSalida = ult.hoyoSalida;
      }
      const g = mg[gi];
      while(g.handicaps.length < g.players.length) g.handicaps.push(0);
      g.players.push(n.nombre); g.handicaps.push(Number(n.hcp) || 0);
      tocados.add(gi); destino = gi;
    }
    for(const gi of tocados){
      const r = await client.rpc('save_round_group', { p_id: id, p_group: gi, p_players: mg[gi].players, p_handicaps: mg[gi].handicaps, p_scores: null });
      if(r.error || r.data === false) return false;
    }
    await recargar(destino);
    return true;
  }
  // Con marcadores lo hace la base: entra en el círculo de marcadores sin borrar nada
  async function anadirConMarcadores(client, nuevos){
    const gi = activeGroup;
    if(typeof gpSubir === 'function') await gpSubir();
    for(const n of nuevos){
      const r = await client.rpc('anadir_jugador_marcadores', { p_code: currentRoundCode, p_grupo: +gi, p_nombre: n.nombre, p_hcp: Number(n.hcp) || 0 });
      if(r.error) throw new Error(r.error.message);
    }
    await recargar(gi);
    if(window.acgolfMarcadorRecargar) await window.acgolfMarcadorRecargar();
    return true;
  }
  // Vuelve a leer la partida entera y se queda en el mismo hoyo
  async function recargar(grupo){
    const h = currentHole;
    await joinSharedRound(currentRoundCode);
    if(grupo && typeof switchGroup === 'function') switchGroup(grupo);
    currentHole = h;
    if(typeof window.renderHoleView === 'function') window.renderHoleView();
  }

  // ---------- Quitar a quien no ha venido ----------
  const HOYOS = 3;   // con 3 hoyos apuntados por los demás y ninguno suyo, se pregunta
  const tiene = (g, i) => Object.values((g.scores || {})[i] || {}).filter(v => v !== '' && v != null).length;
  async function preguntar(){
    const code = currentRoundCode, gi = activeGroup, g = matchGroups[gi];
    if(!code || !currentRoundId || !g || g.modo || g.players.length < 2 || document.querySelector('.cf-ov')) return;
    const max = Math.max.apply(null, g.players.map((n, i) => tiene(g, i)));
    const total = (selectedCourse && selectedCourse.par && selectedCourse.par.length) || 18;
    if(max < HOYOS || max >= total) return;     // solo mientras se juega, nunca al repasar una partida acabada
    const vistos = 'acgolfJuega:' + code + ':';
    const falta = g.players.find((n, i) => tiene(g, i) === 0 && !localStorage.getItem(vistos + n));
    if(!falta || !(await sinMarcadores(code)) || document.querySelector('.cf-ov') || code !== currentRoundCode) return;
    ventana('¿' + falta + ' está jugando?', '<p class="cf-p">Van ' + max + ' hoyos y no tiene ningún golpe apuntado.</p><p class="cf-p pa-aviso" role="alert"></p>', [
      ['Sí, está jugando', 'cf-si', ov => { try { localStorage.setItem(vistos + falta, '1'); } catch(e){} ov.remove(); }],
      ['No ha venido: quitarlo', 'cf-no', async ov => {
        ov.querySelectorAll('button').forEach(b => b.disabled = true);
        let r = null;
        try { if(typeof gpSubir === 'function') await gpSubir(); r = await initSupabase().rpc('quitar_sin_golpes', { p_code: code, p_group: gi, p_nombre: falta }); }
        catch(e){ r = { error: e }; }
        if(r && !r.error && r.data !== false){ ov.remove(); await recargar(gi); return; }
        ov.querySelectorAll('button').forEach(b => b.disabled = false);
        ov.querySelector('.pa-aviso').textContent = 'No se pudo quitar. Revisa la cobertura y vuelve a probar.';
      }],
    ]);
  }
  const hcpDe = (mapa, n) => {
    if(mapa && mapa[n] != null) return Number(mapa[n]);
    const h = typeof FAVORITE_HANDICAPS !== 'undefined' ? Number(FAVORITE_HANDICAPS[n]) : NaN;
    return isNaN(h) ? 0 : h;
  };
  const hcps = async () => { try { return await fetchCurrentHandicaps(); } catch(e){ return null; } };

  async function elegir(){
    const mapa = await hcps();
    const dentro = nombresDe(matchGroups).map(igual);
    const libres = (typeof FAVORITE_PLAYERS !== 'undefined' ? FAVORITE_PLAYERS.slice() : [])
      .filter(n => dentro.indexOf(igual(n)) < 0).sort((a, b) => a.localeCompare(b, 'es'));
    const poner = async (ov, n, hcp) => {
      const aviso = ov.querySelector('.pa-aviso');
      ov.querySelectorAll('button').forEach(b => b.disabled = true);
      let ok = false, por = ''; try { ok = await anadir([{ nombre: n, hcp: hcp }]); } catch(e){ console.error(e); por = e && e.message; }
      if(ok){ ov.remove(); return; }
      ov.querySelectorAll('button').forEach(b => b.disabled = false);
      aviso.textContent = por && !/fetch|network|load failed/i.test(por) ? por : 'No se pudo añadir. Revisa la cobertura y vuelve a probar.';
    };
    const liga = /^[A-Z0-9]{6}J\d+$/.test(currentRoundCode || '') && !(await sinMarcadores(currentRoundCode));
    const cuerpo = '<p class="cf-p">Se apunta a esta partida. No se borra ningún golpe.</p>'
      + '<div class="pa-lista">' + libres.map(n => '<button type="button" class="pa-fila" data-n="' + esc(n) + '"><span>' + esc(n) + '</span><b>Añadir</b></button>').join('') + '</div>'
      + (liga ? '' : '<div class="pa-inv"><label for="paNom">Invitado</label><input id="paNom" type="text" autocomplete="off" placeholder="Nombre y apellido">'
      + '<input id="paHcp" type="text" inputmode="decimal" placeholder="Hándicap" aria-label="Hándicap del invitado">'
      + '<button type="button" class="pa-fila" id="paInv"><span>Añadir invitado</span></button></div>') + '<p class="cf-p pa-aviso" role="alert"></p>';
    const ov = ventana('Añadir jugador', cuerpo, [['Cerrar', 'cf-no', o => o.remove()]]);
    ov.querySelectorAll('.pa-fila[data-n]').forEach(b => b.onclick = () => poner(ov, b.dataset.n, hcpDe(mapa, b.dataset.n)));
    const inv = ov.querySelector('#paInv'); if(inv) inv.onclick = () => {
      const n = ov.querySelector('#paNom').value.trim().replace(/\s+/g, ' ').slice(0, 40);
      const t = ov.querySelector('#paHcp').value.trim().replace(',', '.');
      const h = t === '' ? NaN : Number(t);
      const aviso = ov.querySelector('.pa-aviso');
      if(!n){ aviso.textContent = 'Escribe el nombre del invitado.'; return; }
      if(!(h >= 0 && h <= 54)){ aviso.textContent = 'Escribe su hándicap: un número entre 0 y 54.'; return; }
      if(dentro.indexOf(igual(n)) >= 0){ aviso.textContent = 'Ese jugador ya está en la partida.'; return; }
      poner(ov, n, h);
    };
  }

  // ---------- Botón «Añadir jugador» en la pantalla de apuntar ----------
  async function sinMarcadores(code){
    const m = window.acgolfModoMarcador;
    if(!m) return true;
    try { await m.cargar(code); } catch(e){}
    return !m.con(code);
  }
  async function boton(){
    const wrap = document.getElementById('hvPlayers'); if(!wrap) return;
    const code = typeof currentRoundCode !== 'undefined' ? currentRoundCode : null;
    const g = matchGroups[activeGroup];
    let vale = !!code && !!currentRoundId && g && g.players.length && !g.modo && !/ryder|americana|vegas|cartas|scramble/i.test(roundName || '');
    if(vale && !(await sinMarcadores(code))){   // con marcadores: solo alguien del grupo, y si caben (máximo 4)
      const yo = window.miPerfil && window.miPerfil.player_name;
      vale = g.players.length < 4 && g.players.indexOf(yo) >= 0;
    }
    let b = document.getElementById('paBtn');
    if(!vale){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement('button'); b.type = 'button'; b.id = 'paBtn'; b.textContent = '＋ Añadir jugador'; b.onclick = elegir; }
    if(b.previousElementSibling !== wrap) wrap.insertAdjacentElement('afterend', b);
  }
  if(typeof window.renderHoleView === 'function'){
    const orig = window.renderHoleView;
    window.renderHoleView = function(){ const r = orig.apply(this, arguments); boton().then(preguntar).catch(e => console.error(e)); return r; };
  }

  // ---------- «Ya hay una partida de hoy» ----------
  async function partidaDeHoy(courseId){
    const client = initSupabase(); if(!client || !courseId || navigator.onLine === false) return null;
    const mios = nombresDe(matchGroups).map(igual); if(!mios.length) return null;
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const manana = new Date(hoy.getTime() + 24 * 3600 * 1000);
    try {
      const { data } = await client.from('rounds').select('code, course_id, course_name, round_name, match_groups, created_at')
        .eq('course_id', courseId).gte('created_at', hoy.toISOString()).lt('created_at', manana.toISOString())
        .order('created_at', { ascending: false }).limit(20);
      const con = (data || []).filter(r => !isRoundFinished(r.match_groups) && !/ryder|americana|vegas|cartas|scramble/i.test(r.round_name || ''))
        .map(r => ({ r: r, n: nombresDe(r.match_groups).filter(x => mios.indexOf(igual(x)) >= 0).length }))
        .filter(x => x.n > 0).sort((a, b) => b.n - a.n);
      return con.length ? Object.assign({ deHoy: true }, con[0].r) : null;
    } catch(e){ return null; }
  }
  const buscarOriginal = findUnfinishedRoundForCourse;
  window.findUnfinishedRoundForCourse = async function(courseId){
    return (await partidaDeHoy(courseId)) || buscarOriginal.apply(this, arguments);
  };

  const avisarOriginal = showDuplicateRoundWarning;
  window.showDuplicateRoundWarning = function(round){
    if(!round || !round.deHoy) return avisarOriginal.apply(this, arguments);
    const estan = nombresDe(round.match_groups);
    const faltan = [];
    matchGroups.forEach(g => (g.players || []).forEach((n, i) => {
      if(n && !estan.some(x => igual(x) === igual(n))) faltan.push({ nombre: n, hcp: (g.handicaps || [])[i] });
    }));
    const g0 = (round.match_groups || []).find(g => g.players && g.players.length) || {};
    const hora = g0.time || new Date(round.created_at).toLocaleTimeString('es-ES', { hour:'2-digit', minute:'2-digit' });
    const texto = 'A las ' + hora + ' en ' + (round.course_name || 'este campo') + ', con ' + lista(estan) + '.'
      + (faltan.length ? ' Falta ' + lista(faltan.map(f => f.nombre)) + '.' : '');
    ventana('Ya hay una partida de hoy', '<p class="cf-p">' + esc(texto) + '</p>', [
      [faltan.length ? 'Añadir a esa partida' : 'Entrar en esa partida', 'cf-si', async ov => {
        ov.remove();
        window.acgolfPartidoDesde = null; window.acgolfMarcadorPendiente = null;
        const res = await joinSharedRound(round.code);
        if(!res.ok){ alert(res.msg); return; }
        goTo(3);
        if(faltan.length){
          let ok = false; if(await sinMarcadores(round.code)){ try { ok = await anadir(faltan); } catch(e){ console.error(e); } }
          if(!ok) alert('Has entrado en la partida, pero no se pudo añadir a ' + lista(faltan.map(f => f.nombre)) + '.');
        }
      }],
      ['Es otra partida distinta', 'cf-no', ov => { ov.remove(); startNewRoundNow(); }],
      ['Cancelar', 'cf-no', ov => ov.remove()],
    ]);
  };
})();
