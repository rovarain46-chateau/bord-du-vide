/* Réseau d'abord : une nouvelle version est prise dès l'ouverture. Le cache ne sert que sans connexion. */
const CACHE = 'bord-du-vide';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', ...['pose', 'moves', 'fighter', 'body', 'touch', 'ai'].map(f => `js/moteur/${f}.js`), ...['input', 'audio', 'render', 'skins', 'musique', 'pistes', 'game', 'progres', 'modes', 'partage', 'ui', 'keys', 'pads', 'lesson', 'qr', 'net', 'live', 'main'].map(f => `js/app/${f}.js`)];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (e.request.method !== 'GET' || (u.origin !== location.origin && !font) || u.pathname.endsWith('salon.json')) return;
  const keep = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(font ? e.request : u.origin + u.pathname, c))); } return r; };
  if (font) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));
  /* par l'adresse et non par e.request : sinon le navigateur peut rendre la page gardée en réserve */
  e.respondWith(fetch(u.href, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
