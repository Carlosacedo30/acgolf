// Apuntar sin cobertura, cerrar la app, volver a abrirla y recuperar la cobertura: no se pierde ningún golpe.
const { abrir } = require('./comun');
(async () => {
  const { p, espera, red, bien, fin } = await abrir();
  const servidor = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('__fakedb')).t.rounds[0].match_groups[0].scores).map(o => o['7'] || '-').join(','));
  const pantalla = () => p.evaluate(() => [...document.querySelectorAll('#hvPlayers input')].map(i => i.value || '-').join(','));
  const hoyo7 = async () => { await p.evaluate(() => { currentHole = 7; renderHoleView(); }); await espera(800); };
  const seguir = async () => { await p.reload(); await espera(9000); await p.click('#sinRedSeguir'); await espera(2500); await hoyo7(); };
  await p.evaluate(async () => { await joinSharedRound('EB94EC'); }); await espera(2500);
  await red(false); await seguir();
  for (const [i, v] of [3, 4, 5, 6].entries()) {
    await p.click(`#hvPlayers input[data-hole-input-for="${i}"]`); await espera(200);
    await p.evaluate(v => [...document.querySelectorAll('#numPadOverlay button')].find(b => b.innerText.trim().split(/\s/)[0] === String(v)).click(), v); await espera(250);
  }
  await espera(1500); await seguir();
  bien(await pantalla() === '3,4,5,6', 'sin cobertura, tras cerrar y abrir, siguen los golpes en el móvil');
  await red(true); await p.evaluate(() => dispatchEvent(new Event('online'))); await espera(9000);
  bien(await servidor() === '3,4,5,6', 'al volver la cobertura los golpes llegan al servidor (' + await servidor() + ')');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
