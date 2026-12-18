import React, { useEffect, useState } from 'react';
import {
  Award,
  Box,
  Cloud,
  Crosshair,
  Crown,
  Flame,
  Hand,
  HardHat,
  Lock,
  Navigation,
  Package,
  Plane,
  Radar,
  Radio,
  ShieldAlert,
  Sword,
  Tag,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  formatGiftDisplayName,
  resolveGiftImageUrl,
} from '../services/giftStorageService';
import { GiftItem } from '../types/codlink';

interface GiftArtworkProps {
  gift: GiftItem;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  hideVipBadge?: boolean;
  locked?: boolean;
}

const GIFT_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
> = {
  'hand-metal': Hand,
  tag: Tag,
  cloud: Cloud,
  box: Box,
  crosshair: Crosshair,
  'hard-hat': HardHat,
  flame: Flame,
  radar: Radar,
  radio: Radio,
  package: Package,
  zap: Zap,
  sword: Sword,
  target: Target,
  navigation: Navigation,
  plane: Plane,
  radiation: ShieldAlert,
  trophy: Trophy,
  crown: Crown,
  award: Award,
};

/**
 * Renderiza cualquiera de los 20 Regalos Tácticos o 15 Regalos VIP desde Supabase Storage,
 * resolviendo URLs con encodeURIComponent y mostrando un fallback visible si una imagen falla.
 * Cuando `locked` es true (usuario sin VIP activo), se muestra en blanco y negro (grayscale) con candado.
 */
export const GiftArtwork: React.FC<GiftArtworkProps> = ({
  gift,
  size = 'md',
  className = '',
  hideVipBadge = false,
  locked = false,
}) => {
  const resolvedPrimarySrc = resolveGiftImageUrl(gift);
  const [activeSrc, setActiveSrc] = useState<string>(resolvedPrimarySrc);
  const [usedFallback, setUsedFallback] = useState(false);
  const [imgError, setImgError] = useState(!resolvedPrimarySrc);

  useEffect(() => {
    const nextSrc = resolveGiftImageUrl(gift);
    setActiveSrc(nextSrc);
    setUsedFallback(false);
    setImgError(!nextSrc);
  }, [
    gift.id,
    gift.bucketName,
    gift.storagePath,
    gift.originalAssetSlot,
    gift.fallbackAssetSlot,
  ]);

  const handleImageError = () => {
    if (activeSrc) {
      console.error(
        `[COD LINK] Error al cargar imagen de regalo (${gift.id}): ${activeSrc}`
      );
    }
    if (
      !usedFallback &&
      gift.fallbackAssetSlot &&
      gift.fallbackAssetSlot !== activeSrc
    ) {
      setUsedFallback(true);
      setActiveSrc(gift.fallbackAssetSlot);
      return;
    }
    setImgError(true);
  };

  const IconComponent = GIFT_ICON_MAP[gift.iconKey] ?? Award;
  const displayName = formatGiftDisplayName(gift.name) || gift.name;

  const boxSize =
    size === 'sm'
      ? 'w-11 h-11 rounded-lg'
      : size === 'lg'
      ? 'w-16 h-16 rounded-xl'
      : size === 'xl'
      ? 'w-20 h-20 rounded-2xl'
      : 'w-14 h-14 rounded-xl';

  const iconSize =
    size === 'sm'
      ? 'w-5 h-5'
      : size === 'lg'
      ? 'w-7 h-7'
      : size === 'xl'
      ? 'w-9 h-9'
      : 'w-6 h-6';

  return (
    <div
      className={`relative overflow-hidden shrink-0 flex items-center justify-center border ${
        locked
          ? 'border-[#EF4444]/50 grayscale brightness-75 contrast-95'
          : gift.isVipExclusive
          ? 'border-[#F97316]/75 shadow-[0_0_12px_rgba(249,115,22,0.25)]'
          : 'border-white/15'
      } ${boxSize} ${className}`}
      style={{ background: gift.originalBgStyle }}
      title={locked ? `${displayName} (Solo VIP Táctico)` : displayName}
    >
      {!imgError && activeSrc ? (
        <img
          src={activeSrc}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className={`w-full h-full object-cover ${locked ? 'grayscale opacity-80' : ''}`}
        />
      ) : (
        <div
          role="img"
          aria-label={displayName}
          className="relative w-full h-full flex flex-col items-center justify-center p-1"
        >
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 75% 20%, rgba(255,255,255,0.25), transparent 55%)',
            }}
          />
          <IconComponent
            className={`${iconSize} relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]`}
            style={{ color: locked ? '#9CA3AF' : gift.accentColor }}
          />
          {size !== 'sm' && (
            <span className="relative z-10 mt-0.5 px-1 rounded bg-black/55 text-[8px] font-bold uppercase tracking-wider text-[#E5E7EB] leading-tight">
              {gift.isVipExclusive ? 'VIP' : 'Táctico'}
            </span>
          )}
        </div>
      )}

      {locked ? (
        <span
          aria-label="Solo VIP Táctico"
          className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none"
        >
          <span className="w-6 h-6 rounded-full bg-[#181214]/90 border border-[#EF4444]/80 flex items-center justify-center shadow-md">
            <Lock className="w-3.5 h-3.5 text-[#EF4444]" aria-hidden="true" />
          </span>
        </span>
      ) : (
        gift.isVipExclusive &&
        !hideVipBadge && (
          <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-[#0B0D10]/90 border border-[#FACC15]/75 text-[8px] font-bold tracking-wide text-[#FACC15] leading-none pointer-events-none">
            VIP
          </span>
        )
      )}
    </div>
  );
};
