// Registro: cuenta nueva, cuenta antigua sin grupo (solo {nombre}) e invitación, con la base FALSA (puerto 8901).
// Protege también lo que dice el correo enviado a los que se quedaron a medias: los botones y su orden.
const { chromium } = require('playwright');
const URL = 'http://localhost:8901/';
let fallos = 0;
const bien = (c, t) => { console.log((c ? 'BIEN  ' : 'MAL   ') + t); if (!c) fallos++; };
const ADMIN = { id: 'adm', email: 'admin@x.es', pass: 'clave1234', grupo: 'g1' };
const base = (extra = {}) => Object.assign({ t: {}, users: [ADMIN], session: null, n: 1,
  groups: [{ id: 'g1', name: 'Los del sábado', code: 'ABCD1234', members: [{ u: 'adm', name: 'Ana Ruiz', admin: true }] }] }, extra);
const vieja = (meta = { nombre: 'Pepe García López' }) => base({ users: [ADMIN, { id: 'u1', email: 'pepe@gmail.com', pass: 'clave1234', meta }] });
const CORTADAS = () => { const r = []; const w = document.createTreeWalker(document.getElementById('cuentaGate'), 4); let n;
  while ((n = w.nextNode())) { const re = /[^\s\-–—\/@._?=&]+/g; let m; while ((m = re.exec(n.data))) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length);
    if (new Set([...g.getClientRects()].filter(q => q.width > .5).map(q => Math.round(q.top))).size > 1) r.push(m[0]); } }
  const gate = document.getElementById('cuentaGate'); if (gate.scrollWidth > gate.clientWidth + 1) r.push('(se sale de la pantalla)'); return r; };

