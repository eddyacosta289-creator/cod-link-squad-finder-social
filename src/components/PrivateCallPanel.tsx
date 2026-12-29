import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Headphones,
  HeadphoneOff,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  Volume2,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import {
  FOUNDER_BADGE_LABEL,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import {
  OtherPlayerProfile,
  PrivateCallMode,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

export type PrivateCallStatus =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'active';

interface PrivateCallPanelProps {
  status: PrivateCallStatus;
  mode: PrivateCallMode;
  targetPlayer: OtherPlayerProfile;
  currentUser: UserProfile;
  elapsedSec: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  micOn: boolean;
  audioOn: boolean;
  camOn: boolean;
  remoteMicOn: boolean;
  remoteCamOn: boolean;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  localVideoStream: MediaStream | null;
  remoteStream: MediaStream | null;
  mediaBusy: 'mic' | 'cam' | null;
  errorMessage?: string;
  onAcceptIncoming: () => void;
  onRejectIncoming: () => void;
  onToggleMic: () => void;
  onToggleAudio: () => void;
  onToggleCam: () => void;
  onHangup: () => void;
}

function formatCallDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const CallVideoSurface: React.FC<{
  stream: MediaStream | null;
  mirror?: boolean;
}> = ({ stream, mirror = false }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) {
      el.play().catch(() => {});
    }
    return () => {
      if (el.srcObject === stream) {
        el.srcObject = null;
      }
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
    />
  );
};

const CallRemoteAudio: React.FC<{
  stream: MediaStream | null;
  muted: boolean;
  audioRef: React.MutableRefObject<HTMLAudioElement | null>;
  onAutoplayBlocked: (blocked: boolean) => void;
}> = ({ stream, muted, audioRef, onAutoplayBlocked }) => {
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const tryAttachAndPlay = () => {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.muted = muted;
      if (stream && !muted) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => onAutoplayBlocked(false))
            .catch(() => onAutoplayBlocked(true));
        }
      } else {
        onAutoplayBlocked(false);
      }
    };

    tryAttachAndPlay();

    if (stream) {
      stream.addEventListener('addtrack', tryAttachAndPlay);
      stream.addEventListener('removetrack', tryAttachAndPlay);
    }

    return () => {
      if (stream) {
        stream.removeEventListener('addtrack', tryAttachAndPlay);
        stream.removeEventListener('removetrack', tryAttachAndPlay);
      }
      if (el.srcObject === stream) {
        el.srcObject = null;
      }
    };
  }, [stream, muted, audioRef, onAutoplayBlocked]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      muted={muted}
      className="hidden"
    />
  );
};

