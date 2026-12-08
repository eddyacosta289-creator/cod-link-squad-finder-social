import React from 'react';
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

/**
 * Avatar de operador:
 * - is_founder == true -> según founderFrameStyle:
 *     * 'founder_png' (predeterminado): marco dorado mar_fundador.png
 *     * 'original_glow': estilo resplandeciente dorado original en CSS
 *     * 'none': sin marco
 * - is_vip activo y gender == 'male' -> marco azul neón intenso (mar_vip_hombre.png)
 * - is_vip activo y gender == 'female' -> marco rosado/violeta/fucsia (mar_vip_mujer.png)
 * - Usuarios estándar -> borde oscuro estándar sin marco VIP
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
  className = '',
}) => {
  const sizeClass = SIZE_MAP[size];
  const activeVip = isVipActive(isVip, vipExpiresAt, isFounder);

  if (isFounder) {
    const resolvedFrame: FounderFrameStyle = founderFrameStyle ?? 'founder_png';

    if (resolvedFrame === 'none') {
      return (
        <div
          className={`relative shrink-0 overflow-hidden border border-[#2D3440] bg-[#1C212A] ${sizeClass} ${className}`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    if (resolvedFrame === 'original_glow') {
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
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#14171C]">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <img
          src={CODLINK_ASSETS.marFundador}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute -inset-[13%] w-[126%] h-[126%] max-w-none object-contain z-10 founder-frame-png"
        />
      </div>
    );
  }

  if (activeVip && gender === 'male') {
    return (
      <div
        className={`relative shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#0E1726] vip-male-neon-ring">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <img
          src={CODLINK_ASSETS.marVipHombre}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute -inset-[13%] w-[126%] h-[126%] max-w-none object-contain z-10 vip-male-frame-png"
        />
      </div>
    );
  }

  if (activeVip && gender === 'female') {
    return (
      <div
        className={`relative shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#1D0F24] vip-female-neon-ring">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#F9A8D4] shadow-[0_0_8px_#F472B6] z-20 vip-female-sparkle-dot"
        />
        <span
          aria-hidden="true"
          style={{ animationDelay: '0.9s' }}
          className="pointer-events-none absolute bottom-0 left-0.5 w-1.5 h-1.5 rounded-full bg-[#FDE68A] shadow-[0_0_8px_#EC4899] z-20 vip-female-sparkle-dot"
        />
        <img
          src={CODLINK_ASSETS.marVipMujer}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute -inset-[12%] w-[124%] h-[124%] max-w-none object-contain z-10 mix-blend-screen vip-female-frame-png"
        />
      </div>
    );
  }

  if (activeVip) {
    return (
      <div
        className={`relative shrink-0 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#0E1726] vip-male-neon-ring">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <img
          src={CODLINK_ASSETS.marVipHombre}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute -inset-[13%] w-[126%] h-[126%] max-w-none object-contain z-10 vip-male-frame-png"
        />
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
        className="w-full h-full object-cover"
      />
    </div>
  );
};
