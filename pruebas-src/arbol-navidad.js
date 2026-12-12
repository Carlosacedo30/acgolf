/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Árbol de Navidad de los birdies (pestaña Liga; idea de Carlos, 8-dic-2026) ---
// · Cada BIRDIE (un golpe menos que el par del hoyo, sin hándicap) cuelga UNA bola en el árbol; un ÁGUILA cuelga DOS.
// · Cuenta desde el 1 de diciembre de 2026 y cuenta hasta el 24 de diciembre. Solo cuentan los golpes anotados
//   en esas fechas por los jugadores del grupo.
// · La bola es del color del jugador y lleva su foto o avatar si lo tiene (tabla avatares); si no, su inicial.
// · El árbol empieza con 10 huecos y, si se llenan, le sale una fila nueva abajo.
// · El 24 de diciembre se enciende la estrella con el nombre del ganador (el que más bolas tiene).
// 12-dic: un solo árbol para Los Iscariotes y Los Domingueros (los birdies de los dos grupos cuelgan juntos; función arbol_birdies).
// Solo LEE (marcas, rounds, avatares). No guarda nada y no toca ninguna otra pantalla.
(function(){
  'use strict';
  const INICIO = '2026-12-01', FIN = '2026-12-24', OCULTAR = '2027-01-06';
  const HUECOS = 10;
  const COLORES = ['#D55E00', '#56B4E9', '#009E73', '#CC79A7', '#E69F00', '#2F7FD0', '#D9DDE3', '#9BB43A', '#8E6BD9', '#E24B4A', '#5BB8D4', '#7FA8E8'];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // Fecha de hoy en Madrid (AAAA-MM-DD)
  const hoyIso = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()); } catch(e){ return new Date().toISOString().slice(0, 10); } };
  const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const fechaCorta = iso => { const d = new Date(iso); if(isNaN(d)) return ''; let f; try { f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d); } catch(e){ f = iso.slice(0, 10); } return Number(f.slice(8, 10)) + ' de ' + MESES[Number(f.slice(5, 7)) - 1]; };
  const diaMadrid = iso => { const d = new Date(iso); if(isNaN(d)) return ''; try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d); } catch(e){ return iso.slice(0, 10); } };

  // ---------- Datos ----------
  // Un jugador: { nombre, aguilas, birdies, bolas, ultima:{fecha,hoyo}, avatar:{tipo,valor}|null, hcp }
  let jugadores = [];
  let cargadoEn = 0, cargando = false, unido = false;   // unido = árbol único de Los Iscariotes y Los Domingueros

  const hashColor = n => { let h = 0; for(const ch of norm(n)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h; };
  function colorPara(lista){
    // Un color por jugador, el mismo siempre; si dos coinciden, el segundo pasa al siguiente libre
    const usados = new Set(), mapa = {};
    lista.slice().sort((a, b) => norm(a.nombre).localeCompare(norm(b.nombre))).forEach(j => {
      let k = hashColor(j.nombre) % COLORES.length, n = 0;
      while(usados.has(k) && n < COLORES.length){ k = (k + 1) % COLORES.length; n++; }
      usados.add(k); mapa[norm(j.nombre)] = COLORES[k];
    });
    return mapa;
  }
  const inicial = n => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); };

  // Une «Carlos Acedo» con «Carlos Acedo Domínguez»: si todas las palabras del nombre corto están en el largo (mínimo 2), es la misma persona
  function mismaPersona(a, b){
    const x = norm(a).split(' ').filter(Boolean), y = norm(b).split(' ').filter(Boolean);
    const [c, l] = x.length <= y.length ? [x, y] : [y, x];
    return c.length >= 2 && c.every(p => l.includes(p));
  }

  async function cargar(){
    if(cargando) return; cargando = true;
    try {
      const client = typeof initSupabase === 'function' ? initSupabase() : null;
      const gid = window.miPerfil && window.miPerfil.grupo_id;
      if(!client || !gid){ cargando = false; return; }
      const desde = new Date(INICIO + 'T00:00:00+01:00').toISOString();
      const m = await client.rpc('arbol_birdies', { p_desde: desde, p_hasta: new Date(FIN + 'T23:59:59+01:00').toISOString() });
      if(m.error) throw m.error;
      const por = {};   // clave de persona -> jugador
      const buscar = nombre => {
        for(const k of Object.keys(por)) if(mismaPersona(por[k].nombre, nombre)) return por[k];
        return (por[norm(nombre)] = { nombre, aguilas: 0, birdies: 0, bolas: 0, ultima: null, avatar: null, hcp: null });
      };
      (m.data || []).forEach(x => {
        const nombre = x.nombre; if(!nombre) return;
        const j = buscar(nombre);
        if(String(nombre).length > String(j.nombre).length) j.nombre = nombre;   // se queda el nombre completo
        if(Number(x.dif) <= -2){ j.aguilas++; j.bolas += 2; } else { j.birdies++; j.bolas += 1; }
        if(!j.ultima || x.cuando > j.ultima.cuando) j.ultima = { cuando: x.cuando, hoyo: x.hoyo };
      });
      // Fotos, avatares y hándicap de los jugadores de los dos grupos (la función ve los dos grupos; si falla, se leen los del propio grupo)
      let listo = false;
      try {
        const a = await client.rpc('arbol_jugadores');
        if(!a.error){
          listo = true;
          (a.data || []).forEach(av => Object.keys(por).forEach(k => {
            if(!mismaPersona(por[k].nombre, av.nombre)) return;
            if(av.tipo && av.valor) por[k].avatar = { tipo: av.tipo, valor: av.valor };
            if(av.hcp != null) por[k].hcp = Number(av.hcp);
          }));
        }
      } catch(e){}
      try { const u = await client.rpc('arbol_es_unido'); unido = !u.error && u.data === true; } catch(e){ unido = false; }
      if(!listo){
        try {
          const a = await client.from('avatares').select('player_name, tipo, valor');
          if(!a.error) (a.data || []).forEach(av => { Object.keys(por).forEach(k => { if(mismaPersona(por[k].nombre, av.player_name)) por[k].avatar = { tipo: av.tipo, valor: av.valor }; }); });
        } catch(e){}
        try {
          const p = await client.from('perfiles').select('user_id, player_name').eq('grupo_id', gid);
          const h = await client.from('hcp_global').select('user_id, hcp');
          if(!p.error && !h.error){
            const hc = {}; (h.data || []).forEach(x => { hc[x.user_id] = Number(x.hcp); });
            (p.data || []).forEach(pf => Object.keys(por).forEach(k => { if(mismaPersona(por[k].nombre, pf.player_name) && hc[pf.user_id] != null) por[k].hcp = hc[pf.user_id]; }));
          }
        } catch(e){}
      }
      jugadores = Object.keys(por).map(k => por[k]);
      cargadoEn = Date.now();
    } catch(e){ console.error('Árbol de Navidad: no se pudieron leer los birdies', e); }
    cargando = false;
    pintar();
  }

  // ---------- Dibujo ----------
  function ordenar(lista){
    return lista.slice().sort((a, b) => (b.bolas - a.bolas) || ((b.hcp == null ? -99 : b.hcp) - (a.hcp == null ? -99 : a.hcp)) || norm(a.nombre).localeCompare(norm(b.nombre)));
  }
  function filasNecesarias(total){ let r = 4; while(r * (r + 1) / 2 < Math.max(HUECOS, total)) r++; return r; }

  // Texto oscuro o blanco según el color de la bola (que siempre se lea)
  function letraSobre(hex){
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    const L = .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
    return L > .22 ? '#111111' : '#FFFFFF';
  }

  // Dibujo del árbol (diseño de Opus): ramas en capas con luces, bolas brillantes que cuelgan de un gancho, huecos libres con línea dorada
  function svgArbol(orden, colores, total, encendida){
    const R = filasNecesarias(total);
    const bot = i => 112 + 46 * i, hwi = i => 44 + 26 * i;
    const topi = i => [48, 82, 122, 166][i] != null ? [48, 82, 122, 166][i] : bot(i) - 86;
    const baseDy = bot(R - 1) - 250;              // lo que baja el pie del árbol respecto a 4 filas
    const mitad = hwi(R - 1) + 22;
    const ancho = Math.max(340, mitad * 2 + 20), x0 = 170 - ancho / 2;
    const alto = 314 + baseDy + 0;
    let defs = '<radialGradient id="ansha" cx="35%" cy="30%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".38"/></radialGradient>'
      + '<linearGradient id="antga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F7A57"/><stop offset="1" stop-color="#0E4A35"/></linearGradient>'
      + '<linearGradient id="angold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3DC8E"/><stop offset=".5" stop-color="#C9A54A"/><stop offset="1" stop-color="#8E6F25"/></linearGradient>'
      + '<radialGradient id="anhalo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".9"/><stop offset=".35" stop-color="#C9A54A" stop-opacity=".35"/><stop offset="1" stop-color="#C9A54A" stop-opacity="0"/></radialGradient>';
    let capas = '', luces = '';
    // Pie: sombra, tronco y maceta
    const pie = baseDy;
    let tronco = '<ellipse cx="170" cy="' + (300 + pie) + '" rx="120" ry="9" fill="#000" opacity=".35"/>'
      + '<rect x="158" y="' + (254 + pie) + '" width="24" height="24" fill="#4A2E1E"/><rect x="158" y="' + (254 + pie) + '" width="9" height="24" fill="#5E3B27"/>'
      + '<path d="M136 ' + (274 + pie) + ' H204 L196 ' + (300 + pie) + ' H144 Z" fill="#6E1F2A"/><path d="M136 ' + (274 + pie) + ' H170 V' + (300 + pie) + ' H144 Z" fill="#7E2633"/>'
      + '<rect x="132" y="' + (270 + pie) + '" width="76" height="8" rx="2" fill="url(#angold)"/>';
    // Capas de ramas, de abajo arriba (las de arriba tapan el borde de las de abajo)
    for(let i = R - 1; i >= 0; i--){
      const yt = topi(i), yb = bot(i) + 0, hw = hwi(i), n = Math.max(3, Math.round(hw / 14.5));
      const xl = 170 - hw, xr = 170 + hw;
      let d = 'M170,' + yt + ' L' + xr + ',' + yb;
      for(let k = 0; k < n; k++){ const xm = xr - (2 * hw) * (k + .5) / n, x1 = xr - (2 * hw) * (k + 1) / n; d += ' Q' + xm.toFixed(1) + ',' + (yb + 12) + ' ' + x1.toFixed(1) + ',' + yb; }
      d += ' Z';
      capas += '<path d="' + d + '" fill="url(#antga)"/>';
      // Lado en sombra (derecha) para dar volumen
      let d2 = 'M170,' + yt + ' L' + xr + ',' + yb;
      const mitadN = Math.floor(n / 2);
      for(let k = 0; k < mitadN; k++){ const xm = xr - (2 * hw) * (k + .5) / n, x1 = xr - (2 * hw) * (k + 1) / n; d2 += ' Q' + xm.toFixed(1) + ',' + (yb + 12) + ' ' + x1.toFixed(1) + ',' + yb; }
      d2 += ' L170,' + (yb + 6) + ' Z';
      capas += '<path d="' + d2 + '" fill="#04140E" opacity=".28"/>';
      // Ramitas claras
      for(let k = 1; k <= 4; k++){ const yy = yt + (yb - yt) * (.3 + .13 * k), w = hw * (yy - yt) / (yb - yt) * .55; capas += '<path d="M' + (170 - w * 1.15).toFixed(1) + ',' + (yy).toFixed(1) + ' Q' + (170 - w * .55).toFixed(1) + ',' + (yy - 5).toFixed(1) + ' ' + (170 - w * .1).toFixed(1) + ',' + (yy + 2).toFixed(1) + '" stroke="#3FA57B" stroke-width="1.5" fill="none" opacity=".45" stroke-linecap="round"/>'; }
      // Guirnalda con luces
      if(i > 0 || R < 2){
        const gy = yt + (yb - yt) * .72, gw = hw * (gy - yt) / (yb - yt) * .85;
        luces += '<path d="M' + (170 - gw).toFixed(1) + ',' + gy.toFixed(1) + ' Q170,' + (gy + 22).toFixed(1) + ' ' + (170 + gw).toFixed(1) + ',' + (gy + 10).toFixed(1) + '" stroke="#C9A54A" stroke-width="1" fill="none" opacity=".55"/>';
        const cols = ['#FFE7A3', '#FFF6DA', '#F3C969'];
        for(let k = 0; k < 8; k++){ const t = (k + .5) / 8, lx = (170 - gw) + 2 * gw * t, ly = (1 - t) * (1 - t) * gy + 2 * t * (1 - t) * (gy + 22) + t * t * (gy + 10); luces += '<circle class="an-luz" style="animation-delay:' + ((k * 0.37) % 2.4).toFixed(2) + 's" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="2.4" fill="' + cols[k % 3] + '"/>'; }
      }
    }
    // Huecos
    const dx = 56, huecos = [];
    for(let r = 0; r < R; r++){ const n = r + 1; for(let c = 0; c < n; c++) huecos.push([170 + (c - (n - 1) / 2) * dx, 96 + r * 46]); }
    const lista = [];
    orden.slice().sort((a, b) => norm(a.nombre).localeCompare(norm(b.nombre))).forEach(j => { for(let i = 0; i < j.bolas; i++) lista.push({ j, doble: i < j.aguilas * 2 }); });
    let semilla = 7; const rnd = () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
    const idx = huecos.map((_, i) => i);
    for(let i = idx.length - 1; i > 0; i--){ const k = Math.floor(rnd() * (i + 1)); const t = idx[i]; idx[i] = idx[k]; idx[k] = t; }
    const ocupado = new Set(lista.map((_, i) => idx[i]));
    let aros = '', bolas = '';
    huecos.forEach((q, i) => { if(!ocupado.has(i)) aros += '<g><line x1="' + q[0] + '" y1="' + (q[1] - 27) + '" x2="' + q[0] + '" y2="' + (q[1] - 16) + '" stroke="#C9A54A" stroke-width="1" opacity=".7"/><circle cx="' + q[0] + '" cy="' + q[1] + '" r="14" fill="#04140E" fill-opacity=".35" stroke="#E9CF8C" stroke-width="1.4" stroke-dasharray="3 2.5"/></g>'; });
    lista.forEach((bo, i) => {
      const q = huecos[idx[i]], c = colores[norm(bo.j.nombre)], k = orden.indexOf(bo.j), x = q[0], y = q[1];
      const av = bo.j.avatar, durac = (3.3 + rnd() * 1.1).toFixed(2), ret = (-rnd() * 3).toFixed(2);
      let relleno = bo.doble ? 'url(#angold)' : c, contenido = '';
      const tc = bo.doble ? '#1A1406' : letraSobre(c);
      if(av && av.tipo === 'foto' && av.valor){
        if(defs.indexOf('id="anf' + k + '"') < 0) defs += '<pattern id="anf' + k + '" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="' + esc(av.valor) + '" x="0" y="0" width="1" height="1" preserveAspectRatio="xMidYMid slice"/></pattern>';
        relleno = 'url(#anf' + k + ')';
      } else if(av && av.tipo === 'emoji' && av.valor){
        contenido = '<text x="' + x + '" y="' + (y + 5.5) + '" text-anchor="middle" font-size="15">' + esc(av.valor) + '</text>';
      } else {
        const ini = inicial(bo.j.nombre);
        contenido = '<text x="' + x + '" y="' + (y + 4.3) + '" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="' + (ini.length > 1 ? 11 : 12.5) + '" fill="' + tc + '">' + esc(ini) + '</text>';
      }
      bolas += '<g class="an-bola-g" style="animation-delay:' + ret + 's;animation-duration:' + durac + 's">'
        + '<line x1="' + x + '" y1="' + (y - 27) + '" x2="' + x + '" y2="' + (y - 16) + '" stroke="#C9A54A" stroke-width="1.1"/><rect x="' + (x - 3.5) + '" y="' + (y - 18) + '" width="7" height="5" rx="1" fill="url(#angold)"/>'
        + '<circle cx="' + x + '" cy="' + y + '" r="14" fill="' + relleno + '"/>'
        + (relleno.indexOf('anf') > 0 ? '<circle cx="' + x + '" cy="' + y + '" r="14" fill="none" stroke="' + c + '" stroke-width="2.5"/>' : '')
        + '<circle cx="' + x + '" cy="' + y + '" r="14" fill="url(#ansha)"/>'
        + '<ellipse cx="' + (x - 5) + '" cy="' + (y - 6) + '" rx="4.5" ry="2.6" fill="#fff" opacity=".55" transform="rotate(-30 ' + (x - 5) + ' ' + (y - 6) + ')"/>'
        + contenido + '</g>';
    });
    const estrella = encendida
      ? '<circle cx="170" cy="30" r="34" fill="url(#anhalo)"/><polygon points="170.0,12.0 175.6,26.3 190.9,27.2 179.0,36.9 182.9,51.8 170.0,43.5 157.1,51.8 161.0,36.9 149.1,27.2 164.4,26.3" fill="url(#angold)" stroke="#F3DC8E" stroke-width="1.4"/>'
      : '<polygon points="170.0,12.0 175.6,26.3 190.9,27.2 179.0,36.9 182.9,51.8 170.0,43.5 157.1,51.8 161.0,36.9 149.1,27.2 164.4,26.3" fill="#1B2232" stroke="#C9A54A" stroke-width="1.6" stroke-dasharray="3 2.5"/>';
    const nieve = [[24,40],[300,66],[46,150],[318,176],[20,240],[326,262],[96,100],[250,120]].map(q => '<circle cx="' + (q[0] - 0 + (ancho - 340) / 2 * (q[0] > 170 ? 1 : -1)) + '" cy="' + q[1] + '" r="1.6" fill="#FFFFFF" opacity=".5"/>').join('');
    return '<svg class="an-svg" viewBox="' + x0 + ' 0 ' + ancho + ' ' + (alto + 0) + '" role="img" aria-label="Árbol de Navidad con ' + total + ' bolas colgadas"><defs>' + defs + '</defs>'
      + nieve + tronco + capas + luces + estrella + aros + bolas + '</svg>';
  }

  function bolita(j, colores, tam){
    const c = colores[norm(j.nombre)], av = j.avatar;
    let dentro;
    if(av && av.tipo === 'foto' && av.valor) dentro = '<img src="' + esc(av.valor) + '" alt="">';
    else if(av && av.tipo === 'emoji' && av.valor) dentro = '<span class="an-emo">' + esc(av.valor) + '</span>';
    else dentro = '<span class="an-ini">' + esc(inicial(j.nombre)) + '</span>';
    return '<span class="an-bola' + (tam ? ' ' + tam : '') + '" style="background:' + c + ';box-shadow:0 0 0 3px ' + c + '">' + dentro + '</span>';
  }

  function caja(){
    const lg = document.getElementById('lgPant'); if(!lg) return null;
    let s = document.getElementById('lgArbol');
    if(s) return s;
    s = document.createElement('div'); s.id = 'lgArbol'; s.className = 'an'; s.hidden = true;
    const cab = lg.querySelector('.lg-cab');
    if(cab && cab.nextSibling) lg.insertBefore(s, cab.nextSibling); else lg.appendChild(s);
    return s;
  }

  function pintar(datos){
    const s = caja(); if(!s) return;
    const hoy = hoyIso();
    if(hoy >= OCULTAR){ if(!s.hidden) s.hidden = true; return; }
    const lista = datos || jugadores;
    const orden = ordenar(lista), colores = colorPara(orden);
    const total = orden.reduce((a, j) => a + j.bolas, 0);
    const antes = hoy < INICIO, termino = hoy > FIN, esFin = hoy >= FIN;
    const dias = diasEntre(hoy, FIN);
    const cuenta = antes ? 'Empieza el 1 de diciembre' : termino ? 'Terminado' : dias === 0 ? 'Hoy es el día' : 'Quedan <b>' + dias + '</b> ' + (dias === 1 ? 'día' : 'días');
    const R = filasNecesarias(total), cupo = R * (R + 1) / 2, libres = Math.max(cupo - total, 0);
    const lider = orden.length && orden[0].bolas > 0 ? orden[0] : null;
    let h = '<div class="an-cab"><div><div class="an-eti">Liga de Navidad</div><h2 class="an-tit">Árbol de los birdies</h2><p class="an-sub">Del 1 al 24 de diciembre</p>' + (unido ? '<p class="an-sub an-uno">Los Iscariotes y Los Domingueros, en un solo árbol</p>' : '') + '</div><div class="an-dias">' + cuenta + '</div></div>';
    h += '<div class="an-arbol">' + svgArbol(orden, colores, total, esFin && !!lider) + '</div>';
    if(esFin && lider) h += '<div class="an-gana"><span>Ganador</span><b>' + esc(lider.nombre) + '</b></div>';
    h += '<div class="an-nums"><div><b>' + total + '</b> ' + (total === 1 ? 'bola' : 'bolas') + '</div><i></i><div><b>' + libres + '</b> ' + (libres === 1 ? 'hueco libre' : 'huecos libres') + '</div></div>';
    if(R > 4) h += '<p class="an-nota">El árbol empezó con 10 huecos y, al llenarse, le ha salido una fila nueva.</p>';
    if(!total){
      h += '<p class="an-vacio">' + (antes ? 'El árbol está listo. Cada birdie que hagas desde el 1 de diciembre cuelga una bola.' : 'El árbol está vacío. Haz un birdie y cuelga la primera bola.') + '</p>';
    } else {
      h += '<div class="an-lista">' + orden.map((j, i) => {
        const dato = [j.birdies ? j.birdies + (j.birdies === 1 ? ' birdie' : ' birdies') : '', j.aguilas ? j.aguilas + (j.aguilas === 1 ? ' águila' : ' águilas') : ''].filter(Boolean).join(' · ');
        const lid = i === 0 && lider;
        return '<div class="an-fila' + (lid ? ' an-oro' : '') + '">' + (lid ? '<i class="an-corona" aria-hidden="true"></i>' : '') + bolita(j, colores) + '<span class="an-nom"><b>' + esc(j.nombre) + '</b><em>' + esc(dato) + '</em></span><span class="an-n">' + j.bolas + '</span></div>';
      }).join('') + '</div>';
      const ult = orden.filter(j => j.ultima).sort((a, b) => String(b.ultima.cuando).localeCompare(String(a.ultima.cuando)))[0];
      if(ult) h += '<div class="an-ult">' + bolita(ult, colores, 'an-peq') + '<span><em>Última bola colgada</em><b>' + esc(ult.nombre) + '</b> · hoyo ' + esc(ult.ultima.hoyo) + ' · ' + esc(fechaCorta(ult.ultima.cuando)) + '</span></div>';
    }
    h += '<p class="an-reglas">Un birdie es 1 bola. Un águila son 2 bolas. El 24 de diciembre se enciende la estrella para quien más bolas tenga. Si hay empate, gana el de hándicap más alto.</p>';
    if(s.dataset.html !== h){ s.innerHTML = h; s.dataset.html = h; }
    if(s.hidden) s.hidden = false;
  }

  window.acgolfArbol = { pintar, recargar: () => { cargadoEn = 0; return cargar(); }, ponerDatos: (lista, esUnido) => { jugadores = lista || []; if(esUnido !== undefined) unido = !!esUnido; cargadoEn = Date.now() + 3600000; pintar(); } };

  // Se lee al abrir la pestaña Liga y se repasa cada minuto mientras se ve
  setInterval(() => {
    const lg = document.getElementById('lgPant');
    if(!lg || lg.hidden){ return; }
    if(!document.getElementById('lgArbol') || document.getElementById('lgArbol').hidden) pintar();
    if(Date.now() - cargadoEn > 60000) cargar();
  }, 1500);
})();
