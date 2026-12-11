# Compara la pantalla traducida de pruebas-idiomas/ con la del traductor antiguo (carpeta de referencia en 8862). Uso: ajustar rutas y ejecutar con python3. Creado 11-dic-2026.
import asyncio, sys, threading, http.server, socketserver, functools, json
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
def serve(root,port):
    s=socketserver.ThreadingTCPServer(("127.0.0.1",port),functools.partial(Q,directory=root)); threading.Thread(target=s.serve_forever,daemon=True).start()
serve('/home/claude/acgolf',8861); serve('/tmp/wt-fr',8862)
async def vista(p,url,lang,rate=4):
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':393,'height':852},locale={'fr':'fr-FR','en':'en-GB'}[lang])
    await c.add_init_script(f"try{{localStorage.setItem('acgolfIdioma','{lang}')}}catch(e){{}}")
    pg=await c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    await c.route("**/*supabase*/**",lambda r:r.abort()); await c.route("**/accounts.google.com/**",lambda r:r.abort())
    cdp=await c.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    await pg.goto(url,wait_until='load'); await pg.wait_for_timeout(4500)
    txt=await pg.evaluate("document.body.innerText")
    badge=await pg.evaluate("(document.getElementById('idCrono')||{}).textContent||''")
    await pg.screenshot(path=f'/tmp/bench/{lang}_{"copia" if "8861" in url else "viejo"}.png')
    await b.close(); return txt,badge,errs
async def main():
    async with async_playwright() as p:
        for lang in ('fr','en'):
            t1,bd,e1=await vista(p,'http://127.0.0.1:8861/pruebas-idiomas/index.html',lang)
            t2,_,e2=await vista(p,'http://127.0.0.1:8862/pruebas/index.html',lang)
            import re
            n=lambda t:re.sub(r'\s+',' ',re.sub(r'Idioma [A-Z]{2} · .*','',t)).strip()
            print(lang,'misma pantalla traducida:',n(t1)==n(t2),'| errores copia:',e1,'| badge:',bd)
            if n(t1)!=n(t2):
                a=n(t1).split(' ');b=n(t2).split(' ')
                print('  copia:',' '.join(a)[:300]);print('  viejo:',' '.join(b)[:300])
asyncio.run(main())
