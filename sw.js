// ===== 오프라인 도우미 (서비스 워커) =====
// 앱 파일을 기기에 저장해 두고, 인터넷이 끊겨도 앱이 열리게 해요.
// 여행 데이터는 Firebase가 따로 기기에 저장해 줘요.
const CACHE = 'archive-v2';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './cloud.js',
  './places.js',
  './prep.js',
  './defaults.js',
  './firebase-config.js',
  './manifest.webmanifest',
  './icons/icon.svg',
];

// 한 번 받으면 바뀌지 않는 외부 파일 (Firebase 도구, 글꼴, 국기 그림)
const IMMUTABLE_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'flagcdn.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // 앱 파일: 인터넷에서 최신 것을 먼저 받고, 안 되면 저장해 둔 것을 써요
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // Firebase 도구·글꼴·국기: 저장해 둔 게 있으면 그걸 바로 써요
  if (IMMUTABLE_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok || response.type === 'opaque') {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
