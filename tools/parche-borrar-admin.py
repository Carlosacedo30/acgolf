# Borrar una partida organizada: SOLO el administrador (norma de Carlos, 28-nov-2026). SOLO en pruebas:
# se aplica sobre pruebas/js/convocatoria.js, nunca sobre js/ (que usa la real).
import sys
p = 'pruebas/js/convocatoria.js'
s = open(p).read()
a = "    if(isAdmin || organizo){\n      h += '<button type=\"button\" class=\"conv-btn borrar\" id=\"convDeleteBtn\">'"
if s.count(a) != 1:
    sys.exit('ERROR parche-borrar-admin: no encuentro el botón de borrar en ' + p)
s = s.replace(a, "    if(isAdmin){\n      h += '<button type=\"button\" class=\"conv-btn borrar\" id=\"convDeleteBtn\">'")
open(p, 'w').write(s)
