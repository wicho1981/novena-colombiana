// Service Worker para que la Novena funcione 100% offline (textos, pesebre y audios reales)
const CACHE_NAME = "novena-colombiana-v20261221c";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./styles.css?v=20261221c",
  "./novena-data.js?v=20261221c",
  "./audio-engine.js?v=20261221c",
  "./live-room.js?v=20261221c",
  "./app.js?v=20261221c",
  "./manifest.webmanifest",
  "./pesebre-hero-sm.jpg",
  "./audio/maraca-1.mp3",
  "./audio/maraca-2.mp3",
  "./audio/pandereta-1.mp3",
  "./audio/pandereta-2.mp3",
  "./audio/pandereta-shake.mp3",
  "./audio/cascabel-1.mp3",
  "./audio/cascabel-2.mp3",
  "./audio/guiro.mp3",
  "./audio/chime-low.mp3",
  "./audio/chime-turn.mp3",
  "./audio/belltree.mp3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Audio e imágenes: caché primero (arranque instantáneo y offline)
  if (url.pathname.includes("/audio/") || url.pathname.endsWith(".jpg") || url.pathname.endsWith(".png")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // HTML / CSS / JS: red primero con respaldo en caché (siempre actualizado con internet, 100% usable sin señal)
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
  );
});
