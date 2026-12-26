// Prueba automática de «Control de partida» (10-dic-2026): pantallas, RETIRAR, abrir/cerrar tarjeta, apuntar golpe. Base de datos falsa.
// Uso: levantar la carpeta pruebas/ en un puerto y: node tools/pruebas-arnes/control-partida.js <puerto> [capturas]
const { chromium } = require('playwright');
const PUERTO = process.argv[2] || '8836', CAP = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 780 }, locale: 'es-ES' }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { window.__acgolfSinAnuncio = true; try { sessionStorage.setItem('acgolfApertura', '1'); localStorage.setItem('acgolfGuia', JSON.stringify({ saltar: 2 })); localStorage.setItem('acgolfPromoBolas2026', '1'); } catch(e){} });
  await p.goto('http://localhost:' + PUERTO + '/index.html'); await p.waitForTimeout(3500);
  await p.evaluate(() => {
    document.documentElement.classList.add('in-on', 'lm-on', 'mn-on', 'tb-on'); const g = document.getElementById('cuentaGate'); if(g) g.remove();
    ['arranque','gpCartel','gpAro'].forEach(i => { const e = document.getElementById(i); if(e) e.remove(); });
    window.__rpc = [];
    const nom = ['Pedro Ruiz','Luis Gómez','Ana Torres','Jorge Díaz','Marta León','Raúl Mena','Sofía Vega','Íñigo Paz','Acedo Carlos','Elena Rey','Pablo Soto','Rosa Gil'];
    const mg = [0,1,2].map(i => ({ time: ['08:40','08:48','08:56'][i], players: nom.slice(i*4, i*4+4), handicaps: [10,12,14,16], scores: i === 2 ? { 0:{1:'5',2:'4',3:'6',4:'4',5:'5',6:'5',7:'4'}, 1:{1:'4',2:'4',3:'5',4:'3',5:'4',6:'4',7:'5'}, 2:{1:'5',2:'4',3:'6',4:'3',5:'5'}, 3:{1:'6',2:'5',3:'5',4:'4',5:'6',6:'5',7:'6'} } : {} }));
    const otras = [{ code: 'AYER01', round_name: 'Liga mié 9 dic', course_id: 'hato-verde-9', course_name: 'Club Hato Verde (9 hoyos)', match_groups: [{ time: '09:00', players: ['Ana Torres','Jorge Díaz'], handicaps: [10,12], scores: {} }], updated_at: new Date(Date.now() - 30*3600000).toISOString() }];
    const db = { rounds: [{ code: 'DEMO28', round_name: 'PRUEBA liga', course_id: 'hato-verde', course_name: 'Club Hato Verde', match_groups: mg, updated_at: new Date().toISOString() }],
      marcas: [], marcadores: [0,1,2].flatMap(g => [0,1,2,3].map(i => ({ grupo: g, jugador_idx: i, marcador_idx: (i+1)%4 }))), tarjetas_validadas: [{ grupo: 2, jugador_idx: 3 }], entregas: [] };
    window.__db = db; window.__otras = otras;
    const q = t => { const f = {}; const o = { select: () => o, order: () => o, limit: () => o, eq: (k, v) => { f[k] = v; return o; }, in: () => o, maybeSingle: () => Promise.resolve({ data: t === 'rounds' ? db.rounds[0] : null, error: null }),
      then: (ok) => ok({ data: t === 'rounds' ? db.rounds.concat(otras) : db[t], error: null }) }; return o; };
    window.initSupabase = () => ({ from: q, rpc: async (fn, a) => {
      window.__rpc.push([fn, a]);
      const g = db.rounds[0].match_groups[a.p_grupo];
      if(fn === 'retirar_jugador_admin'){ g.players.splice(a.p_idx, 1); return { data: { quedan: g.players.length }, error: null }; }
      if(fn === 'abrir_tarjeta_admin'){ db.tarjetas_validadas = db.tarjetas_validadas.filter(x => !(x.grupo === a.p_grupo && x.jugador_idx === a.p_idx)); return { data: true, error: null }; }
      if(fn === 'cerrar_tarjeta_admin'){ db.tarjetas_validadas.push({ grupo: a.p_grupo, jugador_idx: a.p_idx }); return { data: true, error: null }; }
      if(fn === 'apuntar_golpe_admin'){ g.scores[a.p_idx] = g.scores[a.p_idx] || {}; if(a.p_golpes == null) delete g.scores[a.p_idx][a.p_hoyo]; else g.scores[a.p_idx][a.p_hoyo] = String(a.p_golpes); return { data: true, error: null }; }
      return { data: null, error: null }; } });
    window.miPerfil = { player_name: 'Acedo Carlos', es_admin: true, grupo_tipo: 'liga' }; window.miPerfilId = 'x';
    window.acgolfModoMarcador = { cargar: async () => {}, con: c => c !== 'SINM01' };
  });
  const ok = [], mal = []; const limpia = () => p.evaluate(() => ['gpCartel','gpAro'].forEach(i => { const e = document.getElementById(i); if(e) e.remove(); }));
  const chk = (n, v) => (v ? ok : mal).push(n);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,a,[role=tab]')].find(e => /cuenta/i.test(e.textContent) && e.offsetParent); if(t) t.click(); }); await p.waitForTimeout(1800);
  chk('fila «Control de partida» en Cuenta → Administrador', await p.evaluate(() => { const f = document.querySelector('.mo-admin [data-cp]'); return !!f && !f.hidden && !document.querySelector('.mo-admin').hidden; }));
  chk('ya no sale en el Inicio', await p.evaluate(() => !document.querySelector('#cpInicio')));
  await p.evaluate(() => { document.querySelector('.mo-admin [data-cp]').click(); }); await p.waitForTimeout(900);
  if(CAP){ await p.evaluate(() => { window.__db.tarjetas_validadas.push({ round_code: 'AYER01', grupo: 0, jugador_idx: 0 }, { round_code: 'AYER01', grupo: 0, jugador_idx: 1 }); window.acgolfControlPartida.entrar(); }); await p.waitForTimeout(700); await limpia(); await p.screenshot({ path: '/tmp/cp0.png' }); await p.evaluate(() => { window.__db.tarjetas_validadas.splice(-2, 2); window.acgolfControlPartida.entrar(); }); await p.waitForTimeout(700); }
  chk('sale la lista de partidas (2)', await p.evaluate(() => document.querySelectorAll('#cpOv [data-cp="partida"]').length === 2));
  chk('cada partida dice grupos y jugadores', await p.evaluate(() => /jugadores/.test(document.querySelector('#cpOv [data-cp="partida"]').textContent) && /grupos/.test(document.querySelector('#cpOv [data-cp="partida"]').textContent)));
  await p.click('#cpOv [data-cp="partida"][data-i="0"]'); await p.waitForTimeout(600);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp1.png' }); }
  chk('lista de 3 grupos', await p.evaluate(() => document.querySelectorAll('#cpOv .cp-card').length === 3));
  await p.click('#cpOv [data-cp="grupo"][data-g="2"]'); await p.waitForTimeout(300);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp2.png' }); }
  chk('4 jugadores con RETIRAR', await p.evaluate(() => document.querySelectorAll('#cpOv [data-cp="retirar"]').length === 4));
  await p.click('#cpOv [data-cp="tarjeta"][data-i="2"]'); await p.waitForTimeout(300);
  await p.click('#cpOv [data-cp="hoyo"][data-h="6"]'); await p.waitForTimeout(200);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp3.png' }); }
  await p.click('#cpOv [data-cp="golpe"][data-v="5"]'); await p.waitForTimeout(400);
  chk('apuntar golpe llama a la función', await p.evaluate(() => window.__rpc.some(r => r[0] === 'apuntar_golpe_admin' && r[1].p_hoyo === 6 && r[1].p_golpes === 5 && r[1].p_idx === 2)));
  chk('el hoyo 6 se ve con 5', await p.evaluate(() => /5/.test(document.querySelector('#cpOv [data-cp="hoyo"][data-h="6"]').textContent)));
  await p.click('#cpOv [data-cp="atras"]'); await p.waitForTimeout(200);
  await p.click('#cpOv [data-cp="tarjeta"][data-i="3"]'); await p.waitForTimeout(300);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp4.png' }); }
  chk('tarjeta cerrada muestra ABRIR', await p.evaluate(() => !!document.querySelector('#cpOv [data-cp="abrir"]')));
  await p.click('#cpOv [data-cp="abrir"]'); await p.waitForTimeout(300); await p.click('.cf-si'); await p.waitForTimeout(500);
  chk('abrir llama a la función', await p.evaluate(() => window.__rpc.some(r => r[0] === 'abrir_tarjeta_admin' && r[1].p_idx === 3)));
  chk('tras abrir sale CERRAR TARJETA', await p.evaluate(() => !!document.querySelector('#cpOv [data-cp="cerrar"]')));
  await p.click('#cpOv [data-cp="cerrar"]'); await p.waitForTimeout(300); await p.click('.cf-si'); await p.waitForTimeout(500);
  chk('cerrar llama a la función', await p.evaluate(() => window.__rpc.some(r => r[0] === 'cerrar_tarjeta_admin' && r[1].p_idx === 3)));
  await p.click('#cpOv [data-cp="atras"]'); await p.waitForTimeout(200);
  await p.click('#cpOv [data-cp="retirar"][data-i="2"]'); await p.waitForTimeout(300);
  const textoConf = await p.evaluate(() => (document.querySelector('.cf-ov') || {}).textContent || '');
  chk('pide confirmación con el nombre', /Pablo Soto/.test(textoConf));
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp5.png' }); }
  await p.click('.cf-si'); await p.waitForTimeout(500);
  chk('retirar llama a la función', await p.evaluate(() => window.__rpc.some(r => r[0] === 'retirar_jugador_admin' && r[1].p_idx === 2 && r[1].p_grupo === 2)));
  chk('quedan 3 jugadores en el grupo', await p.evaluate(() => document.querySelectorAll('#cpOv [data-cp="retirar"]').length === 3));
  chk('los otros grupos no cambian', await p.evaluate(() => window.__db.rounds[0].match_groups[0].players.length === 4 && window.__db.rounds[0].match_groups[1].players.length === 4));
  // partidas sin marcadores (26-dic): salen si tienen algún golpe, sin RETIRAR; las vacías no salen
  await p.evaluate(() => { const base = { course_id: 'hato-verde', course_name: 'Club Hato Verde', updated_at: new Date().toISOString() };
    window.__otras.push(Object.assign({ code: 'SINM01', round_name: 'Liga sáb 26 dic', match_groups: [{ players: ['Ana Torres','Jorge Díaz'], scores: { 0: { 1: '5' } } }] }, base));
    window.acgolfModoMarcador.con = c => c !== 'SINM01' && c !== 'SINM02';
    window.__otras.push(Object.assign({ code: 'SINM02', round_name: 'Vacía', match_groups: [{ players: ['Ana Torres'], scores: { 0: { 1: '' } } }] }, base));
    window.acgolfControlPartida.entrar(); });
  await p.waitForTimeout(800);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp6.png' }); }
  chk('sale la partida sin marcadores con golpes, no la vacía', await p.evaluate(() => { const t = document.getElementById('cpOv').textContent; return /Sin marcadores/.test(t) && /sáb 26/.test(t) && !/Vacía/.test(t); }));
  await p.evaluate(() => { window.__db.rounds.unshift(window.__otras.find(r => r.code === 'SINM01')); window.acgolfControlPartida.abrir('SINM01'); }); await p.waitForTimeout(600);
  await p.click('#cpOv [data-cp="grupo"][data-g="0"]'); await p.waitForTimeout(300);
  if(CAP){ await limpia(); await p.screenshot({ path: '/tmp/cp7.png' }); }
  chk('sin marcadores no hay RETIRAR', await p.evaluate(() => !document.querySelector('#cpOv [data-cp="retirar"]') && document.querySelectorAll('#cpOv [data-cp="tarjeta"]').length === 2));
  chk('sin marcadores no dice «Marca a»', await p.evaluate(() => !/Marca a/.test(document.getElementById('cpOv').textContent)));
  await p.evaluate(() => { window.__db.rounds.shift(); window.__otras.splice(1); });
  // quien no es administrador no ve nada
  await p.evaluate(() => { window.miPerfil = { player_name: 'Luis', es_admin: false }; document.getElementById('cpOv').hidden = true; window.acgolfControlPartida.recargar(); });
  await p.waitForTimeout(500);
  await p.waitForTimeout(1200);
  chk('un jugador normal no ve la fila', await p.evaluate(() => { const f = document.querySelector('.mo-admin [data-cp]'); return !f || f.hidden || document.querySelector('.mo-admin').hidden; }));
  // sin partidas recientes: sale un aviso y no se abre nada
  await p.evaluate(() => { window.miPerfil = { player_name: 'Acedo Carlos', es_admin: true, grupo_tipo: 'liga' }; window.__db.rounds[0].updated_at = '2020-01-01T00:00:00Z'; window.__otras[0].updated_at = '2020-01-01T00:00:00Z'; document.getElementById('cpOv').hidden = true; });
  await p.waitForTimeout(1200); await p.evaluate(() => { const f = document.querySelector('.mo-admin [data-cp]'); f.click(); }); await p.waitForTimeout(700);
  chk('sin partidas: sale el aviso', await p.evaluate(() => { const a = document.getElementById('cpAviso'); return !!a && a.classList.contains('on') && /no hay ninguna partida/i.test(a.textContent) && document.getElementById('cpOv').hidden; }));
  console.log('BIEN:', ok.length, ok.join(' | ')); console.log('MAL:', mal.length, mal.join(' | ')); console.log('Errores de la página:', errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); process.exit(mal.length || errs.length ? 1 : 0);
})();
