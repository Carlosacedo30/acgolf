/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Guía de la primera vez: carteles que salen solos, botón por botón (norma de Carlos, 29-nov-2026) ---
// La primera vez que el jugador entra en una pestaña (Inicio, Jugar, Liga o Mi cuenta) la pantalla se oscurece un poco
// y se va resaltando, uno detrás de otro, cada botón importante con su explicación. En Inicio, antes, un cartel
// explica las 4 pestañas. Cada paso se queda unos 7 segundos (más si el texto es largo), con una rayita de tiempo,
// y pasa solo al siguiente. Tocar el cartel salta al siguiente paso; «Saltar» apaga todo. Cada pestaña se explica UNA
// sola vez por jugador: se guarda en su cuenta (user_metadata.guia, le vale en cualquier móvil) y en este móvil.
// Solo carteles escritos, sin voz. Si un botón no está a la vista (por ejemplo el de administrador), se salta ese paso.
(function(){
  const CLAVE = 'acgolfGuia';
  const VERSION = 2;   // al añadir una pestaña o función nueva se añade un paso nuevo
  const client = (typeof initSupabase === 'function') ? initSupabase() : null;
  const $ = id => document.getElementById(id);
  const seVe = e => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const limpio = e => (e.textContent || '').replace(/\s+/g, ' ').trim();

  // Busca el botón (o, si no, la tarjeta) visible de una pantalla cuyo texto empieza como se indica
  function fila(raiz, rx){
    const r = typeof raiz === 'string' ? document.querySelector(raiz) : raiz; if(!r) return null;
    for(const sel of ['button, a, [role="button"]', '.in-liga, .ip-card, .lg-card, .cn-card']){
      const e = Array.from(r.querySelectorAll(sel)).find(x => seVe(x) && rx.test(limpio(x)));
      if(e) return e;
    }
    return null;
  }
  const INI = '.screen[data-screen="0"]';

  const PASOS = {
    inicio: [
      { t: 'Tu app ahora tiene 4 pestañas', s: 'Las tienes aquí abajo: Inicio, Jugar, Liga y Mi cuenta. Ahora estás en Inicio: lo de hoy.', foco: () => $('inNav') },
      { t: 'Crear partida', s: 'Aquí puedes crear tus partidas directamente.', foco: () => fila(INI, /^Crear partida/i) },
      { t: 'Organizar un partido', s: '¿Quieres quedar con amigos? Organiza un partido y que se apunten.', foco: () => fila(INI, /^Organizar (un )?partido/i) },
      { t: 'Tus partidos', s: 'Aquí te aparecerán tus partidos pendientes y los datos de tu última partida.', foco: () => Array.from(document.querySelectorAll(INI + ' .lm-card, ' + INI + ' #convHome .ip-card')).find(seVe) },
      { t: 'Tu liga', s: 'Aquí ves tu puesto en la liga. Púlsalo para ver la clasificación.', foco: () => document.querySelector(INI + ' .in-liga') }
    ],
    jugar: [
      { t: 'Crear partida', s: 'Empieza aquí una partida nueva con tus amigos.', foco: () => document.querySelector('#jgPant .jg-crear') },
      { t: 'Organizar partidos', s: 'Avisa a tu grupo para quedar y que se apunten.', foco: () => fila('#jgPant', /^Organizar partidos/i) },
      { t: 'Próximos partidos', s: 'Mira las fechas, las horas y quién se ha apuntado.', foco: () => fila('#jgPant', /^Pr[oó]ximos partidos/i) },
      { t: 'Cartas', s: 'Un juego de cartas para reíros en el campo.', foco: () => fila('#jgPant', /^Cartas/i) },
      { t: 'Las Vegas', s: 'Por parejas: los dos golpes se juntan en un número. Un 4 y un 5 es un 45.', foco: () => fila('#jgPant', /^Las Vegas/i) },
      { t: 'Modo entrenamiento', s: 'Juega hoyo a hoyo, apunta tus golpes y al final te doy un consejo.', foco: () => fila('#jgPant', /^Modo entrenamiento/i) },
      { t: 'Ryder Cup', s: 'Equipos contra equipos, como los profesionales.', foco: () => fila('#jgPant', /^Ryder Cup/i) },
      { t: 'Campos de golf', s: 'Busca tu campo antes de salir.', foco: () => fila('#jgPant', /^Campos de golf/i) }
    ],
    liga: [
      { t: 'Ligas del grupo', s: 'Toca una liga para ver su clasificación y mandarla por WhatsApp.', foco: () => { const t = $('lgLigas'); return seVe(t) ? t : document.querySelector('#lgPant .lg-card'); } },
      { t: 'Salón de campeones', s: 'Los campeones de cada liga.', foco: () => fila('#lgPant', /^Sal[oó]n de campeones/i) },
      { t: 'Medallas', s: 'Las medallas que vas ganando jugando.', foco: () => fila('#lgPant', /^Medallas/i) }
    ],
    cuenta: [
      { t: 'Mi hándicap', s: 'Tu hándicap y cómo se calcula.', foco: () => fila('#cnPant', /^Mi h[aá]ndicap/i) },
      { t: 'Tus últimas partidas', s: 'Tus tarjetas y tus resultados.', foco: () => fila('#cnPant', /^(Mis )?[uú]ltimas partidas/i) },
      { t: '¿Cómo jugué?', s: 'El resumen de tu última partida, con gráficas.', foco: () => fila('#cnPant', /^¿C[oó]mo jugu[eé]/i) },
      { t: 'Invitar amigos', s: 'Invita a tus amigos para que se unan a tu grupo.', foco: () => fila('#cnPant', /^Invitar amigos/i) },
      { t: 'Mi perfil', s: 'Cambia tu foto, tu contraseña y tus datos.', foco: () => fila('#cnPant', /^(Mi perfil|Foto o avatar)/i) },
      { t: 'Avisos', s: 'Elige cómo quieres que te avisemos.', foco: () => fila('#cnPant', /^Avisos/i) },
      { t: 'Ayuda', s: 'Si algo no te funciona, escríbenos. Aquí también están el manual y las reglas.', foco: () => fila('#cnPant', /^(Ayuda|Escribir a soporte)/i) }
    ]
  };
  const hayFoco = p => { try { return seVe(p.foco()); } catch(e){ return false; } };

  let vistos = {};      // {inicio:2, jugar:2, ...} o {saltar:2}
  let listo = false, activo = null, relojes = [], raf = 0;

  const leerMovil = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch(e){ return {}; } };
  async function guardar(){
    try { localStorage.setItem(CLAVE, JSON.stringify(vistos)); } catch(e){}
    if(client){ try { await client.auth.updateUser({ data: { guia: vistos } }); } catch(e){} }
  }

  function quitar(){
    relojes.forEach(clearTimeout); relojes = [];
    cancelAnimationFrame(raf); raf = 0;
    activo = null;
    const c = $('gpCartel'), a = $('gpAro');
    if(c){ c.classList.add('fuera'); setTimeout(() => { if(!activo && c.parentNode) c.remove(); }, 320); }
    if(a) a.remove();
  }

  function pestanaActual(){
    const nav = $('inNav'); if(!nav) return '';
    const on = nav.querySelector('.in-tab.on');
    return on ? on.dataset.tab : '';
  }

  // ¿Se puede enseñar un cartel ahora? Nada encima: ni la entrada, ni la apertura, ni ventanas ni pantallas de marcar.
  function libre(){
    if(!seVe($('inNav'))) return false;
    const gate = $('cuentaGate'); if(gate && !gate.hidden) return false;
    if($('aperturaOverlay') || $('anuncioOverlay') || $('ayAviso')) return false;
    if(Array.from(document.querySelectorAll('.modal-overlay:not([hidden])')).some(o => getComputedStyle(o).display !== 'none')) return false;
    const act = document.querySelector('.screen.active');
    if(act && act.dataset.screen !== '0') return false;
    return true;
  }

  // El aro sigue al botón aunque la pantalla se deslice; el cartel va arriba si el botón está abajo, y al revés
  function seguir(foco){
    const a = $('gpAro'), c = $('gpCartel'); if(!a || !foco) return;
    const r = foco.getBoundingClientRect();
    a.style.left = (r.left - 5) + 'px'; a.style.top = (r.top - 5) + 'px';
    a.style.width = (r.width + 10) + 'px'; a.style.height = (r.height + 10) + 'px';
    if(c){ const enMitadBaja = (r.top + r.height / 2) > window.innerHeight * 0.5; c.classList.toggle('gp-arriba', enMitadBaja); }
    raf = requestAnimationFrame(() => seguir(foco));
  }

  function paso(clave, i){
    const lista = PASOS[clave];
    while(i < lista.length && !hayFoco(lista[i])) i++;   // salta los pasos cuyo botón no está a la vista
    if(i >= lista.length){ quitar(); return; }
    const d = lista[i], foco = d.foco();
    const total = lista.filter(hayFoco).length, hechos = lista.slice(0, i).filter(hayFoco).length;
    relojes.forEach(clearTimeout); relojes = []; cancelAnimationFrame(raf);
    const ms = Math.max(7000, (d.t + ' ' + d.s).split(/\s+/).length * 480);
    let c = $('gpCartel');
    if(!c){ c = document.createElement('div'); c.id = 'gpCartel'; c.setAttribute('role', 'status'); document.body.appendChild(c); }
    c.className = 'gp-cartel';
    c.innerHTML = '<em class="gp-n">' + (hechos + 1) + ' de ' + total + '</em><b>' + d.t + '</b><span>' + d.s + '</span>'
      + '<i class="gp-barra"><i style="animation-duration:' + ms + 'ms"></i></i><button type="button" class="gp-saltar" id="gpSaltar">Saltar</button>';
    c.onclick = ev => { if(ev.target.id === 'gpSaltar') return; paso(clave, i + 1); };
    $('gpSaltar').onclick = ev => { ev.stopPropagation(); vistos.saltar = VERSION; guardar(); quitar(); };
    let a = $('gpAro'); if(!a){ a = document.createElement('div'); a.id = 'gpAro'; a.className = 'gp-aro'; document.body.appendChild(a); }
    try { if(foco !== $('inNav')) foco.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch(e){}
    seguir(foco);
    relojes.push(setTimeout(() => paso(clave, i + 1), ms));
  }

  function mostrar(clave){
    if(!PASOS[clave] || activo) return;
    activo = clave;
    vistos[clave] = VERSION; guardar();
    paso(clave, 0);
  }

  function mirar(){
    if(!listo || vistos.saltar) return;
    if(activo){
      if(pestanaActual() !== activo || !libre()) quitar();   // si cambia de pestaña o se abre algo encima, la guía se va
      return;
    }
    if(!libre()) return;
    const p = pestanaActual();
    if(!PASOS[p] || vistos[p]) return;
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
    // Enlace de prueba: ...?guia=1 vuelve a empezar la guía (para ver los carteles otra vez)
    try {
      const q = new URLSearchParams(location.search);
      if(q.get('guia') === '1'){ vistos = {}; q.delete('guia'); const rest = q.toString(); history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); await guardar(); }
    } catch(e){}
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
