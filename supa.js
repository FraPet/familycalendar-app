// Dati da Supabase (FamilyCalendar). Con l'accesso fatto, la PWA legge settimana, giorni e avvisi da qui;
// senza accesso usa ancora il server locale. La chiave "publishable" e' pubblica per progetto: i dati li protegge la RLS.
// Sviluppo: su localhost, aprendo l'indirizzo con ?db=locale (si ricorda; ?db=online torna al progetto vero) l'app usa il database
// locale di `supabase start` (scripts/locale/avvia.sh) con gli accessi di prova; ?as=alice entra come Alice. Mai attivo altrove.
const LOCALE = (() => {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return false;
  const q = new URLSearchParams(location.search), db = q.get("db");
  if (db === "locale") localStorage.setItem("fcDb", "locale"); else if (db === "online") localStorage.removeItem("fcDb");
  if (q.get("as")) localStorage.setItem("fcAs", q.get("as") === "alice" ? "alice" : "francesco");
  return localStorage.getItem("fcDb") === "locale";
})();
const SUPA_URL = LOCALE ? "http://127.0.0.1:54321" : "https://wbnriuztfnbjckencboh.supabase.co";
const SUPA_KEY = LOCALE ? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH" : "sb_publishable_yv7BsS-laYAOPrNCss-ASg_gE90Qoiu";
const TZ = "Europe/Rome";
const CRIT_HOURS = [9, 16];
const OWNER = { Francesco: "francesco", Alice: "alice" };

/* "JWT expired": dal telefono l'app resta in background e una richiesta puo' partire con un token gia' scaduto.
   Alla risposta 401 "JWT expired" si prende il token piu' recente (o si rinnova, una volta sola anche con piu' richieste
   in parallelo: il refresh token e' monouso) e si riprova. Le chiamate di autenticazione non passano di qui.
   Se il rinnovo fallisce (sessione revocata o scaduta) si segna SUPA.expired: l'app mostra l'invito ad accedere di nuovo. */
