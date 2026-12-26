// Piezas comunes: abre la app servida en el puerto 8901 con una base de datos FALSA (no toca ninguna base real).
const { chromium } = require('playwright');
const datos = require('./datos.json');
const URL = 'http://localhost:8901/';
exports.abrir = async () => {
  const b = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=localhost;127.0.0.1'] });
  const real = !(await (await fetch(URL)).text()).includes('almacen.js');   // el paquete de acgolf.es no usa el prefijo
  const estado = JSON.parse(JSON.stringify(datos));
  if (real) estado.origins[0].localStorage.forEach(x => x.name = x.name.replace(/^acgolfPruebas:/, ''));
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, locale: process.env.IDIOMA_MOVIL || 'es-ES', timezoneId: 'Europe/Madrid', hasTouch: true, storageState: estado });
  await ctx.clock.install({ time: new Date('2026-12-25T13:00:00+01:00') });   // siempre el mismo día, para que no caduque la prueba
  await ctx.addInitScript(() => {
    window.__acgolfSinAnuncio = true;
    setInterval(() => { document.querySelector('.ar-aviso-no')?.click(); document.querySelector('#gpSaltar')?.click(); }, 300);
    if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('sb-x-auth-token', '1'); }
  });
  const p = await ctx.newPage(); const errores = [];
  p.on('pageerror', e => errores.push(e.message)); p.on('dialog', d => d.accept());
  const espera = ms => p.waitForTimeout(ms);
  const red = async si => { await ctx.setOffline(!si); await p.evaluate(si => { si ? localStorage.removeItem('__offline') : localStorage.setItem('__offline', '1'); }, si); };
  await p.goto(URL); await espera(5000); await p.reload(); await espera(5000);
  let fallos = 0;
  const bien = (c, t) => { console.log((c ? 'BIEN  ' : 'MAL   ') + t); if (!c) fallos++; };
  const fin = async () => { bien(!errores.length, 'sin errores en la pantalla ' + errores.slice(0, 3).join(' | ')); await b.close(); process.exit(fallos ? 1 : 0); };
  return { p, ctx, espera, red, bien, fin };
};
