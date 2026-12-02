import React, { useState } from 'react';
import { RankItem } from '../types/codlink';

interface RankEmblemProps {
  rank: RankItem;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  locked?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 18,
  sm: 24,
  md: 42,
  lg: 56,
};

/**
 * Renderiza cualquiera de los 12 Íconos de Rangos SIN FONDO (recortado/transparente),
 * integrándose limpiamente sobre tarjetas, feed y vitrinas del Refugio.
 * Si existe el PNG transparente en `pngAssetSlot`, lo muestra automáticamente;
 * de lo contrario dibuja la insignia vectorial transparente equivalente.
 */
export const RankEmblem: React.FC<RankEmblemProps> = ({
  rank,
  size = 'md',
  locked = false,
  className = '',
}) => {
  const [pngAvailable, setPngAvailable] = useState(false);
  const px = SIZE_MAP[size];
  const primary = locked ? '#4B5563' : rank.primaryColor;
  const secondary = locked ? '#1F2937' : rank.secondaryColor;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        locked ? 'opacity-45 grayscale' : ''
      } ${className}`}
      style={{ width: px, height: px }}
      title={`${rank.name} (${rank.tierLabel})`}
    >
      {/* Soporte automático para PNG transparente sin fondo */}
      <img
        src={rank.pngAssetSlot}
        alt={`Rango ${rank.name}`}
        referrerPolicy="no-referrer"
        onLoad={() => setPngAvailable(true)}
        onError={() => setPngAvailable(false)}
        className={`w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
          pngAvailable ? 'block' : 'hidden'
        }`}
      />

      {!pngAvailable && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
          aria-label={`Insignia de rango ${rank.name}`}
        >
          {rank.shape === 'chevron-1' && (
            <path
              d="M12 42L32 20L52 42L45 48L32 34L19 48L12 42Z"
              fill={primary}
              stroke={secondary}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          )}

          {rank.shape === 'chevron-2' && (
            <>
              <path
                d="M12 34L32 14L52 34L45 40L32 27L19 40L12 34Z"
                fill={primary}
                stroke={secondary}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M14 48L32 30L50 48L44 53L32 41L20 53L14 48Z"
                fill={primary}
                stroke={secondary}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          )}

          {(rank.shape === 'wing-bronze' || rank.shape === 'wing-silver') && (
            <>
              <path
                d="M8 22L24 28L32 14L40 28L56 22L48 40L32 52L16 40L8 22Z"
                fill={secondary}
                stroke={primary}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path
                d="M20 30L32 20L44 30L32 44L20 30Z"
                fill={primary}
              />
              {rank.shape === 'wing-silver' && (
                <circle cx="32" cy="12" r="4" fill={primary} />
              )}
            </>
          )}

          {(rank.shape === 'shield-cobalt' || rank.shape === 'shield-steel') && (
            <>
              <path
                d="M14 14H50V32C50 44 32 54 32 54C32 54 14 44 14 32V14Z"
                fill={secondary}
                stroke={primary}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M22 22H42V31C42 38 32 45 32 45C32 45 22 38 22 31V22Z"
                fill={primary}
              />
              {rank.shape === 'shield-steel' && (
                <path d="M32 10L36 16H28L32 10Z" fill={primary} />
              )}
            </>
          )}

          {(rank.shape === 'crest-amber' || rank.shape === 'crest-crimson') && (
            <>
              <path
                d="M10 18L22 24L32 10L42 24L54 18L48 42L32 54L16 42L10 18Z"
                fill={secondary}
                stroke={primary}
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <polygon
                points="32,19 41,32 32,45 23,32"
                fill={primary}
              />
              {rank.shape === 'crest-crimson' && (
                <circle cx="32" cy="32" r="4" fill="#FEF3C7" />
              )}
            </>
          )}

          {(rank.shape === 'star-emerald' || rank.shape === 'star-platinum') && (
            <>
              <polygon
                points="32,6 39,22 57,24 44,36 47,54 32,45 17,54 20,36 7,24 25,22"
                fill={secondary}
                stroke={primary}
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <polygon
                points="32,16 36,26 46,27 38,34 40,44 32,39 24,44 26,34 18,27 28,26"
                fill={primary}
              />
              {rank.shape === 'star-platinum' && (
                <circle cx="32" cy="31" r="4" fill="#FFFBEB" />
              )}
            </>
          )}

          {rank.shape === 'crown-legend' && (
            <>
              <path
                d="M10 44L14 18L25 29L32 12L39 29L50 18L54 44H10Z"
                fill={primary}
                stroke={secondary}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <rect
                x="12"
                y="46"
                width="40"
                height="7"
                rx="2"
                fill={secondary}
                stroke={primary}
                strokeWidth="2"
              />
              <circle cx="32" cy="31" r="4" fill="#FFFBEB" />
            </>
          )}

          {rank.shape === 'apex-mythic' && (
            <>
              <path
                d="M6 26L18 16L32 8L46 16L58 26L48 48L32 58L16 48L6 26Z"
                fill={secondary}
                stroke={primary}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M18 27L32 15L46 27L39 44H25L18 27Z"
                fill={primary}
              />
              <polygon points="32,20 37,31 32,40 27,31" fill="#FFFBEB" />
            </>
          )}
        </svg>
      )}
    </div>
  );
};
