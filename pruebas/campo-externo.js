/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
/* Quien se une a una partida en un campo del buscador carga también sus barras (valor de campo y slope),
   para que el hándicap de juego salga igual que en el móvil de quien creó la partida. */
(function(){
  const CLAVE = 'acgolfCamposUsados';
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch(e){ return {}; } };
  window.acgolfCargarCampo = async function(id){
    try {
      if(!/^gca-/.test(String(id || '')) || COURSES.some(c => c.id === id)) return;
      const resto = id.slice(4);
      const consulta = initSupabase().from('campos_golf').select('id, fuente, nombre, ciudad, region, pais, barras').in('id', [resto, 'gca:' + resto]).limit(1);
      const limite = new Promise(ok => setTimeout(() => ok({ data: null }), navigator.onLine === false ? 300 : 5000));
      const { data } = await Promise.race([Promise.resolve(consulta), limite]).catch(() => ({ data: null }));
      let fila = data && data[0];
      const todo = leer();
      if(fila){
        todo[id] = { t: Date.now(), fila };
        Object.keys(todo).sort((a, b) => todo[b].t - todo[a].t).slice(3).forEach(k => delete todo[k]);
        try { localStorage.setItem(CLAVE, JSON.stringify(todo)); } catch(e){}
      } else fila = todo[id] && todo[id].fila;   // sin cobertura: la copia del móvil
      if(fila) window.acgolfCampos._util.aCursoApp(fila);
    } catch(e){ console.error('No se pudo cargar el campo', e); }
  };
})();
