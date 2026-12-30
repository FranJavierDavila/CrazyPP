/* =====================================================================
 * CRAZY PING PONG · SERVICE WORKER (r109 · hito M3 del roadmap MEJORAS.md)
 * =====================================================================
 * PWA INSTALABLE: icono en el casco, arranque sin teclear URL y
 * actualizaciones que el BUMP GOBIERNA SOLO.
 *
 *  · El NOMBRE de la caché lleva la versión (const CACHE = 'crazypp-vX.Y.Z-SDK6').
 *    bump_version.py parchea ese sello en cada bump: al publicarse una
 *    versión nueva el sw.js cambia de byte → el navegador actualiza el SW →
 *    activate BORRA las cachés viejas → invalidación automática. Adiós ?v=.
 *  · game.html: RED-PRIMERO con límite 4 s (r98 — era STALE-WHILE-REVALIDATE
 *    y el dueño veía SIEMPRE una visita por detrás: abría, leía la versión
 *    vieja y reportaba «no cambió nada» 4 rondas). Con red manda la red
 *    (no-store); la caché es la red de seguridad offline.
 *  · Datos vivos (PAGES-VERSION.txt, campeonatos, ugc): NETWORK-FIRST con
 *    fallback a caché (offline) — nunca sirven versiones viejas si hay red.
 *  · Assets estáticos (assets/, vendor/, iconos): CACHE-FIRST con relleno
 *    bajo demanda.
 *  · Sólo GET same-origin: el worker de telemetría (workers.dev) y PeerJS
 *    pasan de largo.
 *  · Sin precarga pesada: en install sólo la CÁSCARA (game.html + manifest
 *    + iconos); lo demás se cachea al volar. game.html pesa ~3,2 MB en
 *    disco (~1,0 MB gzip en tránsito — FX9: el comentario decía ~10 MB,
 *    era del monolito pre-modularización y ya nadie se lo creía).
 * ===================================================================== */


const CACHE = 'crazypp-v3.19.30-NETFIX2';   // ← SELLO: bump_version.py lo parchea

const SHELL = [
  './game.html',
  './manifest.webmanifest',
  './logo-192.png',
  './logo-512.png',
  // MOD90 (v3.8.0) · los 3 MOTORES externos precacheados: el juego ya no
  // es un único fichero autocontenido — si un módulo falta, no hay boot.
  './modules/physics_engine.js',
  './modules/audio_engine.js',
  './modules/net_engine.js',
  './modules/net_server.js',
  // r122 · el cargador del banco de voz en worker (sin él, offline no hay
  // megafonía: fetch+parse+atob del banco viven en este fichero)
  './modules/voz_worker.js',
  // AVT2 · avatar skinned (opcional; precacheado para boot completo offline)
  './modules/avatar_ik.js',
  './assets/club/CLUB.glb',
  './modules/club_social.js',
  // AAA-7 · plataforma WebXR nativa (KTX2/ASTC, Meshopt, XR Layers, MR Quest 3)
  './modules/xr_native.js',
  './assets/ktx2_manifest.json',
  // CrazyPP Hub · vinculación QR y sincronización segura por perfil
  './modules/hub_link_sync.js',
];

/* Rutas (relativas al scope /CrazyPP/) que son DATOS VIVOS: red primero.
 * OPT1c · los .glb entran aquí (lección r98 aplicada a los modelos): el
 * cache-first eterno colaba el GLB VIEJO de la caché aunque el CDN ya
 * sirviera el corregido (el dueño seguía viendo los avatares rotos de la
 * OPT1 tras el fix OPT1b) — ahora red primero con la caché como red de
 * seguridad offline; mismo patrón que ya usan los campeonatos. */
