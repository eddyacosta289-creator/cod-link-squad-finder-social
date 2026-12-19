import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { TacticalMedal, resolveMedalImageUrl } from '../data/tacticalMedals';

export type TacticalMedalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface TacticalMedalArtworkProps {
  medal: TacticalMedal;
  size?: TacticalMedalSize;
  locked?: boolean;
  className?: string;
}

const SIZE_MAP: Record<
  TacticalMedalSize,
  { container: string; icon: string; ringWidth: string }
> = {
  xs: {
    container: 'w-9 h-9',
    icon: 'w-4 h-4',
    ringWidth: 'ring-1',
  },
  sm: {
    container: 'w-12 h-12',
    icon: 'w-5 h-5',
    ringWidth: 'ring-2',
  },
  md: {
    container: 'w-16 h-16',
    icon: 'w-7 h-7',
    ringWidth: 'ring-2',
  },
  lg: {
    container: 'w-20 h-20 sm:w-24 sm:h-24',
    icon: 'w-9 h-9',
    ringWidth: 'ring-2',
  },
  xl: {
    container: 'w-36 h-36 sm:w-44 sm:h-44',
    icon: 'w-14 h-14 sm:w-16 sm:h-16',
    ringWidth: 'ring-[3px]',
  },
};

/**
 * Renderizador circular oficial para las 16 Medallas Tácticas.
 * Muestra siempre la imagen real desde "Medallas tacticas" dentro de un
 * contenedor circular (rounded-full overflow-hidden object-cover w-full h-full)
 * con aro dorado/neón. Usa el ícono de escudo ÚNICAMENTE si onError dispara.
 */
export const TacticalMedalArtwork: React.FC<TacticalMedalArtworkProps> = ({
  medal,
  size = 'md',
  locked = false,
  className = '',
}) => {
  const imgUrl = resolveMedalImageUrl(medal.storagePath || medal.publicUrl);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imgUrl]);

  const sizing = SIZE_MAP[size];

  return (
    <div
      className={`relative ${sizing.container} rounded-full overflow-hidden bg-black shrink-0 ${sizing.ringWidth} flex items-center justify-center ${
        locked ? 'opacity-65 grayscale-[0.55] ring-[#374151]' : 'ring-[#FBBF24]/70'
      } ${className}`}
      style={
        locked
          ? undefined
          : {
              boxShadow: `0 0 0 1.5px ${medal.ringColor}CC, 0 0 18px ${medal.accentColor}44`,
            }
      }
    >
      {!imgError && imgUrl ? (
        <img
          src={imgUrl}
          alt={medal.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full rounded-full object-cover object-center bg-black block"
        />
      ) : (
        <div
          className="w-full h-full rounded-full bg-black flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${medal.accentColor}33 0%, #050608 75%)`,
          }}
        >
          <Shield
            className={sizing.icon}
            style={{ color: medal.ringColor }}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
};
