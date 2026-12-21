/**
 * CrazyPP Hub — Limpiador automático de Service Worker legado en la raíz (/).
 * Si un visor Meta Quest o navegador tenía cacheada la versión antigua del juego
 * en la raíz `https://crazypp.kendra.es/`, este SW se auto-desregistra y vacía
 * la caché antigua para que cargue inmediatamente el nuevo CrazyPP Hub.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch (_) {}
      try {
        await self.registration.unregister();
      } catch (_) {}
      try {
        const clients = await self.clients.matchAll({ type: "window" });
        for (const client of clients) {
          client.navigate(client.url);
        }
      } catch (_) {}
    })()
  );
});
