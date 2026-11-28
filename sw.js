// sw.js
// Offline shell. Our own files are served from the cache right away and
// refreshed in the background, so a new deploy shows up on the next visit.
// Exchange-rate requests are NOT handled here: currency.js does its own
// fallback to the last saved rate.

// Bump this when you add, remove or rename a file in SHELL.
const CACHE_NAME = "parwatch-shell-v5";
const FONT_CACHE = "parwatch-fonts-v1";

const SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/main.js",
  "./js/subscriptions.js",
  "./js/storage.js",
  "./js/currency.js",
  "./js/tags.js",
  "./js/backup.js",
  "./js/forecast.js",
  "./js/chart.js",
  "./js/motion.js",
  "./js/pwa.js",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/favicon-32.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
];

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // Only delete OUR old caches: github.io projects share one origin.
            .filter((key) => key.startsWith("parwatch-"))
            .filter((key) => key !== CACHE_NAME && key !== FONT_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function staleWhileRevalidate(event, cacheName, cacheKey) {
  const response = caches.open(cacheName).then(async (cache) => {
    const cached = await cache.match(cacheKey);
    const fresh = fetch(event.request).then(async (result) => {
      if (result.ok || result.type === "opaque") {
        await cache.put(cacheKey, result.clone());
      }
      return result;
    });

    if (cached) {
      event.waitUntil(fresh.catch(() => {}));
      return cached;
    }
    return fresh;
  });
  event.respondWith(response);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (FONT_HOSTS.includes(url.hostname)) {
    staleWhileRevalidate(event, FONT_CACHE, request);
    return;
  }

  // Everything else from other sites (the rate APIs) goes to the network.
  if (url.origin !== self.location.origin) return;

  const shellUrls = SHELL.map((path) => new URL(path, self.location).href);
  url.search = "";
  url.hash = "";
  if (!shellUrls.includes(url.href)) return;

  staleWhileRevalidate(event, CACHE_NAME, url.href);
});
