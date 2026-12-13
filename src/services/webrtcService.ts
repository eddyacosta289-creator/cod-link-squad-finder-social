import { supabase } from '../lib/supabase';
import { PrivateCallMode } from '../types/codlink';

const METERED_FALLBACK_TURN_URLS = [
  'turn:global.relay.metered.ca:80?transport=tcp',
  'turn:global.relay.metered.ca:443',
  'turns:global.relay.metered.ca:443?transport=tcp',
] as const;

export function buildRtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];

  const turnUrl = String(import.meta.env.VITE_TURN_URL ?? '').trim();
  const turnUsername = String(import.meta.env.VITE_TURN_USERNAME ?? '').trim();
  const turnCredential = String(import.meta.env.VITE_TURN_CREDENTIAL ?? '').trim();

  if (turnUrl && turnUsername && turnCredential) {
    const uniqueTurnUrls = Array.from(
      new Set<string>([turnUrl, ...METERED_FALLBACK_TURN_URLS])
    );

    for (const url of uniqueTurnUrls) {
      iceServers.push({
        urls: url,
        username: turnUsername,
        credential: turnCredential,
      });
    }
  }

  return { iceServers };
}

export const RTC_CONFIGURATION: RTCConfiguration = buildRtcConfiguration();

export interface RtcPeerMediaState {
  micOn: boolean;
  audioOn: boolean;
  camOn: boolean;
}

export interface RtcSignalEnvelope {
  from: string;
  to?: string;
  callId?: string;
  kind: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface PrivateCallInboxPayload {
  type: 'call-invite' | 'call-cancel' | 'call-reject' | 'call-accept' | 'call-end';
  callId: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  calleeId: string;
  mode: PrivateCallMode;
  createdAt: string;
}

export function getSquadRtcChannelName(squadId: string): string {
  return `squad-rtc-${squadId}`;
}

export function getPrivateCallInboxChannelName(userId: string): string {
  return `dm-rtc-inbox-${userId}`;
}

export function getPrivateCallRoomChannelName(
  userA: string,
  userB: string
): string {
  const [first, second] = [userA, userB].sort();
  return `dm-rtc-${first}--${second}`;
}

export function isWebRtcSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof RTCPeerConnection !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export function formatRtcMediaError(error: unknown, kind: 'audio' | 'video'): string {
  const errName =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: string }).name || '')
      : '';
  const deviceLabel = kind === 'video' ? 'cámara' : 'micrófono';
  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return `Permiso de ${deviceLabel} denegado. Habilita el acceso en tu navegador para continuar.`;
  }
  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return `No se detectó ${deviceLabel} disponible en este dispositivo.`;
  }
  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return `Tu ${deviceLabel} está siendo usado por otra aplicación.`;
  }
  return `No se pudo activar tu ${deviceLabel}. Verifica permisos e inténtalo de nuevo.`;
}

export async function requestLocalAudioTrack(): Promise<MediaStreamTrack> {
  if (!isWebRtcSupported()) {
    throw new Error('Tu navegador no soporta audio en tiempo real (WebRTC).');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    video: false,
  });
  const track = stream.getAudioTracks()[0];
  if (!track) {
    throw new Error('No se encontró pista de audio.');
  }
  return track;
}

export async function requestLocalVideoTrack(): Promise<MediaStreamTrack> {
  if (!isWebRtcSupported()) {
    throw new Error('Tu navegador no soporta video en tiempo real (WebRTC).');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      width: { ideal: 640 },
      height: { ideal: 360 },
      facingMode: 'user',
    },
  });
  const track = stream.getVideoTracks()[0];
  if (!track) {
    throw new Error('No se encontró pista de video.');
  }
  return track;
}

export function attachTrackToPeerTransceiver(
  pc: RTCPeerConnection,
  kind: 'audio' | 'video',
  track: MediaStreamTrack | null
): void {
  const transceiver = pc
    .getTransceivers()
    .find(
      (t) =>
        t.sender.track?.kind === kind ||
        t.receiver.track?.kind === kind
    );

  if (transceiver) {
    try {
      if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
        transceiver.direction = 'sendrecv';
      }
    } catch {
      // ignore read-only transceiver direction in legacy engines
    }
    transceiver.sender.replaceTrack(track).catch(() => {});
    return;
  }

  const sender = pc.getSenders().find((s) => s.track?.kind === kind);
  if (sender) {
    sender.replaceTrack(track).catch(() => {});
  }
}