const VIVAS = [/\/championships\//, /\/ugc\//, /\/PAGES-VERSION\.txt$/, /\/robots\.txt$/, /\/telemetria\.html$/, /\/catalogo_avatares\.json$/, /\.glb$/];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // .add en serie con tolerancia: si un miembro de la cáscara falla (red
    // inestable al instalar), la instalación NO se revienta entera.
    for (const url of SHELL) {
      try {
        await cache.add(new Request(url, { cache: 'reload' }));
      } catch (e) { /* se rellenará al volar */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // AAA-7D · purga INMEDIATA de cachés viejas (antes esperaba 5 min y retenía
    // módulos antiguos como xr_native.js en las gafas).
    await self.clients.claim();
    try {
      const claves = await caches.keys();
      await Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    } catch (e) { /* la próxima activate lo reintenta */ }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function redPrimero(req, ms) {
  // r98 · game.html pasa de STALE-WHILE-REVALIDATE a RED-PRIMERO con límite:
  // el dueño abría UNA vez, veía la copia cacheada («cacheada || fresca» ga-
  // ranta ver la VIEJA aunque la red responda) y reportaba «no cambió nada»
  // — 4 rondas seguidas. Ahora la red manda (con no-store: ni el HTTP cache
  // de Pages puede colar una copia) y la caché es SOLO la red de seguridad
  // si la red tarda ms o falla (offline / casco sin wifi).
  const cache = await caches.open(CACHE);
  const cacheada = await cache.match(req, { ignoreSearch: true });
  try {
    const resp = await Promise.race([
      fetch(new Request(req, { cache: 'no-store' })),
      new Promise((res, rechaza) => setTimeout(() => rechaza(new Error('tarda')), ms || 4000)),
    ]);
    if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => { });
    return resp;
  } catch (e) {
    if (cacheada) return cacheada;
    throw e;
  }
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await fetch(new Request(req, { cache: 'no-store' }));
    if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => { });
    return resp;
  } catch (e) {
    const cacheada = await cache.match(req, { ignoreSearch: true });
    if (cacheada) return cacheada;
    throw e;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const cacheada = await cache.match(req, { ignoreSearch: true });
  if (cacheada) return cacheada;
  try {
    const resp = await fetch(req);
    if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => { });
    return resp;
  } catch (e) {
    if (cacheada) return cacheada;
    throw e;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;   // worker telemetría · PeerJS · Ko-fi
  // NETFIX1 · endpoints dinámicos (presencia, invitaciones, ICE, salas, WS, salud):
  // jamás pasan por caché (cacheFirst con ignoreSearch devolvía GET /api/presencia
  // sin ?lista=1 y vaciaba permanentemente el listado de jugadores online).
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/ws' ||
    url.pathname === '/healthz' ||
    url.pathname === '/readyz' ||
    url.pathname === '/metrics'
  ) {
    return;
  }
  if (url.pathname.endsWith('/game.html') || url.pathname.endsWith('/constructor_avatares.html')) {
    event.respondWith(redPrimero(req, 8000));
    return;
  }
  // AAA-7D · módulos JS y manifiesto KTX2 SIEMPRE red-primero (evita desfase entre game.html y xr_native.js)
  if (/\/modules\/[^/]+\.js$/.test(url.pathname) || url.pathname.endsWith('/assets/ktx2_manifest.json')) {
    event.respondWith(redPrimero(req, 5000));
    return;
  }
  // MAGIA2 / CLUB2.3 · scripts y manifests de campeonatos SIEMPRE red-primero sin caché HTTP vieja
  if (/\/championships\/.+\.(js|json)$/.test(url.pathname)) {
    event.respondWith(redPrimero(req, 6000));
    return;
  }
  // v3.6.242 · la PORTADA también red-primero: cache-first la servía vieja
  // PARA SIEMPRE (el salto ?v apuntaba a builds anteriores — informe del
  // dueño: «no veo la nueva versión»). Es un fichero minúsculo: la red
  // siempre llega, y con redPrimero el ?v que trae manda fresco.
  if (url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    event.respondWith(redPrimero(req, 3000));
    return;
  }
  if (VIVAS.some((re) => re.test(url.pathname))) {
    event.respondWith(networkFirst(req));
    return;
  }
  event.respondWith(cacheFirst(req));
});
