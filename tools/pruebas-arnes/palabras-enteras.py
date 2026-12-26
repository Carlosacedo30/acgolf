# Prueba con navegador: ninguna palabra se corta en el cartel ni en la pantalla del Circuito (norma de Carlos, 26-dic-2026).
# Uso: (cd pruebas && python3 -m http.server 8833 &) ; python3 tools/pruebas-arnes/palabras-enteras.py
import sys, base64
from playwright.sync_api import sync_playwright
font = base64.b64encode(open('tools/pruebas-arnes/recorrido/archivo-900.woff2','rb').read()).decode()
def it(n,t,e,f,l,sc=False): return dict(n=n,titulo=t,estado=e,fecha=f,lineas=[dict(t=x,yo='Acedo' in x) for x in l],sinCrear=sc)
ITEMS=[it(1,'LIGA DE NAVIDAD','fin','1 dic – 20 dic 2026',['1.º Jesus Jimenez Lopez de Lemus','2.º Manuel Francisco Felipe Perez']),
 it(2,'LOS GURUMELOS','fin','4 nov – 16 dic 2026',['1.º Carlos Acedo Domínguez','2.º Segundo Benítez Fdez']),
 it(3,'RYDER SEVILLA–BETIS','pronto','3 ene 2027',['Pasa el mejor de cada equipo']),
 it(4,'GURUMELOS 2','pronto','',['Pendiente de crear'],True)]+[it(n,'PRUEBA %d'%n,'pronto','',['Pendiente de crear'],True) for n in (5,6,7,8)]
JS = r'''(sel)=>{const r=[];const w=document.createTreeWalker(document.querySelector(sel),4);let n;while(n=w.nextNode()){const re=/[^\s\-–—\/@._?=&]+/g;let m;while(m=re.exec(n.data)){const g=document.createRange();g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);if(new Set([...g.getClientRects()].filter(q=>q.width>.5).map(q=>Math.round(q.top))).size>1)r.push(m[0]);}}return r}'''
mal = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for W in (320, 360, 393, 430, 480):
        pg = b.new_page(viewport={'width':W,'height':1900}, locale='es-ES', service_workers='block', device_scale_factor=2)
        pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url and 'sin-red.js' not in r.request.url else r.abort())
        pg.goto('http://localhost:8833/index.html?circuito=demo'); pg.wait_for_timeout(3000)
        pg.add_style_tag(content="@font-face{font-family:Archivo;font-weight:800 900;src:url(data:font/woff2;base64,%s)}" % font)
        pg.evaluate("document.documentElement.classList.add('in-on','lm-on','mn-on','tb-on'); document.getElementById('cuentaGate')?.remove(); window.miPerfil={player_name:'Carlos Acedo Domínguez'}; window.acgolfLiga.abrir()"); pg.wait_for_timeout(3000)
        pg.evaluate('''(x)=>{const top=setTimeout(()=>{},0);for(let i=0;i<=top;i++){clearInterval(i);clearTimeout(i)}const c=document.getElementById('lgCampo');c.innerHTML=window.acgolfCampoSvg(x);c.hidden=false}''', ITEMS)
        cartel = pg.evaluate(JS, '#lgCampo')
        if len(sys.argv) > 1:
            pg.evaluate("document.querySelectorAll('.gp-ov,[class^=gp]').forEach(e=>e.remove())")
            pg.evaluate("[...document.body.querySelectorAll('*')].forEach(e=>{const s=getComputedStyle(e).position;if((s==='fixed'||s==='sticky')&&!e.contains(document.getElementById('lgCampo')))e.style.setProperty('visibility','hidden','important')})")
            pg.locator('#lgCampo').screenshot(path='%s-%d.png' % (sys.argv[1], W))
        pg.evaluate("window.acgolfCircuito.abrir()"); pg.wait_for_timeout(1500)
        pant = pg.evaluate(JS, '#cirPant')
        for nombre, cortadas in (('cartel', cartel), ('pantalla Circuito', pant)):
            print(('BIEN  ' if not cortadas else 'MAL   ') + '%s a %d: ninguna palabra cortada %s' % (nombre, W, cortadas or '')); mal += 1 if cortadas else 0
        pg.close()
    b.close()
sys.exit(1 if mal else 0)
