// Ryder (25-dic-2026): golpes de hándicap en su hoyo, aviso si otro móvil ya apuntó, y enlace del correo desde otro grupo.
const { abrir } = require('./comun');
(async () => {
  const { p, espera, bien, fin } = await abrir();
  // 1) Hato Verde, amarillas: 23,9 juega con 24 y 26,5 con 27; el segundo recibe 3, en los hoyos 1, 8 y 16
  for (const salida of [1, 10]) {
    const r = await p.evaluate(salida => { const g = window.acgolfRyder.estado({ meta: { courseId: 'hato-verde' } }, { tipo: 'individual', a: ['A'], b: ['B'], ha: [23.9], hb: [26.5], ga: [], gb: [], salida }).g;
      const en = b => Array.from({ length: 18 }, (_, h) => g.enHoyo(b, h) ? h + 1 : 0).filter(Boolean).join(); return [g.BA[0].juego, g.BB[0].juego, en(g.BA[0]), en(g.BB[0])].join(' / '); }, salida);
    bien(r === '24 / 27 /  / 1,8,16', 'golpes de hándicap saliendo por el ' + salida + ' (' + r + ')');
  }
  // 2) Aquí se deja un golpe a medias y «otro móvil» guarda ese hoyo
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', grupo_id: d.users.find(u => u.id === d.session).grupo, round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D' }, players: [] },
      { equipo: 'A', players: ['Pedro Prueba Uno'] }, { equipo: 'B', players: ['Ana Invitada Dos'] },
      { duelo: true, tipo: 'individual', a: ['Pedro Prueba Uno'], b: ['Ana Invitada Dos'], ha: [18], hb: [12], ga: [], gb: [], players: ['Pedro Prueba Uno', 'Ana Invitada Dos'] }] });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.evaluate(() => window.acgolfRyder.abrirPartido('RYDER1', 0)); await espera(2500);
  await p.click('.rym-mas[data-k=a]'); await p.click('#npGrid .np-key[data-v="6"]'); await espera(300);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), r = d.t.rounds.find(r => r.id === 'ry1'), m = r.match_groups[3];
    m.ga = [[5]]; m.gb = [[7]]; r.updated_at = new Date(Date.now() + 1000).toISOString(); localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.click('#ryVolver'); await p.evaluate(() => window.acgolfRyder.abrirPartido('RYDER1', 0)); await espera(2500);
  await p.click('.ry-h[data-h="0"]'); await espera(500);
  bien((await p.locator('.rym-mas').allInnerTexts()).join() === '5,7', 'manda lo que apuntó el otro móvil');
  bien((await p.locator('#ryBody .ry-msg').allInnerTexts()).join().includes('Otro móvil'), 'y avisa antes de guardar');
  // 3) Con otro de mis grupos activo, el enlace del correo cambia de grupo y abre el partido
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), u = d.users.find(u => u.id === d.session);
    d.groups.push({ id: 'otro', name: 'Otro grupo', code: 'OTRO1234', members: [{ u: u.id, name: 'Pedro Prueba Uno', admin: false }] }); u.grupo = 'otro';
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.goto('http://localhost:8901/?ryderpartido=RYDER1&n=0'); await espera(12000);
  bien(await p.locator('.rym-mas').count() === 2, 'el enlace abre el partido desde otro grupo');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