let renewing = null;
const renew = () => renewing || (renewing = sb.auth.refreshSession().finally(() => { renewing = null; }));
async function fetchRenewing(url, opts = {}) {
  const r = await fetch(url, opts);
  if (r.status !== 401 || String(url).includes("/auth/v1/") || !/JWT expired/i.test(await r.clone().text().catch(() => ""))) return r;
  const used = new Headers(opts.headers || {}).get("Authorization");
  let session = (await sb.auth.getSession()).data.session;
  if (!session || "Bearer " + session.access_token === used) session = (await renew().catch(() => ({ data: {} }))).data?.session;
  if (!session) { SUPA.expired = true; return r; }
  const h = new Headers(opts.headers || {});
  h.set("Authorization", "Bearer " + session.access_token);
  return fetch(url, { ...opts, headers: h });
}
const sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, { global: { fetch: fetchRenewing }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
// Al ritorno in primo piano supabase-js rinnova gia' da solo il token (ha un suo ascoltatore di visibilitychange).
const SUPA = { session: null, people: null, expired: false };
SUPA.ready = sb.auth.getSession().then(({ data }) => { SUPA.session = data.session; });
let leaving = false; // uscita chiesta dall'utente: niente avviso "sessione scaduta"
sb.auth.onAuthStateChange((ev, s) => {
  const primo = !SUPA.session && s; // appena entrati: ridisegna con i dati veri
  const perso = SUPA.session && !s && ev === "SIGNED_OUT" && !leaving; // sessione chiusa dal server (refresh token revocato o scaduto)
  SUPA.session = s;
  if (s) SUPA.expired = false;
  if (perso) { SUPA.expired = true; SUPA.people = null; }
  if ((primo || perso) && typeof loadAll === "function") setTimeout(() => { state.week = null; loadAll(); }, 0);
  // Subito dopo l'accesso Google consegna il token di rinnovo: lo affidiamo alla funzione che lo conserva cifrato (una volta sola).
  if (s?.provider_refresh_token) setTimeout(() => connectGoogle(s).catch((e) => console.warn("Collegamento Google:", e.message)), 0);
});
/* Token di Google: nel browser non deve restare (revisione di sicurezza, punto 5). Come segno di "gia' consegnato" si
   tiene solo un'impronta SHA-256; consegnato il token, si toglie dalla sessione salvata da supabase-js (sb-...-auth-token).
   Se la consegna fallisce (account non ancora in una famiglia) il token resta finche' l'invito non e' accettato. */
const sha256 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");
function scrubProviderTokens() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!/^sb-.*-auth-token$/.test(k)) continue;
      const v = JSON.parse(localStorage.getItem(k));
      if (v && (v.provider_refresh_token || v.provider_token)) { delete v.provider_refresh_token; delete v.provider_token; localStorage.setItem(k, JSON.stringify(v)); }
    }
  } catch { /* formato inatteso: si lascia com'e' */ }
}
async function connectGoogle(s) {
  const token = s?.provider_refresh_token;
  if (!token) return false;
  const done = "gtoken:" + s.user.id, mark = await sha256(token);
  const prev = localStorage.getItem(done);
  if (prev === mark || prev === token) { if (prev === token) localStorage.setItem(done, mark); scrubProviderTokens(); return true; } // anche il segno vecchio (token in chiaro) diventa impronta
  const { data, error } = await sb.functions.invoke("connect-google", { body: { refresh_token: token } });
  if (error || data?.error) { console.warn("Collegamento Google:", error?.message || data.error); return false; }
  localStorage.setItem(done, mark);
  scrubProviderTokens();
  console.info("Google collegato:", data);
  return true;
}
// Segni scritti dalle versioni precedenti (token in chiaro): diventano impronte.
(async () => {
  for (const k of Object.keys(localStorage)) {
    const v = k.startsWith("gtoken:") ? localStorage.getItem(k) : null;
    if (v && !/^[0-9a-f]{64}$/.test(v)) localStorage.setItem(k, await sha256(v));
  }
})().catch(() => {});
SUPA.connectGoogle = async () => { await SUPA.ready; return connectGoogle(SUPA.session); };
/* Inviti (migrazione 0014): un account entra in una famiglia solo accettando un invito per la propria email verificata. */
SUPA.invites = async () => {
  await SUPA.ready;
  if (!SUPA.session) return [];
  const { data, error } = await sb.rpc("my_invites");
  return error ? [] : data || []; // senza la migrazione 0014: nessun invito
};
SUPA.acceptInvite = async (id) => {
  const { error } = await sb.rpc("accept_invite", { p_invite: id });
  if (error) throw new Error(error.message);
  SUPA.people = null;
  await SUPA.connectGoogle().catch(() => false); // ora l'account ha una persona: si consegna il token rimasto in attesa
};
SUPA.declineInvite = async (id) => {
  const { error } = await sb.rpc("decline_invite", { p_invite: id });
  if (error) throw new Error(error.message);
};
SUPA.login = LOCALE ? () => sb.auth.signInWithPassword({ email: (localStorage.getItem("fcAs") || "francesco") + "@local.test", password: "locale-dev-1234" }) : () => sb.auth.signInWithOAuth({
  provider: "google",
  options: { redirectTo: new URL("./", location.href).href, scopes: "https://www.googleapis.com/auth/calendar.events", queryParams: { access_type: "offline", prompt: "consent" } },
});
SUPA.logout = async () => { leaving = true; await sb.auth.signOut(); location.reload(); };

