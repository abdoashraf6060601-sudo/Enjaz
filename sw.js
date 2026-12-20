/* ENJAZ fast-start service worker
 * Instant cached startup on repeat visits; background refresh keeps deployments fresh.
 * Dynamic/API/auth/realtime and live map data are never cached.
 */
'use strict';

const PREFIX = 'enjaz-';
const VERSION = 'enjaz-v108-34-session-notification-routing';
const APP_CACHE = `${VERSION}-app`;
const CDN_CACHE = `${VERSION}-cdn`;
const CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com']);
const STATIC_FILE = /\.(?:html|js|css|png|jpe?g|webp|svg|ico|woff2?|ttf|otf|json)$/i;
const MAX_ENTRIES = 100;

self.addEventListener('message', event => {
  if (event.data?.type === 'ENJAZ_ACTIVATE_UPDATE') self.skipWaiting();
});

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(PREFIX) && name !== APP_CACHE && name !== CDN_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function isNeverCache(url) {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  if (host.includes('supabase') || host.includes('openfreemap') || host.includes('openstreetmap') || host.includes('mapbox')) return true;
  if (/\/(?:rest\/v1|auth\/v1|storage\/v1|realtime\/v1|functions\/v1)(?:\/|$)/i.test(path)) return true;
  if (/\/(?:tiles?|styles?)(?:\/|$)/i.test(path) || /\.(?:pbf|mvt)$/i.test(path)) return true;
  return false;
}

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_ENTRIES) {
    await Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map(key => cache.delete(key)));
  }
}

async function refresh(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response && response.ok && response.type !== 'opaque') {
      await cache.put(request, response.clone());
      await trimCache(cache);
    }
    return response;
  } catch (error) {
    return null;
  }
}

// Cached page is shown immediately; the newest HTML is fetched in the background.
async function fastNavigation(request, event) {
  const cache = await caches.open(APP_CACHE);
  const cached = await cache.match(request) || await cache.match('./index.html');
  if (cached) {
    event.waitUntil(refresh(request, APP_CACHE));
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok) event.waitUntil((async () => {
    await cache.put(request, response.clone());
    await trimCache(cache);
  })());
  return response;
}

// Cache hits return immediately. Cache writes and background refresh never delay rendering.
async function fastStatic(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    event.waitUntil(refresh(request, cacheName));
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok && response.type !== 'opaque') {
    event.waitUntil((async () => {
      await cache.put(request, response.clone());
      await trimCache(cache);
    })());
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (isNeverCache(url)) return;

  if (request.mode === 'navigate' || (url.origin === self.location.origin && /\.html$/i.test(url.pathname))) {
    event.respondWith(fastNavigation(request, event));
    return;
  }

  if (url.origin === self.location.origin && STATIC_FILE.test(url.pathname)) {
    event.respondWith(fastStatic(request, APP_CACHE, event));
    return;
  }

  if (CDN_HOSTS.has(url.hostname.toLowerCase()) && STATIC_FILE.test(url.pathname)) {
    event.respondWith(fastStatic(request, CDN_CACHE, event));
  }
});

// Keep existing push-notification behavior.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch { data = { body: event.data?.text?.() || 'لديك إشعار جديد' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'إنجاز', {
    body: data.body || 'لديك إشعار جديد',
    icon: data.icon || './icon-192.png',
    badge: './icon-192.png',
    data: { url: data.url || '', order_id: data.order_id || data.data?.order_id || null },
    dir: 'rtl', lang: 'ar', silent: false
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const notificationData = event.notification.data || {};
  const fallback = notificationData.order_id ? `./?notification_order_id=${encodeURIComponent(notificationData.order_id)}` : './';
  const target = new URL(notificationData.url || fallback, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    for (const client of clients) {
      if ('focus' in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
