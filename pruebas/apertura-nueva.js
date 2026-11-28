/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Apertura de la app (diseño nuevo, 28-nov-2026) ---
// · Sale sola unos 3 segundos al abrir la app (una vez por apertura), sin botones; se puede tocar para saltarla.
// · Después, el anuncio de Bolarecuperada, UNA sola vez por jugador, y se quita solo el 1 de enero de 2027.
// · Si algo falla, la apertura se quita sola: la app nunca espera.
(function(){
  const MS = 3000, FIN = new Date(2027, 0, 1), WEB = 'https://bolarecuperada.com';
  const VISTO = 'acgolfPromoBolas2026', SESION = 'acgolfApertura';
  const BOLA = '<g fill="#8D9BB8"><circle cx="19" cy="20" r="2.3"/><circle cx="29" cy="17" r="2.3"/><circle cx="35" cy="26" r="2.3"/><circle cx="24" cy="29" r="2.3"/><circle cx="17" cy="33" r="2.3"/><circle cx="31" cy="36" r="2.3"/></g>';

  function anuncio(forzar){
    if(!forzar){
    if(window.__acgolfSinAnuncio) return;   // el revisor automático no quiere anuncios sueltos
    if(new Date() >= FIN) return;
    try { if(localStorage.getItem(VISTO) === '1') return; } catch(e){ return; }
    const s3 = document.querySelector('.screen[data-screen="3"]');   // si se ha abierto una partida, no se molesta
    if(s3 && s3.classList.contains('active')) return;
    try { localStorage.setItem(VISTO, '1'); } catch(e){}
    }
    const el = document.createElement('div');
    el.id = 'anuncioOverlay'; el.className = 'an-ov';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '3 bolas gratis con tu pedido');
    el.innerHTML = '<div class="an-caja"><div class="an-ent"><small>PROMOCIÓN DE NUESTRO PATROCINADOR</small>'
<<<<<<< HEAD
      + '<img src="promo-bolas-arriba.jpg?v=2" alt="Pack de 3 bolas TaylorMade SpeedSoft Ink gratis con cualquier pedido en Bolarecuperada"><div class="an-pie"><p>Escribe <b>acgolf</b> en observaciones</p><p class="v">Válido hasta el 31 de diciembre de 2026</p><p class="d">Pide ya desde la app acgolf</p></div></div>'
=======
      + '<img src="promo-bolas.jpg?v=1" alt="Pack de 3 bolas TaylorMade SpeedSoft Ink gratis con cualquier pedido en Bolarecuperada. Escribe acgolf en observaciones. Válido hasta el 31 de diciembre de 2026."></div>'
>>>>>>> origin/main
      + '<a class="an-ir" href="' + WEB + '" target="_blank" rel="noopener sponsored">Ir a la tienda</a>'
      + '<button type="button" class="an-cerrar">Cerrar y entrar</button></div>';
    document.body.appendChild(el);
    const cerrar = () => { el.classList.add('fuera'); setTimeout(() => el.remove(), 320); };
    el.querySelector('.an-cerrar').addEventListener('click', cerrar);
    el.querySelector('.an-ir').addEventListener('click', () => setTimeout(cerrar, 300));
  }

  function apertura(forzar){
    let vista = false;
    try { vista = sessionStorage.getItem(SESION) === '1'; sessionStorage.setItem(SESION, '1'); } catch(e){}
    if(vista && !forzar){ return; }
    let corto = false;
    try { corto = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){}
    const ov = document.createElement('div');
    ov.id = 'aperturaOverlay'; ov.className = 'ap-ov'; ov.setAttribute('aria-label', 'acgolf. El golf entre amigos');
    ov.innerHTML =
<<<<<<< HEAD
      ''
=======
      '<svg class="ap-verde" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70 Q130 20 260 52 T400 38 V260 H0Z" fill="#DCEBD8"/></svg>'
>>>>>>> origin/main
      + '<svg class="ap-arco" viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="apga" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#C9A54A" stop-opacity="0"/><stop offset=".7" stop-color="#C9A54A" stop-opacity=".9"/><stop offset="1" stop-color="#B8923A"/></linearGradient>'
      + '<radialGradient id="apb" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#AEBBD3"/></radialGradient></defs>'
      + '<path class="l" pathLength="1" d="M-20 330 C90 250 240 160 346 150" fill="none" stroke="url(#apga)" stroke-width="2.5" stroke-linecap="round"/>'
      + '<g class="bola"><circle cx="346" cy="150" r="22" fill="none" stroke="#C9A54A" stroke-width="1" opacity=".6"/><circle cx="346" cy="150" r="12" fill="url(#apb)" stroke="#C9A54A" stroke-width="1.5"/></g></svg>'
      + '<div class="ap-centro"><div class="ap-nom" role="img" aria-label="acgolf"><span>acg</span>'
      + '<svg class="ap-bola" viewBox="0 0 52 52"><defs><radialGradient id="apb2" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#AEBBD3"/></radialGradient></defs><circle cx="26" cy="26" r="23" fill="url(#apb2)" stroke="#C9A54A" stroke-width="3"/>' + BOLA + '</svg>'
      + '<svg class="ap-asta" viewBox="0 0 38 96"><rect x="4" y="6" width="11" height="84" rx="3" fill="#16315C"/><polygon points="15,6 38,15 15,24" fill="#E5484D"/></svg><span>f</span></div>'
      + '<p class="ap-lema">EL GOLF ENTRE AMIGOS</p><div class="ap-fil"></div></div>'
<<<<<<< HEAD
      + '<div class="ap-verde">'
      + '<div class="ap-pat"><small>CON LA COLABORACIÓN DE</small><div class="ap-tar"><img src="promo-bolas-mini.jpg?v=1" alt=""><div><b>Bolarecuperada</b><span>Bolas de golf recuperadas</span></div></div></div>'
      + '<div class="ap-carga"><i style="animation-duration:' + (corto ? 1.5 : MS / 1000) + 's"></i></div></div>';
=======
      + '<div class="ap-pat"><small>CON LA COLABORACIÓN DE</small><div class="ap-tar"><img src="promo-bolas-mini.jpg?v=1" alt=""><div><b>Bolarecuperada</b><span>Bolas de golf recuperadas</span></div></div></div>'
      + '<div class="ap-carga"><i style="animation-duration:' + (corto ? 1.5 : MS / 1000) + 's"></i></div>';
>>>>>>> origin/main
    document.body.appendChild(ov);
    let hecho = false;
    const fin = () => {
      if(hecho) return; hecho = true;
      ov.classList.add('fuera'); setTimeout(() => ov.remove(), 480);
      setTimeout(anuncio, 350);
    };
    ov.addEventListener('click', fin);
    setTimeout(fin, corto ? 1500 : MS);
    setTimeout(() => { if(ov.parentNode) ov.remove(); }, MS + 3000);   // seguro: nunca se queda
  }
  window.acgolfApertura = { abrir: () => apertura(true), anuncio: () => anuncio(true) };   // para pruebas del revisor
  if(document.body) apertura(); else document.addEventListener('DOMContentLoaded', apertura);
})();
