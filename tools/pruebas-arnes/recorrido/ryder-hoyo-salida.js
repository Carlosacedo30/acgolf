// Ryder con salida por el 10 (25-dic-2026): se cuenta en el orden en que se juega (10…18 y luego 1…9).
const { abrir } = require('./comun');
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const caso = (salida, ganaA) => p.evaluate(([salida, ganaA]) => {
    const g = v => { const l = []; ganaA.forEach(h => { l[h - 1] = v; }); return l; };
    const d = { tipo: 'individual', a: ['A'], b: ['B'], ha: [0], hb: [0], salida, ga: [g(3)], gb: [g(9)] };
    const e = window.acgolfRyder.estado({ meta: { courseId: 'hato-verde' } }, d);
    return e.grande + ' · ' + e.pequeno;
  }, [salida, ganaA]);
  const cinco = await caso(10, [10, 11, 12, 13, 14]);
  bien(cinco === '5 arriba · Tras el 14', 'por el 10, cinco hoyos ganados no acaban el partido (' + cinco + ')');
  const diez = await caso(10, [10, 11, 12, 13, 14, 15, 16, 17, 18, 1]);
  bien(diez === '10 y 8 · Final', 'por el 10, termina cuando ya no se puede alcanzar (' + diez + ')');
  const uno = await caso(1, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  bien(uno === '10 y 8 · Final', 'por el 1 sigue igual (' + uno + ')');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D' }, players: [] },
      { equipo: 'A', players: ['Pedro Prueba Uno'] }, { equipo: 'B', players: ['Ana Invitada Dos'] },
      { duelo: true, tipo: 'individual', a: ['Pedro Prueba Uno'], b: ['Ana Invitada Dos'], ha: [18], hb: [12], ga: [], gb: [], salida: 10, players: ['Pedro Prueba Uno', 'Ana Invitada Dos'] }] });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.evaluate(() => window.acgolfRyder.abrirPartido('RYDER1', 0)); await espera(2500);
  const sel = () => p.locator('.ry-h.sel').innerText();
  bien(await sel() === '10', 'la tarjeta se abre en el hoyo 10');
  const poner = async (a, b) => { for (const [k, v] of [['a', a], ['b', b]]) { await p.click('.rym-mas[data-k=' + k + ']'); await p.click('#npGrid .np-key[data-v="' + v + '"]'); await espera(300); } };
  bien(await p.locator('#ryGuardar').isDisabled(), 'sin golpes no se puede guardar ni pasar de hoyo');
  await p.click('.rym-mas[data-k=a]'); await p.click('#npGrid .np-key[data-v="5"]'); await espera(300);
  bien(await p.locator('#ryGuardar').isDisabled(), 'con los golpes de uno solo tampoco');
  await p.click('.ry-h[data-h="10"]'); bien(await p.locator('.rym-mas[data-k=a]').innerText() === '5', 'lo puesto a medias no se pierde');
  await poner(5, 6); await p.click('#ryGuardar'); await espera(1500);
  bien(await sel() === '11', 'al guardar pasa al 11');
  await p.click('.ry-h[data-h="14"]'); await espera(300);
  bien(await sel() === '11' && (await p.locator('#ryFalta').innerText()).includes('hoyo 11'), 'no deja saltar al 15 sin apuntar el 11');
  await p.click('.ry-h[data-h="9"]'); bien(await sel() === '10', 'sí deja volver a un hoyo ya apuntado');
  await p.click('.ry-h[data-h="10"]');
  for (let h = 11; h <= 18; h++) { await poner(4, 5); await p.click('#ryGuardar'); await espera(900); }
  bien(await sel() === '1', 'después del 18 pasa al 1');
  const guardada = await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.id === 'ry1').match_groups[3].salida);
  bien(guardada === 10, 'el hoyo de salida no se pierde al guardar golpes');
  const rec = await p.evaluate(() => { const x = v => [v]; const d = (a, b) => ({ tipo: 'individual', a: ['A'], b: ['B'], ha: [30], hb: [0], ga: [x(a)], gb: [x(b)] });
    return [d(12, 9), d(12, 12)].map(y => window.acgolfRyder.estado({ meta: { courseId: 'hato-verde' } }, y).hoyos[0]).join(); });
  bien(rec === 'B,=', 'bola recogida (12) pierde aunque reciba golpes; si recogen los dos, empate (' + rec + ')');
  await p.click('#ryCerrar'); await p.evaluate(() => window.acgolfRyder.abrir()); await espera(2500); await p.click('#ryAccion'); await espera(400);
  await p.click('#ryGestionar'); await p.click('#ryEditar'); await espera(500);
  bien(await p.locator('.ry-sal-fila .ry-sal').count() === 2, '«Editar» se abre y deja ver el hoyo de salida de cada partido');
  await p.evaluate(() => { document.getElementById('ryFecha').value = '2027-01-03'; const h = document.querySelector('.ry-hp'); h.value = '09:30'; });
  await p.click('#rySigEd'); await espera(1500);
  await p.click('#ryHoja'); await espera(500);
  bien((await p.locator('.ry-hs-t').allInnerTexts()).join() .includes('09:30 · Hoyo 10'), 'la hoja de salidas dice la hora y el hoyo de cada partida');
  await p.screenshot({ path: '/tmp/hoja1.png' });
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
