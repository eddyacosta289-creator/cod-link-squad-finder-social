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
}

const GIFT_ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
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
 * Renderiza cualquiera de los 19 Regalos Virtuales conservando su FONDO ORIGINAL completo.
 * Si existe la imagen original en `originalAssetSlot`, la renderiza con `object-cover`
 * sin recorte ni eliminación de fondo.
 */
export const GiftArtwork: React.FC<GiftArtworkProps> = ({
  gift,
  size = 'md',
  className = '',
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);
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
      className={`relative overflow-hidden shrink-0 flex items-center justify-center border border-white/10 ${boxSize} ${className}`}
      style={{ background: gift.originalBgStyle }}
      title={gift.name}
    >
      <img
        src={gift.originalAssetSlot}
        alt={gift.name}
        referrerPolicy="no-referrer"
        onLoad={() => setImgLoaded(true)}
        onError={() => setImgLoaded(false)}
        className={`w-full h-full object-cover ${imgLoaded ? 'block' : 'hidden'}`}
      />

      {!imgLoaded && (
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
    </div>
  );
};
