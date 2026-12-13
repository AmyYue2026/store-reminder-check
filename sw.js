// 囤货管家 Service Worker v13
const CACHE_NAME = 'stockpile-tracker-v13';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './sw.js',
  './icon-96.png',
  './icon-144.png',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];

// 安装：缓存核心资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// 激活：清理旧缓存，立即接管
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// 请求拦截：网络优先，缓存回退（保证拿到最新版本）
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, clone);
        });
      }
      return response;
    }).catch(() => {
      return caches.match(event.request).then((cached) => {
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});

// 点击到期通知：聚焦已打开的 App，并定位到对应物品
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const itemId = event.notification.data && event.notification.data.itemId;
  if (!itemId) return;
  const targetUrl = new URL(`./?item=${encodeURIComponent(itemId)}`, self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find(entry => entry.url.startsWith(self.registration.scope));
      if (client) {
        await client.focus();
        client.postMessage({ type: 'OPEN_ITEM', itemId });
        return;
      }
      if (self.clients.openWindow) await self.clients.openWindow(targetUrl);
    })
  );
});

// 监听消息：手动更新
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
