/* Dashboard de registros Campus Experience 2027 (antes en claude.ai).
   Lee de Zoho CRM (solo lectura) las inscripciones CON PAGO de cada sede y calcula las cifras
   con el mismo motor que usaba el dashboard de claude.ai (ce_engine.js).
   El resultado se guarda en el Data Store (CEDocs, col «dash») para servirlo rápido a todos. */
"use strict";
const CE = require("./ce_engine.js");

/* fases que no cuentan como inscripción. «Gift Awaiting Registration» = tarjeta regalo pagada que la familia aún no ha registrado (sin niño ni semana): va aparte («gift») hasta que se canjea */
const GIFT = "Gift Awaiting Registration";
const STG = "('Unpaid','Cancelled','Refund','Trash','Reservation Payment Completed','" + GIFT + "')";
const LAYOUT = "695370000036704653"; // ISL - Real Madrid
const FIELDS = "id, Created_Time, Stage, Tipo_Modalidad, Gender, Nationality, Weeks, utm_source, utm_medium, utm_campaign, utm_content, Total, Paid, Balance_Due1, Posicion_participante, Forma_de_pago, A_o_de_nacimiento, Codigo_descuento, Deal_Name, Talla_equipacion, referrername, GCLID, ga_gclid, FBClid, Ad_Campaign_Name, Colectivos, Numero_socio, Numero_empleado_RM_FRM, Numero_carnet_madridista, Contact_Name.Mailing_Country, Contact_Name.Mailing_City, Contact_Name.Mailing_Zip, Contact_Name.Mailing_State";
/* clave del dashboard → valor de Ubicacion en Zoho */
/* institucionales: clave del dashboard → valor de Ubicacion_Institucionales en Zoho */
const INS = [["yepes", "Yepes"], ["arges", "Argés"]];
const SEDES = [["madrid", "Madrid"], ["andorra", "Andorra"], ["valencia", "Valencia"], ["malaga", "Malaga"], ["alicante", "Alicante"], ["almeria", "Almeria"], ["torrevieja", "Torrevieja"]];

