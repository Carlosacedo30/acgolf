# Recuperado el 9-dic-2026 (Hoyo 19, Tu partida, ¿Cómo jugué?, Americana por el hoyo 10)

Estas piezas estaban publicadas en acgolf.es pero NUNCA se guardaron en este repositorio:
solo existían dentro del código ya montado de acgolf-app. El 8-dic (commit a9286b1 de
acgolf-app, «Árbol de Navidad») se montó otra vez sin ellas y desaparecieron de la web real.
Arreglo publicado el 9-dic con permiso de Carlos: acgolf-app commit 7bb70a6.

Contenido (sacado del código bueno de acgolf-app, commit 27daaeb del 8-dic 16:42):
- ultima-partida.js: campeón del día, Hoyo 19, «Tu partida» (incluye campeonDe, hoyo19, tablaCompacta)
- como-jugue.js: «¿Cómo jugué?» dentro de «Tu partida» (cmjEmbed)
- limpio-nuevo.js: tarjeta del Inicio, reloj de medianoche (lmCamp)
- americana.js: Americana con salida por el hoyo 10
- reglas-de-estilo.css: 39 reglas de estilo que faltaban (.up-tc, .lm-camp, etc.)

Son el código ya montado (sin comentarios). HECHO el 10-dic-2026 (con permiso de Carlos): copiados a pruebas-src/ y enlazados en hacer-pruebas.sh;
pruebas y acgolf.es llevan ahora lo mismo en estas pantallas (comprobado módulo a módulo).
Aun así, NO montar acgolf.es entero desde pruebas: la real lleva Navidad y marcador-lado.css que pruebas no tiene.
Prueba automática: tools/pruebas-arnes/hoyo19-en-la-real.js
