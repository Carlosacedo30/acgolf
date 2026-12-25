/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. */
// Carlos (25-dic-2026): una partida de otro día no se abre antes de tiempo (4 horas antes de salir),
// ni al crearla ni desde «Últimas partidas» o el enlace del correo. El administrador sí puede.
(function(){
  const t4 = window.acgolfTarjeta4h;
  if(!t4 || typeof joinSharedRound !== 'function' || typeof leaveCurrentRound !== 'function') return;
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const dosd = n => String(n).padStart(2, '0');
  function cuando(fecha, hora){
    const a = t4.apertura(fecha, [hora]);
    return 'el ' + DIAS[a.dia.getDay()] + ' ' + a.dia.getDate() + (a.conHora ? ' a las ' + a.cuando.getHours() + ':' + dosd(a.cuando.getMinutes()) : '');
  }
  function aviso(titulo, fecha, hora){
    const viejo = document.getElementById('t4Ov'); if(viejo) viejo.remove();
    const ov = document.createElement('div'); ov.id = 't4Ov'; ov.className = 't4-ov';
    ov.innerHTML = '<div class="t4-caja" role="dialog" aria-modal="true"><div class="t4-eti">' + titulo + '</div>'
      + '<div class="t4-tit">🔒 La tarjeta se abre ' + cuando(fecha, hora) + '</div>'
      + '<p>Se abre 4 horas antes de la salida. Hasta entonces no hace falta que hagas nada.</p>'
      + '<button type="button" class="t4-ok">ENTENDIDO</button></div>';
    ov.addEventListener('click', e => { if(e.target === ov || e.target.closest('.t4-ok')) ov.remove(); });
    document.body.appendChild(ov);
  }

  // Al crearla: queda creada (con sus marcadores y unida al partido) pero se vuelve al Inicio
  document.addEventListener('acgolf:partida-creada', ev => {
    const code = ev.detail && ev.detail.code;
    const fecha = (document.getElementById('roundDateInput') || {}).value;
    const hora = (document.getElementById('roundTimeInput') || {}).value;
    const ap = t4.apertura(fecha, [hora]);
    if(!code || !ap || Date.now() >= ap.cuando.getTime()) return;   // ya se puede jugar
    // el día y la hora de salida se guardan siempre (también si la crea el administrador), para que los demás no la abran antes
    const guardar = async () => { try { await initSupabase().from('rounds').update({ created_at: new Date(fecha + 'T' + (hora || '12:00') + ':00').toISOString() }).eq('code', code); } catch(e){} };
    if(!t4.cerrada(fecha, [hora])){ guardar(); return; }             // el administrador sí la abre
    const pend = window.acgolfMarcadorPendiente; window.acgolfMarcadorPendiente = null;
    setTimeout(async () => {
      if(pend){ try { await initSupabase().rpc('poner_marcador', { p_code: code }); } catch(e){} }
      await guardar();   // antes de volver, para que el Inicio no la dé por empezada
      leaveCurrentRound();
      aviso('PARTIDA CREADA', fecha, hora);
      try { if(typeof renderRecentRounds === 'function') renderRecentRounds(); } catch(e){}
    }, 0);
  });

  // Las demás puertas: las partidas creadas antes llevan como hora de creación el día y la hora de salida
  const unirse = joinSharedRound;
  joinSharedRound = async function(codeRaw){
    let salida = null;
    try {
      const { data } = await initSupabase().from('rounds').select('created_at').eq('code', String(codeRaw || '').trim().toUpperCase()).maybeSingle();
      if(data && new Date(data.created_at).getTime() > Date.now()) salida = new Date(data.created_at);
    } catch(e){}
    if(salida){
      const fecha = salida.toLocaleDateString('sv-SE'), hora = dosd(salida.getHours()) + ':' + dosd(salida.getMinutes());
      if(t4.cerrada(fecha, [hora])){
        aviso('TARJETA CERRADA', fecha, hora);
        // el aviso ya está en pantalla: se evita que además salga la ventana gris del navegador
        const gris = window.alert; window.alert = () => {}; setTimeout(() => { window.alert = gris; }, 0);
        return { ok: false, msg: 'La tarjeta se abre ' + cuando(fecha, hora) + '.' };
      }
    }
    return unirse.apply(this, arguments);
  };
})();
