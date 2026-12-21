/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- «acgolf TV»: la partida en directo como una emisión de tele, con Lola y Curro en su mesa ---
// Va encima de «Seguir en vivo» (en-vivo.js), solo mientras la partida está en juego.
//  · Pantalla 16:9: logo del canal, «● EN DIRECTO», el líder grande, marcador abajo y reloj de la partida.
//  · Abajo a la derecha, la mesa de Lola y Curro (vídeo): el que habla se mueve; entre frase y frase, quietos.
//  · Al entrar: saludo con el nombre del que mira y unos 40 segundos contando cómo va la partida.
//    Son frases grabadas una vez con sus voces de siempre (carpeta «voces-directo» del servidor) que se juntan
//    según la partida. Nombres grabados: los del grupo; si no está el nombre, «¡Hola, campeón!».
(function(){
  // Avance de la partida según el hoyo de salida de cada grupo (pos = hoyos jugados en orden, num = número de hoyo en que va)
  const NH = t => (t && t[0] && t[0].g && t[0].g.nueve) ? 9 : 18;   // partida de 9 hoyos: todo sobre 9
  const avance = t => t.reduce((a, x) => (x.pos || 0) > a.pos ? { pos: x.pos, num: x.ultimo } : a, { pos: 0, num: 0 });

  'use strict';
  const VOCES = 'https://svnkgmbfanwftncopqjg.supabase.co/storage/v1/object/public/voces-directo/v1/';
  // Nombres con voz (de Lola). Clave: primer nombre sin acentos. Otras formas → el grabado.
  const NOMBRES = ['alvaro','carlos','fernando','francisco','jesus','jose','juan','lorenzo','manuel','rafael','camilo','emilio','jorge','maria','segundo','antonio','ivan','javier','aitor','carlitos','cesar','chente','covadonga','enrique','isidro','juanma','miguel','moises'];
  const APODOS = { fco:'francisco', paco:'francisco', pepe:'jose', manu:'manuel', manolo:'manuel', rafa:'rafael', chema:'jose', toni:'antonio', antoñito:'antonio', migue:'miguel', kike:'enrique', quique:'enrique', javi:'javier', juanmi:'juanma' };
  // Voces nuevas (24-nov-2026): frases y nombres grabados con la voz de Lola y Curro. Viven en su propia carpeta.
  const VOCES_X = 'https://qjtsjcfalettgvrlwwnr.supabase.co/storage/v1/object/public/voces-directo/v1/';
  const NUEVOS = ['n-javier','n-aitor','n-carlitos','n-cesar','n-chente','n-covadonga','n-enrique','n-isidro','n-juanma','n-miguel','n-moises'];
  const esNueva = k => k.indexOf('x-') === 0 || NUEVOS.indexOf(k) >= 0;
  // Los números de hoyo y sus frases (x-hoyo-a, x-hoyo-b, x-h1…x-h18) viven en la carpeta voz-hoyos/ de la propia web
  const esHoyo = k => /^x-(hoyo-[ab]|h\d+)$/.test(k);
  const urlVoz = k => /^r-/.test(k) ? 'tele-res/voz/' + k.slice(2) + '.mp3?v=1' : esHoyo(k) ? 'voz-hoyos/' + k + '.mp3?v=2' : (esNueva(k) ? VOCES_X : VOCES) + k + '.mp3';
  // Vídeos nuevos del plató (28-nov-2026): Lola y Curro oficiales juntos en la mesa; la boca se mueve solo cuando suena la voz
  const VIDEOS = { lola: ['tv-mesa-b.mp4?v=1'], curro: ['tv-mesa-curro.mp4?v=1'] };

  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  // En Foursome/Scramble cada pareja llega como un solo nombre unido: «Carlos … / Jose Moises …».
  // corto() lo reconoce y muestra «Carlos y Jose»; la voz grabada sigue buscándose por el primer
  // nombre de la pareja (primeraPalabra), igual que antes.
  const primeraPalabra = n => String(n || '').trim().split(/\s+/)[0] || String(n || '');
  const esEquipo = n => String(n || '').includes(' / ');
  const corto = n => esEquipo(n) ? n.split(' / ').map(primeraPalabra).filter(Boolean).join(' y ') : primeraPalabra(n);
  const largo = n => esEquipo(n) ? corto(n) : String(n || '').trim().split(/\s+/).slice(0, 2).join(' ');   // «Pepe García»; parejas «Carlos y Jose»
  const signo = d => d === 0 ? 'E' : (d > 0 ? '+' : '−') + Math.abs(d);
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || (() => { try { return localStorage.getItem('golfAppConvMe') || ''; } catch(e){ return ''; } })();
  function claveNombre(n){
    const k = norm(primeraPalabra(n)).replace(/[^a-zñ]/g, '');
    const k2 = APODOS[k] || k;
    return NOMBRES.includes(k2) ? 'n-' + k2 : null;
  }
  // ---------- Frases nuevas (24-nov-2026) ----------
  // Cada frase con nombre va por trozos: el trozo de quien habla, el nombre (voz de Lola) y el trozo de quien sigue.
  // Cada vez sale una distinta (al azar) para que no se repitan; si el nombre no está grabado, solo las frases sin nombre.
  // Sin repetir (29-nov, Carlos): se recuerdan las últimas frases usadas (también de una emisión a otra) y siempre sale la que hace más tiempo que no suena.
  // La clave de cada frase no lleva el nombre del jugador: así rota el tipo de frase aunque cambie el nombre.
  let histAz = []; try { histAz = JSON.parse(localStorage.getItem('acgolfTeleHist') || '[]'); if(!Array.isArray(histAz)) histAz = []; } catch(e){ histAz = []; }
  const sigAz = x => Array.isArray(x) ? x.map(sigAz).join('|') : (x && x.clips ? x.q + ':' + (x.clip || '') + x.clips.filter(c => String(c).indexOf('n-') !== 0).join('+') : String(x));
  const azar = l => {
    const sg = l.map(sigAz), ult = sg.map(k => histAz.lastIndexOf(k)), min = Math.min.apply(null, ult);
    const cand = []; ult.forEach((u, i) => { if(u === min) cand.push(i); });
    const i = cand[Math.floor(Math.random() * cand.length)];
    histAz.push(sg[i]); if(histAz.length > 80) histAz = histAz.slice(-80);
    try { localStorage.setItem('acgolfTeleHist', JSON.stringify(histAz)); } catch(e){}
    return l[i];
  };
  const Lp = (clips, rot) => ({ q: 'lola', clips: [].concat(clips).filter(Boolean), rot });
  const Cp = (clips, rot) => ({ q: 'curro', clips: [].concat(clips).filter(Boolean), rot });
  // Vídeos con la boca ajustada a la voz (21-dic-2026): se ven tal cual, con su propio sonido. Si no se pueden reproducir, suena la frase de siempre (clips).
  const CLIPS = 'tele-res/';
  const Lv = (clip, rot, clips) => ({ q: 'lola', clip, clips: [].concat(clips || []).filter(Boolean), rot });
  const Cv = (clip, rot, clips) => ({ q: 'curro', clip, clips: [].concat(clips || []).filter(Boolean), rot });
  const ULT = '';   // sin «ÚLTIMA HORA» (suena a telediario, 21-dic-2026)
  function pasosBirdie(kn, rot, aguila){
    const v = [[Lp('l-birdie', rot), Cp('c-birdie', rot)]];
    if(aguila){
      v.push([Lp('x-aguila-b', rot)]);
      v.push([Cp('r-directo-aguila-A', rot)]);   // voces nuevas 21-dic-2026
      if(kn) v.push([Lp(['r-directo-aguila-B-pre', kn], rot)]);
      if(kn){ v.push([Cp('x-aguila-a1', rot), Lp(kn, rot), Cp('x-aguila-a2', rot)]); v.push([Cp('x-aguila-c1', rot), Lp(kn, rot)]); }
    } else {
      v.push([Lp('x-birdie-c', rot)]);
      v.push([Cp('r-directo-birdie-B', rot)]);   // voces nuevas 21-dic-2026
      if(kn){
        v.push([Lp(['r-directo-birdie-A-pre', kn, 'r-directo-birdie-A-post'], rot)]);
        v.push([Lp(['x-birdie-a1', kn, 'x-birdie-a2'], rot)]);
        v.push([Lp(kn, rot), Cp('x-birdie-b2', rot)]);
        v.push([Cp('x-birdie-d1', rot), Lp(kn, rot), Cp('x-birdie-d2', rot)]);
        v.push([Lp(['x-birdie-e1', kn, 'x-birdie-e2'], rot)]);
      }
    }
    return azar(v);
  }
  function pasosLider(kn, rot){
    const v = [[kn ? Lp(['l-manda', kn], rot) : null, Cp(azar(['c-eso-es-golf', 'c-como-un-tiro']), rot)].filter(Boolean)];
    v.push([Cp('r-directo-lider-B', rot)]);   // voces nuevas 21-dic-2026 (sin nombre)
    if(kn){
      v.push([Lp([kn, 'r-directo-lider-A'], rot)]);
      v.push([Lp(['x-lider-a1', kn, 'x-lider-a2'], rot)]);
      v.push([Lp(kn, rot), Cp('x-lider-b2', rot)]);
      v.push([Cp('x-lider-d1', rot), Lp(kn, rot), Cp('x-lider-d2', rot)]);
    }
    return azar(v);
  }
  // Cambio de líder (aviso en directo): siempre una frase distinta; la de Curro no lleva nombre
  function pasosCambio(kn, rot){
    const v = [[Cp('r-directo-cambio-B', rot)]];
    if(kn) v.push([Lp(['r-directo-cambio-A-pre', kn, 'r-directo-cambio-A-post'], rot)]);
    v.push(pasosLider(kn, rot));
    return azar(v);
  }
  const pasoEmpate = rot => azar([Cp('c-empate', rot), Cp('r-directo-empate-A', rot), Lp('r-directo-empate-B', rot)]);
  const pasoMitad = rot => azar([Lp('l-mitad', rot), Lp('r-directo-mitad-A', rot), Cp('r-directo-mitad-B', rot)]);
  const pasoUltimoHoyo = rot => azar([Lp('r-directo-ultimohoyo-A', rot), Cp('r-directo-ultimohoyo-B', rot)]);
  function pasosMalo(kn, rot){
    const v = [[Cp('c-atragantado', rot)], [Cp('x-malo-e', rot)]];
    if(kn){
      v.push([Cp('x-malo-a1', rot), Lp(kn, rot), Cp('x-malo-a2', rot)]);
      v.push([Lp(['x-malo-b1', kn, 'x-malo-b2'], rot)]);
      v.push([Cp('x-malo-c1', rot), Lp(kn, rot)]);
      v.push([Lp(['x-malo-d1', kn, 'x-malo-d2'], rot)]);
    }
    return azar(v);
  }
  const pasoFinal = rot => azar([Lp('l-final', rot), Lp('x-final-a', rot), Cp('x-final-b', rot), Lp('x-final-c', rot), Cp('x-final-d', rot), Cp('r-directo-final-A', rot), Lp('r-directo-final-B', rot)]);

  // ---------- Música de fondo (tv/musica.mp3 del servidor de pruebas): muy baja, en bucle, empieza con la primera voz ----------
  // Música con regulador de volumen (WebAudio): el iPhone no deja bajar el volumen de un <audio>.
  // Se baja el archivo con fetch (igual que las voces), se decodifica y se repite en bucle por un regulador de volumen.
  // El contexto de sonido se despierta dentro de un toque del dedo (desbloquear) y se pide que suene aunque el móvil esté en silencio.
  // ---------- Música de fondo ----------
  // Lo que fallaba: la voz y la música iban en DOS reproductores distintos y el iPhone solo deja sonar uno a la vez
  // (manda la voz y la música se queda muda). Ahora se prueban los dos caminos en el propio móvil:
  //  1) reproductor normal, y si se ve que no avanza de verdad,
  //  2) se pasa a WebAudio, que sí se mezcla con la voz. Se le dice al móvil que esto es «música» (audioSession)
  //     para que suene aunque tenga puesto el interruptor de silencio.
  // Sin botón: arranca con el primer toque del dedo en la pantalla.
  // La música de siempre, la del servidor: …/voces-directo/tv/musica.mp3
  // OJO: solo se cambia el «v1/» del final. El «/v1/» de «/storage/v1/object/» es parte de la dirección del
  // servidor y no se toca: cambiarlo fue el fallo por el que la música no sonó nunca (28-nov-2026).
  const MUSICA = VOCES_X.replace(/v1\/$/, 'tv/') + 'musica.mp3';
  const VOL_MUSICA = 0.12;   // bajita, de fondo (antes 0,3). En el iPhone solo se puede bajar por WebAudio: por eso el reproductor normal va en silencio
  let mEl = null, mCtx = null, mGain = null, mFuente = null, mBuf = null, mCarga = null;
  let mQuiere = false, mEstado = '', mModo = '', mVigila = null;
  function mSesion(){ try { if(navigator.audioSession) navigator.audioSession.type = 'playback'; } catch(e){} }
  function mElDa(){
    if(!mEl){
      mEl = new Audio(); mEl.loop = true; mEl.preload = 'auto'; mEl.setAttribute('playsinline', '');
      mEl.volume = VOL_MUSICA; mEl.muted = true;   // solo despierta el sonido en el toque; la música se oye por WebAudio (volumen controlable)
      mEl.onerror = () => { mEstado = 'sin-descarga'; };
      mEl.src = MUSICA;
    }
    return mEl;
  }
  function mCtxDa(){
    if(mCtx) return mCtx;
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
    try { mSesion(); mCtx = new AC(); mGain = mCtx.createGain(); mGain.gain.value = VOL_MUSICA; mGain.connect(mCtx.destination); } catch(e){ mCtx = null; }
    return mCtx;
  }
  function mBajar(){
    if(mCarga) return mCarga;
    mCarga = (async () => {
      const c = mCtxDa(); if(!c) throw new Error('sin webaudio');
      const r = await fetch(MUSICA); if(!r.ok) throw new Error('sin música');
      const ab = await r.arrayBuffer();
      return await new Promise((ok, mal) => { try { const p = c.decodeAudioData(ab, ok, mal); if(p && p.then) p.then(ok, mal); } catch(e){ mal(e); } });
    })();
    mCarga.catch(() => { mCarga = null; });
    return mCarga;
  }
  const mSuenaEl = () => !!mEl && !mEl.paused && mEl.currentTime > 0.25;
  const mSuena = () => mQuiere && (mModo === 'web' ? !!mFuente && !!mCtx && mCtx.state === 'running' : mSuenaEl());
  // Camino 2: WebAudio (se mezcla con la voz)
  async function mWeb(){
    const c = mCtxDa(); if(!c){ mEstado = 'sin-webaudio'; return; }
    if(c.state === 'suspended'){ try { await c.resume(); } catch(e){} }
    let buf; try { buf = mBuf = mBuf || await mBajar(); } catch(e){ mEstado = 'sin-descarga'; return; }
    if(!mQuiere) return;
    try { if(mFuente) mFuente.stop(); } catch(e){}
    try {
      mFuente = c.createBufferSource(); mFuente.buffer = buf; mFuente.loop = true; mFuente.connect(mGain);
      mGain.gain.cancelScheduledValues(c.currentTime);
      mGain.gain.setValueAtTime(0.0001, c.currentTime);
      mGain.gain.linearRampToValueAtTime(VOL_MUSICA, c.currentTime + 1.5);
      mFuente.start(0); mModo = 'web';
      try { mEl && mEl.pause(); } catch(e){}
      mEstado = c.state === 'running' ? 'suena' : 'sin-despertar';
    } catch(e){ mEstado = 'error'; }
  }
  // Mira si de verdad se está oyendo; si el reproductor normal no avanza, se cambia a WebAudio
  async function mComprobar(){
    if(!mQuiere) return;
    if(mModo === 'web'){ if(mSuena()) return; await mWeb(); }
    else {
      await mWeb();
      // Si WebAudio no ha podido, se oye el reproductor normal (en el iPhone no baja de volumen, pero suena)
      if(mModo !== 'web' && mEl){ try { mEl.muted = false; mEl.volume = VOL_MUSICA; if(mEl.paused) mEl.play().catch(() => {}); } catch(e){} mEstado = mSuenaEl() ? 'suena' : mEstado; }
    }
  }
  function musica(on, forzar){
    try {
      if(on && mFin && !forzar) return;
      if(on && forzar) mFin = false;
      if(!on){
        mFin = true;
        mQuiere = false; mEstado = ''; mModo = ''; clearInterval(mVigila); mVigila = null;
        try { if(mFuente){ mFuente.stop(); mFuente = null; } } catch(e){}
        try { if(mEl) mEl.pause(); } catch(e){}
        return;
      }
      mQuiere = true; mSesion();
      if(mSuena()) return;   // ya se está oyendo: nada que hacer
      // Si un intento anterior se quedó bloqueado (aún no se había tocado la pantalla), se vuelve a intentar entero
      mEstado = 'bajando';
      const el = mElDa();
      try { el.volume = VOL_MUSICA; } catch(e){}
      const pr = el.play(); if(pr && pr.then) pr.then(() => {}, () => {});
      // Y a la vez se despierta WebAudio, por si el móvil no deja dos reproductores
      const c = mCtxDa(); if(c && c.state === 'suspended'){ try { c.resume(); } catch(e){} }
      mBajar().catch(() => {});
      setTimeout(mComprobar, 1400);
      clearInterval(mVigila); mVigila = setInterval(mComprobar, 3000);
    } catch(e){ mEstado = 'error'; }
  }
  // Sin botón: cualquier toque del dedo en la pantalla arranca (o reintenta) la música, hasta que de verdad se oiga
  let mPegado = false;
  function musicaAlPrimerToque(){
    if(mPegado) return; mPegado = true;
    const f = () => { try { musica(true); } catch(e){} };
    ['pointerdown', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, f, { capture: true, passive: true }));
  }

  // ---------- Sonido ----------
  // Se oye con un reproductor normal (<audio>), como el resto de la app: así suena aunque el iPhone tenga
  // el interruptor de silencio puesto. Cada frase se baja una vez, se mira dónde empieza y acaba la voz
  // (para quitar el silencio de los bordes) y se guarda en el móvil mientras dura la pantalla.
  let voz = null, cola = [], turno = 0, cache = {}, cortaT = null, suena = false, hablando = false;
  const reproductor = () => { if(!voz){ voz = new Audio(); voz.preload = 'auto'; voz.setAttribute('playsinline', ''); } return voz; };
  function decodificar(ab){
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if(!OAC) return Promise.resolve(null);
    const c = new OAC(1, 44100, 44100);
    return new Promise(ok => { try { const pr = c.decodeAudioData(ab, ok, () => ok(null)); if(pr && pr.catch) pr.catch(() => ok(null)); } catch(e){ ok(null); } });
  }
  async function cargar(clave){
    if(cache[clave]) return cache[clave];
    cache[clave] = (async () => {
      const r = await fetch(urlVoz(clave));
      if(!r.ok) throw new Error('no está ' + clave);
      const ab = await r.arrayBuffer();
      const url = URL.createObjectURL(new Blob([ab.slice(0)], { type: 'audio/mpeg' }));
      let ini = 0, dur = null;
      const buf = await decodificar(ab);
      if(buf){
        const d = buf.getChannelData(0), sr = buf.sampleRate, U = 0.015;
        let a = 0, z = d.length - 1;
        while(a < d.length && Math.abs(d[a]) < U) a++;
        while(z > a && Math.abs(d[z]) < U) z--;
        if(a < z){ ini = Math.max(0, a / sr - 0.05); dur = Math.min(buf.duration, z / sr + 0.15) - ini; }
        if(dur != null && dur < 1.0){ ini = 0; dur = null; }   // los nombres son muy cortos: se oyen enteros, sin recortar ni saltar
      }
      // Cuándo suena la voz de verdad (ventanas de 0,04 s): la boca solo se mueve en esos momentos
      let act = null, vent = 0.04;
      if(buf){
        const d = buf.getChannelData(0), W = Math.max(1, Math.round(buf.sampleRate * vent)), n = Math.ceil(d.length / W);
        act = new Uint8Array(n); vent = W / buf.sampleRate;
        for(let k = 0; k < n; k++){ let m = 0; const e = Math.min(d.length, (k + 1) * W); for(let j = k * W; j < e; j += 3){ const x = Math.abs(d[j]); if(x > m) m = x; } act[k] = m > 0.03 ? 1 : 0; }
        // los huecos cortos (menos de 0,2 s, entre palabras) no cuentan: la boca no tiembla
        let ult = -1; for(let k = 0; k < n; k++){ if(act[k]){ if(ult >= 0 && k - ult > 1 && k - ult <= 6) for(let j = ult + 1; j < k; j++) act[j] = 1; ult = k; } }
      }
      return { url, ini, dur, act, vent };
    })();
    cache[clave].catch(() => { delete cache[clave]; });
    return cache[clave];
  }
  // Toca una frase; si el móvil no deja sonar (nadie ha tocado la pantalla), devuelve 'bloqueado'
  function tocar(s, alEmpezar){
    const el = reproductor();
    return new Promise(ok => {
      let hecho = false;
      const fin = r => { if(hecho) return; hecho = true; clearTimeout(cortaT); try { pararBoca(); quietaBoca(); } catch(e){} el.onended = null; el.onerror = null; try { el.pause(); } catch(e){} ok(r); };
      el.onplaying = null; el.onended = () => fin('ok'); el.onerror = () => fin('error');
      const empezar = () => {
        try { if(s.ini) el.currentTime = s.ini; } catch(e){}
        const pr = el.play();
        const corta = () => { if(s.dur) cortaT = setTimeout(() => fin('ok'), s.dur * 1000 + 80); };
        // La boca solo se mueve cuando la voz suena de verdad (evento «playing»), no cuando se pide sonar
        el.onplaying = () => { el.onplaying = null; try { if(alEmpezar) alEmpezar(); } catch(e){} corta(); };
        if(pr && pr.then) pr.then(() => {}, err => fin(err && err.name === 'NotAllowedError' ? 'bloqueado' : 'error'));
        else if(el.readyState >= 3 && !el.paused){ el.onplaying = null; try { if(alEmpezar) alEmpezar(); } catch(e){} corta(); }
      };
      el.muted = false;
      if(el.src !== s.url){ el.src = s.url; el.onloadedmetadata = () => { el.onloadedmetadata = null; empezar(); }; el.load(); }
      else empezar();
      setTimeout(() => fin('error'), 15000);
    });
  }
  // Desbloquear el sonido dentro del toque del dedo (iPhone): se arranca el reproductor en silencio
  function desbloquear(){
    const el = reproductor();
    try { el.muted = true; el.src = VOCES + 'l-hola-campeon.mp3'; const pr = el.play(); if(pr && pr.then) pr.then(() => { el.pause(); }, () => {}); } catch(e){}
    musica(true);   // la música se arranca aquí, dentro del toque del dedo (si no, el iPhone no la deja sonar)
  }

  // ---------- La mesa de Lola y Curro ----------
  // mesa(quien) pone el marco de quien habla y deja el vídeo preparado y quieto; moverBoca() lo arranca justo cuando suena la voz
  // y quietaBoca() lo para en cuanto acaba cada trozo (así los silencios entre frases no mueven la boca).
  // Hay un vídeo en el que habla Lola (a y b) y otro en el que habla Curro: se ve el plano de quien habla con su vídeo
  // en marcha y su nombre.
  // Entre frases, plano general y quietos (sin la boca abierta a medias).
  const QUIETO = 2.0;   // segundo del vídeo con las dos caras tranquilas
  function mesa(quien){
    const box = document.querySelector('#vvOverlay .vt-mesa'); if(!box) return;
    const v = box.querySelector('video');
    const cambia = box.dataset.habla !== (quien || '');
    box.dataset.habla = quien || '';
    const nom = box.querySelector('span'); if(nom) nom.textContent = quien === 'lola' ? 'Lola' : (quien === 'curro' ? 'Curro' : 'Lola y Curro');
    if(!v) return;
    if(!quien){ v.pause(); if(!v.src.endsWith('tv-mesa-a.mp4?v=1')) v.src = 'tv-mesa-a.mp4?v=1'; reposo(v); return; }   // en reposo, siempre el plano general con los dos tranquilos
    if(!cambia && !v.paused) return;   // ya está hablando: no se reinicia el vídeo entre trozos de la misma frase
    const lista = VIDEOS[quien], src = lista[(turno++) % lista.length];
    if(!v.src.endsWith(src)) v.src = src;
    const ini = 0.4 + Math.random() * 2;   // se empieza en un punto donde ya se mueve la boca (los primeros 0,4 s están quietos)
    try { v.currentTime = ini; } catch(e){ v.addEventListener('loadedmetadata', () => { try { v.currentTime = ini; } catch(e2){} }, { once: true }); }
  }
  function reposo(v){ try { v.currentTime = QUIETO; } catch(e){ v.addEventListener('loadedmetadata', () => { try { v.currentTime = QUIETO; } catch(e2){} }, { once: true }); } }
  function moverBoca(){ const v = document.querySelector('#vvOverlay .vt-mesa video'), b = document.querySelector('#vvOverlay .vt-mesa'); if(v && b && b.dataset.habla) v.play().catch(() => {}); }
  function quietaBoca(){ const v = document.querySelector('#vvOverlay .vt-mesa video'); if(v) v.pause(); }
  // La boca sigue a la voz: se mueve solo mientras suena de verdad y se queda quieta en los silencios (también dentro de una frase)
  let bocaT = null;
  function pararBoca(){ clearInterval(bocaT); bocaT = null; }
  function seguirBoca(s){
    pararBoca();
    if(!s || !s.act){ moverBoca(); return; }
    const el = reproductor(); let callado = 0;
    const paso = () => {
      const v = document.querySelector('#vvOverlay .vt-mesa video'), b = document.querySelector('#vvOverlay .vt-mesa');
      if(!v || !b || !b.dataset.habla){ pararBoca(); return; }
      const i = Math.floor(((el.currentTime || 0) + 0.03) / s.vent);
      if(s.act[i]){
        callado = 0;
        if(v.paused){ if(v.currentTime < 0.4){ try { v.currentTime = 0.4 + Math.random() * 2; } catch(e){} } v.play().catch(() => {}); }
      } else {
        callado += 40;
        if(!v.paused) v.pause();
        if(callado >= 240 && v.currentTime > 0.3){ try { v.currentTime = 0.1; } catch(e){} }   // silencio largo: cara tranquila, boca cerrada
      }
    };
    paso(); bocaT = setInterval(paso, 40);
  }
  function tocarClip(nombre){
    return new Promise(ok => {
      const v = document.querySelector('#vvOverlay .vt-mesa video'); if(!v){ ok('error'); return; }
      let hecho = false; const fin = r => { if(hecho) return; hecho = true; clearTimeout(t); v.onended = null; v.onerror = null; v.loop = true; v.muted = true; ok(r); };
      const t = setTimeout(() => fin('error'), 12000);
      pararBoca(); v.loop = false; v.muted = false; v.onended = () => fin('ok'); v.onerror = () => fin('error');
      v.src = CLIPS + nombre + '.mp4?v=1';
      try { v.currentTime = 0; } catch(e){}
      const pr = v.play(); if(pr && pr.then) pr.then(() => {}, () => fin('error'));
    });
  }
  function rotulo(html){
    const r = document.querySelector('#vvOverlay .vt-rot'); if(!r) return;
    if(!html){ r.classList.remove('ver'); return; }
    r.innerHTML = html; r.classList.remove('ver'); void r.offsetWidth; r.classList.add('ver');
  }
  function parar(){
    cola = []; clearTimeout(cortaT); pararBoca();
    try { if(voz){ voz.pause(); } } catch(e){}
    mesa(null); rotulo('');
  }
  function botonOir(ver, texto){
    const b = document.querySelector('#vvOverlay .vt-oir'); if(!b) return;
    b.hidden = !ver; if(texto) b.querySelector('span').textContent = texto;
  }
  async function reproducir(pasos){
    parar();
    hablando = true;
    botonOir(false);
    cola = pasos.slice();
    const mia = cola;
    pasos.forEach(p => p.clips.forEach(k => cargar(k).catch(() => {})));   // se van bajando todas
    for(const p of pasos){
      if(cola !== mia) return;
      rotulo(p.rot || '');
      if(p.hoyo && window.acgolfTeleHoyo){ try { window.acgolfTeleHoyo(true); } catch(e){} }   // tarjeta del hoyo en grande
      let clipOk = false;
      if(p.clip){
        mesa(p.q);
        clipOk = (await tocarClip(p.clip)) === 'ok';
        if(cola !== mia) return;
        if(clipOk){ suena = true; musica(true, true); }
        mesa(null);
      }
      for(const k of (clipOk ? [] : p.clips)){
        if(cola !== mia) return;
        let s; try { s = await cargar(k); } catch(e){ delete cache[k]; try { s = await cargar(k); } catch(e2){ continue; } }   // si falla la bajada, se reintenta una vez
        if(cola !== mia) return;
        mesa(p.q);
        const r = await tocar(s, () => seguirBoca(s));
        if(r === 'ok'){ suena = true; musica(true, true); }
        if(r === 'bloqueado'){ hablando = false; mesa(null); rotulo(''); cola = []; botonOir(true, 'Escuchar a Lola y Curro'); return false; }
      }
      mesa(null);
      if(p.hoyo && window.acgolfTeleHoyo){ try { window.acgolfTeleHoyo(false); } catch(e){} }   // se vuelve a donde estaba
      await new Promise(ok => setTimeout(ok, 220));
    }
    if(cola === mia){ rotulo(''); hablando = false; setTimeout(siguienteAviso, 1500); }
    return true;
  }

  // ---------- El guion: se monta con las frases grabadas según cómo va la partida ----------
  let visitas = 0;
  try { visitas = (+localStorage.getItem('acgolfTeleVisitas') || 0) + 1; localStorage.setItem('acgolfTeleVisitas', String(visitas)); } catch(e){ visitas = 1 + Math.floor(Math.random() * 2); }
  // Resumen final (cuando todos han terminado): ganador, segundo, tercero, quién paga las cervezas y despedida.
  // La regla de las cervezas es la de En vivo: paga la mitad de abajo; si son impares, el del medio se libra.
  function guionFinal(t){
    const marca = x => x.esPtos ? x.pts + ' pts' : signo(x.neto) + ' neto';
    const k = i => t[i] ? claveNombre(t[i].n) : null;
    const pasos = [];
    const rap = 'acgolf <b>TV</b> · resumen final';
    // Cada pieza tiene varias versiones (A, B, C, D, E) y sale una distinta cada vez (la que hace más tiempo que no suena). La A lleva vídeo con la boca ajustada.
    azar([
      [Cv('ap-a-curro', rap, 'r-apertura-A-curro'), Lv('ap-a-lola', rap, 'r-apertura-A-lola')],
      [Lp('r-apertura-B-lola', rap), Cp('r-apertura-B-curro', rap)],
      [Cp('r-apertura-C-curro', rap), Lp('r-apertura-C-lola', rap)],
      [Cp('r-apertura-D-curro', rap), Lp('r-apertura-D-lola', rap)],
      [Cp('r-apertura-E-curro', rap), Lp('r-apertura-E-lola', rap)]
    ]).forEach(x => pasos.push(x));
    // Novedades del circuito 2027 + ganadores de la Liga de Navidad (Carlos, 21-dic-2026). Solo hasta el 28-feb-2027. Sin números de jornadas.
    if(new Date() < new Date('2027-03-01T00:00:00')){
      const rn = 'acgolf <b>TV</b> · novedades del circuito 2027';
      const rg = '🏆 Liga de Navidad: <b>Jesus Jimenez Lopez de Lemus</b> y <b>Manuel Francisco Felipe Perez</b>';
      azar([
        [Cp('r-novedad-A1', rn), Lp('r-novedad-A2', rn), Cp('r-novedad-A3', rn), Lp(['r-novedad-A4', 'n-jesus', 'r-novedad-A5', 'n-manuel', 'r-novedad-A6'], rg), Cp('r-novedad-A7', rg), Lp('r-novedad-A8', rn), Cp('r-novedad-A9', rn), Lp('r-novedad-A10', rn)],
        [Lp('r-novedad-B1', rn), Cp('r-novedad-B2', rn), Lp(['r-novedad-B3', 'n-jesus', 'r-novedad-B4', 'n-manuel', 'r-novedad-B5'], rg), Cp('r-novedad-B6', rg), Lp('r-novedad-B7', rn), Cp('r-novedad-B8', rn), Lp('r-novedad-B9', rn)]
      ]).forEach(x => pasos.push(x));
    }
    const r1 = '🏆 <b>Gana ' + esc(largo(t[0].n)) + '</b> · ' + marca(t[0]);
    // 1.º: frase de antes + nombre + frase de después (3 versiones). Sin nombre grabado no se dice la frase a medias: solo se enseña.
    pasos.push(Lp(k(0) ? azar([['r-ganador-A-pre', k(0), 'r-ganador-A-post'], ['r-ganador-B-pre', k(0), 'r-ganador-B-post'], ['r-ganador-C-pre', k(0), 'r-ganador-C-post'], ['r-ganador-D-pre', k(0), 'r-ganador-D-post']]) : [], r1));   // se quitó «el podio es tuyo» (los expertos: suena raro)
    if(t[1]){
      const r2 = '2.º · <b>' + esc(largo(t[1].n)) + '</b> · ' + marca(t[1]);
      if(k(1)){ const v = azar(['A', 'B', 'C', 'D']); pasos.push(Cp('r-segundo-' + v + '-pre', r2)); pasos.push(Lp(k(1), r2)); pasos.push(Cp('r-segundo-' + v + '-post', r2)); }
      else pasos.push(Cp([], r2));
    }
    if(t[2]){
      const r3 = '3.º · <b>' + esc(largo(t[2].n)) + '</b> · ' + marca(t[2]);
      if(k(2)){ const v = azar(['A', 'B', 'C', 'D']); pasos.push(Lp(['r-tercero-' + v + '-pre', k(2), 'r-tercero-' + v + '-post'], r3)); }
    }
    const pagan = t.length >= 2 ? Math.floor(t.length / 2) : 0;
    if(pagan > 0){
      const nombres = t.slice(t.length - pagan).map(x => '<b>' + esc(largo(x.n)) + '</b>').join(', ');
      const rc = '🍺 Hoy pagan las cervezas: ' + nombres;
      azar([
        [Cv('ce-a-curro', rc, 'r-cervezas-A-curro'), Lv('ce-a-lola', rc, 'r-cervezas-A-lola')],
        [Lp('r-cervezas-B-lola', rc), Cp('r-cervezas-B-curro', rc)],
        [Cp('r-cervezas-C-curro', rc), Lp('r-cervezas-C-lola', rc)],
        [Cp('r-cervezas-D-curro', rc), Lp('r-cervezas-D-lola', rc)],
        [Lp('r-cervezas-E-lola', rc), Cp('r-cervezas-E-curro', rc)]
      ]).forEach(x => pasos.push(x));
    }
    const ra = 'acgolf <b>TV</b> · hasta la próxima';
    azar([
      [Cv('de-a-curro', ra, 'r-despedida-A-curro'), Lv('de-a-lola', ra, 'r-despedida-A-lola')],
      [Lp('r-despedida-B-lola', ra), Cp('r-despedida-B-curro', ra)],
      [Cp('r-despedida-C-curro', ra), Lp('r-despedida-C-lola', ra)],
      [Lp('r-despedida-D-lola', ra), Cp('r-despedida-D-curro', ra)],
      [Cp('r-despedida-E-curro', ra), Lp('r-despedida-E-lola', ra)]
    ]).forEach(x => pasos.push(x));
    return pasos;
  }
  // Por qué hoyo va cada grupo (según su hoyo de salida; nunca se da por hecho 1→18)
  // Cada grupo con el hoyo que está JUGANDO ahora (el siguiente al último apuntado, según su hoyo de salida):
  // el mismo que enseña la tarjeta del hoyo. Los grupos que ya acabaron no cuentan mientras otros sigan jugando.
  function gruposConHoyo(t){
    const m = {}, EVv = window.acgolfEnVivo || {};
    t.forEach(x => { const a = m[x.gi] || (m[x.gi] = { gi: x.gi, g: x.g, pos: 0 }); if((x.pos || 0) > a.pos) a.pos = x.pos; });
    const todos = Object.keys(m).map(k => m[k]).filter(a => a.pos > 0).map(a => {
      const orden = (EVv.ordenDe && a.g) ? EVv.ordenDe(a.g) : [], n = orden.length || 18;
      a.n = n; a.fin = a.pos >= n; a.num = orden.length ? orden[Math.min(a.pos, n - 1)] : Math.min(a.pos + 1, n);
      return a;
    }).sort((a, b) => a.gi - b.gi);
    const jugando = todos.filter(a => !a.fin);
    return jugando.length ? jugando : todos;
  }
  function porDonde(t){
    const gs = gruposConHoyo(t); if(!gs.length) return '';
    const et = n => (window.etqV ? window.etqV(n) : n);
    if(gs.length === 1) return 'Van por el <b>hoyo ' + et(gs[0].num) + '</b>';
    // Con varios grupos, corto: la hora de salida manda y cada uno con su hoyo (si no, no cabe en el móvil)
    return gs.map(a => { const g = a.g || {}, q = g.time ? esc(String(g.time).replace(/^0/, '')) : 'G' + (a.gi + 1); return q + ' · <b>hoyo ' + et(a.num) + '</b>'; }).join(' · ');
  }
  function guion(round){
    const EV = window.acgolfEnVivo || {};
    const t = EV.tabla ? EV.tabla(round) : [];
    const m = EV.momentos ? EV.momentos(round) : [];
    const pasos = [];
    const L = (clips, rot) => pasos.push({ q: 'lola', clips: [].concat(clips).filter(Boolean), rot });
    const C = (clips, rot) => pasos.push({ q: 'curro', clips: [].concat(clips).filter(Boolean), rot });
    // 1. Saludo (unas veces empieza Lola y otras Curro)
    const quienMira = yo(), kn = claveNombre(quienMira);
    const saludo = '<b>¡Hola' + (quienMira ? ', ' + esc(largo(quienMira)) : '') + '!</b> Bienvenido a la mesa de Lola y Curro';
    if(visitas % 2 === 1){ L([kn || 'l-hola-campeon', 'l-bienvenida'], saludo); C('c-hola', saludo); }
    else { C('c-hola', saludo); L([kn || 'l-hola-campeon', 'l-bienvenida'], saludo); }
    if(t.length >= 2 && t.every(x => x.pos >= NH(t))){ guionFinal(t).forEach(x => pasos.push(x)); return pasos; }
    if(!t.length){ L('l-empieza', 'Aún no hay golpes: <b>la partida está a punto de empezar</b>'); L('l-cierre', 'acgolf <b>TV</b> · seguimos en directo'); return pasos; }
    // 2. En qué momento está
    const av = avance(t), hoyo = av.pos;
    // Siempre se cuenta por dónde van (antes, entre el hoyo 5 y la mitad, no se decía nada y quedaba un hueco)
    const dnd = porDonde(t) || 'Hoyo ' + window.etqV(av.num);
    const varios = gruposConHoyo(t).length > 1;   // con varios grupos el rótulo ya es largo: no se le añade nada
    // Lola dice en voz alta por qué hoyo van: «Van por el hoyo» + el número (x-hoyo-a + x-h1…x-h18).
    // Con varios grupos, una sola frase («cada grupo va por un hoyo, los tenéis en pantalla»): x-hoyo-b.
    // Mientras esas grabaciones no estén subidas, el paso se salta solo y el hoyo se sigue viendo escrito.
    const gsH = gruposConHoyo(t);
    const clipsHoyo = varios ? ['x-hoyo-b'] : (gsH[0] && gsH[0].num >= 1 && gsH[0].num <= 18 ? ['x-hoyo-a', 'x-h' + (window.etqV ? window.etqV(gsH[0].num) : gsH[0].num)] : []);
    if(clipsHoyo.length){ L(clipsHoyo, dnd); pasos[pasos.length - 1].hoyo = true; }   // mientras se dice, sale la tarjeta del hoyo
    const mas = txt => clipsHoyo.length ? '<b>' + txt + '</b>' : dnd + ' · <b>' + txt + '</b>';
    if(hoyo <= 4) L('l-empieza', mas('está todo por decidir'));
    else if(hoyo >= NH(t)) pasos.push(pasoUltimoHoyo(mas('¡último hoyo!')));
    else if(hoyo >= NH(t) - 3) pasos.push(pasoFinal(mas('¡se decide en los últimos hoyos!')));
    else if(hoyo >= Math.ceil(NH(t) / 2)) pasos.push(pasoMitad(mas('segunda mitad de la partida')));
    else C(visitas % 2 ? 'c-eso-es-golf' : 'c-como-un-tiro', mas('la partida está en marcha'));
    // 3. El líder (en puntos si se juega por puntos, en neto si no)
    const l = t[0], k1 = claveNombre(l.n), esPtos = l.esPtos;
    const marca = x => esPtos ? x.pts + ' pts' : signo(x.neto) + ' neto';
    const rotLider = 'Líder · <b>' + esc(largo(l.n)) + '</b> ' + marca(l);
    if(k1) L(['l-manda', k1], rotLider);
    C(visitas % 2 ? 'c-como-un-tiro' : 'c-eso-es-golf', rotLider);
    // 4. El segundo
    if(t[1]){
      const dif = esPtos ? l.pts - t[1].pts : t[1].neto - l.neto, k2 = claveNombre(t[1].n);
      const rot2 = '2.º · <b>' + esc(largo(t[1].n)) + '</b> ' + marca(t[1]) + (dif === 0 ? ' · ¡empatados!' : ' · a ' + dif + (esPtos ? (dif === 1 ? ' punto' : ' puntos') : (dif === 1 ? ' golpe' : ' golpes')));
      if(dif === 0) pasos.push(pasoEmpate(rot2));
      else { if(k2) L(['l-sigue', k2], rot2); if(dif >= 3) C('c-diferencia', rot2); else if(k2 && dif <= 1 && Math.random() < 0.5) L(['x-lider-e1', k2, 'x-lider-e2'], rot2); }
    }
    // 5. Birdies y hoyos para olvidar
    const bir = m.filter(x => x.d < 0).sort((a, b) => a.d - b.d || b.pos - a.pos)[0];
    if(bir) { const r = (bir.d <= -2 ? 'Águila' : 'Birdie') + ' de <b>' + esc(largo(bir.n)) + '</b> en el hoyo ' + window.etqV(bir.h); pasosBirdie(claveNombre(bir.n), r, bir.d <= -2).forEach(x => pasos.push(x)); }
    // Hoyo malo: apagado en directo hasta tener frases sin nombre (21-dic-2026)
    // 6. Predicción y broma
    pasos.push(azar([Cp('c-prediccion-greens', 'Curro se la juega'), Cp('c-prediccion-putts', 'Curro se la juega'), Cp('r-directo-prediccion-A', 'Curro se la juega'), Cp('r-directo-prediccion-B', 'Curro se la juega')]));
    // (quitada la broma del último: norma de Carlos, 21-dic-2026, nunca se menciona al último)
    // Enlace para que la familia lo siga por WhatsApp (una vez por emisión) y cierre distinto cada vez
    pasos.push(azar([Lp('r-directo-whatsapp-A', 'Comparte esta tele por <b>WhatsApp</b>'), Cp('r-directo-whatsapp-B', 'Comparte esta tele por <b>WhatsApp</b>')]));
    pasos.push(azar([Lp('l-cierre', 'acgolf <b>TV</b> · seguimos en directo'), Cp('r-directo-cierre-A', 'acgolf <b>TV</b> · seguimos en directo'), Lp('r-directo-cierre-B', 'acgolf <b>TV</b> · seguimos en directo')]));
    return pasos;
  }

  // ---------- La pantalla ----------
  let ronda = null, codigo = null, reloj = null, empezado = false;

  // ---------- Lola y Curro vuelven a hablar solos cuando pasa algo importante ----------
  // Cambio de líder, empate arriba, birdie o águila, un hoyo desastroso y la recta final (hoyo 15).
  // Como mucho uno cada minuto; si están hablando, espera. Solo si el sonido ya ha funcionado antes.
  let antes = null, avisos = [], ultimoAviso = 0, avisoT = null;
  const MIN_ENTRE_AVISOS = 60000;
  function foto(round){
    const EV = window.acgolfEnVivo || {};
    const t = EV.tabla ? EV.tabla(round) : [], m = EV.momentos ? EV.momentos(round) : [];
    const jugadas = {}; m.forEach(x => { jugadas[x.gi + ':' + x.p + ':' + x.h] = x; });
    const empatados = x => x[0].esPtos ? x[1].pts === x[0].pts : x[1].neto === x[0].neto;
    return { t, n: NH(t), jugadas, hoyo: avance(t).pos, num: avance(t).num, lider: t[0] ? t[0].n : null, empate: !!(t[1] && t[0] && empatados(t)) };
  }
  function vigilar(round){
    const ahora = foto(round);
    if(!antes){ antes = ahora; return; }          // la primera vez solo se apunta cómo está
    const nuevas = Object.keys(ahora.jugadas).filter(k => !antes.jugadas[k]).map(k => ahora.jugadas[k]);
    const L = (clips, rot) => ({ q: 'lola', clips: [].concat(clips).filter(Boolean), rot });
    const C = (clips, rot) => ({ q: 'curro', clips: [].concat(clips).filter(Boolean), rot });
    const t = ahora.t;
    const marcaT = x => x.esPtos ? x.pts + ' pts' : signo(x.neto) + ' neto';
    if(ahora.lider && antes.lider && norm(ahora.lider) !== norm(antes.lider) && !ahora.empate){
      const k = claveNombre(ahora.lider), rot = '¡Nuevo líder! · <b>' + esc(largo(ahora.lider)) + '</b> ' + marcaT(t[0]);
      const rotU = ULT + rot;
      avisos.push({ prio: 1, pasos: pasosCambio(k, rotU) });
    } else if(ahora.empate && !antes.empate){
      avisos.push({ prio: 2, pasos: [pasoEmpate(ULT + '¡Empate arriba! · <b>' + esc(largo(t[0].n)) + '</b> y <b>' + esc(largo(t[1].n)) + '</b> ' + marcaT(t[0]))] });
    }
    const bir = nuevas.filter(x => x.d < 0).sort((a, b) => a.d - b.d)[0];
    if(bir){ const rb = ULT + (bir.d <= -2 ? '¡Águila' : '¡Birdie') + ' de <b>' + esc(largo(bir.n)) + '</b>! · hoyo ' + window.etqV(bir.h); avisos.push({ prio: 3, pasos: pasosBirdie(claveNombre(bir.n), rb, bir.d <= -2) }); }
    const malo = nuevas.filter(x => x.d >= 3).sort((a, b) => b.d - a.d)[0];
    // aviso de hoyo malo apagado (sin nombre y sin burla, 21-dic-2026)
    if(ahora.hoyo >= ahora.n - 3 && antes.hoyo < antes.n - 3) avisos.push({ prio: 4, pasos: [pasoFinal(ULT + 'Hoyo ' + window.etqV(ahora.num) + ' · <b>¡recta final!</b>')] });
    const mit = Math.ceil(ahora.n / 2);
    if(ahora.hoyo >= ahora.n && antes.hoyo < ahora.n) avisos.push({ prio: 4, pasos: [pasoUltimoHoyo(ULT + 'Hoyo ' + window.etqV(ahora.num) + ' · <b>¡último hoyo!</b>')] });
    else if(ahora.hoyo >= mit && antes.hoyo < mit && ahora.hoyo < ahora.n - 3) avisos.push({ prio: 6, pasos: [pasoMitad(ULT + 'Mitad de la partida')] });
    antes = ahora;
    if(avisos.length > 3) avisos = avisos.sort((a, b) => a.prio - b.prio).slice(0, 3);
    siguienteAviso();
  }
  function siguienteAviso(){
    clearTimeout(avisoT);
    if(!avisos.length || !suena || !ronda) return;
    const falta = MIN_ENTRE_AVISOS - (Date.now() - ultimoAviso);
    if(hablando || falta > 0){ avisoT = setTimeout(siguienteAviso, Math.max(falta, 5000)); return; }
    avisos.sort((a, b) => a.prio - b.prio);
    const a = avisos.shift();
    // Un aviso viejo de líder ya no vale si el líder ha vuelto a cambiar
    if(a.prio === 1 && ronda){ const f = foto(ronda); if(!f.lider || a.pasos[a.pasos.length - 1].rot.indexOf(esc(largo(f.lider))) < 0) return siguienteAviso(); }
    ultimoAviso = Date.now();
    if(window.acgolfTeleDir){ window.acgolfTeleDir({ aviso: a }); return; }   // con la tele nueva manda el realizador (tele-vistas.js)
    reproducir(a.pasos);
  }
  function montar(code, round){
    const sitio = document.querySelector('#vvOverlay .vt-sitio'); if(!sitio) return;
    codigo = code; ronda = round; empezado = false; antes = null; avisos = []; ultimoAviso = Date.now();
    mFin = false;
    sitio.innerHTML = '<div class="vt" role="region" aria-label="acgolf TV, partida en directo">'
      + '<div class="vt-fondo"></div>'
      + '<div class="vt-logo">acgolf <b>TV</b></div>'
      + '<div class="vt-live"><i></i>EN DIRECTO</div>'
      + '<div class="vt-centro"></div>'
      + '<div class="vt-rot" aria-live="polite"></div>'
      + '<div class="vt-mesa"><video muted playsinline loop preload="auto" poster="tv-mesa-quieta.jpg?v=1"></video><span>Lola y Curro</span>'
      + '<button type="button" class="vt-grande" aria-label="Ver a pantalla completa">⤢</button></div>'
      + '<div class="vt-bajo"><div class="vt-reloj"></div><div class="vt-marcador"><div class="vt-cinta"></div></div></div>'
      + '<button type="button" class="vt-oir">🔊 <span>Escuchar a Lola y Curro</span></button>'
      + '</div>';
    sitio.querySelector('.vt-oir').onclick = () => { desbloquear(); if(window.acgolfTeleDir) window.acgolfTeleDir({ inicio: true, toque: true }); else reproducir(guion(ronda)); };
    sitio.querySelector('.vt-grande').onclick = () => {
      const el = sitio.querySelector('.vt');
      try { if(document.fullscreenElement) document.exitFullscreen(); else if(el.requestFullscreen) el.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch(e){} }).catch(() => el.classList.toggle('vt-full')); else el.classList.toggle('vt-full'); } catch(e){ el.classList.toggle('vt-full'); }
    };
    actualizar(round);
    musicaAlPrimerToque();   // sin botón: la música entra con el primer toque del dedo en la pantalla
    clearInterval(reloj); reloj = setInterval(pintarReloj, 30000);
    // Al entrar, se intenta empezar solos (vienen de tocar «Seguir en vivo»); si el móvil no deja, sale el botón
    setTimeout(() => { if(!empezado){ empezado = true; if(window.acgolfTeleDir) window.acgolfTeleDir({ inicio: true }); else reproducir(guion(ronda)); } }, 600);
  }
  function pintarReloj(){
    const r = document.querySelector('#vvOverlay .vt-reloj'); if(!r || !ronda) return;
    const EV = window.acgolfEnVivo || {}; const t = EV.tabla ? EV.tabla(ronda) : [];
    const hoyo = avance(t).pos;
    // Cuenta desde la hora de salida del primer grupo (la más temprana); sin hora, desde que se creó la partida
    let ini = new Date(ronda.created_at).getTime(), antesSalida = '';
    const horas = (ronda.match_groups || []).map(g => /^(\d{1,2}):(\d{2})/.exec(String((g && (g.time || g.hora)) || '')))
      .filter(Boolean).map(m => [+m[1], +m[2]]).sort((a, b) => a[0] * 60 + a[1] - (b[0] * 60 + b[1]));
    if(horas.length){
      const dia = new Date(); const u = ronda.updated_at ? new Date(ronda.updated_at) : null;
      if(hoyo && u && u.toDateString() !== dia.toDateString()) dia.setTime(u.getTime());   // partida de otro día: la salida es la de ese día
      dia.setHours(horas[0][0], horas[0][1], 0, 0);
      ini = dia.getTime();
      if(ini > Date.now()) antesSalida = 'Sale a las <b>' + horas[0][0] + ':' + String(horas[0][1]).padStart(2, '0') + '</b>';
    }
    let min = Math.max(0, Math.round((Date.now() - ini) / 60000));
    const txt = antesSalida ? '' : (min > 600 ? '' : (min >= 60 ? Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min' : min + ' min'));
    // Una sola línea: con un grupo se dice el hoyo; con varios, lo que falta (el hoyo de cada grupo va en el rótulo)
    const av = avance(t), uno = gruposConHoyo(t).length === 1;
    const der = !hoyo ? 'Sin golpes aún'
      : hoyo >= NH(t) ? 'Último hoyo'
      : (uno && gruposConHoyo(t)[0]) ? 'Hoyo <b>' + (window.etqV ? window.etqV(gruposConHoyo(t)[0].num) : gruposConHoyo(t)[0].num) + '</b>'
      : 'Faltan <b>' + (NH(t) - hoyo) + '</b> hoyos';
    r.innerHTML = (txt ? '<span>⏱ <b>' + txt + '</b></span>' : antesSalida ? '<span>⏱ ' + antesSalida + '</span>' : '') + '<span>' + der + '</span>';
  }
  function actualizar(round){
    ronda = round;
    try { vigilar(round); } catch(e){}
    const caja = document.querySelector('#vvOverlay .vt'); if(!caja) return;
    const EV = window.acgolfEnVivo || {}; const t = EV.tabla ? EV.tabla(round) : [];
    const centro = caja.querySelector('.vt-centro');
    if(!t.length) centro.innerHTML = '<small>' + esc(round.course_name || 'Partida') + '</small><h3>Empieza enseguida</h3>';
    else {
      const l = t[0], marca = x => x.esPtos ? x.pts + ' pts' : signo(x.neto) + ' neto';
      centro.innerHTML = '<small>' + esc(round.round_name || 'Partida') + ' · ' + esc(round.course_name || '') + '</small>'
        + '<div class="vt-lider"><span>Líder</span><h3>' + esc(largo(l.n)) + '</h3><b>' + marca(l) + '</b><em>' + (l.pos >= NH(t) ? 'terminado' : 'hoyo ' + window.etqV(l.ultimo)) + '</em></div>';
    }
    let PP = null, MM = null; try { PP = EV.parejas ? EV.parejas(round) : null; MM = EV.partidos ? EV.partidos(round) : null; } catch(e){}
    if(MM) MM = MM.filter(m => m.jug); if(!MM || !MM.length) MM = null; if(!PP || !PP.length) PP = null;
    if(PP || MM){
      const cintaPM = caja.querySelector('.vt-cinta');
      if(PP){
        const l = PP[0];
        centro.innerHTML = '<small>' + esc(round.round_name || 'Partida') + ' · ' + esc(round.course_name || '') + '</small><div class="vt-lider"><span>Pareja líder</span><h3>' + esc(l.nombre) + '</h3><b>' + (l.esPtos ? l.total + ' pts' : signo(l.total) + ' neto') + '</b><em>' + (l.pos >= 18 || l.pos >= (l.g.nueve ? 9 : 18) ? 'terminado' : 'hoyo ' + window.etqV(l.ultimo)) + '</em></div>';
        const it = PP.map((x, i) => '<span class="' + (i === 0 ? 'uno' : '') + '"><i>' + (i + 1) + '</i><em>' + esc(x.nombre) + '</em><b>' + (x.esPtos ? x.total : signo(x.total)) + '</b><small>' + (x.esPtos ? 'pts' : 'neto') + ' · H' + x.ultimo + '</small></span>').join('');
        const rot = '<span class="rot">PAREJAS · MEJOR BOLA</span>';
        cintaPM.innerHTML = rot + it; cintaPM.classList.toggle('anda', PP.length > 3); if(PP.length > 3) cintaPM.innerHTML += rot + it;
      } else {
        const m = MM[0];
        centro.innerHTML = '<small>' + esc(round.round_name || 'Partida') + ' · ' + esc(round.course_name || '') + '</small><div class="vt-lider vt-mp"><span>Match Play</span><h3>' + esc(m.lider === 'B' ? m.b : m.a) + '</h3><b>' + m.texto + '</b><em>contra ' + esc(m.lider === 'B' ? m.a : m.b) + ' · quedan ' + m.rest + '</em></div>' + (EV.tiraMP ? EV.tiraMP(m, 'vt-tira') : '');
        const it = MM.map((x, i) => '<span class="' + (i === 0 ? 'uno' : '') + '"><em>' + esc(x.lider === 'B' ? x.b : x.a) + '</em><b>' + x.texto + '</b><small>quedan ' + x.rest + '</small></span>').join('');
        const rot = '<span class="rot">MATCH PLAY</span>';
        cintaPM.innerHTML = rot + it; cintaPM.classList.toggle('anda', MM.length > 3); if(MM.length > 3) cintaPM.innerHTML += rot + it;
      }
      pintarReloj();
      return;
    }
    const cinta = caja.querySelector('.vt-cinta');
    const marca2 = x => x.esPtos ? x.pts : signo(x.neto);
    const nombreLargo = n => esEquipo(n) ? corto(n) : String(n || '').trim().split(/\s+/).slice(0, 2).join(' ');   // «Pepe García»; las parejas «Carlos y Jose»
    const items = t.map((x, i) => '<span class="' + (i === 0 ? 'uno' : '') + '"><i>' + (i + 1) + '</i><em>' + esc(nombreLargo(x.n)) + '</em><b>' + marca2(x) + '</b><small>' + (x.esPtos ? 'pts' : 'neto') + ' · ' + (x.pos >= NH(t) ? 'FIN' : 'H' + x.ultimo) + '</small></span>').join('');
    const rotulo = '<span class="rot">ASÍ VA · ' + (t[0] && t[0].esPtos ? 'PUNTOS' : 'NETO') + '</span>';
    cinta.innerHTML = items ? rotulo + items : '<span>Esperando los primeros golpes…</span>';
    cinta.classList.toggle('anda', t.length > 3);
    if(t.length > 3) cinta.innerHTML += rotulo + items;   // dos veces, para que la cinta corra sin saltos
    pintarReloj();
  }
  function quitar(){ parar(); musica(false); hablando = false; avisos = []; antes = null; clearTimeout(avisoT); clearInterval(reloj); reloj = null; ronda = null; codigo = null; }

  // Para verlo como espectador aunque juegues o seas administrador: acgolf.es/#vivo=CÓDIGO
  async function porEnlace(){
    const m = String(location.hash || '').match(/vivo=([A-Za-z0-9]{4,12})/); if(!m) return;
    const EV = window.acgolfEnVivo; if(!EV || !EV.leerRonda) return;
    const code = m[1].toUpperCase(), r = await EV.leerRonda(code);
    if(r){ window.__teleForzada = true; EV.pantalla(code, r); }
  }
  // Enlace para mandar por WhatsApp: acgolf.es/#tv=CÓDIGO enseña solo la tele (sin cuenta, sin el resto de la app)
  async function porEnlaceTv(){
    const m = String(location.hash || '').match(/tv=([A-Za-z0-9]{4,12})/); if(!m) return;
    const EV = window.acgolfEnVivo; if(!EV || !EV.leerRonda) return;
    const code = m[1].toUpperCase(), r = await EV.leerRonda(code);
    if(r){ document.body.classList.add('vv-comp'); EV.pantalla(code, r); }
  }
  // Enlace de PRUEBA (solo para oír el resumen final sin apuntar 18 hoyos): …/pruebas/#tvdemo enseña la tele con 4 jugadores de ejemplo ya terminados.
  async function porEnlaceDemo(){
    if(!/tvdemo/.test(String(location.hash || ''))) return;
    const EV = window.acgolfEnVivo; if(!EV || !EV.pantalla) return;
    const nombres = ['Jesus Jimenez Lopez de Lemus', 'Manuel Francisco Felipe Perez', 'Carlos Acedo Dominguez', 'Juan Perez Ruiz'];
    const extra = [[0,0,0,1,0,0,1,0,0,0,0,1,0,0,0,1,0,0], [1,0,1,0,0,1,0,1,0,0,1,0,1,0,0,1,0,1], [1,1,0,1,0,1,1,0,1,1,0,1,0,1,1,0,1,1], [2,1,1,2,0,1,2,1,1,2,1,1,2,0,1,2,1,2]];
    const par = [4,4,3,5,4,4,3,5,4, 4,4,3,5,4,4,3,5,4];
    const scores = {}; nombres.forEach((n, i) => { scores[i] = {}; for(let h = 1; h <= (parseInt((String(location.hash).match(/tvdemo(\d+)/) || [])[1], 10) || 18); h++) scores[i][h] = par[h - 1] + extra[i][h - 1]; });
    const r = { code: 'DEMO00', course_id: 'hato-verde', course_name: 'Hato Verde', scoring_type: 'stroke', round_name: 'Partida de ejemplo', created_at: new Date().toISOString(),
      match_groups: [{ players: nombres, handicaps: [8, 10, 14, 18], scores, modo: 'individual' }] };
    document.body.classList.add('vv-comp'); EV.pantalla('DEMO00', r);
  }
  window.addEventListener('load', () => { setTimeout(porEnlace, 2500); setTimeout(porEnlaceTv, 1800); setTimeout(porEnlaceDemo, 1800); });
  window.addEventListener('hashchange', () => { porEnlace(); porEnlaceTv(); porEnlaceDemo(); });

  window.acgolfTele = { montar, actualizar, quitar, guion, _parar: parar, _hablando: () => hablando, _reposo: () => mesa(null), _musica: musica,  _musicaSuena: mSuena, _musicaEstado: () => mEstado,  claveNombre, _reproducir: reproducir, _avisos: () => avisos.map(a => a.pasos.map(p => p.q + ':' + p.clips.join('+')).join(' / ')) };
})();
