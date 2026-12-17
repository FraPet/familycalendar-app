// Salva la pagina per aprirla anche offline; i dati (/api e Supabase) si chiedono sempre alla rete.
const CACHE = "agenda-v153-035c403a";
// Percorsi relativi alla cartella dell'app: funziona sia su localhost sia in una sottocartella (GitHub Pages).
const BASE = self.registration.scope;
// Libreria Supabase a versione fissa (la stessa di index.html): senza di lei, offline la pagina resta senza dati e senza menu.
const SUPA_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0";
const SHELL = ["", "index.html", "styles.css", "app.js", "i18n.js", "coverage.js", "setup.js", "supa.js", "menu.js", "tip.js", "manual.js", "manual.css", "manifest.webmanifest", "icon.svg", "favicon.ico", "icon-192.png", "apple-touch-icon.png", "badge-96.png", "logo-chiaro.svg", "logo-scuro.svg", "assets/main-DUNifGJT.js"].map((p) => BASE + p).concat(SUPA_JS);
const KEEP = new Set(SHELL);
// cache: "reload" evita di salvare copie vecchie prese dalla cache HTTP (GitHub Pages tiene i file 10 minuti).
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url), bare = url.origin + url.pathname;
  if (req.method !== "GET" || (url.origin === location.origin && url.pathname.startsWith("/api/"))) return;
  const shell = KEEP.has(bare) || req.url === SUPA_JS || req.mode === "navigate";
  if (!shell) return; // Supabase e il resto vanno diretti alla rete, senza passare di qui
  e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => {
    // La copia offline segue l'ultima versione vista online (salvata senza ?v=, come nel precache).
    if (res.ok && KEEP.has(bare)) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(bare, copy))); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match(BASE) : Response.error())));
});

// Notifiche push: il server manda {title, body, tag, url}.
// url e' relativo alla cartella dell'app (scope): "./" o anche "/" aprono la PWA sia su GitHub Pages
// (/familycalendar-app/) sia in locale, mai la radice del sito. Un indirizzo fuori dall'app (anche assoluto) apre l'app.
const inScope = (u) => {
  try { const h = new URL(String(u || "").replace(/^\/+/, ""), BASE).href; return h.startsWith(BASE) ? h : BASE; } catch { return BASE; }
};
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Family Juggle", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Family Juggle", { body: d.body || "", tag: d.tag || undefined, icon: BASE + "icon-192.png", badge: BASE + "badge-96.png", data: { url: inScope(d.url) } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = inScope(e.notification.data && e.notification.data.url);
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const hash = (url.split("#")[1] ? "#" + url.split("#")[1] : "");
    for (const c of list) if (c.url.startsWith(BASE) && "focus" in c) { if (hash) c.postMessage({ type: "open", hash }); return c.focus(); } // una finestra dell'app gia' aperta
    return clients.openWindow(url);
  }));
});
