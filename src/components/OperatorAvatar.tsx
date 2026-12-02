import React from 'react';

interface OperatorAvatarProps {
  src: string;
  alt: string;
  isVip?: boolean;
  isFounder?: boolean;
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

const PAD_MAP: Record<NonNullable<OperatorAvatarProps['size']>, string> = {
  xs: 'p-[2px]',
  sm: 'p-[2px]',
  md: 'p-[2px]',
  lg: 'p-[2.5px]',
  xl: 'p-[3px]',
  profile: 'p-[3px]',
};

const INNER_RADIUS_MAP: Record<
  NonNullable<OperatorAvatarProps['size']>,
  string
> = {
  xs: 'rounded-[6px]',
  sm: 'rounded-[10px]',
  md: 'rounded-[10px]',
  lg: 'rounded-[10px]',
  xl: 'rounded-[13px]',
  profile: 'rounded-[13px]',
};

/**
 * Avatar de operador con marco dorado resplandeciente animado para
 * miembros VIP ($5/mes) y Fundador (Eddyboom28), y borde oscuro estándar
 * para usuarios gratuitos.
 */
export const OperatorAvatar: React.FC<OperatorAvatarProps> = ({
  src,
  alt,
  isVip = false,
  isFounder = false,
  size = 'md',
  className = '',
}) => {
  const sizeClass = SIZE_MAP[size];
  const innerRadius = INNER_RADIUS_MAP[size];

  if (isFounder) {
    return (
      <div
        className={`relative shrink-0 founder-avatar-frame ${sizeClass} ${className}`}
      >
        <div
          className={`relative w-full h-full overflow-hidden rounded-[inherit] founder-avatar-frame-ring ${PAD_MAP[size]}`}
        >
          <div
            className={`relative w-full h-full overflow-hidden bg-[#14171C] founder-avatar-glint ${innerRadius}`}
          >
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

  if (isVip) {
    return (
      <div
        className={`relative shrink-0 vip-avatar-frame ${sizeClass} ${className}`}
      >
        <div
          className={`relative w-full h-full overflow-hidden rounded-[inherit] vip-avatar-frame-ring ${PAD_MAP[size]}`}
        >
          <div
            className={`relative w-full h-full overflow-hidden bg-[#14171C] ${innerRadius}`}
          >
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