export const PrivateCallPanel: React.FC<PrivateCallPanelProps> = ({
  status,
  mode,
  targetPlayer,
  elapsedSec,
  collapsed,
  onToggleCollapse,
  micOn,
  audioOn,
  camOn,
  remoteMicOn,
  remoteCamOn,
  localSpeaking,
  remoteSpeaking,
  localVideoStream,
  remoteStream,
  mediaBusy,
  errorMessage = '',
  onAcceptIncoming,
  onRejectIncoming,
  onToggleMic,
  onToggleAudio,
  onToggleCam,
  onHangup,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleEnableAudio = useCallback(() => {
    const el = remoteAudioRef.current;
    if (!el) return;
    el.muted = false;
    el.play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => setAutoplayBlocked(true));
  }, []);

  if (status === 'idle') return null;

  const targetIsFounder = Boolean(
    targetPlayer.isFounder || isFounderGamerTag(targetPlayer.gamerTag)
  );
  const targetIsVip = isVipActive(
    targetPlayer.isVip,
    targetPlayer.vipExpiresAt,
    targetIsFounder
  );

  const hasRemoteLiveVideo = Boolean(
    remoteCamOn &&
      remoteStream &&
      remoteStream.getVideoTracks().some((t) => t.readyState === 'live')
  );
  const hasLocalLiveVideo = Boolean(
    camOn &&
      localVideoStream &&
      localVideoStream.getVideoTracks().some((t) => t.readyState === 'live')
  );

  const statusText =
    status === 'incoming'
      ? mode === 'video'
        ? 'Videollamada entrante...'
        : 'Llamada de voz entrante...'
      : status === 'outgoing'
      ? `Llamando a ${targetPlayer.gamerTag}...`
      : status === 'connecting'
      ? 'Conectando WebRTC...'
      : `En ${mode === 'video' ? 'videollamada' : 'llamada'} · ${formatCallDuration(
          elapsedSec
        )}`;

  return (
    <div
      className={
        expanded
          ? 'fixed inset-2 sm:inset-5 z-[115] rounded-2xl border border-[#E2A43B]/55 bg-[#090C11] shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden'
          : 'border-b border-[#252D3A] bg-[#0D1117]'
      }
    >
      {/* Audio remoto siempre montado mientras la llamada esté activa o conectando */}
      <CallRemoteAudio
        stream={remoteStream}
        muted={!audioOn}
        audioRef={remoteAudioRef}
        onAutoplayBlocked={setAutoplayBlocked}
      />

      {/* Barra superior compacta del recuadro desplegable */}
      <div className="px-4 py-2 flex items-center justify-between gap-2 bg-[#11161F] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {status === 'incoming' ? (
            <PhoneIncoming className="w-4 h-4 text-emerald-400 animate-bounce shrink-0" />
          ) : mode === 'video' ? (
            <Video className="w-4 h-4 text-sky-400 shrink-0" />
          ) : (
            <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-semibold text-[#F1F3F5] truncate">
            {statusText}
          </span>
          {status === 'active' && remoteSpeaking && remoteMicOn && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-300 animate-pulse shrink-0">
              Hablando
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {status !== 'incoming' && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={
                expanded ? 'Reducir pantalla de llamada' : 'Ampliar pantalla de llamada'
              }
              className="min-h-[30px] px-2 py-1 rounded-lg bg-[#1A202B] hover:bg-[#232B39] border border-[#2C3545] text-[11px] font-medium text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {expanded ? 'Reducir' : 'Ampliar'}
              </span>
            </button>
          )}

          {!expanded && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expandir panel de llamada' : 'Contraer panel de llamada'}
              className="min-h-[30px] px-2 py-1 rounded-lg bg-[#1A202B] hover:bg-[#232B39] border border-[#2C3545] text-[11px] font-medium text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{collapsed ? 'Mostrar' : 'Ocultar'}</span>
              {collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {status !== 'incoming' && (
            <button
              type="button"
              onClick={onHangup}
              aria-label="Colgar llamada"
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Colgar</span>
            </button>
          )}
        </div>
      </div>

      {/* Cuerpo desplegable con video/avatar y controles independientes */}
      {(!collapsed || expanded) && (
        <div
          className={`px-4 py-3 space-y-2.5 ${
            expanded ? 'flex-1 flex flex-col min-h-0' : ''
          }`}
        >
          {autoplayBlocked && audioOn && remoteStream && (
            <button
              type="button"
              onClick={handleEnableAudio}
              className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer animate-pulse shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Activar audio remoto</span>
            </button>
          )}
          {status === 'incoming' ? (
            <div className="p-3 rounded-xl bg-[#131922] border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    openPhotoViewer({
                      imageUrl: targetPlayer.avatarUrl,
                      gamerTag: targetPlayer.gamerTag,
                      role: targetPlayer.role,
                      isVip: targetIsVip,
                      isFounder: targetIsFounder,
                      isVerifiedCreator: Boolean(targetPlayer.isVerifiedCreator),
                      gender: targetPlayer.gender,
                    })
                  }
                  aria-label={`Ver foto de ${targetPlayer.gamerTag}`}
                  className="shrink-0 rounded-xl cursor-zoom-in"
                >
                  <OperatorAvatar
                    src={targetPlayer.avatarUrl}
                    alt={targetPlayer.gamerTag}
                    isVip={targetIsVip}
                    vipExpiresAt={targetPlayer.vipExpiresAt}
                    gender={targetPlayer.gender}
                    isFounder={targetIsFounder}
                    founderFrameStyle={targetPlayer.founderFrameStyle}
                    size="sm"
                  />
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F1F3F5] truncate">
                    {targetPlayer.gamerTag}
                  </p>
                  <p className="text-[11px] text-emerald-300">
                    {mode === 'video'
                      ? 'Te invita a una videollamada 1 a 1'
                      : 'Te invita a una llamada de voz 1 a 1'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onAcceptIncoming}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#051B0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {mode === 'video' ? (
                    <Video className="w-3.5 h-3.5" />
                  ) : (
                    <Phone className="w-3.5 h-3.5" />
                  )}
                  <span>Responder</span>
                </button>
                <button
                  type="button"
                  onClick={onRejectIncoming}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2A171B] hover:bg-[#3A1E24] border border-[#6E2730] text-xs font-bold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>Rechazar</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Área de video en vivo o avatar */}
              <div
                className={`relative rounded-xl border overflow-hidden transition-all ${
                  remoteSpeaking && remoteMicOn
                    ? 'border-emerald-400 shadow-[0_0_16px_rgba(34,197,94,0.4)]'
                    : 'border-[#252D3A]'
                } ${
                  expanded
                    ? 'flex-1 min-h-[70vh] bg-black'
                    : hasRemoteLiveVideo || hasLocalLiveVideo
                    ? 'h-[62vh] max-h-[520px] min-h-[320px] bg-black'
                    : 'py-4 px-3.5 bg-[#121720]'
                }`}
              >
                {hasRemoteLiveVideo ? (
                  <CallVideoSurface stream={remoteStream} />
                ) : (
                  <div className="h-full flex items-center justify-center gap-3">
                    <div
                      className={`rounded-2xl p-1 transition-all ${
                        remoteSpeaking && remoteMicOn
                          ? 'ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(34,197,94,0.55)] animate-pulse'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: targetPlayer.avatarUrl,
                            gamerTag: targetPlayer.gamerTag,
                            role: targetPlayer.role,
                            isVip: targetIsVip,
                            isFounder: targetIsFounder,
                            isVerifiedCreator: Boolean(targetPlayer.isVerifiedCreator),
                            gender: targetPlayer.gender,
                          })
                        }
                        aria-label={`Ver foto de ${targetPlayer.gamerTag}`}
                        className="rounded-2xl cursor-zoom-in block"
                      >
                        <OperatorAvatar
                          src={targetPlayer.avatarUrl}
                          alt={targetPlayer.gamerTag}
                          isVip={targetIsVip}
                          vipExpiresAt={targetPlayer.vipExpiresAt}
                          gender={targetPlayer.gender}
                          isFounder={targetIsFounder}
                          founderFrameStyle={targetPlayer.founderFrameStyle}
                          size="md"
                        />
                      </button>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#F1F3F5] truncate">
                          {targetPlayer.gamerTag}
                        </span>
                        {targetIsFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[9px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" />
                            {FOUNDER_BADGE_LABEL}
                          </span>
                        )}
                        {targetPlayer.isVerifiedCreator && (
                          <VerifiedCreatorBadge size="xs" compact />
                        )}
                      </div>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {status === 'outgoing'
                          ? 'Esperando que responda...'
                          : remoteSpeaking && remoteMicOn
                          ? 'Hablando ahora'
                          : remoteMicOn
                          ? 'Micrófono activo'
                          : 'Cámara y micrófono en espera'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Mini vista de cámara propia (PIP, siempre silenciada para evitar eco) */}
                {hasLocalLiveVideo && (
                  <div
                    className={`absolute bottom-3 right-3 rounded-xl overflow-hidden border-2 bg-black shadow-2xl ${
                      expanded
                        ? 'w-32 h-24 sm:w-44 sm:h-32'
                        : 'w-28 h-20 sm:w-36 sm:h-24'
                    } ${
                      localSpeaking && micOn
                        ? 'border-emerald-400'
                        : 'border-[#334155]'
                    }`}
                  >
                    <CallVideoSurface stream={localVideoStream} mirror />
                  </div>
                )}

                {!hasLocalLiveVideo && localSpeaking && micOn && (
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-300 animate-pulse">
                    Tu voz activa
                  </span>
                )}
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="text-[11px] px-3 py-1.5 rounded-lg bg-[#2C1618] border border-[#5B2228] text-[#FCA5A5]"
                >
                  {errorMessage}
                </p>
              )}

              {/* Controles independientes de Micrófono, Audio, Cámara y Colgar */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={mediaBusy === 'mic'}
                  onClick={onToggleMic}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    micOn
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                      : 'bg-[#171C25] border-[#2A3241] text-[#D1D5DB] hover:border-[#3A4558]'
                  }`}
                >
                  {micOn ? (
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {mediaBusy === 'mic'
                      ? 'Conectando...'
                      : micOn
                      ? 'Micrófono ON'
                      : 'Micrófono'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAudio}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    audioOn
                      ? 'bg-[#E2A43B]/15 border-[#E2A43B]/50 text-[#FBBF24] hover:bg-[#E2A43B]/25'
                      : 'bg-[#261619] border-[#5B2228] text-[#FCA5A5] hover:bg-[#341D21]'
                  }`}
                >
                  {audioOn ? (
                    <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <HeadphoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{audioOn ? 'Audio ON' : 'Audio OFF'}</span>
                </button>

                <button
                  type="button"
                  disabled={mediaBusy === 'cam'}
                  onClick={onToggleCam}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    camOn
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-300 hover:bg-sky-500/30'
                      : 'bg-[#171C25] border-[#2A3241] text-[#D1D5DB] hover:border-[#3A4558]'
                  }`}
                >
                  {camOn ? (
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {mediaBusy === 'cam'
                      ? 'Abriendo...'
                      : camOn
                      ? 'Cámara ON'
                      : 'Cámara'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onHangup}
                  className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Colgar</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
