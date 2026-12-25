/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Una sola partida por convocatoria (norma de Carlos, 13-dic-2026) ---
// Crear partidas es libre, pero una misma convocatoria organizada (con sus jugadores y grupos) solo puede dar UNA partida.
// Si varios móviles pulsan «Crear partida» a la vez (el 13-dic salieron 5), la base de datos deja pasar a uno
// (`crear_partida_de_convocatoria`) y a los demás les devuelve esa misma partida: entran en ella con un aviso.
// Mientras se crea sale «Creando la partida…» encima de todo, así que un segundo toque no puede crear otra.
// Si la función aún no está en la base (por ejemplo en la real), todo sigue como antes.
(function(){
  if(typeof createSharedRound !== 'function' || typeof joinSharedRound !== 'function') return;
  const FUNCION = 'crear_partida_de_convocatoria';

  // --- «Creando la partida…» (tapa la pantalla para que no haya un segundo toque) ---
  function estilo(){
    if(document.getElementById('puEstilo')) return;
    const st = document.createElement('style'); st.id = 'puEstilo';
    st.textContent = '#puCreando{position:fixed;inset:0;z-index:99999;background:rgba(17,19,22,.88);display:flex;align-items:center;justify-content:center;padding:24px}'
      + '#puCreando .pu-caja{background:#1B1E22;border:1px solid rgba(198,242,78,.55);border-radius:20px;padding:22px 26px;text-align:center;color:#F2F4F5;font:800 22px/1.25 Archivo,system-ui,sans-serif}'
      + '#puCreando .pu-sub{margin-top:6px;color:#9AA3AB;font:400 16px/1.4 Barlow,system-ui,sans-serif}'
      + '#puAviso{position:fixed;left:12px;right:12px;bottom:18px;z-index:99999;background:#24282D;border:1px solid rgba(198,242,78,.55);border-radius:18px;padding:14px 16px;color:#F2F4F5;font:400 17px/1.4 Barlow,system-ui,sans-serif;text-align:center}'
      + '#puAviso b{display:block;margin-bottom:2px;color:#C6F24E;font:800 18px/1.3 Archivo,system-ui,sans-serif}';
    document.head.appendChild(st);
  }
  function velo(on){
    let v = document.getElementById('puCreando');
    if(!on){ if(v) v.remove(); return; }
    if(v) return;
    estilo();
    v = document.createElement('div'); v.id = 'puCreando';
    v.innerHTML = '<div class="pu-caja">Creando la partida…<div class="pu-sub">Espera un momento</div></div>';
    document.body.appendChild(v);
  }
  function avisoYaExiste(){
    const prev = document.getElementById('puAviso'); if(prev) prev.remove();
    estilo();
    const a = document.createElement('div'); a.id = 'puAviso';
    a.innerHTML = '<b>Ya existe la partida de hoy</b>Entras en ella con tus compañeros.';
    document.body.appendChild(a);
    setTimeout(() => { if(a.parentNode) a.remove(); }, 6000);
  }
  const noExisteFuncion = err => {
    if(!err) return false;
    const m = String(err.message || '');
    return err.code === 'PGRST202' || err.code === '42883' || (m.indexOf(FUNCION) >= 0 && /not find|does not exist|no existe/i.test(m));
  };

  // --- Camino 1: «Crear partida» desde el partido (pasa por createSharedRound) ---
  const crearOriginal = createSharedRound;
  window.createSharedRound = async function(){
    const d = window.acgolfPartidoDesde;
    const convCode = d && d.alCrear && d.alCrear.convCode;
    if(!convCode) return crearOriginal.apply(this, arguments);
    const client = initSupabase();
    if(!client){ setSyncStatus('error'); return; }
    matchGroups[activeGroup].scores = collectGroupScores();
    const ronda = {
      code: genRoundCode(),
      course_id: selectedCourse ? selectedCourse.id : null,
      course_name: selectedCourse ? selectedCourse.name : null,
      course_par: selectedCourse ? selectedCourse.par : null,
      course_hcp: selectedCourse ? (selectedCourse.hcp || null) : null,
      scoring_type: scoringType,
      match_groups: matchGroups,
      round_name: roundName || null,
    };
    setSyncStatus('connecting');
    velo(true);
    let res;
    try { res = await client.rpc(FUNCION, { p_conv_code: convCode, p_ronda: ronda }); }
    catch(e){ res = { error: e }; }
    velo(false);
    if(res.error){
      if(noExisteFuncion(res.error)) return crearOriginal.apply(this, arguments); // la base aún no tiene la regla: como antes
      console.error('No se pudo crear la partida compartida', res.error);
      setSyncStatus('error');
      return;
    }
    const r = res.data.ronda;
    if(res.data.creada){
      // igual que createSharedRound
      currentRoundId = r.id;
      showRoundCode(r.code);
      rememberRoundCode(r.code, r.course_name, r.round_name);
      updateS3Title();
      subscribeToRound(r.id);
      setSyncStatus('live');
      try { document.dispatchEvent(new CustomEvent('acgolf:partida-creada', { detail: { code: r.code } })); } catch(e){}
    } else {
      // ya había partida de este partido: no se crea otra, se entra en la que existe
      window.acgolfPartidoDesde = null;       // no hay nada que enlazar: ya está enlazada
      window.acgolfMarcadorPendiente = null;  // no se toca el modo de una partida que ya existe
      // se entra después de que acabe el aviso por correo de la creación (el aviso solo es para quien crea de verdad)
      setTimeout(async () => {
        const j = await joinSharedRound(r.code);
        if(j && j.ok){ if(typeof goTo === 'function') goTo(3); avisoYaExiste(); }
        else { setSyncStatus('error'); alert((j && j.msg) || 'No se pudo entrar en la partida de hoy.'); }
      }, 0);
    }
  };

  // --- Camino 2: partido que sale «al tiro» (se crea directamente, sin pasar por Crear partida) ---
  if(typeof convCreateRound === 'function'){
    const alTiroOriginal = convCreateRound;
    convCreateRound = async function(btn){
      if(!(typeof conv !== 'undefined' && conv && typeof convAlTiro === 'function' && convAlTiro(conv))) return alTiroOriginal.apply(this, arguments);
      const client = initSupabase(); if(!client) return;
      const fresh = await convFetch(conv.code); if(fresh) conv = fresh;
      if(conv.roundCode){ renderConv(); return; }
      const withPlayers = conv.times.map((t, i) => ({ t, names: conv.groups[i] || [], hoyo: (conv.hoyos && conv.hoyos[i]) || null, etq: convEtq(conv, i) })).filter(x => x.names.length);
      if(!withPlayers.length){ alert('Todavía no se ha apuntado nadie.'); return; }
      if(!await acgolfConfirmar('¿Crear la partida al tiro con ' + withPlayers.length + ' grupos?\nCada grupo empieza en su hoyo: ' + withPlayers.map(x => x.etq.toLowerCase()).join(', ') + '.')) return;
      const course = convCourse(conv.courseId);
      const groups = normalizeMatchGroups(withPlayers.map(x => ({
        time: x.t || undefined,
        hoyoSalida: x.hoyo || undefined,
        players: x.names.slice(0, 4),
        handicaps: x.names.slice(0, 4).map(n => (typeof FAVORITE_HANDICAPS !== 'undefined' && FAVORITE_HANDICAPS[n] != null) ? Number(FAVORITE_HANDICAPS[n]) : 0),
        scores: {},
      })));
      const dia = new Date(conv.date + 'T12:00:00');
      const ronda = {
        code: genRoundCode(), course_id: course.id, course_name: course.name, course_par: course.par,
        course_hcp: course.hcp || null, scoring_type: 'strokeplay', match_groups: groups,
        round_name: 'Liga · ' + dia.toLocaleDateString('es-ES', { weekday:'short', day:'numeric', month:'short' }).replace(',', ''),
        created_at: new Date(conv.date + 'T' + (withPlayers[0].t || '08:40') + ':00').toISOString(),
      };
      btn.textContent = 'Creando…';
      velo(true);
      let res;
      try { res = await client.rpc(FUNCION, { p_conv_code: conv.code, p_ronda: ronda }); }
      catch(e){ res = { error: e }; }
      velo(false);
      if(res.error){
        if(noExisteFuncion(res.error)){ btn.textContent = 'Crear la partida con los apuntados'; return alTiroOriginal.call(this, btn); }
        console.error(res.error); alert('No se pudo crear la partida. Revisa la conexión.');
        btn.textContent = 'Crear la partida con los apuntados';
        return;
      }
      const f2 = await convFetch(conv.code); if(f2){ conv = f2; convSyncActiva(conv); }
      renderConv(); if(typeof renderConvHome === 'function') renderConvHome();
      if(!res.data.creada) avisoYaExiste();
    };
  }
})();
