// Comprueba las cuentas de Las Vegas. Uso: node tools/pruebas-arnes/las-vegas.js
const M = require('../../pruebas-src/vegas-motor.js'), assert = require('assert');
const base = (o) => Object.assign({ n:18, par:Array(18).fill(4), rango:Array.from({length:18},(_, i)=>i+1), jug:[{hcp:0},{hcp:0},{hcp:0},{hcp:0}],
  parejas:'fijas', hcpModo:'dif', cuenta:'juntar', giro:true, anula:false, multi:true, birdie:'neto', diez:true, tope:0, arrastre:false, conExtras:false }, o);
const h = (g, o, car) => M.puntosHoyo(base(o), 0, g, car);
assert.deepStrictEqual(h([4,5,5,6]).nums, [45,56]); assert.strictEqual(h([4,5,5,6]).a, 11);
assert.deepStrictEqual(h([3,5,4,6]).nums, [35,64]); assert.strictEqual(h([3,5,4,6]).a, 29);   // vuelta
assert.strictEqual(h([3,5,4,6], {giro:false}).a, 11);
assert.deepStrictEqual(h([4,10,4,5]).nums, [104,45]);                                          // diez o más
assert.strictEqual(h([3,3,4,5]).mult, 2); assert.strictEqual(h([2,3,4,5]).mult, 3); assert.strictEqual(h([2,2,4,5]).mult, 4);
assert.deepStrictEqual(h([3,5,3,6]).nums, [53,63]); assert.deepStrictEqual(h([3,5,3,6], {anula:true}).nums, [35,36]);
assert.strictEqual(h([4,5,5,4]).empate, true); assert.strictEqual(h([4,5,5,4], {arrastre:true}).nuevoArrastre, 1);
assert.strictEqual(h([4,5,5,6], {}, 1).a, 22); assert.strictEqual(h([4,5,5,6], {doble:{0:3}}).a, 33);
assert.strictEqual(h([4,9,5,6], {tope:2}).nums[0], 46);
assert.deepStrictEqual(h([4,5,5,6], {cuenta:'multiplicar'}).nums, [20,30]);
assert.deepStrictEqual(M.ventajas([10,18,12,10], 'dif'), [0,8,2,0]);
assert.strictEqual(h([4,5,5,6], {conExtras:true, extras:{0:{sandy:2}}}).a, 7);
// tres jugadores: el solo repite golpe y cobra de los dos
const t = h([4,5,6], {jug:[{hcp:0},{hcp:0},{hcp:0}]}); assert.deepStrictEqual(t.nums, [45,66]); assert.deepStrictEqual(t.pts, [21,21,-42]);
// rotan: tres parejas distintas en 18 hoyos
assert.deepStrictEqual([0,6,12].map(i => M.equipos(base({parejas:'rotan'}), i)[0]), [[0,1],[0,2],[0,3]]);
// elegir en el hoyo se mantiene en los siguientes
assert.deepStrictEqual(M.equipos(base({parejas:'hoyo', eleccion:{2:3}}), 5)[0], [0,3]);
// todo suma cero y las cuentas cuadran
const tot = [30,-10,-25,5], pg = M.pagos(tot, ['a','b','c','d'], 1);
const saldo = {a:0,b:0,c:0,d:0}; pg.forEach(x => { saldo[x.a] += x.puntos; saldo[x.de] -= x.puntos; });
assert.deepStrictEqual(Object.values(saldo), tot);
console.log('BIEN: cuentas de Las Vegas correctas');
