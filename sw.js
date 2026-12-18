
const CACHE_NAME = 'enjaz-v107-12-speed2';

const APP_FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js?v=107.10',
  './enjaz_v61.js?v=107.10',
  './config.js',
  './i18n.js?v=107.10.3',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './delivery-hero.jpg',
  './enjaz-hero-reference.png',
  './hero-delivery.svg'
];

const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'unpkg.com'
];

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.allSettled(
        APP_FILES.map(async file => {
          try {
            const response = await fetch(file, { cache: 'reload' });
            if (response.ok) {
              await cache.put(file, response);
            }
          } catch (error) {
            // Continue installation if one file fails.
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith('enjaz-') && key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

function isSensitiveRequest(url) {
  return (
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/auth/v1/') ||
    url.pathname.includes('/storage/v1/') ||
    url.pathname.includes('/functions/v1/') ||
    url.pathname.includes('/realtime/') ||
    url.pathname.includes('/graphql') ||
    url.pathname.includes('/api/')
  );
}

async function networkFirst(request, cache, fallbackKey) {
  try {
    const response = await fetch(request);

    if (response && response.ok) {
      await cache.put(fallbackKey, response.clone());
    }

    return response;
  } catch (error) {
    const cached = await cache.match(fallbackKey);

    if (cached) return cached;

    return new Response('التطبيق غير متاح حاليًا. تحقق من اتصال الإنترنت.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

async function staleWhileRevalidate(request, cache) {
  const cached = await cache.match(request);

  const update = fetch(request)
    .then(async response => {
      if (response && response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  return (await update) || new Response('', { status: 503 });
}

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (isSensitiveRequest(url)) return;

  // App page: show cached page immediately, refresh in background.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match('./index.html');

        const update = networkFirst(
          request,
          cache,
          './index.html'
        );

        if (cached) {
          event.waitUntil(update.then(() => undefined));
          return cached;
        }

        return update;
      })()
    );
    return;
  }

  // Cache static files hosted on the same domain.
  if (url.origin === self.location.origin) {
    const isStatic =
      /\.(js|css|png|jpg|jpeg|webp|svg|woff2?|ttf|ico)$/i.test(url.pathname);

    if (isStatic) {
      event.respondWith(
        caches.open(CACHE_NAME).then(cache =>
          staleWhileRevalidate(request, cache)
        )
      );
    }

    return;
  }

  // Cache stable third-party libraries only.
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        staleWhileRevalidate(request, cache)
      )
    );
  }
});

// Push notifications
self.addEventListener('push', event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = {
      body: event.data ? event.data.text() : ''
    };
  }

  const title = data.title || 'إنجاز';
  const options = {
    body: data.body || data.message || 'لديك إشعار جديد',
    icon: data.icon || './icon-192.png',
    badge: data.badge || './icon-192.png',
    data: data.data || { url: data.url || './' },
    tag: data.tag || 'enjaz-notification',
    renotify: true
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const targetUrl =
    event.notification.data?.url || './';

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(windowClients => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.navigate(targetUrl).then(() => client.focus());
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});
