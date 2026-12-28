// Ryder (28-dic-2026): los dos capitanes eligen las partidas por turnos; el administrador las crea tal cual.
const { abrir } = require('./comun');
const FOTOS = process.env.FOTOS;
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const foto = async n => { if (FOTOS) await p.screenshot({ path: FOTOS + '/' + n + '.png' }); };
  await p.evaluate(() => {});
  const auto = () => setInterval(() => document.querySelector('.cf-si')?.click(), 150);
  await p.addInitScript(auto);   // acepta los avisos «¿Seguro?» de la app
  const yo = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), u = d.users.find(u => u.id === d.session), g = d.groups.find(g => g.id === u.grupo);
    const nombre = g.members.find(m => m.u === u.id).name, ahora = new Date().toISOString();
    const A = [nombre].concat(Array.from({ length: 10 }, (_, i) => 'Sevillista De Ejemplo ' + (i + 1))), B = Array.from({ length: 11 }, (_, i) => 'Bético De Ejemplo ' + (i + 1));
    A.concat(B).forEach((n, i) => { if (!d.t.league_players.some(x => x.name === n)) d.t.league_players.push({ id: 'jj' + i, grupo_id: g.id, name: n, hcp: 20, hcp_base: 20, active: true }); });
    d.t.rounds.push({ id: 'ins1', code: 'INSC01', grupo_id: g.id, round_name: 'Inscripción Ryder', course_id: null, created_at: ahora, updated_at: ahora, match_groups: [
      { equipo: '1', nombre: 'Sevilla Fútbol Club', color: '#D7263D', capitan: nombre, players: A, handicaps: [], scores: {} },
      { equipo: '2', nombre: 'Real Betis Balompié', color: '#2E9E4F', capitan: B[0], players: B, handicaps: [], scores: {} },
      { players: [], handicaps: [], scores: {}, meta: { fecha: '2027-01-03', campo: 'Hato Verde', cerrada: true, hcp_fed: { [nombre]: 22.1 } } }] });
    localStorage.setItem('__fakedb', JSON.stringify(d)); return nombre; });
  const fila = () => p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.id === 'ins1'));
  const el = async () => (await fila()).match_groups[2].meta.eleccion;
  await p.reload(); await espera(7000);
  await p.evaluate(() => window.acgolfRyderIns.abrirCodigo('INSC01')); await espera(1500);
  await p.click('[data-ri="elec"]'); await espera(400); await foto('1-empezar');
  await p.click('[data-ri="elecempezar"][data-i="0"]'); await espera(1500);
  bien((await el()).empieza === 0, 'empieza el Sevilla');
  for (let k = 0; k < 22; k++) {
    await p.locator('[data-ri="elecop"]').first().click(); await espera(900);
    if (k === 1) { await foto('2-turno'); await p.click('[data-ri="elecdeshacer"]'); await espera(1200);
      const e = (await el()).partidas; bien(e.length === 1 && e[0].a && !e[0].b, 'deshacer quita solo la contestación'); await p.locator('[data-ri="elecop"]').first().click(); await espera(900); }
    if (k === 2) { const e = (await el()).partidas; bien(e.length === 2 && e[1].b && !e[1].a, 'en la partida 2 empieza el Betis'); await foto('3-contesta'); }
  }
  const ps = (await el()).partidas, usados = ps.reduce((a, x) => a.concat(x.a, x.b), []);
  bien(ps.length === 11 && ps.every(x => x.a && x.b) && new Set(usados).size === 22, '11 partidas completas y nadie repetido');
  await espera(3500); bien(await p.locator('[data-ri="eleccrear"]').isVisible(), 'sale «Crear las partidas»');
  for (const w of [320, 360, 393, 430, 480]) { await p.setViewportSize({ width: w, height: 852 }); await espera(300);
    bien(await p.evaluate(() => { const o = document.getElementById('riOverlay'); return o.scrollWidth <= o.clientWidth + 1; }), 'nada se sale a ' + w); await foto('4-fin-' + w); }
  await p.setViewportSize({ width: 393, height: 852 });
  await p.click('[data-ri="eleccrear"]'); await espera(2500);
  bien(await p.locator('.ry-conf-j').count() === 22 && await p.locator('.ry-jug, .ry-sel, #rySig').count() === 0, 'una sola pantalla para confirmar, sin volver a enseñar jugadores');
  await p.click('#ryCrear'); await espera(600); bien(!(await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.some(r => r.round_name === 'Ryder Cup'))), 'sin hora de salida no se crea');
  await p.evaluate(() => { const i = document.getElementById('ryHora'); i.value = '09:00'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await espera(800); await p.evaluate(() => { document.getElementById('ryOverlay').scrollTop = 0; }); await espera(300); await foto('5-partidos');
  await p.click('#ryCrear'); await espera(2500);
  const ry = await p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb')).t.rounds.find(r => r.round_name === 'Ryder Cup'));
  const ds = ry ? ry.match_groups.filter(m => m.duelo || (m.a && m.b && m.tipo)) : [];
  bien(ds.length === 11 && ds.every((d, i) => d.a[0] === ps[i].a && d.b[0] === ps[i].b), 'la Ryder se crea con las partidas elegidas, en el mismo orden (' + ds.length + ')');
  bien(!!(await el()).creada, 'queda anotado que la Ryder ya está creada');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
