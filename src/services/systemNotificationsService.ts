export type SystemNotificationPermission =
  | NotificationPermission
  | 'unsupported';

export function isNotificationApiSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermissionState(): SystemNotificationPermission {
  if (!isNotificationApiSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestSystemNotificationPermission(): Promise<SystemNotificationPermission> {
  if (!isNotificationApiSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermissionState();
  }
}

export async function dispatchSystemNotification(input: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<void> {
  if (!isNotificationApiSupported()) return;
  if (Notification.permission !== 'granted') return;

  const title = input.title.trim() || 'COD LINK';
  const body = input.body.trim();
  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: input.tag || `codlink-${Date.now()}`,
    renotify: true,
    data: { url: input.url || '/' },
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return;
      }
    } catch {
      // Fallback to direct Notification constructor below
    }
  }

  try {
    new Notification(title, options);
  } catch {
    // Some Android WebViews require ServiceWorkerRegistration.showNotification only
  }
}
