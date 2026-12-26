// Aviso de fallos a Sentry: en /pruebas/ y en acgolf.es se manda (sin correos); en otro sitio no sale nada.
//   node tools/pruebas-arnes/sentry-aviso.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const codigo = fs.readFileSync(path.join(__dirname, '../../pruebas-src/errores-app.js'), 'utf8');
(async () => {
  const b = await chromium.launch(); let mal = 0;
  for (const [ruta, esperados] of [['acgolf.test/pruebas/', 1], ['acgolf.es/', 1], ['acgolf.test/', 0]]) {
    const p = await b.newPage(), envios = [];
    await p.route('**/*', r => {
      const u = r.request().url();
      if (new URL(u).hostname.endsWith('.sentry.io')) { envios.push(r.request().postData() || ''); return r.fulfill({ status: 200, body: '{}' }); }
      if (u.endsWith('e.js')) return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: codigo });
      return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<meta charset="utf-8"><script src="e.js"></script>' });
    });
    await p.goto('http://' + ruta);
    await p.evaluate(() => { const s = document.createElement('script'); s.textContent = "setTimeout(() => { throw new Error('Fallo de prueba yo@correo.es'); }, 0)"; document.head.appendChild(s); });
    await p.waitForTimeout(800);
    const ok = envios.length === esperados && !envios.join('').includes('yo@correo.es');
    console.log((ok ? 'BIEN ' : 'MAL ') + ruta + ': ' + envios.length + ' avisos'); if (!ok) mal++;
    await p.close();
  }
  const sinBoton = !/errAviso|errores_recientes/.test(codigo);
  console.log((sinBoton ? 'BIEN ' : 'MAL ') + 'los fallos no se enseñan en la app'); if (!sinBoton) mal++;
  await b.close(); process.exit(mal ? 1 : 0);
})();
