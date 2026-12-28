// Ryder (26-dic-2026): días antes, un jugador puede mirar su partido pero no apuntar golpes. El día, sí.
const { abrir } = require('./comun');
const FOTOS = process.env.FOTOS;
(async () => {
  const { p, ctx, espera, bien, fin } = await abrir();
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    d.groups.forEach(g => g.members.forEach(m => m.admin = false));
    const A = ['Pedro Prueba Uno', 'Luis Ejemplo Tres'], B = ['Ana Invitada Dos', 'Eva Muestra Cuatro'];
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', grupo_id: d.users.find(u => u.id === d.session).grupo, round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', date: '2027-01-03', fecha: '2027-01-03', hora: '09:00', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D' }, players: [] },
      { equipo: 'A', players: A }, { equipo: 'B', players: B }].concat(A.map((a, i) => ({ duelo: true, tipo: 'individual', a: [a], b: [B[i]], ha: [18], hb: [18], ga: [], gb: [], players: [a, B[i]] }))) });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  const mio = async () => { await p.evaluate(() => window.acgolfRyder.abrir()); await espera(2500); await p.click('#ryAccion'); await espera(400); await p.click('#ryMio'); await espera(1000); };
  await p.reload(); await espera(8000); await mio();
  bien(await p.locator('.rym-mas').count() === 2 && await p.locator('.rym-mas:disabled').count() === 2, 'ocho días antes: se ve el partido y no se puede apuntar');
  bien(await p.locator('#ryGuardar').count() === 0 && (await p.locator('.ry-cerrada').innerText()).includes('Se abre el domingo 3 a las 5:00'), 'sale el candado con el día y la hora');
  if (FOTOS) { await p.screenshot({ path: FOTOS + '/candado-arriba.png' }); await p.locator('.ry-cerrada').scrollIntoViewIfNeeded(); await p.screenshot({ path: FOTOS + '/candado.png' }); }
  await ctx.clock.setSystemTime(new Date('2027-01-03T05:30:00+01:00')); await p.reload(); await espera(8000); await mio();
  bien(await p.locator('.rym-mas:not(:disabled)').count() === 2 && await p.locator('#ryGuardar').count() === 1, 'el día, ya abierto: se puede apuntar');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
