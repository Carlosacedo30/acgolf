/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Árbol de Navidad de los birdies (pestaña Liga; idea de Carlos, 8-dic-2026) ---
// · Cada BIRDIE (un golpe menos que el par del hoyo, sin hándicap) cuelga UNA bola en el árbol; un ÁGUILA cuelga DOS.
// · Cuenta desde el 1 de diciembre de 2026 y cuenta hasta el 24 de diciembre. Solo cuentan los golpes anotados
//   en esas fechas por los jugadores del grupo.
// · La bola es del color del jugador y lleva su foto o avatar si lo tiene (tabla avatares); si no, su inicial.
// · El árbol empieza con 10 huecos y, si se llenan, le sale una fila nueva abajo.
// · El 24 de diciembre se enciende la estrella con el nombre del ganador (el que más bolas tiene).
// Solo LEE (marcas, rounds, avatares). No guarda nada y no toca ninguna otra pantalla.
(function(){
  'use strict';
  const INICIO = '2026-12-01', FIN = '2026-12-24', OCULTAR = '2027-01-06';
  const HUECOS = 10;
  const COLORES = ['#E24B4A', '#EF9F27', '#378ADD', '#7F77DD', '#1D9E75', '#D4537E', '#D85A30', '#5BB8D4', '#9BB43A', '#B07CC6', '#C9A54A', '#7FA8E8'];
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
  let cargadoEn = 0, cargando = false;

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
      const m = await client.from('marcas').select('round_code, grupo, jugador_idx, hoyo, golpes, updated_at').gte('updated_at', desde).lte('updated_at', new Date(FIN + 'T23:59:59+01:00').toISOString()).limit(5000);
      if(m.error) throw m.error;
      const marcas = (m.data || []).filter(x => Number(x.golpes) > 0);
      const codes = [...new Set(marcas.map(x => x.round_code))];
      let rondas = {};
      if(codes.length){
        const r = await client.from('rounds').select('code, grupo_id, course_par, match_groups').in('code', codes).eq('grupo_id', gid);
        if(r.error) throw r.error;
        (r.data || []).forEach(x => { rondas[x.code] = x; });
      }
      const por = {};   // clave de persona -> jugador
      const buscar = nombre => {
        for(const k of Object.keys(por)) if(mismaPersona(por[k].nombre, nombre)) return por[k];
        return (por[norm(nombre)] = { nombre, aguilas: 0, birdies: 0, bolas: 0, ultima: null, avatar: null, hcp: null });
      };
      marcas.forEach(x => {
        const ron = rondas[x.round_code]; if(!ron) return;
        const par = Array.isArray(ron.course_par) ? Number(ron.course_par[Number(x.hoyo) - 1]) : NaN;
        if(!par) return;
        const g = Array.isArray(ron.match_groups) ? ron.match_groups[x.grupo] : null;
        const nombre = g && Array.isArray(g.players) ? g.players[x.jugador_idx] : null;
        if(!nombre) return;
        const dif = Number(x.golpes) - par;
        if(dif > -1) return;
        const j = buscar(nombre);
        if(String(nombre).length > String(j.nombre).length) j.nombre = nombre;   // se queda el nombre completo
        if(dif <= -2){ j.aguilas++; j.bolas += 2; } else { j.birdies++; j.bolas += 1; }
        if(!j.ultima || x.updated_at > j.ultima.cuando) j.ultima = { cuando: x.updated_at, hoyo: x.hoyo };
      });
      // Fotos y avatares (los mismos que ve la app en las clasificaciones)
      try {
        const a = await client.from('avatares').select('player_name, tipo, valor');
        if(!a.error) (a.data || []).forEach(av => { Object.keys(por).forEach(k => { if(mismaPersona(por[k].nombre, av.player_name)) por[k].avatar = { tipo: av.tipo, valor: av.valor }; }); });
      } catch(e){}
      // Hándicap, solo para desempatar el 24 (gana el de hándicap más alto)
      try {
        const p = await client.from('perfiles').select('user_id, player_name').eq('grupo_id', gid);
        const h = await client.from('hcp_global').select('user_id, hcp');
        if(!p.error && !h.error){
          const hc = {}; (h.data || []).forEach(x => { hc[x.user_id] = Number(x.hcp); });
          (p.data || []).forEach(pf => Object.keys(por).forEach(k => { if(mismaPersona(por[k].nombre, pf.player_name) && hc[pf.user_id] != null) por[k].hcp = hc[pf.user_id]; }));
        }
      } catch(e){}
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

  function svgArbol(orden, colores, total, encendida){
    const R = filasNecesarias(total), step = 54, y0 = 46, primera = 98;
    const dx = Math.min(44, 312 / Math.max(R - 1, 1));
    const baseY = primera + (R - 1) * step + 36;
    const necesario = ((R - 1) * dx / 2 + 24) * (baseY - y0) / (baseY - 36 - y0);
    const mitad = Math.max(necesario, 96);
    const hw = y => mitad * (y - y0) / (baseY - y0);
    const verdes = ['#33894A', '#2C7C40', '#256B36', '#1F5A2E'];
    const cortes = [[0.00, 0.36], [0.26, 0.60], [0.50, 0.82], [0.72, 1.00]];
    const H = baseY - y0;
    let defs = '', capas = '', bolas = '', aros = '';
    // Capas de ramas (de abajo arriba, para que las de arriba tapen el borde)
    for(let t = cortes.length - 1; t >= 0; t--){
      const ya = y0 + H * cortes[t][0], yb = y0 + H * cortes[t][1];
      const wa = hw(ya), wb = hw(yb) * 1.12, n = Math.max(3, Math.round(wb / 22));
      let d = 'M' + (200 - wa).toFixed(1) + ' ' + ya.toFixed(1) + ' L' + (200 - wb).toFixed(1) + ' ' + yb.toFixed(1);
      for(let i = 0; i < n; i++){ const x1 = 200 - wb + (2 * wb) * (i + 1) / n, xm = 200 - wb + (2 * wb) * (i + .5) / n; d += ' Q' + xm.toFixed(1) + ' ' + (yb + 9).toFixed(1) + ' ' + x1.toFixed(1) + ' ' + yb.toFixed(1); }
      d += ' L' + (200 + wa).toFixed(1) + ' ' + ya.toFixed(1) + ' Z';
      capas += '<path d="' + d + '" fill="' + verdes[t] + '"/>';
    }
    // Huecos
    const huecos = [];
    for(let r = 0; r < R; r++){ const n = r + 1; for(let c = 0; c < n; c++) huecos.push([200 + (c - (n - 1) / 2) * dx, primera + r * step]); }
    // Reparto estable de las bolas en los huecos (mismo orden cada vez: por jugador y número de bola)
    const lista = [];
    orden.slice().sort((a, b) => norm(a.nombre).localeCompare(norm(b.nombre))).forEach(j => { for(let i = 0; i < j.bolas; i++) lista.push({ j, doble: i < j.aguilas * 2 }); });
    let semilla = 7; const rnd = () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
    const idx = huecos.map((_, i) => i);
    for(let i = idx.length - 1; i > 0; i--){ const k = Math.floor(rnd() * (i + 1)); const t = idx[i]; idx[i] = idx[k]; idx[k] = t; }
    huecos.forEach((p, i) => { if(i >= lista.length) aros += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1] + '" r="16" fill="none" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="3 3"/>'; });
    lista.forEach((b, i) => {
      const p = huecos[idx[i]], c = colores[norm(b.j.nombre)], k = orden.indexOf(b.j), x = p[0].toFixed(1), y = p[1];
      const av = b.j.avatar;
      let relleno = c, contenido = '';
      if(av && av.tipo === 'foto' && av.valor){
        if(defs.indexOf('id="f' + k + '"') < 0) defs += '<pattern id="f' + k + '" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="' + esc(av.valor) + '" x="0" y="0" width="1" height="1" preserveAspectRatio="xMidYMid slice"/></pattern>';
        relleno = 'url(#f' + k + ')';
      } else if(av && av.tipo === 'emoji' && av.valor){
        contenido = '<text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle" font-size="17">' + esc(av.valor) + '</text>';
      } else {
        contenido = '<text x="' + x + '" y="' + (y + 4.5) + '" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF" font-family="Archivo, system-ui, sans-serif">' + esc(inicial(b.j.nombre)) + '</text>';
      }
      bolas += '<g><rect x="' + (p[0] - 4) + '" y="' + (y - 22) + '" width="8" height="7" rx="1.5" fill="#E9CF8C"/>'
        + '<circle cx="' + x + '" cy="' + y + '" r="16" fill="' + relleno + '" stroke="' + (b.doble ? '#F5D77A' : c) + '" stroke-width="' + (b.doble ? 3.5 : 3) + '"/>'
        + (relleno === c ? '' : '<circle cx="' + x + '" cy="' + y + '" r="16" fill="none" stroke="' + c + '" stroke-width="3"/>')
        + (b.doble ? '<circle cx="' + x + '" cy="' + y + '" r="19.5" fill="none" stroke="#F5D77A" stroke-width="1.5"/>' : '')
        + contenido + '</g>';
    });
    const alto = baseY + 66;
    const estrella = encendida
      ? '<g><circle cx="200" cy="27" r="26" fill="#F5D77A" opacity=".22"/><polygon points="200,4 207,22 227,22 211,34 217,53 200,42 183,53 189,34 173,22 193,22" fill="#F5D77A" stroke="#C9A54A" stroke-width="1.5"/></g>'
      : '<polygon points="200,6 207,24 226,24 211,35 217,53 200,43 183,53 189,35 174,24 193,24" fill="none" stroke="#9AA3B0" stroke-width="1.6" stroke-dasharray="3 3"/>';
    const nieve = [[40, 60], [350, 90], [64, 190], [338, 230], [28, 300], [372, 330], [110, 120], [300, 150]].map(p => '<circle cx="' + p[0] + '" cy="' + (p[1] % (alto - 40)) + '" r="1.8" fill="#FFFFFF" opacity=".55"/>').join('');
    return '<svg class="an-svg" viewBox="0 0 400 ' + alto + '" role="img" aria-label="Árbol de Navidad con ' + total + ' bolas colgadas"><defs>' + defs + '</defs>'
      + nieve + capas
      + '<rect x="182" y="' + (baseY + 4) + '" width="36" height="30" fill="#6B4423"/><path d="M164 ' + (baseY + 30) + 'h72l-8 28h-56z" fill="#8A1A21"/><rect x="160" y="' + (baseY + 26) + '" width="80" height="8" rx="3" fill="#C9A54A"/>'
      + aros + bolas + estrella + '</svg>';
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
    let h = '<div class="an-cab"><div><div class="an-eti">Liga de Navidad</div><h2 class="an-tit">Árbol de los birdies</h2><p class="an-sub">Del 1 al 24 de diciembre</p></div><div class="an-dias">' + cuenta + '</div></div>';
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

  window.acgolfArbol = { pintar, recargar: () => { cargadoEn = 0; return cargar(); }, ponerDatos: lista => { jugadores = lista || []; cargadoEn = Date.now() + 3600000; pintar(); } };

  // Se lee al abrir la pestaña Liga y se repasa cada minuto mientras se ve
  setInterval(() => {
    const lg = document.getElementById('lgPant');
    if(!lg || lg.hidden){ return; }
    if(!document.getElementById('lgArbol') || document.getElementById('lgArbol').hidden) pintar();
    if(Date.now() - cargadoEn > 60000) cargar();
  }, 1500);
})();