(async () => {
  const b = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=localhost;127.0.0.1'] });
  const errores = [];
  async function movil(db, ruta = '', ancho = 390) {
    const ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, locale: 'es-ES', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(db => { window.__acgolfSinAnuncio = true; if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('__fakedb', db); localStorage.setItem('acgolfPruebas:__fakedb', db); }   // con y sin el prefijo de la web de pruebas
      setInterval(() => { document.querySelector('.ar-aviso-no')?.click(); document.querySelector('#gpSaltar')?.click(); }, 300); }, JSON.stringify(db));
    const p = await ctx.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(URL + ruta);
    const q = {
      p, ctx,
      ve: (sel, t = 9000) => p.locator(sel).first().waitFor({ state: 'visible', timeout: t }).then(() => true, () => false),
      v: sel => p.inputValue(sel), txt: () => p.locator('#cuentaGate').innerText().catch(() => ''),
      db: () => p.evaluate(() => JSON.parse(localStorage.getItem('__fakedb'))),
      falla: (rpc, m) => p.evaluate(([r, m]) => localStorage.setItem('__falla', JSON.stringify({ [r]: m })), [rpc, m]),
      aviso: async (t) => { const ok = await p.locator('#cgMsg').filter({ hasText: t }).waitFor({ timeout: 6000 }).then(() => true, () => false); return ok; },
      entero: async caso => { for (const w of [320, 360, ancho]) { await p.setViewportSize({ width: w, height: 844 }); const c = await p.evaluate(CORTADAS); bien(!c.length, caso + ' a ' + w + ': nada cortado ' + c.join(' ')); } },
      entrar: async () => { await q.ve('#cgVolver'); await p.getByRole('button', { name: 'Ya tengo cuenta: entrar' }).click();
        bien(await q.ve('#cgIrOlvido') && /He olvidado mi contraseña/.test(await q.txt()), 'sale «He olvidado mi contraseña»');
        await p.fill('#cgEmail', 'pepe@gmail.com'); await p.fill('#cgPass', 'clave1234'); await p.click('#cgEntrar'); },
      perfil: async () => { for (let i = 0; i < 40; i++) { const d = await q.db().catch(() => null); if (d) { const u = d.users.find(u => u.id === d.session); if (u && u.grupo) { const g = d.groups.find(g => g.id === u.grupo);
              return { grupo: g.name, m: g.members.find(m => m.u === u.id), lp: (d.t.league_players || []).find(x => x.grupo_id === g.id) }; } } await p.waitForTimeout(250); } return null; },
    };
    return q;
  }
  const rellenar = async (q, nombre, correo) => { await q.ve('#cgCrear');
    await q.p.fill('#cgNombreAlta', nombre); await q.p.fill('#cgEmail', correo); await q.p.fill('#cgPass', 'clave1234'); };

  // 1. Cuenta antigua sin perfil ni hándicap: el camino del correo, «Crear mi grupo»
  { const q = await movil(vieja()), p = q.p;
    bien(await q.ve('#cgCrear') && await p.getByRole('heading', { name: 'Crear mi cuenta' }).isVisible(), 'móvil nuevo: sale «Crear mi cuenta»');
    await q.entrar();
    bien(await q.ve('#cgNuevoGrupo'), 'entra y ve la bienvenida');
    const t = await q.txt(); bien(/Tengo una invitación/.test(t) && /Crear mi grupo/.test(t), 'están «Tengo una invitación» y «Crear mi grupo»');
    await q.entero('bienvenida');
    await p.click('#cgNuevoGrupo'); await q.ve('#cgCrearGrupo');
    bien(await q.v('#cgNombre') === 'Pepe García López', 'el nombre ya viene puesto');
    await p.click('#cgCrearGrupo'); bien(await q.aviso('Ponle un nombre al grupo'), 'aviso: falta el grupo');
    await p.fill('#cgGrupo', 'Los Pinos'); await p.click('#cgCrearGrupo'); bien(await q.aviso('Escribe tu hándicap'), 'aviso: falta el hándicap');
    await p.fill('#cgHcp', '60'); await p.click('#cgCrearGrupo'); bien(await q.aviso('entre -10 y 54'), 'aviso: hándicap imposible');
    await p.fill('#cgHcp', '18,4'); await p.click('#cgCrearGrupo'); bien(await q.aviso('política de privacidad'), 'aviso: falta aceptar');
    await p.check('#cgAcepto');
    await p.reload(); await q.ve('#cgNuevoGrupo'); await p.click('#cgNuevoGrupo'); await q.ve('#cgCrearGrupo');
    bien(await q.v('#cgGrupo') === 'Los Pinos' && await q.v('#cgHcp') === '18,4' && await p.isChecked('#cgAcepto'), 'tras recargar no se pierde nada');
    bien(!(await p.evaluate(() => localStorage.getItem('acgolfAltaBorrador') || '')).includes('clave1234'), 'la contraseña no se guarda');
    await q.entero('crear el grupo');
    await q.falla('crear_grupo_con_plan', 'TypeError: Load failed'); await p.click('#cgCrearGrupo');
    bien(await q.aviso('Sin conexión'), 'sin cobertura en iPhone: aviso en español');
    await p.click('#cgCrearGrupo'); const r = await q.perfil();
    bien(r && r.grupo === 'Los Pinos' && r.m.name === 'Pepe García López' && r.lp.hcp === 18.4, 'grupo creado con su nombre y hándicap');
    await q.ctx.close(); }

  // 2. Cuenta antigua, «Tengo una invitación»; y el borrador de otra persona no se cuela
  { const q = await movil(vieja()), p = q.p;
    await p.evaluate(() => localStorage.setItem('acgolfAltaBorrador', JSON.stringify({ email: 'otra@x.es', nombre: 'Otra Persona', hcp: '5', acepto: true, t: Date.now() })));
    await q.entrar(); await q.ve('#cgTengoInv'); await p.click('#cgTengoInv'); await p.fill('#cgCodigo', 'ABCD1234'); await p.click('#cgUnirme');
    await q.ve('#cgEmpezar');
    bien(await q.v('#cgNombre') === 'Pepe García López' && await q.v('#cgHcp') === '' && !(await p.isChecked('#cgAcepto')), 'nombre puesto y nada de otra persona');
    await q.entero('unirse al grupo');
    await p.fill('#cgHcp', '22'); await p.click('#cgVolverInv'); bien(await q.ve('#cgNuevoGrupo'), '«‹ Volver» sale de la invitación sin atascarse');
    await p.click('#cgTengoInv'); bien(await q.v('#cgCodigo') === 'ABCD1234', 'el código se recuerda'); await p.click('#cgUnirme'); await q.ve('#cgEmpezar');
    bien(await q.v('#cgHcp') === '22', 'el hándicap escrito se conserva');
    await p.check('#cgAcepto'); await p.click('#cgEmpezar'); const r = await q.perfil();
    bien(r && r.grupo === 'Los del sábado' && r.m.name === 'Pepe García López', 'dentro del grupo');
    await q.ctx.close(); }

  // 3. Con enlace de invitación: se escribe todo una sola vez
  { const q = await movil(base(), '?unirse=ABCD1234'), p = q.p;
    await rellenar(q, 'Luis Pérez Gil', 'luis@gmail.com'); await p.fill('#cgHcp', '15,2'); await p.check('#cgAcepto');
    await p.reload(); await q.ve('#cgCrear');
    bien(await q.v('#cgNombreAlta') === 'Luis Pérez Gil' && await q.v('#cgHcp') === '15,2' && await q.v('#cgPass') === '', 'paso 1: tras recargar sigue lo escrito (sin contraseña)');
    await p.fill('#cgPass', 'clave1234'); await p.click('#cgCrear'); await p.click('#cgSiCorreo');
    const r = await q.perfil(); bien(r && r.grupo === 'Los del sábado' && r.m.name === 'Luis Pérez Gil', 'entra directo en el grupo');
    await q.ctx.close(); }

  // 4. Invitación y falla al unirse: aviso claro y todo puesto
  { const q = await movil(base(), '?unirse=ABCD1234'), p = q.p;
    await rellenar(q, 'Luis Pérez Gil', 'luis@gmail.com'); await p.fill('#cgHcp', '15,2'); await p.check('#cgAcepto');
    await q.falla('unirse_grupo', 'TypeError: Load failed'); await p.click('#cgCrear'); await p.click('#cgSiCorreo');
    bien(await q.ve('#cgEmpezar') && await q.aviso('Sin conexión'), 'falla la entrada: se dice por qué');
    bien(await q.v('#cgNombre') === 'Luis Pérez Gil' && await q.v('#cgHcp') === '15,2' && await p.isChecked('#cgAcepto'), 'nombre, hándicap y privacidad siguen puestos');
    await p.click('#cgEmpezar'); const r = await q.perfil(); bien(r && r.m.name === 'Luis Pérez Gil', 'al segundo toque, dentro');
    await q.ctx.close(); }

  // 5. Errores de la invitación
  { const q = await movil(vieja(), '?unirse=ABCD1234'), p = q.p;
    await q.falla('info_invitacion', 'TypeError: Failed to fetch'); await q.entrar();
    bien(await q.ve('#cgReintentar') && !/no vale/.test(await q.txt()), 'sin cobertura no dice que la invitación no vale');
    await p.click('#cgReintentar'); bien(await q.ve('#cgEmpezar'), 'Reintentar abre la invitación'); await q.ctx.close(); }
  { const d = vieja(); d.groups[0].members.push({ u: 'u1', name: 'Pepe García López', admin: false }); d.users[1].grupo = 'g1';
    const q = await movil(d, '?unirse=ABCD1234'), p = q.p;
    await q.falla('unirse_grupo', 'El grupo está completo.'); await q.entrar();
    bien(await q.ve('#cgSinInv') && /El grupo está completo/.test(await q.txt()), 'ya estaba y falla: no se queda en «Cargando»');
    await p.click('#cgSinInv'); await p.locator('#cuentaGate').waitFor({ state: 'hidden', timeout: 9000 }).then(() => bien(true, 'vuelve a la app'), () => bien(false, 'vuelve a la app'));
    await q.ctx.close(); }
  { const q = await movil(vieja(), '?unirse=ZZZZ9999'), p = q.p;
    await q.entrar(); await q.ve('#cgSinInv'); bien(/no vale/.test(await q.txt()), 'código malo: «no vale»');
    await p.click('#cgSinInv'); bien(await q.ve('#cgNuevoGrupo'), 'seguir sin invitación lleva a la bienvenida'); await q.ctx.close(); }

  // 6. Lista de nombres del grupo: lo que se escribe manda sobre lo tocado
  { const d = vieja(); d.groups[0].libres = ['Juan Soto'];
    const q = await movil(d, '?unirse=ABCD1234'), p = q.p;
    await q.entrar(); await q.ve('.cg-nombre');
    await p.click('.cg-nombre'); await p.click('.cg-nombre'); bien(await q.v('#cgNombre') === 'Pepe García López', 'al destocar vuelve el nombre');
    await p.click('.cg-nombre'); await p.fill('#cgNombre', 'José García'); await p.fill('#cgHcp', '20'); await p.check('#cgAcepto'); await p.click('#cgEmpezar');
    const r = await q.perfil(); bien(r && r.m.name === 'José García', 'entra con el nombre escrito'); await q.ctx.close(); }

  // 7. Cuenta de Google (trae full_name)
  { const q = await movil(vieja({ full_name: 'Marta Gil' }));
    await q.entrar(); await q.ve('#cgNuevoGrupo'); await q.p.click('#cgNuevoGrupo'); await q.ve('#cgCrearGrupo');
    bien(await q.v('#cgNombre') === 'Marta Gil', 'con Google también viene el nombre'); await q.ctx.close(); }

  bien(!errores.length, 'sin errores en la pantalla ' + errores.slice(0, 3).join(' | '));
  await b.close(); process.exit(fallos ? 1 : 0);
})().catch(e => { console.log('MAL   ' + e.message.split('\n').slice(0, 3).join(' ')); process.exit(1); });
