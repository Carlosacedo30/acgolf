// Partido de Ryder sin cobertura: se guardan dos hoyos, se cierra la app y al volver la cobertura llegan los dos.
const { abrir } = require('./comun');
(async () => {
  const { p, espera, red, bien, fin } = await abrir();
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hatoverde', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D' }, players: [] },
      { equipo: 'A', players: ['Pedro Prueba Uno'] }, { equipo: 'B', players: ['Ana Invitada Dos'] },
      { duelo: true, tipo: 'individual', a: ['Pedro Prueba Uno'], b: ['Ana Invitada Dos'], ha: [18], hb: [12], ga: [], gb: [], players: ['Pedro Prueba Uno', 'Ana Invitada Dos'] }] });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.evaluate(() => window.acgolfRyder.abrirPartido('RYDER1', 0)); await espera(2500);
  const golpes = () => p.evaluate(() => { const m = JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.id === 'ry1').match_groups[3]; return JSON.stringify([m.ga, m.gb]); });
  const poner = async (a, b) => { for (const [k, v] of [['a', a], ['b', b]]) { await p.click('.rym-mas[data-k=' + k + ']'); await p.click('#npGrid .np-key[data-v="' + v + '"]'); await espera(300); } };
  await red(false);
  await poner(6, 5); await p.click('#ryGuardar'); await espera(3000);
  await p.reload(); await espera(8000); await p.click('#sinRedSeguir'); await espera(3000);
  await poner(4, 3); await p.click('#ryGuardar'); await espera(1500);
  bien(await golpes() === '[[],[]]', 'sin cobertura no se envía nada todavía');
  await red(true); await p.evaluate(() => dispatchEvent(new Event('online'))); await espera(8000);
  bien(await golpes() === '[[[6,4]],[[5,3]]]', 'al volver la cobertura llegan los dos hoyos (' + await golpes() + ')');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
