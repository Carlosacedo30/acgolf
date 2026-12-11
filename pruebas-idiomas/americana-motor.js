/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Americana (3 jugadores, cada uno con su bola): solo las cuentas, sin pantallas ---
// En cada hoyo se reparten 6 puntos según quién hace menos golpes:
//   triple empate 2-2-2 · dos empatan arriba 3-3-0 · uno gana y los otros dos empatan 4-1-1 · los tres distintos 4-2-0.
// Arrastre (opcional): si los tres empatan, nadie cobra y el hoyo siguiente vale el doble (6 más cada vez).
// En el último hoyo no se arrastra: se reparte 2-2-2 (lo que se acumuló vale igual).
(function(root){
  'use strict';
  // Reparto base de 6 puntos para tres resultados (golpes). Devuelve [a, b, c] en el mismo orden.
  function repartoBase(g){
    const ord = [0, 1, 2].sort((x, y) => g[x] - g[y]);
    const m = g[ord[0]], med = g[ord[1]], p = g[ord[2]];
    const r = [0, 0, 0];
    if(m === med && med === p){ r[0] = r[1] = r[2] = 2; return r; }
    if(m === med){ r[ord[0]] = 3; r[ord[1]] = 3; return r; }
    if(med === p){ r[ord[0]] = 4; r[ord[1]] = 1; r[ord[2]] = 1; return r; }
    r[ord[0]] = 4; r[ord[1]] = 2; r[ord[2]] = 0; return r;
  }
  // Un hoyo: golpes = [n, n, n] (los que cuentan: netos o brutos), arrastre = puntos extra que trae (0, 6, 12…)
  // Devuelve { pts:[…], nuevoArrastre, vale, empate3 }
  function puntosHoyo(golpes, arrastre, opc){
    const o = opc || {}, car = Math.max(0, Number(arrastre) || 0), vale = 6 + car;
    const base = repartoBase(golpes), triple = base[0] === 2 && base[1] === 2 && base[2] === 2;
    if(triple && o.arrastre && !o.ultimo) return { pts: [0, 0, 0], nuevoArrastre: car + 6, vale, empate3: true };
    const k = vale / 6;
    return { pts: base.map(x => x * k), nuevoArrastre: 0, vale, empate3: triple };
  }
  // Golpes que recibe en un hoyo: hcp = hándicap de juego para los hoyos que se juegan; rango = 1 (el más difícil) a n
  function golpesRecibidos(hcp, rango, n){
    const h = Math.round(Number(hcp) || 0);
    if(h <= 0) return 0;
    return Math.floor(h / n) + ((h % n) >= rango ? 1 : 0);
  }
  // Toda la partida. est = { n, par:[…], rango:[…], neto:bool, arrastre:bool, jug:[{nombre,hcp} ×3], golpes:[[a,b,c]|null, …] }
  // Se calcula solo hasta el primer hoyo sin anotar.
  function calcular(est){
    const n = est.n, tot = [0, 0, 0], hoyos = [];
    let car = 0, hechos = 0;
    for(let i = 0; i < n; i++){
      const g = est.golpes[i];
      if(!g || g.some(x => x == null)) break;
      const rec = est.jug.map(j => est.neto ? golpesRecibidos(j.hcp, est.rango[i], n) : 0);
      const cuentan = g.map((x, k) => x - rec[k]);
      const r = puntosHoyo(cuentan, car, { arrastre: est.arrastre, ultimo: i === n - 1 });
      car = r.nuevoArrastre;
      r.pts.forEach((p, k) => { tot[k] += p; });
      hoyos.push({ golpes: g.slice(), recibe: rec, neto: cuentan, pts: r.pts, vale: r.vale, empate3: r.empate3, acum: tot.slice() });
      hechos++;
    }
    return { hoyos, total: tot, hechos, arrastre: car, terminada: hechos === n };
  }
  // Cuentas: el de abajo paga al de arriba la diferencia de puntos × valor del punto.
  function pagos(total, nombres, valor){
    const ord = [0, 1, 2].sort((a, b) => total[b] - total[a] || a - b), lista = [];
    for(let i = 0; i < 3; i++) for(let j = i + 1; j < 3; j++){
      const d = total[ord[i]] - total[ord[j]];
      if(d > 0) lista.push({ de: nombres[ord[j]], a: nombres[ord[i]], puntos: d, euros: Math.round(d * valor * 100) / 100 });
    }
    const saldo = nombres.map(() => 0);
    lista.forEach(p => { saldo[nombres.indexOf(p.a)] += p.euros; saldo[nombres.indexOf(p.de)] -= p.euros; });
    return { lista, saldo: saldo.map(x => Math.round(x * 100) / 100), orden: ord };
  }
  const API = { repartoBase, puntosHoyo, golpesRecibidos, calcular, pagos };
  if(typeof module !== 'undefined' && module.exports) module.exports = API;
  root.AmericanaMotor = API;
})(typeof window !== 'undefined' ? window : globalThis);
