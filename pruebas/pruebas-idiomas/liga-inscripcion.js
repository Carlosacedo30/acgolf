/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Inscripción de ligas por enlace de WhatsApp (28-nov-2026) ---
// El administrador abre la inscripción (nombre, campo, jornadas) y manda UN enlace por WhatsApp. Los jugadores del grupo pulsan
// «Apuntarme». Al cerrar la lista, «Crear la liga con los apuntados» abre el formulario normal de crear liga con esos jugadores.
// Se guarda como fila de «rounds» sin campo (round_name «Inscripción Liga»): no sale en «Últimas partidas».
(function(){
  const TAG = 'Inscripción Liga', PEND = 'acgolf_liga_ins_pend';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const admin = () => !!(window.miPerfil && window.miPerfil.es_admin);
  const yo = () => (window.miPerfil && window.miPerfil.player_name) || '';
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const base = () => location.origin + location.pathname;
  let ov = null, r = null, creando = false, canal = null;

  function deFila(row){
    const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
    const g = mg.find(x => x && x.meta) || {}, m = g.meta || {};
    return { id: row.id, code: row.code, updatedAt: row.updated_at, nombre: m.nombre || 'Liga', campo: m.campo || '', campoId: m.campoId || '', jornadas: m.jornadas || 8, hoyos: m.hoyos === 9 ? 9 : 18, cerrada: !!m.cerrada, players: (g.players || []).slice() };
  }
  function aGrupos(x){
    return [{ meta: { nombre: x.nombre, campo: x.campo, campoId: x.campoId, jornadas: x.jornadas, hoyos: x.hoyos, cerrada: !!x.cerrada }, players: x.players.slice(), scores: {}, handicaps: [] }];
  }
  async function traer(code){
    const c = initSupabase(); if(!c) return null;
    const { data, error } = await c.rpc('liga_ins_leer', { p_code: code || null });
    if(error || !data) return null;
    return deFila(data);
  }
  async function cambiar(fn){
    const c = initSupabase(); if(!c || !r) return false;
    for(let i = 0; i < 4; i++){
      const f = await traer(r.code); if(!f) break;
      fn(f);
      const ahora = new Date().toISOString();
      const { data, error } = await c.from('rounds').update({ match_groups: aGrupos(f), updated_at: ahora }).eq('id', f.id).eq('updated_at', f.updatedAt).select('id');
      if(error){ console.error(error); break; }
      if(data && data.length){ f.updatedAt = ahora; r = f; return true; }
    }
    alert('No se pudo guardar. Revisa la conexión y vuelve a probar.');
    return false;
  }
  async function apuntar(quitar){
    const c = initSupabase(); if(!c || !r) return;
    const { data, error } = await c.rpc('liga_ins_apuntar', { p_code: r.code, p_quitar: !!quitar });
    if(error){ alert(String(error.message || 'No se pudo apuntar.').replace(/^.*?:\s*/, '')); return; }
    if(data) r = deFila(data);
    pintar();
  }
  function vigilar(){
    const c = initSupabase(); if(!c || !r) return;
    if(canal){ try { c.removeChannel(canal); } catch(e){} }
    canal = c.channel('ligains-' + r.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rounds', filter: 'id=eq.' + r.id }, p => {
      if(p.new && ov && !ov.hidden && !creando){ r = deFila(p.new); pintar(); }
    }).subscribe();
  }
  function ventana(){
    if(ov) return ov;
    ov = document.createElement('div'); ov.id = 'ligInsOv'; ov.className = 'li-ov'; ov.hidden = true;
    document.body.appendChild(ov);
    return ov;
  }
  const cab = (k, t) => '<button type="button" class="li-x" id="liX" aria-label="Cerrar">✕</button><div class="li-k">' + k + '</div><h1 class="li-h">' + esc(t) + '</h1>';
  function mensaje(){
    return '⛳ ' + r.nombre + '\n' + (r.campo ? r.campo + ' · ' : '') + r.jornadas + ' jornadas · ' + r.hoyos + ' hoyos\nPara apuntarte a la liga pulsa aquí:\n' + base() + '?liga=' + r.code;
  }
  function mandarWA(){
    const u = 'https://wa.me/?text=' + encodeURIComponent(mensaje());
    if(!window.open(u, '_blank')) location.href = u;
  }
  function pintar(){
    const o = ventana();
    if(creando) return pintarCrear();
    if(!r){
      o.innerHTML = '<div class="li-in">' + cab('Ligas', 'Inscripción de liga')
        + '<div class="li-card"><b>No hay ninguna inscripción abierta</b><small>' + (admin() ? 'Ábrela y manda el enlace por WhatsApp.' : 'La abre el administrador del grupo. Cuando mande el enlace, podrás apuntarte aquí.') + '</small></div>'
        + (admin() ? '<button type="button" class="li-btn" id="liNueva">Abrir inscripción</button>' : '') + '</div>';
      document.getElementById('liX').onclick = cerrar;
      if(document.getElementById('liNueva')) document.getElementById('liNueva').onclick = () => { creando = true; pintar(); };
      return;
    }
    const estoy = r.players.some(n => norm(n) === norm(yo()));
    let h = '<div class="li-in">' + cab(r.cerrada ? 'Lista cerrada' : 'Inscripción abierta', r.nombre)
      + '<div class="li-card"><small>' + esc((r.campo ? r.campo + ' · ' : '') + r.jornadas + ' jornadas · ' + r.hoyos + ' hoyos') + '</small><b>' + r.players.length + (r.players.length === 1 ? ' apuntado' : ' apuntados') + '</b></div>';
    if(!admin() || true){
      if(r.cerrada) h += '<div class="li-cerr">🔒 La lista está cerrada</div>';
      else if(estoy) h += '<div class="li-ya">✔ Estás apuntado</div><button type="button" class="li-btn oro" id="liQuitarme">Quitarme de la lista</button>';
      else h += '<button type="button" class="li-btn" id="liApuntar">Apuntarme a la liga</button>';
    }
    h += '<div class="li-card"><div class="li-t">APUNTADOS</div>' + (r.players.length ? r.players.map(n => '<div class="li-fila"><span>' + esc(n) + '</span>' + (admin() && !r.cerrada ? '<button type="button" class="li-q" data-n="' + esc(n) + '" aria-label="Quitar a ' + esc(n) + '">Quitar</button>' : '') + '</div>').join('') : '<small>Todavía no se ha apuntado nadie.</small>') + '</div>';
    if(admin()){
      h += '<button type="button" class="li-btn oro" id="liWa">Mandar el enlace por WhatsApp</button>'
        + '<button type="button" class="li-btn oro" id="liCerrar">' + (r.cerrada ? 'Reabrir la lista' : 'Cerrar la lista') + '</button>'
        + '<button type="button" class="li-btn" id="liCrear"' + (r.players.length < 2 ? ' disabled' : '') + '>Crear la liga con los apuntados</button>'
        + '<button type="button" class="li-sec" id="liBorrar">Borrar esta inscripción</button>';
    }
    o.innerHTML = h + '</div>';
    document.getElementById('liX').onclick = cerrar;
    const $ = id => document.getElementById(id);
    if($('liApuntar')) $('liApuntar').onclick = () => apuntar(false);
    if($('liQuitarme')) $('liQuitarme').onclick = () => apuntar(true);
    o.querySelectorAll('.li-q').forEach(b => b.onclick = async () => {
      const n = b.dataset.n; const si = window.acgolfConfirmar ? await window.acgolfConfirmar('¿Quitar a ' + n + ' de la lista?') : await acgolfConfirmar('¿Quitar a ' + n + ' de la lista?');
      if(!si) return; if(await cambiar(f => { f.players = f.players.filter(x => x !== n); })) pintar();
    });
    if($('liWa')) $('liWa').onclick = mandarWA;
    if($('liCerrar')) $('liCerrar').onclick = async () => { if(await cambiar(f => { f.cerrada = !f.cerrada; })) pintar(); };
    if($('liCrear')) $('liCrear').onclick = crearLiga;
    if($('liBorrar')) $('liBorrar').onclick = async () => {
      const si = window.acgolfConfirmar ? await window.acgolfConfirmar('¿Borrar esta inscripción? Se pierde la lista de apuntados.') : await acgolfConfirmar('¿Borrar esta inscripción?');
      if(!si) return; const c = initSupabase(); await c.from('rounds').delete().eq('id', r.id); r = null; pintar();
    };
  }
  function pintarCrear(){
    const o = ventana(), cs = (typeof COURSES !== 'undefined' ? COURSES : []).filter(c => !c.nueve && !c.holes9);
    o.innerHTML = '<div class="li-in">' + cab('Ligas', 'Abrir inscripción')
      + '<div class="li-campo"><label for="liN">Nombre de la liga</label><input id="liN" maxlength="40" placeholder="Por ejemplo: Liga de invierno"></div>'
      + '<div class="li-campo"><label for="liC">Campo</label><select id="liC">' + cs.map(c => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('') + '</select></div>'
      + '<div class="li-campo"><label for="liJ">Jornadas</label><input id="liJ" type="number" inputmode="numeric" min="1" max="30" value="8"></div>'
      + '<div class="li-campo"><label>Hoyos</label><div class="li-dos"><button type="button" class="li-op on" data-h="18">18 hoyos</button><button type="button" class="li-op" data-h="9">9 hoyos</button></div></div>'
      + '<button type="button" class="li-btn" id="liPub">Publicar y mandar por WhatsApp</button><button type="button" class="li-sec" id="liAtras">Volver</button></div>';
    let hoyos = 18;
    o.querySelectorAll('.li-op').forEach(b => b.onclick = () => { hoyos = +b.dataset.h; o.querySelectorAll('.li-op').forEach(x => x.classList.toggle('on', x === b)); });
    document.getElementById('liX').onclick = cerrar;
    document.getElementById('liAtras').onclick = () => { creando = false; pintar(); };
    document.getElementById('liPub').onclick = async () => {
      const nombre = (document.getElementById('liN').value || '').trim();
      if(!nombre){ alert('Ponle un nombre a la liga.'); return; }
      const sel = document.getElementById('liC'), campoId = sel.value, campo = (sel.options[sel.selectedIndex] || {}).textContent || '';
      const x = { nombre, campo, campoId, jornadas: Math.max(1, Math.min(30, +document.getElementById('liJ').value || 8)), hoyos, cerrada: false, players: [] };
      const c = initSupabase();
      const { data, error } = await c.from('rounds').insert({ code: genRoundCode(), course_id: null, course_name: 'Liga', round_name: TAG, scoring_type: 'stableford', match_groups: aGrupos(x) }).select('id, code, match_groups, updated_at').single();
      if(error){ console.error(error); alert('No se pudo abrir la inscripción. Revisa la conexión.'); return; }
      r = deFila(data); creando = false; vigilar(); pintar(); mandarWA();
    };
  }
  // «Crear la liga con los apuntados»: abre el formulario normal de crear liga con el nombre, el campo, las jornadas y los jugadores
  async function crearLiga(){
    const nombres = r.players.slice();
    try { if(typeof FAVORITE_PLAYERS !== 'undefined') nombres.forEach(n => { if(!FAVORITE_PLAYERS.includes(n)) FAVORITE_PLAYERS.push(n); }); } catch(e){}
    const datos = { nombre: r.nombre, campo: r.campoId, jornadas: r.jornadas, hoyos: r.hoyos, jugadores: nombres };
    cerrar();
    try { await window.ligaAbrir(); } catch(e){}
    try {
      window.ligaForm = null; if(typeof ligaForm !== 'undefined') ligaForm = null;
      window.ligaPintarForm();
      const f = typeof ligaForm !== 'undefined' ? ligaForm : window.ligaForm;
      if(f){ f.nombre = datos.nombre; f.jugadores = datos.jugadores; f.jornadas = datos.jornadas; f.hoyos = datos.hoyos; if(datos.campo) f.campo = datos.campo; }
      window.ligaPintarForm();
    } catch(e){ console.error(e); }
  }
  async function abrir(code, porEnlace){
    const o = ventana(); o.hidden = false; document.body.style.overflow = 'hidden'; creando = false;
    o.innerHTML = '<div class="li-in"><div class="li-cargando">Cargando…</div></div>';
    try { r = await traer(code || null); if(!r && code && !porEnlace) r = await traer(null); } catch(e){ r = null; }
    if(r) vigilar();
    try { localStorage.removeItem(PEND); } catch(e){}
    pintar();
  }
  function cerrar(){
    if(ov) ov.hidden = true; document.body.style.overflow = '';
    if(/[?&]liga=/.test(location.search)){ try { history.replaceState(null, '', location.pathname); } catch(e){} }
  }
  window.acgolfLigaIns = { abrir: code => abrir(code || null, !!code), cerrar };

  // Enlace de WhatsApp ?liga=CODIGO: se recuerda por si hay que entrar o registrarse antes, y se abre en cuanto hay sesión
  const qs = new URLSearchParams(location.search), cq = (qs.get('liga') || '').trim().toUpperCase();
  if(cq){ try { localStorage.setItem(PEND, JSON.stringify({ c: cq, t: Date.now() })); } catch(e){} }
  let pend = null; try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); if(p && p.c && Date.now() - p.t < 7 * 864e5) pend = p; } catch(e){}
  if(pend){
    let n = 0; const t = setInterval(() => {
      if(++n > 120){ clearInterval(t); return; }
      if(typeof initSupabase !== 'function' || !window.miPerfil) return;
      clearInterval(t); abrir(pend.c, true);
    }, 500);
  }
  // Botones en la pestaña Liga (lista de ligas): «Abrir inscripción» (solo administrador) o «Inscripción abierta» (todos)
  async function ponerEntradas(){
    const body = document.getElementById('ligaCuerpo'); if(!body || body.querySelector('#liEntrada')) return;
    const ref = body.querySelector('#ligaNueva'); if(!ref && !body.querySelector('.lgl-t')) return;
    const caja = document.createElement('div'); caja.id = 'liEntrada';
    let f = null; try { f = await traer(null); } catch(e){}
    if(f && !f.cerrada){
      caja.innerHTML = '<button type="button" class="li-ent" id="liEntBtn"><small>Inscripción abierta</small><b>' + esc(f.nombre) + '</b><span>' + f.players.length + ' apuntados · toca para ' + (admin() ? 'verla' : 'apuntarte') + '</span></button>';
      caja.querySelector('#liEntBtn').onclick = () => window.acgolfLigaIns.abrir(f.code);
    } else if(admin()){
      caja.innerHTML = '<button type="button" class="li-ent dorado" id="liEntBtn"><b>Abrir inscripción por WhatsApp</b></button>';
      caja.querySelector('#liEntBtn').onclick = () => window.acgolfLigaIns.abrir();
    } else return;
    if(!body.querySelector('#liEntrada')) (ref && ref.parentNode === body ? ref.after(caja) : body.prepend(caja));
  }
  const mo = new MutationObserver(() => { if(mo._t) return; mo._t = setTimeout(() => { mo._t = null; ponerEntradas(); }, 250); });
  const arrancaObs = () => { const b = document.getElementById('ligaCuerpo'); if(b){ mo.observe(b, { childList: true }); ponerEntradas(); return true; } return false; };
  let k = 0; const ti = setInterval(() => { if(arrancaObs() || ++k > 240) clearInterval(ti); }, 1000);
})();
