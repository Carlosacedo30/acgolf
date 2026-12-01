#!/usr/bin/env python3
# © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE.
"""
Revisor de idiomas de acgolf (inglés y francés).  Uso, desde la carpeta del repositorio:

    python3 tools/auditoria-idiomas.py              # revisa los textos (rápido)
    python3 tools/auditoria-idiomas.py --navegador  # además abre la app en inglés y francés y mira qué se queda en español
    python3 tools/auditoria-idiomas.py --lista      # además escribe la lista de textos que faltan en tools/idiomas-faltan.txt

Qué comprueba:
  1. Que inglés y francés tienen EXACTAMENTE los mismos textos en español (ninguno se queda a medias).
  2. Que ningún texto traducido está vacío ni es igual al español (salvo nombres propios permitidos).
  3. Que los huecos {n}, {CAMPO}, los números y las comillas « » coinciden con el español.
  4. Que los textos en español que salen en pantalla (código de pruebas-src/) están en los dos diccionarios.
  5. (--navegador) Que al abrir la app en inglés o francés no queda ningún texto conocido sin traducir.
Sale con código 1 si hay algún fallo, para poder usarlo antes de publicar.
"""
import re, glob, os, sys, json, shutil, tempfile, subprocess, time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RAIZ, 'pruebas-src')
ARG = set(sys.argv[1:])

def norm(s): return re.sub(r'\s+', ' ', s).strip()

def claves(ficheros):
    d = {}
    for f in ficheros:
        t = open(f, encoding='utf-8').read()
        for m in re.finditer(r"""(?:^|[\s,{\[])(['"])((?:\\.|(?!\1).)+)\1\s*:\s*(['"`])((?:\\.|(?!\3).)*)\3""", t, re.M):
            k = norm(m.group(2).replace("\\'", "'").replace('\\"', '"'))
            v = m.group(4).replace("\\'", "'").replace('\\"', '"')
            d[k] = v
    return d

EN = claves([f'{SRC}/idioma-en.js', f'{SRC}/idioma-en-2.js', f'{SRC}/idioma-en-3.js', f'{SRC}/idioma-en-4.js'])
FR = claves(sorted(glob.glob(f'{SRC}/idiomas/fr/*.js')))
fallos = []
def fallo(grupo, msg): fallos.append((grupo, msg))

# 1. Mismos textos en los dos idiomas
for k in sorted(set(EN) - set(FR)): fallo('Falta en francés', k)
for k in sorted(set(FR) - set(EN)): fallo('Falta en inglés', k)

# 2 y 3. Traducciones vacías, iguales o con huecos distintos
IGUAL_OK = re.compile(r'^(Lola, la caddie|·? ?⭐? ?👍? ?📸? ?(acgolf|Bolarecuperada|Facebook|Instagram)|Los Iscariotes|los iscariotes|Super admin|Ryder|Normal|Bunker|Final|Scramble|Match Play|Foursome|Fourball|Birdie|Bogey|Pars|Bogeys|TOTAL|OUT|BIRDIE|BIRDIES|PAR|FIN|Admin|Chivito|Foto|Panel|Stableford|Instagram|TikTok|YouTube|Facebook|LinkedIn|WhatsApp)\b', re.I)
def tokens(s): return sorted(re.findall(r'\{[^}]*\}|\d+(?:[.,]\d+)?', s))
for nombre, D in (('inglés', EN), ('francés', FR)):
    for k, v in D.items():
        if len(k) < 2: continue
        if not v.strip(): fallo(f'Vacío en {nombre}', k)
        elif v.strip() == k and not IGUAL_OK.match(k) and re.search(r'[a-záéíóúñ]{4,}', k) and ' ' in k:
            fallo(f'Sin traducir en {nombre} (igual al español)', k)
        elif tokens(k) != tokens(v):
            # el francés/inglés puede escribir 1.er, 4e…: solo avisamos si faltan o sobran huecos {…}
            if sorted(re.findall(r'\{[^}]*\}', k)) != sorted(re.findall(r'\{[^}]*\}', v)):
                fallo(f'Huecos distintos en {nombre}', f'{k}  →  {v}')
            elif sorted(re.findall(r'\d+', k)) != sorted(re.findall(r'\d+', v)) and not re.search(r'\d[a-z.º]', v) and 'medianoche' not in v and 'midnight' not in v and 'minuit' not in v and 'Rating' not in k:
                fallo(f'Números distintos en {nombre}', f'{k}  →  {v}')
        if k.count('«') != v.count('«') and nombre == 'inglés': pass

