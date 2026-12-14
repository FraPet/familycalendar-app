/* Menu a discesa delle impostazioni, raggruppate per tema. In alto resta una sola icona.
   Per aggiungere una voce basta aggiungerla a una sezione di sections(): il resto (apertura, tastiera, stati) e' comune.
   Pensato per la versione finale: account, aspetto, notifiche, famiglia, calendari collegati, preferenze di silenzio/riepilogo. */
const ICON = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${d}</svg>`;
const I = {
  gear: ICON('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  sun: ICON('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'),
  moon: ICON('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  auto: ICON('<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
  bell: ICON('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'),
  user: ICON('<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>'),
  family: ICON('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M15 20v-1.5a4 4 0 0 1 4-4h1"/>'),
  link: ICON('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'),
  moonclock: ICON('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  out: ICON('<path d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9"/>'),
  in: ICON('<path d="M15 4h5v16h-5M8 8l-4 4 4 4M4 12h11"/>'),
};
const THEME_OPTS = [["auto", "Automatico", I.auto], ["light", "Chiaro", I.sun], ["dark", "Scuro", I.moon]];

const menuState = { me: null, push: "non-supportato", error: "" };
const menuEl = () => document.getElementById("menu");
const btnEl = () => document.getElementById("menu-btn");
const mesc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const theme = () => localStorage.getItem("theme") || "auto";

function applyThemeChoice(t) {
  localStorage.setItem("theme", t);
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = t;
}

function sections() {
  const logged = !!menuState.me;
  const pushOn = menuState.push === "attive";
  const pushOk = logged && menuState.push !== "non-supportato" && menuState.push !== "negato";
  const pushNote = !logged ? "Accedi per attivarle" : menuState.push === "negato" ? "Bloccate nel browser: riattivale dalle impostazioni del sito"
    : menuState.push === "non-supportato" ? "Su iPhone aggiungi prima l'app alla schermata Home" : pushOn ? "Attive su questo dispositivo" : "Spente su questo dispositivo";
  return [
    { title: "Account", rows: [
      logged
        ? `<div class="mrow"><span class="mic">${I.user}</span><span class="mtx"><b>${mesc(menuState.me.name || "Account")}</b><small>${mesc(menuState.me.email)}</small></span></div>
           <button class="mrow mact" data-m="logout" role="menuitem"><span class="mic">${I.out}</span><span class="mtx">Esci</span></button>`
        : `<button class="mrow mact" data-m="login" role="menuitem"><span class="mic">${I.in}</span><span class="mtx">Accedi con Google<small>Per leggere il calendario di famiglia</small></span></button>`,
    ] },
    { title: "Aspetto", rows: [
      `<div class="mrow"><span class="mtx">Tema</span><span class="mseg" role="group" aria-label="Tema">${THEME_OPTS.map(([k, l, ic]) =>
        `<button type="button" data-theme-set="${k}" aria-pressed="${theme() === k}" aria-label="${l}" title="${l}">${ic}</button>`).join("")}</span></div>`,
    ] },
    { title: "Notifiche", rows: [
      `<button class="mrow mact" data-m="push" role="menuitemcheckbox" aria-checked="${pushOn}" ${pushOk ? "" : "disabled"}>
         <span class="mic">${I.bell}</span><span class="mtx">Notifiche su questo dispositivo<small>${mesc(pushNote)}</small></span><span class="mswitch" aria-hidden="true" data-on="${pushOn}"></span></button>`,
      `<button class="mrow mact" data-m="prefs" role="menuitem" ${logged ? "" : "disabled"}><span class="mic">${I.moonclock}</span><span class="mtx">Orari e riepiloghi<small>InBox · silenzio notturno</small></span></button>`,
    ] },
    { title: "Famiglia", rows: [
      `<button class="mrow mact" data-m="family" role="menuitem"><span class="mic">${I.family}</span><span class="mtx">Famiglia<small>Persone · supporto · auto · turni · calendari</small></span></button>`,
      `<button class="mrow mact" data-m="wizard" role="menuitem"><span class="mic">${I.link}</span><span class="mtx">Guida passo passo</span></button>`,
    ] },
  ];
}

function renderMenu() {
  const err = menuState.error ? `<div class="merr" role="alert">${mesc(menuState.error)}</div>` : "";
  menuEl().innerHTML = err + sections().map((s) => `<div class="msec"><div class="mtitle">${s.title}</div>${s.rows.join("")}</div>`).join("") +
    `<div class="mfoot">FamilyCalendar · versione di prova</div>`;
  btnEl().innerHTML = I.user + `<i class="mdot" ${menuState.me ? "hidden" : ""}></i>`; // puntino: manca l'accesso
}

async function refreshMenu() {
  if (!window.SUPA) return renderMenu(); // libreria Supabase non caricata (es. offline): menu senza account
  await SUPA.ready;
  menuState.me = await SUPA.me().catch(() => null);
  menuState.push = menuState.me ? await SUPA.pushState().catch(() => "non-supportato") : "non-supportato";
  renderMenu();
}

function setOpen(open) {
  menuEl().hidden = !open;
  btnEl().setAttribute("aria-expanded", open);
  if (open) { menuState.error = ""; renderMenu(); refreshMenu(); }
}

document.addEventListener("click", async (ev) => {
  const btn = ev.target.closest("#menu-btn");
  if (btn) return setOpen(menuEl().hidden);
  if (!ev.target.closest("#menu")) { if (!menuEl().hidden) setOpen(false); return; }
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.dataset.themeSet) { applyThemeChoice(t.dataset.themeSet); if (typeof state !== "undefined") state.theme = t.dataset.themeSet; return renderMenu(); }
  try {
    if (t.dataset.m === "family" || t.dataset.m === "wizard") { setOpen(false); return window.FAM && FAM.open(t.dataset.m === "wizard" ? "wizard" : "all"); }
    if (t.dataset.m === "prefs") { setOpen(false); return openPrefs(); }
    if (t.dataset.m === "login") return window.SUPA && SUPA.login();
    if (t.dataset.m === "logout") return SUPA.logout();
    if (t.dataset.m === "push") { if (menuState.push === "attive") await SUPA.disablePush(); else await SUPA.enablePush(); }
  } catch (e) { menuState.error = e.message; }
  await refreshMenu();
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !menuEl().hidden) { setOpen(false); btnEl().focus(); }
});

renderMenu();
refreshMenu();

/* ---------- Pannello preferenze notifiche (InBox, avviso «Puoi sostituire», silenzio) ---------- */
async function openPrefs() {
  let dlg = document.getElementById("prefs");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "prefs"; document.body.appendChild(dlg); }
  dlg.innerHTML = '<form method="dialog" class="prefs"><h2>Orari e riepiloghi</h2><p class="hint">…</p></form>';
  dlg.showModal();
  let p;
  try { p = await SUPA.prefs(); } catch (e) { dlg.innerHTML = `<form method="dialog" class="prefs"><h2>Orari e riepiloghi</h2><p class="form-error" role="alert">${mesc(e.message)}</p><div class="actions"><button class="btn">Chiudi</button></div></form>`; return; }
  const sw = (k, label, sub) => `<label class="pfx-sw"><input type="checkbox" name="${k}" ${p[k] ? "checked" : ""}><span class="pfx-t"><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</span><i class="mswitch" aria-hidden="true"></i></label>`;
  const tm = (k, label) => `<label class="pfx-tm">${label}<input type="time" name="${k}" value="${p[k]}" required></label>`;
  dlg.innerHTML = `<form method="dialog" class="prefs" id="prefs-form"><h2>Orari e riepiloghi</h2>
    <section class="pfx">${sw("inbox_day_on", "Programma dei prossimi giorni", "Ogni giorno, con i tuoi turni")}
      <div class="pfx-row">${tm("inbox_day_at", "Alle")}<span class="pfx-days"><small>Giorni</small><span class="mseg" role="group" aria-label="Giorni coperti">${[1, 2, 3].map((n) => `<button type="button" data-pfd="${n}" aria-pressed="${n === p.inbox_day_days}" title="${n === 1 ? "Solo oggi" : `Oggi e ${n - 1 === 1 ? "domani" : "i prossimi " + (n - 1)}`}"><b>${n}</b></button>`).join("")}</span></span></div></section>
    <section class="pfx">${sw("inbox_week_on", "Programma della settimana", "Ogni domenica, per la settimana che arriva")}
      <div class="pfx-row">${tm("inbox_week_at", "Alle")}</div></section>
    <section class="pfx">${sw("swap_on", "Puoi sostituire", "Subito, se sei libero e c'è la babysitter")}</section>
    <section class="pfx"><div class="pfx-h">Silenzio notturno</div><div class="pfx-row">${tm("quiet_start", "Dalle")}${tm("quiet_end", "Alle")}</div></section>
    <p class="form-error" id="pfx-err" role="alert"></p>
    <div class="actions"><button type="button" class="btn" id="pfx-cancel">Annulla</button><button type="submit" class="btn primary">Salva</button></div></form>`;
  let days = p.inbox_day_days;
  dlg.querySelectorAll("[data-pfd]").forEach((b) => b.addEventListener("click", () => { days = Number(b.dataset.pfd); dlg.querySelectorAll("[data-pfd]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  dlg.querySelector("#pfx-cancel").addEventListener("click", () => dlg.close());
  dlg.querySelector("#prefs-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target), v = (k) => f.get(k), on = (k) => f.has(k);
    try {
      await SUPA.savePrefs({ inbox_day_on: on("inbox_day_on"), inbox_day_at: v("inbox_day_at"), inbox_day_days: days, inbox_week_on: on("inbox_week_on"), inbox_week_at: v("inbox_week_at"), swap_on: on("swap_on"), quiet_start: v("quiet_start"), quiet_end: v("quiet_end") });
      localStorage.setItem("inboxDays", String(days)); // lo stesso numero di giorni anche nella scheda InBox
      dlg.close();
    } catch (e) { dlg.querySelector("#pfx-err").textContent = e.message; }
  });
}
