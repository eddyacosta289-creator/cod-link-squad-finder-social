import React, { useEffect, useId, useState } from 'react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { isVipActive } from '../services/sessionService';
import { FounderFrameStyle, PlayerGender } from '../types/codlink';

interface OperatorAvatarProps {
  src: string;
  alt: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  isFounder?: boolean;
  founderFrameStyle?: FounderFrameStyle | null;
  gender?: PlayerGender | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'profile';
  shape?: 'default' | 'hex';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<OperatorAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-xl',
  xl: 'w-20 h-20 rounded-2xl',
  profile: 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl',
};

const HEX_SIZE_MAP: Record<NonNullable<OperatorAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-20 h-20',
  profile: 'w-20 h-20 sm:w-24 sm:h-24',
};

interface HexBorderOverlayProps {
  variant?: 'gold-cyan' | 'gold' | 'cyan' | 'pink';
  strokeWidth?: number;
  className?: string;
}

/**
 * Borde hexagonal SVG transparente (fill="none", pointer-events-none).
 * Nunca tapa ni oscurece el interior de la fotografía del avatar.
 */
const HexBorderOverlay: React.FC<HexBorderOverlayProps> = ({
  variant = 'gold-cyan',
  strokeWidth = 2.4,
  className = '',
}) => {
  const gradId = useId();

  const colors =
    variant === 'pink'
      ? { a: '#F9A8D4', b: '#EC4899', c: '#F472B6', glow: 'rgba(244,114,182,0.75)' }
      : variant === 'cyan'
      ? { a: '#67E8F9', b: '#00D4FF', c: '#0284C7', glow: 'rgba(0,212,255,0.72)' }
      : variant === 'gold'
      ? { a: '#FDE68A', b: '#F5C451', c: '#D97706', glow: 'rgba(245,196,81,0.7)' }
      : { a: '#F5C451', b: '#00E5FF', c: '#E5B83B', glow: 'rgba(245,196,81,0.45)' };

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 w-full h-full z-20 ${className}`}
      style={{ filter: `drop-shadow(0 0 4px ${colors.glow})` }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors.a} />
          <stop offset="52%" stopColor={colors.b} />
          <stop offset="100%" stopColor={colors.c} />
        </linearGradient>
      </defs>
      <polygon
        points="50,1.5 94.5,25 94.5,75 50,98.5 5.5,75 5.5,25"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

/**
 * Avatar de operador:
 * - is_founder == true -> marco exclusivo del Director Fundador según founderFrameStyle
 * - is_vip activo y gender == 'male' -> marco azul neón intenso resplandeciente
 * - is_vip activo y gender == 'female' -> marco rosado brillante con destellos/brillos animados
 * - NO VIP -> borde oscuro estándar sin marco distintivo
 * - shape="hex" -> recorte hexagonal directo sobre el contenedor de la <img> con borde SVG transparente superior
 */
export const OperatorAvatar: React.FC<OperatorAvatarProps> = ({
  src,
  alt,
  isVip = false,
  vipExpiresAt = null,
  isFounder = false,
  founderFrameStyle = 'founder_png',
  gender = null,
  size = 'md',
  shape = 'default',
  className = '',
}) => {
  const [frameOverlayFailed, setFrameOverlayFailed] = useState(false);

  useEffect(() => {
    setFrameOverlayFailed(false);
  }, [isFounder, isVip, gender, founderFrameStyle]);

  const isHex = shape === 'hex';
  const sizeClass = isHex ? HEX_SIZE_MAP[size] : SIZE_MAP[size];
  const activeVip = isVipActive(isVip, vipExpiresAt, isFounder);

  if (isFounder) {
    const resolvedFrame: FounderFrameStyle = founderFrameStyle ?? 'founder_png';

    if (resolvedFrame === 'none') {
      if (isHex) {
        return (
          <div
            className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
          >
            <div className="relative w-full h-full overflow-hidden hud-hex-clip bg-[#1C212A]">
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <HexBorderOverlay variant="gold" strokeWidth={2.2} />
          </div>
        );
      }
      return (
        <div
          className={`relative shrink-0 overflow-hidden border border-[#2D3440] bg-[#1C212A] ${sizeClass} ${className}`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      );
    }

    if (resolvedFrame === 'original_glow' || frameOverlayFailed) {
      if (isHex) {
        return (
          <div
            className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
          >
            <div className="relative w-full h-full overflow-hidden hud-hex-clip bg-[#14171C]">
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <HexBorderOverlay variant="gold" strokeWidth={2.8} />
          </div>
        );
      }
      return (
        <div
          className={`relative shrink-0 p-[2.5px] founder-avatar-frame ${sizeClass} ${className}`}
        >
          <div className="w-full h-full rounded-[inherit] p-[1.5px] relative overflow-hidden founder-avatar-frame-ring founder-avatar-glint">
            <div className="relative z-10 w-full h-full rounded-[inherit] overflow-hidden bg-[#14171C]">
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div
          className={`relative w-[78%] h-[78%] overflow-hidden bg-[#14171C] ${
            isHex ? 'hud-hex-clip' : 'rounded-full'
          }`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
        {isHex && (
          <div className="pointer-events-none absolute inset-[11%] z-10">
            <HexBorderOverlay variant="gold" strokeWidth={1.8} />
          </div>
        )}
        <img
          src={CODLINK_ASSETS.marFundador}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setFrameOverlayFailed(true)}
          className="pointer-events-none select-none absolute -inset-[13%] w-[126%] h-[126%] max-w-none object-contain z-20 founder-frame-png"
        />
      </div>
    );
  }

  if (activeVip && gender === 'female') {
    return (
      <div
        className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div
          className={`relative overflow-hidden bg-[#1D0F24] ${
            isHex
              ? 'w-[82%] h-[82%] hud-hex-clip'
              : 'w-[82%] h-[82%] rounded-full border-2 border-[#F472B6] vip-female-neon-ring'
          }`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
        {isHex && (
          <div className="pointer-events-none absolute inset-[9%] z-10">
            <HexBorderOverlay variant="pink" strokeWidth={2.4} />
          </div>
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#F9A8D4] shadow-[0_0_10px_#F472B6] z-20 vip-female-sparkle-dot"
        />
        <span
          aria-hidden="true"
          style={{ animationDelay: '0.6s' }}
          className="pointer-events-none absolute top-1 -left-0.5 w-1.5 h-1.5 rounded-full bg-[#FDE68A] shadow-[0_0_8px_#EC4899] z-20 vip-female-sparkle-dot"
        />
        <span
          aria-hidden="true"
          style={{ animationDelay: '1.1s' }}
          className="pointer-events-none absolute bottom-0 left-0.5 w-2 h-2 rounded-full bg-[#FBCFE8] shadow-[0_0_10px_#EC4899] z-20 vip-female-sparkle-dot"
        />
        <span
          aria-hidden="true"
          style={{ animationDelay: '1.5s' }}
          className="pointer-events-none absolute -bottom-0.5 right-1 w-1.5 h-1.5 rounded-full bg-[#FDF2F8] shadow-[0_0_8px_#F472B6] z-20 vip-female-sparkle-dot"
        />
        {!frameOverlayFailed && (
          <img
            src={CODLINK_ASSETS.marVipMujer}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setFrameOverlayFailed(true)}
            className="pointer-events-none select-none absolute -inset-[12%] w-[124%] h-[124%] max-w-none object-contain z-10 mix-blend-screen vip-female-frame-png"
          />
        )}
      </div>
    );
  }

  if (activeVip && (gender === 'male' || gender === null)) {
    return (
      <div
        className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div
          className={`relative overflow-hidden bg-[#0E1726] ${
            isHex
              ? 'w-[82%] h-[82%] hud-hex-clip'
              : 'w-[82%] h-[82%] rounded-full border-2 border-[#00D4FF] vip-male-neon-ring'
          }`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
        {isHex && (
          <div className="pointer-events-none absolute inset-[9%] z-10">
            <HexBorderOverlay variant="cyan" strokeWidth={2.4} />
          </div>
        )}
        {!frameOverlayFailed && (
          <img
            src={CODLINK_ASSETS.marVipHombre}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setFrameOverlayFailed(true)}
            className="pointer-events-none select-none absolute -inset-[13%] w-[126%] h-[126%] max-w-none object-contain z-10 vip-male-frame-png"
          />
        )}
      </div>
    );
  }

  // Usuarios estándar NO VIP: recorte hexagonal en perfil/cabecera, borde estándar en listas
  if (isHex) {
    return (
      <div
        className={`relative z-10 shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div className="relative w-full h-full overflow-hidden hud-hex-clip bg-[#1C212A]">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
        <HexBorderOverlay variant="gold-cyan" strokeWidth={2.2} />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-[#2D3440] bg-[#1C212A] ${sizeClass} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
};
