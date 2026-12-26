// «Añadir jugador», quitar al que no ha venido y «Ya hay una partida de hoy» (26-dic-2026).
const { abrir } = require('./comun.js');
(async () => {
  const { p, espera, red, bien, fin } = await abrir();
  const foto = n => process.env.FOTOS ? p.screenshot({ path: process.env.FOTOS + '/' + n + '.png' }) : null;
  const ronda = () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')); return d.t.rounds.find(r => r.code === 'EB94EC'); });
  const cambiar = (fn) => p.evaluate(fn);
  // Eva (la 4.ª) no tiene golpes y Luis (el 3.º) sí
  await cambiar(() => { const k = '__fakedb', d = JSON.parse(localStorage.getItem(k)); const r = d.t.rounds.find(r => r.code === 'EB94EC'); const g = r.match_groups[0];
    Object.keys(g.scores['3'] || {}).forEach(h => g.scores['3'][h] = ''); r.created_at = '2026-12-25T08:30:00+01:00'; localStorage.setItem(k, JSON.stringify(d)); });
  await p.evaluate(async () => { localStorage.removeItem('golfAppLocalBackup'); await joinSharedRound('EB94EC'); goTo(3); currentHole = 7; renderHoleView(); }); await espera(2500);
  const titulo = () => p.evaluate(() => { const t = document.querySelector('.pa-ov .cf-t'); return t ? t.textContent : ''; });
  bien(/Eva Invitada Cuatro está jugando/.test(await titulo()), 'pregunta por el que no tiene golpes: ' + await titulo());
  await foto('pregunta');
  const antes = (await ronda()).match_groups[0];
  await p.locator('.pa-ov .cf-no').click(); await espera(2500);
  let g = (await ronda()).match_groups[0];
  bien(g.players.length === 3 && !g.players.includes('Eva Invitada Cuatro'), 'quita al que no ha venido: ' + g.players.join(', '));
  bien(JSON.stringify(g.scores['2']) === JSON.stringify(antes.scores['2']) && JSON.stringify(g.scores['0']) === JSON.stringify(antes.scores['0']), 'los golpes de los demás no cambian');
  bien(await p.evaluate(() => currentHole) === 7, 'sigue en el mismo hoyo');
  bien(await p.locator('#paBtn').count() === 1, 'sale el botón «Añadir jugador»');
  await foto('boton');
  bien(!/marca a quién/.test(await p.locator('#hvPlayers').innerText()), 'el aviso no habla de marcadores');
  await p.evaluate(() => FAVORITE_PLAYERS.push('Manuel Ortega Ruiz', 'Pedro Sánchez Gil'));
  await p.locator('#paBtn').click(); await espera(1500); await foto('anadir');
  await p.locator('#paNom').fill('Pepe Invitado'); await p.locator('#paHcp').fill('18'); await p.locator('#paInv').click(); await espera(2500);
  g = (await ronda()).match_groups[0];
  bien(g.players.length === 4 && g.players[3] === 'Pepe Invitado' && g.handicaps[3] === 18, 'añade al invitado: ' + g.players.join(', '));
  bien(JSON.stringify(g.scores['2']) === JSON.stringify(antes.scores['2']), 'al añadir no se borra ningún golpe');
  await p.evaluate(() => { const c = document.querySelector('.pa-ov .cf-si'); if (c) c.click(); });
  // Crear otra partida hoy con los mismos y uno más
  await p.evaluate(async () => { leaveCurrentRound(); }); await espera(800);
  await p.evaluate(async () => {
    matchGroups = normalizeMatchGroups([{ players: ['Pedro Prueba Uno', 'Ana Invitada Dos', 'Juan Nuevo'], handicaps: [18, 10, 20], scores: {} }]);
    const r = await findUnfinishedRoundForCourse(JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.code === 'EB94EC').course_id);
    window.__r = r && r.code; if (r) showDuplicateRoundWarning(r); });
  await espera(1200);
  bien(await titulo() === 'Ya hay una partida de hoy', 'avisa de la partida de hoy (' + await p.evaluate(() => window.__r) + ')');
  await foto('repetida');
  const total = await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.length);
  await p.locator('.pa-ov .cf-si').click(); await espera(3500);
  const r = await ronda(); const nombres = r.match_groups.reduce((a, g) => a.concat(g.players), []);
  bien(nombres.includes('Juan Nuevo') && nombres.length === 5, 'añade al que faltaba a esa partida (5.º en otro grupo): ' + nombres.join(', '));
  bien(await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.length) === total, 'no se crea otra partida');
  await foto('despues');
  // Un móvil sin cobertura apunta mientras otro quita a un jugador de delante: los golpes van a quien deben
  await p.evaluate(async () => { await joinSharedRound('EB94EC'); goTo(3); currentHole = 8; renderHoleView(); }); await espera(2000);
  await p.evaluate(() => document.querySelectorAll('.pa-ov').forEach(e => e.remove()));
  await red(false);
  await p.evaluate(() => { const i = document.querySelector('.golpes-input[data-hole="8"][data-player-index="2"]'); i.value = '7'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await espera(2000);
  await p.evaluate(() => { const k = '__fakedb', d = JSON.parse(localStorage.getItem(k)); const g = d.t.rounds.find(r => r.code === 'EB94EC').match_groups[0];
    g.players.splice(1, 1); g.handicaps.splice(1, 1); const n = {}; Object.keys(g.scores).forEach(x => { if (+x < 1) n[x] = g.scores[x]; else if (+x > 1) n[x - 1] = g.scores[x]; }); g.scores = n; localStorage.setItem(k, JSON.stringify(d)); });
  await red(true); await espera(12000);
  const fg = (await ronda()).match_groups[0];
  const de = n => (fg.scores[fg.players.indexOf(n)] || {})['8'] || '';
  bien(de('Luis Invitado Tres') === '7' && de('Pepe Invitado') === '', 'sin cobertura, el golpe va a su dueño aunque quiten a otro: ' + JSON.stringify(fg.players.map(n => n + ':' + de(n))));
  await fin();
})().catch(e => { console.log('MAL   ' + e.message); process.exit(1); });
