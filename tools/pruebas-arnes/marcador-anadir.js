// «Añadir jugador» en una liga con marcadores (Carlos, 26-dic-2026). Web de pruebas servida en 8833:  node tools/pruebas-arnes/marcador-sin-movil.js 8833
// No toca ninguna base de datos: las respuestas de Supabase son de mentira.
const { chromium } = require('playwright');
const puerto = process.argv[2] || '8833';
const JUG = ['José Luis Castro', 'Enrique Pavés Sanz', 'Carlos Aguilar'];
const foto = (p, n) => process.env.FOTOS ? p.screenshot({ path: process.env.FOTOS + '/' + n + '.png' }) : null;
let fallos = 0;
const ok = (c, t) => { console.log((c ? 'BIEN  ' : 'FALLO ') + t); if(!c) fallos++; };
(async () => {
  const b = await chromium.launch();
  const ancho = +(process.env.ANCHO || 393);
  const page = await (await b.newContext({ viewport: { width: ancho, height: ancho < 370 ? 640 : 852 } })).newPage();
  const errores = []; page.on('pageerror', e => errores.push(e.message));
  await page.goto('http://localhost:' + puerto + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.evaluate(JUG => {
    document.querySelectorAll('#cuentaGate, .cg-btn, .cg-overlay, #aperturaNueva, .ap-nueva').forEach(e => e.remove());
    window.__llamadas = []; window.__marc = {}; window.__sin = []; window.__marcas = {};
    const real = Date.now.bind(Date); window.__salto = 0; Date.now = () => real() + window.__salto;
    const fake = {
      rpc: async (n, a) => {
        window.__llamadas.push(n);
        if(n === 'es_partida_liga') return { data: true, error: null };
        if(n === 'estado_marcas') return { data: [{ grupo: 0, jugadores: JUG.map((nombre, idx) => ({ idx, nombre, marcador_idx: window.__marc[idx] != null ? window.__marc[idx] : null, sin_movil: window.__sin.includes(idx), marcas: window.__marcas[idx] || {}, entregada: false, confirmada: false, validada: false, ok: false })) }], error: null };
        if(n === 'elegir_a_quien_marco'){ window.__marc[a.p_jugador] = 0; return { data: true, error: null }; }
        if(n === 'jugador_sin_movil'){ window.__sin.push(a.p_idx); window.__marc[a.p_idx] = 0; return { data: true, error: null }; }
        if(n === 'anotar_marca'){ (window.__marcas[a.p_jugador] = window.__marcas[a.p_jugador] || {})[a.p_hoyo] = a.p_golpes; return { data: true, error: null }; }
        return { data: null, error: null };
      },
      from: () => { const q = { select: () => q, eq: () => q, in: () => q, is: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: null, error: null }), single: async () => ({ data: null, error: null }), then: r => r({ data: [], error: null }) }; return q; },
      channel: () => ({ on(){ return this; }, subscribe(){ return this; } }), removeChannel(){}, auth: { getUser: async () => ({ data: { user: null } }), getSession: async () => ({ data: { session: null } }) }
    };
    sb = fake;
    window.miPerfil = { player_name: JUG[0], es_admin: false };
    players = JUG.slice(); currentRoundCode = 'TEST01J1'; activeGroup = 0;
    matchGroups = [{ players: JUG.slice(), handicaps: [18, 28, 15], scores: {} }];
    applyCourseToScoreGrids(COURSES.find(c => c.id === 'hato-verde')); goTo(3); renderHoleView();
  }, JUG);
  await page.waitForTimeout(1500);
  // tres jugadores ya con marcador: se añade el 4.º desde «Añadir jugador»
  await page.evaluate(() => { window.__marc[1] = 0; window.__marc[2] = 1; window.__marc[0] = 2; currentRoundId = 'r1'; FAVORITE_PLAYERS.push('Francisco Javier Domínguez'); window.miPerfil.player_name = 'José Luis Castro'; renderHoleView(); });
  await page.waitForTimeout(8000);
  const hay = await page.locator('#paBtn').count();
  ok(hay === 1, 'sale «Añadir jugador» en partida con marcadores');
  if(hay){ await page.locator('#paBtn').scrollIntoViewIfNeeded(); await foto(page, '4-boton-anadir'); await page.locator('#paBtn').click(); await page.waitForTimeout(1500); await foto(page, '5-anadir');
    ok(await page.locator('.pa-ov .pa-fila[data-n]').count() > 0, 'ofrece jugadores del grupo'); ok(await page.locator('.pa-ov #paInv').count() === 0, 'en liga no hay invitado');
    await page.locator('.pa-ov .pa-fila[data-n="Francisco Javier Domínguez"]').click(); await page.waitForTimeout(3000);
    ok((await page.evaluate(() => window.__llamadas)).includes('anadir_jugador_marcadores'), 'lo añade con la función de la base'); }
  ok(!errores.length, 'sin errores en la pantalla ' + errores.slice(0, 3).join(' | '));
  await b.close();
  console.log(fallos ? '\n' + fallos + ' FALLO(S)' : '\nTODO BIEN');
  process.exit(fallos ? 1 : 0);
})();
