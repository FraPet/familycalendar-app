/* Menu a discesa delle impostazioni, raggruppate per tema. In alto resta una sola icona.
   Per aggiungere una voce basta aggiungerla a una sezione di sections(): il resto (apertura, tastiera, stati) e' comune.
   Pensato per la versione finale: account, aspetto, notifiche, famiglia, calendari collegati, preferenze di silenzio/riepilogo. */
const ICON = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${d}</svg>`;
const I = {
  gear: ICON('<path d="M19.2 9.0 L19.5 9.8 L22.2 9.7 L22.2 14.3 L19.5 14.2 L19.2 15.0 L18.8 15.8 L20.9 17.6 L17.6 20.9 L15.8 18.8 L15.0 19.2 L14.2 19.5 L14.3 22.2 L9.7 22.2 L9.8 19.5 L9.0 19.2 L8.2 18.8 L6.4 20.9 L3.1 17.6 L5.2 15.8 L4.8 15.0 L4.5 14.2 L1.8 14.3 L1.8 9.7 L4.5 9.8 L4.8 9.0 L5.2 8.2 L3.1 6.4 L6.4 3.1 L8.2 5.2 L9.0 4.8 L9.8 4.5 L9.7 1.8 L14.3 1.8 L14.2 4.5 L15.0 4.8 L15.8 5.2 L17.6 3.1 L20.9 6.4 L18.8 8.2Z"/><circle cx="12" cy="12" r="3"/>'),
  sun: ICON('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'),
  moon: ICON('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  auto: ICON('<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
  book: ICON('<path d="M4 4h7v16H4zM13 4h7v16h-7"/><path d="M6 8h3M15 8h3M6 12h3M15 12h3"/>'),
  pdf: ICON('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  note: ICON('<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8M8 12h5"/>'),
  bell: ICON('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'),
  user: ICON('<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>'),
  family: ICON('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M15 20v-1.5a4 4 0 0 1 4-4h1"/>'),
  link: ICON('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'),
  moonclock: ICON('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  out: ICON('<path d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9"/>'),
  in: ICON('<path d="M15 4h5v16h-5M8 8l-4 4 4 4M4 12h11"/>'),
};
const THEME_OPTS = [["auto", t("theme.auto"), I.auto], ["light", t("theme.light"), I.sun], ["dark", t("theme.dark"), I.moon]];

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
  const pushNote = !logged ? t("menu.push.login") : menuState.push === "negato" ? t("menu.push.denied")
    : menuState.push === "non-supportato" ? t("menu.push.unsupported") : pushOn ? t("menu.push.on") : t("menu.push.off");
  return [
    { title: t("menu.account"), rows: [
      logged
        ? `<div class="mrow"><span class="mic">${I.user}</span><span class="mtx"><b>${mesc(menuState.me.name || t("menu.account"))}</b><small>${mesc(menuState.me.email)}</small></span></div>
           <button class="mrow mact" data-m="logout" role="menuitem"><span class="mic">${I.out}</span><span class="mtx">${t("menu.logout")}</span></button>`
        : `<button class="mrow mact" data-m="login" role="menuitem"><span class="mic">${I.in}</span><span class="mtx">${t("menu.login")}<small>${t("menu.login.sub")}</small></span></button>`,
    ] },
    { title: t("menu.look"), rows: [
      `<div class="mrow"><span class="mtx">${t("menu.theme")}</span><span class="mseg" role="group" aria-label="${t("menu.theme")}">${THEME_OPTS.map(([k, l, ic]) =>
        `<button type="button" data-theme-set="${k}" aria-pressed="${theme() === k}" aria-label="${l}" title="${l}">${ic}</button>`).join("")}</span></div>`,
    ] },
    { title: t("menu.notif"), rows: [
      `<button class="mrow mact" data-m="push" role="menuitemcheckbox" aria-checked="${pushOn}" ${pushOk ? "" : "disabled"}>
         <span class="mic">${I.bell}</span><span class="mtx">${t("menu.notif.device")}<small>${mesc(pushNote)}</small></span><span class="mswitch" aria-hidden="true" data-on="${pushOn}"></span></button>`,
      `<button class="mrow mact" data-m="prefs" role="menuitem" ${logged ? "" : "disabled"}><span class="mic">${I.moonclock}</span><span class="mtx">${t("menu.prefs")}<small>${t("menu.prefs.sub")}</small></span></button>`,
    ] },
    { title: t("menu.family"), rows: [
      `<button class="mrow mact" data-m="family" role="menuitem"><span class="mic">${I.family}</span><span class="mtx">${t("menu.family")}<small>${t("menu.family.sub")}</small></span></button>`,
      `<button class="mrow mact" data-m="wizard" role="menuitem"><span class="mic">${I.link}</span><span class="mtx">${t("menu.wizard")}</span></button>`,
    ] },
    { title: t("menu.manual"), rows: [
      `<button class="mrow mact" data-m="manual" role="menuitem"><span class="mic">${I.book}</span><span class="mtx">${t("menu.manual")}<small>${t("menu.manual.sub")}</small></span></button>`,
      `<a class="mrow mact" href="manuale.pdf" target="_blank" rel="noopener" role="menuitem"><span class="mic">${I.pdf}</span><span class="mtx">${t("menu.manual.full")}<small>${t("menu.manual.full.sub")}</small></span></a>`,
    ] },
  ];
}

function renderMenu() {
  const err = menuState.error ? `<div class="merr" role="alert">${mesc(menuState.error)}</div>` : "";
  menuEl().innerHTML = err + sections().map((s) => `<div class="msec"><div class="mtitle">${s.title}</div>${s.rows.join("")}</div>`).join("") +
    `<div class="mfoot">${t("menu.foot")}</div>`;
  btnEl().innerHTML = I.gear + `<i class="mdot" ${menuState.me ? "hidden" : ""}></i>`; // puntino: manca l'accesso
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
  if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("menu")) return; // menu gia' in Preact (web/src/dialoghi/Menu.tsx)
    const btn = ev.target.closest("#menu-btn");
  if (btn) return setOpen(menuEl().hidden);
  if (!ev.target.closest("#menu")) { if (!menuEl().hidden) setOpen(false); return; }
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.dataset.themeSet) { applyThemeChoice(t.dataset.themeSet); if (typeof state !== "undefined") state.theme = t.dataset.themeSet; return renderMenu(); }
  try {
    if (t.dataset.m === "family" || t.dataset.m === "wizard") { setOpen(false); return window.FAM && FAM.open(t.dataset.m === "wizard" ? "wizard" : "all"); }
    if (t.dataset.m === "prefs") { setOpen(false); return openPrefs(); }
    if (t.dataset.m === "feedback") { setOpen(false); return openFeedback(); }
    if (t.dataset.m === "manual") { setOpen(false); return window.openManual && openManual(); }
    if (t.dataset.m === "login") return window.SUPA && SUPA.login();
    if (t.dataset.m === "logout") return SUPA.logout();
    if (t.dataset.m === "push") { if (menuState.push === "attive") await SUPA.disablePush(); else await SUPA.enablePush(); }
  } catch (e) { menuState.error = e.message; }
  await refreshMenu();
});
// feedback diretto dalla barra in alto (fase di prova: deve essere a un tocco)
document.addEventListener("click", (ev) => { if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("feedback")) return; if (ev.target.closest("#fbk-btn")) { setOpen(false); openFeedback(); } });
document.addEventListener("keydown", (ev) => {
  if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("menu")) return; // menu gia' in Preact (web/src/dialoghi/Menu.tsx)
    if (ev.key === "Escape" && !menuEl().hidden) { setOpen(false); btnEl().focus(); }
});

renderMenu();
refreshMenu();

/* ---------- Pannello preferenze notifiche (InBox, avviso «Puoi sostituire», silenzio) ---------- */
async function openPrefs() {
  if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("prefs") && window.openPrefs !== openPrefs) return window.openPrefs(); // versione Preact (web/src/dialoghi/Preferenze.tsx)
  let dlg = document.getElementById("prefs");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "prefs"; document.body.appendChild(dlg); }
  dlg.innerHTML = '<form method="dialog" class="prefs"><h2>' + t("prefs.title") + '</h2><p class="hint">…</p></form>';
  dlg.showModal();
  let p;
  try { p = await SUPA.prefs(); } catch (e) { dlg.innerHTML = `<form method="dialog" class="prefs"><h2>${t("prefs.title")}</h2><p class="form-error" role="alert">${mesc(e.message)}</p><div class="actions"><button class="btn">${t("common.close")}</button></div></form>`; return; }
  const sw = (k, label, sub) => `<label class="pfx-sw"><input type="checkbox" name="${k}" ${p[k] ? "checked" : ""}><span class="pfx-t"><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</span><i class="mswitch" aria-hidden="true"></i></label>`;
  const tm = (k, label) => `<label class="pfx-tm">${label}<input type="time" name="${k}" value="${p[k]}" required></label>`;
  dlg.innerHTML = `<form method="dialog" class="prefs" id="prefs-form"><h2>${t("prefs.title")}</h2>
    <section class="pfx">${sw("inbox_day_on", t("prefs.day"), t("prefs.day.sub"))}
      <div class="pfx-row">${tm("inbox_day_at", t("common.at"))}<span class="pfx-days"><small>${t("prefs.days.label")}</small><span class="mseg" role="group" aria-label="${t("prefs.days.group")}">${[1, 2, 3].map((n) => `<button type="button" data-pfd="${n}" aria-pressed="${n === p.inbox_day_days}" title="${t(n === 1 ? "prefs.days.1" : n === 2 ? "prefs.days.2" : "prefs.days.n", { n: n - 1 })}"><b>${n}</b></button>`).join("")}</span></span></div></section>
    <section class="pfx">${sw("inbox_week_on", t("prefs.week"), t("prefs.week.sub"))}
      <div class="pfx-row">${tm("inbox_week_at", t("common.at"))}</div></section>
    <section class="pfx"><div class="pfx-h">${t("prefs.quiet")}</div><div class="pfx-row">${tm("quiet_start", t("common.from"))}${tm("quiet_end", t("common.at"))}</div></section>
    <p class="form-error" id="pfx-err" role="alert"></p>
    <div class="actions"><button type="button" class="btn" id="pfx-cancel">${t("common.cancel")}</button><button type="submit" class="btn primary">${t("common.save")}</button></div></form>`;
  let days = p.inbox_day_days;
  dlg.querySelectorAll("[data-pfd]").forEach((b) => b.addEventListener("click", () => { days = Number(b.dataset.pfd); dlg.querySelectorAll("[data-pfd]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  dlg.querySelector("#pfx-cancel").addEventListener("click", () => dlg.close());
  dlg.querySelector("#prefs-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target), v = (k) => f.get(k), on = (k) => f.has(k);
    try {
      await SUPA.savePrefs({ inbox_day_on: on("inbox_day_on"), inbox_day_at: v("inbox_day_at"), inbox_day_days: days, inbox_week_on: on("inbox_week_on"), inbox_week_at: v("inbox_week_at"), quiet_start: v("quiet_start"), quiet_end: v("quiet_end") });
      localStorage.setItem("inboxDays", String(days)); // lo stesso numero di giorni anche nella scheda InBox
      dlg.close();
    } catch (e) { dlg.querySelector("#pfx-err").textContent = e.message; }
  });
}

/* ---------- Feedback: chi prova l'app scrive un'idea o un problema; l'amministratore li legge tutti (0027) ---------- */
const FB_ST = [["new", t("fbk.new")], ["seen", t("fbk.seen")], ["done", t("fbk.done")]];
async function openFeedback() {
  if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("feedback") && window.openFeedback !== openFeedback) return window.openFeedback(); // versione Preact (web/src/dialoghi/Feedback.tsx)
  let dlg = document.getElementById("fbk");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "fbk"; document.body.appendChild(dlg); }
  const ctx = () => `v${(document.querySelector('script[src^="app.js"]')?.getAttribute("src") || "").split("v=")[1] || "?"} · ${typeof state !== "undefined" ? state.tab + "/" + (state.view || "") : ""} · ${innerWidth}px`;
  const draw = async (msg) => {
    let fb = null, err = "";
    try { fb = await SUPA.feedback(); } catch (e) { err = e.message; }
    const off = fb === null && !err;
    const row = (r) => `<li class="fbk-i s-${mesc(r.status)}"><div class="fbk-h"><b>${mesc(r.members?.name || "?")}</b><small>${new Date(r.created_at).toLocaleString(locale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small>${fb.admin ? `<span class="mseg" role="group" aria-label="${t("fbk.state")}">${FB_ST.map(([k, l]) => `<button type="button" data-fbs="${r.id}|${k}" aria-pressed="${r.status === k}" title="${l}">${l}</button>`).join("")}</span>` : `<em class="fbk-st">${mesc((FB_ST.find(([k]) => k === r.status) || ["", ""])[1])}</em>`}</div><p>${mesc(r.body)}</p>${fb.admin && r.context ? `<small class="fbk-c">${mesc(r.context)}</small>` : ""}</li>`;
    dlg.innerHTML = `<form method="dialog" class="prefs fbk" id="fbk-form"><h2>${t("fbk.title")}</h2>
      ${off ? `<div class="chips"><span class="fm-tag bad">${t("fbk.offline")}</span></div>` : ""}
      <textarea name="body" rows="4" maxlength="2000" required placeholder="${t("fbk.placeholder")}" ${off ? "disabled" : ""}></textarea>
      <p class="form-error" role="alert">${mesc(err)}</p>${msg ? `<p class="fbk-ok">${mesc(msg)}</p>` : ""}
      <div class="actions"><button type="button" class="btn" data-fbclose>${t("common.close")}</button><button type="submit" class="btn primary" ${off ? "disabled" : ""}>${t("fbk.send")}</button></div>
      ${fb && fb.list.length ? `<h3>${fb.admin ? t("fbk.received") : t("fbk.yours")} <small>${fb.list.length}</small></h3><ul class="fbk-l">${fb.list.map(row).join("")}</ul>` : ""}</form>`;
    dlg.querySelector("[data-fbclose]").addEventListener("click", () => dlg.close());
    dlg.querySelectorAll("[data-fbs]").forEach((b) => b.addEventListener("click", async () => {
      const [id, st] = b.dataset.fbs.split("|");
      try { await SUPA.setFeedbackStatus(id, st); await draw(); } catch (e) { dlg.querySelector(".form-error").textContent = e.message; }
    }));
    dlg.querySelector("#fbk-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const body = String(new FormData(ev.target).get("body") || "").trim();
      if (!body) return;
      ev.submitter && (ev.submitter.disabled = true);
      try { await SUPA.sendFeedback(body, ctx()); await draw(t("fbk.sent")); }
      catch (e) { dlg.querySelector(".form-error").textContent = e.message; ev.submitter && (ev.submitter.disabled = false); }
    });
  };
  dlg.innerHTML = '<form method="dialog" class="prefs"><h2>' + t("fbk.title") + '</h2><p class="hint">…</p></form>';
  if (!dlg.open) dlg.showModal();
  await draw();
}
window.openFeedback = openFeedback;
