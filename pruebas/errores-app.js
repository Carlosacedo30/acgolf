/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Aviso de errores (Carlos, 25-dic-2026): si a un jugador le falla la app, se apunta y lo ve el super administrador.
// Se guarda el fallo, la pantalla y el tipo de móvil. Nada de golpes, correos ni claves.
(function(){
  const COLA = 'acgolfErrores', vistos = new Set(); let enviados = 0;
  const limpio = t => String(t == null ? '' : t).replace(/(https?:\/\/[^\s?#]+)[?#][^\s:]*/g, '$1').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(correo)').slice(0, 300);
  const leer = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch(e){ return []; } };
  const guardar = l => { try { localStorage.setItem(COLA, JSON.stringify(l.slice(-10))); } catch(e){} };
  // Sentry (Carlos, 26-dic-2026): el mismo aviso llega a Sentry con las líneas de código donde falló.
  // SOLO en la web de pruebas. No se manda nombre, correo, golpes ni grupo, y no se carga ningún programa de fuera.
  const SENTRY = 'https://o4512668014346240.ingest.de.sentry.io/api/4512668045410384/envelope/?sentry_version=7&sentry_key=e0b1142e4bb72e158f19a96922bed9de';
  function aSentry(mensaje, donde, pila){
    if(!/\/pruebas\//.test(location.pathname)) return;
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      const marcos = String(pila || '').split('\n').map(l => l.match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/)).filter(Boolean)
        .slice(0, 15).map(m => ({ filename: limpio(m[1]), lineno: +m[2], colno: +m[3] })).reverse();
      const ua = navigator.userAgent;
      const suceso = { event_id: id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error', environment: 'pruebas',
        exception: { values: [{ type: 'Error', value: mensaje, stacktrace: marcos.length ? { frames: marcos } : undefined }] },
        tags: { pantalla: donde || 'sin pantalla', movil: /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Ordenador' } };
      fetch(SENTRY, { method: 'POST', keepalive: true, referrerPolicy: 'no-referrer',
        body: JSON.stringify({ event_id: id }) + '\n{"type":"event"}\n' + JSON.stringify(suceso) }).catch(() => {});
    } catch(e){ /* un aviso nunca puede estropear la app */ }
  }
  function apuntar(mensaje, donde, pila){
    const m = limpio(mensaje);
    // Sin cobertura o avisos sueltos del navegador no son fallos de la app
    if(!m || /^Script error|ResizeObserver|Failed to fetch|Load failed|NetworkError|AbortError|network connection/i.test(m)) return;
    if(vistos.has(m) || vistos.size >= 5) return;
    vistos.add(m);
    aSentry(m, limpio(donde), pila);
    const l = leer();
    l.push({ p_mensaje: m, p_donde: limpio(donde), p_version: (document.querySelector('script[src*="app-"]')?.getAttribute('src') || '').slice(0, 60), p_movil: navigator.userAgent.slice(0, 200) });
    guardar(l);
    setTimeout(enviar, 1500);
  }
  let enviando = false;
  async function enviar(){
    if(enviando || navigator.onLine === false || typeof initSupabase !== 'function') return;
    enviando = true;
    try {
      const c = initSupabase();
      let l = leer();
      while(c && l.length && enviados < 10){
        const { error } = await c.rpc('registrar_error', l[0]);
        if(error) break;
        enviados++; l = leer().slice(1); guardar(l);
      }
    } catch(e){ /* se queda guardado para la próxima vez */ }
    enviando = false;
  }
  const pantalla = () => { const s = document.querySelector('.screen.active'); return s ? 'pantalla ' + s.dataset.screen : ''; };
  window.addEventListener('error', ev => { if(ev && ev.message) apuntar(ev.message, pantalla() + ' · ' + String(ev.filename || '').split('/').pop() + ':' + (ev.lineno || 0), ev.error && ev.error.stack); });
  window.addEventListener('unhandledrejection', ev => { const r = ev && ev.reason; apuntar((r && (r.message || r.details)) || r, pantalla(), r && r.stack); });
  window.addEventListener('online', enviar);
  setTimeout(enviar, 8000);

  // ---- Lo que ve solo el super administrador, en el Inicio ----
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  let lista = null, pedido = 0;
  function abrir(){
    const ov = document.createElement('div'); ov.id = 'errOv';
    ov.innerHTML = '<div class="err-caja"><h3>Fallos de la app · 7 días</h3><div class="err-lista">' + lista.map(x =>
      '<div class="err-uno"><b>' + esc(x.quien) + '</b><small>' + new Date(x.creado).toLocaleString('es-ES', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })
      + ' · ' + (/iPhone|iPad/.test(x.movil || '') ? 'iPhone' : /Android/.test(x.movil || '') ? 'Android' : 'Ordenador') + '</small><span>' + esc(x.mensaje) + '</span><small>' + esc(x.donde) + '</small></div>').join('')
      + '</div><button type="button" class="err-cerrar">Cerrar</button></div>';
    ov.querySelector('.err-cerrar').onclick = () => ov.remove();
    document.body.appendChild(ov);
  }
  async function revisarSuper(){
    const inicio = document.querySelector('.screen[data-screen="0"] .screen-content') || document.querySelector('.screen[data-screen="0"]');
    let b = document.getElementById('errAviso');
    const es = !!(window.miPerfil && window.miPerfil.es_super);
    if(!es || !inicio){ if(b) b.remove(); return; }
    if(Date.now() - pedido > 5 * 60 * 1000){
      pedido = Date.now();
      try { const { data } = await initSupabase().rpc('errores_recientes'); lista = Array.isArray(data) ? data : []; } catch(e){ lista = []; }
    }
    b = document.getElementById('errAviso');
    if(!lista || !lista.length){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement('button'); b.type = 'button'; b.id = 'errAviso'; b.onclick = abrir; const ref = document.getElementById('homeEnMarcha'); if(ref && ref.parentNode) ref.parentNode.insertBefore(b, ref); else inicio.prepend(b); }
    const txt = '⚠️ Fallos de la app: ' + lista.length + ' ›';
    if(b.textContent !== txt) b.textContent = txt;
  }
  // «Modo administrador»: solo lo ven los administradores
  function botonAdmin(){
    const b = document.getElementById('adminModeBtn');
    if(!b) return;
    const si = !!(window.miPerfil && (window.miPerfil.es_admin || window.miPerfil.es_super));
    b.classList.toggle('solo-admin-oculto', !si);
  }
  setInterval(botonAdmin, 500);
  setInterval(revisarSuper, 2000);
})();
