// Un correo largo cabe entero (y en una línea) en la ventana de «¿Enviar…?» (28-dic-2026)
const { chromium } = require('playwright');
const url = 'http://127.0.0.1:' + (process.argv[2] || 8833) + '/index.html';
(async () => {
  const b = await chromium.launch(); let mal = 0;
  for(const w of [320, 360, 393, 430, 480]){
    const p = await b.newPage({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' });
    await p.route('**/*', r => r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
    await p.goto(url); await p.waitForFunction(() => !!window.acgolfConfirmar);
    const r = await p.evaluate(() => {
      document.documentElement.classList.add('in-on');
      window.acgolfConfirmar('¿Enviar este correo a marcosdelrey@maderasguadaira.com?\n\nSale desde avisos@acgolf.es.');
      const card = document.querySelector('.cf-card'), c = card.querySelector('.cf-correo');
      return c && { sale: card.scrollWidth - card.clientWidth, sobra: c.scrollWidth - c.clientWidth, lineas: c.getClientRects().length, px: parseFloat(c.style.fontSize), texto: c.textContent };
    });
    const bien = r && r.sale <= 0 && r.sobra <= 0 && r.lineas === 1 && r.px >= 12 && r.texto === 'marcosdelrey@maderasguadaira.com?';
    if(!bien){ console.log('MAL ' + w + ' ' + JSON.stringify(r)); mal++; }
    await p.close();
  }
  await b.close(); process.exit(mal ? 1 : 0);
})();
