const R0 = 7 * 60, R1 = 22 * 60; // fascia mostrata nella striscia del giorno
const CRIT = [9, 16];
const INITIAL = { francesco: "F", alice: "A", casa: "C" };
/** Persona = iniziale su fondo del suo colore (niente emoticon). */
const who = (o) => (INITIAL[o] ? `<i class="who o-${{ francesco: "f", alice: "a", casa: "c" }[o]}" title="${esc(NAME[o])}">${esc(INITIAL[o])}</i>` : "");
/** Variante con nome intero (visibile da desktop, solo iniziale su telefono). */
/** Nome intero sul colore della persona (dove c'e' spazio: InBox, conflitti, archivio); le iniziali restano nei chip della griglia. */
const whoFull = (o) => (INITIAL[o] ? `<i class="who full o-${{ francesco: "f", alice: "a", casa: "c" }[o]}">${esc(NAME[o])}</i>` : "");
const whoName = (o) => (INITIAL[o] ? `<i class="who wn o-${{ francesco: "f", alice: "a", casa: "c" }[o]}"><b>${esc(INITIAL[o])}</b><span>${esc(NAME[o].slice(1))}</span></i>` : "");
const NAME = { francesco: "Francesco", alice: "Alice", casa: "Comune" };
const state = { hideOwner: new Set(JSON.parse(localStorage.getItem("hideOwner") || "[]")), railMo: 0, canConfirm: false, selfKey: "", view: localStorage.getItem("view") || "grid", tab: "week", offset: 0, dayOff: 0, theme: localStorage.getItem("theme") || "auto", open: new Set(), me: localStorage.getItem("me") || "", week: null, alerts: [], news: [], props: null, cal: [], dismissed: [], openGroups: new Set(), rsvOpen: false };
const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
const GUSCIO = () => !!window.FJ_GUSCIO; // intestazione e schede disegnate da Preact (web/src/guscio/Guscio.tsx): qui non si tocca
const setNavRange = (short, long, wk) => { if (GUSCIO()) return; $("navrange").innerHTML = `<span class="short">${esc(short)}</span><span class="long">${esc(long)}${wk ? `<em>${t("nav.weekShort", {p0: wk})}</em>` : ""}</span>`; };
const isMobile = () => matchMedia("(max-width: 700px)").matches;
/** Giorni mostrati nella griglia (3 o 7); su telefono parte da 3 come Google Calendar. */
const gridSpan = () => { const s = Number(localStorage.getItem("span")); return s === 1 || s === 7 ? s : 3; };
/** Con 1 o 3 giorni (o su telefono) si parte da una data; con la settimana intera su desktop si va per settimane. */
const usesDays = () => isMobile() || (state.view === "grid" && gridSpan() !== 7);
const VIEWS = [["1", t("view.day")], ["3", t("view.3")], ["7", t("view.week")], ["list", t("view.list")]];
const curMode = () => (state.view === "list" ? "list" : String(gridSpan()));
/** Giorni caricati su telefono: nella griglia 3 o 7 a scelta, nell'Elenco sempre 7. */
const daysShown = () => (state.view === "grid" ? gridSpan() : 7);
const iso = (d) => d.toLocaleDateString("sv-SE");
/** Settimana intera in griglia (anche su telefono): parte sempre dal lunedi', non da oggi. */
const weekAligned = () => state.view === "grid" && gridSpan() === 7;
const mondayBack = () => (new Date().getDay() + 6) % 7;
const fetchWeek = (d = 0) => { // d: periodi di distanza da quello mostrato (-1 precedente, 1 successivo)
  if (!usesDays()) return api(`/api/week?offset=${state.offset + d}`);
  const from = new Date(); from.setDate(from.getDate() + state.dayOff + d * daysShown() - (weekAligned() ? mondayBack() : 0));
  return api(`/api/days?from=${iso(from)}&n=${daysShown()}`);
};
const atStart = () => (usesDays() ? state.dayOff === 0 : state.offset === 0);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (m) => Math.max(0, Math.min(100, ((m - R0) / (R1 - R0)) * 100));
const dayLabel = (iso) => cap(new Date(iso + "T12:00").toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" }));

const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
async function api(path, body) {
  if (!window.SUPA) throw new Error(navigator.onLine ? "LIB" : "OFFLINE"); // libreria Supabase non caricata (supa.js fermo)
  if (!body) { const d = path === "/api/news" ? await SUPA.news() : await SUPA.data(path); if (d) return d; } // con l'accesso fatto i dati arrivano da Supabase
  // Online (senza il server locale) i dati vengono solo da Supabase: senza accesso si mostra il pulsante Accedi.
  if (!LOCAL) {
    await SUPA.ready;
    if (!SUPA.session) throw new Error("LOGIN");
    // Proposte interne del server locale: online non esistono (le proposte vengono dal calendario). Null = sezione nascosta.
    if (body) throw new Error(t("err.localOnly"));
    return null;
  }
  const res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || t("err.unknown"));
  return data;
}

/* ---------- Settimana ---------- */
function lanes(day) {
  // Una corsia per persona; eventi sovrapposti della stessa persona vanno su righe diverse, cosi' ogni barra resta leggibile.
  const KEY = { francesco: "f", alice: "a", casa: "c" };
  const byLane = { f: [], a: [], c: [] };
  for (const e of day.events) {
    if (e.allDay) continue;
    const l = pct(e.s), r = pct(e.e);
    if (r <= 0 || l >= 100) continue;
    (byLane[KEY[e.owner]] || byLane.c).push({ e, l: Math.max(l, 0), r: Math.min(r, 100) });
  }
  // Ora di inizio e di fine sempre in vista; se la barra e' stretta resta solo l'inizio, se strettissima il dettaglio e' nel tooltip.
  const label = (e, w) => { const [s0, s1] = e.time.split("-"); return w >= 16 ? `${s0}–${s1} ${e.title}` : w >= 9 ? `${s0}–${s1}` : w >= 3 ? s0 : ""; }; // orari sempre HH:MM
  const lane = (k) => {
    if (!byLane[k].length) return ""; // corsie vuote non si mostrano: tutte le righe visibili hanno la stessa altezza
    const rowsEnd = []; // fine dell'ultima barra su ogni riga
    const bars = byLane[k].sort((a, b) => a.l - b.l).map((b) => {
      let row = rowsEnd.findIndex((end) => end <= b.l + 0.01);
      if (row < 0) row = rowsEnd.length;
      rowsEnd[row] = b.r;
      const w = Math.max(b.r - b.l, 1.5), tip = `${b.e.time} ${b.e.title}${b.e.location ? " · " + b.e.location : ""}${b.e._note ? " — " + b.e._note : ""}`;
      return `<i class="${isProposal(b.e) ? "prop" : ""}${mark(b.e)}" style="left:${b.l}%;width:${w}%;top:${row * 26}px" title="${esc(tip)}"><span>${esc(label(b.e, w))}</span></i>`;
    }).join("");
    return `<div class="lane ${k}" style="height:${Math.max(rowsEnd.length, 1) * 26 - 2}px">${bars}</div>`;
  };
  return `<div class="strip" aria-hidden="true">${lane("f") + lane("a") + lane("c") || '<div class="lane none"></div>'}</div>`;
}

