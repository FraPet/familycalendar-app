// Salva la pagina per aprirla anche offline; i dati (/api) si chiedono sempre alla rete.
const CACHE = "agenda-v52";
// Percorsi relativi alla cartella dell'app: funziona sia su localhost sia in una sottocartella (GitHub Pages).
const BASE = self.registration.scope;
const SHELL = ["", "index.html", "styles.css", "app.js", "supa.js", "menu.js", "manifest.webmanifest", "icon.svg"].map((p) => BASE + p);
// Una nuova versione prende subito il posto della vecchia (senza aspettare che si chiudano tutte le schede).
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (new URL(e.request.url).pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(() => caches.match(e.request)));
});

// Notifiche push: il server manda {title, body, tag, url}.
// url e' relativo alla cartella dell'app (scope): "./" o anche "/" aprono la PWA sia su GitHub Pages
// (/familycalendar-app/) sia in locale, mai la radice del sito.
const inScope = (u) => new URL(String(u || "").replace(/^\/+/, ""), BASE).href;
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "FamilyCalendar", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "FamilyCalendar", { body: d.body || "", tag: d.tag || undefined, icon: BASE + "icon.svg", badge: BASE + "icon.svg", data: { url: inScope(d.url) } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = inScope(e.notification.data && e.notification.data.url);
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(BASE) && "focus" in c) return c.focus(); // una finestra dell'app gia' aperta
    return clients.openWindow(url);
  }));
});
