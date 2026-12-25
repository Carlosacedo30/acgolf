# Prueba con navegador: el campo del circuito no parpadea en la pestaña Liga (25-dic-2026).
# Uso: (cd pruebas && python3 -m http.server 8833 &) ; python3 tools/pruebas-arnes/circuito-sin-parpadeo.py [url]
import sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8833/index.html'
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width':393,'height':852}, locale='es-ES', service_workers='block')
    pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url and 'sin-red.js' not in r.request.url else r.abort())
    pg.goto(URL + '?circuito=demo'); pg.wait_for_timeout(5000)
    pg.evaluate("window.miPerfil={player_name:'Carlos Acedo Domínguez'}; window.acgolfLiga.abrir()"); pg.wait_for_timeout(3000)
    pg.evaluate('''()=>{ window.__n=0; new MutationObserver(ms=>{ for(const m of ms){ const t=m.target.closest&&m.target.closest('#lgCircuito,#lgCampo'); if(t) window.__n++; } }).observe(document.getElementById('lgPant'),{subtree:true,childList:true,attributes:true}); }''')
    pg.wait_for_timeout(5000)
    n = pg.evaluate("window.__n")
    campo = pg.evaluate("!!document.getElementById('lgCampo') && !document.getElementById('lgCampo').hidden")
    fila = pg.evaluate("!!document.getElementById('lgCircuito')")
    b.close()
mal = 0
for c, t in [(campo, 'el campo se ve en la pestaña Liga'), (not fila, 'no sale además la tarjeta pequeña'), (n == 0, 'nada cambia solo en 5 segundos (cambios: %d)' % n)]:
    print(('BIEN  ' if c else 'MAL   ') + t); mal += 0 if c else 1
sys.exit(1 if mal else 0)
