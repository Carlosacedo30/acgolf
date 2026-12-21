/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Tarjeta «Ten acgolf como una app» en el Inicio (Carlos, 30-nov-2026).
// Sale solo a quien ya tiene cuenta, está en un móvil (Android o iPhone) y todavía no tiene la app instalada.
// · Android: el botón instala la app (el móvil pregunta «¿Instalar?»); si el móvil aún no lo ofrece, abre la guía.
// · iPhone: Apple no deja instalar con un botón; el botón abre la guía con los pasos de Safari.
// «Ahora no» la esconde 3 días (la misma marca que el aviso de abajo, así no se repite). Para quien ya tiene cuenta, el aviso de abajo se esconde (basta la tarjeta);
// el aviso de abajo queda para quien abre el enlace sin haber entrado todavía.
(function(){
  'use strict';
  const ahora = document.getElementById('homeAhora');
  const pant = document.querySelector('.screen[data-screen="0"]');
  if(!ahora || !pant) return;
  const raiz = document.documentElement;
  const DOWN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';
  const card = document.createElement('div');
  card.className = 'ins-tarj'; card.id = 'insTarjeta'; card.hidden = true;
  card.innerHTML = '<div class="ins-tarj-et">Nuevo</div><h3 class="ins-tarj-t">Ten acgolf como una app</h3><p class="ins-tarj-p" id="insTarjP"></p>'
    + '<button type="button" class="ins-tarj-btn" id="insTarjBtn"></button><button type="button" class="ins-tarj-no" id="insTarjNo">Ahora no</button>';
  // Debajo de los dos botones de arriba, antes de «Lo próximo»
  const prox = ahora.querySelector('.in-sec-prox');
  if(prox) ahora.insertBefore(card, prox); else ahora.insertBefore(card, ahora.firstChild);
  const $ = id => document.getElementById(id);
  $('insTarjBtn').onclick = () => { if(window.acgolfInstalar) window.acgolfInstalar(); };
  $('insTarjNo').onclick = () => { if(window.acgolfInstalarPosponer) window.acgolfInstalarPosponer(); repasar(); };

  function repasar(){
    const e = window.acgolfInstalarEstado ? window.acgolfInstalarEstado() : null;
    const conCuenta = !!window.miPerfil && !raiz.classList.contains('es-invitado');
    const ver = !!(e && !e.instalada && e.movil && e.cerradoHasta <= Date.now() && conCuenta);
    if(ver){
      const iph = e.iphone;
      const p = iph ? 'En iPhone se hace en 3 pasos con Safari.' : 'Sale en tu móvil con su icono. Sin escribir la dirección.';
      const b = iph ? 'Ver cómo instalarla' : DOWN + 'Instalar en mi móvil';
      if($('insTarjP').textContent !== p) $('insTarjP').textContent = p;
      const bt = $('insTarjBtn'); if(bt.dataset.q !== b){ bt.dataset.q = b; bt.innerHTML = b; }
    }
    if(card.hidden === ver) card.hidden = !ver;
    // Con cuenta y con la tarjeta a mano, el aviso de abajo sobra (se queda para quien aún no ha entrado)
    raiz.classList.toggle('ins-con-tarjeta', ver);
    // Dónde se pone el aviso de abajo: arriba si estás en «Crear mi cuenta» (para no tapar el botón); sobre la barra si la barra se ve
    const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const puerta = vis($('cuentaGate'));
    raiz.classList.toggle('ins-arriba', puerta);
    raiz.classList.toggle('ins-con-barra', !puerta && vis($('inNav')));
  }
  setInterval(repasar, 900);
  repasar();
})();
