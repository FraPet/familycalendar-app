/* Stato e dati della app (settimana, proposte, novita', turni) e caricamento dalla rete. Le pagine, l'intestazione, gli indirizzi,
   i click e il dettaglio li disegna il bundle Preact (web/src), che legge tutto da window.FJ_APP (in fondo) e parte con loadAll().
   Senza il bundle questa pagina non funziona da sola. */
const R0 = 7 * 60, R1 = 22 * 60; // fascia oraria della griglia (7-22): serve alla linea dell'ora corrente
const NAME = { francesco: "Francesco", alice: "Alice", casa: "Comune" };
const state = { hideOwner: new Set(JSON.parse(localStorage.getItem("hideOwner") || "[]")), railMo: 0, canConfirm: false, selfKey: "", view: localStorage.getItem("view") || "grid", tab: "week", offset: 0, dayOff: 0, theme: localStorage.getItem("theme") || "auto", open: new Set(), me: localStorage.getItem("me") || "", week: null, alerts: [], news: [], props: null, cal: [], dismissed: [], openGroups: new Set(), rsvOpen: false };
const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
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

/** Elementi grafici al posto delle frasi: chip colorato (persona, titolo, ora) e icona di sovrapposizione. */
const CLASH_ICON = '<svg class="clash-ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" aria-label="' + t("cal.overlaps") + '" role="img"><rect x="3" y="3" width="11" height="11"/><rect x="10" y="10" width="11" height="11"/></svg>';
const chip = (e) => `<span class="chip" title="${esc(NAME[e.owner] || "")}"><i class="sw ${OWN[e.owner] || "c"}"></i><b>${esc(e.title)}</b>${e.time ? `<small>${esc(e.time.replace("-", "–"))}</small>` : ""}</span>`;
const clashRow = (list) => `<div class="chips">${CLASH_ICON}${list.map(chip).join("")}</div>`;

const OWN = { francesco: "f", alice: "a", casa: "c" };
/** Figli (da supa.js): nome e colore «k» nella vista, cosi' i loro impegni compaiono come quelli degli adulti. */
const kidKeys = () => (window.SUPA && SUPA.kids ? SUPA.kids.map((k) => k.key).filter((k) => k && !["francesco", "alice", "casa"].includes(k)) : []);
function registerKids() { if (window.SUPA && SUPA.kids) for (const k of SUPA.kids) if (k.key && !OWN[k.key]) { OWN[k.key] = "k"; NAME[k.key] = k.name; } }

/** Fa scorrere la linea dell'ora corrente: la riposiziona ogni 30 secondi. */
function tickNow() {
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  const hh = isMobile() ? 36 : 52; // stessa altezza di un'ora della griglia (web/src/settimana/griglia.tsx)
  document.querySelectorAll(".now").forEach((el) => { el.style.top = ((Math.min(Math.max(m, R0), R1) - R0) / 60) * hh + "px"; el.hidden = m < R0 || m > R1; });
}
setInterval(tickNow, 30000);

/* ---------- Novita' e InBox: letti o no (solo su questo dispositivo), per i numeri sulle schede ---------- */
const newsKey = (n) => [n.kind, n.title, n.when, n.at].join("|");
const readNews = () => { try { return new Set(JSON.parse(localStorage.getItem("newsRead") || "[]")); } catch { return new Set(); } };
const unreadNews = () => { const r = readNews(); return state.news.filter((n) => !r.has(newsKey(n))); };
/** Registra l'evento di una riga: il click su data-reg apre il dettaglio (web/src/azioni.ts). */
const regEv = (e, d) => { (state.evReg = state.evReg || []).push([e, d]); return state.evReg.length - 1; };
const inboxKey = (m) => m.kind + "|" + m.from;
const readBox = () => { try { return new Set(JSON.parse(localStorage.getItem("inboxRead") || "[]")); } catch { return new Set(); } };
const unreadInbox = () => (state.inbox ? state.inbox.filter((m) => !readBox().has(inboxKey(m))).length : 0);
/** Richieste di aiuto aperte per me (da oggi in poi). */
const helpForMe = () => { const c = state.cov, today = new Date().toLocaleDateString("sv-SE"); return c && c.me ? (c.helpOpen || []).filter((r) => r.recipient_id === c.me && r.on_date >= today) : []; };

/* ---------- caricamento e navigazione ---------- */
const badges = () => dispatchEvent(new Event("fj:guscio")); // numeri sulle schede: li ridisegna il guscio Preact da badgeCounts()
const badgeCounts = () => ({ props: (state.props && state.props.items && state.me ? state.props.items.filter((x) => x.status === "pending" && x.by !== state.me).length : 0) + state.cal.filter((x) => !x.confirmed).length, inbox: unreadInbox() + unreadNews().length + helpForMe().length });

function render() {
  document.body.dataset.view = state.view;
  document.body.dataset.tab = state.tab; // da 1200px le pagine senza calendario stanno al centro (styles.css)
  if (state.tab !== "week") { document.querySelector("main").classList.remove("wide"); $("rail").innerHTML = ""; }
  else if (state.week) { state.railMo = 0; document.querySelector("main").classList.toggle("wide", state.view === "grid"); renderRail(state.week); }
  // pagine, intestazione, titolo e indirizzo li disegna Preact (web/src: ponte.ts, guscio/, router.ts) a questo evento
  dispatchEvent(new Event("fj:render"));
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
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

function renderRail(w) { // colonna laterale: mini calendario e filtri (web/src/settimana/colonna.tsx)
  if (!w || state.tab !== "week") { $("rail").innerHTML = ""; return; }
  FJ_SETTIMANA.colonna(w);
}

/* Colonna laterale del desktop: si nasconde con il pulsante a sinistra delle viste (scelta ricordata). */
document.body.classList.toggle("norail", localStorage.getItem("railOff") === "1");
const RT = { urlReady: false, evPushed: false, skipPop: 0 }; // stato del router (web/src/router.ts): indirizzo pronto, voce del dettaglio, popstate da saltare

/** Ponte verso il bundle (web/src/ponte.ts): stato e funzioni di qui, usati dalle pagine Preact. */
window.FJ_APP = { state, NAME, dayLabel, clashRow, render, $, api, badges, regEv, OWN, isoWeek, curMode, isMobile, VIEWS, badgeCounts, RT, daysShown, loadAll, fetchWeek, refreshAfterConfirm, renderRail, vaiPeriodo, vaiOggi, apriScheda, kidKeys, registerKids, atStart, gridSpan, usesDays };