module.exports = function makeDashboard(zohoCoql) {
  async function coql(q, lim) {
    let out = [], off = 0;
    for (let g = 0; g < 50; g++) {
      const j = await zohoCoql(q + " limit " + off + ", " + lim);
      const rows = (j && j.data) || [];
      out = out.concat(rows);
      if (!(j && j.info && j.info.more_records) || rows.length < lim) break;
      off += lim;
    }
    return out;
  }
  async function sede(ub, campo) {
    campo = campo || "Ubicacion";
    const base = "(Layout = '" + LAYOUT + "' and " + campo + " = '" + ub + "') and Ano_Campus = 2027";
    const rows = await coql("select " + FIELDS + " from Deals where ((" + base + ") and Stage not in " + STG + ") order by Created_Time asc", 2000);
    const seen = {}, rs = [];
    rows.forEach(r => { if (!seen[r.id]) { seen[r.id] = 1; rs.push(r); } });
    /* inscripciones canceladas (fase Cancelled): solo cuenta el dinero retenido de sus productos cancelados */
    const RC = await coql("select id, Deal_Name, Total, Paid from Deals where ((" + base + ") and Stage = 'Cancelled')", 2000);
    const canc = {}; RC.forEach(r => { canc[r.id] = { id: r.id, name: r.Deal_Name, total: +r.Total || 0, paid: +r.Paid || 0, ret: 0, act: 0, all: 0, lines: 0 }; });
    /* tarjetas regalo sin canjear: solo su número e importe (decisión de Pau, 19/12) */
    const RG = await coql("select id, Total, Paid from Deals where ((" + base + ") and Stage = '" + GIFT + "')", 2000);
    const gift = { n: 0, total: 0, paid: 0 }; const sg = {};
    RG.forEach(r => { if (sg[r.id]) return; sg[r.id] = 1; gift.n++; gift.total += +r.Total || 0; gift.paid += +r.Paid || 0; });
    if (!rs.length && !RC.length) return { rs: [], ex: [], rt: [], canc: [], gift };
    const sl = {}, ex = [], rt = [];
    if (rs.length) {
      const L = await coql("select Producto, Importe, Parent_Id, Noches_extra, Semana1, Cantidad, Created_Time, Estado, Importe_retenido from Campus_y_servicios_extra where (((Parent_Id.Ano_Campus = 2027 and Parent_Id." + campo + " = '" + ub + "') and Parent_Id.Stage not in " + STG + ") and Importe is not null) order by Created_Time asc", 2000);
      /* productos cancelados (Estado = «Cancelado») fuera de todos los recuentos e importes; su importe retenido va aparte (rt) */
      L.forEach(r => { const pid = r.Parent_Id && r.Parent_Id.id; if (sl[r.id] || !seen[pid]) return; sl[r.id] = 1;
        if (String(r.Estado || '').trim().toLowerCase() === 'cancelado') { rt.push([pid, +r.Importe_retenido || 0]); return; }
        /* productos «Pendiente de pago» (postventa, form 2): no cuentan como venta hasta que se confirman (decisión de Pau, 17/12) */
        if (/^pendiente/i.test(String(r.Estado || '').trim())) return;
        ex.push([r.Producto && r.Producto.name, r.Importe, pid, r.Noches_extra, r.Semana1, r.Cantidad, r.Created_Time]); });
    }
    if (RC.length) {
      const LC = await coql("select Importe, Parent_Id, Estado, Importe_retenido from Campus_y_servicios_extra where ((Parent_Id.Ano_Campus = 2027 and Parent_Id." + campo + " = '" + ub + "') and Parent_Id.Stage = 'Cancelled')", 2000);
      const sc = {};
      LC.forEach(r => { const c = canc[r.Parent_Id && r.Parent_Id.id]; if (!c || sc[r.id]) return; sc[r.id] = 1; c.lines++; c.all += +r.Importe || 0;
        if (String(r.Estado || '').trim().toLowerCase() === 'cancelado') c.ret += +r.Importe_retenido || 0; else if (!/^pendiente/i.test(String(r.Estado || '').trim())) c.act += +r.Importe || 0; });
    }
    return { rs, ex, rt, canc: Object.values(canc), gift };
  }
  /* prevN: registros de Madrid de la última versión buena (si baja más de un 10 %, no se acepta) */
  return async function build(prevN, extra) {
    const res = await Promise.all(SEDES.map(s => sede(s[1])));
    const inp = {}; SEDES.forEach((s, i) => { inp[s[0]] = res[i]; });
    const ri = await Promise.all(INS.map(s => sede(s[1], "Ubicacion_Institucionales")));
    INS.forEach((s, i) => { inp["ins_" + s[0]] = ri[i]; });
    inp.subs = (extra && extra.subs) || null; // subvenciones del software operativo
    const D = CE.makeData(inp, null); // Atención al público ya no forma parte del dashboard
    /* tarjetas regalo sin canjear, por sede (no cuentan como jugador ni semana hasta que se registran) */
    const G = { n: 0, total: 0, paid: 0, sedes: [] };
    SEDES.concat(INS).forEach((s, i) => { const g = (i < SEDES.length ? res[i] : ri[i - SEDES.length]).gift; if (g && g.n) { G.n += g.n; G.total += g.total; G.paid += g.paid; G.sedes.push({ k: s[0], name: s[1], n: g.n, total: Math.round(g.total * 100) / 100 }); } });
    G.total = Math.round(G.total * 100) / 100; G.paid = Math.round(G.paid * 100) / 100; D.gift = G;
    const errs = CE.check(D, prevN ? Math.floor(prevN * 0.9) : 0);
    if (errs.length) throw Object.assign(new Error("Los datos no cuadran: " + errs.join(" · ")), { status: 502 });
    delete D._chk;
    return D;
  };
};
