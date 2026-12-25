/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
/* Abrir la app sin cobertura: el móvil guarda la última copia de las partidas que se han abierto.
   Si la base de datos no contesta, se usa esa copia; los golpes apuntados suben solos al volver la red (grupos.js). */
(function(){
  const CLAVE = 'acgolfPartidasGuardadas', ESPERA = 6000;
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch(e){ return {}; } };
  const esFalloRed = e => !!e && /failed to fetch|load failed|network|fetch|tiempo de espera|timeout/i.test(String((e && (e.message || e.name)) || e));

  // Guarda la partida (se conservan las 3 últimas)
  function guardar(fila){
    if(!fila || !fila.code) return;
    try {
      const todo = leer();
      todo[fila.code] = { t: Date.now(), fila };
      Object.keys(todo).sort((a, b) => todo[b].t - todo[a].t).slice(3).forEach(k => delete todo[k]);
      localStorage.setItem(CLAVE, JSON.stringify(todo));
    } catch(e){}
  }
  // Pone al día los golpes de una copia con lo último que se sabe del servidor
  window.acgolfPartidaAlDia = function(id, matchGroups){
    const x = Object.values(leer()).find(x => x.fila.id === id);
    if(x) guardar(Object.assign({}, x.fila, { match_groups: matchGroups }));
  };

  // La consulta de una partida por su código, con la copia del móvil como respaldo
  window.acgolfPartidaGuardada = async function(code, consulta){
    const copia = leer()[code];
    let r;
    try {
      r = copia
        ? await Promise.race([Promise.resolve(consulta), new Promise(ok => setTimeout(() => ok({ data: null, error: { message: 'tiempo de espera' } }), navigator.onLine === false ? 300 : ESPERA))])
        : await consulta;
    } catch(e){ r = { data: null, error: e }; }
    if(r && r.data){ guardar(r.data); return r; }
    if(copia && esFalloRed(r && r.error)) return { data: copia.fila, error: null, sinRed: true };
    return r;
  };

  // ---------- Botón «Seguir la partida» cuando no hay cobertura ----------
  const reciente = () => Object.values(leer()).filter(x => Date.now() - x.t < 12 * 3600 * 1000).sort((a, b) => b.t - a.t)[0];
  // Lo último que se abrió: una partida normal o el partido de la Ryder
  function masNuevo(){
    const x = reciente(), y = window.acgolfRyderGuardada && window.acgolfRyderGuardada();
    return y && Date.now() - y.t < 12 * 3600 * 1000 && (!x || y.t > x.t) ? { ryder: y } : x;
  }
  let boton = null;
  function pintar(){
    const x = masNuevo();
    const inicio = document.querySelector('.screen.active');
    const ver = !!x && navigator.onLine === false && !!inicio && inicio.dataset.screen === '0' && !!window.miPerfil;
    if(!ver){ if(boton) boton.hidden = true; return; }
    if(!boton){
      boton = document.createElement('button');
      boton.type = 'button';
      boton.id = 'sinRedSeguir';
      boton.style.cssText = 'display:block;width:calc(100% - 32px);margin:0 16px 14px;position:relative;z-index:5;padding:16px;border-radius:999px;border:0;background:linear-gradient(180deg,#EBCF85,#C9A24B);color:#111316;font:800 18px/1.25 Archivo, Barlow, sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)';
      boton.addEventListener('click', async () => {
        const y = masNuevo(); if(!y) return;
        if(y.ryder){ window.acgolfRyder.abrirPartido(y.ryder.code, y.ryder.i); return; }
        const r = await joinSharedRound(y.fila.code);
        if(r && r.ok){ boton.hidden = true; goTo(3); }
      });
    }
    const texto = x.ryder ? 'Sin cobertura · Seguir mi Ryder ›' : 'Sin cobertura · Seguir la partida ›';
    if(boton.textContent !== texto) boton.textContent = texto;
    // Va dentro del Inicio (no flotando): así no tapa nada
    const crear = Array.from(inicio.querySelectorAll('button')).find(b => b !== boton && /^crear partida$/i.test(b.textContent.trim()) && b.offsetParent);
    if(crear){ if(crear.previousElementSibling !== boton) crear.parentNode.insertBefore(boton, crear); }
    else if(!boton.isConnected) inicio.prepend(boton);
    boton.hidden = false;
  }
  setInterval(pintar, 1000);
  window.addEventListener('offline', pintar);
  window.addEventListener('online', pintar);

  // En pruebas, el móvil guarda también la app (en acgolf.es ya lo hace instalar.js)
  if('serviceWorker' in navigator && (/\/pruebas\//.test(location.pathname) || location.hostname === 'localhost'))
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
