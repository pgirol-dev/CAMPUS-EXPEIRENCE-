/* Software Operativo · Campus Experience — API en Zoho Catalyst (función Advanced I/O, Node.js)
   URL: /server/campus_api/...

   Capa ISL (empresa): el acceso con email y contraseña ya no depende de Zoho. Después del acceso,
   el inicio ISL muestra los departamentos de cada persona (Campus Experience y Travel Experience, con sus programas).
   Doble control para entrar en Campus Experience:
     1) Usuario ACTIVO del Zoho CRM de ISL (al entrar en Campus y cada 30 min de uso).
     2) Accesos por apartado y subapartado que da el administrador (sin acceso / ver / editar).
   Las contraseñas las gestiona este software (scrypt con sal) y se guardan en el Data Store.
*/
"use strict";
const crypto = require("crypto");
const SEEDED = new Set(); /* volcados de Excel ya revisados en esta instancia */

const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
const CFG = {
  idleMin: +env("SESSION_IDLE_MIN", 480),
  maxHours: +env("SESSION_MAX_HOURS", 72),
  zohoRecheckMin: +env("ZOHO_RECHECK_MIN", 30),
  zohoGraceHours: +env("ZOHO_GRACE_HOURS", 12),
  setupKey: env("CE_SETUP_KEY", ""),
  origins: env("CE_ALLOWED_ORIGINS", "").split(",").map(s => s.trim()).filter(Boolean),
  loginUrl: env("CE_LOGIN_URL", "/app/login.html"),
  homeUrl: env("CE_HOME_URL", "/app/inicio.html"),
  islDomain: env("CE_ISL_DOMAIN", "islagency.com").toLowerCase(),
  supers: env("CE_SUPERADMINS", "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean),
  zoho: {
    clientId: env("ZOHO_CLIENT_ID", ""), clientSecret: env("ZOHO_CLIENT_SECRET", ""), refreshToken: env("ZOHO_REFRESH_TOKEN", ""),
    accountsUrl: env("ZOHO_ACCOUNTS_URL", "https://accounts.zoho.eu").replace(/\/$/, ""),
    apiUrl: env("ZOHO_API_URL", "https://www.zohoapis.eu").replace(/\/$/, ""),
  },
};
const makeStore = require(env("CE_STORE_MODULE", "./store.js"));
const makeProtect = require("./protect.js");

/* ---------- catálogo de permisos ---------- */
const CATALOG = [
  { k: "registros", b: "Registros", l: "Registros", subs: [["madrid", "Madrid (semanas)"], ["campus", "Nacionales e institucionales"], ["todos", "Todos los registros"], ["errores", "Errores (ver; editar = marcar «Revisado»)"]] },
  { k: "horarios", b: "Operativa", l: "Horarios", subs: [["semanas", "Horarios de las semanas"], ["campus", "Nacionales"], ["simulador", "Simulador"]] },
  { k: "equipos", b: "Operativa", l: "Equipos", subs: [["madrid", "Madrid (semanas)"], ["campus", "Nacionales e institucionales"]] },
  { k: "buses", b: "Operativa", l: "Buses", subs: [["madrid", "Madrid (semanas)"]] },
  { k: "incidencias", b: "Operativa", l: "Incidencias", subs: [["general", "Incidencias"]] },
  /* Listas para el staff y el equipo operativo (Operativa › Listas); de momento, Etiquetas › Acreditaciones */
  { k: "listas", b: "Operativa", l: "Listas", subs: [["etiquetas", "Etiquetas"]] },
  { k: "contabilidad", b: "Administración", l: "Conciliación, Facturación, Tesorería y Proveedores", subs: [["pagos", "Conciliación · Pagos"], ["devoluciones", "Conciliación · Devoluciones"], ["cancelaciones", "Conciliación · Cancelaciones"], ["agentes", "Conciliación · Agentes"], ["facturas", "Facturación"], ["ingresos", "Tesorería"], ["proveedores", "Proveedores"]] },
  /* Contabilidad general (todas las temporadas): cierre económico por sede */
  { k: "contgen", b: "Contabilidad", l: "Contabilidad", subs: [["madrid", "Madrid"], ["nacionales", "Nacionales"], ["institucionales", "Institucionales"]] },
  { k: "atencion", b: "Atención al público", l: "Atención al público", subs: [["bbdd", "Base de datos"], ["limpieza", "Limpieza"], ["estadisticas", "Estadísticas"]] },
  { k: "logistica", b: "Logística", l: "Logística", subs: [["necesidades", "Necesidades"], ["inventario", "Inventario"], ["entradas", "Entradas"], ["preparacion", "Preparación"], ["envios", "Envíos a sedes"], ["peticiones", "Peticiones (responsables de sede)"], ["configuracion", "Configuración"]] },
  { k: "marketing", b: "Marketing", l: "Marketing", subs: [["general", "Marketing"]] },
  { k: "rrhh", b: "Recursos Humanos", l: "Recursos Humanos", subs: [["trabajadores", "Base de datos de trabajadores"]] },
  // Dashboard › Residencias: todos los usuarios ven el dashboard; «Editar» permite cambiar bloqueos y asignaciones (lo comprueba dashboard_api). No quitar.
  { k: "dashboard", b: "Dashboard", l: "Residencias", subs: [["residencias", "Bloqueos y asignaciones de residencias"]] },
];
const PERM_KEYS = CATALOG.flatMap(a => a.subs.map(s => a.k + "." + s[0]));
const cleanPerms = p => { const o = {}; if (p && typeof p === "object") for (const k of PERM_KEYS) { const v = +p[k]; if (v === 1 || v === 2) o[k] = v; } return o; };
const hydrate = u => { if (!u) return null; let p = {}; try { p = JSON.parse(u.perms || "{}"); } catch (e) {} u.permsObj = cleanPerms(p); u.islObj = p && typeof p._isl === "object" ? p._isl : null; return u; };
/* ---------- capa ISL: departamentos de la empresa ----------
   Se guardan dentro de la columna perms (clave «_isl») para no cambiar las tablas.
   Sin «_isl», la persona tiene acceso a Campus Experience (así entran los usuarios que ya existían). */
/* departamentos ISL: Campus Experience y Travel Experience. Travel agrupa sus programas por zona (Madrid: LaLiga Select y FF Madrid; Barcelona: BSE y Tournaments;
   Internacional: UK Experience y FC Bayern); de momento el acceso es al departamento entero. Los accesos antiguos a LaLiga Select («lls») o FF Madrid («ff») cuentan como Travel. */
const DEPTS = [{ k: "campus", n: "Campus Experience", live: true }, { k: "travel", n: "Travel Experience", live: true }];
const DEPT_OLD = { lls: "travel", ff: "travel" };
const deptKeys = d => [...new Set((Array.isArray(d) ? d : []).map(k => DEPT_OLD[k] || k))].filter(k => DEPTS.some(x => x.k === k));
/* superadministradores: emails de CE_SUPERADMINS; si no se configura, los administradores del software */
const isSuper = u => CFG.supers.length ? CFG.supers.includes(String(u.email || "").toLowerCase()) : !!u.is_admin;
const deptsOf = u => isSuper(u) ? DEPTS.map(d => d.k) : (u.islObj && Array.isArray(u.islObj.depts) ? deptKeys(u.islObj.depts) : ["campus"]);
const permsJson = (perms, u) => JSON.stringify(Object.assign(cleanPerms(perms), u && u.islObj ? { _isl: u.islObj } : {}));
const lvl = (u, key) => (u.is_admin ? 2 : (u.permsObj[key] || 0));
const anyOf = (u, a, min = 1) => u.is_admin || PERM_KEYS.some(k => k.startsWith(a + ".") && (u.permsObj[k] || 0) >= min);
const COLS = {
  ops:   { read: u => anyOf(u, "registros"), write: u => anyOf(u, "registros", 2) },
  teams: { read: u => anyOf(u, "equipos") || anyOf(u, "horarios") || anyOf(u, "listas"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "equipos.campus" : "equipos.madrid") >= 2 },
  /* ratios de Equipos (jugadores por equipo de cada modalidad) */
  eqcfg: { read: u => anyOf(u, "equipos") || anyOf(u, "horarios"), write: u => lvl(u, "equipos.madrid") >= 2 || lvl(u, "equipos.campus") >= 2 },
  /* configuración de Listas › Etiquetas (campos, orden, títulos y tamaño de las acreditaciones) */
  lstcfg: { read: u => anyOf(u, "listas"), write: u => lvl(u, "listas.etiquetas") >= 2 },
  /* Registros › Errores: marcas «Revisado: es correcto» (solo quien tiene registros.errores en editar: Pau y Carla) y recuento para el dashboard */
  errrev: { read: u => lvl(u, "registros.errores") >= 1, write: u => lvl(u, "registros.errores") >= 2 },
  errsum: { read: u => anyOf(u, "registros"), write: u => anyOf(u, "registros") },
  reqs:  { read: u => anyOf(u, "equipos"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "equipos.campus" : "equipos.madrid") >= 2 },
  hor:   { read: u => anyOf(u, "horarios"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "horarios.campus" : "horarios.semanas") >= 2 },
  hweek: { read: u => anyOf(u, "horarios"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "horarios.campus" : "horarios.semanas") >= 2 },
  happr: { read: u => anyOf(u, "horarios"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "horarios.campus" : "horarios.semanas") >= 2 },
  hbus:  { read: u => anyOf(u, "horarios"), write: (u, id) => lvl(u, String(id).startsWith("c-") ? "horarios.campus" : "horarios.semanas") >= 2 },
  inc:   { read: u => lvl(u, "incidencias.general") >= 1 || lvl(u, "atencion.estadisticas") >= 1 || lvl(u, "atencion.limpieza") >= 1, write: u => lvl(u, "incidencias.general") >= 2 },
  ing:   { read: u => lvl(u, "contabilidad.ingresos") >= 1, write: u => lvl(u, "contabilidad.ingresos") >= 2 },
  ingmv: { read: u => lvl(u, "contabilidad.ingresos") >= 1, write: u => lvl(u, "contabilidad.ingresos") >= 2 },
  dev:   { read: u => lvl(u, "contabilidad.devoluciones") >= 1, write: u => lvl(u, "contabilidad.devoluciones") >= 2 },
  /* atención al público: historial de contactos (uno por persona) */
  attc:  { read: u => anyOf(u, "atencion"), write: u => lvl(u, "atencion.bbdd") >= 2 || lvl(u, "atencion.limpieza") >= 2 },
  /* atención al público: quién está conectado en Base de datos y Limpieza (un documento por persona, «u<id>»; cada uno solo escribe el suyo) */
  presence: { read: u => anyOf(u, "atencion"), write: (u, id) => anyOf(u, "atencion") && String(id) === "u" + u.id },
  /* contabilidad › facturas: errores de facturación marcados a mano (uno por inscripción, con quién y por qué) y estado de facturación de cada inscripción para Limpieza (sin facturas) */
  inverr: { read: u => lvl(u, "contabilidad.facturas") >= 1 || lvl(u, "atencion.limpieza") >= 1, write: u => lvl(u, "contabilidad.facturas") >= 2 },
  /* pagos de test marcados a mano en Facturación (no cuentan para cuadrar) */
  invtest: { read: u => lvl(u, "contabilidad.facturas") >= 1, write: u => lvl(u, "contabilidad.facturas") >= 2 },
  /* conversación de cada error de facturación entre Contabilidad y Atención al público (un documento por inscripción) */
  invrsp: { read: u => lvl(u, "contabilidad.facturas") >= 1 || lvl(u, "atencion.limpieza") >= 1, write: u => lvl(u, "atencion.limpieza") >= 2 || lvl(u, "contabilidad.facturas") >= 2 },
  invst:  { read: u => anyOf(u, "contabilidad") || lvl(u, "atencion.limpieza") >= 1, write: u => anyOf(u, "contabilidad") },
  /* contabilidad › agentes: comisión aplicada (marca) y liquidaciones de cada agencia */
  agent: { read: u => lvl(u, "contabilidad.agentes") >= 1, write: u => lvl(u, "contabilidad.agentes") >= 2 },
  agliq: { read: u => lvl(u, "contabilidad.agentes") >= 1, write: u => lvl(u, "contabilidad.agentes") >= 2 },
  /* contabilidad general › Madrid: configuración (canon, mínimos, IVA), liquidaciones FRM, gastos FRM y cobros directos de ST */
  contmad: { read: u => lvl(u, "contgen.madrid") >= 1, write: u => lvl(u, "contgen.madrid") >= 2 },
  /* contabilidad general › Nacionales: configuración por sede (canon fijo, quién cobra) y liquidaciones FRM */
  contnac: { read: u => lvl(u, "contgen.nacionales") >= 1, write: u => lvl(u, "contgen.nacionales") >= 2 },
  hsim:  { read: u => lvl(u, "horarios.simulador") >= 1, write: u => lvl(u, "horarios.simulador") >= 2 },
  hsimd: { read: u => lvl(u, "horarios.simulador") >= 1, write: u => lvl(u, "horarios.simulador") >= 2 },
  /* logística: configuración, artículos (con su inventario inicial) y movimientos de stock */
  lgcfg: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.configuracion") >= 2 || lvl(u, "logistica.envios") >= 2 || lvl(u, "logistica.entradas") >= 2 },
  lgart: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.inventario") >= 2 || lvl(u, "logistica.entradas") >= 2 || lvl(u, "logistica.configuracion") >= 2 },
  /* productos y kits: los crean y cambian quienes editan Inventario o Configuración */
  lgprod: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.configuracion") >= 2 || lvl(u, "logistica.inventario") >= 2 },
  /* partidas de Ropa y Medias (cada compra o devolución de un producto, con sus tallas, estado de serigrafía y coste) y montajes de kits */
  lgpart: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.inventario") >= 2 || lvl(u, "logistica.entradas") >= 2 || lvl(u, "logistica.configuracion") >= 2 },
  lgkpart: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.inventario") >= 2 || lvl(u, "logistica.configuracion") >= 2 },
  lgmov: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.inventario") >= 2 || lvl(u, "logistica.entradas") >= 2 || lvl(u, "logistica.envios") >= 2 },
  /* peticiones de las sedes (las crean los responsables de sede; responde almacén, con Envíos), envíos a sedes y preparación */
  lgpet: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.peticiones") >= 2 || lvl(u, "logistica.envios") >= 2 },
  lgenv: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.envios") >= 2 },
  lgprep: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.preparacion") >= 2 },
  /* entradas: pedidos a proveedor (recibir crea movimientos y, si hace falta, artículos nuevos) */
  lgped: { read: u => anyOf(u, "logistica"), write: u => lvl(u, "logistica.entradas") >= 2 },
};
const canZoho = u => ["registros", "equipos", "horarios", "buses", "contabilidad", "contgen", "incidencias", "atencion", "logistica"].some(a => anyOf(u, a));
const DOC_ID = /^[A-Za-z0-9_.:|\-]{1,200}$/;
const EMAIL = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

/* ---------- contraseñas ---------- */
const SC = { N: 32768, r: 8, p: 1, len: 64, maxmem: 96 * 1024 * 1024 };
const hashPw = pw => new Promise((res, rej) => { const salt = crypto.randomBytes(16); crypto.scrypt(pw, salt, SC.len, { N: SC.N, r: SC.r, p: SC.p, maxmem: SC.maxmem }, (e, k) => e ? rej(e) : res(["scrypt", SC.N, SC.r, SC.p, salt.toString("base64"), k.toString("base64")].join("$"))); });
const checkPw = (pw, stored) => new Promise(res => {
  const parts = String(stored || "").split("$"); if (parts.length !== 6 || parts[0] !== "scrypt") return res(false);
  const [, N, r, p, salt, hash] = parts; const want = Buffer.from(hash, "base64");
  crypto.scrypt(pw, Buffer.from(salt, "base64"), want.length, { N: +N, r: +r, p: +p, maxmem: SC.maxmem }, (e, k) => res(!e && crypto.timingSafeEqual(k, want)));
});
let DUMMY = null; const dummyHash = async () => DUMMY || (DUMMY = await hashPw(crypto.randomBytes(12).toString("hex")));
const pwProblem = pw => {
  if (typeof pw !== "string" || pw.length < 10) return "La contraseña debe tener al menos 10 caracteres.";
  if (pw.length > 200) return "La contraseña es demasiado larga.";
  if (!/[A-Za-zÀ-ÿ]/.test(pw) || !/[0-9]/.test(pw)) return "La contraseña debe incluir letras y números.";
  return null;
};

/* ---------- Zoho CRM (solo lectura) ---------- */
const Z = { token: null, exp: 0, cache: new Map(), users: null, usersAt: 0 };
let MOCK = null; if (env("ZOHO_MOCK_FILE", "")) MOCK = JSON.parse(require("fs").readFileSync(env("ZOHO_MOCK_FILE"), "utf8")); // SOLO pruebas locales
const zohoConfigured = () => !!MOCK || !!(CFG.zoho.clientId && CFG.zoho.clientSecret && CFG.zoho.refreshToken);
/* token de acceso de Zoho: uno compartido por todas las instancias de la función.
   Zoho bloquea durante un rato si se piden demasiados tokens seguidos, así que:
   1) una sola petición a la vez dentro de la instancia; 2) se guarda en el Data Store (CEMeta) y lo reutilizan las demás;
   3) si Zoho lo rechaza, se espera 2 minutos antes de volver a pedirlo. */
const ZT = { inflight: null, failAt: 0, failMsg: "" };
/* huella del refresh token: si se cambia en las variables de entorno, el token guardado del anterior deja de valer */
const zohoRt = () => crypto.createHash("sha256").update(String(CFG.zoho.refreshToken || "")).digest("hex").slice(0, 12);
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
async function zohoFetch(pathname, init = {}) {
  const t = await zohoToken();
  const r = await fetch(CFG.zoho.apiUrl + pathname, Object.assign({}, init, { headers: Object.assign({ Authorization: "Zoho-oauthtoken " + t }, init.headers || {}), signal: AbortSignal.timeout(30000) }));
  if (r.status === 204) return { status: 204, json: null };
  return { status: r.status, json: await r.json().catch(() => null) };
}
async function zohoCoql(q) {
  if (MOCK) { const m = /limit (\d+), (\d+)/i.exec(q); const o = m ? +m[1] : 0, n = m ? +m[2] : 100; const src = q.includes("Personas_Autorizadas") ? (MOCK.auth || []) : q.includes("Campus_y_servicios") ? (MOCK.weeks || []) : (MOCK.deals || []); return { data: src.slice(o, o + n), info: { more_records: o + n < src.length } }; }
  const { status, json } = await zohoFetch("/crm/v8/coql", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ select_query: q }) });
  if (status === 204) return { data: [], info: { count: 0, more_records: false } };
  if (status >= 400) { const col = json && json.details && json.details.column_name; throw Object.assign(new Error(((json && (json.message || json.code)) || "Error de Zoho " + status) + (col ? " [campo: " + col + "]" : "")), { status: 502, column: col || null }); }
  return json;
}

