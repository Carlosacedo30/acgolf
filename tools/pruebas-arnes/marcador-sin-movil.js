// Jugador sin móvil y «no ha elegido» (Carlos, 26-dic-2026). Web de pruebas servida en 8833:  node tools/pruebas-arnes/marcador-sin-movil.js 8833
// No toca ninguna base de datos: las respuestas de Supabase son de mentira.
const { chromium } = require('playwright');
const puerto = process.argv[2] || '8833';
const JUG = ['José Luis Castro', 'Enrique Pavés Sanz', 'Carlos Aguilar', 'Francisco Javier Domínguez'];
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
    players = JUG.slice(); currentRoundCode = 'TEST01'; activeGroup = 0;
    matchGroups = [{ players: JUG.slice(), handicaps: [18, 28, 15, 10], scores: {} }];
    applyCourseToScoreGrids(COURSES.find(c => c.id === 'hato-verde')); goTo(3); renderHoleView();
  }, JUG);
  await page.waitForTimeout(1500);
  await page.locator('.mm-j[data-i="1"]').click(); await page.waitForTimeout(1200);
  // Enrique y Francisco eligen; Carlos Aguilar (el 3.º) no
  await page.evaluate(() => { window.__marc[3] = 1; window.__marc[0] = 3; });
  await page.waitForTimeout(6000);
  ok(await page.locator('.mm-pregunta').count() === 0, 'no pregunta enseguida');
  await page.evaluate(() => { window.__salto = 60000; }); await page.waitForTimeout(9000);
  const t = await page.locator('.mm-pregunta .cf-t').textContent().catch(() => '');
  ok(/Carlos Aguilar no ha elegido/.test(t), 'pregunta por el que no ha elegido: ' + t);
  await foto(page, '1-no-ha-elegido');
  if(await page.locator('.mm-pregunta [data-r="sin"]').count()) await page.locator('.mm-pregunta [data-r="sin"]').click();
  await page.waitForTimeout(2500);
  ok((await page.evaluate(() => window.__llamadas)).includes('jugador_sin_movil'), 'lo apunta como sin móvil');
  ok(await page.locator('.mk-mesa').count() === 0, 'se pasa solo a la pantalla del hoyo');
  const filas = await page.locator('.mn-fila').count();
  ok(filas === 3, 'tres filas: la mía y las dos que marco (' + filas + ')');
  ok(/sin móvil/i.test(await page.locator('.mn-filas').innerText()), 'se ve «Sin móvil»');
  await foto(page, '2-marco-a-dos');
  // apunto el golpe del jugador sin móvil: cuenta también en su tarjeta
  await page.locator('.mn-fila').nth(2).locator('.stroke-box').click(); await page.waitForTimeout(600);
  await page.locator('#npGrid .np-key[data-v="5"]').click(); await page.waitForTimeout(1500);
  const v = await page.evaluate(() => [window.__marcas[2] && window.__marcas[2][1], document.querySelector('.golpes-input[data-hole="1"][data-player-index="2"]')?.value]);
  ok(v[0] === 5 && v[1] === '5', 'su golpe queda en la marca y en su tarjeta: ' + JSON.stringify(v));
  await foto(page, '3-apuntado');
  const fuera = await page.evaluate(() => [...document.querySelectorAll('.mn-fila')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1; }).length);
  ok(!/Falta que lo apunte/.test(await page.locator('.mn-fila').nth(2).innerText()), 'no dice que falta que lo apunte él');
  ok(fuera === 0, 'ninguna fila se sale');
  ok(!errores.length, 'sin errores en la pantalla ' + errores.slice(0, 3).join(' | '));
  await b.close();
  console.log(fallos ? '\n' + fallos + ' FALLO(S)' : '\nTODO BIEN');
  process.exit(fallos ? 1 : 0);
})();