// ---- orari di Roma ----
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
function romeParts(ms) {
  const o = {};
  for (const p of fmt.formatToParts(new Date(ms))) o[p.type] = +p.value;
  return o;
}
/** Istante (ms) di una data e ora locali di Roma. */
function romeToMs(y, m, d, h = 0, mi = 0) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const p = romeParts(guess);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  let ms = guess - (asUtc - guess);
  const q = romeParts(ms); // controllo vicino al cambio ora
  const back = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute);
  if (back !== guess) ms += guess - back;
  return ms;
}
const ymd = (iso) => iso.split("-").map(Number);
const addDays = (iso, n) => { const [y, m, d] = ymd(iso); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const todayRome = () => { const p = romeParts(Date.now()); return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`; };
const mondayOf = (iso) => { const [y, m, d] = ymd(iso); const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; return addDays(iso, -wd); };
const hhmm = (ms) => { const p = romeParts(ms); return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`; };

async function loadPeople() {
  if (SUPA.people) return SUPA.people;
  const { data, error } = await sb.from("members").select("id,name,role,user_id");
  if (error) throw new Error(error.message);
  const people = Object.fromEntries(data.map((m) => [m.id, OWNER[m.name] || m.name.toLowerCase()]));
  const self = data.find((m) => m.user_id && m.user_id === SUPA.session?.user.id);
  SUPA.self = self ? { id: self.id, key: people[self.id], role: self.role } : null;
  // figli (bambini e ragazzi): hanno impegni propri (calendario dell'app o collegato) e l'orario scolastico
  SUPA.kids = data.filter((m) => m.role !== "adult").map((m) => ({ id: m.id, key: people[m.id], name: m.name }));
  // Elenco vuoto = richiesta partita senza sessione valida (RLS): non lo tengo, altrimenti tutti gli eventi resterebbero "Casa".
  if (data.length) SUPA.people = people;
  return people;
}

/* ---- conferme fatte nell'app (tabella event_confirmations): nessuna scrittura su Google ----
   Una proposta confermata si mostra come impegno: titolo senza "?", piena, del proprietario scelto, conta nei conflitti.
   Vale anche per la copia dello stesso evento su un altro calendario (stesso ical_uid). */
const stripQ = (t) => String(t || "").trim().replace(/\s*\?+$/, "");
const isQ = (t) => String(t || "").trim().endsWith("?");
async function loadConfirmations() {
  const people = await loadPeople();
  const { data, error } = await sb.from("event_confirmations").select("event_id,owner_kind,owner_member,confirmed_by,created_at,events(ical_uid,title,location,starts_at,ends_at,all_day)");
  if (error) throw new Error(error.message);
  const byId = {}, byUid = {};
  for (const c of data) {
    const x = { eventId: c.event_id, owner: c.owner_kind === "casa" ? "casa" : people[c.owner_member] || "casa", ownerId: c.owner_kind === "casa" ? null : c.owner_member, by: people[c.confirmed_by] || null, at: c.created_at, ev: c.events };
    byId[c.event_id] = x;
    if (c.events?.ical_uid) byUid[c.events.ical_uid] = x;
  }
  return { byId, byUid, list: Object.values(byId) };
}
/* ---- eventi eliminati nell'app (tabella event_dismissals): nessuna scrittura su Google, la riga evento resta ----
   Un evento eliminato sparisce da settimana, conflitti, avvisi, proposte e novita'. Vale anche per le copie
   dello stesso evento su altri calendari (stesso ical_uid e stesso inizio: non tutta la serie di un ricorrente). */
async function loadDismissals() {
  const people = await loadPeople();
  const { data, error } = await sb.from("event_dismissals").select("event_id,dismissed_by,created_at,events(ical_uid,title,location,starts_at,ends_at,all_day,calendars(owner_member_id))");
  if (error) throw new Error(error.message);
  const ids = new Set(), keys = new Set(), tk = new Set(), list = [];
  for (const d of data) {
    ids.add(d.event_id);
    const e = d.events;
    if (!e) continue;
    if (e.ical_uid) keys.add(e.ical_uid + "|" + Date.parse(e.starts_at));
    tk.add(stripQ(e.title) + "|" + Date.parse(e.starts_at));
    list.push({ eventId: d.event_id, by: people[d.dismissed_by] || null, owner: people[e.calendars?.owner_member_id] || "casa", title: e.title, location: e.location || "",
      allDay: e.all_day, s: Date.parse(e.starts_at), e: Date.parse(e.ends_at) });
  }
  list.sort((a, b) => a.s - b.s);
  return { ids, keys, tk, list };
}
const dismissed = (D, e) => D.ids.has(e.id) || (!!e.ical_uid && D.keys.has(e.ical_uid + "|" + Date.parse(e.starts_at)));

/* ---- eventi nascosti solo dalla MIA vista (tabella event_hides, 0023): ognuno vede e scrive solo i propri ----
   Un evento nascosto sparisce dalla settimana e dai conflitti di chi l'ha nascosto; per gli altri e per il server non cambia nulla.
   Stessa chiave delle eliminazioni (ical_uid + inizio) per le copie su piu' calendari. Senza la migrazione: lista vuota, ids = null. */
async function loadHides() {
  try {
    const { data, error } = await sb.from("event_hides").select("event_id,created_at,events(ical_uid,title,location,starts_at,ends_at,all_day,calendars(owner_member_id))");
    if (error || !data) return { ids: new Set(), keys: new Set(), list: [], on: false };
    const people = await loadPeople(), ids = new Set(), keys = new Set(), list = [];
    for (const h of data) {
      ids.add(h.event_id);
      const e = h.events; if (!e) continue;
      if (e.ical_uid) keys.add(e.ical_uid + "|" + Date.parse(e.starts_at));
      list.push({ eventId: h.event_id, owner: people[e.calendars?.owner_member_id] || "casa", title: e.title, location: e.location || "", allDay: e.all_day, s: Date.parse(e.starts_at), e: Date.parse(e.ends_at) });
    }
    list.sort((a, b) => a.s - b.s);
    return { ids, keys, list, on: true };
  } catch { return { ids: new Set(), keys: new Set(), list: [], on: false }; }
}
const hiddenBy = (H, e) => H.ids.has(e.id) || (!!e.ical_uid && H.keys.has(e.ical_uid + "|" + Date.parse(e.starts_at)));

/* ---- conflitti risolti nell'app (tabella conflict_resolutions): nessuna scrittura su Google ----
   Una coppia gestita non conta piu' come conflitto (resta visibile come "gestito"). La chiave di un evento non dipende
   dalla copia (stesso ical_uid e stesso inizio = stesso evento), cosi' la risoluzione vale per tutte le copie. */
const evKey = (e) => (e.ical_uid ? e.ical_uid + "|" + Date.parse(e.starts_at) : e.id);
const pairKey = (a, b) => [a, b].sort().join("~");
async function loadResolutions() {
  const people = await loadPeople();
  const { data, error } = await sb.from("conflict_resolutions")
    .select("event_a,event_b,resolved_by,note,created_at,a:events!conflict_resolutions_event_a_fkey(id,ical_uid,starts_at),b:events!conflict_resolutions_event_b_fkey(id,ical_uid,starts_at)");
  if (error) throw new Error(error.message);
  const out = {};
  for (const r of data) {
    if (!r.a || !r.b) continue;
    const k = pairKey(evKey(r.a), evKey(r.b)), x = out[k] || (out[k] = { rows: [], by: people[r.resolved_by] || null, note: r.note || "" });
    x.rows.push([r.event_a, r.event_b]);
  }
  return out;
}

const confOf = (C, e) => (isQ(e.title) && (C.byId[e.id] || (e.ical_uid && C.byUid[e.ical_uid]))) || null;

async function fetchEvents(first, n) {
  const people = await loadPeople();
  const [y, m, d] = ymd(first), [y2, m2, d2] = ymd(addDays(first, n));
  const from = new Date(romeToMs(y, m, d)).toISOString(), to = new Date(romeToMs(y2, m2, d2)).toISOString();
  // campi in piu' di Google (0026: descrizione, link, videochiamata, partecipanti): senza la migrazione si rilegge senza
  const q = (cols) => sb.from("events").select(cols).eq("status", "confirmed").lt("starts_at", to).gt("ends_at", from).order("starts_at").limit(2000);
  const BASE = "id,ical_uid,title,location,starts_at,ends_at,all_day,calendars(owner_member_id,kind)";
  const withDet = !SUPA.noDetails; // deciso PRIMA della richiesta: con richieste in parallelo ognuna riprova da se'
  let [{ data, error }, C, D, H] = await Promise.all([q(withDet ? BASE + ",description,html_link,conference_url,attendees" : BASE), loadConfirmations(), loadDismissals(), loadHides()]);
  if (error && withDet && /description|html_link|conference_url|attendees|column/i.test(error.message)) { SUPA.noDetails = true; ({ data, error } = await q(BASE)); }
  if (error) throw new Error(error.message);
  const seen = new Set(), out = [];
  for (const e of data) {
    if (dismissed(D, e)) continue;
    const cf = confOf(C, e);
    const owner = cf ? cf.owner : people[e.calendars?.owner_member_id] || "casa", title = cf ? stripQ(e.title) : e.title;
    const key = [owner, title, e.starts_at, e.ends_at].join("|"); // stesso impegno su due calendari = uno
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: e.id, k: evKey(e), owner, ownerId: cf ? cf.ownerId : e.calendars?.owner_member_id || null, proposal: isQ(title), confirmed: cf ? { eventId: cf.eventId, by: cf.by } : null,
      app: e.calendars?.kind === "personal" && !cf, // creato nell'app (impegni dei figli): si modifica da qui
      title, location: e.location || "", description: e.description || "", link: e.html_link || "", meet: e.conference_url || "", attendees: Array.isArray(e.attendees) ? e.attendees : [], allDay: e.all_day, s: Date.parse(e.starts_at), e: Date.parse(e.ends_at), hidden: hiddenBy(H, e) });
  }
  return out;
}

