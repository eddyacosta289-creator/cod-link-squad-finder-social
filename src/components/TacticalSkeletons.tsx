import React from 'react';

export const MedalsGridSkeleton: React.FC<{ count?: number }> = ({
  count = 8,
}) => (
  <div
    aria-busy="true"
    aria-label="Cargando vitrina de medallas"
    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={`medal-skel-${idx}`}
        className="p-3 rounded-2xl bg-[#0E1116] border border-[#222731] flex flex-col items-center gap-2.5 min-h-[214px] animate-pulse"
      >
        <div className="w-16 h-16 rounded-full bg-[#1B2029]" />
        <div className="h-3 w-3/4 rounded bg-[#1B2029]" />
        <div className="h-2.5 w-1/2 rounded bg-[#171B22]" />
        <div className="w-full h-1.5 rounded-full bg-[#1B2029] mt-1" />
        <div className="w-full space-y-1.5 mt-auto pt-1">
          <div className="h-[34px] w-full rounded-lg bg-[#1E242E]" />
          <div className="h-[34px] w-full rounded-lg bg-[#181D26]" />
        </div>
      </div>
    ))}
  </div>
);

export const GiftsGridSkeleton: React.FC<{ count?: number }> = ({
  count = 8,
}) => (
  <div
    aria-busy="true"
    aria-label="Cargando regalos"
    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={`gift-skel-${idx}`}
        className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-col items-center gap-2 min-h-[138px] animate-pulse"
      >
        <div className="w-14 h-14 rounded-xl bg-[#1B2029]" />
        <div className="h-3 w-4/5 rounded bg-[#1B2029]" />
        <div className="h-2.5 w-1/2 rounded bg-[#171B22]" />
      </div>
    ))}
  </div>
);

export const ReportsListSkeleton: React.FC<{ count?: number }> = ({
  count = 3,
}) => (
  <div
    aria-busy="true"
    aria-label="Cargando lista de moderación"
    className="space-y-3"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={`report-skel-${idx}`}
        className="p-4 rounded-xl bg-[#0E1116] border border-[#262C37] space-y-3 animate-pulse"
      >
        <div className="flex items-center gap-2">
          <div className="h-5 w-20 rounded-md bg-[#1D232D]" />
          <div className="h-5 w-24 rounded-md bg-[#181D26]" />
          <div className="h-3 w-28 rounded bg-[#171B22]" />
        </div>
        <div className="h-3.5 w-2/3 rounded bg-[#1D232D]" />
        <div className="h-3 w-1/2 rounded bg-[#171B22]" />
        <div className="flex gap-2 pt-1">
          <div className="h-9 w-28 rounded-lg bg-[#1A2029]" />
          <div className="h-9 w-28 rounded-lg bg-[#241618]" />
          <div className="h-9 w-24 rounded-lg bg-[#181D26]" />
        </div>
      </div>
    ))}
  </div>
);

export const NotificationsListSkeleton: React.FC<{ count?: number }> = ({
  count = 4,
}) => (
  <div
    aria-busy="true"
    aria-label="Cargando notificaciones"
    className="space-y-3"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={`notif-skel-${idx}`}
        className="p-3.5 sm:p-4 rounded-2xl bg-[#101318] border border-[#222731] flex items-start gap-3 animate-pulse"
      >
        <div className="w-11 h-11 rounded-xl bg-[#1B2029] shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="h-4 w-28 rounded bg-[#1B2029]" />
            <div className="h-3 w-14 rounded bg-[#171B22]" />
          </div>
          <div className="h-3.5 w-3/4 rounded bg-[#1B2029]" />
          <div className="h-3 w-1/2 rounded bg-[#171B22]" />
        </div>
      </div>
    ))}
  </div>
);
