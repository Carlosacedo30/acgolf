// Ryder (26-dic-2026): «No ha venido un jugador». Lo decide el capitán: primero un suplente; si no hay, el punto para el otro equipo.
const { abrir } = require('./comun');
const FOTOS = process.env.FOTOS;
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const foto = async n => { if (FOTOS) await p.screenshot({ path: FOTOS + '/' + n + '.png' }); };
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    const A = ['Pedro Prueba Uno', 'Luis Ejemplo Tres', 'Mario Ejemplo Cinco'], B = ['Ana Invitada Dos', 'Eva Muestra Cuatro'];
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', grupo_id: d.users.find(u => u.id === d.session).grupo, round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', date: '2026-12-25', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D', capitanA: A[0], capitanB: B[0], hcpFed: { 'Mario Ejemplo Cinco': '12,4' } }, players: [] },
      { equipo: 'A', players: A }, { equipo: 'B', players: B }].concat([0, 1].map(i => ({ duelo: true, tipo: 'individual', a: [A[i]], b: [B[i]], ha: [18], hb: [18], ga: [], gb: [], players: [A[i], B[i]] }))) });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.reload(); await espera(8000);
  const duelos = () => p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.code === 'RYDER1').match_groups.filter(g => g.duelo));
  const titulo = () => p.locator('.pa-ov .cf-t').textContent().catch(() => '');
  await p.locator('.og-partido').first().click(); await espera(2500);
  bien(await p.locator('#ryNoVino').count() === 1, 'en mi partido sale el botón «No ha venido un jugador»');
  await p.locator('#ryNoVino').scrollIntoViewIfNeeded(); await foto('1-boton');
  await p.locator('#ryNoVino').click(); await espera(1000);
  bien(await titulo() === '¿Quién no ha venido?', 'pregunta quién'); await foto('2-quien');
  await p.getByRole('button', { name: 'Pedro Prueba Uno', exact: true }).click(); await espera(1500);
  bien(/suplente/i.test(await titulo()), 'ofrece un suplente: ' + await titulo()); await foto('3-suplente');
  await p.getByRole('button', { name: /Mario Ejemplo Cinco/ }).click(); await espera(2500);
  let d = await duelos();
  bien(d[0].a[0] === 'Mario Ejemplo Cinco' && d[0].ha[0] === 12.4 && !d[0].cerrado, 'juega el suplente con su hándicap: ' + d[0].a[0] + ' ' + d[0].ha[0]);
  await p.locator('#ryNoVino').click(); await espera(1000);
  await p.getByRole('button', { name: 'Ana Invitada Dos', exact: true }).click(); await espera(1500);
  bien(await titulo() === 'Punto para el Sevilla', 'sin suplente, punto para el otro equipo: ' + await titulo()); await foto('4-punto');
  await p.locator('.pa-ov .cf-si').click(); await espera(2500);
  d = await duelos();
  bien(d[0].noVino === 'b' && d[0].cerrado, 'el partido queda finalizado');
  const pts = await p.evaluate(() => window.acgolfRyder.resumenFila(JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.code === 'RYDER1')).p);
  bien(pts.A === 1 && pts.B === 0, 'marcador de equipos 1-0: ' + pts.A + '-' + pts.B);
  await foto('5-despues');
  // Quien no es capitán ni administrador
  await p.evaluate(() => { window.miPerfil.es_admin = false; window.miPerfil.player_name = 'Luis Ejemplo Tres'; window.acgolfRyder.abrirPartido('RYDER1', 1); }); await espera(2500);
  await p.locator('#ryNoVino').click(); await espera(1000);
  bien(await titulo() === 'Lo decide el capitán', 'quien no es capitán: ' + await titulo()); await foto('6-capitan');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
