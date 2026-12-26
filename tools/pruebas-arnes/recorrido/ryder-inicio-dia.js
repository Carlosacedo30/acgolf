// Ryder (25-dic-2026): el día de la Ryder salen a la vista mi partido (primero) y «En directo» (debajo), también al terminar el mío.
// La tarjeta lleva número de partida, hora y hoyo, iguales que en la hoja de salidas (26-dic-2026).
// Y en la tele, «Igualados» cabe en una línea en todos los móviles.
const { abrir } = require('./comun');
const FOTOS = process.env.FOTOS;   // carpeta para guardar pantallazos (opcional)
(async () => {
  const { p, ctx, espera, bien, fin } = await abrir();
  const foto = async n => { if (FOTOS) await p.screenshot({ path: FOTOS + '/' + n + '.png' }); };
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), ahora = new Date().toISOString();
    const A = ['Pedro Prueba Uno', 'Luis Ejemplo Tres', 'Mario Ejemplo Cinco'], B = ['Ana Invitada Dos', 'Eva Muestra Cuatro', 'Rosa Muestra Seis'];
    d.t.rounds.push({ id: 'ry1', code: 'RYDER1', grupo_id: d.users.find(u => u.id === d.session).grupo, round_name: 'Ryder Cup', created_at: ahora, updated_at: ahora, match_groups: [
      { meta: { courseId: 'hato-verde', date: '2027-01-03', fecha: '2027-01-03', nombreA: 'Sevilla', nombreB: 'Betis', colorA: '#C8102E', colorB: '#1F7A3D' }, players: [] },
      { equipo: 'A', players: A }, { equipo: 'B', players: B }].concat(A.map((a, i) => ({ duelo: true, tipo: 'individual', a: [a], b: [B[i]], ha: [18], hb: [18],
        ga: [i ? [5, 5, 4] : []], gb: [i ? [5, 5, i === 1 ? 4 : 6] : []], hora: i ? '09:00' : '09:10', salida: i ? 1 : 10, players: [a, B[i]] }))) });
    localStorage.setItem('__fakedb', JSON.stringify(d)); });
  const vistas = () => p.evaluate(() => [...document.querySelectorAll('#convHome > .og-card, #convHome > .ip-card')].filter(n => n.offsetParent)
    .map(n => n.matches('.og-vivo') ? 'tele' : n.matches('.og-resul') ? 'resultado' : n.matches('.og-partido') ? 'partido' : 'otra').join());
  await p.reload(); await espera(8000);
  bien(await vistas() === 'partido', 'antes del día: sale mi partido (' + await vistas() + ')');
  await ctx.clock.setSystemTime(new Date('2027-01-03T08:30:00+01:00')); await p.reload(); await espera(8000);
  bien(await vistas() === 'partido,tele', 'el día: primero mi partido y debajo la tele (' + await vistas() + ')');
  bien(!await p.locator('#lmMas').isVisible(), 'sin nada escondido detrás de «Ver más»');
  const sal = async () => (await p.locator('.og-sal').allInnerTexts()).join().replace(/\u00a0/g, ' ');
  bien(await sal() === 'Partida 1 · 09:10 · Hoyo 10', 'mi tarjeta dice partida, hora y hoyo (' + await sal() + ')');
  for (const w of [320, 360, 393, 430, 480]) { await p.setViewportSize({ width: w, height: 852 }); await espera(300);
    bien(await p.evaluate(() => { const e = document.querySelector('.og-sal'), c = e.closest('.og-card').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return t.right <= c.right - 12 && t.height < 30; }), 'partida, hora y hoyo en una línea a ' + w); await foto('inicio-' + w); }
  await p.setViewportSize({ width: 393, height: 852 });
  // 12 partidos sin hora propia: 6 salen por el 1 y 6 por el 10, de dos en dos cada 10 minutos
  const doce = await p.evaluate(() => { const ds = Array.from({ length: 12 }, (_, i) => ({ duelo: true, tipo: 'individual', a: ['A' + i], b: ['B' + i], ha: [10], hb: [10], ga: [], gb: [], salida: i < 6 ? 1 : 10, players: [] }));
    const R = window.acgolfRyder.resumenFila({ code: 'X', match_groups: [{ meta: { courseId: 'hato-verde', date: '2027-01-03', hora: '09:00', nombreA: 'S', nombreB: 'B' } }].concat(ds) });
    return ds.map((_, i) => { const s = R.salida(i); return [s.num, s.hora, s.salida].join(' '); }).join('|'); });
  bien(doce === ['1 09:00 1', '2 09:10 1', '3 09:20 1', '4 09:00 10', '5 09:10 10', '6 09:20 10'].map(x => x + '|' + x).join('|'), '12 partidos: 6 partidas numeradas (' + doce + ')');
  await foto('inicio-dia');
  await p.locator('.og-vivo').click(); await espera(2500);
  bien(await p.locator('#ryTv').isVisible(), 'la tarjeta de abajo abre la tele');
  for (const w of [320, 360, 393, 430, 480]) { await p.setViewportSize({ width: w, height: 852 }); await espera(300);
    const mal = await p.evaluate(() => [...document.querySelectorAll('.rtv-est b')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.getClientRects().length > 1 || b.offsetHeight > parseFloat(getComputedStyle(b).fontSize) * 1.9).map(b => b.textContent).join());
    bien(!mal && (await p.locator('.rtv-est').allInnerTexts()).join().includes('Igualados'), 'tele a ' + w + ': resultados en una línea ' + mal); await foto('tele-' + w); }
  await p.setViewportSize({ width: 393, height: 852 }); await p.click('#rtvX');
  await p.locator('.og-partido:not(.og-resul)').click(); await espera(2500);
  bien(await p.locator('.rym-mas').count() === 2, 'la tarjeta de arriba abre mi partido para anotar');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('__fakedb')), m = d.t.rounds.find(r => r.id === 'ry1').match_groups[3];
    m.ga = [Array(18).fill(4)]; m.gb = [Array(18).fill(5)]; m.cerrado = true; localStorage.setItem('__fakedb', JSON.stringify(d)); });
  await p.reload(); await espera(8000);
  bien(await vistas() === 'resultado,tele', 'al terminar el mío: mi resultado y la tele (' + await vistas() + ')');
  await foto('inicio-fin');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
