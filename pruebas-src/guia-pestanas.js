/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Guía de la primera vez: carteles que salen solos, uno por pestaña (norma de Carlos, 29-nov-2026) ---
// Al abrir la app por primera vez sale un cartel que explica las 4 pestañas (y Inicio).
// Después, la primera vez que el jugador entra en Jugar, Liga o Mi cuenta, sale el cartel de esa pestaña.
// Cada cartel se queda unos 8 segundos (más si el texto es largo) con una rayita de tiempo, y se quita solo.
// Tocar el cartel lo quita antes. «Saltar» apaga todos los demás. Cada cartel sale UNA sola vez por jugador:
// se guarda en su cuenta (le vale en cualquier móvil) y también en este móvil.
// Solo carteles escritos, sin voz.
(function(){
  const CLAVE = 'acgolfGuia';
  const VERSION = 1;   // si se añade una pestaña o una función nueva, se añade un cartel nuevo con otra clave y solo sale ese
  const client = (typeof initSupabase === 'function') ? initSupabase() : null;

  const CARTELES = {
    inicio: { t: 'Tu app ahora tiene 4 pestañas', s: 'Las tienes aquí abajo: Inicio, Jugar, Liga y Mi cuenta. Ahora estás en Inicio: lo de hoy.', foco: () => document.getElementById('inNav'), abajo: false },
    jugar:  { t: 'Jugar', s: 'Aquí empieza la partida. Pulsa el botón rojo para crearla.', foco: () => document.querySelector('#jgPant .jg-crear') },
    liga:   { t: 'Liga', s: 'Aquí ves quién va primero y cuántos puntos lleva cada uno.', foco: () => { const t = document.getElementById('lgTop'); return t && !t.hidden ? t : document.querySelector('#lgPant .lg-card'); } },
    cuenta: { t: 'Mi cuenta', s: 'Aquí está tu hándicap, tus partidas y tus datos.', foco: () => document.querySelector('#cnPant .cn-card, #cnPant .cn-row') }
  };

  let vistos = {};      // {inicio:1, jugar:1, ...} o {saltar:1}
  let listo = false, activo = null, relojes = [];
  const $ = id => document.getElementById(id);
  const seVe = e => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';

  const leerMovil = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch(e){ return {}; } };
  async function guardar(){
    try { localStorage.setItem(CLAVE, JSON.stringify(vistos)); } catch(e){}
    if(client){ try { await client.auth.updateUser({ data: { guia: vistos } }); } catch(e){} }
  }

  function quitar(){
    relojes.forEach(clearTimeout); relojes = [];
    const c = $('gpCartel'), a = $('gpAro');
    if(c){ c.classList.add('fuera'); setTimeout(() => c.remove(), 320); }
    if(a) a.remove();
    activo = null;
  }

  function pestanaActual(){
    const nav = $('inNav'); if(!nav) return '';
    const on = nav.querySelector('.in-tab.on');
    return on ? on.dataset.tab : '';
  }

  // ¿Se puede enseñar un cartel ahora? Nada encima: ni la entrada, ni la apertura, ni ventanas ni pantallas de marcar.
  function libre(){
    const nav = $('inNav');
    if(!seVe(nav)) return false;
    const gate = $('cuentaGate'); if(gate && !gate.hidden) return false;
    if($('aperturaOverlay') || $('anuncioOverlay') || $('ayAviso')) return false;
    if(document.querySelector('.modal-overlay:not([hidden])') && Array.from(document.querySelectorAll('.modal-overlay:not([hidden])')).some(o => getComputedStyle(o).display !== 'none')) return false;
    const act = document.querySelector('.screen.active');
    if(act && act.dataset.screen !== '0') return false;
    return true;
  }

  function mostrar(clave){
    const d = CARTELES[clave]; if(!d || activo) return;
    activo = clave;
    vistos[clave] = VERSION; guardar();
    const palabras = (d.t + ' ' + d.s).split(/\s+/).length;
    const ms = Math.max(8000, palabras * 480);
    const c = document.createElement('div');
    c.id = 'gpCartel'; c.className = 'gp-cartel' + (d.abajo === false ? ' gp-alto' : '');
    c.setAttribute('role', 'status');
    c.innerHTML = '<b>' + d.t + '</b><span>' + d.s + '</span><i class="gp-barra"><i style="animation-duration:' + ms + 'ms"></i></i>'
      + '<button type="button" class="gp-saltar" id="gpSaltar">Saltar</button>';
    document.body.appendChild(c);
    c.addEventListener('click', ev => { if(ev.target.id === 'gpSaltar') return; quitar(); });
    $('gpSaltar').onclick = ev => { ev.stopPropagation(); vistos.saltar = VERSION; guardar(); quitar(); };
    // Aro dorado alrededor de lo que se explica
    try {
      const foco = d.foco && d.foco();
      if(seVe(foco)){
        const r = foco.getBoundingClientRect();
        const a = document.createElement('div');
        a.id = 'gpAro'; a.className = 'gp-aro';
        a.style.cssText = 'left:' + (r.left - 4) + 'px;top:' + (r.top - 4) + 'px;width:' + (r.width + 8) + 'px;height:' + (r.height + 8) + 'px';
        document.body.appendChild(a);
      }
    } catch(e){}
    relojes.push(setTimeout(quitar, ms));
  }

  function mirar(){
    if(!listo || vistos.saltar) return;
    if(activo){
      // Si el jugador cambia de pestaña o se abre algo encima, el cartel se va
      if(pestanaActual() !== activo || !libre()) quitar();
      return;
    }
    if(!libre()) return;
    const p = pestanaActual();
    if(!CARTELES[p] || vistos[p]) return;
    // El de las 4 pestañas va siempre antes que el de las demás
    if(p !== 'inicio' && !vistos.inicio){ mostrar('inicio'); return; }
    mostrar(p);
  }

  async function arrancar(){
    for(let i = 0; i < 80 && !window.miPerfil; i++) await new Promise(r => setTimeout(r, 500));
    if(!window.miPerfil) return;
    vistos = leerMovil();
    if(client){
      try {
        const { data } = await client.auth.getUser();
        const g = data && data.user && data.user.user_metadata && data.user.user_metadata.guia;
        if(g && typeof g === 'object') vistos = Object.assign({}, vistos, g);
      } catch(e){}
    }
    try { localStorage.setItem(CLAVE, JSON.stringify(vistos)); } catch(e){}
    listo = true;
    setInterval(() => { try { mirar(); } catch(e){} }, 700);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();

  // Para el revisor y para ver la guía otra vez (Mi cuenta podrá llamarla): window.acgolfGuia.repetir()
  window.acgolfGuia = {
    repetir: () => { vistos = {}; try { localStorage.removeItem(CLAVE); } catch(e){} guardar(); quitar(); listo = true; },
    mostrar
  };
})();