function clashFor(events, day) {
  const [y, m, d] = ymd(day);
  return CRIT_HOURS.filter((h) => {
    const t = romeToMs(y, m, d, h);
    const busy = (who) => events.some((e) => e.owner === who && !e.allDay && !e.proposal && e.s <= t && t < e.e);
    return busy("francesco") && busy("alice");
  });
}

/** Eventi per il motore di copertura (coverage.js): persona = proprietario del calendario (come la sincronizzazione,
 *  che lo mette tra i partecipanti); gli eventi del Comune non occupano nessuno. Le proposte restano con il «?». */
const covEvents = (events) => events.map((e) => ({ id: e.id, title: e.title, start: new Date(e.s).toISOString(), end: new Date(e.e).toISOString(),
  allDay: e.allDay, status: "confirmed", people: e.ownerId ? [{ memberId: e.ownerId, role: "participant" }] : [] }));

/** Postazioni di lavoro (casa/ufficio, da Google): per giorno e persona. Se la tabella non c'e' o non e' leggibile: niente. */
async function loadWorkLocs(first, n) {
  try {
    const people = await loadPeople(), [y, m, d] = ymd(first), [y2, m2, d2] = ymd(addDays(first, n));
    const { data, error } = await sb.from("work_locations").select("member_id,kind,label,starts_at,ends_at")
      .lt("starts_at", new Date(romeToMs(y2, m2, d2)).toISOString()).gt("ends_at", new Date(romeToMs(y, m, d)).toISOString()).limit(500);
    if (error || !data) return [];
    return data.filter((r) => people[r.member_id]).map((r) => ({ owner: people[r.member_id], kind: r.kind, s: Date.parse(r.starts_at), e: Date.parse(r.ends_at) }));
  } catch { return []; }
}

