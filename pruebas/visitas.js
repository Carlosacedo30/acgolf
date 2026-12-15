/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Contador de visitas: de qué red llega cada persona y qué hace ---
// · El enlace de cada red lleva ?r=ig (Instagram), tt (TikTok), yt (YouTube), fb (Facebook)…
//   Si no lo lleva, se mira de qué web viene (instagram.com, tiktok.com…).
// · Se guarda la primera vez en el móvil (para saber de dónde vino aunque vuelva otro día).
// · Solo se apunta un número al azar del móvil: ni nombre ni correo.
// · window.acgolfEvento('prueba' | 'registro' | 'instalada' | 'intento_cuenta' | 'intento_entrar' | 'registro_inicio' | 'grupo_creado') lo usan las demás partes de la app.
// · Cada corto lleva su marca: ?r=tt&c=bola-perdida (red + corto). Se guarda la primera vez.
// · ?e=crear / ?e=entrar viene de la página de entrada: apunta que la persona lo intenta.
// · ?nocontar=1 en un móvil: ese móvil ya no cuenta (Carlos y colaboradores). ?nocontar=0 lo vuelve a contar.
(function(){
  'use strict';
  const CODIGOS = { ig:'instagram', tt:'tiktok', yt:'youtube', fb:'facebook', wa:'whatsapp', qr:'qr', web:'web' };
  function leer(k){ try { return localStorage.getItem(k) || ''; } catch(e){ return ''; } }
  function guardar(k, v){ try { localStorage.setItem(k, v); } catch(e){} }

  let origen = '', corto = '', intento = '';
  try {
    const q = new URLSearchParams(location.search);
    const r = (q.get('r') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    const c = (q.get('c') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    const e = (q.get('e') || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 12);
    const nc = q.get('nocontar');
    if(nc === '1') guardar('acgolfNoContar', '1');
    if(nc === '0'){ try { localStorage.removeItem('acgolfNoContar'); } catch(x){} }
    if(r){ origen = CODIGOS[r] || r; }
    if(c) corto = c;
    if(e) intento = e;
    if(r || c || e || nc !== null){
      ['r', 'c', 'e', 'nocontar'].forEach(k => q.delete(k));
      const resto = q.toString();
      history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + location.hash);
    }
  } catch(e){}
  if(!origen){
    const ref = String(document.referrer || '');
    if(/instagram\./i.test(ref)) origen = 'instagram';
    else if(/tiktok\./i.test(ref)) origen = 'tiktok';
    else if(/youtube\.|youtu\.be/i.test(ref)) origen = 'youtube';
    else if(/facebook\.|fb\.com/i.test(ref)) origen = 'facebook';
  }
  if(origen && !leer('acgolfOrigen')) guardar('acgolfOrigen', origen);
  if(corto && !leer('acgolfCorto')) guardar('acgolfCorto', corto);
  const origenFinal = () => leer('acgolfOrigen') || origen || 'directo';
  const cortoFinal = () => leer('acgolfCorto') || corto || '';

  let visitante = leer('acgolfVisitante');
  if(!visitante){
    visitante = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20);
    guardar('acgolfVisitante', visitante);
  }

  function apuntar(evento){
    try {
      if(leer('acgolfNoContar') === '1') return Promise.resolve();   // este móvil no cuenta
      const client = (typeof initSupabase === 'function') ? initSupabase() : null;
      if(!client) return Promise.resolve();
      const fila = { visitante, origen: origenFinal(), evento };
      const ct = cortoFinal();
      // Si la base aún no tiene la columna «corto», se apunta igual sin ella (nunca se pierde el evento).
      return Promise.resolve(client.from('visitas').insert(ct ? Object.assign({ corto: ct }, fila) : fila))
        .then(r => { if(r && r.error && ct) return client.from('visitas').insert(fila); }, () => {})
        .then(() => {}, () => {});
    } catch(e){ return Promise.resolve(); }
  }
  // Cada evento se apunta una sola vez por móvil (la visita, una vez por sesión)
  window.acgolfEvento = function(evento){
    if(evento === 'visita'){
      try { if(sessionStorage.getItem('acgolfVisitaApuntada')) return Promise.resolve(); sessionStorage.setItem('acgolfVisitaApuntada', '1'); } catch(e){}
    } else {
      const k = 'acgolfEv_' + evento; if(leer(k)) return Promise.resolve(); guardar(k, '1');
    }
    return apuntar(evento);
  };
  window.acgolfEvento('visita');
  // La página de entrada manda ?e=crear o ?e=entrar: apunta que la persona lo intenta
  if(intento === 'crear') window.acgolfEvento('intento_cuenta');
  else if(intento === 'entrar') window.acgolfEvento('intento_entrar');
  // La persona pulsó «Instalar» en la página de entrada (se apunta cuando abre la app en el mismo navegador)
  try { if(leer('acgolfIntentoInstalar') === '1'){ window.acgolfEvento('intento_instalar'); } } catch(e){}
  // Empieza el registro: pulsa «Crear cuenta» en el formulario (una vez por móvil)
  document.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('#cgCrear') : null;
    if(b) window.acgolfEvento('registro_inicio');
  }, true);
  // Si la abren ya instalada en la pantalla de inicio
  try { if(matchMedia('(display-mode: standalone)').matches || navigator.standalone) window.acgolfEvento('instalada'); } catch(e){}
})();
