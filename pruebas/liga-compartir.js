// Compartir la clasificación de una liga al WhatsApp: imagen hecha en el móvil con el diseño nuevo (fondo blanco, azul y oro).
// Nombre y apellidos completos, nombre de la liga, sin nombres de grupo, pie «acgolf.es».
(function(){
  'use strict';
  function neon(c, t, x, y, px, color, glow, esp){
    if(window.acgolfNeon) return window.acgolfNeon(c, t, x, y, px, color, glow, esp);
    c.save(); c.font = '900 ' + px + 'px Arial, sans-serif'; c.fillStyle = color; c.textAlign = 'center'; c.fillText(t, x, y); c.restore();
  }
  function imagen(D){
    const filas = D.filas; if(!filas.length) return null;
    const AZ = '#0F1626', ORO = '#C9A54A', ORO_T = '#8A6A1F', F = 'Archivo, system-ui, Arial, sans-serif', B = 'Barlow, system-ui, Arial, sans-serif';
    const W = 720, fila = 64, H = 330 + filas.length * fila + 90, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const rr = (x, y, w, h, r) => { c.beginPath(); if(c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
    c.strokeStyle = ORO; c.lineWidth = 3; rr(10, 10, W - 20, H - 20, 26); c.stroke();
    c.textAlign = 'center';
    c.fillStyle = AZ; c.font = '900 64px ' + F; c.fillText('LA LIGA', W / 2, 105);
    c.fillStyle = ORO_T; c.font = 'italic 600 32px "Playfair Display", Georgia, serif'; c.fillText(D.nombre, W / 2, 158, W - 80);
    c.fillStyle = '#4A5568'; c.font = '600 23px ' + B; c.fillText(D.linea, W / 2, 196, W - 80);
    c.fillStyle = ORO; c.fillRect(W / 2 - 40, 218, 80, 3);
    c.fillStyle = AZ; c.font = '800 21px ' + F; c.fillText('CLASIFICACIÓN DE LA LIGA · ' + (D.stb ? 'PUNTOS' : 'PUNTOS F1'), W / 2, 264);
    filas.forEach((x, i) => {
      const y = 290 + i * fila, h = fila - 10, p = x.p + ' pts';
      if(i === 0){ const g = c.createLinearGradient(0, y, W, y + h); g.addColorStop(0, '#17233D'); g.addColorStop(1, '#0F1626'); c.fillStyle = g; rr(34, y, W - 68, h, 18); c.fill(); c.strokeStyle = ORO; c.lineWidth = 2; c.stroke(); }
      else { c.fillStyle = '#F2F4F6'; rr(34, y, W - 68, h, 18); c.fill(); c.strokeStyle = '#DADFE3'; c.lineWidth = 1.5; c.stroke(); }
      c.textAlign = 'left'; c.fillStyle = i === 0 ? '#E9CF8C' : ORO_T; c.font = '900 28px ' + F; c.fillText(String(i + 1), 58, y + 38);
      c.fillStyle = i === 0 ? '#FFFFFF' : AZ; c.font = '800 27px ' + F; c.fillText(x.n, 108, y + 38, W - 300);
      c.textAlign = 'right'; c.font = '900 30px ' + F; c.fillStyle = i === 0 ? '#E9CF8C' : AZ; c.fillText(p, W - 58, y + 39);
    });
    c.textAlign = 'center'; c.fillStyle = AZ; c.font = '900 28px ' + F; c.fillText('acgolf.es', W / 2, H - 38);
    return cv;
  }
  function abrir(D){
    const cv = imagen(D); if(!cv) return alert('Todavía no hay clasificación para compartir');
    const url = cv.toDataURL('image/jpeg', .9), m = document.createElement('div'); m.className = 'lgc-modal';
    m.innerHTML = '<div class="lgc-hoja"><h3>Compartir al WhatsApp</h3><p>Se crea esta imagen en tu móvil y eliges el grupo de WhatsApp.</p><img alt="Imagen para compartir">'
      + '<button type="button" class="pri" id="lgcWa">Enviar a WhatsApp</button><button type="button" id="lgcCer">Cerrar</button></div>';
    m.querySelector('img').src = url; document.body.appendChild(m);
    m.querySelector('#lgcCer').onclick = () => m.remove();
    m.querySelector('#lgcWa').onclick = () => cv.toBlob(async blob => {
      const file = new File([blob], 'clasificacion-liga.jpg', { type: 'image/jpeg' });
      try { if(navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: D.nombre + ' · acgolf.es' }); m.remove(); return; } }
      catch(e){ if(e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = url; a.download = 'clasificacion-liga.jpg'; document.body.appendChild(a); a.click(); a.remove();
      alert('Imagen guardada: envíala desde WhatsApp');
    }, 'image/jpeg', .9);
  }
  window.acgolfLigaCompartir = function(){ const D = window.acgolfLigaComp; if(D) abrir(D); };
  window.acgolfLigaImagen = imagen; // para pruebas
})();