async function daysPayload(first, n) {
  // un giorno in piu' per parte: i turni a cavallo della mezzanotte guardano anche il giorno accanto
  const [events, resolved, locs] = await Promise.all([fetchEvents(addDays(first, -1), n + 2), loadResolutions().catch(() => ({})), loadWorkLocs(first, n) /* solo ripiego finche' le postazioni non si impostano nell'app (0029) */]), today = todayRome(), days = [];
  const shown = events.filter((e) => !e.hidden); // nascosti: fuori da vista e conflitti miei, ma restano nel motore di copertura (e' della famiglia)
  for (let i = 0; i < n; i++) {
    const day = addDays(first, i), [y, m, d] = ymd(day);
    const t0 = romeToMs(y, m, d), t1 = romeToMs(...ymd(addDays(day, 1)).slice(0, 3));
    const todays = shown.filter((e) => e.s < t1 && e.e > t0);
    days.push({
      date: day,
      weekday: new Date(day + "T12:00").toLocaleDateString(locale(), { weekday: "long" }),
      today: day === today,
      places: [],
      wl: [...new Map(locs.filter((l) => l.s < t1 && l.e > t0 && ["home", "office"].includes(l.kind)).map((l) => [l.owner + "|" + l.kind, { owner: l.owner, kind: l.kind }])).values()],
      clash: clashFor(shown, day),
      events: todays.map((e) => e.allDay
        ? { id: e.id, k: e.k, owner: e.owner, proposal: e.proposal, confirmed: e.confirmed, time: t("day.allDayCap"), title: e.title, location: e.location, allDay: true }
        : { id: e.id, k: e.k, owner: e.owner, proposal: e.proposal, confirmed: e.confirmed, time: `${hhmm(e.s)}-${hhmm(e.e)}`, title: e.title, location: e.location, allDay: false,
            s: Math.max(0, Math.round((e.s - t0) / 6e4)), e: Math.min(1440, Math.round((e.e - t0) / 6e4)) }),
    });
  }
  return { first, days, resolved, cov: covEvents(events) };
}