/** Elementi grafici al posto delle frasi: chip colorato (persona, titolo, ora) e icona di sovrapposizione. */
const CLASH_ICON = '<svg class="clash-ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" aria-label="' + t("cal.overlaps") + '" role="img"><rect x="3" y="3" width="11" height="11"/><rect x="10" y="10" width="11" height="11"/></svg>';
const chip = (e) => `<span class="chip" title="${esc(NAME[e.owner] || "")}"><i class="sw ${OWN[e.owner] || "c"}"></i><b>${esc(e.title)}</b>${e.time ? `<small>${esc(e.time.replace("-", "–"))}</small>` : ""}</span>`;
const stack = (e) => `<div class="cs" title="${esc(NAME[e.owner] || "")}"><i class="sw ${OWN[e.owner] || "c"}"></i><div><b>${esc(e.title)}</b><small>${esc(e.time.replace("-", "–"))}</small></div></div>`;
/** Conferma solo nell'app: due scelte a icona (mia = la mia iniziale, comune = C gialla), annullabile. */
const SVG = (d, w = 16) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${d}</svg>`;
const CHECK = SVG('<path d="M4 12.5l5 5L20 6.5"/>'), CHECK_S = SVG('<path d="M4 12.5l5 5L20 6.5"/>', 11);
const UNDO = SVG('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>');
/** Elimina solo nell'app (niente Google): cestino; il primo tocco lo arma (rosso, "Elimina?"), il secondo elimina. Ripristino in fondo alle Proposte. */
const TRASH = SVG('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>');
const RESTORE = SVG('<path d="M4 4v6h6"/><path d="M5.5 15a7 7 0 1 0 1.6-7.3L4 10"/>');
const EYE_OFF = SVG('<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="M4 4l16 16"/>');
const hideCtl = (id) => (state.hidden && id ? `<button class="cfm hide" data-hide="${id}" title="${t("cal.hide")}" aria-label="${t("cal.hide")}">${EYE_OFF}</button>` : "");
const delCtl = (id) => (state.canConfirm && id ? `<button class="cfm del" data-del="${id}" title="${t("cal.deleteApp")}" aria-label="${t("cal.deleteApp")}">${TRASH}</button>` : "") + hideCtl(id);
const confirmCtl = (id, extra = "") => (state.canConfirm && id ? `<div class="cfm-row" role="group" aria-label="${t("cfm.group")}">${[["mine", state.selfKey, t("cfm.mine")], ["casa", "casa", t("cfm.shared")]].map(([k, o, l]) =>
  `<button class="cfm" data-cfm="${k}" data-ev="${id}" title="${t("cfm.confirm", {p0: l})}">${CHECK}${whoFull(o)}<small>${l}</small></button>`).join("")}${extra}</div>` : "");
const confirmedCtl = (eventId, owner, extra = "") => `<div class="cfm-row"><span class="cfm-ok" title="${t("cfm.done")}">${CHECK}${whoFull(owner)}</span>${state.canConfirm ? `<button class="cfm undo" data-uncfm="${eventId}" title="${t("cfm.undo")}" aria-label="${t("cfm.undo")}">${UNDO}</button>` : ""}${extra}</div>`;
/** Conflitto gestito solo nell'app: spunta; primo tocco la arma ("Gestito?"), il secondo salva. Annulla dalla voce "Conflitti gestiti". */
const rsvCtl = (c) => (state.canConfirm && c.casa.id && c.personal.id ? `<input class="rnote" maxlength="80" placeholder="${t("rsv.note")}" aria-label="${t("rsv.note")}" enterkeyhint="done"><button class="cfm rsv" data-rsv="${c.casa.id}|${c.personal.id}" title="${t("rsv.handled")}" aria-label="${t("rsv.mark")}">${CHECK}</button>` : "");
const rsvList = (ok, day) => ok.length ? `<details class="gone rsv"${state.rsvOpen ? " open" : ""}><summary>${CHECK}<span>${t("rsv.list")}</span><em>${ok.length}</em></summary>${ok.map((c) =>
  `<div class="gone-row"><b class="d">${day(c.date)}</b><span class="pair">${stack(c.casa)}${CLASH_ICON}${stack(c.personal)}${c.note ? `<span class="rn">${esc(c.note)}</span>` : ""}</span>${c.by ? whoFull(c.by) : ""}${state.canConfirm ? `<button class="cfm" data-unrsv="${c.rows.map((r) => r.join(",")).join(";")}" title="${t("common.cancel")}" aria-label="${t("rsv.undo")}">${UNDO}</button>` : ""}</div>`).join("")}</details>` : "";
const clashRow = (list) => `<div class="chips">${CLASH_ICON}${list.map(chip).join("")}</div>`;

/** Conflitti: un impegno del Comune che si sovrappone a uno personale (Francesco o Alice). Marca gli eventi (_conf) e restituisce l'elenco per l'avviso.
 *  Le coppie segnate come gestite (w.resolved, per chiave indipendente dalla copia) non contano: gli eventi hanno solo il segno neutro (_ok). */
function markConflicts(w) {
  const out = [], ok = [], R = w.resolved || {};
  // i segni si rifanno a ogni disegno: senza azzerarli note e fasce rosse si accumulerebbero (stessi oggetti di state.week)
  for (const day of w.days) for (const e of day.events) { delete e._conf; delete e._ok; delete e._ov; delete e._note; }
  for (const day of w.days) {
    const timed = day.events.filter((e) => !e.allDay && !isProposal(e));
    // una coppia in sovrapposizione: gestita (segno neutro e nota) oppure conflitto (fasce rosse e riga nell'avviso)
    const pair = (c, p) => {
      const r = c.k && p.k && window.SUPA ? R[SUPA.pairKey(c.k, p.k)] : null;
      if (r) { c._ok = p._ok = true; if (r.note) { c._note = [c._note, r.note].filter(Boolean).join(" · "); p._note = [p._note, r.note].filter(Boolean).join(" · "); } ok.push({ date: day.date, casa: c, personal: p, rows: r.rows, by: r.by, note: r.note }); return; }
      c._conf = p._conf = true;
      const s0 = Math.max(c.s, p.s), z = Math.min(c.e, p.e);
      (c._ov = c._ov || []).push([s0, z]); (p._ov = p._ov || []).push([s0, z]);
      out.push({ date: day.date, casa: c, personal: p });
    };
    // Comune contro personale (come prima)...
    for (const c of timed.filter((e) => e.owner === "casa")) for (const p of timed.filter((e) => e.owner !== "casa" && e.s < c.e && c.s < e.e)) pair(c, p);
    // ...e due impegni dello stesso calendario (stessa persona, o entrambi del Comune) che si sovrappongono
    const by = {};
    for (const e of timed) (by[e.owner] = by[e.owner] || []).push(e);
    for (const list of Object.values(by)) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) if (list[x].s < list[y].e && list[y].s < list[x].e) pair(list[x], list[y]);
  }
  // impegno di un figlio (es. visita medica) dentro il suo orario scolastico: conflitto con la scuola
  if (kidKeys().length) for (const day of w.days) {
    const bands = availOn(day.date).work.filter((b) => OWN[b.o] === "k" && !b.free);
    if (!bands.length) continue;
    for (const e of day.events) {
      if (e.allDay || isProposal(e) || OWN[e.owner] !== "k") continue;
      const d0 = new Date(e.s), m0 = d0.getHours() * 60 + d0.getMinutes(), m1 = m0 + Math.round((e.e - e.s) / 60000);
      for (const b of bands.filter((x) => x.o === e.owner && m0 < x.e && x.s < m1)) {
        e._conf = true;
        (e._ov = e._ov || []).push([e.s + (Math.max(m0, b.s) - m0) * 60000, e.s + (Math.min(m1, b.e) - m0) * 60000]);
        e._note = [e._note, `Scuola ${hm0(b.s)}–${hm0(b.e)}`].filter(Boolean).join(" · ");
      }
    }
  }
  out.ok = ok;
  return out;
}
/** Classe del segno sull'evento: rosso se resta almeno un conflitto, altrimenti neutro se ha solo coppie gestite. */
const mark = (e) => (e._conf ? " cnf" : e._ok ? " okc" : "");

/* ---------- Copertura degli orari critici ----------
   Motore condiviso con il server: coverage.js (generato da familycalendar/supabase/functions/_shared/coverage.ts).
   Per ogni turno: icona del tipo, ora, figlio — filo — chi lo copre davvero (principale o sostituto del giorno).
   Verde coperto, giallo sostituto o da confermare, rosso scoperto. Due rese a scelta: in alto nel giorno, o sull'ora.
   Senza turni (o senza la pagina Famiglia) la riga non compare. Testi: COVERAGE.COVERAGE_TEXT (un solo punto). */
const CT = () => COVERAGE.COVERAGE_TEXT;
const covMode = () => (localStorage.getItem("covMode") === "time" ? "time" : "top");
const SHIELD = SVG('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', 14);
const PIN_IC = SVG('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', 14);
const TOP_IC = SVG('<path d="M4 4h16"/><path d="M12 20V9M7 14l5-5 5 5"/>', 14);
const CROSS = SVG('<path d="M6 6l12 12M18 6L6 18"/>', 11);
const FLAG = SVG('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>', 11); // «Ci sono io»
const HELP_IC = SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v6"/><path d="M12 16.5v.5"/>', 16); // «Chiedi aiuto»
const NO_IC = SVG('<path d="M6 6l12 12M18 6L6 18"/>', 16);
const EXIT_IC = SVG('<path d="M6 6l12 12M18 6L6 18"/>', 16); // «Non ci sono»: una X, non la freccia (che e' l'uscita da scuola)
const FLAG_B = SVG('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>', 16);
const whoK = (w) => (w ? (w.type === "member" ? "m:" : "s:") + w.id : "");
/** Occorrenze della settimana mostrata, per giorno (e per chiave turno|giorno, per il dettaglio). */
function coverageOf(w) {
  state.covOcc = {};
  if (!state.cov || !window.COVERAGE || !window.FAM || !w.days.length) return null;
  const by = {};
  state.covIn = { ...state.cov.input, events: w.cov || [] }; // con gli eventi della settimana (serve anche al dettaglio)
  for (const o of COVERAGE.computeCoverage(state.covIn, w.days[0].date, w.days.length)) {
    (by[o.date] = by[o.date] || []).push(o);
    state.covOcc[o.slotId + "|" + o.date] = o;
  }
  return by;
}
/** Icona del turno: attivita' + freccia della direzione (dal turno; ripiego sul tipo). */
const slotIcOf = (o) => { const sl = state.cov && state.cov.input.slots.find((z) => z.id === o.slotId); return sl ? FAM.slotIc(sl) : FAM.slotIcon(o.kind); };
const covTime = (o) => COVERAGE.shortTime(o.at, state.cov.input.timezone);
const covMin = (o) => { const d = new Date(o.at); return d.getHours() * 60 + d.getMinutes(); };
const covForcedTxt = (o) => (o.forced ? [o.forced.leavesAt ? `${CT().ui.leavesAt} ${o.forced.leavesAt}` : "", o.forced.note].filter(Boolean) : []);
const covWhy = (o) => [CT().status[o.status], ...covForcedTxt(o), ...new Set(o.reasons.map((r) => COVERAGE.describe(r, state.cov.input)))].join(" · ");
/** «Ci sono io»: bandierina dopo chi copre; contorno rosso se chi ha forzato copre gia' un altro turno sovrapposto. */
const covClash = (o) => (o.status === "forced" && o.reasons.some((r) => r.code === "double") ? " clash" : "");
/** Figlio — filo — responsabile (o croce rossa se scoperto). */
const covLink = (o, big, full) => `<span class="cov-link">${FAM.who({ type: "member", id: o.childId }, big, full)}<i class="cov-line"></i>${o.responsible ? `<span class="cov-r">${FAM.who(o.responsible, big, full)}</span>` : `<i class="cov-x">${CROSS}</i>`}</span>`;
const covChip = (o, extra = "") => `<button class="cov s-${o.status}${covClash(o)}${extra}" data-cov="${esc(o.slotId + "|" + o.date)}" title="${esc(covWhy(o))}">${slotIcOf(o)}<b>${esc(covTime(o))}</b>${covLink(o)}${o.status === "forced" ? `<i class="cov-fx">${FLAG}</i>` : ""}</button>`;
const covInRange = (o) => { const m = covMin(o); return m >= R0 && m <= R1; };
/** Interruttore della resa (solo quando ci sono turni). */
const covCtl = () => `<div class="seg covseg" role="group" aria-label="${esc(CT().title)}"><span class="covlab" title="${esc(CT().title)}">${SHIELD}${state.cov.demo ? `<small>${esc(CT().ui.preview)}</small>` : ""}</span>${[["top", TOP_IC, CT().ui.modeTop], ["time", PIN_IC, CT().ui.modeTime]].map(([k, ic, l]) =>
  `<button data-covmode="${k}" aria-pressed="${covMode() === k}" title="${esc(l)}" aria-label="${esc(l)}">${ic}</button>`).join("")}</div>`;
/** Elenco: riga in cima al giorno, oppure una corsia della striscia con i turni sull'ora. */
function covListHtml(list) {
  if (!list || !list.length) return "";
  if (covMode() === "top") return `<div class="covrow">${list.map((o) => covChip(o)).join("")}</div>`;
  const rows = [];
  const pins = list.map((o) => {
    const l = pct(covMin(o));
    let r = rows.findIndex((end) => end <= l);
    if (r < 0) { r = rows.length; rows.push(0); }
    rows[r] = l + (isMobile() ? 34 : 16);
    return `<div class="covpin-l" style="left:${l}%;top:${r * 30}px">${covChip(o, " pin")}</div>`;
  }).join("");
  return `<div class="covlane" style="height:${rows.length * 30}px">${pins}</div>`;
}

/** Scala delle ore, ripetuta su ogni giorno: 7, 9, 12, 16, 22 (le ore critiche in grassetto). */
const axisHtml = () => `<div class="axis" aria-hidden="true">${[7, 9, 12, 16, 22].map((h) => `<span style="left:${pct(h * 60)}%">${h}</span>`).join("")}</div>`;
const legendHtml = () => `<div class="legend" aria-label="${t("legend.label")}">${[["f", "francesco"], ["a", "alice"], ["c", "casa"]].map(([k, o]) => `<span class="lg lg-${k}"><i class="sw ${k}"></i>${esc(NAME[o])}</span>`).join("")}${kidKeys().map((o) => `<span class="lg lg-k"><i class="sw k"></i>${esc(NAME[o] || o)}</span>`).join("")}<span class="lg lg-prop"><i class="sw prop"></i>${t("legend.proposal")}</span><span class="lg lg-cnf"><i class="sw cnf"></i>${t("legend.conflict")}</span></div>`;

function dayCard(day, cov) {
  const d = new Date(day.date + "T12:00");
  const open = !state.open.has("-" + day.date); // tutti aperti, finche' non li chiudi tu
  const allDay = day.events.filter((e) => e.allDay);
  const timed = day.events.filter((e) => !e.allDay);
  const all = allDay.length ? `<div class="allday">${t("day.allDay", {list: allDay.map((e) => esc(e.title)).join(", ")})}</div>` : "";
  const rows = (list) => list.map((e) =>
    `<div class="ev${mark(e)}" data-reg="${regEv(e, day.date)}"${e._note ? ` title="${esc(e._note)}"` : ""}>${whoName(e.owner)}<span class="t">${esc(e.time)}</span><span>${esc(e.title)}${e.location ? `<small>${esc(e.location)}</small>` : ""}</span></div>`).join("");
  const body = (day.places.length ? `<div class="places">${day.places.map(esc).join(" · ")}</div>` : "") + (day.events.length ? rows(allDay.concat(timed)) : '<div class="nothing">' + t("day.none") + '</div>');
  const tone = day.today ? " today" : "";
  return `<article class="sez day${tone}${open ? " open" : ""}" data-date="${day.date}">
    <button class="dayhead" aria-expanded="${open}"><span>${cap(d.toLocaleDateString(locale(), { weekday: "long" }))} <b>${d.getDate()}</b>${day.today ? '<em class="oggi">' + t("day.today") + '</em>' : ""}</span><span class="chev">${open ? "−" : "+"}</span></button>
    <i class="bar"></i>${cov && covMode() === "top" ? covListHtml(cov) : ""}
    <div class="strip-wrap">${axisHtml()}${cov && covMode() === "time" ? covListHtml(cov) : ""}${lanes(day)}</div>${all}
    <div class="detail">${body}</div>
  </article>`;
}

const filtered = (w0) => (state.hideOwner.size ? { ...w0, days: w0.days.map((d) => ({ ...d, events: d.events.filter((e) => !state.hideOwner.has(e.owner)) })) } : w0);
/** Solo l'HTML della settimana in state.week (niente scritture sulla pagina): serve anche alle anteprime dello scorrimento. */
function weekHtml() {
  const w = filtered(state.week);
  const confl = markConflicts(w);
  const day = (iso) => cap(new Date(iso + "T12:00").toLocaleDateString(locale(), { weekday: "short", day: "numeric" }));
  const conflictCards = confl.length ? `<div class="card alert cnf wide" role="alert"><div class="et">${t("conflict.title")}<em>${confl.length}</em></div><table class="ctab"><thead><tr><th>${t("conflict.day")}</th><th></th><th></th><th></th>${state.canConfirm ? "<th></th>" : ""}</tr></thead><tbody>${confl.map((c) => `<tr><td class="d">${day(c.date)}</td><td class="cdel">${stack(c.casa)}${delCtl(c.casa.id)}</td><td>${CLASH_ICON}</td><td class="cdel">${stack(c.personal)}${delCtl(c.personal.id)}</td>${state.canConfirm ? `<td class="act">${rsvCtl(c)}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : "";
  const alerts = conflictCards + rsvList(confl.ok, day) + (atStart() ? state.alerts.map((a) => `<div class="card alert"><div class="et">${t("conflict.alert")}</div><b>${cap(a.weekday)} ${new Date(a.date + "T12:00").getDate()}</b>: ${t("conflict.both", { hours: a.hours.map((h) => String(h).padStart(2, "0") + ":00").join(t("conflict.bothSep")) })}</div>`).join("") : "");
  const cov = coverageOf(w);
  // «+ impegno» per i figli senza calendario collegato (solo adulti, solo se in famiglia ci sono figli)
  const kidNew = state.canConfirm && window.FAM && FAM.newChildEvent && kidKeys().length ? `<div class="seg covseg"><button type="button" id="kid-new" title="${t("kid.new")}" aria-label="${t("kid.new")}">${SVG('<path d="M12 5v14M5 12h14"/>', 18)}</button></div>` : "";
  const toggle = `<div class="me">${viewSeg("vseg")}${cov ? covCtl() : ""}${workCtl()}${kidNew}${legendHtml()}</div>`;
  return alerts + toggle + (state.view === "grid" ? gridWeek(w, cov) : w.days.map((d) => dayCard(d, cov && cov[d.date])).join(""));
}

function renderWeek() {
  const w0 = state.week; state.railMo = 0;
  const w = filtered(w0), n = w.days.length;
  const first = new Date(w.first + "T12:00"), last = new Date(first.getTime() + (n - 1) * 864e5);
  if (!window.FJ_TITOLO) { // con il bundle titolo e sottotitolo li disegna Preact (web/src/guscio/Titolo.tsx)
  $("title").textContent = atStart() ? (n === 7 ? t("week.thisWeek") : t("week.nextDays")) : first.toLocaleDateString(locale(), { day: "numeric", month: "long" });
  $("subtitle").textContent = `${first.getMonth() === last.getMonth() ? first.getDate() : first.toLocaleDateString(locale(), { day: "numeric", month: "long" })}–${last.toLocaleDateString(locale(), { day: "numeric", month: "long" })}`; // «28 dicembre–3 gennaio», non «28–3 gennaio»
  }
  const mon = (d) => d.toLocaleDateString(locale(), { month: "short" }).replace(".", "").toUpperCase();
  const shortR = first.getMonth() === last.getMonth() ? `${first.getDate()}–${last.getDate()} ${mon(last)}` : `${first.getDate()} ${mon(first)}–${last.getDate()} ${mon(last)}`;
  const lm = (d) => d.toLocaleDateString(locale(), { month: "long" });
  const longR = first.getMonth() === last.getMonth() ? `${first.getDate()}–${last.getDate()} ${lm(last)} ${last.getFullYear()}` : `${first.getDate()} ${lm(first)} – ${last.getDate()} ${lm(last)} ${last.getFullYear()}`;
  setNavRange(shortR, longR, isoWeek(first));
  if (!GUSCIO()) $("today").hidden = atStart();
  document.querySelector("main").classList.toggle("wide", state.view === "grid");
  // Stesso disegno di prima (succede dopo uno swipe: loadAll ridisegna dati identici): non si riscrive, niente lampo.
  // data-reg e' un contatore che cresce a ogni disegno, non conta; il nodo salvato garantisce che #view non sia stato toccato da altro.
  if (window.FJ_MIGRATE && FJ_MIGRATE.has("week") && window.FJ_SETTIMANA && FJ_SETTIMANA.pronta()) { /* il corpo lo disegna Preact (web/src/pagine/Settimana.tsx) all'evento «fj:render» */ }
  else {
  const html = weekHtml(), sig = html.replace(/ data-reg="\d+"/g, ""), vw = $("view");
  if (!(state.weekSig === sig && state.weekEl && vw.firstElementChild === state.weekEl && vw.dataset.sigTab === "week")) {
    vw.innerHTML = html; vw.dataset.sigTab = "week"; state.weekSig = sig; state.weekEl = vw.firstElementChild;
  }
  if (state.view === "grid") scrollToNow();
  }
  renderRail(w0);
  renderViewBar();
}

/* ---------- Griglia oraria (come Google Calendar) ---------- */
let H = 52; // altezza di un'ora in pixel (minore sul telefono)
const OWN = { francesco: "f", alice: "a", casa: "c" };
const PENCIL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>';
/** Figli (da supa.js): nome e colore «k» nella vista, cosi' i loro impegni compaiono come quelli degli adulti. */
const kidKeys = () => (window.SUPA && SUPA.kids ? SUPA.kids.map((k) => k.key).filter((k) => k && !["francesco", "alice", "casa"].includes(k)) : []);
function registerKids() { if (window.SUPA && SUPA.kids) for (const k of SUPA.kids) if (k.key && !OWN[k.key]) { OWN[k.key] = "k"; NAME[k.key] = k.name; } }
const isProposal = (e) => String(e.title || "").trim().endsWith("?"); // regola di progetto: titolo con "?" = proposta (tratteggiata)

function layoutDay(events) {
  const evs = events.filter((e) => !e.allDay && e.e > R0 && e.s < R1)
    .map((e) => ({ ...e, s: Math.max(e.s, R0), e: Math.min(e.e, R1) }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const out = [];
  let cluster = [], end = 0;
  const flush = () => {
    const cols = [];
    for (const ev of cluster) {
      let i = cols.findIndex((c) => c <= ev.s);
      if (i < 0) { i = cols.length; cols.push(0); }
      cols[i] = ev.e; ev.col = i;
    }
    cluster.forEach((ev) => { ev.n = cols.length; });
    // Troppi eventi sovrapposti diventano illeggibili: li raggruppo in un blocco "N eventi" che si espande al clic.
    if (cluster.length >= (isMobile() ? 2 : 3)) {
      out.push({ group: true, items: cluster.map((c) => ({ ...c, col: 0, n: 1 })), s: Math.min(...cluster.map((c) => c.s)), e: Math.max(...cluster.map((c) => c.e)), col: 0, n: 1 });
    } else out.push(...cluster);
    cluster = [];
  };
  for (const ev of evs) {
    if (cluster.length && ev.s >= end) { flush(); end = 0; }
    cluster.push(ev); end = Math.max(end, ev.e);
  }
  if (cluster.length) flush();
  return out;
}

/** Fasce di lavoro e periodi «fuori» (da Famiglia) di una data, per persona. */
const SUITCASE = SVG('<rect x="5" y="8" width="14" height="10"/><path d="M10 8V5h4v3M8 18v2M16 18v2"/>', 13);
function availOn(date) {
  const out = { work: [], away: [] }, A = window.FAM && FAM.availability ? FAM.availability() : null;
  if (!A) return out;
  const wd = new Date(date + "T12:00").getDay() || 7, mn = (t) => { const [h, m] = String(t).slice(0, 5).split(":").map(Number); return h * 60 + m; };
  const inv = {}; for (const [mid, o] of Object.entries(A.key || {})) inv[o] = mid;
  registerKids();
  for (const o of ["francesco", "alice", ...kidKeys()]) {
    if (!OWN[o] || state.hideOwner.has(o)) continue;
    const ov = (A.over || []).find((z) => z.member_id === inv[o] && z.on_date === date), mid = inv[o];
    if (ov) { if (ov.starts) out.work.push({ o, mid, date, s: mn(ov.starts), e: mn(ov.ends), note: ov.note || t("avail.dayHours"), ex: true }); else out.work.push({ o, mid, date, s: 0, e: 0, note: ov.note || t("avail.free"), ex: true, free: true }); continue; }
    for (const x of A.work) if (A.key[x.member_id] === o && (x.weekdays || []).includes(wd) && (!x.week_parity || !window.COVERAGE || ((p) => p === null || p === x.week_parity)(COVERAGE.weekParityOf(date, x.parity_from)))) out.work.push({ o, mid, date, s: mn(x.starts), e: mn(x.ends), note: x.label || "" });
  }
  for (const x of A.away) { const o = A.key[x.member_id]; if (OWN[o] && o !== "casa" && !state.hideOwner.has(o) && date >= x.from_date && date <= x.to_date) out.away.push({ o, all: !x.from_time, s: x.from_time ? mn(x.from_time) : 0, e: x.to_time ? mn(x.to_time) : 1440, note: x.note || "" }); }
  return out;
}
const showWork = () => localStorage.getItem("showWork") !== "0";
const IC_WORK = SVG('<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>', 18);
const workCtl = () => `<div class="seg covseg" role="group" aria-label="${t("work.group")}"><button type="button" data-showwork="1" aria-pressed="${showWork()}" title="${t("work.toggle")}" aria-label="${t("work.group")}">${IC_WORK}</button></div>`;
const hm0 = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function gridWeek(w, cov) {
  state.laid = {};
  H = isMobile() ? 36 : 52;
  const n = w.days.length;
  const hours = [];
  for (let h = 7; h <= 22; h++) hours.push(h);
  const nowMin = (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
  const heads = w.days.map((day) => {
    const d = new Date(day.date + "T12:00");
    // stato del giorno (da oggi in poi): rosso = conflitto o turno scoperto, giallo = da confermare (proposte, turni incerti), verde = tutto ok
    const occ = (cov && cov[day.date]) || [], todayIso = new Date().toLocaleDateString("sv-SE");
    const st = day.date < todayIso ? "" : day.events.some((e) => e._conf) || occ.some((o) => o.status === "uncovered") ? "bad"
      : day.events.some((e) => isProposal(e) && !e.confirmed) || occ.some((o) => o.status === "tentative") ? "warn" : day.today ? "ok" : ""; // verde solo oggi
    const stTip = { bad: t("st.bad"), warn: t("st.warn"), ok: t("st.ok") }[st] || "";
    return `<div class="gh${day.today ? " today" : ""}${st ? " st-" + st : ""}"${stTip ? ` title="${stTip}"` : ""}${window.FAM && FAM.canEditDay && FAM.canEditDay() ? ` data-wod="${day.date}"` : ""}><span>${d.toLocaleDateString(locale(), { weekday: "short" })}</span><div class="gh-n"><b>${d.getDate()}</b>${st === "bad" ? '<i class="gh-alert" aria-label="' + t("st.conflictAria") + '"><svg viewBox="0 0 20 18" width="20" height="18" aria-hidden="true"><path d="M10 1L19.5 17.5H0.5Z" style="fill:var(--red)"/><path d="M10 6.5V12" stroke="#fff" stroke-width="2.4" fill="none"/><rect x="8.8" y="13.6" width="2.4" height="2.4" fill="#fff"/></svg></i>' : st === "warn" ? '<i class="gh-alert" aria-label="' + t("st.toConfirmAria") + '"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="17" style="fill:var(--panel);stroke:var(--gold)" stroke-width="3" stroke-dasharray="3.4 2.2"/><path d="M7.4 8a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.1 1-1.1 1.8v.6" style="stroke:var(--ink)" stroke-width="2.3" fill="none" stroke-linecap="square"/><rect x="8.85" y="14" width="2.3" height="2.3" style="fill:var(--ink)"/></svg></i>' : ""}</div>${wlHtml(day)}</div>`;
  }).join("");
  // Riga «tutto il giorno»: un impegno di piu' giorni e' UNA barra che attraversa le colonne (titolo una volta sola); fuori casa come barra con la valigia.
  const grp = new Map(), addG = (key, i, item) => { if (!grp.has(key)) grp.set(key, { item, days: [] }); grp.get(key).days.push(i); };
  w.days.forEach((day, i) => {
    for (const x of availOn(day.date).away.filter((z) => z.all)) addG("aw|" + x.o + "|" + x.note, i, { cls: `away o-${OWN[x.o]}`, title: x.note ? t("cal.awayNote", { name: NAME[x.o], note: x.note }) : t("cal.away", { name: NAME[x.o] }), html: `${SUITCASE}<b>${esc(x.note || t("cal.out"))}</b>` });
    // la barra si apre come un evento normale (dettaglio: proposte da confermare, descrizione, luogo); stessa chiave per le copie
    for (const e of day.events.filter((z) => z.allDay)) { const key = "ev|" + (e.k || e.id || e.owner + e.title); if (!grp.has(key)) addG(key, i, { reg: regEv(e, day.date), cls: `o-${OWN[e.owner] || "c"}${isProposal(e) ? " prop" : ""}${mark(e)}`, title: e.title, html: (e.confirmed ? CHECK_S : "") + esc(e.title) }); else addG(key, i); }
  });
  const runs = [];
  for (const g of grp.values()) { let s = g.days[0], p = s; for (const d of [...g.days.slice(1), null]) { if (d !== null && d === p + 1) { p = d; continue; } runs.push({ s, len: p - s + 1, item: g.item }); s = d; p = d; } }
  runs.sort((x, y) => x.s - y.s || y.len - x.len);
  const lanes = []; for (const r of runs) { let l = lanes.findIndex((end) => end < r.s); if (l < 0) l = lanes.length; lanes[l] = r.s + r.len - 1; r.lane = l; }
  const R = Math.max(lanes.length, 1);
  const alls = `<div class="gallrow" style="--n:${n}">${w.days.map((d, k) => `<i class="gc" style="grid-column:${k + 1};grid-row:1 / span ${R}"></i>`).join("")}${runs.map((r) => `<span class="${r.item.cls}${r.len > 1 ? " multi" : ""}"${r.item.reg !== undefined ? ` data-reg="${r.item.reg}" role="button" tabindex="0"` : ""} style="grid-column:${r.s + 1} / span ${r.len};grid-row:${r.lane + 1}" title="${esc(r.item.title)}">${r.item.html}</span>`).join("")}</div>`;
  // Copertura in alto: una riga sotto «24h». Sull'ora: i turni stanno nella colonna, qui restano solo quelli fuori dalle 7-22.
  const top = (day) => ((cov && cov[day.date]) || []).filter((o) => covMode() === "top" || !covInRange(o));
  // una riga per figlio: il nome compare una volta sola nella colonna a sinistra, poi i suoi turni giorno per giorno
  const kids = [...new Set(w.days.flatMap((d) => top(d).map((o) => o.childId)))];
  // la colonna a sinistra si adatta al nome piu' lungo (almeno 48px): il nome sta su una riga, senza spazio vuoto
  const kidName = (id) => { const m = FAM.who({ type: "member", id }, false, true).match(/>([^<]*)</); return m ? m[1] : ""; };
  const gw = cov && kids.length ? Math.min(96, Math.max(48, Math.round(Math.max(...kids.map((k) => kidName(k).length)) * 8.6) + 30)) : 48;
  const covRow = cov && kids.length ? kids.map((kid, ki) => `<div class="gcorner cov-l cov-kid${ki === kids.length - 1 ? " last" : ""}" title="${esc(CT().title)}">${FAM.who({ type: "member", id: kid }, false, true)}</div>${w.days.map((day) => `<div class="gcov${ki === kids.length - 1 ? " last" : ""}">${top(day).filter((o) => o.childId === kid).map((o) => covChip(o, " nokid")).join("")}</div>`).join("")}`).join("") : "";
  const gutter = `<div class="gut" style="height:${(22 - 7) * H}px">${hours.map((h) => `<span style="top:${(h - 7) * H}px">${h}:00</span>`).join("")}</div>`;
  const cols = w.days.map((day) => {
    // turni sull'ora: corsia stretta a destra (26px) riservata alle linguette, gli eventi si restringono e non vengono coperti
    const lane = cov && covMode() === "time" && (cov[day.date] || []).some(covInRange) ? 26 : 0;
    const laid = layoutDay(day.events);
    state.laid[day.date] = laid;
    const evs = laid.map((e, i) => {
      const top = ((e.s - R0) / 60) * H, h = Math.max(((e.e - e.s) / 60) * H, 22);
      if (e.group) {
        const gid = `${day.date}:${i}`, open = state.openGroups.has(gid);
        const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
        const span = `${hm(e.s)}–${hm(e.e)}`;
        const stripes = e.items.map((c) => `<i class="o-${OWN[c.owner]}"></i>`).join("");
        const head = `<button class="gh2" data-grp="${gid}" aria-expanded="${open}"><span class="stripes">${stripes}</span><b>${t("grp.count", {n: e.items.length})}</b><small>${span}</small><em>${open ? "−" : "+"}</em></button>`;
        const rows = open ? `<div class="fan${w.days.indexOf(day) === w.days.length - 1 ? " fl" : ""}">` + e.items.map((c, j) => `<button class="gi o-${OWN[c.owner]}${isProposal(c) ? " prop" : ""}${mark(c)}" data-d="${day.date}" data-i="${i}" data-j="${j}"><b>${c.confirmed ? CHECK_S : ""}${esc(c.title)}</b><small>${esc(c.time)}</small></button>`).join("") + "</div>" : "";
        return `<div class="gev grp${open ? " open" : ""}${e.items.some((c) => c._conf) ? " cnfg" : ""}" style="top:${top}px;height:${h}px;left:1px;width:calc(100% - ${lane + 3}px)">${head}${rows}</div>`;
      }
      const ov = (e._ov || []).map(([a, z]) => `<u class="ov" style="top:${((a - e.s) / 60) * H}px;height:${((z - a) / 60) * H}px"></u>`).join("");
      return `<button class="gev o-${OWN[e.owner]}${isProposal(e) ? " prop" : ""}${mark(e)}"${e._note ? ` title="${esc(e._note)}"` : ""} data-d="${day.date}" data-i="${i}" style="top:${top}px;height:${h}px;z-index:${e.e - e.s < 90 ? 4 : e.e - e.s < 240 ? 3 : 2};left:calc(${e.col / e.n} * (100% - ${lane}px) + 1px);width:calc((100% - ${lane}px) / ${e.n} - 3px)"><b>${e.confirmed ? CHECK_S : ""}${esc(e.title)}</b><small>${esc(e.time)}</small>${ov}</button>`;
    }).join("");
    // Linea dell'ora corrente come in Google Calendar: marcata con il pallino sul giorno di oggi, sottile sugli altri giorni della settimana.
    const showNow = w.days.some((d) => d.today) && nowMin >= R0 && nowMin <= R1;
    const now = showNow ? `<i class="now${day.today ? " today" : ""}"${day.today ? ' id="now"' : ""} style="top:${((nowMin - R0) / 60) * H}px"></i>` : "";
    // il filo sta all'ora vera; i chip troppo vicini scendono sotto il precedente, cosi' restano leggibili
    let below = -Infinity;
    const pins = cov && covMode() === "time" ? (cov[day.date] || []).filter(covInRange).map((o) => {
      const y = ((covMin(o) - R0) / 60) * H, chipTop = Math.max(0, below - y); // il turno parte dalla linea dell’ora, come un evento
      below = y + chipTop + 24;
      return `<div class="covpin slim s-${o.status}" style="top:${y}px">${covChip(o, " pin").replace('class="cov ', `style="top:${chipTop}px" class="cov `)}</div>`;
    }).join("") : "";
    // ombreggiatura: al lavoro = tinta leggera nel colore della persona, fuori = tinta piu' marcata (si nasconde dal pulsante in alto)
    const av = showWork() ? availOn(day.date) : { work: [], away: [] };
    const band = (b, k) => { const s0 = Math.max(b.s, R0), e0 = Math.min(b.e, R1); if (b.free) return `<i class="wk free o-${OWN[b.o]}" style="top:0;height:22px"><b data-wo="${b.mid}|${b.date}" title="${esc(t("avail.freeOf", { name: NAME[b.o] }) + (b.note && b.note !== t("avail.free") ? ' · ' + b.note : ''))}">${t("avail.freeBand", {name: esc(NAME[b.o])})}</b></i>`; const kid = OWN[b.o] === "k"; return e0 <= s0 ? "" : `<i class="${k} o-${OWN[b.o]}" style="top:${((s0 - R0) / 60) * H}px;height:${((e0 - s0) / 60) * H}px" title="${esc(t(k === "wk" ? (kid ? "avail.school" : "avail.work") : "avail.away", { name: NAME[b.o], from: hm0(b.s), to: hm0(b.e) }) + (b.note ? " · " + b.note : ""))}"><b${b.mid ? ` data-wo="${b.mid}|${b.date}"` : ""}>${esc(t(k === "wk" ? (kid ? "avail.bandSchool" : "avail.bandWork") : "avail.bandAway", { name: NAME[b.o] }))}</b></i>`; };
    const bands = av.work.map((b) => band(b, "wk")).join("") + av.away.map((b) => band(b, "aw")).join("");
    return `<div class="gcol${day.today ? " today" : ""}" style="height:${(22 - 7) * H}px">${bands}${evs}${pins}${now}</div>`;
  }).join("");
  return `<div class="calwrap"><div class="cal${n === 7 ? " n7" : ""}${n === 1 ? " n1" : ""}" style="--h:${H}px;grid-template-columns:${gw}px repeat(${n},minmax(0,1fr));${n === 7 ? "min-width:780px" : ""}"><div class="gcorner"></div>${heads}${runs.length ? `<div class="gcorner allday-l" title="${t("day.allDayTitle")}">24h</div>${alls}` : `<div class="gsep"></div>`}${covRow}${gutter}${cols}</div></div>`;
}

/** Fa scorrere la linea dell'ora corrente: la riposiziona ogni 30 secondi. */
function tickNow() {
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  const hh = isMobile() ? 36 : 52; // stessa altezza di un'ora della griglia (web/src/settimana/griglia.tsx)
  document.querySelectorAll(".now").forEach((el) => { el.style.top = ((Math.min(Math.max(m, R0), R1) - R0) / 60) * hh + "px"; el.hidden = m < R0 || m > R1; });
}
setInterval(tickNow, 30000);

function scrollToNow() {
  const n = $("now");
  if (n && !state.scrolled) { state.scrolled = true; n.scrollIntoView({ block: "center" }); }
}

/* Campi in piu' dell'evento di Google (0026): luogo con mappa, videochiamata, partecipanti, descrizione, apri in Google.
   La descrizione di Google puo' contenere HTML: si tiene solo il testo (a capo compresi) e i link diventano cliccabili. */
const IC_VIDEO = SVG('<path d="M3 7h12v10H3zM15 10l6-3v10l-6-3"/>', 16);
const IC_EXT = SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', 16);
const IC_PPL = SVG('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6"/>', 16);
const plainText = (h) => { const d = new DOMParser().parseFromString("<body>" + String(h).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li)>/gi, "\n"), "text/html").body; return (d.textContent || "").replace(/\n{3,}/g, "\n\n").trim(); };
const linkify = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.length > 48 ? u.slice(0, 45) + "…" : u}</a>`);
const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? esc(u) : "");
function evExtras(e) {
  const out = [];
  if (e.location) out.push(`<a class="evx" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}" target="_blank" rel="noopener noreferrer">${IC_PIN}<span>${esc(e.location)}</span></a>`);
  if (safeUrl(e.meet)) out.push(`<a class="evx" href="${safeUrl(e.meet)}" target="_blank" rel="noopener noreferrer">${IC_VIDEO}<span>${t("ev.video")}</span></a>`);
  const att = (e.attendees || []).filter((a) => a && (a.name || a.email));
  if (att.length) out.push(`<div class="evx ppl">${IC_PPL}<span class="chips">${att.slice(0, 12).map((a) => `<span class="fm-tag at-${esc(a.status || "")}" title="${esc(a.email || "")}">${esc(a.name || String(a.email).split("@")[0])}</span>`).join("")}${att.length > 12 ? `<span class="fm-tag">+${att.length - 12}</span>` : ""}</span></div>`);
  const d = e.description ? plainText(e.description) : "";
  if (d) out.push(`<div class="evdesc">${linkify(d)}</div>`);
  if (safeUrl(e.link)) out.push(`<a class="evx dim" href="${safeUrl(e.link)}" target="_blank" rel="noopener noreferrer">${IC_EXT}<span>Google Calendar</span></a>`);
  return out.length ? `<div class="evxs">${out.join("")}</div>` : "";
}

