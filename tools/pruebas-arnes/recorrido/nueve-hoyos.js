// Campos de 9 y partidas de 9 hoyos: el número de hoyos y el resultado sobre el par salen bien.
const { abrir } = require('./comun');
(async () => {
  const { p, bien, fin } = await abrir();
  const r = await p.evaluate(() => { const V = window.acgolfEnVivo, sc = {}; for (let h = 1; h <= 18; h++) sc[h] = 5;
    const m = (id, par, nueve) => { const r = { course_id: id, course_par: par, course_hcp: null, match_groups: [{ players: ['A'], handicaps: [0], scores: { 0: sc }, nueve }] }; return [V.paresDe(r).length, V.tabla(r)[0].aPar].join('/'); };
    return [m('las-minas', [4,5,3,4,4,4,4,3,5]), m('hato-verde-9', [4,4,4,4,4,4,4,4,4], true), m('hato-verde', null)]; });
  bien(r[0] === '18/18', 'Las Minas (dos vueltas): 18 hoyos, +18');
  bien(r[1] === '9/20' && r[2] === '18/20', 'Hato Verde 9 y 18 hoyos (' + r.slice(1).join(' ') + ')');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
