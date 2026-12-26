/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Idioma de la app: Español / English / Français ---
// · Se elige abajo en la portada y en «Mi cuenta». Se recuerda en cada móvil.
// · Si el móvil está en inglés o en francés y nadie ha elegido, sale en ese idioma.
// · Traduce lo que se ve en pantalla con las listas de idioma-en.js (inglés) e idiomas/fr/ (francés); lo que no está en la lista se queda en español.
(function(){
  'use strict';
  const LLAVE = 'acgolfIdioma';
  let idioma = 'es';
  const movil = (navigator.language || '').toLowerCase();
  // Interruptor: APAGADO desde el 26-dic-2026 (Carlos). Apagado, la app sale siempre en español y sin botones de idioma,
  // también para quien ya hubiera elegido otro. Se enciende en tools/hacer-pruebas.sh. Enlace directo (encendido): ...?idioma=fr (o en, es)
  const ENCENDIDOS = window.acgolfIdiomasOn === true;
  if(ENCENDIDOS) try {
    const q = (location.search.match(/[?&]idioma=(es|en|fr)/) || [])[1];
    if(q) localStorage.setItem(LLAVE, q);
    idioma = localStorage.getItem(LLAVE) || (movil.startsWith('en') ? 'en' : movil.startsWith('fr') ? 'fr' : 'es');
  } catch(e){}
  if(idioma !== 'en' && idioma !== 'fr') idioma = 'es';
  window.acgolfIdioma = idioma;

  function cambiar(nuevo){
    try { localStorage.setItem(LLAVE, nuevo); } catch(e){}
    location.reload();
  }

  // Selector (dos pastillas)
  function selectorHtml(){
    return '<div class="id-t">' + (idioma === 'en' ? 'Language' : idioma === 'fr' ? 'Langue' : 'Idioma') + '</div><div class="id-l">'
      + '<button type="button" class="id-b' + (idioma === 'es' ? ' on' : '') + '" data-idioma="es" data-no-traducir>🇪🇸 Español</button>'
      + '<button type="button" class="id-b' + (idioma === 'en' ? ' on' : '') + '" data-idioma="en" data-no-traducir>🇬🇧 English</button>'
      + '<button type="button" class="id-b' + (idioma === 'fr' ? ' on' : '') + '" data-idioma="fr" data-no-traducir>🇫🇷 Français</button></div>';
  }
  function enganchar(caja){
    caja.querySelectorAll('[data-idioma]').forEach(b => b.onclick = () => { if(b.dataset.idioma !== idioma) cambiar(b.dataset.idioma); });
  }
  function ponerSelectores(){
    if(!ENCENDIDOS) return;
    const pie = document.querySelector('.home-pie');
    if(pie && !document.getElementById('idPie')){
      const c = document.createElement('div'); c.id = 'idPie'; c.className = 'id-caja'; c.setAttribute('data-no-traducir', '');
      c.innerHTML = selectorHtml();
      const copy = pie.querySelector('.app-copyright');
      if(copy) pie.insertBefore(c, copy); else pie.appendChild(c);
      enganchar(c);
    }
    const mis = document.getElementById('cgMisGrupos');
    if(mis && !document.getElementById('idCuenta')){
      const c = document.createElement('div'); c.id = 'idCuenta'; c.className = 'id-caja'; c.setAttribute('data-no-traducir', '');
      c.innerHTML = selectorHtml();
      mis.parentNode.insertBefore(c, mis.nextSibling);
      enganchar(c);
    }
  }

  // ---------- Traducción ----------
  const T = idioma === 'en' ? Object.assign({}, window.acgolfTextosEN4 || {}, window.acgolfTextosEN3 || {}, window.acgolfTextosEN2 || {}, window.acgolfTextosEN || {})
          : idioma === 'fr' ? Object.assign({}, window.acgolfTextosFR3 || {}, window.acgolfTextosFR2 || {}, window.acgolfTextosFR || {}) : null;
  const P = idioma === 'en' ? (window.acgolfPatronesEN || []).slice()
          : idioma === 'fr' ? (window.acgolfPatronesFR || []).slice() : [];
  // Plantillas con hueco ({n} = nombre del jugador, {CAMPO} = campo…): «Par, {n}. …» → «Par, {n}. …»
  const escRe = x => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  if(T) (idioma === 'fr' ? (window.acgolfPlantillasFR || []) : (window.acgolfPlantillasEN || [])).forEach(([es, en]) => {
    const huecos = es.match(/\{(n|CAMPO|)\}/g) || [];
    const re = new RegExp('^' + es.split(/\{(?:n|CAMPO|)\}/).map(escRe).join('(.+?)') + '$');
    P.push([re, (...m) => { let i = 1; return en.replace(/\{(?:n|CAMPO|)\}/g, () => m[i++] || ''); }]);
  });
  // Trozos de frase (cuando la frase lleva nombres o números en medio): los más largos primero
  const TROZOS = T ? Object.keys(T).filter(k => k.length >= 12 && /\s/.test(k)).sort((a, b) => b.length - a.length) : [];
  const cache = new Map();
  function porTrozos(t){
    if(cache.has(t)) return cache.get(t);
    let r = t, hay = false;
    for(const k of TROZOS){ if(r.includes(k)){ r = r.split(k).join(T[k]); hay = true; } }
    const res = hay ? r : null;
    if(cache.size > 3000) cache.clear();
    cache.set(t, res);
    return res;
  }
  const memoria = new Map();      // texto -> traducción (o null)
  const LETRA = /[A-Za-zÀ-ÿ]/;
  function traducir(txt){
    if(!T || !txt) return null;
    if(!LETRA.test(txt)) return null;                 // números, signos, flechas…: nada que traducir
    if(memoria.has(txt)) return memoria.get(txt);
    const r = traducirDeVerdad(txt);
    if(memoria.size > 8000) memoria.clear();
    memoria.set(txt, r);
    return r;
  }
  function traducirDeVerdad(txt){
    const limpio = txt.replace(/\s+/g, ' ').trim();
    if(!limpio) return null;
    let r = Object.prototype.hasOwnProperty.call(T, limpio) ? T[limpio] : null;
    if(r == null){
      for(const [re, fn] of P){ if(re.test(limpio)){ r = limpio.replace(re, fn); break; } }
    }
    if(r == null && limpio.length >= 12 && /[a-záéíóúñ]/.test(limpio)) r = porTrozos(limpio);
    if(r == null || r === limpio) return null;
    const ini = txt.match(/^\s*/)[0], fin = txt.match(/\s*$/)[0];
    return ini + r + fin;
  }
  window.acgolfTraducir = t => traducir(String(t || '')) || t;

  // ---------- Motor por lotes (copia de prueba) ----------
  const SALTAR = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|svg|path)$/;
  function fuera(el){ return !el || SALTAR.test(el.nodeName) || (el.closest && el.closest('[data-no-traducir]')); }
  const ATRS = ['placeholder', 'aria-label', 'title'];
  const est = { ms: 0, textos: 0, lotes: 0, maxLote: 0, pausa: 0, tareas: 0 };
  const cola = [];          // nodos de texto y elementos pendientes
  let programado = false;
  function nodoTexto(n){
    if(fuera(n.parentNode)) return;
    const d = n.data;
    const r = traducir(d); est.textos++;
    if(r != null && r !== d) n.data = r;
  }
  function atributos(el){
    if(!el || !el.getAttribute || (el.closest && el.closest('[data-no-traducir]'))) return;
    for(const a of ATRS){ const v = el.getAttribute(a); if(v){ const r = traducir(v); if(r != null) el.setAttribute(a, r); } }
  }
  function expandir(raiz){
    if(!raiz) return;
    if(raiz.nodeType === 3){ cola.push(raiz); return; }
    if(raiz.nodeType !== 1 || fuera(raiz)) return;
    atributos(raiz);
    raiz.querySelectorAll('[placeholder],[aria-label],[title]').forEach(atributos);
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let n; while((n = w.nextNode())) cola.push(n);
  }
  function lote(){
    programado = false;
    const t0 = performance.now(); let k = 0;
    while(k < cola.length && performance.now() - t0 < 6){ nodoTexto(cola[k]); k++; }   // máximo ~6 ms cada vez
    cola.splice(0, k);
    const d = performance.now() - t0; est.ms += d; est.lotes++; if(d > est.maxLote) est.maxLote = d;
    if(cola.length) programar();
  }
  function programar(){
    if(programado) return; programado = true;
    (window.requestAnimationFrame || setTimeout)(lote);
  }

  if(T){
    document.documentElement.lang = idioma;
    const lineas = m => String(m == null ? '' : m).split('\n').map(l => traducir(l) || l).join('\n');
    const a = window.alert, c = window.confirm, p = window.prompt;
    window.alert = m => a.call(window, lineas(m));
    window.confirm = m => c.call(window, lineas(m));
    window.prompt = (m, d) => p.call(window, lineas(m), d);
  }

  // ---------- Cronómetro para Carlos (solo en esta copia) ----------
  function cronometro(){
    if(!/[?&]cronometro/.test(location.search)) return; // solo se ve si se abre con ?cronometro=1 (Carlos, 11-dic 20:05: no quiere verlo)
    if(document.getElementById('idCrono')) return;
    const b = document.createElement('div'); b.id = 'idCrono'; b.setAttribute('data-no-traducir', '');
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 2px);right:4px;z-index:2147483000;background:rgba(0,0,0,.78);color:#fff;font:600 11px/1.25 -apple-system,Arial,sans-serif;padding:4px 7px;border-radius:8px;max-width:62vw;text-align:left';
    let oculto = false; b.onclick = () => { oculto = !oculto; b.style.opacity = oculto ? '.15' : '1'; };
    document.body.appendChild(b);
    let ult = performance.now();
    setInterval(() => { const n = performance.now(), g = n - ult - 100; ult = n; if(g > est.pausa) est.pausa = g; }, 100);
    try { new PerformanceObserver(l => l.getEntries().forEach(e => est.tareas += e.duration)).observe({ entryTypes: ['longtask'] }); } catch(e){}
    setInterval(() => {
      let dic = 0; try { performance.getEntriesByType('resource').forEach(r => { if(/idioma-/.test(r.name)) dic += r.duration; }); } catch(e){}
      b.textContent = 'Idioma ' + idioma.toUpperCase() + ' · traductor ' + Math.round(est.ms) + ' ms · ' + est.textos + ' textos · mayor parada ' + Math.round(est.pausa) + ' ms'
        + (est.tareas ? ' · tareas largas ' + Math.round(est.tareas) + ' ms' : '') + ' · diccionarios ' + Math.round(dic) + ' ms · abierta hace ' + Math.round(performance.now() / 1000) + ' s';
    }, 1000);
  }

  function arrancar(){
    ponerSelectores();
    cronometro();
    if(T){ expandir(document.body); programar(); }
    new MutationObserver(lista => {
      ponerSelectores();
      if(!T) return;
      for(const m of lista){
        if(m.type === 'characterData') cola.push(m.target);
        else if(m.type === 'attributes') atributos(m.target);
        else m.addedNodes.forEach(expandir);
      }
      if(cola.length) programar();
    }).observe(document.body, T ? { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS } : { childList: true, subtree: true });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
