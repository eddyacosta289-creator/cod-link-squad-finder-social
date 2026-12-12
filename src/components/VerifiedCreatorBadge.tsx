import React from 'react';
import { Star, Video } from 'lucide-react';

interface VerifiedCreatorBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  compact?: boolean;
  className?: string;
}

export const VerifiedCreatorBadge: React.FC<VerifiedCreatorBadgeProps> = ({
  size = 'sm',
  compact = false,
  className = '',
}) => {
  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] gap-1'
      : size === 'md'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[11px] gap-1';

  const iconSize =
    size === 'xs' ? 'w-2.5 h-2.5' : size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span
      title="Creador de Contenido Verificado por COD LINK"
      className={`inline-flex items-center rounded-md font-bold tracking-tight whitespace-nowrap shrink-0 bg-gradient-to-r from-[#0F233A] via-[#13293D] to-[#26200E] border border-[#38BDF8]/75 ring-1 ring-[#FACC15]/45 text-[#BAE6FD] shadow-[0_0_12px_rgba(56,189,248,0.22)] ${sizeClasses} ${className}`}
    >
      <span className="inline-flex items-center gap-0.5 shrink-0">
        <Video className={`${iconSize} text-[#38BDF8]`} aria-hidden="true" />
        <Star
          className={`${iconSize} text-[#FACC15] fill-[#FACC15]`}
          aria-hidden="true"
        />
      </span>
      <span className="bg-gradient-to-r from-[#E0F2FE] via-[#7DD3FC] to-[#FDE047] bg-clip-text text-transparent font-extrabold">
        {compact ? 'Creador' : 'Creador Verificado'}
      </span>
    </span>
  );
};
