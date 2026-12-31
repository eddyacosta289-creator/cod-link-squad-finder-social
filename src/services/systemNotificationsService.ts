export type SystemNotificationPermission =
  | NotificationPermission
  | 'unsupported';

export type TacticalAudioState =
  | 'running'
  | 'suspended'
  | 'uninitialized'
  | 'unsupported';

const SOUND_ENABLED_STORAGE_KEY = 'codlink-sound-alerts-enabled';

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

const recentSystemTags = new Map<string, number>();

export interface SystemNotificationData {
  url?: string;
  action?:
    | 'open_private_chat'
    | 'open_squad'
    | 'open_notifications'
    | 'open_nav';
  peerId?: string;
  peerName?: string;
  peerAvatar?: string;
  squadId?: string;
  notifId?: string;
  nav?: string;
}

export async function dispatchSystemNotification(input: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  data?: SystemNotificationData;
}): Promise<void> {
  if (!isNotificationApiSupported()) return;
  if (Notification.permission !== 'granted') return;

  const resolvedTag = input.tag || `codlink-${Date.now()}`;
  const nowMs = Date.now();
  const prevSent = recentSystemTags.get(resolvedTag);
  if (input.tag && prevSent && nowMs - prevSent < 2500) {
    return;
  }
  recentSystemTags.set(resolvedTag, nowMs);
  if (recentSystemTags.size > 120) {
    const oldestKey = recentSystemTags.keys().next().value;
    if (oldestKey) recentSystemTags.delete(oldestKey);
  }

  const title = input.title.trim() || 'COD LINK';
  const body = input.body.trim();
  const payloadData: SystemNotificationData = {
    ...(input.data ?? {}),
    url: input.url || input.data?.url || '/',
  };
  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: resolvedTag,
    renotify: true,
    data: payloadData,
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (
        registration &&
        registration.active &&
        typeof registration.showNotification === 'function'
      ) {
        await registration.showNotification(title, options);
        return;
      }
    } catch {
      // Fallback to direct Notification constructor below
    }
  }

  try {
    const directNotif = new Notification(title, options);
    directNotif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore focus error
      }
      try {
        directNotif.close();
      } catch {
        // ignore close error
      }
      window.dispatchEvent(
        new CustomEvent<SystemNotificationData>(
          'codlink-system-notification-click',
          { detail: payloadData }
        )
      );
    };
  } catch {
    // Fallback silent if WebView disallows constructor notifications
  }
}

interface BadgingApiTarget {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/**
 * Sincroniza el punto / número rojo sobre el ícono de la PWA instalada usando
 * Badging API (`navigator.setAppBadge` / `navigator.clearAppBadge`) y el Service Worker.
 * Falla de forma silenciosa en navegadores sin soporte.
 */
export async function syncAppBadge(totalUnread: number): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const safeCount = Math.max(0, Math.floor(Number(totalUnread) || 0));
  const nav = navigator as unknown as BadgingApiTarget;

  try {
    if (safeCount > 0) {
      if (typeof nav.setAppBadge === 'function') {
        await nav.setAppBadge(safeCount);
      }
    } else if (typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge();
    }
  } catch {
    // Fallback silencioso si el navegador/SO bloquea o no soporta Badging API
  }

  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        const regBadging = registration as unknown as BadgingApiTarget;
        if (safeCount > 0 && typeof regBadging.setAppBadge === 'function') {
          await regBadging.setAppBadge(safeCount).catch(() => {});
        } else if (
          safeCount === 0 &&
          typeof regBadging.clearAppBadge === 'function'
        ) {
          await regBadging.clearAppBadge().catch(() => {});
        }
        registration.active?.postMessage({
          type: 'SET_APP_BADGE',
          count: safeCount,
        });
      }
    } catch {
      // ignore SW messaging failure
    }
  }
}

export function initNotificationPermissionOnFirstAction(
  onResolved?: (permission: SystemNotificationPermission) => void
): () => void {
  if (typeof window === 'undefined' || !isNotificationApiSupported()) {
    return () => {};
  }
  if (Notification.permission !== 'default') {
    return () => {};
  }

  let requested = false;
  const handleAction = () => {
    if (requested || Notification.permission !== 'default') {
      cleanup();
      return;
    }
    requested = true;
    cleanup();
    requestSystemNotificationPermission()
      .then((perm) => onResolved?.(perm))
      .catch(() => {});
  };

  const cleanup = () => {
    window.removeEventListener('click', handleAction, { capture: true });
  };

  window.addEventListener('click', handleAction, {
    capture: true,
    passive: true,
  });

  return cleanup;
}

