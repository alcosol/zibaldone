// Zibaldone service worker: lets the app open without a network.
// App files: network first, always revalidated with the server (updates arrive at once), cached copy when offline or slow.
// Fonts: cache first. Google Drive and sign-in are never cached.
const APP = 'zib-app-v1', FONTS = 'zib-fonts';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const timeout = ms => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    e.respondWith(
      Promise.race([fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }), timeout(4000)])
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(r, copy)); }
          return res;
        })
        .catch(() => caches.match(r, { ignoreSearch: true })
          .then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(c => c.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') c.put(r, res.clone());
      return res;
    }))));
  }
});
