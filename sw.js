// Offline support: the app shell is cached so the app opens without a connection.
// Data itself is cached by Firestore and syncs when the connection returns.
const CACHE = 'goal-planner-v6';
const SHELL = [
  './', './index.html', './app.js', './firebase-backend.js', './firebase-config.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const put = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // App files: try the network first so updates arrive, fall back to cache offline.
    // no-cache: always ask the server for the newest version (cheap check), fall back to cache offline
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((r) => put(req, r)).catch(() => caches.match(req, { ignoreSearch: true })));
  } else if (url.hostname === 'www.gstatic.com') {
    // Firebase SDK (versioned, never changes): cache first.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
  }
});