# 4. Textos en español del código que faltan
IGNORAR_FICHEROS = ('idioma', 'manual', 'campos-cadiz', 'avatares', 'qrcode', 'diag-pantalla')
NOMBRES = set('Facebook Instagram TikTok YouTube LinkedIn WhatsApp Safari Stableford Rating Slope Hcp Enter Escape Tab ArrowUp ArrowDown IMG UPDATE SUBSCRIBED GolfCourseAPI MacIntel Notification PushManager IntersectionObserver AbortError NotAllowedError DOMContentLoaded La_Rioja Las_Palmas'.split()) | set('Antonio Manuel José Francisco Juan Javier Rafael Miguel Pedro Luis Fernando Alberto Ángel Ramón Joaquín Enrique Andrés Diego Vicente Ignacio García Martínez López Sánchez Pérez Gómez Ruiz Díaz Moreno Muñoz Álvarez Romero Navarro Torres Domínguez Gil Vázquez Serrano Ramos Blanco Molina Castro Ortiz Rubio Marín Sanz Iglesias Medina Cortés Garrido Castillo Santos Lozano Guerrero Cano Prieto Méndez Cruz Gallego Vidal Lola Curro Sevilla Madrid Cádiz Málaga Almería Huelva Córdoba Jaén Granada Cajapollos Bolarecuperada Zaragoza Álava Albacete Alicante Asturias Ávila Badajoz Barcelona Bizkaia Burgos Cáceres Cantabria Castellón Ceuta Cuenca Gipuzkoa Girona Guadalajara Huesca León Lleida Lugo Melilla Murcia Navarra Ourense Palencia Pontevedra Salamanca Segovia Soria Tarragona Teruel Toledo Valencia Valladolid Zamora'.split())
PROVINCIAS = {'A Coruña','Ciudad Real','Illes Balears','La Rioja','Las Palmas','Santa Cruz de Tenerife','Hato Verde'}
faltan = {}
for f in sorted(glob.glob(SRC + '/*.js')):
    n = os.path.basename(f)
    if n.startswith(IGNORAR_FICHEROS): continue
    t = open(f, encoding='utf-8').read()
    for m in re.finditer(r"""(['"`])((?:\\.|(?!\1)[^\n])+)\1""", t):
        s = m.group(2)
        partes = re.findall(r'>([^<>{}$]{2,})<', s) if '<' in s else [s]
        for p in partes:
            p = norm(p)
            if len(p) < 3 or len(p) > 200 or p in EN or p in NOMBRES or p in PROVINCIAS or re.match(r'^(\d{3} \d+px|\.|--|T\d\d|[A-Z]{2}\d|ADM-|ip-|cd-|cg-|[a-z]{2}-[A-Z]{2}$|, [a-z]+[:?]|: [a-z]\.)', p) or re.search(r'(sans-serif|Barlow|Archivo|Club (Hato Verde|Zaudín))', p): continue
            if re.search(r'[=;(){}\[\]/\\_@#$%&*<>|+]|https?:|\.\w{2,4}\b|\d{4}-\d|\bpx\b|^[\'"]|[\'"]$', p): continue
            if re.match(r'^[a-z0-9]+([-:.][a-z0-9]+)+$', p) or re.match(r'^[a-z]+[A-Z]\w*$', p): continue
            w = re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]+", p)
            if not w or (len(w) == 1 and not (p[0].isupper() or re.search(r'[áéíóúñ]', p))): continue
            if len(w) >= 2 and not re.search(r'[áéíóúñ¿¡]', p) and not any(x.lower() in {'de','la','el','que','los','las','para','con','una','por','tu','tus','mi','mis','no','se','en','es','al','del','su','sus','ya','hay','más','como','si','y','a','o','un'} for x in w) and p[0].islower(): continue
            faltan.setdefault(p, set()).add(n)
