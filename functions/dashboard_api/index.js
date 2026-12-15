/* Dashboard de registros Campus Experience 2027 — función propia en Zoho Catalyst (Advanced I/O, Node.js)
   URL: /server/dashboard_api/...

   Es INDEPENDIENTE de campus_api a propósito: así, cuando se publica una versión nueva del software
   operativo (campus_api e index.html), el dashboard no se pierde.

   Comparte con el software operativo:
     - el login: lee la misma cookie de sesión y las tablas CESessions y CEUsers del Data Store;
     - las credenciales de Zoho CRM (solo lectura): mismas variables de entorno que campus_api,
       configuradas también en esta función.

   Rutas:
     GET  /dashboard.js               datos del dashboard como JavaScript (o redirige al acceso sin sesión)
     POST /api/dashboard/refresh      vuelve a leer Zoho ahora (botón «Actualizar»; cabecera X-CE)
     GET  /api/residencias            bloqueos y asignaciones de las residencias (UAM y UEM)
     PUT  /api/residencias            guardarlos (administradores y personas autorizadas; cabecera X-CE)
     GET  /api/sedes-estado           estado de cada sede nacional e institucional (Abierta, Sold out, Cerrada, Próximamente)
     PUT  /api/sedes-estado           cambiarlo (solo el administrador principal; cabecera X-CE)
*/
"use strict";
const crypto = require("crypto");