let sharedAudioCtx: AudioContext | null = null;
let lastChimeTimestamp = 0;
const audioStateListeners = new Set<() => void>();

function notifyAudioStateListeners(): void {
  for (const listener of audioStateListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeToAudioState(listener: () => void): () => void {
  audioStateListeners.add(listener);
  return () => {
    audioStateListeners.delete(listener);
  };
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

export function isSoundAlertsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSoundAlertsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SOUND_ENABLED_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // ignore storage errors
  }
  notifyAudioStateListeners();
}

export function getTacticalAudioState(): TacticalAudioState {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return 'unsupported';
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    return 'uninitialized';
  }
  return sharedAudioCtx.state === 'running' ? 'running' : 'suspended';
}

function ensureAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
    sharedAudioCtx.addEventListener?.('statechange', () => {
      notifyAudioStateListeners();
    });
  }
  return sharedAudioCtx;
}

export async function unlockTacticalAudio(): Promise<boolean> {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Reproducir buffer silencioso de 1 muestra para desbloquear audio en iOS/Android
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);

    notifyAudioStateListeners();
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function initAudioUnlockOnFirstInteraction(): () => void {
  if (typeof window === 'undefined') return () => {};

  let unlockedOnce = false;
  const handleUserGesture = () => {
    unlockTacticalAudio()
      .then((ready) => {
        if (ready && !unlockedOnce) {
          unlockedOnce = true;
        }
      })
      .catch(() => {});
  };

  const events: Array<keyof WindowEventMap> = [
    'pointerdown',
    'touchstart',
    'click',
    'keydown',
  ];

  for (const eventName of events) {
    window.addEventListener(eventName, handleUserGesture, {
      passive: true,
      capture: true,
    });
  }

  return () => {
    for (const eventName of events) {
      window.removeEventListener(eventName, handleUserGesture, {
        capture: true,
      });
    }
  };
}

export async function playTacticalMessageChime(
  forcePlay = false
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!forcePlay && !isSoundAlertsEnabled()) return false;

  const nowMs = Date.now();
  if (!forcePlay && nowMs - lastChimeTimestamp < 600) {
    return false;
  }

  try {
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') {
      notifyAudioStateListeners();
      return false;
    }

    lastChimeTimestamp = nowMs;
    const now = ctx.currentTime;
    // Doble pulso táctico tipo comunicador / HUD militar: 880 Hz -> 1320 Hz (90 ms c/u) + toque grave sutil
    const pulses = [
      { freq: 880, bassFreq: 220, start: 0, duration: 0.09, peak: 0.145, bassPeak: 0.055 },
      { freq: 1320, bassFreq: 220, start: 0.135, duration: 0.09, peak: 0.165, bassPeak: 0.045 },
    ];

    for (const pulse of pulses) {
      const startAt = now + pulse.start;
      const endAt = startAt + pulse.duration;

      // Tono principal nítido
      const mainOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      mainOsc.type = 'sine';
      mainOsc.frequency.setValueAtTime(pulse.freq, startAt);
      mainGain.gain.setValueAtTime(0.0005, startAt);
      mainGain.gain.exponentialRampToValueAtTime(pulse.peak, startAt + 0.011);
      mainGain.gain.exponentialRampToValueAtTime(0.0005, endAt);
      mainOsc.connect(mainGain);
      mainGain.connect(ctx.destination);
      mainOsc.start(startAt);
      mainOsc.stop(endAt + 0.015);

      // Toque grave sutil para cuerpo táctico de comunicador
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(pulse.bassFreq, startAt);
      bassGain.gain.setValueAtTime(0.0005, startAt);
      bassGain.gain.exponentialRampToValueAtTime(pulse.bassPeak, startAt + 0.012);
      bassGain.gain.exponentialRampToValueAtTime(0.0005, endAt);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(startAt);
      bassOsc.stop(endAt + 0.015);
    }
    notifyAudioStateListeners();
    return true;
  } catch {
    return false;
  }
}

export async function activateSoundAndAlerts(): Promise<{
  soundReady: boolean;
  notifPermission: SystemNotificationPermission;
}> {
  setSoundAlertsEnabled(true);
  const unlocked = await unlockTacticalAudio();
  const played = await playTacticalMessageChime(true);
  let notifPermission = getNotificationPermissionState();
  if (notifPermission === 'default') {
    notifPermission = await requestSystemNotificationPermission();
  }
  notifyAudioStateListeners();
  return {
    soundReady: unlocked || played,
    notifPermission,
  };
}
