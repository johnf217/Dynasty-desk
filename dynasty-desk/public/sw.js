// Dynasty Desk service worker (v42).
// Opens the app from this phone's saved copy, every time, without waiting for the network. The newest page is fetched
// behind it: if it's different, the app shows "New version ready. Reload", and the next open has it anyway.
// The font, icons and app files are kept too. Your MFL data (/api/...) always goes to the network and is never
// stored here.
//
// To switch this off, replace everything in this file with these two lines and upload it:
//   self.addEventListener("install", () => self.skipWaiting());
//   self.addEventListener("activate", () => self.registration.unregister());

const SHELL = "dd-shell-v2";   // the page (one copy, always the newest that loaded)
const STATIC = "dd-static-v2"; // font, icons, player photos

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all([
    caches.open(SHELL).then((c) => c.add(new Request("/", { cache: "reload" }))),
    caches.open(STATIC).then((c) => c.add("/archivo.woff2")),
  ]).catch(() => {}));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("dd-") && k !== SHELL && k !== STATIC) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    if (u.pathname.startsWith("/api/") || u.pathname.startsWith("/.netlify/") || u.pathname === "/sw.js") return;
    if (r.mode === "navigate") { e.respondWith(page(e)); return; }
    if (/\.(webp|png|jpe?g|svg|ico|webmanifest|woff2?)$/i.test(u.pathname)) e.respondWith(keepFresh(e));
  }
  // Player photos and everything else are left to the browser as usual.
});

// The page: the saved copy straight away; the newest one is saved for next time.
async function page(e) {
  const cache = await caches.open(SHELL);
  const saved = await cache.match("/");
  const net = fetch(e.request).then(async (res) => {
    const ok = res.ok && res.type === "basic" && (res.headers.get("content-type") || "").includes("text/html");
    if (!ok) return res;
    const copy = res.clone();
    if (saved) {
      // Same page as the saved one? (Compared by content, so it works whatever headers the host sends.)
      const [a, b] = await Promise.all([saved.clone().text(), res.clone().text()]);
      if (a === b) return res;
      await cache.put("/", copy);
      for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage({ type: "dd-update" });
    } else await cache.put("/", copy);
    return res;
  });
  if (!saved) return net;
  e.waitUntil(net.then(() => {}, () => {}));
  return saved.clone();
}

// The font and icons: the saved copy straight away, refreshed in the background for next time.
async function keepFresh(e) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(e.request);
  const net = fetch(e.request).then(async (res) => { if (res.ok) await cache.put(e.request, res.clone()); return res; });
  if (hit) { e.waitUntil(net.then(() => {}, () => {})); return hit; }
  return net;
}
