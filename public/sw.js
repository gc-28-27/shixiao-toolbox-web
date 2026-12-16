/* ============================================================
   Service Worker
   预缓存应用外壳，实现离线可用。静态资源走缓存优先，
   导航请求走网络优先并回退到缓存首页（保证更新及时）。
   ============================================================ */
var CACHE = 'shixiao-web-v0.4.0';
var PRECACHE = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/storage.js',
  './js/utils/devtools.js',
  './js/utils/invisible.js',
  './js/utils/qrcode.js',
  './js/tools/calculator.js',
  './js/tools/converter.js',
  './js/tools/datecalc.js',
  './js/tools/random.js',
  './js/tools/invisible.js',
  './js/tools/devtools.js',
  './js/tools/qrcode.js',
  './js/tools/todo.js',
  './js/tools/checkin.js',
  './js/tools/pomodoro.js',
  './js/tools/profile.js',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：网络优先，失败回退缓存首页
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(function () {
        return caches.match('./index.html');
      })
    );
    return;
  }

  // 静态资源：网络优先（保证更新即时生效），失败回退缓存（离线可用）
  event.respondWith(
    fetch(request).then(function (response) {
      if (response && response.status === 200) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(request, copy);
        });
      }
      return response;
    }).catch(function () {
      return caches.match(request);
    })
  );
});
