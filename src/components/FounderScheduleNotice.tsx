import React from 'react';
import { FOUNDER_ACTIVATION_SCHEDULE_NOTICE } from '../services/sessionService';

interface FounderScheduleNoticeProps {
  compact?: boolean;
  className?: string;
}

export const FounderScheduleNotice: React.FC<FounderScheduleNoticeProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <div
      role="note"
      aria-label="Horario oficial de activación del Fundador"
      className={`rounded-xl bg-[#19150C] border border-[#E2A43B]/45 ${
        compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2.5 text-xs'
      } text-[#FDE68A] leading-relaxed ${className}`}
    >
      {FOUNDER_ACTIVATION_SCHEDULE_NOTICE}
    </div>
  );
};
