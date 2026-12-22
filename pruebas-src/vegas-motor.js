/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Las Vegas: solo las cuentas, sin pantallas ---
// Los dos golpes de la pareja se ponen juntos, el menor delante (4 y 5 = 45). Gana el número menor la diferencia.
// Con 3 jugadores, el que va solo repite su golpe (5 = 55).
(function(root){
  'use strict';
  function golpesRecibidos(hcp, rango, n){
    const h = Math.round(Number(hcp) || 0);
    if(h <= 0) return 0;
    return Math.floor(h / n) + ((h % n) >= rango ? 1 : 0);
  }
  // modo: 'dif' (solo la diferencia con el más bajo) · 'completo' · 'no'
  function ventajas(hcps, modo){
    if(modo === 'no') return hcps.map(() => 0);
    const h = hcps.map(x => Math.round(Number(x) || 0));
    if(modo === 'completo') return h;
    const min = Math.min(...h);
    return h.map(x => x - min);
  }
  // Los dos equipos de un hoyo. eleccion: con 4, el compañero del jugador 1 (1,2,3); con 3, el que va solo (0,1,2)
  function equipos(est, i){
    const n = est.jug.length, tramo = Math.floor(i / Math.max(1, est.n / 3)) % 3;
    let e;
    if(est.parejas === 'rotan') e = n === 4 ? 1 + tramo : 2 - tramo;
    else if(est.parejas === 'hoyo'){
      e = n === 4 ? 1 : 2;
      for(let k = 0; k <= i; k++) if(est.eleccion && est.eleccion[k] != null) e = est.eleccion[k];
    } else e = n === 4 ? 1 : 2;
    const todos = est.jug.map((_, k) => k);
    if(n === 4) return [[0, e], todos.filter(k => k !== 0 && k !== e)];
    return [todos.filter(k => k !== e), [e]];
  }
  // Número de un equipo. diez: con 10 golpes o más, ese va delante (y ya no se le puede dar la vuelta)
  function numero(a, b, opc){
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if(opc.cuenta === 'multiplicar') return lo * hi;
    if(opc.diez && hi >= 10 && lo < 10) return Number('' + hi + lo);
    return opc.vuelta ? Number('' + hi + lo) : Number('' + lo + hi);
  }
  // ×2 dos birdies o un eagle · ×3 eagle y birdie · ×4 dos eagles
  function multiplicador(dif){
    const e = dif.filter(d => d <= -2).length, b = dif.filter(d => d === -1).length;
    if(e >= 2) return 4;
    if(e === 1) return b ? 3 : 2;
    return b >= 2 ? 2 : 1;
  }
  // golpes del hoyo (brutos) → resultado del hoyo
  function puntosHoyo(est, i, golpes, arrastre){
    const par = est.par[i], n = est.n;
    const vent = ventajas(est.jug.map(j => j.hcp), est.hcpModo);
    const recibe = vent.map(h => golpesRecibidos(h, est.rango[i], n));
    const neto = golpes.map((g, k) => g - recibe[k]);
    const cuenta = neto.map(x => Math.max(1, est.tope ? Math.min(x, par + est.tope) : x));
    const paraBirdie = est.birdie === 'bruto' ? golpes : neto;
    const eq = equipos(est, i);
    const dos = ks => ks.length === 2 ? ks : [ks[0], ks[0]];
    const dif = eq.map(ks => dos(ks).map(k => paraBirdie[k] - par));
    const hizo = dif.map(d => d.some(x => x < 0));
    const ambos = hizo[0] && hizo[1];
    // vuelta[t] = al equipo t le dan la vuelta porque el OTRO ha hecho birdie o mejor
    const vuelta = [0, 1].map(t => !!est.giro && est.cuenta !== 'multiplicar' && hizo[1 - t] && !(ambos && est.anula));
    const nums = eq.map((ks, t) => { const d = dos(ks); return numero(cuenta[d[0]], cuenta[d[1]], { cuenta: est.cuenta, diez: est.diez, vuelta: vuelta[t] }); });
    const mult = est.multi ? multiplicador(dif[0]) * multiplicador(dif[1]) : 1;
    const doble = (est.doble && est.doble[i]) || 1;
    const factor = mult * doble * (1 + (arrastre || 0));
    const empate = nums[0] === nums[1];
    let a = (nums[1] - nums[0]) * factor;            // puntos para el equipo A (negativo: gana B)
    const ex = (est.extras && est.extras[i]) || {};
    let junk = 0;
    ['green', 'sandy', 'drive'].forEach(t => {
      const k = ex[t];
      if(!est.conExtras || k == null || k < 0) return;
      junk += eq[0].includes(k) ? 4 : -4;
    });
    a += junk;
    const pts = golpes.map(() => 0);
    const solo = eq[1].length === 1;                  // el que va solo cobra o paga a los dos
    eq[0].forEach(k => { pts[k] = a; });
    eq[1].forEach(k => { pts[k] = solo ? -2 * a : -a; });
    return { eq, recibe, neto, cuenta, nums, vuelta, mult, doble, factor, empate, junk, a, pts,
             nuevoArrastre: empate && est.arrastre ? (arrastre || 0) + 1 : 0 };
  }
  // Toda la partida: se calcula hasta el primer hoyo sin anotar
  function calcular(est){
    const tot = est.jug.map(() => 0), hoyos = [];
    let car = 0;
    for(let i = 0; i < est.n; i++){
      const g = est.golpes[i];
      if(!g || g.some(x => x == null)) break;
      const r = puntosHoyo(est, i, g, car);
      car = r.nuevoArrastre;
      r.pts.forEach((p, k) => { tot[k] += p; });
      hoyos.push(r);
    }
    return { hoyos, total: tot, hechos: hoyos.length, arrastre: car, terminada: hoyos.length === est.n };
  }
  // Quién paga a quién (el total de todos suma cero)
  function pagos(total, nombres, valor){
    const debe = [], cobra = [], lista = [];
    total.forEach((p, k) => { if(p < 0) debe.push([k, -p]); else if(p > 0) cobra.push([k, p]); });
    debe.sort((a, b) => b[1] - a[1]); cobra.sort((a, b) => b[1] - a[1]);
    let i = 0, j = 0;
    while(i < debe.length && j < cobra.length){
      const m = Math.min(debe[i][1], cobra[j][1]);
      lista.push({ de: nombres[debe[i][0]], a: nombres[cobra[j][0]], puntos: m, euros: Math.round(m * valor * 100) / 100 });
      debe[i][1] -= m; cobra[j][1] -= m;
      if(!debe[i][1]) i++;
      if(!cobra[j][1]) j++;
    }
    return lista;
  }
  const API = { golpesRecibidos, ventajas, equipos, numero, multiplicador, puntosHoyo, calcular, pagos };
  if(typeof module !== 'undefined' && module.exports) module.exports = API;
  root.VegasMotor = API;
})(typeof window !== 'undefined' ? window : globalThis);
