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

let sharedAudioCtx: AudioContext | null = null;

export function playTacticalMessageChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;
    const tones = [
      { freq: 880, start: 0, duration: 0.08 },
      { freq: 1174.66, start: 0.09, duration: 0.12 },
    ];
    for (const tone of tones) {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, now + tone.start);
      gain.gain.setValueAtTime(0.001, now + tone.start);
      gain.gain.exponentialRampToValueAtTime(0.06, now + tone.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + tone.start + tone.duration
      );
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + tone.start);
      osc.stop(now + tone.start + tone.duration + 0.01);
    }
  } catch {
    // Ignore autoplay restrictions cleanly
  }
}

