import React from 'react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { isVipActive } from '../services/sessionService';
import { PlayerGender } from '../types/codlink';

interface OperatorAvatarProps {
  src: string;
  alt: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  isFounder?: boolean;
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
 * - is_founder == true -> marco dorado resplandeciente (mar_fundador.png)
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
  gender = null,
  size = 'md',
  className = '',
}) => {
  const sizeClass = SIZE_MAP[size];
  const activeVip = isVipActive(isVip, vipExpiresAt, isFounder);

  if (isFounder) {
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
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#101622]">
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
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#171022]">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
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
        <div className="w-[78%] h-[78%] rounded-full overflow-hidden bg-[#101622]">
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
