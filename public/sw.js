const CACHE_NAME = 'codlink-pwa-v5';
const STATIC_ICON_SHELL = [
  '/manifest.json',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(STATIC_ICON_SHELL).catch(() => {});
        // Obtener la versión más reciente de index.html desde red para respaldo offline
        try {
          const freshIndex = await fetch('/index.html', { cache: 'no-store' });
          if (freshIndex && freshIndex.ok) {
            await cache.put('/index.html', freshIndex.clone());
          }
        } catch {
          // Sin conexión durante instalación
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ cleared: true });
          }
        })
        .catch(() => {})
    );
  }
  if (type === 'SET_APP_BADGE') {
    const rawCount = Number(event.data && event.data.count);
    const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    event.waitUntil(
      Promise.resolve()
        .then(() => {
          if (count > 0) {
            return self.registration.setAppBadge?.(count);
          }
          return self.registration.clearAppBadge?.();
        })
        .catch(() => {})
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Nunca cachear Supabase, WebSockets, API, /.well-known/ ni recursos de otros orígenes
  if (
    url.origin !== self.location.origin ||
    url.hostname.includes('supabase.') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/.well-known/')
  ) {
    return;
  }

  // Nunca cachear bundles CSS/JS/MJS ni /assets/ para evitar pantallas en blanco tras despliegues en Vercel
  const isBuildAsset =
    url.pathname.startsWith('/assets/') ||
    /\.(?:css|js|mjs|map)$/i.test(url.pathname);
  if (isBuildAsset) {
    return;
  }

  // Estrategia Network-First estricta para navegación y documentos HTML
  const acceptHeader = request.headers.get('accept') || '';
  const isHtmlRequest =
    request.mode === 'navigate' ||
    url.pathname === '/index.html' ||
    acceptHeader.includes('text/html');

  if (isHtmlRequest) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Solo cachear íconos y manifest estáticos con refresco en segundo plano
  const isCacheableStatic =
    url.pathname === '/manifest.json' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/icon-192.png' ||
    url.pathname === '/icon-512.png' ||
    url.pathname === '/icon-maskable-192.png' ||
    url.pathname === '/icon-maskable-512.png' ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/favicon.ico';

  if (isCacheableStatic) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      try {
        const text = event.data.text();
        payload = text ? { body: text } : {};
      } catch {
        payload = {};
      }
    }
  }

  const dataObj =
    payload && typeof payload.data === 'object' && payload.data !== null
      ? payload.data
      : {};
  const rawUnread =
    payload.unreadCount ??
    payload.badgeCount ??
    payload.badge ??
    payload.count ??
    dataObj.unreadCount ??
    dataObj.badgeCount;
  const parsedUnread = Number(rawUnread);
  const unreadCount =
    rawUnread === 0 || parsedUnread === 0
      ? 0
      : Number.isFinite(parsedUnread) && parsedUnread > 0
      ? Math.floor(parsedUnread)
      : 1;

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim()
      : 'COD LINK';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim()
      : 'Tienes nuevas notificaciones pendientes.';
  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim()
      : 'codlink-push';

  const badgeTask = Promise.resolve()
    .then(() => {
      if (unreadCount > 0) {
        return self.registration.setAppBadge?.(unreadCount);
      }
      return self.registration.clearAppBadge?.();
    })
    .catch(() => {});

  const notifTask = self.registration
    .showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      tag,
      renotify: true,
      data: {
        ...dataObj,
        url: payload.url || dataObj.url || '/',
        unreadCount,
      },
    })
    .catch(() => {});

  event.waitUntil(Promise.all([badgeTask, notifTask]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'CODLINK_NOTIFICATION_CLICK',
              data: notifData,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
      .catch(() => undefined)
  );
});
