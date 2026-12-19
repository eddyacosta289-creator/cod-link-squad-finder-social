import React, { useEffect, useState } from 'react';
import {
  Award,
  Crosshair,
  Crown,
  Flame,
  Heart,
  LifeBuoy,
  Lock,
  Radar,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import {
  MedalIconKey,
  TacticalMedal,
  resolveMedalImageUrl,
} from '../data/tacticalMedals';

export type TacticalMedalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface TacticalMedalArtworkProps {
  medal: TacticalMedal;
  size?: TacticalMedalSize;
  locked?: boolean;
  className?: string;
}

const SIZE_MAP: Record<
  TacticalMedalSize,
  { container: string; icon: string; lock: string; ringWidth: string }
> = {
  xs: {
    container: 'w-9 h-9',
    icon: 'w-4 h-4',
    lock: 'w-3 h-3',
    ringWidth: 'ring-1',
  },
  sm: {
    container: 'w-12 h-12',
    icon: 'w-5 h-5',
    lock: 'w-3.5 h-3.5',
    ringWidth: 'ring-2',
  },
  md: {
    container: 'w-16 h-16',
    icon: 'w-7 h-7',
    lock: 'w-4 h-4',
    ringWidth: 'ring-2',
  },
  lg: {
    container: 'w-20 h-20 sm:w-24 sm:h-24',
    icon: 'w-9 h-9',
    lock: 'w-5 h-5',
    ringWidth: 'ring-2',
  },
  xl: {
    container: 'w-36 h-36 sm:w-44 sm:h-44',
    icon: 'w-14 h-14 sm:w-16 sm:h-16',
    lock: 'w-7 h-7',
    ringWidth: 'ring-[3px]',
  },
};

function renderMedalIcon(iconKey: MedalIconKey, className: string) {
  switch (iconKey) {
    case 'crosshair':
      return <Crosshair className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'video':
      return <Video className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'shopping-bag':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'target':
      return <Target className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'life-buoy':
      return <LifeBuoy className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'radar':
      return <Radar className={className} aria-hidden="true" />;
    case 'swords':
      return <Swords className={className} aria-hidden="true" />;
  }
}

/**
 * Renderizador circular oficial para las 16 Medallas Tácticas.
 * Conserva el fondo negro original del archivo .jpg y SIEMPRE recorta en círculo
 * (rounded-full overflow-hidden object-cover) con aro dorado/neón sutil.
 */
export const TacticalMedalArtwork: React.FC<TacticalMedalArtworkProps> = ({
  medal,
  size = 'md',
  locked = false,
  className = '',
}) => {
  const src = medal.publicUrl || resolveMedalImageUrl(medal.storagePath);
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  const sizing = SIZE_MAP[size];

  return (
    <div
      className={`relative ${sizing.container} rounded-full overflow-hidden bg-black shrink-0 ${sizing.ringWidth} flex items-center justify-center transition-transform ${
        locked ? 'grayscale opacity-60 ring-[#374151]' : ''
      } ${className}`}
      style={
        locked
          ? undefined
          : {
              boxShadow: `0 0 0 1.5px ${medal.ringColor}AA, 0 0 18px ${medal.accentColor}38`,
            }
      }
    >
      {!failed && src ? (
        <img
          src={src}
          alt={medal.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover object-center bg-black"
        />
      ) : (
        <div
          className="w-full h-full rounded-full bg-black flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${medal.accentColor}33 0%, #050608 72%)`,
          }}
        >
          <span style={{ color: medal.ringColor }}>
            {renderMedalIcon(medal.iconKey, sizing.icon)}
          </span>
        </div>
      )}

      {locked && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-full">
          <Lock
            className={`${sizing.lock} text-[#E5E7EB] drop-shadow`}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
};