export function ensureSendRecvTransceivers(
  pc: RTCPeerConnection,
  localAudioTrack: MediaStreamTrack | null,
  localVideoTrack: MediaStreamTrack | null
): void {
  const transceivers = pc.getTransceivers();
  const hasAudio = transceivers.some(
    (t) =>
      t.sender.track?.kind === 'audio' ||
      t.receiver.track?.kind === 'audio'
  );
  const hasVideo = transceivers.some(
    (t) =>
      t.sender.track?.kind === 'video' ||
      t.receiver.track?.kind === 'video'
  );

  if (!hasAudio) {
    const audioTransceiver = pc.addTransceiver('audio', {
      direction: 'sendrecv',
    });
    if (localAudioTrack) {
      audioTransceiver.sender.replaceTrack(localAudioTrack).catch(() => {});
    }
  } else if (localAudioTrack) {
    attachTrackToPeerTransceiver(pc, 'audio', localAudioTrack);
  }

  if (!hasVideo) {
    const videoTransceiver = pc.addTransceiver('video', {
      direction: 'sendrecv',
    });
    if (localVideoTrack) {
      videoTransceiver.sender.replaceTrack(localVideoTrack).catch(() => {});
    }
  } else if (localVideoTrack) {
    attachTrackToPeerTransceiver(pc, 'video', localVideoTrack);
  }
}

export function startVoiceActivityMonitor(
  stream: MediaStream,
  onSpeakingChange: (speaking: boolean) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) {
    onSpeakingChange(false);
    return () => {};
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) return () => {};

  let stopped = false;
  let audioCtx: AudioContext | null = null;
  let intervalId: number | null = null;
  let lastSpeaking = false;
  let lastActiveMs = 0;

  try {
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.45;
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    intervalId = window.setInterval(() => {
      if (stopped) return;
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === 'ended' || !track.enabled) {
        if (lastSpeaking) {
          lastSpeaking = false;
          onSpeakingChange(false);
        }
        return;
      }

      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      const voiceBins = Math.min(32, dataArray.length);
      for (let i = 0; i < voiceBins; i += 1) {
        sum += dataArray[i];
      }
      const avg = voiceBins > 0 ? sum / voiceBins : 0;
      const now = Date.now();
      if (avg > 17) {
        lastActiveMs = now;
        if (!lastSpeaking) {
          lastSpeaking = true;
          onSpeakingChange(true);
        }
      } else if (lastSpeaking && now - lastActiveMs > 360) {
        lastSpeaking = false;
        onSpeakingChange(false);
      }
    }, 120);
  } catch {
    // ignore Web Audio autoplay restrictions until user interaction
  }

  return () => {
    stopped = true;
    if (intervalId !== null) {
      window.clearInterval(intervalId);
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    if (lastSpeaking) {
      onSpeakingChange(false);
    }
  };
}

export async function sendPrivateCallInboxSignal(
  targetUserId: string,
  payload: PrivateCallInboxPayload
): Promise<void> {
  if (!targetUserId) return;
  const channelName = getPrivateCallInboxChannelName(targetUserId);
  const existing = supabase
    .getChannels()
    .find((ch) => ch.topic === `realtime:${channelName}` || ch.topic === channelName);

  if (existing) {
    await existing.send({
      type: 'broadcast',
      event: 'dm-call-signal',
      payload,
    });
    return;
  }

  const channel = supabase.channel(channelName);

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      supabase.removeChannel(channel);
      resolve();
    };

    const timer = window.setTimeout(finish, 2500);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel
          .send({
            type: 'broadcast',
            event: 'dm-call-signal',
            payload,
          })
          .finally(() => {
            window.clearTimeout(timer);
            window.setTimeout(finish, 180);
          });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        window.clearTimeout(timer);
        finish();
      }
    });
  });
}

export function subscribeToPrivateCallInbox(
  currentUserId: string,
  onSignal: (payload: PrivateCallInboxPayload) => void
): () => void {
  if (!currentUserId) return () => {};
  const channel = supabase
    .channel(getPrivateCallInboxChannelName(currentUserId))
    .on('broadcast', { event: 'dm-call-signal' }, ({ payload }) => {
      if (!payload || typeof payload !== 'object') return;
      onSignal(payload as PrivateCallInboxPayload);
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
