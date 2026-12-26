// Apuntar sin cobertura y, antes de que se envíen, dejar de ver la partida (otro grupo o sesión cerrada):
// los golpes se quedan en el móvil y se envían cuando se vuelve a ver.
const { abrir } = require('./comun');
(async () => {
  const { p, espera, bien, fin } = await abrir();
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('__fakedb')), r = db.t.rounds[0];
    localStorage.setItem('__oculta', JSON.stringify(r)); db.t.rounds = db.t.rounds.slice(1); localStorage.setItem('__fakedb', JSON.stringify(db));
    localStorage.setItem('acgolfGolpesPendientes', JSON.stringify({ [r.id]: { t: Date.now(), grupos: { 0: { [r.match_groups[0].players[0]]: { 7: '9' } } } } }));
  });
  await p.evaluate(() => gpSubirPendientes()); await espera(1500);
  bien(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('acgolfGolpesPendientes'))).length === 1), 'si no se ve la partida, los golpes no se borran del móvil');
  await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('__fakedb')); db.t.rounds.unshift(JSON.parse(localStorage.getItem('__oculta'))); localStorage.setItem('__fakedb', JSON.stringify(db)); });
  await p.evaluate(() => gpSubirPendientes()); await espera(1500);
  bien(await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds[0].match_groups[0].scores['0']['7'] === '9'), 'al volver a verla, el golpe llega al servidor');
  bien(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('acgolfGolpesPendientes'))).length === 0), 'ya enviado, sale de pendientes');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
