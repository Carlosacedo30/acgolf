// Tele de la Ryder (propia, sin Curro ni Lola): marcador de los dos equipos y los partidos por modalidad,
// con pantallas que rotan solas, carteles escritos cuando cambia un partido y datos que se actualizan solos.
// Se abre desde la tarjeta «EN DIRECTO · Ryder» del Inicio.
(function(){
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let ov = null, datos = null, code = null, vivo = false, tD = null, tR = null, tCartel = null;
  let pagina = 0, memoria = {}, cola = [];
  const A = () => window.acgolfRyder;
  function crear(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.id = 'ryTv'; ov.className = 'rtv'; ov.hidden = true;
    ov.innerHTML = '<div class="rtv-top"><div class="rtv-vivo"><i></i>EN DIRECTO</div><button type="button" class="rtv-x" id="rtvX" aria-label="Cerrar">✕</button></div>'
      + '<div class="rtv-cuerpo" id="rtvCuerpo"></div><div class="rtv-rot" id="rtvRot" hidden></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rtvX').onclick = cerrar;
    return ov;
  }
  function cartel(txt){
    cola.push(txt); if(tCartel) return;
    (function sig(){
      const el = document.getElementById('rtvRot'); const t = cola.shift();
      if(!el || !t){ if(el) el.hidden = true; tCartel = null; return; }
      el.textContent = t; el.hidden = false; tCartel = setTimeout(sig, 6000);
    })();
  }
  function paginas(r){
    const out = [];
    A().ORDEN_MODOS.forEach(t => {
      const idx = r.duelos.map((d, i) => i).filter(i => r.duelos[i].tipo === t);
      for(let k = 0; k < idx.length; k += 3) out.push({ t, idx: idx.slice(k, k + 3) });
    });
    return out;
  }
  function pintar(primera){
    const r = datos, c = document.getElementById('rtvCuerpo'); if(!r || !c) return;
    const m = r.meta || {}, p = A().puntos(r), total = r.duelos.length, ganar = total / 2 + .5;
    const fin = p.A >= ganar ? 'A' : p.B >= ganar ? 'B' : (total && p.A + p.B === total && p.A === p.B ? '=' : null);
    const pgs = paginas(r); if(pagina >= pgs.length) pagina = 0;
    const pg = pgs[pagina];
    // carteles cuando cambia un partido
    r.duelos.forEach((d, i) => {
      const e = A().estado(r, d), clave = e.grande + '|' + e.pequeno + '|' + (d.cerrado ? 1 : 0);
      if(memoria[i] != null && memoria[i] !== clave && !primera){
        const q = e.lider === 'A' ? m.nombreA : e.lider === 'B' ? m.nombreB : null;
        cartel(A().MODOS[d.tipo].nombre + ': ' + d.a.join(' y ') + ' contra ' + d.b.join(' y ') + (d.cerrado ? ' · partido finalizado' : '') + (q ? ' · van arriba los ' + q + ' (' + e.grande + ')' : ' · ' + String(e.grande).toLowerCase()));
      }
      memoria[i] = clave;
    });
    let h = '<div class="rtv-tit">' + esc(m.titulo || 'Ryder Cup') + '</div>'
      + '<div class="rtv-mar" style="--ca:' + esc(m.colorA) + ';--cb:' + esc(m.colorB) + '">'
      + '<div class="rtv-eq a"><span>' + esc(m.nombreA) + '</span><b>' + A().pts(p.A) + '</b></div>'
      + '<div class="rtv-eq b"><span>' + esc(m.nombreB) + '</span><b>' + A().pts(p.B) + '</b></div></div>'
      + '<div class="rtv-prev">' + (fin ? (fin === '=' ? 'Empate final' : 'Ganan los ' + esc(fin === 'A' ? m.nombreA : m.nombreB)) : 'Previsto: ' + A().pts(p.pa) + ' – ' + A().pts(p.pb) + ' · Para ganar ' + A().pts(ganar)) + '</div>';
    if(pg){
      h += '<div class="rtv-sec">' + esc(A().MODOS[pg.t].nombre) + '</div>';
      pg.idx.forEach(i => {
        const d = r.duelos[i], e = A().estado(r, d), col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#4A5058';
        h += '<div class="rtv-par"><div class="rtv-j a" style="--c:' + esc(m.colorA) + '">' + d.a.map(esc).join('<br>') + '</div>'
          + '<div class="rtv-est" style="background:' + esc(col) + '"><b>' + esc(e.grande) + '</b><small>' + (d.cerrado ? '🔒 Final' : esc(e.pequeno)) + '</small></div>'
          + '<div class="rtv-j b" style="--c:' + esc(m.colorB) + '">' + d.b.map(esc).join('<br>') + '</div></div>';
      });
      h += '<div class="rtv-pts">' + pgs.map((_, k) => '<i' + (k === pagina ? ' class="on"' : '') + '></i>').join('') + '</div>';
    }
    c.innerHTML = h;
  }
  async function leer(primera){
    let r = null; try { r = await A().traer(code); } catch(e){}
    if(!r || !vivo) return;
    datos = r; pintar(primera);
  }
  async function abrir(cod){
    code = cod; crear(); ov.hidden = false; vivo = true; memoria = {}; cola = []; pagina = 0;
    document.body.classList.add('rtv-abierta');
    document.getElementById('rtvCuerpo').innerHTML = '<div class="rtv-cargando">Cargando la tele…</div>';
    await leer(true);
    clearInterval(tD); tD = setInterval(() => leer(false), 8000);
    clearInterval(tR); tR = setInterval(() => { pagina++; pintar(false); }, 9000);
    try { if(window.acgolfTele && window.acgolfTele._musica) window.acgolfTele._musica(true, true); } catch(e){}
  }
  function cerrar(){
    vivo = false; clearInterval(tD); clearInterval(tR); clearTimeout(tCartel); tCartel = null; cola = [];
    if(ov) ov.hidden = true; document.body.classList.remove('rtv-abierta');
    try { if(window.acgolfTele && window.acgolfTele._musica) window.acgolfTele._musica(false); } catch(e){}
  }
  window.acgolfRyderTele = { abrir, cerrar, _poner: r => { datos = r; vivo = true; pintar(true); } };
})();
