// Service worker MakeLego
// - coquille de l'app : réseau d'abord (mise à jour), repli sur le cache hors-ligne
// - images des notices (data/**.jpg) : cache d'abord, ajoutées au fil de la lecture
const SHELL = 'ml-shell-v13';
const DATA = 'ml-data-v1';
const SHELL_FILES = [
  './', 'index.html', 'app.js', 'style.css', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'data/library.json', 'data/redhat-fedora/set.json',
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs',
  'js/lego3d.js', 'js/viewer3d.js',
  'vendor/three/three.module.min.js', 'vendor/three/OrbitControls.js', 'vendor/three/BufferGeometryUtils.js',
  'data/redhat-fedora/model/index.json', 'data/redhat-fedora/model/stand.json', 'data/redhat-fedora/model/brimA.json',
  'data/redhat-fedora/model/brimB.json', 'data/redhat-fedora/model/hub1.json', 'data/redhat-fedora/model/hub.json', 'data/redhat-fedora/model/crown.json',
  'data/redhat-fedora/model/final.json', 'data/redhat-fedora/cover.png',
  'data/quarkus/set.json', 'data/quarkus/model/index.json', 'data/quarkus/model/base.json',
  'data/quarkus/model/front.json', 'data/quarkus/model/stand.json', 'data/quarkus/cover.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, DATA].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (/\/data\/.+\.(jpe?g|png|webp)$/i.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(DATA);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    try {
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch {
      return (await c.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' ? c.match('index.html') : Response.error());
    }
  })());
});