function showEvent(e, date) {
  if (window.FJ_DETTAGLIO) return FJ_DETTAGLIO.evento(e, date); // Preact (web/src/dettaglio)
  state.evKey = null;
  $("ev-body").innerHTML = `<div class="et">${esc(NAME[e.owner] || "")} · ${dayLabel(date)}</div><h2>${esc(e.title)}</h2><p class="meta">${esc(e.time)}</p>` + evExtras(e)
    + (e.app && e.id && state.canConfirm && window.FAM && FAM.editChildEvent ? `<div class="cfm-row"><button type="button" class="btn" data-kidedit="${esc(e.id)}">${PENCIL}<span>${t("ev.edit")}</span></button></div>` : "")
    + (e._note ? `<p class="rnote-show">${CHECK_S}${esc(e._note)}</p>` : "")
    + (e.confirmed ? confirmedCtl(e.confirmed.eventId, e.owner, delCtl(e.id)) : isProposal(e) ? confirmCtl(e.id, delCtl(e.id)) : (state.canConfirm || state.hidden) && e.id ? `<div class="cfm-row">${delCtl(e.id)}</div>` : "");
  openEv();
}

/** Dettaglio di un turno: chi lo copre e perche', la catena con lo stato di ognuno e, per gli adulti, il sostituto per quel giorno. */
function showCoverage(key) {
  if (window.FJ_DETTAGLIO) return FJ_DETTAGLIO.turno(key);
  const o = state.covOcc && state.covOcc[key];
  if (!o) return;
  state.evKey = key; // per ridisegnare il pannello dopo le modifiche in Famiglia
  const T = CT(), inp = state.covIn, slot = inp.slots.find((z) => z.id === o.slotId) || {};
  const car = o.vehicleId ? inp.vehicles.find((v) => v.id === o.vehicleId) : null;
  const say = (list) => [...new Set(list.map((r) => COVERAGE.describe(r, inp)))].map(esc).join(" · ");
  const tags = `<div class="chips">${slot.location ? `<span class="fm-tag">${esc(slot.location)}</span>` : ""}<span class="fm-tag" title="${esc(T.ui.travel)}">${FAM.icon("road")}<b>${esc(slot.travelMinutes)}'</b></span>${slot.needsCar ? `<span class="fm-tag ${o.vehicleId ? "car" : "bad"}" title="${esc(T.ui.car)}">${FAM.icon("car")}${car ? `<b>${esc(car.name)}</b>` : ""}</span>` : ""}</div>`;
  // Solo per questo giorno: TUTTE le persone (prima la catena del turno, poi gli altri adulti e le figure di supporto), anche se
  // occupate. Me stesso = «Ci sono io» (copro io anche se il calendario mi da' occupato); un altro occupato = «da confermare».
  const me = state.cov.me, open = o.date >= new Date().toLocaleDateString("sv-SE");
  const canPick = state.cov.canSub && open;
  const cand = canPick ? COVERAGE.possibleSubstitutes(inp, o.slotId, o.date) : [];
  const freeK = new Set(cand.filter((x) => ["covered", "substitute"].includes(x.occurrence.status) && x.occurrence.responsible && whoK(x.occurrence.responsible) === whoK(x.who)).map((x) => whoK(x.who)));
  const cur = canPick ? (inp.overrides || []).find((x) => x.slotId === o.slotId && x.date === o.date) : null;
  const forcedMe = !!(o.forced && me && o.forced.memberId === me);
  const curK = forcedMe ? "m:" + me : cur ? (cur.memberId ? "m:" + cur.memberId : "s:" + cur.supportId) : "";
  const whoFromK = (k) => COVERAGE.whoFromKey(k);
  const list = o.checks.map((c) => ({ who: c.who, c }));
  if (canPick) {
    const has = (k) => list.some((x) => whoK(x.who) === k);
    for (const m of inp.members) if (m.role === "adult" && m.id !== o.childId && !has("m:" + m.id)) list.push({ who: { type: "member", id: m.id }, c: null });
    for (const s of inp.support) if (!has("s:" + s.id)) list.push({ who: { type: "support", id: s.id }, c: null });
  }
  const chain = list.map(({ who: w, c }) => {
    const k = whoK(w), isMe = k === "m:" + me;
    const pick = canPick && (!isMe || state.cov.canForce) && !(w.type === "member" && w.id === o.childId);
    const st = c ? (c.forced && c.free ? "x" : c.free ? (c.tentative ? "t" : "f") : "b") : freeK.has(k) ? "f" : "b";
    const cls = `cov-ck ${st}${k === whoK(o.responsible) ? " on" : ""}${c && c.override ? " chosen" : ""}${pick ? " pick" : ""}`;
    const inner = `${FAM.who(w, true, true)}<i class="cov-dot"></i><small>${c ? say(c.reasons) : ""}</small>`;
    return pick ? `<button type="button" class="${cls}" data-covsub="${esc(key + "|" + k)}" aria-pressed="${curK === k}" title="${t("cov.onlyDay")}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
  }).join("") + (cur || forcedMe ? `<button type="button" class="cfm undo cov-undo" data-covsub="${esc(key + "|")}" title="${esc(T.ui.remove)}" aria-label="${esc(T.ui.remove)}">${UNDO}<small>${t("cov.back")}</small></button>` : "");
  const notes = o.reasons.filter((r) => !r.who);
  let subs = "";
  if (state.canConfirm && !state.cov.subsOnline) subs = `<div class="chips"><span class="fm-tag bad">${esc(T.ui.notOnline)}</span></div>`;
  // «Chiedi aiuto» (0021): turno scoperto, a un altro adulto con account; la richiesta aperta resta visibile come chip
  let help = "";
  if (state.cov.helpOnline && state.cov.canForce && open && me && me !== o.childId && o.status === "uncovered") {
    const sent = new Set((state.cov.helpOpen || []).filter((r) => r.slot_id === o.slotId && r.on_date === o.date && r.requester_id === me).map((r) => r.recipient_id));
    const who = (a) => FAM.who({ type: "member", id: a.id }, false, true);
    const chips = (state.cov.helpAdults || []).map((a) => sent.has(a.id)
      ? `<span class="fm-tag help-sent" title="${t("common.requestSent")}">${who(a)}${CHECK_S}</span>`
      : `<button type="button" class="cfm help-ask" data-covhelp="${esc(key + "|" + a.id)}" title="${t("cov.askHelp", {name: esc(a.name)})}">${HELP_IC}${who(a)}</button>`).join("");
    if (chips) help = `<div class="cov-help"><span class="fm-l">${HELP_IC}<small>${t("cov.help")}</small></span>${chips}</div>`;
  }
  // «Non ci sono»: chi copre (o ha detto «Ci sono io») si toglie per quel giorno anche se nessun altro e' libero: il turno resta scoperto e gli altri adulti vengono avvisati
  let step = "";
  if (state.cov.stepOnline && open && me && me !== o.childId) {
    const isMe = (o.responsible && o.responsible.type === "member" && o.responsible.id === me) || (o.forced && o.forced.memberId === me);
    if (FAM.stepped(o.slotId, o.date)) step = `<div class="cov-step"><span class="fm-tag bad">${EXIT_IC}<b>${t("cov.notYou")}</b></span><button class="cfm undo" data-covstep="${esc(key + "|")}" title="${t("cov.backIn")}" aria-label="${t("cov.backIn")}">${UNDO}<small>${t("cov.backIn")}</small></button></div>`;
    else if (isMe) step = `<div class="cov-step"><button class="cfm step-out" data-covstep="${esc(key + "|on")}" title="${t("cov.stepOutTip")}">${EXIT_IC}<small>${t("cov.stepOut")}</small></button></div>`;
  }
  const ftags = o.forced ? `<div class="chips"><span class="fm-tag forced">${FAM.who({ type: "member", id: o.forced.memberId }, false, true)}${FLAG}</span>${o.forced.leavesAt ? `<span class="fm-tag" title="${esc(T.ui.leavesAt)}">${PIN_IC}<b>${esc(o.forced.leavesAt)}</b></span>` : ""}${o.forced.note ? `<span class="fm-tag">${esc(o.forced.note)}</span>` : ""}</div>` : "";
  $("ev-body").innerHTML = `<div class="et">${esc(T.title)} · ${dayLabel(o.date)}</div>
    <h2 class="cov-h">${slotIcOf(o)}<span>${esc(slot.label || T.kind[o.kind] || "")}</span><b>${esc(covTime(o))}</b></h2>
    <div class="cov-big s-${o.status}${covClash(o)}">${covLink(o, true, true)}<span class="cov-st">${esc(T.status[o.status])}</span></div>${ftags}${tags}
    <div class="cov-sec">${canPick ? `<details class="cov-pickd"${state.pickOpen || curK ? " open" : ""}><summary><span>${t("cov.onlyDay")}</span><em>${curK ? FAM.who(whoFromK(curK), false, true) : t("cov.who")}</em></summary><div class="cov-chain">${chain}</div></details>` : `<span class="fm-l">${t("cov.whoCovers")}</span><div class="cov-chain">${chain}</div>`}${notes.length ? `<p class="meta">${say(notes)}</p>` : ""}</div>${step ? `<div class="cov-sec">${step}</div>` : ""}${help ? `<div class="cov-sec">${help}</div>` : ""}${subs ? `<div class="cov-sec">${subs}</div>` : ""}${state.cov.canSub ? `<button class="cfm cov-edit" data-covedit="${esc(o.slotId)}" title="${t("cov.editTip")}">${FAM.icon("edit") || ""}<small>${t("cov.editAll")}</small></button>` : ""}`;
  if (!$("ev").open) openEv();
}

/* ---------- Novita' ---------- */
/* Novita' lette: si scorre la scheda di lato (o si trascina col mouse). Per ora solo su questo dispositivo. */
const newsKey = (n) => [n.kind, n.title, n.when, n.at].join("|");
const readNews = () => { try { return new Set(JSON.parse(localStorage.getItem("newsRead") || "[]")); } catch { return new Set(); } };
const saveRead = (s) => localStorage.setItem("newsRead", JSON.stringify([...s].slice(-300)));
const unreadNews = () => { const r = readNews(); return state.news.filter((n) => !r.has(newsKey(n))); };
const KIND_IC = { new: SVG('<path d="M12 5v14M5 12h14"/>', 18), changed: SVG('<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>', 18), cancelled: SVG('<path d="M5 5l14 14M19 5L5 19"/>', 18) };
const KIND_TIP = { new: t("news.added"), changed: t("news.changed"), cancelled: t("news.cancelled") };
function newsCard(n) {
  const by = n.kind === "new" && n.who ? n.who : n.owner;
  return `<div class="card k-${n.kind}"><button class="cfm read-btn" data-read="${esc(newsKey(n))}" title="${t("news.markRead")}" aria-label="${t("news.markRead")}">${CHECK}</button><div class="et"><span class="kic k-${n.kind}" title="${KIND_TIP[n.kind]}" role="img" aria-label="${KIND_TIP[n.kind]}">${KIND_IC[n.kind]}</span>${esc(n.at)}${by ? whoName(by) : ""}</div><h3>${esc(n.title)}</h3><div class="meta">${esc(n.when)}${n.location ? " · " + esc(n.location) : ""}</div>${n.diff ? `<div class="meta">${esc(n.diff)}</div>` : ""}</div>`;
}
function markNews(key, read) {
  const r = readNews(); read ? r.add(key) : r.delete(key); saveRead(r);
  badges();
  if (state.tab === "inbox" && inboxTab() === "news") renderNews(); // lo scorrimento finisce dopo 420 ms: se intanto hai cambiato scheda non la ricopre
}
function wireSwipe(host) {
  host.querySelectorAll(".swipe").forEach((el) => {
    const card = el.querySelector(".card"), key = el.dataset.key; // la scheda, non lo sfondo (che e' il primo figlio)
    let x0 = null, y0 = 0, dx = 0, id = null, lock = null;
    el.addEventListener("pointerdown", (e) => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; lock = null; });
    el.addEventListener("pointermove", (e) => {
      if (x0 === null || e.pointerId !== id) return;
      const ddx = e.clientX - x0, ddy = e.clientY - y0;
      if (!lock && Math.hypot(ddx, ddy) > 8) lock = Math.abs(ddx) > Math.abs(ddy) * 1.4 ? "x" : "y";
      if (lock !== "x") return;
      try { if (!el.hasPointerCapture(id)) el.setPointerCapture(id); } catch { /* puntatore gia' rilasciato */ }
      el.classList.add("drag"); dx = ddx; card.style.transition = "none"; card.style.transform = `translateX(${dx}px)`;
      el.classList.toggle("armed", Math.abs(dx) > el.offsetWidth * 0.3);
    });
    const end = (e) => {
      if (x0 === null || e.pointerId !== id) return;
      const go = e.type === "pointerup" && lock === "x" && Math.abs(dx) > el.offsetWidth * 0.3; // gesto annullato dal sistema: non conta
      x0 = null; card.style.transition = "transform .18s ease";
      if (go) { // esce di lato, poi le schede sotto salgono; vale a destra e a sinistra
        card.style.transition = "transform .22s ease, opacity .22s ease"; card.style.transform = `translateX(${dx > 0 ? "110%" : "-110%"})`; card.style.opacity = "0";
        setTimeout(() => { el.style.height = el.offsetHeight + "px"; el.style.transition = "height .2s ease, margin .2s ease"; void el.offsetHeight; el.style.height = "0"; el.style.marginBottom = "0"; }, 200);
        setTimeout(() => markNews(key, true), 420);
      }
      else { card.style.transform = ""; el.classList.remove("armed"); setTimeout(() => el.classList.remove("drag"), 180); }
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  });
}
/* ---------- Programma: vista a tabella dei giorni (dopo Elenco) ---------- */
/** Postazioni Casa/Ufficio per persona sopra il giorno, impostate nell'app (0029), non piu' da Google:
 *  prima la postazione scelta per quel giorno (locDays), poi quella della fascia di lavoro del giorno della settimana.
 *  Un giorno «libero» (variazione senza orario) non ha postazione. */
const wlOf = (day) => {
  const A = window.FAM && FAM.availability ? FAM.availability() : null;
  // ripiego: finche' nell'app non c'e' nessuna postazione impostata (0029 non online o mai usata) si mostrano quelle di Google
  const appSet = !!A && (!!(A.locDays && A.locDays.length) || (A.work || []).some((x) => x.location));
  if (!appSet) return day.wl || [];
  const wd = new Date(day.date + "T12:00").getDay() || 7, out = [];
  for (const [mid, o] of Object.entries(A.key)) {
    if (!["francesco", "alice"].includes(o) && OWN[o] !== "a" && OWN[o] !== "f") continue;
    if (state.hideOwner.has(o)) continue;
    const ld = (A.locDays || []).find((z) => z.member_id === mid && z.on_date === day.date);
    if (ld) { out.push({ owner: o, kind: ld.location, mid }); continue; }
    const ov = (A.over || []).find((z) => z.member_id === mid && z.on_date === day.date);
    if (ov && !ov.starts) continue; // libero quel giorno
    const w = (A.work || []).find((x) => x.member_id === mid && x.location && (x.weekdays || []).includes(wd)
      && (!x.week_parity || !window.COVERAGE || ((p) => p === null || p === x.week_parity)(COVERAGE.weekParityOf(day.date, x.parity_from))));
    if (w) out.push({ owner: o, kind: w.location, mid });
  }
  return out;
};
const wlHtml = (day) => { const l = wlOf(day); return l.length ? `<div class="wl">${l.map((x) => `<i class="wlc o-${OWN[x.owner] || "c"}"${x.mid && state.canConfirm ? ` data-wo="${x.mid}|${day.date}"` : ""} title="${esc((NAME[x.owner] || "") + " · " + (x.kind === "home" ? t("cal.home") : t("cal.office")))}">${esc(INITIAL[x.owner] || "")}${x.kind === "home" ? IC_HOME : IC_OFFICE}</i>`).join("")}</div>` : ""; };
const IC_HOME = SVG('<path d="M4 11l8-7 8 7M6 10v10h12V10"/>', 16), IC_OFFICE = SVG('<path d="M5 20V4h10v16M15 9h4v11M9 8h2M9 12h2M9 16h2M3 20h18"/>', 16), IC_PIN = SVG('<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>', 16);
const placeIc = (p) => (/casa/i.test(p) ? IC_HOME : /ufficio/i.test(p) ? IC_OFFICE : IC_PIN);
/** Turni di entrata/uscita dei figli del giorno, come chip compatti: figlio, ora, chi copre (nome intero). I miei sono pieni, gli altri solo bordo; scoperto rosso, da confermare giallo tratteggiato (stili .cov della griglia). */
function inboxTurns(list) {
  if (!list || !list.length) return "";
  const me = (state.cov && state.cov.me) || (window.SUPA && SUPA.self && SUPA.self.id);
  const chip = (o) => `<span class="cov ib-cv s-${o.status}${covClash(o)}${o.responsible && o.responsible.type === "member" && o.responsible.id === me ? " mine" : ""}" title="${esc(covWhy(o))}">${slotIcOf(o)}<b>${esc(covTime(o))}</b>${covLink(o, false, true)}${o.status === "forced" ? `<i class="cov-fx">${FLAG}</i>` : ""}</span>`;
  return `<div class="ib-cvs">${[...list].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)).map(chip).join("")}</div>`;
}
const IC_COIN = SVG('<circle cx="12" cy="12" r="9"/><path d="M15.5 9a4 4 0 1 0 0 6M7.5 11h5M7.5 13.5h5"/>', 18);
/** Posso sostituire: il turno e' affidato a una babysitter (compenso) ma io (chi legge) sono libero in quella fascia: risparmio. */
function inboxSave(o) {
  const inp = state.cov.input, slot = inp.slots.find((z) => z.id === o.slotId) || {}, child = inp.members.find((m) => m.id === o.childId), sp = inp.support.find((x) => x.id === o.responsible.id);
  const name = `${slot.label || COVERAGE.COVERAGE_TEXT.kind[o.kind] || ""}${child ? " " + child.name : ""}`.trim();
  return `<div class="ib-row ib-sv"><span class="ib-t">${esc(covTime(o))}</span><span class="ib-ai">${IC_COIN}</span><span class="ib-e"><b>${t("inbox.canSwap", { sp: esc(sp ? sp.name : t("inbox.theSitter")), name: esc(name) })}</b><small>${t("inbox.swapFree")}</small></span></div>`;
}
const regEv = (e, d) => { (state.evReg = state.evReg || []).push([e, d]); return state.evReg.length - 1; };
const inboxRow = (e, d) => `<div class="ib-row${e.allDay ? " all" : ""}" data-reg="${regEv(e, d)}"><span class="ib-t">${e.allDay ? "" : esc(e.time.replace("-", "–"))}</span><i class="sw ${OWN[e.owner] || "c"}" title="${esc(NAME[e.owner] || "")}"></i><span class="ib-e"><b>${esc(e.title)}</b>${e.location ? `<small>${esc(e.location)}</small>` : ""}</span>${whoFull(e.owner)}</div>`;
function inboxDay(d, mine, save) {
  const ev = d.events.filter((e) => !e.proposal).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || (a.s || 0) - (b.s || 0));
  const places = (d.places || []).map((p) => `<span class="ib-pl" title="${esc(p)}">${placeIc(p)}<span>${esc(p.replace(/^\P{L}+/u, ""))}</span></span>`).join("");
  return `<section class="ib-day${d.today ? " today" : ""}"><header><h3>${esc(dayLabel(d.date))}</h3>${d.today ? '<em class="ib-oggi">' + t("day.today") + '</em>' : ""}${places}</header>${(save || []).map(inboxSave).join("")}${inboxTurns(mine)}${ev.length ? ev.map((e) => inboxRow(e, d.date)).join("") : '<div class="ib-none">' + t("inbox.noEvents") + '</div>'}</section>`;
}
/* ---------- InBox: messaggi in arrivo con il programma di domani e della settimana (come il Telegram del bot) ---------- */
const IC_DAY = SVG('<path d="M4 5h16v15H4zM4 10h16"/><path d="M9 14h6"/>', 20), IC_WEEK = SVG('<path d="M4 5h16v15H4zM4 10h16M9 5v15M15 5v15"/>', 20);
const inboxKey = (m) => m.kind + "|" + m.from;
const readBox = () => { try { return new Set(JSON.parse(localStorage.getItem("inboxRead") || "[]")); } catch { return new Set(); } };
const addDaysIso = (isoD, n) => { const d = new Date(isoD + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
/** Settimana del messaggio: di domenica la prossima, altrimenti quella in corso (lunedi'-domenica). */
function weekStart() { const d = new Date(), wd = (d.getDay() + 6) % 7; return addDaysIso(iso(d), wd === 6 ? 1 : -wd); }
const rangeLabel = (days) => { const f = (x) => new Date(x + "T12:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }).replace(".", ""); return days.length === 1 ? f(days[0].date) : `${f(days[0].date)} – ${f(days[days.length - 1].date)}`; };
/** Quanti giorni copre il messaggio dei prossimi giorni (da oggi): 1-3, di norma 2. */
const inboxDays = () => { const n = Number(localStorage.getItem("inboxDays")); return n >= 1 && n <= 3 ? n : 2; };
async function loadInbox() {
  const tom = iso(new Date()), wk = weekStart(), nd = inboxDays();
  const [d, w] = await Promise.all([api(`/api/days?from=${tom}&n=${nd}`), api(`/api/days?from=${wk}&n=7`)]);
  if (!state.cov && window.FAM && window.COVERAGE) state.cov = await FAM.coverageInput().catch(() => null);
  const me = SUPA.self && SUPA.self.id;
  const mineOf = (x) => { // tutti i turni critici per data (out: chip del giorno); e quelli affidati alla babysitter che potrei coprire io
    const out = {}, save = {}, todo = [];
    if (state.cov && window.COVERAGE && x.days.length) { // «${t("inbox.todo")}»: turni ancora scoperti dei giorni mostrati (da oggi in poi)
      const inp0 = { ...state.cov.input, events: x.cov || [] }, t0 = iso(new Date());
      for (const o of COVERAGE.computeCoverage(inp0, x.days[0].date, x.days.length)) if (o.status === "uncovered" && o.date >= t0) todo.push(o);
    }
    if (state.cov && window.COVERAGE && x.days.length) {
      const inp = { ...state.cov.input, events: x.cov || [] }, today = iso(new Date());
      for (const o of COVERAGE.computeCoverage(inp, x.days[0].date, x.days.length)) {
        (out[o.date] = out[o.date] || []).push(o); // tutti i turni del giorno, con chi copre
        if (!me || !o.responsible) continue;
        if (o.responsible.type === "member" && o.responsible.id === me) continue;
        if (o.responsible.type === "support" && o.date >= today && ((z) => (z.paid != null ? z.paid : z.kind === "babysitter"))(inp.support.find((z) => z.id === o.responsible.id) || {})) { // solo chi ha un compenso: i nonni sono una scelta
          const mineOcc = COVERAGE.possibleSubstitutes(inp, o.slotId, o.date).find((c) => c.who.type === "member" && c.who.id === me);
          if (mineOcc && ["covered", "substitute"].includes(mineOcc.occurrence.status) && mineOcc.occurrence.responsible && mineOcc.occurrence.responsible.id === me) (save[o.date] = save[o.date] || []).push(o);
        }
      }
    }
    return { out, save, todo };
  };
  state.inbox = [{ kind: "day", title: nd === 1 ? t("inbox.todayTitle") : t("inbox.nextDaysTitle", { nd }), from: tom, days: d.days, ...mineOf(d) }, { kind: "week", title: t("inbox.weekTitle"), from: wk, days: w.days, ...mineOf(w) }];
}
const unreadInbox = () => (state.inbox ? state.inbox.filter((m) => !readBox().has(inboxKey(m))).length : 0);
const inboxTab = () => ["week", "news", "hist"].includes(localStorage.getItem("inboxTab")) ? localStorage.getItem("inboxTab") : "day";
/** Barra a icone dell'InBox: giorni successivi, settimana, novita' (con il numero di quelle non lette). */
function inboxBar(cur) {
  const R = readBox(), un = unreadNews().length, inb = state.inbox || [];
  const tb = (k, ic, lab, extra) => `<button type="button" class="ib-tab k-${k}" data-ibtab="${k}" aria-pressed="${k === cur}" title="${lab}" aria-label="${lab}">${ic}<span>${lab}</span>${extra}</button>`;
  const dot = (k) => { const m = inb.find((x) => x.kind === k); return m && !R.has(inboxKey(m)) && k !== cur ? '<i class="ib-dot"></i>' : ""; };
  return `<div class="ib-tabs" role="group" aria-label="InBox">${tb("day", IC_DAY, t("inbox.tab.day"), dot("day"))}${tb("week", IC_WEEK, t("inbox.tab.week"), dot("week"))}${tb("news", IC_BELL, t("inbox.tab.news"), un ? `<em>${un}</em>` : "")}${tb("hist", IC_HIST, t("inbox.tab.hist"), "")}</div>`;
}
function wireInboxTabs() { $("view").querySelectorAll("[data-ibtab]").forEach((b) => b.addEventListener("click", () => { localStorage.setItem("inboxTab", b.dataset.ibtab); renderInbox(); })); }
const IC_HIST = SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 20);
const IC_BELL = SVG('<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>', 20);
/** Striscia vistosa in cima a Giorni e Settimana: cosa e' stato aggiunto, spostato o cancellato dopo l'ultimo riepilogo. */
/** Richieste di aiuto aperte per me (da oggi in poi). */
const helpForMe = () => { const c = state.cov, today = new Date().toLocaleDateString("sv-SE"); return c && c.me ? (c.helpOpen || []).filter((r) => r.recipient_id === c.me && r.on_date >= today) : []; };
function helpStrip() {
  const list = helpForMe(); if (!list.length) return "";
  const c = state.cov, T = CT();
  return list.map((r) => {
    const sl = c.input.slots.find((z) => z.id === r.slot_id) || {}, by = { type: "member", id: r.requester_id };
    return `<div class="ib-help"><div class="ib-hq">${HELP_IC}${FAM.who(by, true, true)}<span class="ib-hw"><b>${esc(sl.label || (T.kind && T.kind[sl.kind]) || t("inbox.turn"))}</b><small>${esc(dayLabel(r.on_date))} · ${esc(sl.at || "")}</small></span></div><div class="ib-ha"><button type="button" class="cfm help-yes" data-helpans="${esc(r.id)}|1">${FLAG_B}<small>${esc(T.ui.forceMe)}</small></button><button type="button" class="cfm help-no" data-helpans="${esc(r.id)}|0">${NO_IC}<small>${t("cov.cantHelp")}</small></button></div></div>`;
  }).join("");
}
function newsStrip() {
  const un = unreadNews(); if (!un.length) return "";
  const by = { new: 0, changed: 0, cancelled: 0 }; un.forEach((n) => by[n.kind]++);
  return `<button type="button" class="ib-news" data-ibtab="news" title="${t("news.goTo")}">${["new", "changed", "cancelled"].filter((k) => by[k]).map((k) => `<span class="nk k-${k}">${KIND_IC[k]}<b>${by[k]}</b><small>${KIND_TIP[k]}</small></span>`).join("")}</button>`;
}
/** «${t("inbox.todo")}»: turni scoperti dei giorni mostrati, ciascuno con «Chiedi aiuto» (stessa regola del pannello del turno). */
function todoBlock(m) {
  const list = m.todo || []; if (!list.length) return "";
  const c = state.cov, me = c && c.me, T = CT(), can = c && c.helpOnline && c.canForce && me;
  const rows = list.map((o) => {
    const sl = c.input.slots.find((z) => z.id === o.slotId) || {}, child = c.input.members.find((z) => z.id === sl.childId);
    const sent = new Set((c.helpOpen || []).filter((r) => r.slot_id === o.slotId && r.on_date === o.date && r.requester_id === me).map((r) => r.recipient_id));
    const chips = can && me !== sl.childId ? (c.helpAdults || []).map((a) => { const w = FAM.who({ type: "member", id: a.id }, false, true);
      return sent.has(a.id) ? `<span class="fm-tag help-sent" title="${t("common.requestSent")}">${w}${CHECK_S}</span>` : `<button type="button" class="cfm help-ask" data-ibhelp="${esc(o.slotId + "|" + o.date + "|" + a.id)}" title="${t("cov.askHelp", {name: esc(a.name)})}">${HELP_IC}${w}</button>`; }).join("") : "";
    return `<div class="ib-row ib-td"><span class="ib-t">${esc(covTime(o))}</span><span class="ib-ai">${slotIcOf(o)}</span><span class="ib-e"><b>${esc(sl.label || (T.kind && T.kind[o.kind]) || t("inbox.turn"))}${child ? " " + esc(child.name) : ""}</b><small>${esc(dayLabel(o.date))}</small></span><span class="ib-tc">${chips}</span></div>`;
  }).join("");
  return `<section class="ib-todo" aria-label="${t("inbox.todo")}"><div class="ib-th">${HELP_IC}<b>${t("inbox.todo")}</b><em>${list.length}</em></div>${rows}</section>`;
}
function inboxMsg(m) {
  const days = state.hideOwner.size ? m.days.map((d) => ({ ...d, events: d.events.filter((e) => !state.hideOwner.has(e.owner)) })) : m.days;
  return `${todoBlock(m)}<section class="ib-msg k-${m.kind}"><div class="ib-head"><b>${esc(m.title)}</b><small>${esc(rangeLabel(days))}</small></div><div class="ib-body">${days.map((d) => inboxDay(d, m.out[d.date], m.save[d.date])).join("")}</div></section>`;
}
function markInboxRead(m) {
  const r = readBox(); if (r.has(inboxKey(m))) return;
  r.add(inboxKey(m)); localStorage.setItem("inboxRead", JSON.stringify([...r].slice(-100)));
}
/** Storico: i messaggi gia' arrivati (programma dei giorni, della settimana, «Puoi sostituire»), dal piu' recente. */
async function renderHistory() {
  $("title").textContent = "InBox"; $("subtitle").textContent = "";
  $("view").innerHTML = `<div class="ib-bar">${inboxBar("hist")}</div><div class="empty"><b>…</b></div>`; wireInboxTabs();
  let list;
  try { list = await SUPA.history(); } catch (e) { if (state.tab === "inbox" && inboxTab() === "hist") $("view").innerHTML = `<div class="ib-bar">${inboxBar("hist")}</div><div class="empty"><b>${t("inbox.unavailable")}</b>${esc(e.message === "LOGIN" ? t("inbox.loginHist") : t("inbox.retry"))}</div>`, wireInboxTabs(); return; }
  if (state.tab !== "inbox" || inboxTab() !== "hist") return;
  const K = { inbox_day: ["day", IC_DAY], inbox_week: ["week", IC_WEEK], swap: ["swap", IC_COIN] };
  const when = (t) => { const d = new Date(t); return `${cap(d.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" }).replace(".", ""))} ${d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}`; };
  const cards = list.map((n) => { const [k, ic] = K[n.kind] || ["day", IC_DAY]; return `<article class="ib-hm k-${k}"><header><span class="ib-ic">${ic}</span><b>${esc(n.title)}</b><small>${esc(when(n.deliver_at))}</small></header><div class="ib-hb">${esc(n.body).replace(/\n/g, "<br>")}</div></article>`; }).join("");
  $("view").innerHTML = `<div class="ib-bar">${inboxBar("hist")}</div>${cards || '<div class="empty"><b>' + t("inbox.noMsg") + '</b>' + t("inbox.noMsgSub") + '</div>'}`;
  wireInboxTabs();
}
async function renderInbox() {
  syncUrl();
  $("title").textContent = "InBox"; $("subtitle").textContent = "";
  if (inboxTab() === "news") return renderNews();
  if (inboxTab() === "hist") return renderHistory();
  if (!state.inbox) { $("view").innerHTML = '<div class="empty"><b>…</b></div>'; try { await loadInbox(); } catch (e) { if (state.tab === "inbox") $("view").innerHTML = `<div class="empty"><b>${t("inbox.unavailable")}</b>${esc(e.message === "LOGIN" ? t("inbox.loginMsg") : t("inbox.retry"))}</div>`; return; } }
  if (state.tab !== "inbox") return;
  const cur = inboxTab(), m = state.inbox.find((x) => x.kind === cur);
  const nd = inboxDays(), cnt = cur === "day" ? `<div class="mseg ib-n" role="group" aria-label="${t("inbox.daysGroup")}">${[1, 2, 3].map((n) => `<button type="button" data-ibn="${n}" aria-pressed="${n === nd}" title="${n === 1 ? t("prefs.days.1") : t("inbox.succ", { n: n - 1 })}"><b>${n}</b></button>`).join("")}</div>` : "";
  $("view").innerHTML = `<div class="ib-bar">${inboxBar(cur)}${cnt}</div>${helpStrip()}${newsStrip()}${inboxMsg(m)}`;
  $("view").querySelectorAll("[data-ibn]").forEach((b) => b.addEventListener("click", () => { localStorage.setItem("inboxDays", b.dataset.ibn); state.inbox = null; renderInbox(); }));
  wireInboxTabs();
  markInboxRead(m); badges();
}
function renderNews() {
  $("title").textContent = "InBox";
  $("subtitle").textContent = t("news.sub");
  const r = readNews(), fresh = state.news.filter((n) => !r.has(newsKey(n))), seen = state.news.filter((n) => r.has(newsKey(n)));
  const done = seen.length ? `<details class="gone readfold"${state.readOpen ? " open" : ""} id="read-fold"><summary>${CHECK}<span>${t("news.read")}</span><em>${seen.length}</em></summary>${seen.map((n) =>
    `<div class="gone-row"><span><b>${esc(n.title)}</b><small>${esc(n.when)}</small></span><button class="cfm" data-unread="${esc(newsKey(n))}" title="${t("news.restore")}" aria-label="${t("news.restore")}">${RESTORE}</button></div>`).join("")}</details>` : "";
  $("view").innerHTML = `<div class="ib-bar">${inboxBar("news")}</div>` + (fresh.length
    ? fresh.map((n) => `<div class="swipe" data-key="${esc(newsKey(n))}"><div class="swipe-bg">${CHECK}${CHECK}</div>${newsCard(n)}</div>`).join("")
    : `<div class="empty"><b>${t("news.none")}</b>${seen.length ? t("news.readAll") : t("news.empty")}</div>`) + done;
  wireInboxTabs();
  wireSwipe($("view"));
  $("view").querySelectorAll("[data-read]").forEach((b) => b.addEventListener("click", () => markNews(b.dataset.read, true)));
  $("view").querySelectorAll("[data-unread]").forEach((b) => b.addEventListener("click", () => markNews(b.dataset.unread, false)));
  const f = $("read-fold"); if (f) f.addEventListener("toggle", () => { state.readOpen = f.open; });
}

/* ---------- Proposte ---------- */
const STATUS = { pending: t("prop.pending"), confirmed: t("prop.confirmed"), declined: t("prop.declined"), withdrawn: t("prop.withdrawn") };
function propCard(p) {
  const other = p.by === "francesco" ? "alice" : "francesco";
  const when = `${dayLabel(p.date)}, ${p.start}–${p.end}`;
  let foot = "";
  if (p.status === "pending") {
    const mine = state.me === p.by, theirs = state.me && state.me !== p.by;
    foot = `<div class="actions">${mine ? `<span class="meta" style="margin-right:auto">${t("prop.waiting", {name: esc(NAME[other])})}</span><button class="btn" data-act="withdraw" data-id="${p.id}">${t("prop.withdraw")}</button>`
      : `<button class="btn" data-act="decline" data-id="${p.id}" ${theirs ? "" : "disabled"}>${t("prop.decline")}</button><button class="btn primary" data-act="confirm" data-id="${p.id}" ${theirs ? "" : "disabled"}>${t("prop.confirm")}</button>`}</div>`;
  } else if (p.status === "confirmed") {
    foot = `<div class="meta" style="margin-top:6px">${t("prop.confirmedBy", {name: esc(NAME[p.decidedBy])})} · ${p.inCalendar ? t("prop.inCal") : t("prop.manual")}</div>`;
  } else {
    foot = `<div class="meta" style="margin-top:6px">${STATUS[p.status]}${p.decidedBy ? t("prop.by", { name: esc(NAME[p.decidedBy]) }) : ""}</div>`;
  }
  const conf = (p.conflicts || []).length ? clashRow(p.conflicts) : "";
  return `<div class="card k-${p.status}"><div class="et">${STATUS[p.status]} · ${t("prop.proposes", {name: esc(NAME[p.by])})}</div><h3>${esc(p.title)}</h3><div class="meta">${esc(when)}${p.location ? " · " + esc(p.location) : ""}</div>${p.note ? `<div class="meta">${esc(p.note)}</div>` : ""}${conf}${foot}</div>`;
}

function calCard(p) {
  const d = new Date(p.date + "T12:00").toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
  const over = p.overlaps.length ? clashRow(p.overlaps) : "";
  const c = p.confirmed, o = c ? c.owner : p.owner;
  return `<article class="card ${c ? "okd" : "prop"} o-${OWN[o] || "c"}"><div class="et">${cap(d)} · ${esc(p.time)}</div><b>${who(o)} ${esc(p.title)}${c ? "" : "?"}</b>${p.location ? `<small>${esc(p.location)}</small>` : ""}${over}${c ? confirmedCtl(c.eventId, c.owner, delCtl(p.id)) : confirmCtl(p.id, delCtl(p.id))}</article>`;
}

function renderProps() {
  $("title").textContent = t("props.title");
  $("subtitle").textContent = t("props.sub");
  const items = (state.props && state.props.items) || [];
  const open = items.filter((p) => p.status === "pending"), closed = items.filter((p) => p.status !== "pending" && p.status !== "confirmed"), acceptedLocal = items.filter((p) => p.status === "confirmed");
  const me = `<div class="me"><div class="seg" role="group" aria-label="${t("props.who")}">${["francesco", "alice"].map((k) => `<button data-me="${k}" aria-pressed="${state.me === k}">${who(k)} ${esc(NAME[k])}</button>`).join("")}</div><button class="btn primary" id="new" ${state.me ? "" : "disabled"}>${t("props.new")}</button></div>${state.me ? "" : '<p class="meta">' + t("props.pick") + '</p>'}`;
  const warn = state.props && !state.props.canWrite ? `<p class="conf">${t("props.noWrite")}</p>` : "";
  const todo = state.cal.filter((p) => !p.confirmed), done = state.cal.filter((p) => p.confirmed);
  const cal = (todo.length ? `<div class="section-title">${t("props.fromCal")}</div>${todo.map(calCard).join("")}` : "")
    ;
  // Le proposte accettate si archiviano: restano consultabili (e annullabili) in una sezione chiusa
  const archN = done.length + acceptedLocal.length;
  const arch = archN ? `<details class="gone arch"${state.archOpen ? " open" : ""} id="arch-fold"><summary>${CHECK}<span>${t("props.archive")}</span><em>${archN}</em></summary>${done.map(calCard).join("")}${acceptedLocal.map(propCard).join("")}</details>` : "";
  const gone = state.dismissed.length ? `<details class="gone"${state.goneOpen ? " open" : ""}><summary>${TRASH}<span>${t("props.deleted")}</span><em>${state.dismissed.length}</em></summary>${state.dismissed.map((d) =>
    `<div class="gone-row">${whoFull(d.owner)}<span><b>${esc(d.title)}</b><small>${esc(cap(new Date(d.date + "T12:00").toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" })))} · ${esc(d.time.replace("-", "–"))}</small></span>${state.canConfirm ? `<button class="cfm" data-restore="${d.eventId}" title="${t("props.restore")}" aria-label="${t("props.restore")}">${RESTORE}</button>` : ""}</div>`).join("")}</details>` : "";
  const hid = state.hidden && state.hidden.length ? `<details class="gone"${state.hidOpen ? " open" : ""} id="hid-fold"><summary>${EYE_OFF}<span>${t("props.hidden")}</span><em>${state.hidden.length}</em></summary>${state.hidden.map((d) =>
    `<div class="gone-row">${whoFull(d.owner)}<span><b>${esc(d.title)}</b><small>${esc(cap(new Date(d.date + "T12:00").toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" })))} · ${esc(d.time.replace("-", "–"))}</small></span><button class="cfm" data-unhide="${d.eventId}" title="${t("props.showAgain")}" aria-label="${t("props.showAgain")}">${RESTORE}</button></div>`).join("")}</details>` : "";
  // Proposte interne (Chi sei, Nuova proposta) solo col server locale; online restano quelle dal calendario.
  const local = state.props ? me + warn +
    (open.length ? open.map(propCard).join("") : `<div class="empty"><b>${t("props.noneOpen")}</b>${t("props.noneOpenSub")}</div>`) +
    (closed.length ? `<div class="section-title">${t("props.closed")}</div>${closed.map(propCard).join("")}` : "") : "";
  const none = !state.props && !state.cal.length ? `<div class="empty"><b>${t("props.none")}</b>${t("props.noneSub")}</div>` : "";
  const tip = `<p class="tip">${SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', 18)}<span>${t("props.tip")}</span></p>`;
  $("view").innerHTML = tip + cal + none + local + arch + hid + gone;
  const hf = $("hid-fold"); if (hf) hf.addEventListener("toggle", () => { state.hidOpen = hf.open; });
  const af = $("arch-fold"); if (af) af.addEventListener("toggle", () => { state.archOpen = af.open; });
}

/* ---------- caricamento e navigazione ---------- */
function badges() {
  const n = unreadNews().length;
  const p = (state.props && state.props.items && state.me ? state.props.items.filter((x) => x.status === "pending" && x.by !== state.me).length : 0) + state.cal.filter((x) => !x.confirmed).length;
  if (GUSCIO()) return dispatchEvent(new Event("fj:guscio")); // i numeri li legge Preact da badgeCounts()
  for (const [id, v] of [["badge-props", p], ["badge-inbox", unreadInbox() + n + helpForMe().length]]) { $(id).hidden = !v; $(id).textContent = v; }
}
const badgeCounts = () => ({ props: (state.props && state.props.items && state.me ? state.props.items.filter((x) => x.status === "pending" && x.by !== state.me).length : 0) + state.cal.filter((x) => !x.confirmed).length, inbox: unreadInbox() + unreadNews().length + helpForMe().length });

function render() {
  document.body.dataset.view = state.view;
  document.body.dataset.tab = state.tab; // da 1200px le pagine senza calendario stanno al centro (styles.css)
  if (state.tab !== "week") document.querySelector("main").classList.remove("wide");
  if (!GUSCIO()) $("prev").hidden = $("next").hidden = state.tab !== "week";
  if (state.tab !== "week") { $("rail").innerHTML = ""; renderViewBar(); }
  if (state.tab !== "week") { { const tl = { inbox: "InBox", props: t("tab.props"), family: t("tab.family") }[state.tab] || ""; setNavRange(tl, tl, 0); } if (!GUSCIO()) $("today").hidden = true; }
  if (!GUSCIO()) document.querySelectorAll(".schede button").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === state.tab ? "page" : "false"));
  if (state.tab === "week" && state.week) renderWeek(); // titolo, intervallo, colonna laterale e barra delle viste; il corpo lo disegna Preact se la vista e' migrata
  else if (window.FJ_MIGRATE && FJ_MIGRATE.has(state.tab)) { /* pagina gia' migrata a Preact: la disegna web/src/ponte.ts all'evento «fj:render» qui sotto */ }
  else if (state.tab === "inbox") renderInbox();
  else if (state.tab === "props") renderProps();
  else if (state.tab === "family" && window.FAM) FAM.render(); // pagina Famiglia (setup.js), dal menu
  badges();
  syncUrl();
  dispatchEvent(new Event("fj:render")); // le pagine Preact (web/) si ridisegnano da qui
}

async function loadAll(onFirst) {
  if (!state.week && state.tab !== "family") $("view").innerHTML = '<div class="skeleton"></div>'.repeat(5);
  const seq = state.seq = (state.seq || 0) + 1, stale = () => seq !== state.seq; // tocchi rapidi su ‹ ›: vince l'ultima richiesta
  try {
    // Account senza famiglia (solo con la migrazione 0012 online): si parte dalla scheda guidata. Altrimenti come prima.
    if (window.FAM && !state.week && await FAM.isNew()) { state.tab = "family"; return FAM.open("wizard"); }
    const [week, alerts] = await Promise.all([fetchWeek(), atStart() ? api("/api/alerts") : []]);
    if (stale()) return;
    state.week = week; state.alerts = alerts;
    render();
    if (window.swipePrefetch) window.swipePrefetch();
    if (onFirst) { const f = onFirst; onFirst = null; f(); } // primo disegno pronto: lo scorrimento non aspetta il resto
    // Novita' e proposte non devono cancellare la settimana gia' mostrata se falliscono.
    const [news, props] = await Promise.all([state.offset === 0 && state.dayOff === 0 ? api("/api/news").catch((e) => { console.warn("Novità:", e.message); return state.news; }) : state.news,
      api("/api/proposals").catch((e) => { console.warn("Proposte:", e.message); return state.props; })]);
    state.news = news || []; state.props = props;
    [state.cal, state.dismissed, state.hidden] = await Promise.all([SUPA.proposals().catch(() => []), SUPA.dismissedList().catch(() => []), SUPA.hiddenList().catch(() => null)]);
    state.canConfirm = await SUPA.canConfirm().catch(() => false);
    state.selfKey = (SUPA.self && SUPA.self.key) || "";
    // turni critici della famiglia (o dell'Anteprima): senza turni resta null e la riga «Copertura» non compare
    state.cov = window.FAM && window.COVERAGE ? await FAM.coverageInput().catch(() => null) : null;
    if (window.FAM) FAM.setCommon(await FAM.commonName()); // nome del calendario comune scelto dagli adulti
    if (stale()) return;
    render();
    if (window.swipePrefetch) window.swipePrefetch(true);
  } catch (e) {
    if (stale()) return;
    const expired = window.SUPA && (SUPA.expired || /JWT expired|refresh token/i.test(e.message));
    if (e.message === "LOGIN" || expired) {
      $("view").innerHTML = `<div class="err login">${expired ? t("err.expired") : ""}<button class="btn" id="login-go">${t("menu.login")}</button></div>`; return;
    }
    const offline = e.message === "OFFLINE" || !navigator.onLine || /Failed to fetch|Load failed|NetworkError/i.test(e.message);
    const msg = offline ? t("err.offline") : e.message === "LIB" ? t("err.lib") : esc(e.message);
    $("view").innerHTML = `<div class="err"><b>${t("err.read")}</b><br>${msg}<div class="actions"><button class="btn" id="retry">${t("common.retry")}</button></div></div>`;
  }
}

/** Dopo una conferma, un'eliminazione (o il loro annullamento) cambiano settimana, avvisi, proposte, eliminati e novita'. */
async function refreshAfterConfirm() {
  const [week, alerts, cal, dis, hid] = await Promise.all([fetchWeek(), atStart() ? api("/api/alerts") : [], SUPA.proposals(), SUPA.dismissedList(), SUPA.hiddenList().catch(() => null)]);
  state.week = week; state.alerts = alerts; state.cal = cal; state.dismissed = dis; state.hidden = hid;
  if (state.offset === 0 && state.dayOff === 0) state.news = (await api("/api/news")) || [];
  render();
}

function vaiPeriodo(d) {
  if (usesDays()) state.dayOff += daysShown() * d; else state.offset += d;
  state.week = null; return loadAll();
}
function vaiOggi() { state.dayOff = 0; state.offset = 0; state.week = null; return loadAll(); }
function apriScheda(tab) {
  if (tab !== state.tab && $("ev").open) $("ev").close(); // il pannello a destra non resta su un'altra scheda
  if (tab === "family") return window.FAM && FAM.open("all");
  state.tab = tab; if (state.tab === "inbox") state.inbox = null; /* dati freschi a ogni apertura */ if (state.tab === "week" && !state.week) return loadAll(); return render();
}
document.addEventListener("click", async (ev) => {
  if (AZIONI()) return; // con il bundle: web/src/azioni.ts
  // righe di Elenco e InBox: un tocco ovunque sulla riga apre il dettaglio, come nella griglia
  const wod = ev.target.closest("[data-wod]"); // tocco sull'intestazione del giorno: orario straordinario (anche senza fascia standard)
  if (wod && !ev.target.closest("[data-wo]") && window.FAM && FAM.pickDay) return FAM.pickDay(wod.dataset.wod);
  const wo = ev.target.closest("[data-wo]");
  if (wo && window.FAM && FAM.editDay) { const [mid, dt] = wo.dataset.wo.split("|"); return FAM.editDay(mid, dt); }
  const rg = ev.target.closest("[data-reg]");
  if (rg && !ev.target.closest("button, a, input, select, textarea, summary") && state.evReg && state.evReg[+rg.dataset.reg]) { const [e0, d0] = state.evReg[+rg.dataset.reg]; return showEvent(e0, d0); }
  const bt = ev.target.closest("button");
  if (!bt) return;
  if (bt.dataset.kidedit) return FAM.editChildEvent(bt.dataset.kidedit);
  if (bt.id === "kid-new") return window.FAM && FAM.newChildEvent && FAM.newChildEvent(state.week && state.week.days ? (state.week.days.find((d) => d.today) || state.week.days[0]).date : new Date().toLocaleDateString("sv-SE"));
  if (bt.id === "retry") return loadAll();
  if (bt.id === "login-go") return window.SUPA && SUPA.login();
  if (!GUSCIO()) { // con il bundle questi pulsanti li gestisce il guscio Preact (stesse funzioni, esposte in FJ_APP)
    if (bt.id === "prev" || bt.id === "next") return vaiPeriodo(bt.id === "next" ? 1 : -1);
    if (bt.id === "today") return vaiOggi();
    if (bt.dataset.tab) return apriScheda(bt.dataset.tab);
  }
  if (bt.classList.contains("dayhead")) {
    const day = bt.closest(".day"), d = day.dataset.date, isOpen = day.classList.toggle("open");
    state.open.delete(d); state.open.delete("-" + d);
    state.open.add(isOpen ? d : "-" + d);
    bt.setAttribute("aria-expanded", isOpen);
    bt.querySelector(".chev").textContent = isOpen ? "−" : "+";
    return;
  }
  if (bt.dataset.vmode) return applyMode(bt.dataset.vmode);
  if (bt.dataset.span) { localStorage.setItem("span", bt.dataset.span); state.week = null; return loadAll(); }
  if (bt.dataset.view) { state.view = bt.dataset.view; localStorage.setItem("view", state.view); if (isMobile()) { state.week = null; return loadAll(); } return render(); }
  if (bt.dataset.grp) { const g = state.openGroups; if (g.has(bt.dataset.grp)) g.delete(bt.dataset.grp); else g.add(bt.dataset.grp); return render(); }
  if (bt.classList.contains("gi")) return showEvent(state.laid[bt.dataset.d][+bt.dataset.i].items[+bt.dataset.j], bt.dataset.d);
  if (bt.classList.contains("gev")) return showEvent(state.laid[bt.dataset.d][+bt.dataset.i], bt.dataset.d);
  if (bt.id === "ev-close") return $("ev").close();
  if (bt.dataset.cov && bt.dataset.cov.startsWith("r:")) {
    const [rk, day] = bt.dataset.cov.slice(2).split("|");
    if (state.making) return; // doppio tocco: il turno si crea una volta sola
    state.making = true; bt.disabled = true;
    return FAM.materialise(rk).then(async (id) => { state.cov = await FAM.coverageInput(); render(); showCoverage(id + "|" + day); })
      .catch((e) => { bt.disabled = false; state.evKey = null; $("ev-body").innerHTML = `<p class="form-error" role="alert">${esc(e.message)}</p>`; openEv(); })
      .finally(() => { state.making = false; });
  }
  if (bt.dataset.cov) return showCoverage(bt.dataset.cov);
  if (bt.dataset.covedit) return FAM.editSlot(bt.dataset.covedit);
  if (bt.dataset.showwork) { localStorage.setItem("showWork", showWork() ? "0" : "1"); return render(); }
  if (bt.dataset.covmode) { localStorage.setItem("covMode", bt.dataset.covmode); return render(); }
  if (bt.dataset.covforce !== undefined) {
    const [slotId, date, on] = bt.dataset.covforce.split("|"), box = bt.closest(".cov-force");
    const data = on ? { leavesAt: (box.querySelector(".cov-leave") || {}).value || null, note: ((box.querySelector(".cov-note") || {}).value || "").trim().slice(0, 60) } : null;
    box.querySelectorAll("button, input").forEach((b) => { b.disabled = true; });
    try {
      await FAM.force(slotId, date, data);
      state.cov = await FAM.coverageInput();
      render();
      showCoverage(slotId + "|" + date);
    } catch (e) {
      if (box.isConnected) box.querySelectorAll("button, input").forEach((b) => { b.disabled = false; }); // si puo' riprovare
      $("ev-body").insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`);
    }
    return;
  }
  if (bt.dataset.covhelp !== undefined) {
    const [slotId, date, to] = bt.dataset.covhelp.split("|"), row = bt.closest(".cov-help");
    row.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      await FAM.askHelp(slotId, date, to);
      state.cov = await FAM.coverageInput();
      render();
      showCoverage(slotId + "|" + date);
    } catch (e) {
      if (row.isConnected) row.querySelectorAll("button").forEach((b) => { b.disabled = false; });
      $("ev-body").insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`);
    }
    return;
  }
  if (bt.dataset.covstep !== undefined) {
    const [slotId, date, on] = bt.dataset.covstep.split("|"), box = bt.closest(".cov-step");
    box.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      await FAM.stepOut(slotId, date, !!on);
      state.cov = await FAM.coverageInput();
      render();
      showCoverage(slotId + "|" + date);
    } catch (e) {
      if (box.isConnected) box.querySelectorAll("button").forEach((b) => { b.disabled = false; });
      $("ev-body").insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`);
    }
    return;
  }
  if (bt.dataset.ibhelp !== undefined) { // «Da risolvere» in InBox: chiedi aiuto senza aprire il turno
    const [slotId, date, to] = bt.dataset.ibhelp.split("|"), row = bt.closest(".ib-td");
    row.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      await FAM.askHelp(slotId, date, to);
      state.cov = await FAM.coverageInput();
      state.inbox = null; render();
    } catch (e) {
      if (row.isConnected) { row.querySelectorAll("button").forEach((b) => { b.disabled = false; }); row.insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`); }
    }
    return;
  }
  if (bt.dataset.helpans !== undefined) { // InBox: risposta a una richiesta di aiuto
    const [id, yes] = bt.dataset.helpans.split("|"), card = bt.closest(".ib-help"), req = ((state.cov && state.cov.helpOpen) || []).find((r) => r.id === id);
    if (!req) return;
    card.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      await FAM.answerHelp(req, yes === "1");
      state.cov = await FAM.coverageInput();
      render();
    } catch (e) {
      if (card.isConnected) { card.querySelectorAll("button").forEach((b) => { b.disabled = false; }); card.insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`); }
    }
    return;
  }
  if (bt.dataset.covsub !== undefined) {
    const [slotId, date, k] = bt.dataset.covsub.split("|");
    const row = bt.closest(".cov-chain, .cov-subs, .chips");
    row.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      // me stesso = «Ci sono io» (forzatura a nome proprio); un altro = sostituto del giorno; vuoto = si torna alla catena
      const me = state.cov.me, inpC = state.cov.input;
      const myForce = (inpC.forcings || []).some((f) => f.slotId === slotId && f.date === date && f.memberId === me);
      const hasSub = (inpC.overrides || []).some((x) => x.slotId === slotId && x.date === date);
      if (k && k === "m:" + me) { await FAM.force(slotId, date, { leavesAt: null, note: "" }); if (hasSub) await FAM.substitute(slotId, date, null); }
      else {
        if (myForce) await FAM.force(slotId, date, null);
        if (k) await FAM.substitute(slotId, date, COVERAGE.whoFromKey(k)); else if (hasSub) await FAM.substitute(slotId, date, null);
      }
      state.cov = await FAM.coverageInput();
      render();
      showCoverage(slotId + "|" + date);
    } catch (e) {
      if (row.isConnected) row.querySelectorAll("button").forEach((b) => { b.disabled = false; }); // si puo' riprovare
      $("ev-body").insertAdjacentHTML("beforeend", `<p class="form-error" role="alert">${esc(e.message)}</p>`);
    }
    return;
  }
  if ((bt.dataset.del || bt.dataset.rsv) && !bt.classList.contains("armed")) { // primo tocco: si arma, si disarma da solo dopo qualche secondo
    const ic = bt.dataset.del ? TRASH : CHECK;
    bt.classList.add("armed"); bt.innerHTML = ic + `<small>${bt.dataset.del ? t("cal.deleteQ") : t("rsv.handledQ")}</small>`;
    setTimeout(() => { if (bt.isConnected && !bt.disabled) { bt.classList.remove("armed"); bt.innerHTML = ic; } }, 4000);
    return;
  }
  if (bt.dataset.cfm || bt.dataset.uncfm || bt.dataset.del || bt.dataset.hide || bt.dataset.unhide || bt.dataset.restore || bt.dataset.rsv || bt.dataset.unrsv) {
    (bt.closest(".cfm-row, .gone-row, tr") || bt).querySelectorAll("button").forEach((b) => { b.disabled = true; });
    bt.disabled = true;
    try {
      if (bt.dataset.cfm) await SUPA.confirm(bt.dataset.ev, bt.dataset.cfm);
      else if (bt.dataset.uncfm) await SUPA.unconfirm(bt.dataset.uncfm);
      else if (bt.dataset.del) await SUPA.dismiss(bt.dataset.del);
      else if (bt.dataset.hide) await SUPA.hide(bt.dataset.hide);
      else if (bt.dataset.unhide) await SUPA.unhide(bt.dataset.unhide);
      else if (bt.dataset.rsv) await SUPA.resolve(...bt.dataset.rsv.split("|"), (bt.closest("tr").querySelector(".rnote") || {}).value);
      else if (bt.dataset.unrsv) await SUPA.unresolve(bt.dataset.unrsv.split(";").map((r) => r.split(",")));
      else await SUPA.restore(bt.dataset.restore);
      if ($("ev").open) $("ev").close();
      await refreshAfterConfirm();
    } catch (e) {
      render();
      $("view").insertAdjacentHTML("afterbegin", `<div class="err" role="alert">${esc(e.message)}</div>`);
    }
    return;
  }
  if (bt.dataset.me) { state.me = bt.dataset.me; localStorage.setItem("me", state.me); return render(); }
  if (bt.id === "new") {
    const f = $("propose");
    f.reset();
    f.date.value = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE");
    $("form-error").textContent = "";
    return $("form").showModal();
  }
  if (bt.id === "form-cancel") return $("form").close();
  if (bt.dataset.act) {
    bt.disabled = true;
    try {
      await api(`/api/proposals/${bt.dataset.id}/${bt.dataset.act}`, { by: state.me });
      state.props = await api("/api/proposals");
      if (bt.dataset.act === "confirm") { state.week = await fetchWeek(); }
      render();
    } catch (e) {
      render();
      $("view").insertAdjacentHTML("afterbegin", `<div class="err" role="alert">${esc(e.message)}</div>`);
    }
  }
});

$("propose").addEventListener("submit", async (ev) => {
  if (AZIONI()) return; // con il bundle: web/src/azioni.ts
  ev.preventDefault();
  const data = Object.fromEntries(new FormData(ev.target)), btn = ev.target.querySelector("[type=submit]");
  if (btn.disabled) return; // doppio clic / doppio Invio: una proposta sola
  btn.disabled = true;
  try {
    await api("/api/proposals", { ...data, by: state.me });
    $("form").close();
    state.props = await api("/api/proposals");
    render();
  } catch (e) { $("form-error").textContent = e.message; } finally { btn.disabled = false; }
});

document.addEventListener("toggle", (ev) => {
  if (AZIONI()) return; // con il bundle: web/src/azioni.ts
  const c = ev.target.classList;
  if (c && c.contains("rsv")) state.rsvOpen = ev.target.open;
  else if (c && c.contains("gone") && !c.contains("readfold")) state.goneOpen = ev.target.open;
}, true);
matchMedia("(max-width: 700px)").addEventListener("change", () => { if (AZIONI()) return; state.week = null; loadAll(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
loadAll();


/* ---------- Scorrimento tra i periodi (3 giorni / settimana): verso sinistra = successivo, verso destra = precedente ----------
   Come Google Calendar: trascinando si vedono accanto il periodo precedente e il successivo.
   Il contenuto vero di #view non cambia mai posto nel DOM: si sposta solo con un transform. I periodi vicini sono
   anteprime statiche (HTML) in un livello a parte, fratello di #view, che si toglie a fine gesto.
   Fasi: idle (fermo) · down (dito giu', asse non deciso) · drag (trascinamento orizzontale) · anim (animazione/caricamento).
   Ogni uscita da drag/anim passa da clean(): nessun transform, classe o anteprima resta in giro, anche con errori. */
(function swipeNav() {
  const view = $("view"), main = view.parentElement;
  const ANIM = 200, BACK = 160; // ms: passaggio al periodo accanto, ritorno al posto
  let phase = "idle", id = null, x0 = 0, y0 = 0, dx = 0, t0 = 0, W = 1, peek = null, nb = null, el = view;
  // si muove solo la griglia del calendario: pulsanti e avvisi sopra restano fermi
  const mover = () => view.querySelector(":scope > .calwrap") || view;
  const calOnly = (html) => { const t = document.createElement("template"); t.innerHTML = html; const c = t.content.querySelector(".calwrap"); return c ? c.outerHTML : html; };
  const free = (e) => !e.target.closest("table, input, textarea, select, dialog, .swipe, .no-swipe, details[open] .fan");
  const key = () => [state.view, state.offset, state.dayOff, gridSpan(), isMobile()].join("|");
  const shift = (d) => { if (usesDays()) state.dayOff += d * daysShown(); else state.offset += d; };
  const ready = () => !!(nb && nb.k === key() && nb.prev && nb.next && state.week && state.tab === "week");

  /** HTML del periodo a distanza d (-1/+1), senza toccare la pagina; lo stato usato dal disegno torna sempre com'era. */
  const htmlFor = (week, d) => {
    const keep = { week: state.week, alerts: state.alerts, offset: state.offset, dayOff: state.dayOff, laid: state.laid, covOcc: state.covOcc, covIn: state.covIn, evReg: state.evReg };
    const n = state.evReg ? state.evReg.length : 0;
    try { shift(d); state.week = week; state.alerts = []; return calOnly((window.FJ_MIGRATE && FJ_MIGRATE.has("week") && window.FJ_SETTIMANA && FJ_SETTIMANA.pronta() ? FJ_SETTIMANA.anteprima() : weekHtml()).replace(/\sid="[^"]*"/g, "")); } // niente id doppi (es. #now)
    finally { Object.assign(state, keep); if (state.evReg) state.evReg.length = n; }
  };
  /** Scarica i periodi accanto; con force si rinfrescano, ma quelli gia' pronti restano usabili nel frattempo. */
  const prefetch = (force) => {
    const k = key();
    if (!force && nb && nb.k === k) return;
    const old = nb && nb.k === k ? nb : null, mine = (nb = { k, prev: old && old.prev, next: old && old.next });
    [[-1, "prev"], [1, "next"]].forEach(([d, name]) => {
      try { Promise.resolve(fetchWeek(d)).then((w) => { if (nb === mine && w && w.days) { mine[name] = w; mine[name + "H"] = null; setTimeout(() => { if (nb === mine && mine[name] === w && phase === "idle") try { mine[name + "H"] = htmlFor(w, d); } catch (e) { /* si disegna al gesto */ } }, 0); } }).catch(() => {}); } catch (e) { /* resta il passaggio semplice */ }
    });
  };
  /** Livello con le due anteprime, alla stessa altezza e larghezza di #view. False se i vicini non ci sono o qualcosa fallisce. */
  const openPeek = () => {
    if (peek) return true;
    if (!ready()) return false;
    try {
      const prev = nb.prevH || htmlFor(nb.prev, -1), next = nb.nextH || htmlFor(nb.next, 1);
      const vr = el.getBoundingClientRect(), mr = main.getBoundingClientRect();
      W = vr.width || W;
      const p = document.createElement("div");
      p.className = "sw-peek"; p.inert = true; p.setAttribute("aria-hidden", "true");
      p.style.left = vr.left - mr.left + "px"; p.style.top = vr.top - mr.top + "px"; p.style.width = W + "px"; p.style.height = vr.height + "px";
      p.innerHTML = `<div class="sw-pp" style="left:${-W}px">${prev}</div><div class="sw-pp" style="left:${W}px">${next}</div>`;
      main.appendChild(p); peek = p;
      return true;
    } catch (e) { console.warn("Scorrimento, anteprima:", e); if (peek) peek.remove(); peek = null; return false; }
  };
  const place = (px, ms) => {
    const tr = ms ? `transform ${ms}ms ease-out` : "none", tf = `translate3d(${Math.round(px)}px,0,0)`; // pixel interi: il testo non si sfoca a meta' corsa
    el.style.transition = tr; el.style.transform = tf; el.style.opacity = "";
    if (peek) { peek.style.transition = tr; peek.style.transform = tf; }
  };
  /** Fine di una transizione di #view, o al piu' tardi ms+80 (transitionend puo' non arrivare). */
  const settle = (ms) => new Promise((res) => {
    let t = null;
    const m = el;
    const fin = () => { m.removeEventListener("transitionend", onEnd); clearTimeout(t); res(); };
    const onEnd = (e) => { if (e.target === m && e.propertyName === "transform") fin(); };
    m.addEventListener("transitionend", onEnd); t = setTimeout(fin, ms + 80);
  });
  /** Stato pulito, sempre: niente anteprime, transform, classi o cattura del dito. Si puo' chiamare piu' volte. */
  const clean = () => {
    if (peek) peek.remove();
    peek = null;
    main.querySelectorAll(".sw-peek").forEach((n) => n.remove());
    for (const n of [view, el]) n.style.transition = n.style.transform = n.style.opacity = n.style.willChange = "";
    el = view;
    main.classList.remove("sw-on");
    id = null; dx = 0; phase = "idle";
  };
  /** Torna al posto (dito alzato sotto soglia, gesto annullato). */
  const back = async () => {
    phase = "anim";
    try {
      if (peek) place(0, BACK);
      else { el.style.transition = `transform ${BACK}ms ease, opacity ${BACK}ms ease`; el.style.transform = "translate3d(0,0,0)"; el.style.opacity = ""; }
      await settle(BACK);
    } finally { clean(); }
  };
  /** Con le anteprime: il periodo accanto scorre al centro, poi si disegna quello vero nello stesso istante in cui si tolgono. */
  const commitPeek = async (d) => {
    const w = d > 0 ? nb.next : nb.prev;
    place(-d * W, ANIM);
    await settle(ANIM);
    shift(d); state.week = w; state.alerts = [];
    try { render(); } catch (e) { console.warn("Scorrimento, disegno:", e); state.week = null; } finally { clean(); }
    prefetch();
    loadAll(); // avvisi, proposte, turni: arrivano dopo, senza vuoti
  };
  /** Senza anteprime (vicini non ancora scaricati): esce, carica, rientra dall'altro lato appena c'e' il primo disegno. */
  const commitSlide = async (d) => {
    main.classList.add("sw-on");
    if (el === view) el = mover();
    el.style.transition = "transform 120ms ease, opacity 120ms ease"; el.style.transform = `translate3d(${-d * 100}%,0,0)`; el.style.opacity = "0";
    await settle(120);
    shift(d); state.week = null;
    await new Promise((res) => {
      const t = setTimeout(res, 4000); // rete lenta: si rientra comunque (con lo scheletro)
      const done = () => { clearTimeout(t); res(); };
      try { Promise.resolve(loadAll(done)).then(done, done); } catch (e) { done(); }
    });
    const old = el; el = mover(); // la griglia ridisegnata e' un elemento nuovo
    if (old !== el) old.style.transition = old.style.transform = old.style.opacity = "";
    el.style.transition = "none"; el.style.transform = `translate3d(${d * 100}%,0,0)`; el.style.opacity = "0";
    void el.offsetWidth;
    el.style.transition = "transform 180ms ease, opacity 180ms ease"; el.style.transform = "translate3d(0,0,0)"; el.style.opacity = "";
    await settle(180);
  };
  /** Gesto interrotto (pointercancel, secondo dito, cambio scheda, rotazione...). */
  const abort = (instant) => {
    if (phase === "down" || (instant && phase === "drag")) return clean();
    if (phase === "drag") back().catch(() => clean());
  };

  // Eventi di tocco (non pointer): il browser non puo' "rubare" il gesto con un pointercancel a meta' trascinamento,
  // e una volta deciso che e' orizzontale si blocca lo scorrimento della pagina con preventDefault.
  const pt = (e) => { for (const t of e.changedTouches) if (t.identifier === id) return t; return null; };
  view.addEventListener("touchstart", (e) => {
    if (window.FJ_SWIPE) return; // con il bundle: web/src/hooks/useSwipe.tsx
    if (e.touches.length > 1) return abort(false); // un secondo dito (zoom): il gesto si annulla
    if (phase !== "idle" || state.tab !== "week" || !free(e)) return;
    clean(); // per sicurezza: si parte sempre da pulito
    const t = e.changedTouches[0];
    id = t.identifier; x0 = t.clientX; y0 = t.clientY; dx = 0; t0 = Date.now(); phase = "down";
    prefetch();
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (id === null || (phase !== "down" && phase !== "drag")) return;
    const t = pt(e); if (!t) return;
    const ddx = t.clientX - x0, ddy = t.clientY - y0;
    if (phase === "down") {
      if (Math.hypot(ddx, ddy) <= 10) return;
      if (Math.abs(ddx) <= Math.abs(ddy) * 1.5 || state.tab !== "week") return clean(); // verticale: scorre la pagina
      phase = "drag";
      main.classList.add("sw-on");
      el = mover();
      el.style.willChange = "transform";
      W = el.getBoundingClientRect().width || 1;
      openPeek();
    }
    if (e.cancelable) e.preventDefault(); // orizzontale: la pagina resta ferma
    dx = ddx;
    if (!peek) openPeek(); // i vicini sono arrivati a gesto iniziato
    if (peek) return place(dx, 0);
    el.style.transition = "none"; el.style.transform = `translate3d(${dx * 0.9}px,0,0)`; el.style.opacity = String(1 - Math.min(Math.abs(dx) / W, 0.6) * 0.6);
  }, { passive: false });
  window.addEventListener("touchend", (e) => {
    if (id === null || !pt(e)) return;
    if (phase === "down") return clean(); // tocco semplice: ci pensa il click
    if (phase !== "drag") return;
    const fast = Math.abs(dx) > 30 && Math.abs(dx) / Math.max(Date.now() - t0, 1) > 0.5;
    if (!(Math.abs(dx) > W * 0.25 || fast)) { back().catch(() => clean()); return; }
    const d = dx < 0 ? 1 : -1; // sinistra = successivo
    phase = "anim";
    (async () => {
      try { if (peek && ready()) await commitPeek(d); else await commitSlide(d); }
      catch (err) { console.warn("Scorrimento:", err); }
      finally { clean(); }
    })();
  });
  window.addEventListener("touchcancel", (e) => { if (id !== null && pt(e)) abort(false); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) abort(true); });
  window.addEventListener("resize", () => { if (phase === "drag" && Math.abs(el.getBoundingClientRect().width - W) > 1) abort(true); }); // rotazione: la larghezza misurata non vale piu'
  window.swipePrefetch = (force) => { if (state.tab === "week" && state.week && phase === "idle") prefetch(force); }; // a ogni disegno della settimana
  window.swipeState = () => ({ phase, peek: !!peek, id }); // per le prove
})();


/* ---------- Viste (Giorno / 3 giorni / Settimana / Elenco), colonna laterale e pannello di dettaglio ---------- */
const isWide = () => matchMedia("(min-width: 1200px)").matches;
function openEv() {
  if (ROUTER()) return FJ_ROUTER.apriEv();
  if (isWide()) { if (!$("ev").open) $("ev").show(); } else $("ev").showModal();
  if (!RT.evPushed && RT.urlReady) { history.pushState({ ov: "ev" }, "", location.href); RT.evPushed = true; } // Indietro (Android) chiude il dettaglio
}
function viewSeg(cls) {
  const list = isMobile() ? VIEWS.filter(([k]) => k !== "1") : VIEWS;
  return `<div class="seg ${cls || ""}" role="group" aria-label="${t("view.group")}">${list.map(([k, l]) => `<button data-vmode="${k}" aria-pressed="${curMode() === k}">${l}</button>`).join("")}</div>`;
}
function renderViewBar() {
  if (GUSCIO()) return dispatchEvent(new Event("fj:guscio")); // barra e tendina delle viste: Preact
  const el = $("viewbar"), vd = $("viewdrop");
  el.hidden = state.tab !== "week";
  el.innerHTML = state.tab === "week" ? (isMobile() ? VIEWS.filter(([k]) => k !== "1") : []).map(([k, l]) => `<button data-vmode="${k}" aria-pressed="${curMode() === k}">${l}</button>`).join("") : "";
  const label = (VIEWS.find(([k]) => k === curMode()) || VIEWS[2])[1];
  vd.innerHTML = state.tab === "week" && !isMobile()
    ? `<button class="vd-btn" data-vd aria-haspopup="true" aria-expanded="false">${esc(label)}<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="vd-menu" hidden>${VIEWS.map(([k, l]) => `<button data-vmode="${k}" aria-pressed="${curMode() === k}">${l}</button>`).join("")}</div>`
    : "";
}
document.addEventListener("click", (ev) => {
  if (GUSCIO()) return;
  const b = ev.target.closest("[data-vd]"), menu = document.querySelector(".vd-menu");
  if (b && menu) { menu.hidden = !menu.hidden; b.setAttribute("aria-expanded", String(!menu.hidden)); return; }
  if (menu && !menu.hidden) { menu.hidden = true; const bb = document.querySelector("[data-vd]"); if (bb) bb.setAttribute("aria-expanded", "false"); }
});
function applyMode(m) {
  const before = usesDays();
  if (m === "list") state.view = "list"; else { state.view = "grid"; localStorage.setItem("span", m); }
  localStorage.setItem("view", state.view);
  const after = usesDays();
  const mon = (new Date().getDay() + 6) % 7;
  if (!before && after) state.dayOff = state.offset * 7; // tengo la stessa settimana
  else if (before && !after) state.offset = Math.floor((state.dayOff + mon) / 7);
  if (after && weekAligned()) state.dayOff = Math.floor((state.dayOff + mon) / 7) * 7; // la settimana intera parte dal lunedi'
  state.week = null; return loadAll();
}
/** Salta a una data (dal mini calendario). */
function goToDate(isoDate) {
  const day = (s) => Date.UTC(...s.split("-").map((x, i) => (i === 1 ? x - 1 : +x)));
  const today = iso(new Date()), diff = Math.round((day(isoDate) - day(today)) / 864e5);
  if (usesDays()) state.dayOff = weekAligned() ? Math.floor((diff + mondayBack()) / 7) * 7 : diff;
  else { const mon = (new Date().getDay() + 6) % 7; state.offset = Math.floor((diff + mon) / 7); }
  state.week = null; return loadAll();
}
function renderRail(w) {
  const el = $("rail");
  if (!w || state.tab !== "week") { el.innerHTML = ""; return; }
  if (window.FJ_MIGRATE && FJ_MIGRATE.has("week") && window.FJ_SETTIMANA && FJ_SETTIMANA.pronta()) return FJ_SETTIMANA.colonna(w); // la disegna Preact (web/src/settimana/colonna.tsx)
  const first = new Date(w.first + "T12:00"), last = new Date(first.getTime() + (w.days.length - 1) * 864e5);
  const m = new Date(first.getFullYear(), first.getMonth() + state.railMo, 1);
  const lead = (m.getDay() + 6) % 7, dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const todayIso = iso(new Date()), a = iso(first), z = iso(last);
  let cells = "";
  for (let i = 0; i < 42 && i < Math.ceil((lead + dim) / 7) * 7; i++) {
    const d = new Date(m.getFullYear(), m.getMonth(), 1 - lead + i), di = iso(d), out = d.getMonth() !== m.getMonth();
    cells += `<button class="mc${di === todayIso ? " t" : ""}${di >= a && di <= z ? " in" : ""}${out ? " out" : ""}" data-go="${di}" aria-label="${di}">${d.getDate()}</button>`;
  }
  const mname = cap(m.toLocaleDateString(locale(), { month: "long", year: "numeric" }));
  registerKids();
  const people = [["francesco", "f"], ["alice", "a"], ["casa", "c"], ...kidKeys().map((o) => [o, "k"])].map(([o, k]) => `<button class="pf" data-pf="${o}" aria-pressed="${!state.hideOwner.has(o)}"><i class="sw ${k}">${state.hideOwner.has(o) ? "" : CHECK_S}</i><span>${esc(NAME[o])}</span></button>`).join("");
  el.innerHTML = `<div class="mh"><b>${esc(mname)}</b><span><button data-mo="-1" aria-label="${t("rail.prevMonth")}">‹</button><button data-mo="1" aria-label="${t("rail.nextMonth")}">›</button></span></div>
    <div class="mg">${t("rail.dows").split(",").map((x) => `<span>${x}</span>`).join("")}${cells}</div>
    <div class="rt">${t("rail.people")}</div>${people}`;
}
document.addEventListener("click", (ev) => {
  if (AZIONI()) return;
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.dataset.go) return goToDate(t.dataset.go);
  if (t.dataset.mo) { state.railMo += +t.dataset.mo; return renderRail(state.week); }
  if (t.dataset.pf) {
    const s = state.hideOwner; s.has(t.dataset.pf) ? s.delete(t.dataset.pf) : s.add(t.dataset.pf);
    localStorage.setItem("hideOwner", JSON.stringify([...s])); return render();
  }
});

/* Colonna laterale del desktop: si nasconde con il pulsante a sinistra delle viste (scelta ricordata). */
document.body.classList.toggle("norail", localStorage.getItem("railOff") === "1");
/* Il pannello di dettaglio (da 1200px non e' modale) si chiude con un clic in un punto vuoto. */
document.addEventListener("click", (ev) => {
  if (AZIONI() || !$("ev").open || !isWide()) return;
  if (ev.target.closest("#ev, .gev, .gi, [data-reg], [data-cov], button, a, input, select, textarea, summary, label, dialog, .menu, .vd-menu")) return;
  $("ev").close();
});
document.addEventListener("click", (ev) => {
  const t = !GUSCIO() && ev.target.closest("[data-rail]");
  if (!t) return;
  const off = document.body.classList.toggle("norail");
  localStorage.setItem("railOff", off ? "1" : "0");
});

/* Tastiera: Invio nei campi di «Ci sono io» (ora di uscita, nota) = premere «Ci sono io» o salvare la modifica;
   Invio nella nota di un conflitto = spunta «Gestito»; Esc chiude anche il pannello a destra (da 1200px non e' modale). */
document.addEventListener("keydown", (ev) => {
  if (AZIONI()) return;
  const el = ev.target;
  if (ev.key === "Enter" && !ev.isComposing && el instanceof HTMLInputElement) {
    const box = el.closest(".cov-force"), tr = el.classList.contains("rnote") && el.closest("tr");
    const b = box ? box.querySelector('[data-covforce$="|on"]') : tr ? tr.querySelector("[data-rsv]") : null;
    if (b && !b.disabled) { ev.preventDefault(); b.click(); }
    return;
  }
  const vd = GUSCIO() ? null : document.querySelector(".vd-menu:not([hidden])"); // tendina delle viste: Esc la chiude e il fuoco torna al pulsante
  if (ev.key === "Escape" && vd) { vd.hidden = true; const bb = document.querySelector("[data-vd]"); if (bb) { bb.setAttribute("aria-expanded", "false"); bb.focus(); } return; }
  if (ev.key !== "Escape" || !$("ev").open || !$("menu").hidden) return;
  let modal = false; try { modal = !!document.querySelector("dialog[open]:modal"); } catch { /* :modal non supportato */ }
  if (!modal) $("ev").close(); // una finestra modale sopra (o il dettaglio modale sul telefono) la chiude il browser
});
/* «Ci sono io» gia' attivo: cambiando ora o nota compare la spunta per salvare. */
document.addEventListener("input", (ev) => {
  if (AZIONI()) return;
  const box = ev.target.closest && ev.target.closest(".cov-force.mine"), s = box && box.querySelector(".cov-save");
  if (s) s.hidden = false;
});

/* Modifiche in Famiglia (turni, routine, persone...): la settimana si aggiorna da sola, senza ricaricare la pagina. */
/* Impegni dei figli creati o modificati nell'app (setup.js): si rilegge la settimana. */
document.addEventListener("events-changed", () => { if (AZIONI()) return; if ($("ev").open) $("ev").close(); state.week = null; loadAll(); });
document.addEventListener("fam-changed", async () => {
  if (AZIONI()) return;
  try { state.cov = window.FAM && window.COVERAGE ? await FAM.coverageInput() : null; } catch { state.cov = null; }
  if (state.tab === "week" && state.week) render();
  // pannello del turno aperto: si aggiorna (chi copre, giorni, ora); se il turno non c'e' piu' in quel giorno si chiude
  if ($("ev").open && state.evKey) { if (state.covOcc && state.covOcc[state.evKey]) showCoverage(state.evKey); else $("ev").close(); }
});

/* Indirizzi per pagina (solo hash: la PWA sta in una sottocartella di GitHub Pages).
   #settimana · #inbox/giorni|settimana|novita|storico · #proposte · #famiglia | #famiglia/guida.
   Vecchi alias delle notifiche: #inbox, #inbox/day, #inbox/week, #feedback, #manuale (restano validi).
   Cambio pagina = nuova voce di cronologia (pushState); il dettaglio dell'evento ne aggiunge una (Indietro lo chiude);
   periodo con frecce/swipe e primo disegno = nessuna voce nuova. Ricarica, Indietro e Avanti ridisegnano la pagina dell'indirizzo. */
const IB_SLUG = { day: "giorni", week: "settimana", news: "novita", hist: "storico" };
const IB_OLD = { day: "day", week: "week" };
const TAB_SLUG = { week: "settimana", inbox: "inbox", props: "proposte", family: "famiglia" };
const RT = { urlReady: false, evPushed: false, skipPop: 0 }; // condiviso con il router Preact (web/src/router.ts)
const AZIONI = () => !!window.FJ_AZIONI; // click, tastiera e moduli delegati: web/src/azioni.ts
const ROUTER = () => !!window.FJ_ROUTER; // con il bundle indirizzi e voce di cronologia del dettaglio li gestisce Preact
function hashFor() {
  if (state.tab === "inbox") return "#inbox/" + IB_SLUG[inboxTab()];
  if (state.tab === "family") return window.FAM && FAM.getMode() === "wizard" ? "#famiglia/guida" : "#famiglia";
  return "#" + (TAB_SLUG[state.tab] || "settimana");
}
function syncUrl(replace) {
  if (ROUTER()) return FJ_ROUTER.syncUrl(replace);
  const h = hashFor();
  if (h === location.hash) { RT.urlReady = true; return; }
  const url = location.pathname + location.search + h;
  if (!RT.urlReady || replace || RT.evPushed) { RT.evPushed = false; history.replaceState(null, "", url); } // la voce del dettaglio diventa la nuova pagina
  else history.pushState(null, "", url);
  RT.urlReady = true;
}
/** Porta lo stato sulla pagina dell'indirizzo. Vero se va ridisegnata. */
function openFromHash() {
  const h = location.hash, [p, sub] = h.replace(/^#/, "").split("/");
  const canon = () => history.replaceState(null, "", location.pathname + location.search + hashFor());
  // notifica «Nuovo feedback» all'amministratore (0027) e manuale: si aprono sopra la pagina corrente (menu.js, caricato dopo)
  if (p === "feedback") { canon(); setTimeout(() => window.openFeedback && openFeedback(), 0); return false; }
  if (p === "manuale") { canon(); setTimeout(() => window.openManual && openManual(), 0); return false; }
  const tab = { settimana: "week", inbox: "inbox", proposte: "props", famiglia: "family" }[p];
  if (!tab) return false;
  let changed = tab !== state.tab;
  if (tab === "inbox") {
    const k = Object.keys(IB_SLUG).find((x) => IB_SLUG[x] === sub || IB_OLD[x] === sub) || inboxTab();
    if (k !== inboxTab() || changed) { localStorage.setItem("inboxTab", k); changed = true; state.inbox = null; }
  } else if (tab === "family" && window.FAM) {
    const m = sub === "guida" ? "wizard" : "all";
    if (m !== FAM.getMode() || changed) { FAM.setMode(m); changed = true; }
  }
  state.tab = tab; RT.urlReady = true;
  canon(); // alias e indirizzi parziali diventano quelli canonici, senza nuove voci
  if (changed && $("ev").open) $("ev").close();
  return changed;
}
const goRoute = () => { if (state.tab === "week" && !state.week) loadAll(); else render(); };
openFromHash();
addEventListener("hashchange", () => { if (ROUTER()) return; if (openFromHash()) goRoute(); });
addEventListener("popstate", () => {
  if (ROUTER()) return;
  if (RT.skipPop) { RT.skipPop--; return; }
  if (RT.evPushed) { RT.evPushed = false; if ($("ev").open) $("ev").close(); return; } // Indietro chiude il dettaglio
  if (openFromHash()) goRoute();
});
$("ev").addEventListener("close", () => { if (ROUTER()) return; if (RT.evPushed) { RT.evPushed = false; RT.skipPop++; history.back(); } }); // chiuso a mano: toglie la sua voce
navigator.serviceWorker && navigator.serviceWorker.addEventListener("message", (e) => { if (ROUTER()) return; if (e.data && e.data.type === "open" && typeof e.data.hash === "string") { location.hash = e.data.hash; } });

/** Ponte verso la nuova app (web/src/ponte.ts): dati e funzioni della PWA classica, in sola lettura per le pagine Preact. */
window.FJ_APP = { state, NAME, dayLabel, clashRow, render, $, api, badges, regEv, OWN, isoWeek, curMode, isMobile, VIEWS, badgeCounts, RT, daysShown, loadAll, fetchWeek, refreshAfterConfirm, renderRail, vaiPeriodo, vaiOggi, apriScheda, applyMode, kidKeys, registerKids, atStart, gridSpan, usesDays };