/** Stesse risposte del server locale, per i percorsi che Supabase sa gia' servire; altrimenti null. */
SUPA.data = async (path) => {
  await SUPA.ready;
  if (!SUPA.session) return null;
  const url = new URL(path, location.origin);
  if (url.pathname === "/api/week") {
    const off = +(url.searchParams.get("offset") || 0);
    return daysPayload(addDays(mondayOf(todayRome()), 7 * off), 7);
  }
  if (url.pathname === "/api/days") return daysPayload(url.searchParams.get("from"), +(url.searchParams.get("n") || 3));
  if (url.pathname === "/api/alerts") {
    const out = [], today = todayRome();
    for (const k of [1, 2]) {
      const day = addDays(today, k), events = await fetchEvents(day, 1), hours = clashFor(events, day);
      if (hours.length) out.push({ date: day, weekday: new Date(day + "T12:00").toLocaleDateString(locale(), { weekday: "long" }), hours });
    }
    return out;
  }
  return null;
};
/** Proposte scritte nel calendario (titolo con "?"): da oggi in poi, con le sovrapposizioni ad altri impegni. */
SUPA.proposals = async () => {
  await SUPA.ready;
  if (!SUPA.session) return [];
  const people = await loadPeople();
  const [{ data, error }, C, D] = await Promise.all([sb.from("events")
    .select("id,ical_uid,title,location,starts_at,ends_at,all_day,calendars(owner_member_id)")
    .eq("is_proposal", true).eq("status", "confirmed").gt("ends_at", new Date().toISOString()).order("starts_at").limit(100), loadConfirmations(), loadDismissals()]);
  if (error) throw new Error(error.message);
  const seen = new Set(), out = [];
  for (const e of data) {
    if (dismissed(D, e)) continue;
    const uid = (e.ical_uid || e.id) + "|" + e.starts_at; // stessa proposta su due calendari = una
    if (seen.has(uid)) continue;
    seen.add(uid);
    // Sovrapposizioni: impegni veri e proposte gia' confermate (non la proposta stessa ne' la sua copia).
    const { data: over } = await sb.from("events").select("id,ical_uid,title,starts_at,calendars(owner_member_id)")
      .eq("status", "confirmed").eq("all_day", false).lt("starts_at", e.ends_at).gt("ends_at", e.starts_at).limit(20);
    const ov = [], ovSeen = new Set();
    for (const o of over || []) {
      if (o.id === e.id || (e.ical_uid && o.ical_uid === e.ical_uid) || dismissed(D, o)) continue;
      const cf = confOf(C, o);
      if (isQ(o.title) && !cf) continue;
      const x = { owner: cf ? cf.owner : people[o.calendars?.owner_member_id] || "casa", title: stripQ(o.title) };
      const k = x.owner + "|" + x.title;
      if (!ovSeen.has(k)) { ovSeen.add(k); ov.push(x); }
    }
    const cf = confOf(C, e), s = Date.parse(e.starts_at), en = Date.parse(e.ends_at);
    out.push({
      id: e.id, owner: people[e.calendars?.owner_member_id] || "casa", title: stripQ(e.title), location: e.location || "",
      allDay: e.all_day, date: new Date(s).toLocaleDateString("sv-SE", { timeZone: TZ }), time: e.all_day ? t("day.allDayCap") : `${hhmm(s)}-${hhmm(en)}`,
      confirmed: cf ? { eventId: cf.eventId, owner: cf.owner, by: cf.by } : null,
      overlaps: ov.slice(0, 10),
    });
  }
  return out;
};
/** Conferma solo nell'app (nessuna scrittura su Google): "mine" = mia, "casa" = comune. Solo gli adulti (lo impone anche la RLS). */
SUPA.confirm = async (eventId, kind) => {
  await SUPA.ready;
  await loadPeople();
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const row = { event_id: eventId, confirmed_by: SUPA.self.id, owner_kind: kind === "casa" ? "casa" : "member", owner_member: kind === "casa" ? null : SUPA.self.id };
  const { error } = await sb.from("event_confirmations").insert(row);
  if (error) throw new Error(error.message);
};
SUPA.unconfirm = async (eventId) => {
  await SUPA.ready;
  const { error } = await sb.from("event_confirmations").delete().eq("event_id", eventId);
  if (error) throw new Error(error.message);
};
/** Conflitto gestito solo nell'app (nessuna scrittura su Google); annullare = togliere le righe della coppia. Solo gli adulti (lo impone anche la RLS). */
SUPA.resolve = async (a, b, note) => {
  await SUPA.ready;
  await loadPeople();
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const { error } = await sb.from("conflict_resolutions").insert({ event_a: a, event_b: b, resolved_by: SUPA.self.id, note: (note || "").trim().slice(0, 80) || null });
  if (error) throw new Error(error.message);
};
SUPA.unresolve = async (rows) => {
  await SUPA.ready;
  for (const [a, b] of rows) {
    const { error } = await sb.from("conflict_resolutions").delete().eq("event_a", a).eq("event_b", b);
    if (error) throw new Error(error.message);
  }
};
SUPA.pairKey = pairKey;
/** Elimina solo nell'app (nessuna scrittura su Google); ripristina = togli la riga. Solo gli adulti (lo impone anche la RLS). */
SUPA.dismiss = async (eventId) => {
  await SUPA.ready;
  await loadPeople();
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const { error } = await sb.from("event_dismissals").insert({ event_id: eventId, dismissed_by: SUPA.self.id });
  if (error) throw new Error(error.message);
};
SUPA.restore = async (eventId) => {
  await SUPA.ready;
  const { error } = await sb.from("event_dismissals").delete().eq("event_id", eventId);
  if (error) throw new Error(error.message);
};
/** Eventi eliminati nell'app, per ripristinarli. */
SUPA.dismissedList = async () => {
  await SUPA.ready;
  if (!SUPA.session) return [];
  return (await loadDismissals()).list.map((x) => ({ ...x, date: new Date(x.s).toLocaleDateString("sv-SE", { timeZone: TZ }),
    time: x.allDay ? t("day.allDayCap") : `${hhmm(x.s)}-${hhmm(x.e)}` }));
};
/** Nascondi solo dalla mia vista (0023): ognuno, anche i ragazzi. Ripristina = togli la mia riga. */
SUPA.hide = async (eventId) => {
  await SUPA.ready;
  const { error } = await sb.from("event_hides").insert({ event_id: eventId });
  if (error) throw new Error(error.message);
};
SUPA.unhide = async (eventId) => {
  await SUPA.ready;
  const { error } = await sb.from("event_hides").delete().eq("event_id", eventId);
  if (error) throw new Error(error.message);
};
/** Eventi nascosti da me, o null se la migrazione non c'e'. */
SUPA.hiddenList = async () => {
  await SUPA.ready;
  if (!SUPA.session) return null;
  const H = await loadHides();
  return H.on ? H.list.map((x) => ({ ...x, date: new Date(x.s).toLocaleDateString("sv-SE", { timeZone: TZ }), time: x.allDay ? t("day.allDayCap") : `${hhmm(x.s)}-${hhmm(x.e)}` })) : null;
};
SUPA.canConfirm = async () => {
  await SUPA.ready;
  if (!SUPA.session) return false;
  await loadPeople();
  return SUPA.self?.role === "adult";
};
/** Novita' dal settimanale di sabato: stesse regole del motore (le proposte con "?" non fanno notizia; tolto il "?" e' un evento nuovo). */
const isProp = (x) => !!x && String(x.title || "").trim().endsWith("?");
SUPA.news = async () => {
  await SUPA.ready;
  if (!SUPA.session) return null;
  const people = await loadPeople();
  const mon = mondayOf(todayRome()), [y, m, d] = ymd(addDays(mon, -2)); // sabato 9:00 prima del lunedi' di questa settimana
  const since = new Date(romeToMs(y, m, d, 9)).toISOString();
  const [{ data, error }, C, D] = await Promise.all([sb.rpc("news_for_me", { since }), loadConfirmations(), loadDismissals()]);
  if (error) throw new Error(error.message);
  // Eliminati nell'app: fuori dalle novita' (anche le copie: stesso titolo senza "?" e stesso inizio).
  const gone = (id, x) => D.ids.has(id) || (!!x && D.tk.has(stripQ(x.title) + "|" + Date.parse(x.start)));
  // Una conferma fatta nell'app vale come "tolto il ?": evento nuovo, del proprietario scelto, aggiunto da chi ha confermato.
  const rows = data.filter((c) => !gone(c.event_id, c.after || c.before)).map((c) => {
    const cf = C.byId[c.event_id];
    if (!cf) return { ...c, t: Date.parse(c.created_at) };
    const fix = (x) => (x ? { ...x, title: stripQ(x.title) } : x);
    return { ...c, before: fix(c.before), after: fix(c.after), owner: cf.owner, t: Date.parse(c.created_at) };
  });
  for (const cf of C.list) {
    if (!cf.ev || Date.parse(cf.at) < Date.parse(since) || gone(cf.eventId, { title: cf.ev.title, start: cf.ev.starts_at })) continue; // eliminata: la conferma resta ma non conta
    const ev = { title: stripQ(cf.ev.title), start: cf.ev.starts_at, end: cf.ev.ends_at, allDay: cf.ev.all_day, location: cf.ev.location };
    rows.push({ kind: "added", before: null, after: ev, owner: cf.owner, who: cf.by, created_at: cf.at, t: Date.parse(cf.at) + 1 });
  }
  rows.sort((a, b) => b.t - a.t);
  const seen = new Set(), out = [];
  for (const c of rows) { // dal piu' recente
    let kind = c.kind === "added" ? "new" : c.kind, before = c.before, after = c.after;
    if (isProp(after) || (after?.status === "cancelled" && isProp(before))) continue;
    if (isProp(before)) { kind = "new"; before = null; }
    const ev = after || before, key = [kind, ev.title, ev.start].join("|");
    if (seen.has(key)) continue; // lo stesso evento su due calendari
    seen.add(key);
    const s = Date.parse(ev.start), e = Date.parse(ev.end);
    const day = new Date(s).toLocaleDateString(locale(), { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
    const diff = kind === "changed" && before && after ? [
      before.title !== after.title && t("news.diffTitle", {a: before.title, b: after.title}),
      before.start !== after.start && t("news.diffTime", {a: hhmm(Date.parse(before.start)), b: hhmm(s)}),
      (before.location || "") !== (after.location || "") && t("news.diffPlace", {a: before.location || "—", b: after.location || "—"}),
    ].filter(Boolean).join(" · ") : "";
    out.push({
      kind, owner: c.owner || people[c.owner_member_id] || "casa", who: c.who || null, diff, title: ev.title, location: ev.location || "",
      when: `${day.charAt(0).toUpperCase() + day.slice(1)}, ${ev.allDay ? t("news.allDayLc") : hhmm(s) + "-" + hhmm(e)}`,
      at: new Date(c.created_at).toLocaleString(locale(), { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", ""),
    });
  }
  return out;
};
/** Notifiche push: chiede il permesso, si iscrive e salva la sottoscrizione (RLS: solo la propria). */
const VAPID_PUBLIC = "BJnc-FgyQXT4EVz3Bsvx7BCNVBmQADgtqZr1L6MNWYiKpqlDmlipDwxyiXCYXIwuAz85WonWgZDoi5l04xlyUoM";
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
SUPA.pushState = async () => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "non-supportato";
  if (Notification.permission === "denied") return "negato";
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ? "attive" : "spente";
};
SUPA.enablePush = async () => {
  await SUPA.ready;
  if (!SUPA.session) throw new Error(t("err.signInFirst"));
  if ((await Notification.requestPermission()) !== "granted") throw new Error(t("err.permDenied"));
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  const j = sub.toJSON();
  const { data: me, error: e1 } = await sb.from("members").select("id,family_id").eq("user_id", SUPA.session.user.id).maybeSingle();
  if (e1 || !me) throw new Error(e1 ? e1.message : t("err.noPerson"));
  const { error } = await sb.from("push_subscriptions").upsert({ member_id: me.id, family_id: me.family_id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
};
SUPA.disablePush = async () => {
  const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
};
SUPA.me = async () => {
  await SUPA.ready;
  if (!SUPA.session) return null;
  const { data } = await sb.from("members").select("name,role").eq("user_id", SUPA.session.user.id).maybeSingle();
  return { email: SUPA.session.user.email, name: data ? data.name : null, role: data ? data.role : null };
};
/** Preferenze delle notifiche InBox (colonne di notification_prefs, migrazione 0018). Senza riga valgono i valori predefiniti. */
const PREF_DEFAULT = { inbox_day_on: true, inbox_day_at: "07:00", inbox_day_days: 2, inbox_week_on: true, inbox_week_at: "20:00", swap_on: true, quiet_start: "22:00", quiet_end: "07:00" };
const hm = (t) => String(t || "").slice(0, 5);
SUPA.prefs = async () => {
  if (!SUPA.self) await SUPA.data("/api/week?offset=0").catch(() => null); // carica chi sono (SUPA.self)
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const { data, error } = await sb.from("notification_prefs").select(Object.keys(PREF_DEFAULT).join(",")).eq("member_id", SUPA.self.id).maybeSingle();
  if (error) throw new Error(/column|inbox_/i.test(error.message) ? t("err.prefsMissing") : error.message);
  const p = { ...PREF_DEFAULT, ...(data || {}) };
  for (const k of ["inbox_day_at", "inbox_week_at", "quiet_start", "quiet_end"]) p[k] = hm(p[k]);
  return p;
};
SUPA.savePrefs = async (p) => {
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const { data: m, error: e1 } = await sb.from("members").select("family_id").eq("id", SUPA.self.id).single();
  if (e1) throw new Error(e1.message);
  const row = { member_id: SUPA.self.id, family_id: m.family_id, ...p };
  const { error } = await sb.from("notification_prefs").upsert(row, { onConflict: "member_id" });
  if (error) throw new Error(error.message);
};
/** Storico dei messaggi dell'InBox ricevuti da questa persona (programmi e «Puoi sostituire»): le legge solo il destinatario. */
SUPA.history = async () => {
  await SUPA.ready;
  if (!SUPA.session) return [];
  const { data, error } = await sb.from("notifications").select("id,kind,title,body,deliver_at,status")
    .in("kind", ["inbox_day", "inbox_week", "swap"]).lte("deliver_at", new Date().toISOString()).order("deliver_at", { ascending: false }).limit(60);
  if (error) throw new Error(error.message);
  return data || [];
};
/* ---- Feedback dei tester (tabella feedback, 0027): chi scrive vede i propri, l'amministratore li vede tutti ---- */
const FB_MISSING = (m) => /feedback|is_app_admin|does not exist|schema cache/i.test(m || "");
SUPA.sendFeedback = async (body, context) => {
  await SUPA.ready;
  if (!SUPA.self) await loadPeople().catch(() => null);
  if (!SUPA.self) throw new Error(t("err.noAccount"));
  const { error } = await sb.from("feedback").insert({ member_id: SUPA.self.id, body, context: String(context || "").slice(0, 200) });
  if (error) throw new Error(FB_MISSING(error.message) ? "0027 non ancora online" : error.message);
};
/** { admin, list } oppure null se la migrazione non c'e'. */
SUPA.feedback = async () => {
  await SUPA.ready;
  if (!SUPA.session) return null;
  const [adm, res] = await Promise.all([sb.rpc("is_app_admin"), sb.from("feedback").select("id,body,context,status,created_at,member_id,members(name)").order("created_at", { ascending: false }).limit(200)]);
  if (res.error) { if (FB_MISSING(res.error.message)) return null; throw new Error(res.error.message); }
  return { admin: !adm.error && adm.data === true, list: res.data || [] };
};
SUPA.setFeedbackStatus = async (id, status) => {
  await SUPA.ready;
  const { error } = await sb.from("feedback").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
};
window.SUPA = SUPA;