/* ---------- Recursos Humanos: base de datos de trabajadores (Zoho CRM, solo lectura) ----------
   Los datos sensibles (DNI, nº de Seguridad Social, fecha de nacimiento, domicilio, salud) NO salen del CRM: no se piden nunca.
   Del IBAN solo sale del servidor «•••• 1234» (los 4 últimos), para comprobar que es el correcto.
   Las consultas libres al CRM (/api/zoho/coql) no pueden leer Trabajadores, Llamamientos ni Documentos del trabajador. */
const RRHH_MODS = /\bfrom\s+(trabajadores|llamamientos|documentos_del_trabajador)\b/i;
const RRHH_F = ["Name","Apellidos","Email","Tel_fono","Municipio","Ciudad_Provincia","Pa_s","Nacionalidad","Nivel_de_estudios","Titulaci_n_espec_fica","Nivel_de_ingl_s",
  "Talla_de_camiseta","Talla_de_pantal_n","Talla_de_pie","Estado_del_contrato","Tipo_de_contrato","Categor_a_o_posici_n","Fecha_de_antig_edad","Identificador","D_as_trabajados","Vacaciones_devengadas",
  "Cese_ltimo_llamamiento","ltimo_evento","Carpeta_WorkDrive","Foto_DNI_por_delante","Foto_DNI_por_detr_s","CV","Cert_delitos_sexuales","Cad_delitos_sexuales","Contrato_base","Llamamientos_y_altas_SS",
  "Cert_empresa_y_finiquito","N_minas","Manual_de_PRL","Protocolo_acoso","Protocolo_infancia","Bolet_n_informaci_n_PRL","Bolet_n_formaci_n_PRL","Cuestionario_PRL","Certificado_PRL","Cad_certificado_PRL",
  "Certificado_m_dico","Cad_certificado_m_dico","Bolet_n_EPIs","Cad_bolet_n_EPIs","C_digo_de_conducta","LOPD_confidencialidad","LOPD_im_genes","Recib_protocolo_acoso"];
