// © 2026 Carlos Acedo Domínguez. acgolf · Función «avisar-ryder»
// El administrador manda a cada jugador de la Ryder un correo con SU partido (rival, golpes) y un botón que lo abre.
// - Solo con sesión, y solo el administrador del grupo de la Ryder (lo comprueba la base: _aviso_ryder).
// - Por defecto NO envía: con «simular» (o sin decir nada) solo cuenta a quién iría y a quién no (y devuelve un ejemplo del correo).
//   Para enviar de verdad hay que mandar «simular: false».
// - Cada jugador recibe un correo propio (nadie ve los correos de los demás), desde avisos@acgolf.es, con Brevo.
// - La clave de Brevo es un secreto de Supabase (BREVO_API_KEY). WEB_BASE (opcional) cambia la web del botón (pruebas).
import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { correoRyder } from "./correo.ts";

const WEB = Deno.env.get("WEB_BASE") || "https://acgolf.es/";
const ORIGENES = ["https://acgolf.es", "https://carlosacedo30.github.io"];
let CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": ORIGENES[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const res = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origen = req.headers.get("Origin") || "";
  CORS = { ...CORS, "Access-Control-Allow-Origin": ORIGENES.includes(origen) ? origen : ORIGENES[0] };
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return res({ error: "Solo POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const brevo = Deno.env.get("BREVO_API_KEY");
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: u, error: eu } = await admin.auth.getUser(token);
  if (eu || !u?.user) return res({ error: "Tienes que entrar con tu cuenta" }, 401);

  let code = "", numeros: unknown[] = [], solo: string[] | null = null, simular = true;
  try {
    const b = await req.json();
    code = String(b.code || "").trim().toUpperCase();
    if (Array.isArray(b.numeros)) numeros = b.numeros.slice(0, 60);
    if (Array.isArray(b.solo)) solo = b.solo.slice(0, 60).map((s: unknown) => String(s).slice(0, 80));
    simular = b.simular !== false; // solo envía si dicen expresamente «simular: false»
  } catch { /* sin cuerpo */ }
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return res({ error: "Falta el código de la Ryder" }, 400);

  const { data: a, error } = await admin.rpc("_aviso_ryder", {
    p_user: u.user.id, p_code: code, p_numeros: numeros, p_solo: solo, p_simular: simular,
  });
  if (error) return res({ error: error.message }, 400);
  const para = (a.para || []) as any[];
  const sin = (a.sin || []) as any[];
  // Hora, hoyo de salida y compañeros de partida: los calcula la app, partido a partido
  for (const p of para) {
    const x = (numeros[p.partido] || {}) as any;
    if (/^\d{1,2}:\d{2}$/.test(String(x.hora ?? ""))) p.hora = String(x.hora);
    if (x.salida === 1 || x.salida === 10) p.salida = x.salida;
    if (typeof x.con === "string") p.con = x.con.slice(0, 200);
  }
  const cab = { code: a.code, campo: a.campo, fecha: a.fecha, titulo: a.titulo };

  if (simular) {
    const ej = para.length ? correoRyder(cab, para[0], WEB) : null;
    return res({
      simulado: true, total: para.length, sin,
      jugadores: para.map((p) => ({ nombre: p.nombre, partido: p.partido })),
      ejemplo: ej ? { para: para[0].nombre, asunto: ej.asunto, html: ej.html } : null,
    });
  }
  if (!brevo) return res({ error: "Falta la clave de Brevo" }, 500);

  let enviados = 0;
  const fallos: string[] = [];
  for (const p of para) {
    const m = correoRyder(cab, p, WEB);
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevo, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "acgolf", email: "avisos@acgolf.es" }, replyTo: { email: "avisos@acgolf.es", name: "acgolf" },
        to: [{ email: p.email, name: p.nombre }], subject: m.asunto, htmlContent: m.html, textContent: m.texto,
        tags: ["aviso-ryder"],
      }),
    });
    if (r.ok) enviados++;
    else { fallos.push(p.nombre); console.error("Brevo", r.status, await r.text()); }
  }
  return res({ enviados, total: para.length, sin, fallos });
});
