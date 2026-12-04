// Prueba del marcador de liga con 3 jugadores (Carlos, 4-dic-2026). Se lanza con la web de pruebas servida en el puerto 8833:
//   cd pruebas && python3 -m http.server 8833 &   y luego   node tools/pruebas-arnes/marcador-liga.js 8833
// No toca ninguna base de datos: simula las respuestas de Supabase. Comprueba:
//  A) quien NO juega la partida no ve ni la pantalla antigua ni la ruleta, y no puede fijar marcadores.
//  B) un jugador ve la ruleta, elige, y cuando eligen todos se pasa SOLO a la pantalla del hoyo.
const { chromium } = require('playwright');
const puerto = process.argv[2] || '8833';
const JUG = ['José Luis Castro', 'Enrique Pavés Sanz', 'Carlos Aguilar'];
let fallos = 0;
const ok = (c, t) => { console.log((c ? 'BIEN  ' : 'FALLO ') + t); if(!c) fallos++; };

async function preparar(page, yo){
  await page.goto('http://localhost:' + puerto + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.evaluate(({ JUG, yo }) => {
    document.querySelectorAll('#cuentaGate, .cg-btn, .cg-overlay, #aperturaNueva, .ap-nueva').forEach(e => e.remove());
    window.__llamadas = [];
    window.__marc = {};   // jugador_idx → marcador_idx
    const fake = {
      rpc: async (n, a) => {
        window.__llamadas.push(n);
        if(n === 'es_partida_liga') return { data: true, error: null };
        if(n === 'estado_marcas') return { data: [{ grupo: 0, jugadores: JUG.map((nombre, idx) => ({ idx, nombre, marcador_idx: window.__marc[idx] != null ? window.__marc[idx] : null, marcas: {}, entregada: false, confirmada: false, validada: false, ok: false })) }], error: null };
        if(n === 'elegir_a_quien_marco'){ window.__marc[a.p_jugador] = window.__yo; return { data: true, error: null }; }
        if(n === 'fijar_marcadores'){ a.p_marcadores.forEach((m, i) => window.__marc[i] = m); return { data: true, error: null }; }
        return { data: null, error: null };
      },
      from: () => { const q = { select: () => q, eq: () => q, in: () => q, is: () => q, order: () => q, limit: () => q, single: async () => ({ data: null, error: null }), then: r => r({ data: [], error: null }) }; return q; },
      channel: () => ({ on(){ return this; }, subscribe(){ return this; } }), removeChannel(){}, auth: { getUser: async () => ({ data: { user: null } }), getSession: async () => ({ data: { session: null } }) }
    };
    sb = fake;
    window.miPerfil = { player_name: yo, es_admin: yo === 'Carlos Acedo Domínguez' };
    window.__yo = JUG.indexOf(yo);
    players = JUG.slice(); currentRoundCode = 'TEST01'; activeGroup = 0;
    matchGroups = [{ players: JUG.slice(), handicaps: [18, 28, 15], scores: {} }];
    goTo(3); renderHoleView();
  }, { JUG, yo });
}

(async () => {
  const b = await chromium.launch(); 
  // A) quien no juega
  let ctx = await b.newContext({ viewport: { width: 393, height: 852 } }), page = await ctx.newPage();
  await preparar(page, 'Carlos Acedo Domínguez'); await page.waitForTimeout(7000);
  ok(await page.locator('.mk-elegir').count() === 0, 'A) quien no juega: NO sale la pantalla antigua «Confirma los marcadores»');
  ok(await page.locator('.mk-mesa').count() === 0, 'A) quien no juega: NO sale la ruleta');
  ok(!(await page.evaluate(() => window.__llamadas)).includes('fijar_marcadores'), 'A) quien no juega: no se fijan marcadores');
  await ctx.close();
  // B) un jugador
  ctx = await b.newContext({ viewport: { width: 393, height: 852 } }); page = await ctx.newPage();
  await preparar(page, JUG[0]); await page.waitForTimeout(1500);
  ok(await page.locator('.mk-mesa').count() === 1, 'B) el jugador ve la ruleta');
  await page.locator('.mm-j[data-i="1"]').click(); await page.waitForTimeout(1200);
  ok(await page.locator('.mk-mesa').count() === 1, 'B) tras elegir, sigue la ruleta esperando a los demás');
  // los otros dos eligen desde sus móviles (se simula en la base de mentira): 1 marca a 2, 2 marca a 0
  await page.evaluate(() => { window.__marc[2] = 1; window.__marc[0] = 2; });
  await page.waitForTimeout(8000);
  const mesa = await page.locator('.mk-mesa').count(), filas = await page.locator('.mn-fila').count();
  ok(mesa === 0, 'B) cuando eligen todos, la ruleta desaparece SOLA (sin pulsar nada)');
  ok(filas === 2, 'B) aparece la pantalla del hoyo con DOS filas (la tuya y la del que marcas) · filas=' + filas);
  await page.screenshot({ path: '/tmp/prueba-marcador-liga.png' });
  await b.close();
  console.log(fallos ? '\n' + fallos + ' FALLO(S)' : '\nTODO BIEN');
  process.exit(fallos ? 1 : 0);
})();
