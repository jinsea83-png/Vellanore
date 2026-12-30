// 《벨라노어 연대기 (VELLANOR)》 Service Worker — 앱 셸 프리캐시(오프라인 실행)
const CACHE = 'vellanor-v0.3.3';
const CORE = ['./', './index.html', './css/style.css', './js/game.js', './manifest.webmanifest', './assets/splash.webp',
  './assets/audio/title.mp3', './assets/audio/journey.mp3', './assets/audio/battle.mp3', './assets/audio/boss.mp3', './assets/audio/ending.mp3',
  './assets/fonts/NotoSansTC-Regular.woff2', './assets/fonts/NotoSansTC-Bold.woff2', './assets/fonts/NotoSerifTC-Regular.woff2', './assets/fonts/NotoSerifTC-Bold.woff2'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