const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
const CFG = {
  idleMin: +env("SESSION_IDLE_MIN", 480),
  maxHours: +env("SESSION_MAX_HOURS", 72),
  loginUrl: env("CE_LOGIN_URL", "/app/login.html"),
  campusUrl: env("CE_CAMPUS_URL", "/app/index.html"),
  supers: env("CE_SUPERADMINS", "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean),
  origins: env("CE_ALLOWED_ORIGINS", "").split(",").map(s => s.trim()).filter(Boolean),
  ttl: +env("CE_DASH_TTL_MIN", 15) * 60000,
  zoho: {
    clientId: env("ZOHO_CLIENT_ID", ""), clientSecret: env("ZOHO_CLIENT_SECRET", ""), refreshToken: env("ZOHO_REFRESH_TOKEN", ""),
    accountsUrl: env("ZOHO_ACCOUNTS_URL", "https://accounts.zoho.eu").replace(/\/$/, ""),
    apiUrl: env("ZOHO_API_URL", "https://www.zohoapis.eu").replace(/\/$/, ""),
  },
};
const makeStore = require(env("CE_STORE_MODULE", "./store.js"));
const makeDashboard = require("./dashboard.js");

/* ---------- Zoho CRM (solo lectura) ---------- */
const Z = { token: null, exp: 0, rt: "" };
/* huella del refresh token (igual que campus_api): el token guardado solo se reutiliza si sale del mismo refresh token */
const zohoRt = () => crypto.createHash("sha256").update(String(CFG.zoho.refreshToken || "")).digest("hex").slice(0, 12);
let MOCK = null; if (env("ZOHO_MOCK_FILE", "")) MOCK = JSON.parse(require("fs").readFileSync(env("ZOHO_MOCK_FILE"), "utf8")); // SOLO pruebas locales
const zohoConfigured = () => !!MOCK || !!(CFG.zoho.clientId && CFG.zoho.clientSecret && CFG.zoho.refreshToken);
/* token de acceso de Zoho compartido con campus_api (mismas credenciales): se guarda en el Data Store (CEMeta, clave «zoho_at»).
   Zoho bloquea un rato si se piden demasiados tokens seguidos, así que:
   1) una sola petición a la vez; 2) se reutiliza el token guardado por cualquier función; 3) si Zoho lo rechaza, se espera 2 minutos. */
const ZT = { inflight: null, failAt: 0, failMsg: "" };
async function zohoToken() {
  if (Z.token && Z.rt === zohoRt() && Date.now() < Z.exp - 60000) return Z.token;
  if (ZT.inflight) return ZT.inflight;
  ZT.inflight = (async () => {
    const st = Z.st;
    if (st) { try { const r = await st.meta.get("zoho_at"); const o = r && r.v ? JSON.parse(r.v) : null;
      if (o && o.t && o.rt === zohoRt() && Date.now() < o.exp - 60000) { Z.token = o.t; Z.exp = o.exp; Z.rt = o.rt; return Z.token; }
      if (o && o.failAt && Date.now() - o.failAt < 120000) throw Object.assign(new Error("Zoho no da acceso ahora mismo (" + (o.msg || "límite de peticiones") + "). Vuelve a intentarlo en un par de minutos."), { status: 503 });
    } catch (e) { if (e.status) throw e; } }
    if (Date.now() - ZT.failAt < 120000) throw Object.assign(new Error("Zoho no da acceso ahora mismo (" + ZT.failMsg + "). Vuelve a intentarlo en un par de minutos."), { status: 503 });
    const body = new URLSearchParams({ grant_type: "refresh_token", client_id: CFG.zoho.clientId, client_secret: CFG.zoho.clientSecret, refresh_token: CFG.zoho.refreshToken });
    const r = await fetch(CFG.zoho.accountsUrl + "/oauth/v2/token", { method: "POST", body, signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      ZT.failAt = Date.now(); ZT.failMsg = String(j.error || j.error_description || r.status);
      console.log("Token de Zoho rechazado: " + r.status + " " + JSON.stringify(j).slice(0, 300));
      if (st) { try { await st.meta.set("zoho_at", JSON.stringify({ failAt: ZT.failAt, msg: ZT.failMsg })); } catch (e) {} }
      throw Object.assign(new Error("No se pudo obtener el token de Zoho: " + ZT.failMsg), { status: 502 });
    }
    Z.token = j.access_token; Z.exp = Date.now() + (j.expires_in || 3600) * 1000; Z.rt = zohoRt();
    if (st) { try { await st.meta.set("zoho_at", JSON.stringify({ t: Z.token, exp: Z.exp, rt: Z.rt })); } catch (e) {} }
    return Z.token;
  })();
  try { return await ZT.inflight; } finally { ZT.inflight = null; }
}
async function zohoCoql(q) {
  if (MOCK) { const m = /limit (\d+), (\d+)/i.exec(q); const o = m ? +m[1] : 0, n = m ? +m[2] : 100; const src = q.includes("Campus_y_servicios") ? (MOCK.weeks || []) : (MOCK.deals || []); return { data: src.slice(o, o + n), info: { more_records: o + n < src.length } }; }
  const t = await zohoToken();
  const r = await fetch(CFG.zoho.apiUrl + "/crm/v8/coql", { method: "POST", headers: { Authorization: "Zoho-oauthtoken " + t, "Content-Type": "application/json" }, body: JSON.stringify({ select_query: q }), signal: AbortSignal.timeout(30000) });
  if (r.status === 204) return { data: [], info: { count: 0, more_records: false } };
  const json = await r.json().catch(() => null);
  if (r.status >= 400) throw Object.assign(new Error((json && (json.message || json.code)) || "Error de Zoho " + r.status), { status: 502 });
  return json;
}

/* ---------- datos del dashboard (caché compartida en el Data Store) ---------- */
const dashBuild = makeDashboard(q => zohoCoql(q));
const DASH = { data: null, t: 0, busy: null };
const dashN = d => { const r = d && (d.kpis || []).find(x => x.metric === "n"); return r ? +r.value : 0; };
async function dashGet(st, force) {
  /* otra instancia de la función puede haber actualizado: se mira la marca guardada */
  let saved = 0; try { const r = await st.meta.get("dash_ts"); saved = r ? +r.v || 0 : 0; } catch (e) {}
  if (saved > DASH.t) { try { const d = (await st.docs.list("dash")).data; if (d) { DASH.data = d; DASH.t = saved; } } catch (e) {} }
  const age = Date.now() - DASH.t;
  if (DASH.data && age < (force ? 60000 : CFG.ttl)) return { data: DASH.data };
  if (!DASH.busy) DASH.busy = (async () => {
    let subs = null; try { subs = await st.docs.list("subvenciones"); } catch (e) {} // apartado Subvenciones del software operativo
    const D = await dashBuild(dashN(DASH.data), { subs });
    const now = Date.now();
    await st.docs.put("dash", "data", D, null); await st.meta.set("dash_ts", String(now));
    DASH.data = D; DASH.t = now; return D;
  })().finally(() => { DASH.busy = null; });
  try { return { data: await DASH.busy }; }
  catch (e) { if (DASH.data && !force) return { data: DASH.data, stale: e.message }; throw e; }
}

/* ---------- utilidades HTTP ---------- */
const SEC = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Cache-Control": "no-store" };
const send = (res, code, body, headers = {}) => {
  const isObj = body !== null && typeof body === "object";
  res.writeHead(code, Object.assign({}, SEC, isObj ? { "Content-Type": "application/json; charset=utf-8" } : {}, headers));
  res.end(isObj ? JSON.stringify(body) : body);
};
const fail = (res, code, msg) => send(res, code, { error: msg });
const JS = { "Content-Type": "text/javascript; charset=utf-8" };
const safeJs = v => JSON.stringify(v).replace(/</g, "\\u003c");
const ipOf = req => String(req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "").split(",")[0].trim();
const cookies = req => Object.fromEntries(String(req.headers.cookie || "").split(";").map(s => s.trim().split("=")).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
const LOCAL = env("CE_LOCAL_TEST", "") === "1";
const COOKIE = LOCAL ? "ce_sess" : "__Host-ce_sess"; // la misma cookie que campus_api
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const bool = v => v === true || v === "true" || v === 1 || v === "1";

/* residencias: se valida todo lo que llega antes de guardarlo */
const RZ_W = [2, 3, 4, 5, 6, 7, 8], RZ_R = ["UAM", "UEM"], RZ_TO = ["UAM", "UEM", "split", "-"];
/* quién edita: administradores y usuarios con el permiso «Dashboard › Residencias: Editar» (dashboard.residencias = 2), que se da en Administración › Usuarios del SO */
const RZ_PERM = "dashboard.residencias";
function rzCanEdit(u) { if (bool(u.is_admin)) return true; let p = {}; try { p = JSON.parse(u.perms || "{}"); } catch (e) {} return +p[RZ_PERM] === 2; }
const rzInt = v => Math.max(0, Math.min(100000, Math.round(+v || 0)));
function rzClean(c) {
  c = c && typeof c === "object" ? c : {};
  const t = c.totals || {};
  const out = { weeks: {}, totals: { UAM: rzInt(t.UAM), UEM: rzInt(t.UEM) }, updated_at: c.updated_at || "", updated_by: c.updated_by || "" };
  RZ_W.forEach(w => {
    const x = (c.weeks || {})[w] || {}; const o = {};
    RZ_R.forEach(r => { const y = x[r] || {}; o[r] = { on: y.on !== false, blk: rzInt(y.blk) }; });
    [["MAX", "UAM"], ["ONE", "UEM"]].forEach(([m, def]) => { const y = x[m] || {}; o[m] = { to: RZ_TO.includes(y.to) ? y.to : def, n: rzInt(y.n) }; });
    out.weeks[w] = o;
  });
  return out;
}
const readJson = req => new Promise((resolve, reject) => {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return resolve(req.body);
  let n = 0; const ch = [];
  req.on("data", c => { n += c.length; if (n > 100000) reject(Object.assign(new Error("Demasiado grande"), { status: 413 })); else ch.push(c); });
  req.on("end", () => { if (!n) return resolve({}); try { resolve(JSON.parse(Buffer.concat(ch).toString("utf8"))); } catch (e) { reject(Object.assign(new Error("JSON no válido"), { status: 400 })); } });
  req.on("error", reject);
});

/* sesión del software operativo (campus_api la crea, la renueva y comprueba Zoho cada 30 min) */
/* estado de las sedes: lo cambia solo el administrador principal (CE_SUPERADMINS; si no está configurada, los administradores) */
const SE_V = ["abierta", "soldout", "cerrada", "proximamente"];
function seClean(m) { const o = {}; if (m && typeof m === "object") Object.keys(m).slice(0, 100).forEach(k => { if (/^[a-z0-9_-]{1,40}$/.test(k) && SE_V.includes(m[k])) o[k] = m[k]; }); return o; }
async function sessionOf(req, st) {
  const tok = cookies(req)[COOKIE]; if (!tok || tok.length < 40) return null;
  const s = await st.sessions.get(sha(tok)); if (!s) return null;
  const now = Date.now();
  if (now - s.last_seen > CFG.idleMin * 60000 || now - s.created_at > CFG.maxHours * 3600000) return null;
  const u = await st.users.byId(s.user_id);
  if (!u || !bool(u.active) || u.zoho_status === "inactive") return null;
  if (now - s.last_seen > 60000) { try { await st.sessions.update(s.id, { last_seen: now }); } catch (e) {} }
  /* capa ISL: el dashboard es de Campus Experience. Hace falta el departamento y haber pasado por la entrada a Campus
     (comprobación de Zoho CRM) en las últimas 12 horas; si no, se manda a Campus, que vuelve a comprobarlo. */
  let isl = null; try { const pj = JSON.parse(u.perms || "{}"); isl = pj && typeof pj._isl === "object" ? pj._isl : null; } catch (e) {}
  const sup = CFG.supers.length ? CFG.supers.includes(String(u.email || "").toLowerCase()) : bool(u.is_admin);
  const campus = sup || !isl || (Array.isArray(isl.depts) && isl.depts.includes("campus"));
  const zohoOk = now - (+s.zoho_checked_at || 0) < 12 * 3600000;
  return { u, sup, mustChange: bool(u.must_change), campusOk: campus && zohoOk };
}

async function handle(req, res) {
  const st = makeStore(req);
  Z.st = st;
  const url = new URL(req.url, "http://x");
  const p = url.pathname.replace(/^\/server\/dashboard_api/, "") || "/";
  const M = req.method;

  if (p === "/dashboard.js" && M === "GET") {
    const S = await sessionOf(req, st);
    if (!S) return send(res, 200, "location.replace(" + JSON.stringify(CFG.loginUrl) + ");document.documentElement.style.display=\"none\";", JS);
    if (S.mustChange) return send(res, 200, "location.replace(" + JSON.stringify(CFG.loginUrl + "?cambio=1") + ");document.documentElement.style.display=\"none\";", JS);
    if (!S.campusOk) return send(res, 200, "location.replace(" + JSON.stringify(CFG.campusUrl) + ");document.documentElement.style.display=\"none\";", JS);
    if (!zohoConfigured()) return send(res, 200, "window.CE_DATA=null;window.CE_DATA_ERR=" + safeJs("Falta configurar Zoho CRM en las variables de entorno de la función dashboard_api.") + ";", JS);
    try {
      const r = await dashGet(st, false);
      return send(res, 200, "window.CE_DATA=" + safeJs(r.data) + ";" + (r.stale ? "window.CE_DATA_WARN=" + safeJs(r.stale) + ";" : ""), JS);
    } catch (e) {
      console.error(e);
      return send(res, 200, "window.CE_DATA=null;window.CE_DATA_ERR=" + safeJs(e.status ? e.message : "Error interno") + ";", JS);
    }
  }

  if (p === "/api/dashboard/refresh" && M === "POST") {
    if (req.headers["x-ce"] !== "1") return fail(res, 403, "Petición no permitida");
    const o = req.headers.origin; if (o && CFG.origins.length && !CFG.origins.includes(o)) return fail(res, 403, "Origen no permitido");
    const S = await sessionOf(req, st); if (!S) return fail(res, 401, "Sesión caducada. Vuelve a entrar."); if (!S.campusOk) return fail(res, 403, "Entra en Campus Experience para ver el dashboard.");
    if (!zohoConfigured()) return fail(res, 503, "Falta configurar Zoho CRM en las variables de entorno de la función dashboard_api.");
    try {
      const r = await dashGet(st, true);
      try { await st.audit.add({ ts: new Date().toISOString(), user_id: S.u.id, email: S.u.email, action: "dashboard_actualizado", detail: null, ip: ipOf(req) }); } catch (e) {}
      return send(res, 200, { ok: true, ts: r.data.ts });
    } catch (e) { if (!e.status) console.error(e); return fail(res, e.status || 502, e.status ? e.message : "Error al leer Zoho CRM"); }
  }

  /* --- residencias (UAM y UEM): bloqueos y asignaciones; los editan los administradores y quien tenga el permiso «Dashboard › Residencias: Editar» --- */
  if (p === "/api/residencias" && (M === "GET" || M === "PUT")) {
    const S = await sessionOf(req, st); if (!S) return fail(res, 401, "Sesión caducada. Vuelve a entrar."); if (!S.campusOk) return fail(res, 403, "Entra en Campus Experience para ver el dashboard.");
    const raw = (await st.docs.list("resid")).cfg;
    const cfg = rzClean(raw || {});
    const canEdit = rzCanEdit(S.u);
    if (M === "GET") return send(res, 200, { cfg, canEdit });
    if (req.headers["x-ce"] !== "1") return fail(res, 403, "Petición no permitida");
    const o = req.headers.origin; if (o && CFG.origins.length && !CFG.origins.includes(o)) return fail(res, 403, "Origen no permitido");
    if (!canEdit) return fail(res, 403, "No tienes permiso para editar las residencias. Pídelo a un administrador (Administración › Usuarios › Dashboard › Residencias: Editar).");
    const b = await readJson(req);
    const n = rzClean(b.cfg || {});
    cfg.weeks = n.weeks; cfg.totals = n.totals;
    cfg.updated_at = new Date().toISOString(); cfg.updated_by = S.u.name || S.u.email || "";
    await st.docs.put("resid", "cfg", cfg, S.u.id);
    try { await st.audit.add({ ts: cfg.updated_at, user_id: S.u.id, email: S.u.email, action: "residencias_editadas", detail: "bloqueos y asignaciones", ip: ipOf(req) }); } catch (e) {}
    return send(res, 200, { ok: true, cfg });
  }

  /* --- estado de cada sede (nacionales e institucionales): lo ve todo el equipo y solo lo cambia el administrador principal --- */
  if (p === "/api/sedes-estado" && (M === "GET" || M === "PUT")) {
    const S = await sessionOf(req, st); if (!S) return fail(res, 401, "Sesión caducada. Vuelve a entrar."); if (!S.campusOk) return fail(res, 403, "Entra en Campus Experience para ver el dashboard.");
    const raw = (await st.docs.list("sedes_estado")).cfg || {};
    const cfg = { estados: seClean(raw.estados), updated_at: raw.updated_at || "", updated_by: raw.updated_by || "" };
    if (M === "GET") return send(res, 200, { cfg, canEdit: !!S.sup });
    if (req.headers["x-ce"] !== "1") return fail(res, 403, "Petición no permitida");
    const o = req.headers.origin; if (o && CFG.origins.length && !CFG.origins.includes(o)) return fail(res, 403, "Origen no permitido");
    if (!S.sup) return fail(res, 403, "Solo el administrador puede cambiar el estado de las sedes.");
    const b = await readJson(req);
    cfg.estados = seClean(b.estados);
    cfg.updated_at = new Date().toISOString(); cfg.updated_by = S.u.name || S.u.email || "";
    await st.docs.put("sedes_estado", "cfg", cfg, S.u.id);
    try { await st.audit.add({ ts: cfg.updated_at, user_id: S.u.id, email: S.u.email, action: "estado_sedes", detail: Object.keys(cfg.estados).map(k => k + "=" + cfg.estados[k]).join(", ").slice(0, 400), ip: ipOf(req) }); } catch (e) {}
    return send(res, 200, { ok: true, cfg });
  }

  return fail(res, 404, "No encontrado");
}

module.exports = (req, res) => {
  handle(req, res).catch(e => {
    if (!e.status) console.error(e);
    try { if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : "Error interno"); else res.end(); } catch (x) {}
  });
};
