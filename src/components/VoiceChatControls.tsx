import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Maximize2,
  Mic,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  materializeImageFileInMemory,
  uploadChatImageMedia,
} from '../services/mediaStorageService';
import { VoiceNoteMeta } from '../types/codlink';
import { PrivateReceiptImage } from './PrivateReceiptImage';
import { TacticalEmojiInputPicker } from './TacticalEmojiInputPicker';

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

interface VoiceNotePlayerProps {
  voiceNote: VoiceNoteMeta;
  variant?: 'dark' | 'gold';
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  voiceNote,
  variant = 'dark',
}) => {
  const [playError, setPlayError] = useState(false);
  const isGold = variant === 'gold';

  return (
    <div className="mt-1 space-y-1.5 min-w-0 w-full max-w-[240px]">
      <div
        className={`p-2 rounded-xl border space-y-1.5 ${
          isGold
            ? 'bg-[#0B0D10]/15 border-[#0B0D10]/25'
            : 'bg-[#0E1116] border-[#252B36]'
        }`}
      >
        <div
          className={`flex items-center justify-between text-[10px] font-mono-tabular px-0.5 ${
            isGold ? 'text-[#0B0D10]/85' : 'text-[#9CA3AF]'
          }`}
        >
          <span className="inline-flex items-center gap-1 font-semibold">
            <Volume2 className="w-3 h-3" aria-hidden="true" />
            <span>Nota de voz</span>
          </span>
          <span>{formatVoiceDuration(Math.max(1, voiceNote.durationSec || 1))}</span>
        </div>

        <audio
          controls
          preload="metadata"
          src={voiceNote.audioUrl}
          onError={() => setPlayError(true)}
          className="w-full h-9 rounded-lg"
        />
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

interface ChatImageBubbleProps {
  imageUrl: string;
  onExpand: (url: string) => void;
  variant?: 'dark' | 'gold';
}

export const ChatImageBubble: React.FC<ChatImageBubbleProps> = ({
  imageUrl,
  onExpand,
  variant = 'dark',
}) => {
  const isGold = variant === 'gold';
  return (
    <button
      type="button"
      onClick={() => onExpand(imageUrl)}
      className={`group relative block mt-1.5 overflow-hidden rounded-xl border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E2A43B] ${
        isGold ? 'border-[#0B0D10]/25' : 'border-[#2A303D]'
      }`}
      aria-label="Ampliar imagen adjunta"
    >
      <PrivateReceiptImage
        src={imageUrl}
        alt="Captura compartida en el chat"
        className="max-h-56 w-auto max-w-full object-cover rounded-xl transition-transform duration-200 group-hover:scale-[1.02]"
      />
      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/65 text-[#F1F3F5] text-[10px] font-semibold inline-flex items-center gap-1 backdrop-blur-sm">
        <Maximize2 className="w-3 h-3" aria-hidden="true" />
        <span>Ampliar</span>
      </span>
    </button>
  );
};

interface ChatImageLightboxProps {
  imageUrl: string | null;
  onClose: () => void;
}

export const ChatImageLightbox: React.FC<ChatImageLightboxProps> = ({
  imageUrl,
  onClose,
}) => {
  useEffect(() => {
    if (!imageUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vista ampliada de imagen"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar imagen ampliada"
        className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-full bg-[#14171C] hover:bg-[#1E242E] border border-[#2C3340] text-[#F1F3F5] flex items-center justify-center cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
      <div onClick={(e) => e.stopPropagation()}>
        <PrivateReceiptImage
          src={imageUrl}
          alt="Vista ampliada"
          className="max-h-[88dvh] max-w-[94vw] object-contain rounded-2xl border border-[#2A303D] shadow-2xl"
        />
      </div>
    </div>
  );
};

interface VoiceChatBarProps {
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmitText: (e: React.FormEvent) => void;
  onSendVoiceNote: (voiceNote: VoiceNoteMeta) => void;
  onSendImageMessage?: (imageUrl: string, caption: string) => void;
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
  onSendImageMessage,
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
  const [errorSource, setErrorSource] = useState<
    'mic' | 'image' | 'validation' | null
  >(null);
  const [finalizing, setFinalizing] = useState(false);

  // Staged photo attachment (mantener copia en memoria y ref viva para reintentos en Android)
  const [stagedImageFile, setStagedImageFile] = useState<File | null>(null);
  const stagedImageFileRef = useRef<File | null>(null);
  const [stagedImagePreview, setStagedImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const textSelectionRef = useRef<{ start: number; end: number } | null>(null);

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

  const clearStagedImage = () => {
    if (stagedImagePreview) {
      URL.revokeObjectURL(stagedImagePreview);
    }
    stagedImageFileRef.current = null;
    setStagedImageFile(null);
    setStagedImagePreview(null);
    if (errorSource === 'image' || errorSource === 'validation') {
      setMicError(null);
      setErrorSource(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Si ya no hay archivo pendiente, ocultar el banner de error de adjuntos
  useEffect(() => {
    if (errorSource === 'image' && !stagedImageFile) {
      setMicError(null);
      setErrorSource(null);
    }
  }, [errorSource, stagedImageFile]);

  useEffect(() => {
    return () => {
      if (stagedImagePreview) {
        URL.revokeObjectURL(stagedImagePreview);
      }
    };
  }, [stagedImagePreview]);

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

  const handleSelectImageFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMicError(null);
    setErrorSource(null);
    const hasImageMime = file.type.startsWith('image/');
    const hasImageExt = /\.(?:jpe?g|png|webp|gif|heic|heif|bmp|avif)$/i.test(
      file.name || ''
    );
    if (!hasImageMime && !hasImageExt) {
      setErrorSource('validation');
      setMicError(
        'Selecciona una imagen o captura válida (JPG, PNG, WEBP o GIF).'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setErrorSource('validation');
      setMicError(
        'La imagen adjunta supera los 20 MB permitidos antes de comprimir.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      // Materializar en memoria de inmediato para evitar content:// expirados en Android
      const inMemoryFile = await materializeImageFileInMemory(file);
      if (stagedImagePreview) {
        URL.revokeObjectURL(stagedImagePreview);
      }
      stagedImageFileRef.current = inMemoryFile;
      setStagedImageFile(inMemoryFile);
      setStagedImagePreview(URL.createObjectURL(inMemoryFile));
    } catch (readErr) {
      console.error('[VoiceChatBar] Error al leer la imagen seleccionada:', readErr);
      stagedImageFileRef.current = null;
      setStagedImageFile(null);
      if (stagedImagePreview) {
        URL.revokeObjectURL(stagedImagePreview);
        setStagedImagePreview(null);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
      setErrorSource('validation');
      setMicError(
        readErr instanceof Error && readErr.message.trim()
          ? readErr.message
          : 'No se pudo leer la imagen desde el dispositivo. Vuelve a seleccionarla.'
      );
    }
  };

  const uploadAndSendStagedImage = async (fileOverride?: File) => {
    const fileToUpload = fileOverride ?? stagedImageFileRef.current ?? stagedImageFile;
    if (!fileToUpload || !onSendImageMessage || uploadingImage) {
      if (!fileToUpload) {
        setMicError(null);
        setErrorSource(null);
      }
      return;
    }
    setUploadingImage(true);
    setMicError(null);
    setErrorSource(null);
    try {
      const publicUrl = await uploadChatImageMedia(fileToUpload);
      const caption = draft.trim();
      onSendImageMessage(publicUrl, caption);
      onDraftChange('');
      clearStagedImage();
    } catch (err) {
      console.error('[VoiceChatBar] Error al subir imagen del chat:', err);
      const errObj = err as {
        name?: unknown;
        status?: unknown;
        statusCode?: unknown;
        message?: unknown;
        error_description?: unknown;
      } | null;
      const status = errObj?.status ?? errObj?.statusCode;
      const name =
        typeof errObj?.name === 'string' &&
        errObj.name.trim() &&
        errObj.name !== 'Error'
          ? errObj.name.trim()
          : '';
      const rawMessage =
        (typeof errObj?.message === 'string' && errObj.message.trim()) ||
        (typeof errObj?.error_description === 'string' &&
          errObj.error_description.trim()) ||
        (typeof err === 'string' && err.trim()) ||
        'No se pudo subir la imagen al chat.';
      const prefixParts: string[] = [];
      if (status !== undefined && status !== null && String(status).trim() && !rawMessage.includes(String(status))) {
        prefixParts.push(`status: ${String(status)}`);
      }
      if (name && !rawMessage.includes(name)) {
        prefixParts.push(name);
      }
      const detail =
        prefixParts.length > 0
          ? `[${prefixParts.join(' · ')}] ${rawMessage}`
          : rawMessage;
      setErrorSource('image');
      setMicError(detail);
    } finally {
      setUploadingImage(false);
    }
  };

  const retryUploadAttachment = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.preventDefault();
    e?.stopPropagation();
    const pendingFile = stagedImageFileRef.current ?? stagedImageFile;
    if (!pendingFile) {
      setMicError(null);
      setErrorSource(null);
      return;
    }
    void uploadAndSendStagedImage(pendingFile);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingFile = stagedImageFileRef.current ?? stagedImageFile;
    if (pendingFile && onSendImageMessage) {
      await uploadAndSendStagedImage(pendingFile);
      return;
    }
    onSubmitText(e);
  };

  const startVoiceCapture = async () => {
    setMicError(null);
    setErrorSource('mic');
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
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }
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
          const previewObjectUrl = URL.createObjectURL(recordedBlob);
          onSendVoiceNote({
            audioUrl: previewObjectUrl,
            audioBlob: recordedBlob,
            durationSec,
            transcript: capturedTranscript || undefined,
            waveform: downsampleWaveform(capturedSamples, 16),
          });
          setLiveTranscript('');
          transcriptRef.current = '';
        } catch {
          setMicError('No se pudo procesar la nota de voz grabada.');
        } finally {
          setFinalizing(false);
        }
      };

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
            const level = Math.min(
              1,
              Math.max(0.15, sum / dataArray.length / 110)
            );
            samplesRef.current.push(level);
            setLiveBars((prev) => [...prev.slice(1), level]);
            rafRef.current = window.requestAnimationFrame(updateLevel);
          };
          rafRef.current = window.requestAnimationFrame(updateLevel);
        } catch {
          // ignore AudioContext error
        }
      }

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
            // ignore optional dictation error
          };
          recognitionRef.current = rec;
          rec.start();
        } catch {
          // ignore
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

  const canSubmit = Boolean(draft.trim() || stagedImageFile);

  return (
    <div className="space-y-2 min-w-0 w-full">
      {micError && (errorSource !== 'image' || Boolean(stagedImageFile)) && (
        <div
          role="alert"
          className="relative z-10 px-3 py-2 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5] flex items-center justify-between gap-2"
        >
          <span className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="break-words">{micError}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {errorSource === 'image' && stagedImageFile ? (
              <button
                type="button"
                disabled={uploadingImage}
                onClick={retryUploadAttachment}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#3F1F23] hover:bg-[#52282D] disabled:opacity-50 text-[11px] font-semibold text-[#FECACA] cursor-pointer whitespace-nowrap"
              >
                {uploadingImage ? 'Subiendo...' : 'Reintentar'}
              </button>
            ) : errorSource === 'mic' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void startVoiceCapture();
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#3F1F23] hover:bg-[#52282D] text-[11px] font-semibold text-[#FECACA] cursor-pointer whitespace-nowrap"
              >
                Reintentar
              </button>
            ) : null}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMicError(null);
                setErrorSource(null);
              }}
              aria-label="Cerrar aviso"
              className="p-1 text-[#FCA5A5]/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {stagedImagePreview && (
        <div className="p-2 rounded-xl bg-[#0E1116] border border-[#2B3341] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={stagedImagePreview}
              alt="Vista previa adjunta"
              className="w-12 h-12 rounded-lg object-cover border border-[#2E3645] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {stagedImageFile?.name || 'Captura adjunta'}
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                {uploadingImage
                  ? 'Subiendo captura...'
                  : 'Lista para enviar (opcionalmente agrega un texto)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={uploadingImage}
            onClick={clearStagedImage}
            aria-label="Quitar imagen adjunta"
            className="min-w-[34px] min-h-[34px] rounded-lg bg-[#1A2029] hover:bg-[#262E3B] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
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
                <span>
                  {dictationOnly
                    ? 'Listo'
                    : finalizing
                    ? 'Enviando...'
                    : 'Enviar voz'}
                </span>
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
        <form
          onSubmit={handleFormSubmit}
          className="flex flex-nowrap items-center gap-1.5 min-w-0 w-full max-w-full"
        >
          {onSendImageMessage && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleSelectImageFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Adjuntar foto o captura de pantalla"
                title="Adjuntar foto o captura"
                className={`${
                  compact
                    ? 'min-w-[34px] min-h-[34px] w-[34px] h-[34px] sm:min-w-[38px] sm:min-h-[38px] sm:w-[38px] sm:h-[38px]'
                    : 'min-w-[40px] min-h-[40px] w-10 h-10'
                } rounded-xl bg-[#1A2029] hover:bg-[#232B37] border ${
                  stagedImageFile ? 'border-[#E2A43B]' : 'border-[#2E3644]'
                } hover:border-[#E2A43B]/60 text-[#D1D5DB] hover:text-[#E2A43B] flex items-center justify-center transition-colors cursor-pointer shrink-0`}
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          <input
            ref={textInputRef}
            type="text"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onSelect={(e) => {
              const el = e.currentTarget;
              textSelectionRef.current = {
                start: el.selectionStart ?? el.value.length,
                end: el.selectionEnd ?? el.value.length,
              };
            }}
            onKeyUp={(e) => {
              const el = e.currentTarget;
              textSelectionRef.current = {
                start: el.selectionStart ?? el.value.length,
                end: el.selectionEnd ?? el.value.length,
              };
            }}
            placeholder={
              stagedImageFile ? 'Comentario (opcional)...' : placeholder
            }
            className={`min-w-0 flex-1 w-full ${
              compact ? 'min-h-[34px] h-[34px] sm:min-h-[38px] sm:h-[38px]' : 'min-h-[40px] h-10'
            } px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]`}
          />
          <div className="shrink-0 flex items-center">
            <TacticalEmojiInputPicker
              inputRef={textInputRef}
              selectionRef={textSelectionRef}
              value={draft}
              onChange={onDraftChange}
              disabled={uploadingImage}
              compact={compact}
              preferDirection="up"
              ariaLabel="Insertar ícono táctico en el mensaje"
            />
          </div>
          <button
            type="button"
            disabled={uploadingImage}
            onClick={startVoiceCapture}
            aria-label="Grabar nota de voz o dictar por micrófono"
            title="Chat de voz · Grabar nota de voz"
            className={`${
              compact
                ? 'min-w-[34px] min-h-[34px] w-[34px] h-[34px] sm:min-w-[38px] sm:min-h-[38px] sm:w-[38px] sm:h-[38px]'
                : 'min-w-[40px] min-h-[40px] w-10 h-10'
            } rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2E3644] hover:border-[#E2A43B]/60 text-[#E2A43B] flex items-center justify-center transition-colors cursor-pointer shrink-0`}
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="submit"
            disabled={!canSubmit || uploadingImage}
            aria-label={submitAriaLabel}
            className={`${
              compact
                ? 'min-w-[36px] min-h-[34px] w-9 h-[34px] sm:min-w-[40px] sm:min-h-[38px] sm:w-10 sm:h-[38px]'
                : 'min-w-[42px] min-h-[40px] w-[42px] h-10'
            } rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-40 text-[#0B0D10] flex items-center justify-center transition-colors cursor-pointer shrink-0`}
          >
            {uploadingImage ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </form>
      )}
    </div>
  );
};
