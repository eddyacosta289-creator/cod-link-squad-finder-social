import { clearGiftCatalogCache } from './giftStorageService';

type AppUpdateListener = (hasUpdate: boolean) => void;

const listeners = new Set<AppUpdateListener>();
let appUpdateAvailable = false;
let initialized = false;
let lastUpdateCheckAt = 0;

function setAppUpdateAvailable(next: boolean): void {
  if (appUpdateAvailable === next) return;
  appUpdateAvailable = next;
  listeners.forEach((cb) => {
    try {
      cb(next);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getAppUpdateAvailable(): boolean {
  return appUpdateAvailable;
}

export function subscribeAppUpdate(listener: AppUpdateListener): () => void {
  listeners.add(listener);
  listener(appUpdateAvailable);
  return () => {
    listeners.delete(listener);
  };
}

function checkRegistrationForUpdates(
  registration: ServiceWorkerRegistration,
  force = false
): void {
  const now = Date.now();
  if (!force && now - lastUpdateCheckAt < 60_000) return;
  lastUpdateCheckAt = now;
  registration.update().catch(() => {});
}

export function initAppUpdateMonitor(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    return;
  }

  const isProdOrHttps =
    Boolean(import.meta.env.PROD) || window.location.protocol === 'https:';
  if (!isProdOrHttps) {
    return;
  }

  const registerAndMonitor = () => {
    const hadInitialController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        if (registration.waiting) {
          setAppUpdateAvailable(true);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              setAppUpdateAvailable(true);
            }
          });
        });

        checkRegistrationForUpdates(registration, true);

        const handleVisibility = () => {
          if (document.visibilityState === 'visible') {
            checkRegistrationForUpdates(registration);
          }
        };
        document.addEventListener('visibilitychange', handleVisibility);

        window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            checkRegistrationForUpdates(registration);
          }
        }, 5 * 60_000);
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadInitialController) {
        setAppUpdateAvailable(true);
      }
    });
  };

  if (document.readyState === 'complete') {
    registerAndMonitor();
  } else {
    window.addEventListener('load', registerAndMonitor, { once: true });
  }
}

export async function applyAppUpdateAndClearCaches(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        try {
          reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
          reg.active?.postMessage({ type: 'CLEAR_CACHES' });
        } catch {
          // ignore SW messaging failure
        }
      }

      if ('caches' in window) {
        const cacheKeys = await window.caches.keys();
        await Promise.all(
          cacheKeys.map((key) => window.caches.delete(key).catch(() => false))
        );
      }

      await Promise.all(
        registrations.map((reg) => reg.unregister().catch(() => false))
      );
    } else if ('caches' in window) {
      const cacheKeys = await window.caches.keys();
      await Promise.all(
        cacheKeys.map((key) => window.caches.delete(key).catch(() => false))
      );
    }
  } catch {
    // proceed to reload cleanly even if cache API is partially unavailable
  }

  clearGiftCatalogCache();
  setAppUpdateAvailable(false);
  window.location.reload();
}
