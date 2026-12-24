// Hors ligne : l'appli s'ouvre toujours depuis le cache, puis se met à jour en
// arrière-plan. Une modification apparaît donc à l'ouverture SUIVANTE.
const CACHE = "muscu-v1";
const FICHIERS = [
  "./", "index.html", "style.css", "app.js", "logique.js", "programme.js", "manifest.webmanifest",
  "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png",
];

// addAll est tout ou rien : jamais de mélange entre deux versions.
const telecharger = async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FICHIERS.map((f) => new Request(f, { cache: "no-cache" })));
};

self.addEventListener("install", (e) => e.waitUntil(telecharger().then(() => self.skipWaiting())));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const nom of await caches.keys()) {
    if (nom.startsWith("muscu-") && nom !== CACHE) await caches.delete(nom);
  }
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(e.request, { ignoreSearch: true })) ?? fetch(e.request);
  })());
  if (e.request.mode === "navigate") e.waitUntil(telecharger().catch(() => {})); // hors ligne : on garde le cache
});