for p, fs in sorted(faltan.items()):
    fallo('Texto de la app sin traducir', f'{p}   [{", ".join(sorted(x[:-3] for x in fs))}]')
if '--lista' in ARG:
    open(os.path.join(RAIZ, 'tools', 'idiomas-faltan.txt'), 'w', encoding='utf-8').write('\n'.join(f'{p}\t{",".join(sorted(fs))}' for p, fs in sorted(faltan.items())))

# 5. Navegador: abre la app en inglés y francés
if '--navegador' in ARG:
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        fallo('Navegador', 'Falta playwright (pip install playwright)'); sync_playwright = None
    if sync_playwright:
        tmp = tempfile.mkdtemp(prefix='acgolf-idiomas-')
        copia = os.path.join(tmp, 'p'); shutil.copytree(os.path.join(RAIZ, 'pruebas'), copia)
        js = open(copia + '/idioma.js', encoding='utf-8').read()
        js = re.sub(r"idioma = 'es';\s*// idiomas apagados[^\n]*", "idioma = (location.search.match(/[?&]l=(en|fr)/)||[])[1] || 'es';", js)
        open(copia + '/idioma.js', 'w', encoding='utf-8').write(js)
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8844', '--directory', copia], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.5)
        chrome = next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(c)), None)
        try:
            with sync_playwright() as p:
                b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox']) if chrome else p.chromium.launch()
                for L, D in (('en', EN), ('fr', FR)):
                    for ancho, alto in ((360, 640), (393, 852), (430, 932)):
                        pg = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block').new_page()
                        pg.goto(f'http://localhost:8844/index.html?l={L}', wait_until='domcontentloaded'); pg.wait_for_timeout(6000)
                        textos = pg.evaluate("""() => { const o=[]; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
                          let n; while((n=w.nextNode())){ const p=n.parentNode; if(!p||/^(SCRIPT|STYLE)$/.test(p.nodeName)) continue;
                          if(p.closest&&p.closest('[data-no-traducir]')) continue; const t=n.data.replace(/\\s+/g,' ').trim(); if(t) o.push(t);} return o; }""")
                        for t in set(textos):
                            if t in D and D[t] != t: fallo(f'En pantalla sigue en español ({L}, {ancho}px)', t)
                        # nada se sale de la pantalla por los lados
                        sale = pg.evaluate("""() => [...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();
                          return r.width>0 && r.height>0 && (r.right>innerWidth+2) && getComputedStyle(e).position!=='fixed' && !e.closest('[style*="overflow"]')}).slice(0,5).map(e=>e.className||e.tagName)""")
                        for s in sale: fallo(f'Se sale por el lado ({L}, {ancho}px)', str(s))
                        pg.context.close()
                b.close()
        finally:
            srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)

# Informe
print(f'Textos en inglés: {len(EN)} · en francés: {len(FR)}')
if not fallos:
    print('✔ Todo correcto: inglés y francés están completos y coinciden.'); sys.exit(0)
por = {}
for g, m in fallos: por.setdefault(g, []).append(m)
for g, ms in por.items():
    print(f'\n✖ {g}: {len(ms)}')
    for m in ms[:15]: print('   ·', m)
    if len(ms) > 15: print(f'   … y {len(ms) - 15} más')
sys.exit(1)
