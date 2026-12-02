import React, { useState } from 'react';
import {
  Award,
  Box,
  Cloud,
  Crosshair,
  Crown,
  Flame,
  Hand,
  HardHat,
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
import { GiftItem } from '../types/codlink';

interface GiftArtworkProps {
  gift: GiftItem;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  hideVipBadge?: boolean;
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
 * Renderiza cualquiera de los 19 Regalos Estándar o 10 Regalos VIP
 * conservando su FONDO ORIGINAL completo con object-cover y bordes redondeados.
 */
export const GiftArtwork: React.FC<GiftArtworkProps> = ({
  gift,
  size = 'md',
  className = '',
  hideVipBadge = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const IconComponent = GIFT_ICON_MAP[gift.iconKey] ?? Award;

  const boxSize =
    size === 'sm'
      ? 'w-11 h-11 rounded-lg'
      : size === 'lg'
      ? 'w-16 h-16 rounded-xl'
      : 'w-14 h-14 rounded-xl';

  const iconSize =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <div
      className={`relative overflow-hidden shrink-0 flex items-center justify-center border ${
        gift.isVipExclusive ? 'border-[#E2A43B]/60' : 'border-white/15'
      } ${boxSize} ${className}`}
      style={{ background: gift.originalBgStyle }}
      title={gift.name}
    >
      {!imgError ? (
        <img
          src={gift.originalAssetSlot}
          alt={gift.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <>
          <div
            className="absolute inset-0 opacity-25 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 75% 20%, rgba(255,255,255,0.22), transparent 55%)',
            }}
          />
          <IconComponent
            className={`${iconSize} relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]`}
            style={{ color: gift.accentColor }}
          />
        </>
      )}

      {gift.isVipExclusive && !hideVipBadge && (
        <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-[#0B0D10]/85 border border-[#E2A43B]/65 text-[8px] font-bold tracking-wide text-[#FBBF24] leading-none pointer-events-none">
          VIP
        </span>
      )}
    </div>
  );
};
