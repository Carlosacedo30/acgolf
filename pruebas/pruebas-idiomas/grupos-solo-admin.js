/* Norma de Carlos (10-dic-2026): las pestañas / flechas de grupos en el marcador
   las ve SOLO el administrador. Un jugador normal va directo a su grupo y no ve los demás.
   Si no sabemos cuál es su grupo, se dejan visibles para que nadie se quede sin poder apuntar. */
(function(){
  'use strict';
  function esAdmin(){
    try {
      const pf = window.miPerfil || {};
      if(pf.es_admin || pf.es_super) return true;   // administrador del grupo (o super administrador) por su cuenta
      return typeof isAdminDevice === 'function' ? !!isAdminDevice() : !!(typeof getAdminKey === 'function' && getAdminKey());
    } catch(e){ return false; }
  }
  function tieneMiGrupo(){
    try {
      const yo = localStorage.getItem('golfAppConvMe') || '';
      return !!yo && Array.isArray(matchGroups) && matchGroups.some(g => g.players && g.players.includes(yo));
    } catch(e){ return false; }
  }
  function aplicar(){
    const sec = document.getElementById('groupSwitchSection');
    if(!sec) return;
    if(!esAdmin() && tieneMiGrupo()) sec.style.display = 'none';
  }
  if(typeof renderGroupSwitcher !== 'function') return;
  const original = renderGroupSwitcher;
  renderGroupSwitcher = function(){ const r = original.apply(this, arguments); aplicar(); return r; };
  window.acgolfGruposSoloAdmin = { esAdmin, tieneMiGrupo, aplicar };
})();