const RRHH = { at: 0, v: null };
async function rrhhAll(q) { let out = [], off = 0; for (let i = 0; i < 10; i++) { const j = await zohoCoql(q + " limit " + off + ", 2000"); const d = (j && j.data) || []; out = out.concat(d); if (!(j && j.info && j.info.more_records)) break; off += 2000; } return out; }
async function rrhhLoad(force) {
  if (!force && RRHH.v && Date.now() - RRHH.at < 60000) return RRHH.v;
  const [w, ib, docs, calls] = await Promise.all([
    rrhhAll("select " + RRHH_F.join(", ") + " from Trabajadores where id is not null"),
    rrhhAll("select IBAN from Trabajadores where id is not null"),
    rrhhAll("select Trabajador, Nombre_del_documento, Tipo_de_documento, Carpeta, Fecha_de_expedici_n, Fecha_de_caducidad, Estado_de_firma, Estado_de_revisi_n, Archivo_WorkDrive from Documentos_del_trabajador where id is not null"),
    rrhhAll("select Trabajador, Nombre_del_Llamamiento, Evento, Proyecto, Fecha_de_alta, Fecha_de_cese, Tipo_de_jornada, Horario, D_as_trabajados, Estado from LLamamientos where id is not null")]);
  const last4 = {}; ib.forEach(r => { const s = String(r.IBAN || "").replace(/\s+/g, ""); if (s.length >= 4) last4[r.id] = s.slice(-4); });
  const v = { workers: w.map(r => Object.assign({}, r, { iban4: last4[r.id] || "" })), docs, calls, at: new Date().toISOString() };
  RRHH.v = v; RRHH.at = Date.now(); return v;
}
async function zohoActiveUsers(force) {
  if (!force && Z.users && Date.now() - Z.usersAt < 5 * 60000) return Z.users;
  let list = [];
  if (MOCK) list = MOCK.users || [];
  else for (let page = 1; page <= 20; page++) {
    const { status, json } = await zohoFetch("/crm/v6/users?type=ActiveConfirmedUsers&per_page=200&page=" + page);
    if (status === 204 || !json) break;
    if (status >= 400) throw Object.assign(new Error("Zoho no devolvió los usuarios (" + status + ")"), { status: 502 });
    list.push(...(json.users || [])); if (!json.info || !json.info.more_records) break;
  }
  Z.users = list.filter(u => u.status === "active" && u.confirm !== false && u.email).map(u => ({ id: String(u.id), name: u.full_name || [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email, email: String(u.email).toLowerCase(), role: (u.role && u.role.name) || "", profile: (u.profile && u.profile.name) || "" }));
  Z.usersAt = Date.now(); return Z.users;
}
async function zohoStatusOf(zohoId) {
  try {
    if (MOCK) { const u = (MOCK.users || []).find(x => String(x.id) === String(zohoId)); return u && u.status === "active" && u.confirm !== false ? "active" : "inactive"; }
    const { status, json } = await zohoFetch("/crm/v6/users/" + encodeURIComponent(zohoId));
    if (status === 204 || status === 404) return "inactive";
    if (status >= 500 || !json) return "unknown";
    if (status >= 400) return json && json.code === "INVALID_DATA" ? "inactive" : "unknown";
    const u = (json.users || [])[0]; return u && u.status === "active" && u.confirm !== false ? "active" : "inactive";
  } catch (e) { return "unknown"; }
}

/* Zoho Books: listado de facturas de una serie (solo lectura) */
const BOOKS = { org: env("ZOHO_BOOKS_ORG", "20110950454"), orgAnd: env("ZOHO_BOOKS_ORG_AND", ""), url: env("ZOHO_BOOKS_URL", "https://www.zohoapis.eu/books/v3").replace(/\/$/, "") };
/* organizaciones de Books permitidas: RMF (Madrid y nacionales) y, si está configurada, Andorra */
const booksOrg = o => { o = String(o || BOOKS.org); return o === BOOKS.org || (BOOKS.orgAnd && o === BOOKS.orgAnd) ? o : null; };
/* Zoho Desk (solo lectura): tickets para las estadísticas de atención al público.
   El token de Zoho necesita el permiso Desk.tickets.READ (ver CATALYST.md). */
const DESK = { org: env("ZOHO_DESK_ORG", "20109649402"), url: env("ZOHO_DESK_URL", "https://desk.zoho.eu/api/v1").replace(/\/$/, "") };
async function deskTickets(from, limit) {
  if (MOCK) return { data: (MOCK.tickets || []).slice(from, from + limit) };
  const t = await zohoToken();
  const r = await fetch(DESK.url + "/tickets?from=" + from + "&limit=" + limit + "&sortBy=createdTime", { headers: { Authorization: "Zoho-oauthtoken " + t, orgId: DESK.org }, signal: AbortSignal.timeout(30000) });
  if (r.status === 204) return { data: [] };
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error((j && (j.message || j.errorCode)) || "Error de Zoho Desk " + r.status), { status: 502 });
  return { data: j.data || [] };
}
async function booksGet(path) {
  const t = await zohoToken();
  const r = await fetch(BOOKS.url + path, { headers: { Authorization: "Zoho-oauthtoken " + t }, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error((j && j.message) || "Error de Zoho Books " + r.status), { status: 502 });
  return j;
}
/* notas de crédito (rectificativas): el listado no trae la factura de origen; se completa con el detalle (en memoria) */
const CN_MEM = new Map();
async function booksCreditNotes(org, page, from) {
  if (MOCK) { const pages = (MOCK.creditnotes || {})[org] || []; return pages[page - 1] || { creditnotes: [], page_context: { has_more_page: false } }; }
  const j = await booksGet("/creditnotes?organization_id=" + encodeURIComponent(org) + "&per_page=200&page=" + page + (from ? "&date_start=" + from : "") + "&sort_column=date&sort_order=D");
  const list = j.creditnotes || [];
  for (const c of list) {
    const k = org + ":" + c.creditnote_id + ":" + (c.last_modified_time || "");
    let x = CN_MEM.get(k);
    if (!x) {
      try { const d = (await booksGet("/creditnotes/" + encodeURIComponent(c.creditnote_id) + "?organization_id=" + encodeURIComponent(org))).creditnote || {};
        x = { invoice_id: d.invoice_id || "", invoice_number: d.invoice_number || "", email: d.email || (d.contact_persons_details && d.contact_persons_details[0] && d.contact_persons_details[0].email) || "",
          applied: (d.invoices || []).map(i => ({ invoice_id: i.invoice_id, invoice_number: i.invoice_number, amount: i.amount_applied })), refunds: (d.creditnote_refunds || []).map(r => ({ date: r.date, amount: r.amount })) };
        CN_MEM.set(k, x); if (CN_MEM.size > 3000) CN_MEM.delete(CN_MEM.keys().next().value);
      } catch (e) { x = null; }
    }
    if (x) Object.assign(c, x);
  }
  return j;
}
async function booksInvoices(prefix, page, mode, org) {
  org = org || BOOKS.org;
  if (MOCK) { const pages = org === BOOKS.org ? (MOCK.invoices || []) : ((MOCK.invoicesByOrg || {})[org] || []); return pages[page - 1] || { invoices: [], page_context: { has_more_page: false } }; }
  const t = await zohoToken();
  const u = BOOKS.url + "/invoices?organization_id=" + encodeURIComponent(org) + "&invoice_number_" + (mode === "contains" ? "contains" : "startswith") + "=" + encodeURIComponent(prefix) + "&per_page=200&page=" + page;
  const r = await fetch(u, { headers: { Authorization: "Zoho-oauthtoken " + t }, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error((j && j.message) || "Error de Zoho Books " + r.status), { status: 502 });
  return j;
}
/* ---------- utilidades HTTP ---------- */
const SEC = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Cache-Control": "no-store" };
const send = (res, code, body, headers = {}) => {
  const isObj = body !== null && typeof body === "object";
  res.writeHead(code, Object.assign({}, SEC, isObj ? { "Content-Type": "application/json; charset=utf-8" } : {}, headers));
  res.end(isObj ? JSON.stringify(body) : body);
};
const fail = (res, code, msg) => send(res, code, { error: msg });
const ipOf = req => String(req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "").split(",")[0].trim();
const readBody = (req, max = 4 * 1024 * 1024) => new Promise((resolve, reject) => {
  if (req.body !== undefined && req.body !== null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return resolve(req.body);
  let n = 0; const chunks = [];
  req.on("data", c => { n += c.length; if (n > max) { reject(Object.assign(new Error("Demasiado grande"), { status: 413 })); } else chunks.push(c); });
  req.on("end", () => { if (!n) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch (e) { reject(Object.assign(new Error("JSON no válido"), { status: 400 })); } });
  req.on("error", reject);
});
const cookies = req => Object.fromEntries(String(req.headers.cookie || "").split(";").map(s => s.trim().split("=")).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
const LOCAL = env("CE_LOCAL_TEST", "") === "1";
const COOKIE = LOCAL ? "ce_sess" : "__Host-ce_sess";
const setCookie = (res, val, maxAge) => res.setHeader("Set-Cookie", COOKIE + "=" + val + "; Path=/; HttpOnly; SameSite=Strict" + (LOCAL ? "" : "; Secure") + (maxAge != null ? "; Max-Age=" + maxAge : ""));
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const nowISO = () => new Date().toISOString();

/* ---------- respuesta pública ---------- */
const pubUser = u => ({ id: u.id, email: u.email, name: u.name, zohoRole: u.zoho_role || "", zohoProfile: u.zoho_profile || "", admin: u.is_admin, active: u.active, perms: u.permsObj, mustChange: u.must_change, lastLogin: u.last_login, createdAt: u.created_at, zohoStatus: u.zoho_status || "", zohoOkAt: u.zoho_ok_at ? new Date(u.zoho_ok_at).toISOString() : null });
const aclFor = u => ({ id: "u" + u.id, name: u.name, email: u.email, admin: u.is_admin, perms: u.is_admin ? Object.fromEntries(PERM_KEYS.map(k => [k, 2])) : u.permsObj, mustChange: u.must_change, catalog: CATALOG });

/* ---------- la petición ---------- */
/* memoria de la instancia: evita leer el Data Store en cada petición (el plan cobra por lectura).
   Sesión y usuario se guardan 2 minutos; los avisos de cambios, 20 segundos. Cualquier cambio de usuario o sesión los borra. */
const MEM = { sess: new Map(), changes: null, changesAt: 0 };
const SESS_TTL = 2 * 60000, CHANGES_TTL = 20000;
const forget = pred => { for (const [k, v] of MEM.sess) if (pred(v)) MEM.sess.delete(k); };
function withMemory(st) {
  const uu = st.users.update, ur = st.users.remove, sr = st.sessions.remove, sru = st.sessions.removeByUser, mset = st.meta.set;
  st.users.update = async (id, f) => { forget(v => String(v.u.id) === String(id)); return uu(id, f); };
  st.users.remove = async id => { forget(v => String(v.u.id) === String(id)); return ur(id); };
  st.sessions.remove = async id => { forget(v => String(v.s.id) === String(id)); return sr(id); };
  st.sessions.removeByUser = async (uid, except) => { forget(v => String(v.u.id) === String(uid) && v.th !== except); return sru(uid, except); };
  st.meta.set = async (k, v) => { if (k === "changes") { MEM.changes = { v: String(v) }; MEM.changesAt = Date.now(); } return mset(k, v); };
  const mget = st.meta.get;
  st.meta.get = async k => { if (k === "changes" && MEM.changes && Date.now() - MEM.changesAt < CHANGES_TTL) return MEM.changes; const r = await mget(k); if (k === "changes") { MEM.changes = r; MEM.changesAt = Date.now(); } return r; };
  return st;
}
async function handle(req, res) {
  const st = withMemory(makeStore(req));
  Z.st = st;
  const url = new URL(req.url, "http://x");
  let p = url.pathname.replace(/^\/server\/campus_api/, "") || "/";
  const M = req.method, ip = ipOf(req);
  const audit = (u, action, detail) => st.audit.add({ ts: nowISO(), user_id: u ? u.id : null, email: u ? u.email : null, action, detail: detail ? String(detail).slice(0, 500) : null, ip });

  /* reglas de Zoho y sesión */
  const markZoho = async (u, s) => { if (s === "active") await st.users.update(u.id, { zoho_ok_at: Date.now(), zoho_status: "active" }); else if (s === "inactive") await st.users.update(u.id, { zoho_status: "inactive" }); };
  const zohoGate = async u => {
    const s = await zohoStatusOf(u.zoho_id); await markZoho(u, s);
    if (s === "active") return { ok: true };
    if (s === "inactive") return { ok: false, msg: "Tu usuario de Zoho CRM no está activo. Habla con el administrador." };
    return u.zoho_ok_at && Date.now() - u.zoho_ok_at < CFG.zohoGraceHours * 3600000 ? { ok: true, degraded: true } : { ok: false, msg: "No se ha podido comprobar tu usuario en Zoho CRM. Inténtalo en unos minutos." };
  };
  const sessionOf = async () => {
    const tok = cookies(req)[COOKIE]; if (!tok || tok.length < 40) return null;
    const th = sha(tok); const now = Date.now();
    const hit = MEM.sess.get(th); let s, u;
    if (hit && now - hit.t < SESS_TTL) { s = hit.s; u = hit.u; }
    else {
      s = await st.sessions.get(th); if (!s) { MEM.sess.delete(th); return null; }
      u = hydrate(await st.users.byId(s.user_id)); if (!u || !u.active) { await st.sessions.remove(s.id); return null; }
      MEM.sess.set(th, { s, u, th, t: now }); if (MEM.sess.size > 500) MEM.sess.delete(MEM.sess.keys().next().value);
    }
    if (now - s.last_seen > CFG.idleMin * 60000 || now - s.created_at > CFG.maxHours * 3600000) { await st.sessions.remove(s.id); return null; }
    if (now - s.last_seen > 10 * 60000) { await st.sessions.update(s.id, { last_seen: now }); s.last_seen = now; }
    if (Math.random() < 0.02) st.sessions.gc(now - CFG.idleMin * 60000, now - CFG.maxHours * 3600000).catch(() => {});
    return { u, th, sid: s.id, s };
  };
  /* entrada a Campus Experience: tener el departamento y estar activo en Zoho CRM (se vuelve a comprobar cada 30 min) */
  const campusGate = async S => {
    const u = S.u;
    if (!deptsOf(u).includes("campus")) return { ok: false, msg: "No tienes acceso a Campus Experience. Habla con el administrador." };
    const now = Date.now();
    if (now - (S.s.zoho_checked_at || 0) <= CFG.zohoRecheckMin * 60000) return { ok: true };
    if (!zohoConfigured()) return { ok: false, msg: "El servidor no tiene configurada la conexión con Zoho CRM." };
    /* usuario dado de alta solo en ISL: se busca su cuenta de Zoho por email y, si existe y está activa, se enlaza */
    if (String(u.zoho_id || "").startsWith("isl:")) {
      const list = await zohoActiveUsers(false).catch(() => null);
      const z = list && list.find(x => x.email === String(u.email).toLowerCase());
      if (!z) return { ok: false, msg: list ? "No tienes cuenta de Zoho CRM. Para entrar en Campus Experience hace falta. Habla con el administrador." : "No se ha podido comprobar tu usuario en Zoho CRM. Inténtalo en unos minutos." };
      if (await st.users.byZoho(z.id)) return { ok: false, msg: "Tu cuenta de Zoho CRM ya está enlazada a otro usuario. Habla con el administrador." };
      await st.users.update(u.id, { zoho_id: z.id, zoho_role: z.role, zoho_profile: z.profile }); u.zoho_id = z.id; await audit(u, "zoho_enlazado", z.email);
    }
    const g = await zohoGate(u);
    if (!g.ok) { await st.sessions.update(S.s.id, { zoho_checked_at: 0 }); S.s.zoho_checked_at = 0; await audit(u, "campus_denegado_zoho", g.msg); return g; }
    await st.sessions.update(S.s.id, { zoho_checked_at: now }); S.s.zoho_checked_at = now;
    return g;
  };
  /* intentos fallidos: 5 por usuario y 20 por IP en 15 min */
  const failsOf = async k => { const r = await st.meta.get("fail:" + k); let a = []; try { a = JSON.parse(r ? r.v : "[]"); } catch (e) {} return a.filter(t => Date.now() - t < 15 * 60000); };
  const addFail = async k => { const a = await failsOf(k); a.push(Date.now()); await st.meta.set("fail:" + k, JSON.stringify(a.slice(-25))); };
  /* cambios por colección, para avisar a quien tiene la app abierta */
  const P = makeProtect({ get: (c, i) => st.docs.get(c, i), put: (c, i, d, b) => st.docs.put(c, i, d, b), remove: (c, i) => st.docs.remove(c, i), list: c => st.docs.list(c),
    metaGet: async k => { const r = await st.meta.get(k); return r ? r.v : null; }, metaSet: (k, v) => st.meta.set(k, v) }, () => Object.keys(COLS).filter(c => c !== "presence"));
  const touch = async col => { const r = await st.meta.get("changes"); let m = {}; try { m = JSON.parse(r ? r.v : "{}"); } catch (e) {} m[col] = Date.now(); await st.meta.set("changes", JSON.stringify(m)); };

  /* protección CSRF: cabecera propia y, si se configura, origen permitido */
  if (M !== "GET") {
    if (req.headers["x-ce"] !== "1") return fail(res, 403, "Petición no permitida");
    const o = req.headers.origin;
    if (o && CFG.origins.length && !CFG.origins.includes(o)) return fail(res, 403, "Origen no permitido");
  }

  /* --- primera instalación: crear el administrador --- */
  if (p === "/api/setup" && M === "GET") { const n = (await st.users.all()).length; return send(res, 200, { needed: n === 0, enabled: !!CFG.setupKey, zoho: zohoConfigured() }); }
  if (p === "/api/setup" && M === "POST") {
    if (!CFG.setupKey) return fail(res, 403, "La instalación no está habilitada (falta CE_SETUP_KEY).");
    if ((await st.users.all()).length) return fail(res, 409, "Ya hay usuarios: la instalación ya se hizo.");
    const b = await readBody(req, 10000);
    const okKey = typeof b.key === "string" && b.key.length === CFG.setupKey.length && crypto.timingSafeEqual(Buffer.from(b.key), Buffer.from(CFG.setupKey));
    if (!okKey) { await audit(null, "instalacion_clave_incorrecta", "", ip); return fail(res, 403, "La clave de instalación no es correcta."); }
    if (!zohoConfigured()) return fail(res, 503, "Falta configurar Zoho CRM en las variables de la función.");
    const list = await zohoActiveUsers(true); const email = String(b.email || "").trim().toLowerCase();
    const z = list.find(x => x.email === email); if (!z) return fail(res, 400, "Ese email no es un usuario activo de Zoho CRM.");
    const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob);
    const u = await st.users.insert({ email: z.email, name: z.name, zoho_id: z.id, zoho_role: z.role, zoho_profile: z.profile, pass_hash: await hashPw(b.password), is_admin: true, active: true, perms: "{}", must_change: false, zoho_ok_at: Date.now(), zoho_status: "active" });
    await audit(u, "admin_creado_instalacion", z.email);
    return send(res, 200, { ok: true });
  }

  /* --- sesión --- */
  if (p === "/api/login" && M === "POST") {
    const b = await readBody(req, 10000); const email = String(b.email || "").trim().toLowerCase(); const pw = String(b.password || "");
    if (!EMAIL.test(email)) { await checkPw(pw, await dummyHash()); return fail(res, 401, "Usuario o contraseña incorrectos."); }
    if ((await failsOf("e:" + email)).length >= 5 || (await failsOf("i:" + ip)).length >= 20) return fail(res, 429, "Demasiados intentos. Espera 15 minutos y vuelve a probar.");
    const u = hydrate(await st.users.byEmail(email));
    const ok = await checkPw(pw, u ? u.pass_hash : await dummyHash());
    if (!u || !ok || !u.active) { await addFail("e:" + email); await addFail("i:" + ip); await audit(u, "login_fallido", email); return fail(res, 401, "Usuario o contraseña incorrectos."); }
    /* el acceso ISL no consulta Zoho: Zoho se comprueba al entrar en Campus Experience */
    await st.meta.set("fail:e:" + email, "[]");
    const tok = crypto.randomBytes(32).toString("base64url"); const now = Date.now();
    await st.sessions.insert({ token_hash: sha(tok), user_id: u.id, created_at: now, last_seen: now, zoho_checked_at: 0, ip, ua: String(req.headers["user-agent"] || "").slice(0, 200) });
    await st.users.update(u.id, { last_login: nowISO() });
    await audit(u, "login", "");
    setCookie(res, tok, CFG.maxHours * 3600);
    return send(res, 200, { ok: true, mustChange: u.must_change, name: u.name });
  }
  if (p === "/api/logout" && M === "POST") {
    const tok = cookies(req)[COOKIE]; if (tok) { const s = await st.sessions.get(sha(tok)); if (s) await st.sessions.remove(s.id); }
    setCookie(res, "", 0); return send(res, 200, { ok: true });
  }

  /* acl.js: la aplicación lo carga antes de arrancar; sin sesión, manda a la pantalla de acceso */
  if (p === "/acl.js" && M === "GET") {
    const S = await sessionOf();
    const go = u => 'location.replace(' + JSON.stringify(u) + ');document.documentElement.style.display="none";';
    let js;
    if (!S) js = go(CFG.loginUrl);
    else if (S.u.must_change) js = go(CFG.loginUrl + "?cambio=1");
    else { const g = await campusGate(S); js = g.ok ? "window.CE_ACL=" + JSON.stringify(aclFor(S.u)).replace(/</g, "\\u003c") + ";" : go(CFG.homeUrl + "?aviso=" + encodeURIComponent(g.msg)); }
    return send(res, 200, js, { "Content-Type": "text/javascript; charset=utf-8" });
  }

  const S = await sessionOf();
  if (!S) return fail(res, 401, "Sesión caducada. Vuelve a entrar.");
  const U = S.u;

  if (p === "/api/me/password" && M === "POST") {
    const b = await readBody(req, 10000);
    if (!(await checkPw(String(b.current || ""), U.pass_hash))) return fail(res, 400, "La contraseña actual no es correcta.");
    const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob);
    if (b.password === b.current) return fail(res, 400, "La nueva contraseña debe ser distinta de la actual.");
    await st.users.update(U.id, { pass_hash: await hashPw(b.password), must_change: false });
    await st.sessions.removeByUser(U.id, S.th); await audit(U, "cambio_contraseña", "");
    return send(res, 200, { ok: true });
  }
  if (U.must_change) return fail(res, 403, "Tienes que cambiar tu contraseña antes de continuar.");

  /* --- capa ISL: inicio con los departamentos de la persona --- */
  if (p === "/api/isl/me" && M === "GET") {
    const mine = deptsOf(U); const sup = isSuper(U);
    /* rápido: sin leer nada más del Data Store (las cifras van aparte, en /api/isl/stats) */
    return send(res, 200, { name: U.name, email: U.email, superAdmin: sup, depts: DEPTS.filter(d => mine.includes(d.k)) });
  }
  if (p === "/api/isl/stats" && M === "GET") {
    if (!deptsOf(U).includes("campus")) return send(res, 200, {});
    if (MEM.stats && Date.now() - MEM.stats.t < 10 * 60000) return send(res, 200, MEM.stats.v);
    let insc = null; try { const d = (await st.docs.list("dash")).data; const k = d && Array.isArray(d.kpis) ? d.kpis.find(x => x.metric === "n") : null; if (k) insc = k.value; } catch (e) {}
    MEM.stats = { t: Date.now(), v: { campus: { inscripciones: insc } } };
    return send(res, 200, MEM.stats.v);
  }
  if (p === "/api/isl/campus" && M === "POST") {
    const g = await campusGate(S);
    if (!g.ok) return fail(res, 403, g.msg);
    await audit(U, "entrada_campus", g.degraded ? "Zoho sin respuesta: se usa la última comprobación" : "");
    return send(res, 200, { ok: true });
  }


  /* --- administración ISL (solo superadministradores) --- */
  if (p.startsWith("/api/isl/admin/")) {
    if (!isSuper(U)) return fail(res, 403, "Solo los superadministradores pueden hacer esto.");
    const islUser = u => ({ id: u.id, email: u.email, name: u.name, active: !!u.active, depts: deptsOf(u), superAdmin: isSuper(u), campusAdmin: !!u.is_admin, zoho: String(u.zoho_id || "").startsWith("isl:") ? "sin" : (u.zoho_status || ""), mustChange: !!u.must_change, lastLogin: u.last_login || null, createdAt: u.created_at || null });
    const cleanDepts = d => deptKeys(d);
    if (p === "/api/isl/admin/users" && M === "GET") return send(res, 200, { depts: DEPTS, users: (await st.users.all()).map(u => islUser(hydrate(u))).sort((a, b) => (b.active - a.active) || String(a.name).localeCompare(String(b.name), "es")) });
    if (p === "/api/isl/admin/audit" && M === "GET") return send(res, 200, { items: await st.audit.list(Math.min(+url.searchParams.get("limit") || 200, 500)) });
    if (p === "/api/isl/admin/users" && M === "POST") {
      const b = await readBody(req, 20000);
      const email = String(b.email || "").trim().toLowerCase(); const name = String(b.name || "").trim().slice(0, 120);
      if (!EMAIL.test(email) || !email.endsWith("@" + CFG.islDomain)) return fail(res, 400, "El email tiene que ser de @" + CFG.islDomain + ".");
      if (!name) return fail(res, 400, "Escribe el nombre y apellidos.");
      if (await st.users.byEmail(email)) return fail(res, 409, "Ya hay un usuario con ese email.");
      const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob);
      const depts = cleanDepts(b.depts);
      const nu = hydrate(await st.users.insert({ email, name, zoho_id: "isl:" + crypto.randomBytes(6).toString("hex"), zoho_role: "", zoho_profile: "", pass_hash: await hashPw(b.password), is_admin: false, active: true, perms: JSON.stringify({ _isl: { depts } }), must_change: b.mustChange !== false, zoho_ok_at: 0, zoho_status: "" }));
      await audit(U, "isl_usuario_creado", email + " · " + (depts.join(", ") || "sin departamentos"));
      return send(res, 200, { user: islUser(nu) });
    }
    const mi = /^\/api\/isl\/admin\/users\/(\d+)$/.exec(p);
    if (mi && M === "PATCH") {
      const t = hydrate(await st.users.byId(mi[1])); if (!t) return fail(res, 404, "Usuario no encontrado");
      const b = await readBody(req, 20000); const f = {}; const notes = []; let kick = false;
      if (b.depts !== undefined) { const isl = Object.assign({}, t.islObj || {}, { depts: cleanDepts(b.depts) }); t.islObj = isl; f.perms = permsJson(t.permsObj, t); notes.push("departamentos: " + (isl.depts.join(", ") || "ninguno")); }
      if (b.campusAdmin !== undefined) {
        const admins = (await st.users.all()).filter(u => u.is_admin && u.active).length;
        if (!b.campusAdmin && t.is_admin && admins <= 1) return fail(res, 400, "Tiene que quedar al menos un administrador de Campus.");
        f.is_admin = !!b.campusAdmin; notes.push("administrador de Campus: " + (f.is_admin ? "sí" : "no"));
      }
      if (b.active !== undefined) {
        if (!b.active && t.id === U.id) return fail(res, 400, "No puedes desactivar tu propia cuenta.");
        f.active = !!b.active; if (!f.active) kick = true; notes.push(f.active ? "activado" : "desactivado");
      }
      if (b.password !== undefined) { const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob); f.pass_hash = await hashPw(b.password); f.must_change = b.mustChange !== false; if (t.id !== U.id) kick = true; notes.push("contraseña nueva"); }
      if (!Object.keys(f).length) return fail(res, 400, "No hay nada que cambiar.");
      f.ver = (+t.ver || 0) + 1;
      await st.users.update(t.id, f); if (kick) await st.sessions.removeByUser(t.id);
      await audit(U, "isl_usuario_cambiado", t.email + " · " + notes.join(" · "));
      return send(res, 200, { user: islUser(hydrate(await st.users.byId(t.id))) });
    }
    return fail(res, 404, "No encontrado");
  }

  /* --- a partir de aquí, Campus Experience --- */
  { const g = await campusGate(S); if (!g.ok) return fail(res, 403, g.msg); }
  if (p === "/api/me" && M === "GET") return send(res, 200, aclFor(U));

  let m;
  /* cambios desde la última consulta (sustituye a los avisos en vivo) */
  if (p === "/api/changes" && M === "GET") {
    const since = +url.searchParams.get("since") || 0; const r = await st.meta.get("changes"); let ch = {}; try { ch = JSON.parse(r ? r.v : "{}"); } catch (e) {}
    const cols = {}; Object.entries(ch).forEach(([c, t]) => { if (t > since && COLS[c] && COLS[c].read(U)) cols[c] = t; });
    /* copia de seguridad diaria (una vez al día, desde las 3:00): la memoria evita leer la base de datos en cada consulta */
    { const md = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
      const day = md.year + "-" + md.month + "-" + md.day;
      if (+md.hour >= 3 && MEM.bkDay !== day && !(MEM.bkTry && Date.now() - MEM.bkTry < 5 * 60000)) {
        MEM.bkTry = Date.now();
        try { const r = await P.backupIfDue(false); if (r && r.day === day) MEM.bkDay = day; } catch (e) { console.log("Copia de seguridad: " + (e && e.message)); }
      } }
    return send(res, 200, { now: Date.now(), cols, me: U.ver || 0 });
  }
  if ((m = /^\/api\/db\/([a-z]+)$/.exec(p)) && M === "GET") {
    const col = m[1]; if (!COLS[col]) return fail(res, 404, "Colección desconocida"); if (!COLS[col].read(U)) return fail(res, 403, "Sin acceso");
    const docs = await st.docs.list(col);
    /* volcados de los Excel (BBDD 2026; Unpaids y Prerreservas; Leads esp/eng): cada versión del archivo (campo «at») se carga una sola vez y solo si es más nueva que la guardada */
    if (col === "attc") for (const [id, k] of [["x-b26", "seed_attc_xb26"], ["x-27", "seed_attc_x27"], ["x-leads", "seed_attc_xleads"]]) { try { const f = require("path").join(__dirname, "seed", "attc_" + id + ".json"); if (!require("fs").existsSync(f)) continue;
      const d = JSON.parse(require("fs").readFileSync(f, "utf8")); const kv = k + "@" + (d.at || ""); if (SEEDED.has(kv)) continue;
      const old = docs[id]; const newer = !old || String(old.at || "") < String(d.at || "");
      if (newer && !(await st.meta.get(kv))) { await st.docs.put("attc", id, d, null); docs[id] = d; await st.meta.set(kv, new Date().toISOString()); await touch("attc"); }
      SEEDED.add(kv); } catch (e) { console.error(e); } }
    return send(res, 200, { docs });
  }
  if ((m = /^\/api\/db\/([a-z]+)\/(.+)$/.exec(p)) && (M === "PUT" || M === "DELETE")) {
    const col = m[1], id = decodeURIComponent(m[2]); if (!COLS[col]) return fail(res, 404, "Colección desconocida");
    if (!DOC_ID.test(id)) return fail(res, 400, "Identificador no válido");
    if (!COLS[col].write(U, id)) return fail(res, 403, "Solo lectura: no tienes permiso para modificar esto.");
    if (M === "DELETE" && col === "inc" && !U.is_admin) return fail(res, 403, "Solo un administrador puede borrar incidencias.");
    if (M === "PUT") { const b = await readBody(req); await P.beforePut(col, id, b.data, U); await st.docs.put(col, id, b.data, U.id); }
    else { await P.beforeDelete(col, id, U); await st.docs.remove(col, id); }
    await touch(col); return send(res, 200, { ok: true });
  }
  /* --- historial y papelera de los datos protegidos (horarios, equipos…) --- */
  if (p === "/api/hist" && M === "GET") {
    const col = String(url.searchParams.get("col") || ""), id = String(url.searchParams.get("id") || "");
    if (!COLS[col] || !DOC_ID.test(id)) return fail(res, 400, "Documento no válido"); if (!COLS[col].read(U)) return fail(res, 403, "Sin acceso");
    return send(res, 200, { versions: await P.history(col, id) });
  }
  if (p === "/api/trash" && M === "GET") {
    const col = String(url.searchParams.get("col") || "");
    const items = (await P.trashList()).filter(e => COLS[e.col] && COLS[e.col].read(U) && (!col || e.col === col));
    return send(res, 200, { items, admin: !!U.is_admin });
  }
  if (p === "/api/trash/restore" && M === "POST") {
    const b = await readBody(req, 2000); const key = String(b.key || ""); if (!DOC_ID.test(key)) return fail(res, 400, "Elemento no válido");
    const e0 = (await P.trashList()).find(x => x.key === key); if (!e0) return fail(res, 404, "Ya no está en la papelera");
    if (!COLS[e0.col] || !COLS[e0.col].write(U, e0.id)) return fail(res, 403, "No tienes permiso para recuperarlo.");
    await P.trashRestore(key, U); await touch(e0.col); await audit(U, "papelera_recuperar", e0.col + "/" + e0.id);
    return send(res, 200, { ok: true });
  }
  if (p === "/api/trash" && M === "DELETE") {
    if (!U.is_admin) return fail(res, 403, "Solo el administrador puede vaciar la papelera.");
    const key = url.searchParams.get("key"); if (key && !DOC_ID.test(key)) return fail(res, 400, "Elemento no válido");
    await P.trashEmpty(key || null); await audit(U, "papelera_vaciar", key || "todo");
    return send(res, 200, { ok: true });
  }
  if (p === "/api/profiles" && M === "GET") {
    const ids = String(url.searchParams.get("ids") || "").split(",").map(s => s.replace(/^u/, "")).filter(s => /^\d+$/.test(s)).slice(0, 30);
    const out = {}; for (const id of ids) { const u = await st.users.byId(id); if (u) out["u" + id] = { id: "u" + id, name: u.name }; }
    return send(res, 200, out);
  }
  /* --- Zoho Books (solo lectura): facturas para el control de facturación --- */
  if (p === "/api/books/invoices" && M === "POST") {
    if (!["pagos", "facturas", "ingresos", "devoluciones", "cancelaciones"].some(k => lvl(U, "contabilidad." + k) >= 1) && lvl(U, "contgen.madrid") < 1 && lvl(U, "contgen.nacionales") < 1) return fail(res, 403, "Sin acceso a las facturas.");
    const b = await readBody(req, 5000); const qp = b.query_params || {};
    const mode = qp.invoice_number_contains != null ? "contains" : "startswith";
    const prefix = String((mode === "contains" ? qp.invoice_number_contains : qp.invoice_number_startswith) || ""); const page = Math.max(1, Math.min(50, +qp.page || 1));
    if (!/^[A-Z0-9.\-]{1,20}$/.test(prefix) || prefix.length < 3) return fail(res, 400, "Serie de facturas no válida.");
    const org = booksOrg(qp.organization_id); if (!org) return fail(res, 400, "Organización de Books no permitida.");
    try { return send(res, 200, { payload: await booksInvoices(prefix, page, mode, org) }); }
    catch (e) { return fail(res, e.status || 502, e.message || "Error al consultar Zoho Books"); }
  }
  /* --- Zoho Books (solo lectura): notas de crédito (rectificativas) para devoluciones y cancelaciones --- */
  if (p === "/api/desk/tickets" && M === "POST") {
    if (lvl(U, "atencion.estadisticas") < 1) return fail(res, 403, "Sin acceso a los tickets.");
    const b = await readBody(req, 2000); const qp = b.query_params || {};
    const from = Math.max(0, Math.min(5000, +qp.from || 0)), limit = Math.max(1, Math.min(100, +qp.limit || 100));
    try { return send(res, 200, { payload: { data: await deskTickets(from, limit) } }); }
    catch (e) { return fail(res, e.status || 502, e.message || "Error al consultar Zoho Desk"); }
  }
  if (p === "/api/books/creditnotes" && M === "POST") {
    if (lvl(U, "contabilidad.devoluciones") < 1 && lvl(U, "contabilidad.cancelaciones") < 1 && lvl(U, "contabilidad.ingresos") < 1 && lvl(U, "contgen.madrid") < 1 && lvl(U, "contgen.nacionales") < 1) return fail(res, 403, "Sin acceso a las rectificativas.");
    const b = await readBody(req, 5000); const qp = b.query_params || {};
    const org = booksOrg(qp.organization_id); if (!org) return fail(res, 400, "Organización de Books no permitida.");
    const page = Math.max(1, Math.min(20, +qp.page || 1));
    const from = /^\d{4}-\d{2}-\d{2}$/.test(String(qp.date_start || "")) ? qp.date_start : "2026-06-01";
    try { return send(res, 200, { payload: await booksCreditNotes(org, page, from) }); }
    catch (e) { return fail(res, e.status || 502, e.message || "Error al consultar Zoho Books"); }
  }
  if (p === "/api/rrhh/trabajadores" && M === "GET") {
    if (lvl(U, "rrhh.trabajadores") < 1) return fail(res, 403, "Sin acceso a la base de datos de trabajadores.");
    try { return send(res, 200, await rrhhLoad(url.searchParams.get("refresh") === "1")); }
    catch (e) { return fail(res, e.status || 502, e.message || "Error al consultar Zoho"); }
  }
  if (p === "/api/zoho/coql" && M === "POST") {
    if (!canZoho(U)) return fail(res, 403, "Sin acceso a los datos de Zoho.");
    const b = await readBody(req, 20000); const q = String(b.select_query || "").trim();
    if (!/^select\s/i.test(q) || q.length > 6000 || q.includes(";")) return fail(res, 400, "Consulta no permitida.");
    if (RRHH_MODS.test(q)) return fail(res, 403, "Los datos de los trabajadores solo se leen desde Recursos Humanos.");
    const hit = Z.cache.get(q); if (hit && !b.refresh && Date.now() - hit.t < 60000) return send(res, 200, { payload: hit.v });
    try { const v = await zohoCoql(q); Z.cache.set(q, { t: Date.now(), v }); if (Z.cache.size > 300) Z.cache.delete(Z.cache.keys().next().value); return send(res, 200, { payload: v }); }
    catch (e) { return fail(res, e.status || 502, e.message || "Error al consultar Zoho"); }
  }

  /* --- administración --- */
  if (p.startsWith("/api/admin/")) {
    if (!U.is_admin) return fail(res, 403, "Solo el administrador puede hacer esto.");
    if (p === "/api/admin/users" && M === "GET") return send(res, 200, { users: (await st.users.all()).map(u => pubUser(hydrate(u))).sort((a, b) => (b.admin - a.admin) || a.name.localeCompare(b.name, "es")), catalog: CATALOG });
    if (p === "/api/admin/zoho-users" && M === "GET") {
      try { const list = await zohoActiveUsers(url.searchParams.get("refresh") === "1"); const taken = new Set((await st.users.all()).map(u => u.zoho_id)); return send(res, 200, { users: list.map(z => Object.assign({ registered: taken.has(z.id) }, z)) }); }
      catch (e) { return fail(res, 502, "No se ha podido leer la lista de usuarios de Zoho CRM: " + e.message); }
    }
    if (p === "/api/admin/backup" && M === "GET") return send(res, 200, await P.backupInfo());
    if (p === "/api/admin/backup/data" && M === "GET") { const d = await P.backupData(); if (!d) return fail(res, 404, "Aún no hay copia de seguridad"); return send(res, 200, d); }
    if (p === "/api/admin/backup/run" && M === "POST") { const r = await P.backupIfDue(true); await audit(U, "copia_seguridad", r.err ? "error: " + r.err : "ok"); return send(res, 200, r); }
    if (p === "/api/admin/backup/restore" && M === "POST") {
      const b = await readBody(req, 2000); const which = Array.isArray(b.cols) ? b.cols.filter(c => COLS[c]) : [];
      const r = await P.backupRestore(which, U); for (const c of r.cols) await touch(c); await audit(U, "copia_restaurada", r.cols.join(",") + " · " + r.n + " documentos");
      return send(res, 200, r);
    }
    if (p === "/api/admin/audit" && M === "GET") return send(res, 200, { items: await st.audit.list(+url.searchParams.get("limit") || 200) });
    if (p === "/api/admin/users" && M === "POST") {
      const b = await readBody(req, 50000);
      const list = await zohoActiveUsers(true).catch(() => null); if (!list) return fail(res, 502, "No se ha podido comprobar el usuario en Zoho CRM.");
      const z = list.find(x => x.id === String(b.zohoId || "")); if (!z) return fail(res, 400, "Esa persona no es un usuario activo de Zoho CRM.");
      if (await st.users.byZoho(z.id) || await st.users.byEmail(z.email)) return fail(res, 409, "Este usuario ya existe en el software.");
      const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob);
      const nu = hydrate(await st.users.insert({ email: z.email, name: z.name, zoho_id: z.id, zoho_role: z.role, zoho_profile: z.profile, pass_hash: await hashPw(b.password), is_admin: !!b.admin, active: true, perms: JSON.stringify(cleanPerms(b.perms)), must_change: b.mustChange !== false, zoho_ok_at: Date.now(), zoho_status: "active" }));
      await audit(U, "usuario_creado", nu.email + (nu.is_admin ? " (administrador)" : ""));
      return send(res, 200, { user: pubUser(nu) });
    }
    if ((m = /^\/api\/admin\/users\/(\d+)(\/zoho)?$/.exec(p))) {
      const t = hydrate(await st.users.byId(m[1])); if (!t) return fail(res, 404, "Usuario no encontrado");
      if (m[2] && M === "POST") { const s = await zohoStatusOf(t.zoho_id); await markZoho(t, s); return send(res, 200, { status: s, user: pubUser(hydrate(await st.users.byId(t.id))) }); }
      const admins = (await st.users.all()).filter(u => u.is_admin && u.active).length; const lastAdmin = t.is_admin && t.active && admins <= 1;
      if (M === "DELETE") {
        if (t.id === U.id) return fail(res, 400, "No puedes borrar tu propia cuenta.");
        if (lastAdmin) return fail(res, 400, "Tiene que quedar al menos un administrador.");
        await st.sessions.removeByUser(t.id); await st.users.remove(t.id); await audit(U, "usuario_borrado", t.email);
        return send(res, 200, { ok: true });
      }
      if (M === "PATCH") {
        const b = await readBody(req, 50000); const f = {}; let kick = false;
        if (b.perms !== undefined) f.perms = permsJson(b.perms, t);
        if (b.admin !== undefined) { if (!b.admin && t.id === U.id) return fail(res, 400, "No puedes quitarte a ti mismo el rol de administrador."); if (!b.admin && lastAdmin) return fail(res, 400, "Tiene que quedar al menos un administrador."); f.is_admin = !!b.admin; }
        if (b.active !== undefined) { if (!b.active && t.id === U.id) return fail(res, 400, "No puedes desactivar tu propia cuenta."); if (!b.active && lastAdmin) return fail(res, 400, "Tiene que quedar al menos un administrador activo."); f.active = !!b.active; if (!b.active) kick = true; }
        if (b.password !== undefined) { const prob = pwProblem(b.password); if (prob) return fail(res, 400, prob); f.pass_hash = await hashPw(b.password); f.must_change = b.mustChange !== false; if (t.id !== U.id) kick = true; }
        else if (b.mustChange !== undefined) f.must_change = !!b.mustChange;
        if (!Object.keys(f).length) return send(res, 200, { user: pubUser(t) });
        f.ver = (t.ver || 0) + 1; await st.users.update(t.id, f);
        if (kick) await st.sessions.removeByUser(t.id);
        const nt = hydrate(await st.users.byId(t.id));
        await audit(U, "usuario_modificado", nt.email + ": " + Object.keys(b).filter(k => k !== "password").concat(b.password !== undefined ? ["contraseña"] : []).join(", "));
        return send(res, 200, { user: pubUser(nt) });
      }
    }
  }
  return fail(res, 404, "No encontrado");
}

module.exports = (req, res) => {
  handle(req, res).catch(e => {
    if (!e.status) console.error(e);
    try { if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : "Error interno"); else res.end(); } catch (x) {}
  });
};
