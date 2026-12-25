# Prueba con navegador: el árbol enseña el botón y crea la imagen para WhatsApp (12-dic-2026).
# Uso: (cd pruebas && python3 -m http.server 8833 &) ; python3 tools/pruebas-arnes/arbol-imagen.py [url]
import asyncio, sys, struct, base64
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8833/index.html'
mal = 0
def ok(c, t):
    global mal
    print(('BIEN  ' if c else 'MAL   ') + t); mal += 0 if c else 1
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':393,'height':1900}, locale='es-ES')
        await pg.clock.set_fixed_time('2026-12-20T12:00:00+01:00')   # el árbol se quita el 25-dic-2026: se prueba con una fecha en la que se veía
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL, wait_until='domcontentloaded'); await pg.wait_for_timeout(2500)
        await pg.evaluate('''() => { const lg=document.getElementById('lgPant'); lg.hidden=false; lg.style.display='block';
          const mk=(n,x,h)=>({nombre:n,birdies:x,aguilas:0,bolas:x,ultima:{cuando:'2026-12-12T10:31:02Z',hoyo:18},avatar:null,hcp:h});
          window.acgolfArbol.ponerDatos([mk('Carlos Acedo Domínguez',3,19.7),mk('Juan Ramon Burgos Cantos',3,17.7),mk('Rafael Repullo',1,29.8)], true); }''')
        await pg.wait_for_timeout(400)
        ok(await pg.locator('#lgArbol [data-an-wa]').count() == 1, 'sale UN botón «Compartir por WhatsApp» en el árbol')
        ok('Compartir por WhatsApp' in (await pg.locator('#lgArbol [data-an-wa]').inner_text()), 'el botón dice «Compartir por WhatsApp»')
        await pg.evaluate("window.acgolfArbol.ponerDatos([], true)"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#lgArbol [data-an-wa]').count() == 0, 'sin bolas no sale el botón')
        await pg.evaluate("window.acgolfArbol.ponerDatos([{nombre:'Ana Pérez',birdies:1,aguilas:0,bolas:1,ultima:{cuando:'2026-12-12T10:00:00Z',hoyo:5},avatar:null,hcp:10}], true)"); await pg.wait_for_timeout(300)
        d = await pg.evaluate('''async () => { const bl = await window.acgolfArbol.dibujarImagen(); const r = new FileReader(); return await new Promise(ok => { r.onload = () => ok(r.result); r.readAsDataURL(bl); }); }''')
        raw = base64.b64decode(d.split(',')[1]); w, h = struct.unpack('>II', raw[16:24])
        ok(raw[:8] == b'\x89PNG\r\n\x1a\n', 'la imagen es un PNG')
        ok(w == 1170 and h > 1500, 'la imagen mide 1170 de ancho y es alta (%dx%d)' % (w, h))
        ok(not errs, 'sin errores en la página')
        await b.close()
asyncio.run(main()); sys.exit(1 if mal else 0)
