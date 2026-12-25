// © 2026 Carlos Acedo Domínguez. acgolf · Correo de la Ryder: a cada jugador, SU partido.
// Solo texto y HTML; no envía nada (lo envía index.ts). Se puede probar con node.

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function fechaBonita(f: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f ?? ""));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (isNaN(d.getTime())) return "";
  return `${DIAS[d.getUTCDay()]} ${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}`;
}
const coma = (v: unknown) => (v == null || v === "" ? "—" : String(v).replace(".", ","));
const mayus = (t: unknown) => String(t ?? "").toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase());
const colorOk = (c: unknown, defecto: string) => (/^#[0-9a-fA-F]{6}$/.test(String(c ?? "")) ? String(c) : defecto);
const golpes = (n: number) => `${n} ${n === 1 ? "golpe" : "golpes"}`;

export type Aviso = {
  nombre: string; equipo?: string; color?: string; color_rival?: string; rival: string; equipo_rival?: string;
  hcp?: string | null; hcp_rival?: string | null;
  recibe?: number | null; recibe_rival?: number | null;
  partido: number;
  hora?: string; salida?: number; con?: string;
};
export type Cabecera = { code: string; campo?: string; fecha?: string; titulo?: string };

export function correoRyder(c: Cabecera, a: Aviso, web: string) {
  const enlace = `${web}?ryderpartido=${encodeURIComponent(c.code)}&n=${encodeURIComponent(a.partido)}`;
  const titulo = c.titulo || "Ryder Cup";
  const dia = fechaBonita(c.fecha);
  const campo = c.campo ? mayus(c.campo) : "";
  const donde = [dia, campo && !/^club\b/i.test(campo) ? "Club " + campo : campo].filter(Boolean).join(" · ");
  const primero = String(a.nombre || "").trim().split(/\s+/)[0] || "jugador";
  const mio = colorOk(a.color, "#D7263D");
  const suyo = colorOk(a.color_rival, "#2E9E4F");

  // Golpes: solo se dicen si la app los ha calculado
  const lineas: string[] = [];
  if (a.salida) lineas.push(`<b>${a.hora ? `Sales a las ${a.hora}` : "Sales"} por el hoyo ${a.salida}</b>`);
  if (a.con) lineas.push(`En tu partida también van: ${a.con}`);
  lineas.push(`Hándicap: tú ${coma(a.hcp)} · rival ${coma(a.hcp_rival)}`);
  const tengo = a.recibe != null, tiene = a.recibe_rival != null;
  if (tengo && tiene) {
    if ((a.recibe as number) > 0) lineas.push(`<b>Recibes ${golpes(a.recibe as number)}</b> en los hoyos más difíciles`);
    else if ((a.recibe_rival as number) > 0) lineas.push(`<b>Juegas sin golpes.</b> Tu rival recibe ${golpes(a.recibe_rival as number)}`);
    else lineas.push("<b>Nadie recibe golpes</b> en este partido");
  }
  const lineasTexto = lineas.map((l) => l.replace(/<[^>]+>/g, ""));

  const html = `<!doctype html><html><body style="margin:0;background:#f2f4f5;font-family:Arial,Helvetica,sans-serif;color:#1B1F27">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:16px;padding:24px 20px;border:1px solid #E3E5EA">
<p style="font-size:18px;line-height:1.5;margin:0 0 4px">Hola, <b>${esc(primero)}</b>. Ya está organizado tu partido.</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 16px;color:#5E6572">${esc(titulo)}${donde ? " · " + esc(donde) : ""}</p>
<div style="background:#17233D;border:2px solid #D4AF37;border-radius:14px;padding:16px">
<table role="presentation" width="100%" style="border-collapse:collapse"><tr>
<td width="42%" style="text-align:center;vertical-align:top"><div style="height:6px;border-radius:3px;background:${mio};margin-bottom:8px"></div><div style="font-size:16px;font-weight:bold;color:#ffffff">Tú</div><div style="font-size:13px;color:#D9DEE8">${esc(a.equipo || "")}</div></td>
<td width="16%" style="text-align:center;color:#D4AF37;font-size:13px">contra</td>
<td width="42%" style="text-align:center;vertical-align:top"><div style="height:6px;border-radius:3px;background:${suyo};margin-bottom:8px"></div><div style="font-size:16px;font-weight:bold;color:#ffffff">${esc(a.rival)}</div><div style="font-size:13px;color:#D9DEE8">${esc(a.equipo_rival || "")}</div></td>
</tr></table>
<div style="border-top:1px solid #D4AF37;margin-top:14px;padding-top:12px;font-size:16px;line-height:1.7;color:#ffffff">${lineas.map(esc).join("<br>").replace(/&lt;b&gt;/g, "<b>").replace(/&lt;\/b&gt;/g, "</b>")}</div>
</div>
<p style="margin:18px 0 0;text-align:center"><a href="${esc(enlace)}" style="display:inline-block;background:#D7263D;color:#ffffff;font-weight:bold;font-size:19px;text-decoration:none;padding:15px 28px;border-radius:12px">Abrir mi partido</a></p>
</div>
<p style="font-size:13px;line-height:1.5;color:#5E6572;margin:16px 4px">Te llega porque juegas la ${esc(titulo)} en acgolf. Si no quieres estos avisos, entra en la app, toca tu nombre arriba y quita «Avisos por correo».</p>
</div></body></html>`;

  const texto = `Hola, ${primero}. Ya está organizado tu partido de la ${titulo}${donde ? " (" + donde + ")" : ""}.\n\n` +
    `Tú${a.equipo ? " (" + a.equipo + ")" : ""} contra ${a.rival}${a.equipo_rival ? " (" + a.equipo_rival + ")" : ""}\n` +
    lineasTexto.join("\n") + `\n\nÁbrelo aquí: ${enlace}\n\nSi no quieres estos avisos: en la app, toca tu nombre arriba y quita «Avisos por correo».`;
  return { asunto: `Tu partido de la ${titulo}${dia ? " · " + dia : ""}`, html, texto };
}
