// Correo de la Ryder (25-dic-2026): lleva hora, hoyo de salida y compañeros, y no repite «Club».
import { correoRyder } from '../../supabase/functions/avisar-ryder/correo.ts';
const m = correoRyder({ code: 'RYDER1', campo: 'CLUB HATO VERDE', fecha: '2027-01-03' },
  { nombre: 'Pedro Prueba', rival: 'Ana Dos', partido: 6, hora: '09:00', salida: 10, con: 'Luis contra Eva' }, 'https://acgolf.es/');
let fallos = 0;
const bien = (c, t) => { console.log((c ? 'BIEN  ' : 'MAL   ') + t); if (!c) fallos++; };
for (const [nombre, x] of [['correo', m.html], ['texto', m.texto]]) {
  bien(x.includes('Sales a las 09:00 por el hoyo 10'), nombre + ': hora y hoyo de salida');
  bien(x.includes('Luis contra Eva'), nombre + ': compañeros de partida');
  bien(x.includes('Club Hato Verde') && !/Club Club/i.test(x), nombre + ': «Club» una sola vez');
}
bien(m.html.includes('?ryderpartido=RYDER1&amp;n=6'), 'el botón lleva al partido');
process.exit(fallos ? 1 : 0);
