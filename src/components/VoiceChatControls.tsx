import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Mic,
  Pause,
  Play,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { VoiceNoteMeta } from '../types/codlink';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return (
    candidates.find((mime) => {
      try {
        return MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    }) ?? ''
  );
}

export function formatVoiceDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function downsampleWaveform(samples: number[], bars = 16): number[] {
  if (samples.length === 0) {
    return Array.from({ length: bars }, (_, idx) =>
      0.28 + ((idx * 17) % 5) * 0.12
    );
  }
  const out: number[] = [];
  const step = Math.max(1, samples.length / bars);
  for (let i = 0; i < bars; i++) {
    const start = Math.floor(i * step);
    const end = Math.min(samples.length, Math.floor((i + 1) * step));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += samples[j];
      count++;
    }
    const avg = count > 0 ? sum / count : 0.3;
    out.push(Number(Math.min(1, Math.max(0.18, avg)).toFixed(2)));
  }
  return out;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo procesar el audio grabado.'));
      }
    };
    reader.onerror = () => reject(new Error('Error leyendo la nota de voz.'));
    reader.readAsDataURL(blob);
  });
}

interface VoiceNotePlayerProps {
  voiceNote: VoiceNoteMeta;
  variant?: 'dark' | 'gold';
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  voiceNote,
  variant = 'dark',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    Math.max(1, voiceNote.durationSec || 1)
  );
  const [playError, setPlayError] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };
    const onError = () => {
      setPlaying(false);
      setPlayError(true);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [voiceNote.audioUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayError(false);
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {
          setPlaying(false);
          setPlayError(true);
        });
    }
  };

  const bars =
    voiceNote.waveform && voiceNote.waveform.length > 0
      ? voiceNote.waveform
      : [0.35, 0.55, 0.78, 0.45, 0.9, 0.62, 0.48, 0.85, 0.7, 0.4, 0.76, 0.52];

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const isGold = variant === 'gold';

  return (
    <div className="mt-1 space-y-1.5 min-w-[205px]">
      <audio ref={audioRef} src={voiceNote.audioUrl} preload="metadata" />
      <div
        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border ${
          isGold
            ? 'bg-[#0B0D10]/15 border-[#0B0D10]/20'
            : 'bg-[#0E1116] border-[#252B36]'
        }`}
      >
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pausar nota de voz' : 'Reproducir nota de voz'}
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
            isGold
              ? 'bg-[#0B0D10] text-[#E2A43B]'
              : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]'
          }`}
        >
          {playing ? (
            <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div
            className="flex items-center gap-[3px] h-6"
            aria-hidden="true"
          >
            {bars.map((amp, idx) => {
              const barProgress = (idx + 1) / bars.length;
              const active = barProgress <= progressRatio;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors ${
                    active
                      ? isGold
                        ? 'bg-[#0B0D10]'
                        : 'bg-[#E2A43B]'
                      : isGold
                      ? 'bg-[#0B0D10]/30'
                      : 'bg-[#374151]'
                  }`}
                  style={{ height: `${Math.round(22 + amp * 78)}%` }}
                />
              );
            })}
          </div>

          <div
            className={`mt-1 flex items-center justify-between text-[10px] font-mono-tabular ${
              isGold ? 'text-[#0B0D10]/80' : 'text-[#9CA3AF]'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Volume2 className="w-3 h-3" aria-hidden="true" />
              <span>{playing ? 'Reproduciendo' : 'Nota de voz'}</span>
            </span>
            <span>
              {playing || currentTime > 0
                ? `${formatVoiceDuration(currentTime)} / ${formatVoiceDuration(duration)}`
                : formatVoiceDuration(duration)}
            </span>
          </div>
        </div>
      </div>

      {voiceNote.transcript && (
        <p
          className={`text-xs italic leading-relaxed px-1 ${
            isGold ? 'text-[#0B0D10]/85' : 'text-[#B4BCC8]'
          }`}
        >
          “{voiceNote.transcript}”
        </p>
      )}

      {playError && (
        <p
          className={`text-[11px] ${
            isGold ? 'text-[#7F1D1D]' : 'text-red-400'
          }`}
        >
          No se pudo reproducir el audio en este navegador.
        </p>
      )}
    </div>
  );
};

interface VoiceChatBarProps {
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmitText: (e: React.FormEvent) => void;
  onSendVoiceNote: (voiceNote: VoiceNoteMeta) => void;
  placeholder: string;
  submitAriaLabel: string;
  compact?: boolean;
}

const MAX_RECORDING_SECONDS = 60;

export const VoiceChatBar: React.FC<VoiceChatBarProps> = ({
  draft,
  onDraftChange,
  onSubmitText,
  onSendVoiceNote,
  placeholder,
  submitAriaLabel,
  compact = false,
}) => {
  const [recording, setRecording] = useState(false);
  const [dictationOnly, setDictationOnly] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(() =>
    Array.from({ length: 14 }, () => 0.25)
  );
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const samplesRef = useRef<number[]>([]);
  const startMsRef = useRef<number>(0);
  const transcriptRef = useRef<string>('');
  const cancelFlagRef = useRef<boolean>(false);

  const cleanupHardware = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelFlagRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupHardware();
    };
  }, []);

  const startVoiceCapture = async () => {
    setMicError(null);
    setLiveTranscript('');
    transcriptRef.current = '';
    samplesRef.current = [];
    chunksRef.current = [];
    cancelFlagRef.current = false;
    setDictationOnly(false);

    const hasMediaRecorder = typeof MediaRecorder !== 'undefined';
    const hasGetUserMedia =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    const SpeechCtor = getSpeechRecognitionCtor();

    if (!hasGetUserMedia && !SpeechCtor) {
      setMicError(
        'Tu navegador no admite acceso al micrófono o grabación de notas de voz.'
      );
      return;
    }

    if (!hasMediaRecorder && SpeechCtor) {
      // Fallback directo a dictado por voz si el navegador no soporta MediaRecorder
      try {
        const rec = new SpeechCtor();
        rec.lang = 'es-ES';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript ?? '';
          }
          transcriptRef.current = combined.trim();
          setLiveTranscript(combined.trim());
        };
        rec.onerror = () => {
          setMicError('No se pudo activar el dictado por voz.');
          setRecording(false);
          cleanupHardware();
        };
        recognitionRef.current = rec;
        rec.start();
        setDictationOnly(true);
        setRecording(true);
        startMsRef.current = Date.now();
        setElapsedSec(0);
        timerRef.current = window.setInterval(() => {
          setElapsedSec(Math.floor((Date.now() - startMsRef.current) / 1000));
        }, 250);
      } catch {
        setMicError('Permiso de micrófono requerido para dictado por voz.');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, {
            mimeType,
            audioBitsPerSecond: 24000,
          })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelFlagRef.current;
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - startMsRef.current) / 1000)
        );
        const capturedTranscript = transcriptRef.current.trim();
        const capturedSamples = [...samplesRef.current];
        const recordedBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        cleanupHardware();
        recorderRef.current = null;
        setRecording(false);

        if (wasCancelled || recordedBlob.size === 0) {
          setFinalizing(false);
          return;
        }

        try {
          const audioUrl = await blobToDataUrl(recordedBlob);
          onSendVoiceNote({
            audioUrl,
            durationSec,
            transcript: capturedTranscript || undefined,
            waveform: downsampleWaveform(capturedSamples, 16),
          });
          setLiveTranscript('');
          transcriptRef.current = '';
        } catch {
          setMicError('No se pudo guardar la nota de voz grabada.');
        } finally {
          setFinalizing(false);
        }
      };

      // Analizador visual de nivel de micrófono en tiempo real
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const level = Math.min(1, Math.max(0.15, (sum / dataArray.length) / 110));
            samplesRef.current.push(level);
            setLiveBars((prev) => [...prev.slice(1), level]);
            rafRef.current = window.requestAnimationFrame(updateLevel);
          };
          rafRef.current = window.requestAnimationFrame(updateLevel);
        } catch {
          // Si AudioContext falla, seguimos grabando sin bloqueo
        }
      }

      // Dictado paralelo opcional si el navegador lo soporta
      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.lang = 'es-ES';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let combined = '';
            for (let i = 0; i < event.results.length; i++) {
              combined += `${event.results[i][0]?.transcript ?? ''} `;
            }
            const cleaned = combined.trim();
            transcriptRef.current = cleaned;
            setLiveTranscript(cleaned);
          };
          rec.onerror = () => {
            // El dictado es opcional; la nota de voz continúa normalmente
          };
          recognitionRef.current = rec;
          rec.start();
        } catch {
          // Ignorar si SpeechRecognition no puede iniciar junto a MediaRecorder
        }
      }

      startMsRef.current = Date.now();
      setElapsedSec(0);
      setRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startMsRef.current) / 1000);
        setElapsedSec(secs);
        if (secs >= MAX_RECORDING_SECONDS) {
          finishAndSendVoice();
        }
      }, 250);
    } catch (err) {
      cleanupHardware();
      setRecording(false);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicError(
          'Permiso de micrófono denegado. Habilita el micrófono en tu navegador para enviar notas de voz.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicError('No se detectó ningún micrófono conectado en este dispositivo.');
      } else {
        setMicError('No fue posible acceder al micrófono en este momento.');
      }
    }
  };

  const cancelVoiceCapture = () => {
    cancelFlagRef.current = true;
    setFinalizing(false);
    setLiveTranscript('');
    transcriptRef.current = '';
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cleanupHardware();
        setRecording(false);
      }
    } else {
      cleanupHardware();
      setRecording(false);
    }
  };

  const finishAndSendVoice = () => {
    if (dictationOnly) {
      const text = transcriptRef.current.trim();
      cleanupHardware();
      setRecording(false);
      setDictationOnly(false);
      if (text) {
        onDraftChange(draft ? `${draft} ${text}` : text);
      }
      setLiveTranscript('');
      transcriptRef.current = '';
      return;
    }

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      setFinalizing(true);
      try {
        recorderRef.current.stop();
      } catch {
        cleanupHardware();
        setRecording(false);
        setFinalizing(false);
      }
    }
  };

  const insertDictationAsText = () => {
    const text = transcriptRef.current.trim();
    cancelVoiceCapture();
    if (text) {
      onDraftChange(draft ? `${draft} ${text}` : text);
    }
  };

  return (
    <div className="space-y-2">
      {micError && (
        <div
          role="status"
          className="px-3 py-2 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5] flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{micError}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={startVoiceCapture}
              className="px-2 py-1 rounded-lg bg-[#3F1F23] hover:bg-[#52282D] text-[11px] font-semibold text-[#FECACA] cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => setMicError(null)}
              aria-label="Cerrar aviso de micrófono"
              className="p-1 text-[#FCA5A5]/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {recording ? (
        <div className="p-2.5 sm:p-3 rounded-2xl bg-[#1A1518] border border-red-500/45 shadow-[0_0_16px_rgba(239,68,68,0.16)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span className="text-xs font-semibold text-red-300 whitespace-nowrap">
                {dictationOnly ? 'Dictando voz' : 'Grabando audio'}
              </span>
              <span className="text-xs font-mono-tabular text-[#F1F3F5] bg-[#0B0D10] px-2 py-0.5 rounded-md border border-[#2C313B]">
                {formatVoiceDuration(elapsedSec)}
              </span>
            </div>

            {!dictationOnly && (
              <div
                className="hidden sm:flex items-center gap-[3px] h-5 flex-1 max-w-[140px] px-2"
                aria-hidden="true"
              >
                {liveBars.map((level, idx) => (
                  <span
                    key={idx}
                    className="flex-1 rounded-full bg-[#E2A43B] transition-all duration-75"
                    style={{ height: `${Math.round(24 + level * 76)}%` }}
                  />
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={cancelVoiceCapture}
                disabled={finalizing}
                aria-label="Cancelar grabación"
                title="Cancelar"
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#251C20] hover:bg-[#34262C] border border-[#442C33] text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Cancelar</span>
              </button>

              {liveTranscript && !dictationOnly && (
                <button
                  type="button"
                  onClick={insertDictationAsText}
                  disabled={finalizing}
                  title="Usar transcripción como texto"
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#1D232D] hover:bg-[#272F3C] border border-[#323B4B] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                  <span>Texto</span>
                </button>
              )}

              <button
                type="button"
                onClick={finishAndSendVoice}
                disabled={finalizing}
                aria-label={dictationOnly ? 'Usar dictado' : 'Enviar nota de voz'}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{dictationOnly ? 'Listo' : finalizing ? 'Enviando...' : 'Enviar voz'}</span>
              </button>
            </div>
          </div>

          {liveTranscript && (
            <p className="text-[11px] text-[#D1D5DB] bg-[#0B0D10]/80 border border-[#252B36] rounded-lg px-2.5 py-1.5 italic truncate">
              Dictado: “{liveTranscript}”
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmitText} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder={placeholder}
            className={`flex-1 ${
              compact ? 'min-h-[42px]' : 'min-h-[44px]'
            } px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]`}
          />
          <button
            type="button"
            onClick={startVoiceCapture}
            aria-label="Grabar nota de voz o dictar por micrófono"
            title="Chat de voz · Grabar nota de voz"
            className={`${
              compact ? 'min-w-[42px] min-h-[42px]' : 'min-w-[44px] min-h-[44px]'
            } rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2E3644] hover:border-[#E2A43B]/60 text-[#E2A43B] flex items-center justify-center transition-colors cursor-pointer shrink-0`}
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={submitAriaLabel}
            className={`${
              compact ? 'min-w-[42px] min-h-[42px]' : 'min-w-[44px] min-h-[44px]'
            } rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-40 text-[#0B0D10] flex items-center justify-center transition-colors cursor-pointer shrink-0`}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  );
};
