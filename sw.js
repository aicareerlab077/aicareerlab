/* Offline support for the AI Career Lab site. Bump VERSION when you upload a new index.html to clear old copies. */
const VERSION = "acl-v10";
const PAGE = VERSION + "-page", LIBS = "acl-libs-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== PAGE && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  // Never cache the admin page or Google/Firebase sign-in pages.
  if (url.pathname.endsWith("admin.html") || url.pathname.startsWith("/__/")) return;
  // The page itself (version 4: faster): show the saved copy at once, and fetch a fresh copy in the background
  // for next time. The first visit, and any visit with no saved copy, waits for the network as before.
  // Only the main page (not the course pages like /sql/).
  const ROOT = new URL(self.registration.scope).pathname;
  if (url.origin === location.origin && (url.pathname === ROOT || url.pathname === ROOT + "index.html")) {
    const fresh = fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(PAGE).then(c => c.put("./index.html", copy)); } return r; });
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match("./index.html").then(hit => hit || fresh).catch(() => fresh)
      .catch(() => caches.match("./")));
    return;
  }
  // Python (Pyodide) and fonts never change for a given address: keep them after the first download.
  if (url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/pyodide/") || url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") {
    e.respondWith(caches.open(LIBS).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }))));
    return;
  }
  // Small files next to the page (icons, data): cache as they are used.
  if (url.origin === location.origin && !url.pathname.endsWith("/") && !/\.(mp4|webm|html)$/.test(url.pathname) && !url.pathname.endsWith("admin.html")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(PAGE).then(c => c.put(req, copy)); } return r; })));
  }
});
