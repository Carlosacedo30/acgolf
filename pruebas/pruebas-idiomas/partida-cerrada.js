/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Partida terminada sola (Carlos, 29-nov-2026): una partida se da por terminada cuando todos sus jugadores
// tienen la tarjeta cerrada, aunque a alguien le falten golpes. Así el cartel «Partida en marcha» no se queda puesto.
(function(){
  if(typeof window.fetchRecentRounds !== 'function') return;
  const original = window.fetchRecentRounds;
  window.fetchRecentRounds = async function(){
    const lista = await original.apply(this, arguments);
    try {
      const sin = (lista || []).filter(r => r && r.finished === false && r.code).map(r => r.code);
      if(!sin.length || typeof initSupabase !== 'function') return lista;
      const client = initSupabase();
      if(!client) return lista;
      const { data, error } = await client.rpc('partidas_cerradas', { p_codes: sin });
      if(error || !Array.isArray(data)) return lista;
      lista.forEach(r => { if(r && data.indexOf(r.code) !== -1) r.finished = true; });
    } catch(e){ /* sin conexión: se queda como estaba */ }
    return lista;
  };
})();
