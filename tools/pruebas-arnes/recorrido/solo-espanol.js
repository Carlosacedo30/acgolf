// Idiomas apagados (Carlos, 26-dic-2026): la app sale siempre en español, aunque el móvil esté en inglés o francés
// o el jugador hubiera elegido otro idioma antes, y sin botones de idioma.
process.env.IDIOMA_MOVIL = 'en-GB';
const { abrir } = require('./comun');
(async () => {
  const { p, espera, bien, fin } = await abrir();
  const barra = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').toUpperCase());
  const esp = async caso => { const t = await barra();
    bien(/INICIO JUGAR LIGA CUENTA/.test(t) && /CREAR PARTIDA/.test(t) && !/NEW ROUND|NOUVELLE PARTIE|LEAGUE|LIGUE/.test(t), caso + ': todo en español');
    bien(await p.locator('.id-caja, [data-idioma]').count() === 0, caso + ': sin botones de idioma');
    bien(!await p.evaluate(() => performance.getEntriesByType('resource').some(r => /idioma-(en|fr)/.test(r.name))), caso + ': no carga traducciones'); };
  await esp('móvil en inglés');
  for (const l of ['fr', 'en']) { await p.evaluate(l => localStorage.setItem('acgolfIdioma', l), l); await p.evaluate(l => localStorage.setItem('acgolfPruebas:acgolfIdioma', l), l);
    await p.reload(); await espera(6000); await esp('había elegido «' + l + '»'); }
  await p.goto('http://localhost:8901/?idioma=fr'); await espera(6000); await esp('enlace en francés');
  await fin();
})().catch(e => { console.log('MAL   ' + e.message.split('\n')[0]); process.exit(1); });
