import React, { useState } from 'react';
import { Crosshair } from 'lucide-react';

const logoModules = import.meta.glob<string>(
  '../assets/**/logo.cod.link.{jpg,jpeg,png,webp}',
  {
    eager: true,
    import: 'default',
  }
);

export const COD_LINK_LOGO_URL: string =
  Object.values(logoModules)[0] ?? '';

interface CodLinkLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'circle';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CodLinkLogoProps['size']>, string> = {
  xs: 'w-5 h-5',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
};

const ICON_SIZES: Record<NonNullable<CodLinkLogoProps['size']>, string> = {
  xs: 'w-3 h-3',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
};

/**
 * Logo oficial de COD LINK conservando íntegro su fondo original (object-cover),
 * enmarcado en un contenedor táctico redondeado con borde sutil dorado/esmeralda.
 */
export const CodLinkLogo: React.FC<CodLinkLogoProps> = ({
  size = 'sm',
  shape = 'rounded',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const radiusClass =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'lg'
      ? 'rounded-2xl'
      : size === 'xs'
      ? 'rounded-md'
      : 'rounded-xl';

  const hasImage = Boolean(COD_LINK_LOGO_URL) && !imgError;

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[#10141B] border border-[#E2A43B]/55 ring-1 ring-emerald-400/25 shadow-[0_2px_10px_rgba(16,185,129,0.12)] flex items-center justify-center ${SIZE_CLASSES[size]} ${radiusClass} ${className}`}
    >
      {hasImage ? (
        <img
          src={COD_LINK_LOGO_URL}
          alt="Logo oficial COD LINK"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Crosshair
          className={`${ICON_SIZES[size]} text-[#E2A43B]`}
          aria-hidden="true"
        />
      )}
    </div>
  );
};
