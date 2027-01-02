/* 중국 항공권 최저가 — 경량 서비스워커
 * 전략: 네트워크 우선(network-first) + 오프라인 시 캐시 폴백
 * - 온라인일 때는 항상 최신 파일을 받아 캐시를 갱신하고,
 * - 네트워크가 없을 때만 캐시된 셸을 보여 줍니다.
 * 가격 데이터가 들어 있는 index.html 을 고칠 때는 캐시 버전(CACHE)을 올려 주세요.
 */
const CACHE = 'china-flights-v7';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './og-image.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(
        SHELL.map(url =>
          fetch(url, { cache: 'reload' })
            .then(res => (res && res.ok ? cache.put(url, res) : undefined))
            .catch(() => undefined)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 다른 사이트(네이버·트립닷컴·구글 등) 요청은 그대로 통과시킵니다.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => {
          if (hit) return hit;
          if (req.mode === 'navigate') {
            return caches.match('./index.html').then(index => index || caches.match('./'));
          }
          return Response.error();
        })
      )
  );
});
