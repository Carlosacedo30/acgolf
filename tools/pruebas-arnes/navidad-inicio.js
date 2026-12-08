/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Prueba automática: la Navidad del Inicio sale con ?navidad=1, no sale con ?navidad=0 y no hay errores ni se sale de la pantalla.
// Uso: cd pruebas && python3 -m http.server 8833 &   y luego   NO_PROXY=localhost node tools/pruebas-arnes/navidad-inicio.js 8833
const { chromium } = require('playwright');
const PUERTO = process.argv[2] || '8833';
(async () => {
  const b = await chromium.launch(); let fallos = 0;
  for (const [w, h] of [[360, 640], [393, 852], [430, 932]]) for (const q of ['1', '0']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://localhost:${PUERTO}/index.html?navidad=${q}`); await p.waitForTimeout(2500);
    await p.evaluate(() => { const g = document.getElementById('cuentaGate'); if (g) g.remove(); });
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ cielo: !!document.querySelector('.nv-cielo'), ancho: document.documentElement.scrollWidth, texto: (document.getElementById('nvCuenta') || {}).textContent || '' }));
    const ok = (q === '1' ? r.cielo && /d[ií]a/.test(r.texto) : !r.cielo) && r.ancho <= w && !errs.length;
    if (!ok) { fallos++; console.log('FALLA', w, q, r, errs); }
  }
  await b.close(); console.log(fallos ? 'FALLOS: ' + fallos : 'NAVIDAD: todo bien'); process.exit(fallos ? 1 : 0);
})();
