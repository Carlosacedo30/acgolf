// «Modo entrenamiento» (27-dic-2026): se abre desde Jugar, avisa de los hoyos difíciles, apunta hoyo a hoyo,
// no deja pasar sin golpes, sigue donde se dejó, da el resumen con un consejo y lo guarda. No crea partidas.
const { abrir } = require('./comun');
const PAR = [5,4,4,4,3,3,3,5,3,5,3,5,4,4,3,4,4,4];
const CARTAS = [0,1,2,3,4].map(k => ({ campo: 'Club Hato Verde', par: PAR, golpes: PAR.map((p, i) => p + ([0,12,13,15].includes(i) ? 2 : 1) + (k % 2 ? 0 : (i === 0 ? 1 : 0))) }));
const FOTOS = process.env.FOTOS;
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const falsa = () => p.evaluate(c => { const db = initSupabase(), o = db.rpc.bind(db); db.rpc = (n, a) => n === 'ultimas_tarjetas' ? Promise.resolve({ data: c, error: null }) : n === 'entreno_apuntar' ? ((window.__contados = (window.__contados || []).concat(a.p_inicios)), Promise.resolve({ data: true, error: null })) : o(n, a); }, CARTAS);
  const texto = () => p.evaluate(() => document.getElementById('enCaja').innerText.replace(/\s+/g, ' '));
  const pulsa = async s => { await p.locator('#enOv ' + s).first().click(); await espera(150); };
  const foto = async n => { if (!FOTOS) return; await p.screenshot({ path: FOTOS + '/' + n + '.png' }); };
  const medir = async caso => {
    for (const w of [320, 360, 393, 430, 480]) {
      await p.setViewportSize({ width: w, height: 800 }); await espera(120);
      const mal = await p.evaluate(() => {
        const ov = document.getElementById('enOv'), r = [];
        if (ov.scrollWidth > ov.clientWidth + 1) r.push('se sale de ancho ' + ov.scrollWidth);
        ov.querySelectorAll('button,span,b,small,p,h1,div,s,i').forEach(e => { if (!e.offsetParent) return; const q = e.getBoundingClientRect(); if (q.right > innerWidth + 1) r.push('fuera: ' + e.textContent.slice(0, 20)); if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) r.push('botón estrecho: ' + e.textContent); });
        const t = document.createTreeWalker(ov, 4); let n; while ((n = t.nextNode())) { const re = /[^\s\-–—\/]+/g; let m; while ((m = re.exec(n.data))) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].filter(q => q.width > .5).map(q => Math.round(q.top))).size > 1) r.push('palabra cortada ' + m[0]); } }
        return r.slice(0, 4);
      });
      bien(!mal.length, caso + ' a ' + w + ': todo dentro y entero ' + mal.join(' | '));
    }
    await p.setViewportSize({ width: 393, height: 852 }); await espera(120);
  };
  await falsa();
  const partidas = () => p.evaluate(() => (JSON.parse(localStorage.getItem('__fakedb') || '{}').t || {}).rounds?.length || 0);
  const antes = await partidas();
  await p.evaluate(() => window.acgolfJugar.abrir()); await espera(1500);
  bien(await p.locator('#jgPant [data-va="entreno"]').isVisible(), 'Jugar: sale «Modo entrenamiento»');
  await p.locator('#jgPant [data-va="entreno"]').click(); await espera(1500);
  let t = await texto();
  bien(/OJO HOY/.test(t) && /Hoyo 1 · Par 5 Sueles hacer 7,6 golpes Objetivo 6/.test(t), 'Antes de salir: hoyo 1 con su media y objetivo');
  bien((await p.locator('#enOv .en-f').count()) === 4, 'Antes de salir: 4 hoyos difíciles');
  await foto('1-antes'); await medir('Antes de salir');
  await pulsa('[data-empezar]');
  t = await texto(); bien(/HOYO 1 /.test(t) && /OBJETIVO: 6 GOLPES/.test(t) && /SEGUNDO GOLPE/.test(t), 'Hoyo 1 (par 5): objetivo y segundo golpe');
  await pulsa('[data-ir="1"]'); bien(/HOYO 1 /.test(await texto()), 'sin golpes no pasa de hoyo');
  await pulsa('[data-c="salida"][data-v="Derecha"]'); await pulsa('[data-c="green"][data-v="Green"]'); await pulsa('[data-c="largo"][data-v="Bien"]'); await pulsa('[data-c="putts"][data-v="2"]');
  for (let k = 0; k < 5; k++) await pulsa('[data-g="1"]');
  await p.fill('#enNota', 'Salir con la madera 5');
  await foto('2-hoyo1'); await medir('Hoyo 1');
  await pulsa('[data-ir="1"]');
  t = await texto(); bien(/HOYO 2 /.test(t) && !/SEGUNDO GOLPE/.test(t) && /SALIDA/.test(t), 'Hoyo 2 (par 4): sin segundo golpe');
  for (let k = 2; k <= 4; k++) { await pulsa('[data-c="salida"][data-v="Derecha"]'); await pulsa('[data-c="putts"][data-v="2"]'); await pulsa('[data-c="largo"][data-v="Corto"]'); await pulsa('[data-g="1"]'); await pulsa('[data-g="1"]'); await pulsa('[data-ir="1"]'); }
  t = await texto(); bien(/HOYO 5 /.test(t) && !/SALIDA/.test(t), 'Hoyo 5 (par 3): no pregunta la salida');
  await pulsa('[data-salir]'); await p.evaluate(() => window.acgolfEntreno.abrir()); await espera(1500); await falsa();
  await pulsa('[data-seguir]'); bien(/HOYO 5 /.test(await texto()), 'al salir y volver sigue en el hoyo 5');
  await pulsa('[data-g="1"]'); await pulsa('[data-fin]');
  t = await texto(); bien(/GOLPES/.test(t) && /TU MARCADOR/.test(t) && /CONSEJO DE HOY/.test(t) && /Calles acertadas 0 de 4/.test(t), 'Resumen: marcador, números y consejo');
  await foto('3-fin'); await medir('Resumen');
  if (FOTOS) { await p.setViewportSize({ width: 393, height: 1500 }); await espera(200); await foto('3-fin-entero'); await p.setViewportSize({ width: 393, height: 852 }); }
  await pulsa('[data-guardar]');
  bien(/Tus entrenos guardados/i.test(await texto()), 'guardado y sale en la lista');
  bien(await partidas() === antes, 'no crea ninguna partida');
  const si = async () => { await p.locator('.cf-si').click(); await espera(400); };
  await pulsa('[data-borrar="0"]'); await p.locator('.cf-no').click(); await espera(300); bien(await p.locator('#enOv [data-borrar="0"]').count() === 1, '«No borrar» lo deja');
  await pulsa('[data-borrar="0"]'); await si(); bien(await p.locator('#enOv [data-borrar]').count() === 0, 'borra un entreno guardado');
  const c = await p.evaluate(() => window.__contados || []); bien(c.length === 1 && !isNaN(new Date(c[0])), 'contador: el entreno se cuenta una sola vez (' + c.length + ')');
  await pulsa('[data-salir]'); bien(!await p.locator('#enOv').isVisible(), '«Salir» cierra');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
