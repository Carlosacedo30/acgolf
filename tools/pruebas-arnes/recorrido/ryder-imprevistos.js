// Ryder «Imprevistos» (30-dic-2026): suplente, partido nuevo, juntar y terminar, sin tocar los demás partidos.
const { abrir } = require('./comun');
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const n = k => 'Jugador ' + k;
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString(), n = k => 'Jugador ' + k;
    const duelo = (a, b, salida, ga, gb) => ({ duelo: true, tipo: 'individual', a: [n(a)], b: [n(b)], ha: [10], hb: [10], ga: ga || [], gb: gb || [], salida, players: [n(a), n(b)] });
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', date: '2026-12-25', hora: '13:10', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D', hcpFed: { 'Jugador A4': 12 } }, players: [] },
      { equipo: 'A', players: ['A1', 'A2', 'A3', 'A4'].map(n) }, { equipo: 'B', players: ['B1', 'B2', 'B3'].map(n) },
      duelo('A1', 'B1', 1, [[3]], [[9]]), duelo('A2', 'B2', 1), duelo('A3', 'B3', 10)] });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  const mg = () => p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.id === 'ry1').match_groups);
  const duelos = async () => (await mg()).filter(g => g.duelo);
  const pulsa = async t => { await p.locator('.pa-ov .cf-bot button', { hasText: t }).first().click(); await espera(900); };
  const imp = async () => { await p.click('#ryImp'); await espera(900); };
  await p.evaluate(() => window.acgolfRyder.abrir()); await espera(2500);
  await p.click('#ryAccion'); await espera(1200);
  const antes = JSON.stringify(await mg());
  await imp(); await pulsa('Juntar dos'); await pulsa('Cancelar');
  bien(JSON.stringify(await mg()) === antes, 'mirar y cancelar no cambia nada');
  // suplente
  await imp(); await pulsa('Añadir suplente o partido'); await pulsa('Añadir suplente'); await pulsa('Betis'); await pulsa('Otro jugador');
  await p.fill('#impNom', n('B4')); await p.fill('#impHcp', '20,5'); await pulsa('Añadir'); await pulsa('Sí, añadir');
  bien((await mg()).find(g => g.equipo === 'B').players.includes(n('B4')), 'el suplente queda en su equipo');
  // partido nuevo
  await imp(); await pulsa('Añadir suplente o partido'); await pulsa('Añadir partido'); await pulsa(n('A4')); await pulsa(n('B4')); await pulsa('Sí, crear');
  let d = await duelos();
  bien(d.length === 4 && d[3].a[0] === n('A4') && d[3].b[0] === n('B4') && d[3].hb[0] === 20.5, 'se crea el partido nuevo con su hándicap');
  bien(d[0].hora === '13:10' && d[2].salida === 10 && d[2].hora === '13:10' && JSON.stringify(d[0].ga) === '[[3]]', 'los demás conservan hora, hoyo y golpes');
  // juntar: no vienen A2 y B3
  await imp(); await pulsa('Juntar dos');
  bien(await p.locator('.pa-ov button', { hasText: n('A1') }).count() === 0, 'un partido con golpes no se puede juntar');
  await pulsa(n('A2')); await pulsa(n('B3')); await pulsa('Sí, juntar');
  d = await duelos();
  bien(d.length === 3 && d.some(x => x.a[0] === n('A3') && x.b[0] === n('B2')) && JSON.stringify(d[0].ga) === '[[3]]', 'juegan los dos que han venido y el resto no cambia');
  // terminar un partido a medias
  await imp(); await pulsa('Terminar partido'); await pulsa(n('A1')); await pulsa('Sí, terminar');
  d = await duelos();
  const pts = await p.evaluate(async () => { const r = await window.acgolfRyder.traer('RYDER1'); const q = window.acgolfRyder.puntos(r); return q.A + '-' + q.B; });
  bien(d[0].cerrado && d[0].cortado && pts === '1-0', 'termina y el punto es para quien iba por delante (' + pts + ')');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
