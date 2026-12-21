/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Tarjeta del patrocinador (Bolarecuperada, 3 bolas TaylorMade gratis) en el Inicio de TODOS los grupos (Carlos, 30-nov-2026).
// Sale a quien tiene cuenta, entre «Organizar un partido» y «Tu liga». Se quita sola el 1-ene-2027, cuando acaba la promoción.
// Al tocarla se abre la web de la tienda en otra pestaña.
(function(){
  'use strict';
  const ahora = document.getElementById('homeAhora');
  if(!ahora) return;
  const FIN = new Date(2027, 0, 1), WEB = 'https://bolarecuperada.com';
  const card = document.createElement('a');
  card.className = 'pt-tarj'; card.id = 'ptTarjeta'; card.hidden = true;
  card.href = WEB; card.target = '_blank'; card.rel = 'noopener sponsored';
  card.setAttribute('aria-label', 'Patrocinador Bolarecuperada: 3 bolas TaylorMade gratis con cualquier pedido. Ir a la tienda');
  card.innerHTML = '<span class="pt-gratis">GRATIS</span><img class="pt-img" src="promo-bolas-mini.jpg" alt="">'
    + '<span class="pt-tx"><span class="pt-t">3 bolas TaylorMade gratis</span><span class="pt-btn">Ir a la tienda</span></span>';
  // Al tocar la tarjeta: ventanita que dice qué escribir en «observaciones»; el botón copia la palabra y abre la tienda
  const PALABRA = 'acgolf', RESENA = 'https://maps.app.goo.gl/j7pf91yTuF8MWC43A';
  function copiar(){
    try { if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(PALABRA).catch(function(){}); return; } } catch(e){}
    try { const t = document.createElement('textarea'); t.value = PALABRA; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } catch(e){}
  }
  function ventana(){
    if(document.getElementById('ptVentana')) return;
    const ov = document.createElement('div');
    ov.id = 'ptVentana'; ov.className = 'pt-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '3 bolas TaylorMade gratis');
    ov.innerHTML = '<div class="pt-caja"><span class="pt-g2">GRATIS</span><h2>3 bolas TaylorMade</h2>'
      + '<p>Al hacer tu pedido, escribe esta palabra en <b>observaciones</b>:</p>'
      + '<div class="pt-clave">' + PALABRA + '<small>Se copia al pulsar el botón</small></div>'
      + '<button type="button" class="pt-ir">Copiar e ir a la tienda</button><a class="pt-res" href="' + RESENA + '" target="_blank" rel="noopener sponsored">⭐ Déjales tu reseña en Google</a><button type="button" class="pt-cerrar">Cerrar</button></div>';
    document.body.appendChild(ov);
    const cerrar = function(){ ov.remove(); };
    ov.addEventListener('click', function(e){ if(e.target === ov) cerrar(); });
    ov.querySelector('.pt-cerrar').addEventListener('click', cerrar);
    ov.querySelector('.pt-ir').addEventListener('click', function(){ copiar(); window.open(WEB, '_blank', 'noopener'); cerrar(); });
  }
  card.addEventListener('click', function(e){ e.preventDefault(); ventana(); });
  function colocar(){
    // Va delante de «Tu liga»; si ese rótulo aún no existe, al final
    const liga = ahora.querySelector('.in-sec-liga');
    if(card.parentNode === ahora && (!liga || card.nextElementSibling === liga)) return;
    if(liga) ahora.insertBefore(card, liga); else ahora.appendChild(card);
  }
  function repasar(){
    const conCuenta = !!window.miPerfil && !document.documentElement.classList.contains('es-invitado');
    const ver = conCuenta && new Date() < FIN;
    colocar();
    if(card.hidden === ver) card.hidden = !ver;
  }
  setInterval(repasar, 900);
  repasar();
})();
