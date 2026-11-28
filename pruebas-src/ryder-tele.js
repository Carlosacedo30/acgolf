// Tele de la Ryder: marcador de equipos en grande + todos los partidos, con rótulos cuando cambia algo.
(function(){
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let ov = null, timer = null, code = null, memoria = {}, cola = [], rotT = null, vivo = false;
  function R(){ return window.acgolfRyder; }
  function crear(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.id = 'ryTv'; ov.className = 'rtv'; ov.hidden = true;
    ov.innerHTML = '<div class="rtv-top"><div class="rtv-vivo"><i></i>EN DIRECTO</div><button type="button" class="rtv-x" id="rtvX" aria-label="Cerrar">✕</button></div>'
      + '<div class="rtv-cuerpo" id="rtvCuerpo"></div><div class="rtv-rot" id="rtvRot" hidden></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rtvX').onclick = cerrar;
    return ov;
  }
  function rotulo(txt){
    cola.push(txt); if(rotT) return;
    (function sig(){
      const el = document.getElementById('rtvRot'); if(!el) { rotT = null; return; }
      const t = cola.shift();
      if(!t){ el.hidden = true; rotT = null; return; }
      el.textContent = t; el.hidden = false;
      rotT = setTimeout(sig, 5500);
    })();
  }
  async function refrescar(primera){
    const A = R(); if(!A || !code) return;
    let r = null; try { r = await A.traer(code); } catch(e){}
    if(!r || !vivo) return;
    pintar(r, primera);
  }
  function pintar(r, primera){
    const A = R(), m = r.meta || {}, p = A.puntos(r), total = r.duelos.length, ganar = total / 2 + .5;
    const fin = p.A >= ganar ? 'A' : p.B >= ganar ? 'B' : (total && p.A + p.B === total && p.A === p.B ? '=' : null);
    let h = '<div class="rtv-tit">' + esc(m.titulo || 'Ryder Cup') + '</div>'
      + '<div class="rtv-mar" style="--ca:' + esc(m.colorA) + ';--cb:' + esc(m.colorB) + '">'
      + '<div class="rtv-eq a"><span>' + esc(m.nombreA) + '</span><b>' + A.pts(p.A) + '</b></div>'
      + '<div class="rtv-eq b"><span>' + esc(m.nombreB) + '</span><b>' + A.pts(p.B) + '</b></div></div>'
      + '<div class="rtv-prev">Previsto: ' + A.pts(p.pa) + ' – ' + A.pts(p.pb) + ' · Para ganar ' + A.pts(ganar) + '</div>'
      + (fin ? '<div class="rtv-gana">' + (fin === '=' ? 'Empate final' : 'Ganan los ' + esc(fin === 'A' ? m.nombreA : m.nombreB)) + '</div>' : '');
    A.ORDEN_MODOS.forEach(t => {
      const idx = r.duelos.map((d, i) => i).filter(i => r.duelos[i].tipo === t);
      if(!idx.length) return;
      h += '<div class="rtv-sec">' + esc(A.MODOS[t].nombre) + '</div>';
      idx.forEach(i => {
        const d = r.duelos[i], e = A.estado(r, d);
        const col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#4A5058';
        const clave = e.grande + '|' + e.pequeno;
        const cambio = memoria[i] != null && memoria[i] !== clave;
        if(cambio && !primera){
          const quien = e.lider === 'A' ? m.nombreA : e.lider === 'B' ? m.nombreB : null;
          rotulo(A.MODOS[t].nombre + ': ' + d.a.join(' y ') + ' contra ' + d.b.join(' y ') + (quien ? ' · van arriba los ' + quien + ' (' + e.grande + ')' : ' · ' + e.grande.toLowerCase()));
        }
        memoria[i] = clave;
        h += '<div class="rtv-par' + (cambio && !primera ? ' nuevo' : '') + '">'
          + '<div class="rtv-j a" style="--c:' + esc(m.colorA) + '">' + d.a.map(esc).join('<br>') + '</div>'
          + '<div class="rtv-est" style="background:' + esc(col) + '"><b>' + esc(e.grande) + '</b><small>' + esc(e.pequeno) + '</small></div>'
          + '<div class="rtv-j b" style="--c:' + esc(m.colorB) + '">' + d.b.map(esc).join('<br>') + '</div></div>';
      });
    });
    const c = document.getElementById('rtvCuerpo'); if(c) c.innerHTML = h;
  }
  async function abrir(cod){
    code = cod; crear(); ov.hidden = false; vivo = true; memoria = {}; cola = [];
    document.body.classList.add('rtv-abierta');
    document.getElementById('rtvCuerpo').innerHTML = '<div class="rtv-cargando">Cargando la tele…</div>';
    await refrescar(true);
    clearInterval(timer); timer = setInterval(() => refrescar(false), 8000);
    try { if(window.acgolfTele && window.acgolfTele._musica) window.acgolfTele._musica(true, true); } catch(e){}
  }
  function cerrar(){
    vivo = false; clearInterval(timer); clearTimeout(rotT); rotT = null; cola = [];
    if(ov) ov.hidden = true; document.body.classList.remove('rtv-abierta');
    try { if(window.acgolfTele && window.acgolfTele._musica) window.acgolfTele._musica(false); } catch(e){}
  }
  window.acgolfRyderTele = { abrir, cerrar, _pintar: pintar };
})();
