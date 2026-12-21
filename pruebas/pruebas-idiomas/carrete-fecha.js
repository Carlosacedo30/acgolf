// © 2026 Carlos Acedo Domínguez. Todos los derechos reservados.
// Carrete de fecha y hora (norma de Carlos, 30-nov-2026, para siempre): las fechas y las horas se eligen
// SIEMPRE en un carrete con el diseño de la app, nunca escribiéndolas a mano. Una sola pieza para toda la app:
// sustituye cualquier casilla input[type=date] / input[type=time] (también las que se pintan más tarde).
//  - Fecha: tres carretes (día con su día de la semana · mes · año). No se pueden elegir días anteriores a hoy
//    (ni anteriores al atributo min, si lo trae).
//  - Hora: dos carretes (hora · minutos de 10 en 10; si la casilla ya traía otro minuto, ese minuto también sale).
// La casilla original sigue en la página, oculta, con su valor (AAAA-MM-DD / HH:MM) y recibe los eventos
// «input» y «change», así que el resto de la app funciona igual que antes.
(function(){
  if(window.acgolfCarrete) return;
  var H = 44; // alto de cada fila del carrete (px)
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  var P = function(n){ return (n < 10 ? '0' : '') + n; };
  var hoyTxt = function(){ var d = new Date(); return d.getFullYear() + '-' + P(d.getMonth() + 1) + '-' + P(d.getDate()); };
  var diasMes = function(y, m){ return new Date(y, m + 1, 0).getDate(); };
  var parseF = function(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  var txtF = function(o){ return o.y + '-' + P(o.m + 1) + '-' + P(o.d); };
  var cmpF = function(a, b){ return (a.y - b.y) || (a.m - b.m) || (a.d - b.d); };
  var larga = function(o){
    var f = new Date(o.y, o.m, o.d), t = DIAS[f.getDay()] + ', ' + o.d + ' de ' + MESES[o.m];
    if(o.y !== new Date().getFullYear()) t += ' de ' + o.y;
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  var corta = function(o){
    var f = new Date(o.y, o.m, o.d), t = DIAS[f.getDay()].slice(0, 3) + ' ' + o.d + ' ' + MESES[o.m].slice(0, 3);
    if(o.y !== new Date().getFullYear()) t += ' ' + o.y;
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  var valorDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  var cerrar = null;

  // ---------- una columna del carrete ----------
  function columna(items, idx, onSettle){
    var col = document.createElement('div'); col.className = 'cf-col'; col.setAttribute('role', 'listbox');
    var caja = document.createElement('div'); caja.className = 'cf-lista';
    col.appendChild(caja);
    var api = { el: col, idx: idx, items: items };
    var temporizador = null, ignorar = false;
    function pintar(){
      caja.innerHTML = '';
      api.items.forEach(function(it, i){
        var b = document.createElement('div'); b.className = 'cf-it' + (it.off ? ' cf-off' : '') + (i === api.idx ? ' cf-sel' : '');
        b.textContent = it.t; b.setAttribute('role', 'option');
        b.addEventListener('click', function(){ api.ir(i, true); });
        caja.appendChild(b);
      });
    }
    api.pon = function(nuevos, i){
      i = Math.max(0, Math.min(nuevos.length - 1, i));
      if(nuevos.length === api.items.length){ api.items = nuevos; api.idx = i; api.marca(); if(Math.round(col.scrollTop / H) !== i) api.ir(i, false); return; }
      api.items = nuevos; api.idx = i; pintar(); api.ir(i, false);
    };
    api.marca = function(){ Array.prototype.forEach.call(caja.children, function(b, i){ b.classList.toggle('cf-sel', i === api.idx); b.classList.toggle('cf-off', !!api.items[i].off); }); };
    api.ir = function(i, aviso){
      i = Math.max(0, Math.min(api.items.length - 1, i)); api.idx = i; ignorar = true;
      try { col.scrollTo({ top: i * H, behavior: aviso ? 'smooth' : 'auto' }); } catch(e){ col.scrollTop = i * H; }
      setTimeout(function(){ ignorar = false; }, aviso ? 350 : 30);
      api.marca(); if(aviso) onSettle(api);
    };
    col.addEventListener('scroll', function(){
      if(ignorar) return;
      clearTimeout(temporizador);
      temporizador = setTimeout(function(){
        var i = Math.max(0, Math.min(api.items.length - 1, Math.round(col.scrollTop / H)));
        if(i !== api.idx){ api.idx = i; api.marca(); onSettle(api); }
      }, 90);
    }, { passive: true });
    pintar();
    setTimeout(function(){ col.scrollTop = api.idx * H; }, 0);
    return api;
  }

  // ---------- ventana del carrete ----------
  function ventana(titulo, cuerpo, opciones){
    if(cerrar) cerrar();
    var ov = document.createElement('div'); ov.className = 'cf-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', titulo);
    var tj = document.createElement('div'); tj.className = 'cf-card';
    var t = document.createElement('div'); t.className = 'cf-tit'; t.textContent = titulo;
    var banda = document.createElement('div'); banda.className = 'cf-banda'; banda.appendChild(cuerpo);
    var cen = document.createElement('div'); cen.className = 'cf-centro'; banda.appendChild(cen);
    var acc = document.createElement('div'); acc.className = 'cf-acc';
    var bc = document.createElement('button'); bc.type = 'button'; bc.className = 'cf-b cf-sec'; bc.textContent = 'Cerrar';
    var bl = document.createElement('button'); bl.type = 'button'; bl.className = 'cf-b cf-pri'; bl.textContent = 'Listo';
    acc.appendChild(bc);
    var bq = null;
    if(opciones.quitar){ bq = document.createElement('button'); bq.type = 'button'; bq.className = 'cf-b cf-sec'; bq.textContent = 'Sin ' + (opciones.esHora ? 'hora' : 'día'); acc.appendChild(bq); }
    acc.appendChild(bl);
    tj.appendChild(t); tj.appendChild(banda); tj.appendChild(acc); ov.appendChild(tj);
    document.body.appendChild(ov);
    var salir = function(){ if(ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener('keydown', tecla, true); cerrar = null; };
    var tecla = function(e){ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); salir(); } };
    document.addEventListener('keydown', tecla, true);
    cerrar = salir;
    ov.addEventListener('click', function(e){ if(e.target === ov) salir(); });
    bc.addEventListener('click', salir);
    if(bq) bq.addEventListener('click', function(){ opciones.alQuitar(); salir(); });
    bl.addEventListener('click', function(){ opciones.alListo(); salir(); });
    return { etiqueta: function(s){ bl.textContent = s; } };
  }

  // ---------- fecha ----------
  function abrirFecha(inp){
    var ahora = hoyTxt(), minAttr = inp.getAttribute('min');
    var min = parseF(minAttr && minAttr > ahora ? minAttr : ahora);
    var original = parseF(valorDesc.get.call(inp));
    var s = original ? { y: original.y, m: original.m, d: original.d } : { y: min.y, m: min.m, d: min.d };
    if(!original && cmpF(s, min) < 0) s = { y: min.y, m: min.m, d: min.d };
    var y0 = Math.min(min.y, s.y), anios = []; for(var a = y0; a <= Math.max(min.y + 3, s.y); a++) anios.push(a);
    var cuerpo = document.createElement('div'); cuerpo.className = 'cf-cols cf-f';
    var cD, cM, cA, ayuda;
    function dias(){
      var n = diasMes(s.y, s.m), r = [];
      for(var d = 1; d <= n; d++){ r.push({ t: DIAS[new Date(s.y, s.m, d).getDay()].slice(0, 3) + ' ' + d, off: cmpF({ y: s.y, m: s.m, d: d }, min) < 0 && !(original && cmpF({ y: s.y, m: s.m, d: d }, original) === 0) }); }
      return r;
    }
    function meses(){ return MESES.map(function(n, i){ return { t: n, off: (s.y < min.y) || (s.y === min.y && i < min.m) }; }); }
    function etiqueta(){ ayuda.etiqueta('Listo · ' + larga(s)); }
    function alCambiar(c){
      if(c === cD) s.d = c.idx + 1;
      else if(c === cM) s.m = c.idx;
      else s.y = anios[c.idx];
      var n = diasMes(s.y, s.m); if(s.d > n) s.d = n;
      if(cmpF(s, min) < 0 && !(original && cmpF(s, original) === 0)) s = { y: min.y, m: min.m, d: min.d };
      cA.pon(cA.items, anios.indexOf(s.y)); cM.pon(meses(), s.m); cD.pon(dias(), s.d - 1);
      etiqueta();
    }
    cD = columna(dias(), s.d - 1, alCambiar); cM = columna(meses(), s.m, alCambiar); cA = columna(anios.map(function(n){ return { t: String(n) }; }), anios.indexOf(s.y), alCambiar);
    cuerpo.appendChild(cD.el); cuerpo.appendChild(cM.el); cuerpo.appendChild(cA.el);
    var puedeQuitar = !original || inp.id === 'riF';
    ayuda = ventana('Elige la fecha', cuerpo, {
      quitar: puedeQuitar && !inp.required, esHora: false,
      alListo: function(){ poner(inp, txtF(s)); },
      alQuitar: function(){ poner(inp, ''); }
    });
    etiqueta();
  }

  // ---------- hora ----------
  function abrirHora(inp){
    var v = valorDesc.get.call(inp), m = /^(\d{2}):(\d{2})/.exec(v || '');
    var h = m ? +m[1] : 9, mi = m ? +m[2] : 0;
    var mins = []; for(var k = 0; k < 60; k += 10) mins.push(k);
    if(mins.indexOf(mi) < 0){ mins.push(mi); mins.sort(function(a, b){ return a - b; }); }
    var horas = []; for(var i = 0; i < 24; i++) horas.push({ t: P(i) });
    var cuerpo = document.createElement('div'); cuerpo.className = 'cf-cols cf-h';
    var ayuda;
    var cH = columna(horas, h, function(){ etiqueta(); });
    var cMi = columna(mins.map(function(n){ return { t: P(n) }; }), mins.indexOf(mi), function(){ etiqueta(); });
    function etiqueta(){ ayuda.etiqueta('Listo · ' + P(cH.idx) + ':' + P(mins[cMi.idx])); }
    cuerpo.appendChild(cH.el); cuerpo.appendChild(cMi.el);
    ayuda = ventana('Elige la hora', cuerpo, {
      quitar: !m && !inp.required, esHora: true,
      alListo: function(){ poner(inp, P(cH.idx) + ':' + P(mins[cMi.idx])); },
      alQuitar: function(){ poner(inp, ''); }
    });
    etiqueta();
  }

  function poner(inp, v){
    valorDesc.set.call(inp, v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    refrescar(inp);
  }

  // ---------- botón que sustituye a la casilla ----------
  function textoBoton(inp){
    var v = valorDesc.get.call(inp);
    if(inp.type === 'time' || inp.dataset.cf === 'time') return /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : 'Elegir hora';
    var o = parseF(v); return o ? corta(o) : 'Elegir fecha';
  }
  function refrescar(inp){
    var b = inp._cfBtn; if(!b) return;
    var t = b.querySelector('.cf-txt'); if(t) t.textContent = textoBoton(inp);
    b.classList.toggle('cf-vacio', !valorDesc.get.call(inp));
  }
  function mejorar(inp){
    if(inp._cfBtn || !(inp.type === 'date' || inp.type === 'time')) return;
    var esHora = inp.type === 'time';
    inp.dataset.cf = esHora ? 'time' : 'date';
    if(inp.classList.contains('lg-cal-in')){ // filas del calendario de la liga: toda la fila es el botón; la casilla queda oculta y se abre al tocar la fila
      inp.classList.add('cf-oculta'); inp.tabIndex = -1; inp._cfBtn = inp;
      inp.addEventListener('click', function(e){ e.preventDefault(); abrirFecha(inp); });
      return;
    }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cf-btn ' + (esHora ? 'cf-hora' : 'cf-fecha');
    var lab = inp.getAttribute('aria-label') || (inp.id && document.querySelector('label[for="' + inp.id + '"]') ? document.querySelector('label[for="' + inp.id + '"]').textContent : '');
    b.setAttribute('aria-label', (lab ? lab + ': ' : '') + (esHora ? 'elegir hora' : 'elegir fecha'));
    b.innerHTML = '<span class="cf-txt"></span><svg class="cf-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + (esHora ? '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>' : '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>') + '</svg>';
    inp._cfBtn = b;
    inp.classList.add('cf-oculta');
    inp.tabIndex = -1;
    inp.parentNode.insertBefore(b, inp.nextSibling);
    var abrir = function(e){ if(e){ e.preventDefault(); } (esHora ? abrirHora : abrirFecha)(inp); };
    b.addEventListener('click', abrir);
    inp.addEventListener('click', abrir); // pulsar el rótulo de la casilla también abre el carrete
    // Si el resto de la app cambia el valor desde el código, el texto del botón lo sigue
    try {
      Object.defineProperty(inp, 'value', { configurable: true, get: function(){ return valorDesc.get.call(this); }, set: function(v){ valorDesc.set.call(this, v); refrescar(this); } });
    } catch(e){}
    refrescar(inp);
  }
  function barrer(raiz){
    if(!raiz || !raiz.querySelectorAll) return;
    if(raiz.matches && raiz.matches('input[type=date],input[type=time]')) mejorar(raiz);
    raiz.querySelectorAll('input[type=date],input[type=time]').forEach(mejorar);
  }
  function arrancar(){
    barrer(document.body);
    new MutationObserver(function(ms){
      ms.forEach(function(m){ m.addedNodes.forEach(function(n){ if(n.nodeType === 1) barrer(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  window.acgolfCarrete = { barrer: barrer, abrirFecha: abrirFecha, abrirHora: abrirHora };
  if(document.body) arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
