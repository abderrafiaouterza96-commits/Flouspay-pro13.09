// FlousPay v13.0 Service Worker — 100% cold offline boot with vendored Dexie and strict local asset precache.
const VERSION = "flouspay-v13.4-r5";
const NET_TIMEOUT_MS = 6000;
const CDN_TIMEOUT_MS = 20000;
const CORE = VERSION + "-core";
const CDN = VERSION + "-cdn";

const LOCAL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./privacy.html",
  "./icon-192.png",
  "./icon-512.png",
  "./locales.json",
  "./fonts/ibm-plex-sans-arabic-arabic-400.woff2",
  "./fonts/ibm-plex-sans-arabic-arabic-500.woff2",
  "./fonts/ibm-plex-sans-arabic-arabic-600.woff2",
  "./fonts/ibm-plex-sans-arabic-arabic-700.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-400.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-500.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-600.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-700.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-ext-400.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-ext-500.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-ext-600.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-ext-700.woff2",
  "./vendor/dexie.min.mjs",
  "./constants.js",
  "./db.js",
  "./crypto.js",
  "./migrate.js",
  "./store.js",
  "./finance.js",
  "./voice.js",
  "./lock.js",
  "./sync.js",
  "./app.js",
  "./ui/icons.js",
  "./ui/i18n.js",
  "./ui/charts.js",
  "./ui/modals.js",
  "./ui/accounts.js",
  "./ui/dashboard.js",
  "./ui/debts.js",
  "./ui/fixed.js",
  "./ui/goals.js",
  "./ui/calendar.js",
  "./ui/conflicts.js",
  "./ui/settings.js",
  "./ui/report.js",
  "./ui/onboarding.js",
  "./ui/tips.js",
  "./ui/advisorEngine.js",
  "./ui/receiptOcr.js",
];

// Best-effort precache of optional remote Firebase ESM SDK & OCR WASM modules (app still runs offline if CDN fails).
const CDN_ASSETS = [
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js",
];
const CDN_HOSTS = ["www.gstatic.com", "cdn.jsdelivr.net"];

function fetchWithTimeout(req, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(req, { signal: ctl.signal }).finally(() => clearTimeout(t));
}

async function precacheStrict(name, urls) {
  const cache = await caches.open(name);
  await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetch(new Request(u, { cache: "reload" }));
        if (res && res.ok) await cache.put(u, res);
      } catch (e) {
        console.warn("[sw] local precache miss", u, e);
      }
    })
  );
}

async function precacheOptional(name, urls) {
  const cache = await caches.open(name);
  await Promise.all(
    urls.map((u) =>
      cache.add(new Request(u, { mode: "cors" })).catch((e) => console.warn("[sw] optional CDN precache miss", u, e))
    )
  );
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    Promise.all([precacheStrict(CORE, LOCAL_ASSETS), precacheOptional(CDN, CDN_ASSETS)])
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CORE && k !== CDN).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
  if (e.data === "CLEAR_CACHES") {
    e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))));
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (!CDN_HOSTS.includes(url.hostname)) return;
    e.respondWith(
      caches.open(CDN).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetchWithTimeout(req, CDN_TIMEOUT_MS);
        if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }

  const isImmutable =
    url.pathname.includes("/fonts/") ||
    url.pathname.includes("/vendor/") ||
    /\.(woff2|png|svg|ico)$/i.test(url.pathname);

  if (isImmutable) {
    e.respondWith(
      caches.open(CORE).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetchWithTimeout(req, NET_TIMEOUT_MS);
        if (res && res.ok && res.type === "basic") c.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }

  e.respondWith(
    caches.open(CORE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetchWithTimeout(req, NET_TIMEOUT_MS)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            c.put(req, res.clone()).catch(() => {});
          }
          return res;
        })
        .catch(() => null);
      if (hit) {
        e.waitUntil(net);
        return hit;
      }
      const res = await net;
      if (res) return res;
      return req.mode === "navigate" ? (await c.match("./index.html")) || Response.error() : Response.error();
    })
  );
});
