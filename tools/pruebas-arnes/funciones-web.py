#!/usr/bin/env python3
# Comprueba la página «Todo lo que hace acgolf» (22-dic-2026).
import pathlib, sys
r = pathlib.Path(__file__).resolve().parents[2]
s = (r / 'pruebas/web/funciones.html').read_text(encoding='utf-8')
faltan = [x for x in ['Stroke Play', 'Stableford', 'Match Play', 'Foursome', 'Fourball', 'Scramble', 'Americana', 'Las Vegas', 'Ryder Cup', 'Circuito 2027', '16 jugadores'] if x not in s]
sobran = [x for x in ['fotos y bromas', '14 plazas', '<script src'] if x in s]
if faltan or sobran: sys.exit(f'MAL · faltan {faltan} · sobran {sobran}')
print('BIEN')
