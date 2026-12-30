import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { isVipActive } from '../services/sessionService';
import { FounderFrameStyle, PlayerGender } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';

interface AvatarCropModalProps {
  file: File;
  gamerTag: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  isFounder?: boolean;
  founderFrameStyle?: FounderFrameStyle | null;
  gender?: PlayerGender | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const EXPORT_SIZE = 512;
const PREVIEW_CANVAS_SIZE = 160;

interface CropMetrics {
  unitW: number;
  unitH: number;
  maxFracX: number;
  maxFracY: number;
}

function computeCropMetrics(
  natW: number,
  natH: number,
  zoom: number
): CropMetrics {
  const safeW = Math.max(1, natW);
  const safeH = Math.max(1, natH);
  const minDim = Math.min(safeW, safeH);
  const safeZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
  const unitW = (safeW / minDim) * safeZoom;
  const unitH = (safeH / minDim) * safeZoom;
  return {
    unitW,
    unitH,
    maxFracX: Math.max(0, (unitW - 1) / 2),
    maxFracY: Math.max(0, (unitH - 1) / 2),
  };
}

function clampOffset(
  fracX: number,
  fracY: number,
  metrics: CropMetrics
): { x: number; y: number } {
  return {
    x: Math.min(metrics.maxFracX, Math.max(-metrics.maxFracX, fracX)),
    y: Math.min(metrics.maxFracY, Math.max(-metrics.maxFracY, fracY)),
  };
}

function getPointerDistance(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export const AvatarCropModal: React.FC<AvatarCropModalProps> = ({
  file,
  gamerTag,
  isVip = false,
  vipExpiresAt = null,
  isFounder = false,
  founderFrameStyle = 'founder_png',
  gender = null,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  const hexMaskId = useId();
  const [imageUrl, setImageUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [loadError, setLoadError] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRafRef = useRef<number | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    distance: number;
    zoom: number;
    center: { x: number; y: number };
    offset: { x: number; y: number };
  } | null>(null);
  const dragLastRef = useRef<{ x: number; y: number } | null>(null);

  const activeVip = isVipActive(isVip, vipExpiresAt, isFounder);
  const frameLabel = useMemo(() => {
    if (isFounder) return 'Marco Fundador';
    if (activeVip && gender === 'female') return 'Marco VIP Femenino';
    if (activeVip) return 'Marco VIP';
    return 'Marco Estándar 1:1';
  }, [isFounder, activeVip, gender]);

  // Create and clean up ObjectURL for selected image file
  useEffect(() => {
    setLoadError('');
    setNaturalSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setPreviewDataUrl('');

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !exporting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, exporting, onCancel]);

  const metrics = useMemo(() => {
    if (!naturalSize) {
      return { unitW: 1, unitH: 1, maxFracX: 0, maxFracY: 0 };
    }
    return computeCropMetrics(naturalSize.w, naturalSize.h, zoom);
  }, [naturalSize, zoom]);

  const clampedOffset = useMemo(
    () => clampOffset(offset.x, offset.y, metrics),
    [offset.x, offset.y, metrics]
  );

  // Sync clamped preview thumbnail via canvas on animation frame
  useEffect(() => {
    if (!naturalSize || !imgRef.current) return;
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
    }
    previewRafRef.current = requestAnimationFrame(() => {
      const img = imgRef.current;
      if (!img || !img.complete || img.naturalWidth <= 0) return;

      let canvas = previewCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = PREVIEW_CANVAS_SIZE;
        canvas.height = PREVIEW_CANVAS_SIZE;
        previewCanvasRef.current = canvas;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const S = PREVIEW_CANVAS_SIZE;
      ctx.clearRect(0, 0, S, S);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const drawW = metrics.unitW * S;
      const drawH = metrics.unitH * S;
      const drawX = ((1 - metrics.unitW) / 2 + clampedOffset.x) * S;
      const drawY = ((1 - metrics.unitH) / 2 + clampedOffset.y) * S;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      try {
        setPreviewDataUrl(canvas.toDataURL('image/jpeg', 0.84));
      } catch {
        // Fallback to raw URL if canvas export is unavailable
        setPreviewDataUrl(imageUrl);
      }
    });

    return () => {
      if (previewRafRef.current !== null) {
        cancelAnimationFrame(previewRafRef.current);
      }
    };
  }, [
    naturalSize,
    metrics.unitW,
    metrics.unitH,
    clampedOffset.x,
    clampedOffset.y,
    imageUrl,
  ]);

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      if (!naturalSize) {
        setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomRaw)));
        return;
      }
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomRaw));
      const nextMetrics = computeCropMetrics(naturalSize.w, naturalSize.h, nextZoom);
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev.x, prev.y, nextMetrics));
    },
    [naturalSize]
  );

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
      setLoadError('');
    } else {
      setLoadError('No se pudo leer el tamaño de esta imagen.');
    }
  };

  const handleImageError = () => {
    setLoadError(
      'No se pudo cargar la imagen seleccionada. Prueba con un archivo JPG, PNG o WEBP.'
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || busy || exporting) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragLastRef.current = { x: e.clientX, y: e.clientY };
      pinchStartRef.current = null;
      setIsDragging(true);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(10, getPointerDistance(pts[0], pts[1]));
      pinchStartRef.current = {
        distance: dist,
        zoom,
        center: {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        },
        offset: clampedOffset,
      };
      dragLastRef.current = null;
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || !pointersRef.current.has(e.pointerId)) return;
    e.preventDefault();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const viewportSize = viewportRef.current?.clientWidth || 260;

    if (pointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(10, getPointerDistance(pts[0], pts[1]));
      const ratio = dist / pinchStartRef.current.distance;
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, pinchStartRef.current.zoom * ratio)
      );
      const centerNow = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      const deltaFracX =
        (centerNow.x - pinchStartRef.current.center.x) / viewportSize;
      const deltaFracY =
        (centerNow.y - pinchStartRef.current.center.y) / viewportSize;
      const nextMetrics = computeCropMetrics(
        naturalSize.w,
        naturalSize.h,
        nextZoom
      );
      setZoom(nextZoom);
      setOffset(
        clampOffset(
          pinchStartRef.current.offset.x + deltaFracX,
          pinchStartRef.current.offset.y + deltaFracY,
          nextMetrics
        )
      );
      return;
    }

    if (pointersRef.current.size === 1 && dragLastRef.current) {
      const dx = e.clientX - dragLastRef.current.x;
      const dy = e.clientY - dragLastRef.current.y;
      dragLastRef.current = { x: e.clientX, y: e.clientY };

      const deltaFracX = dx / viewportSize;
      const deltaFracY = dy / viewportSize;
      setOffset((prev) =>
        clampOffset(prev.x + deltaFracX, prev.y + deltaFracY, metrics)
      );
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragLastRef.current = { x: remaining.x, y: remaining.y };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 0) {
      dragLastRef.current = null;
      pinchStartRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize || busy || exporting) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.12 : -0.12;
    applyZoom(zoom + step);
  };

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize || busy || exporting) return;

    setExporting(true);
    setLoadError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_SIZE;
      canvas.height = EXPORT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Tu navegador no permite recortar imágenes.');
      }

      ctx.clearRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const drawW = metrics.unitW * EXPORT_SIZE;
      const drawH = metrics.unitH * EXPORT_SIZE;
      const drawX = ((1 - metrics.unitW) / 2 + clampedOffset.x) * EXPORT_SIZE;
      const drawY = ((1 - metrics.unitH) / 2 + clampedOffset.y) * EXPORT_SIZE;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.9)
      );

      let finalBlob = webpBlob;
      let ext = 'webp';
      if (!finalBlob || finalBlob.size === 0 || finalBlob.type !== 'image/webp') {
        finalBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        ext = 'png';
      }

      if (!finalBlob || finalBlob.size === 0) {
        throw new Error('No se pudo generar la imagen recortada.');
      }

      const croppedFile = new File([finalBlob], `avatar-512.${ext}`, {
        type: finalBlob.type || (ext === 'webp' ? 'image/webp' : 'image/png'),
      });
      onConfirm(croppedFile);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo recortar la foto seleccionada.'
      );
      setExporting(false);
    }
  };

  const leftPct = ((1 - metrics.unitW) / 2 + clampedOffset.x) * 100;
  const topPct = ((1 - metrics.unitH) / 2 + clampedOffset.y) * 100;
  const widthPct = metrics.unitW * 100;
  const heightPct = metrics.unitH * 100;
  const working = busy || exporting;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-crop-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-lg max-h-[94dvh] overflow-y-auto hud-bevel-sm bg-[#0D1016] border border-[#E2A43B]/45 shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#1E2530] bg-[#11151D]">
          <div className="min-w-0">
            <h2
              id="avatar-crop-title"
              className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5] truncate"
            >
              Encuadrar foto de perfil
            </h2>
            <p className="text-[11px] text-[#9CA3AF] truncate">
              Arrastra para centrar · Pellizca o usa el zoom · Salida 512×512
            </p>
          </div>
          <button
            type="button"
            disabled={working}
            onClick={onCancel}
            aria-label="Cerrar recortador"
            className="w-8 h-8 rounded-lg bg-[#1A202B] hover:bg-[#252E3D] border border-[#2D3646] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Interactive 1:1 crop viewport */}
          <div className="flex flex-col items-center gap-2.5">
            <div
              ref={viewportRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onWheel={handleWheel}
              className={`relative w-[min(76vw,270px)] h-[min(76vw,270px)] rounded-2xl overflow-hidden bg-[#06080B] border-2 border-[#E2A43B]/65 touch-none select-none shadow-[0_0_24px_rgba(226,164,59,0.16)] ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              aria-label="Área de recorte 1:1"
            >
              {imageUrl && (
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="Vista previa para recorte"
                  draggable={false}
                  onLoad={handleImageLoad}
                  onError={handleImageError}
                  style={{
                    position: 'absolute',
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    userSelect: 'none',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Subtle hexagonal & tactical crosshair guide overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full"
                >
                  <defs>
                    <mask id={hexMaskId}>
                      <rect width="100" height="100" fill="white" />
                      <polygon
                        points="50,0 95,25 95,75 50,100 5,75 5,25"
                        fill="black"
                      />
                    </mask>
                  </defs>
                  <rect
                    width="100"
                    height="100"
                    fill="rgba(6,8,11,0.52)"
                    mask={`url(#${hexMaskId})`}
                  />
                  <polygon
                    points="50,0.8 94.5,25 94.5,75 50,99.2 5.5,75 5.5,25"
                    fill="none"
                    stroke="rgba(245,196,81,0.82)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {/* Rule-of-thirds / center crosshairs */}
                <div className="absolute inset-x-0 top-1/2 h-[1px] bg-[#F5C451]/25" />
                <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#F5C451]/25" />
                {/* Corner tactical ticks */}
                <span className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#F5C451]/90" />
                <span className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#F5C451]/90" />
                <span className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#F5C451]/90" />
                <span className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#F5C451]/90" />
              </div>

              {!naturalSize && !loadError && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#06080B]/70 text-xs text-[#D1D5DB]">
                  Cargando imagen...
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
              <Move className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
              <span>Arrastra para encuadrar el rostro dentro del hexágono</span>
            </div>
          </div>

          {/* Zoom slider */}
          <div className="p-3 rounded-xl bg-[#11161F] border border-[#222B39] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#E5E7EB]">Zoom</span>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular font-bold text-[#F5C451]">
                  {zoom.toFixed(2)}×
                </span>
                <button
                  type="button"
                  disabled={working || (zoom === 1 && clampedOffset.x === 0 && clampedOffset.y === 0)}
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1A2230] hover:bg-[#242F42] disabled:opacity-40 text-[10.5px] font-semibold text-[#D1D5DB] border border-[#2E3A4E] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Restablecer</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={working || zoom <= MIN_ZOOM}
                onClick={() => applyZoom(zoom - 0.15)}
                aria-label="Alejar"
                className="w-7 h-7 rounded-lg bg-[#1A2230] hover:bg-[#242F42] disabled:opacity-40 border border-[#2E3A4E] flex items-center justify-center text-[#E5E7EB] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                disabled={working || !naturalSize}
                onChange={(e) => applyZoom(parseFloat(e.target.value))}
                aria-label="Nivel de zoom de la foto"
                className="flex-1 accent-[#F5C451] cursor-pointer"
              />
              <button
                type="button"
                disabled={working || zoom >= MAX_ZOOM}
                onClick={() => applyZoom(zoom + 0.15)}
                aria-label="Acercar"
                className="w-7 h-7 rounded-lg bg-[#1A2230] hover:bg-[#242F42] disabled:opacity-40 border border-[#2E3A4E] flex items-center justify-center text-[#E5E7EB] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live previews: profile frame (with VIP/Founder) + header avatar */}
          <div className="p-3 rounded-xl bg-[#11161F] border border-[#222B39]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                Vista previa en vivo
              </span>
              <span className="text-[11px] font-semibold text-[#F5C451]">
                {frameLabel}
              </span>
            </div>

            <div className="flex items-center justify-around gap-4 py-1">
              {/* Profile 1:1 hex/framed preview */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="hud-hex-shield inline-flex items-center justify-center">
                  <OperatorAvatar
                    src={previewDataUrl || imageUrl}
                    alt={gamerTag}
                    isVip={isVip}
                    vipExpiresAt={vipExpiresAt}
                    isFounder={isFounder}
                    founderFrameStyle={founderFrameStyle}
                    gender={gender}
                    size="xl"
                    shape="hex"
                    className="relative z-10"
                  />
                </div>
                <span className="text-[11px] font-medium text-[#D1D5DB]">
                  Perfil 1:1
                </span>
              </div>

              {/* Header small avatar preview */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="px-3 py-2 rounded-xl bg-[#0A0D12] border border-[#242D3B] flex items-center gap-2">
                  <OperatorAvatar
                    src={previewDataUrl || imageUrl}
                    alt={gamerTag}
                    isVip={isVip}
                    vipExpiresAt={vipExpiresAt}
                    isFounder={isFounder}
                    founderFrameStyle={founderFrameStyle}
                    gender={gender}
                    size="sm"
                    shape="hex"
                  />
                  <span className="text-xs font-semibold text-[#F1F3F5] max-w-[96px] truncate">
                    {gamerTag || 'Operador'}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#D1D5DB]">
                  Cabecera
                </span>
              </div>
            </div>
          </div>

          {loadError && (
            <p
              role="alert"
              className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
            >
              {loadError}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={working}
              onClick={onCancel}
              className="min-h-[42px] px-4 rounded-xl bg-[#181E27] hover:bg-[#222A37] disabled:opacity-50 border border-[#2E3746] text-xs font-semibold text-[#E5E7EB] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={working || !naturalSize || Boolean(loadError)}
              onClick={handleConfirm}
              className="min-h-[42px] px-5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(226,164,59,0.28)] cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {busy
                  ? 'Subiendo foto...'
                  : exporting
                  ? 'Recortando...'
                  : 'Guardar recorte'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
