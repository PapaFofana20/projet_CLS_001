/* Service worker de Classora : cache minimal et réel (requis par Chrome pour
   déclencher `beforeinstallprompt`). Il ne touche ni aux appels Supabase ni à
   l'API : seules la coquille HTML et les ressources statiques sont mises en
   cache, avec le réseau en priorité pour la navigation. */
const CACHE = "classora-shell-v2";
const SHELL = ["/", "/index.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Seuls les fichiers réellement immuables sont mis en cache : les bundles
// Vite (nom haché) et les polices. Les images de /images/ gardent leur nom
// stable à travers les mises à jour : les mettre en cache-first servirait
// indéfiniment l'ancienne version sur les appareils déjà visités.
function isCacheableAsset(pathname) {
  return pathname.startsWith("/assets/") || /\.(?:woff2?)$/.test(pathname);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Une navigation SPA doit toujours servir la version la plus récente ;
  // la copie en cache ne sert que de filet de sécurité hors connexion.
  if (request.mode === "navigate") {
    event.respondWith(networkFirstShell(request));
    return;
  }

  // Les fichiers de Vite portent un hash : cache-first sans risque de staleness.
  if (isCacheableAsset(url.pathname)) {
    event.respondWith(cacheFirstAsset(request));
  }
  // Tout le reste (API, Supabase, données privées) n'est jamais mis en cache.
});

async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put("/index.html", response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match("/index.html")) || (await cache.match("/"));
    return cached || new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}
