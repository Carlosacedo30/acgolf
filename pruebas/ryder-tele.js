// Ryder en la tele (acgolf TV): cuando hay una Ryder hoy, la rotación de pantallas añade
// el marcador de los dos equipos y los partidos por modalidad. Sin botones: lo decide la tele sola.
(function(){
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let datos = null, timer = null;
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  async function leer(){
    const A = window.acgolfRyder; if(!A || !A.traerUltima) return;
    let r = null; try { r = await A.traerUltima(); } catch(e){}
    datos = (r && r.duelos && r.duelos.length && (!r.meta.date || r.meta.date === hoy())) ? r : null;
  }
  function vigilar(on){
    clearInterval(timer); timer = null;
    if(!on){ datos = null; return; }
    leer(); timer = setInterval(leer, 20000);
  }
  function vMarcador(){
    const A = window.acgolfRyder, r = datos, m = r.meta, p = A.puntos(r), total = r.duelos.length, ganar = total / 2 + .5;
    const fin = p.A >= ganar ? 'A' : p.B >= ganar ? 'B' : (total && p.A + p.B === total && p.A === p.B ? '=' : null);
    return '<div class="tv-card rty-card" style="--ca:' + esc(m.colorA) + ';--cb:' + esc(m.colorB) + '"><h4><span>' + esc((m.titulo || 'RYDER CUP').toUpperCase()) + '</span><span>MARCADOR</span></h4>'
      + '<div class="rty-mar"><div class="rty-eq a"><span>' + esc(m.nombreA) + '</span><b>' + A.pts(p.A) + '</b></div><div class="rty-eq b"><span>' + esc(m.nombreB) + '</span><b>' + A.pts(p.B) + '</b></div></div>'
      + '<p class="rty-pie">' + (fin ? (fin === '=' ? 'Empate final' : 'Ganan los ' + esc(fin === 'A' ? m.nombreA : m.nombreB)) : 'Previsto ' + A.pts(p.pa) + ' – ' + A.pts(p.pb) + ' · para ganar ' + A.pts(ganar)) + '</p></div>';
  }
  function paginas(){
    const A = window.acgolfRyder, r = datos, out = [];
    A.ORDEN_MODOS.forEach(t => {
      const idx = r.duelos.map((d, i) => i).filter(i => r.duelos[i].tipo === t);
      for(let k = 0; k < idx.length; k += 3) out.push({ t, idx: idx.slice(k, k + 3) });
    });
    return out;
  }
  function vPartidos(pg){
    return function(){
      const A = window.acgolfRyder, r = datos, m = r.meta;
      const filas = pg.idx.map(i => {
        const d = r.duelos[i], e = A.estado(r, d), col = e.lider === 'A' ? m.colorA : e.lider === 'B' ? m.colorB : '#4A5058';
        return '<div class="rty-par"><div class="rty-j a" style="--c:' + esc(m.colorA) + '">' + d.a.map(esc).join('<br>') + '</div>'
          + '<div class="rty-est" style="background:' + esc(col) + '"><b>' + esc(e.grande) + '</b><small>' + esc(e.pequeno) + '</small></div>'
          + '<div class="rty-j b" style="--c:' + esc(m.colorB) + '">' + d.b.map(esc).join('<br>') + '</div></div>';
      }).join('');
      return '<div class="tv-card rty-card"><h4><span>' + esc(A.MODOS[pg.t].nombre.toUpperCase()) + '</span><span>' + esc((m.nombreA + ' – ' + m.nombreB).toUpperCase()) + '</span></h4>' + filas + '</div>';
    };
  }
  // Las pantallas que la tele añade a su rotación (vacío si hoy no hay Ryder)
  function vistas(){
    if(!datos || !window.acgolfRyder) return [];
    try { return [() => vMarcador()].concat(paginas().map(vPartidos)); } catch(e){ return []; }
  }
  window.acgolfRyderTele = { vigilar, vistas, _poner: r => { datos = r; } };
})();
