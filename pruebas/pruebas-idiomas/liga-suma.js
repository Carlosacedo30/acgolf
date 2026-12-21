/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Ligas grandes y modalidad «Suma de resultados» (Carlos, 10-dic-2026). SOLO pruebas.
// - «Suma de resultados»: en cada jornada cuentan los golpes netos sobre el par (−2, +4…); las jornadas se suman y gana el total más bajo.
//   Por dentro, el «puntos» de cada jornada es el par menos el neto (más alto = mejor), así sirven la misma regla de «las mejores»,
//   el orden y el desempate de siempre. Al enseñarlo se cambia el signo: golpes sobre el par.
// - Ausencias (elegida por Carlos): cuentan las N mejores jornadas y hay que haber jugado al menos N. Mientras la liga corre, quien aún
//   puede llegar al mínimo sale con puesto («jugadas X de Y»); quien ya no puede llegar sale aparte, sin puesto.
(function(){
  'use strict';
  if(typeof ligaTabla !== 'function') return;

  // Golpes con signo: −6, E, +2 (norma de Carlos: el neto siempre con signo)
  window.ligaSigno = function(n){ n = Math.round(Number(n) || 0); return n === 0 ? 'E' : (n > 0 ? '+' : '−') + Math.abs(n); };

  // Cuántas jornadas faltan aún por jugarse (sin resultados y con fecha de hoy o futura)
  window.ligaSumaPendientes = function(l, res){
    const hoy = typeof ligaHoy === 'function' ? ligaHoy() : new Date().toISOString().slice(0, 10);
    return l.jornadas.filter(j => !((res && res[j.n]) || []).length && j.date >= hoy).length;
  };

  const tablaOrig = window.ligaTabla;
  window.ligaTabla = function(l, res, regla){
    const filas = tablaOrig.apply(this, arguments);
    if(!l || l.formato !== 'suma') return filas;
    const pend = window.ligaSumaPendientes(l, res), min = l.minimo || 0;
    filas.forEach(f => {
      // Quien entra con la liga empezada (Carlos, 10-dic-2026) tiene las mismas reglas que los demás: no hay excepción para los nuevos
      f.pendientes = pend;
      f.entra = f.jugadas > 0 && f.jugadas + pend >= min;
      f.sinPuesto = !f.entra && f.jugadas > 0;
    });
    filas.sort((a, b) => (b.entra - a.entra) || b.puntos - a.puntos || (a.hcp == null ? 99 : a.hcp) - (b.hcp == null ? 99 : b.hcp));
    return filas;
  };

  // ---- Jugadores con cuenta (solo ellos puntúan): se pide una vez y se guarda ----
  let conCuenta, pidiendo = null;
  window.ligaConCuentaCargar = function(){
    if(conCuenta !== undefined) return Promise.resolve(conCuenta);
    if(pidiendo) return pidiendo;
    pidiendo = (async () => {
      try {
        const c = typeof initSupabase === 'function' ? initSupabase() : null;
        if(c){ const r = await c.rpc('jugadores_con_cuenta'); if(!r.error && Array.isArray(r.data)) conCuenta = new Set(r.data.map(x => String(x).toLowerCase())); }
      } catch(e){}
      if(conCuenta === undefined) conCuenta = null;   // sin dato: no se avisa de nada
      pidiendo = null; return conCuenta;
    })();
    return pidiendo;
  };
  window.ligaConCuentaSet = () => (conCuenta === undefined ? undefined : conCuenta);
  // Quién de los elegidos no tiene cuenta (null = aún no se sabe)
  window.ligaSinCuenta = function(nombres){
    if(!conCuenta) return null;
    return (nombres || []).filter(n => !conCuenta.has(String(n).toLowerCase()));
  };
})();
