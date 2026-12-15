import React, { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import {
  sanitizeSocialProfileUrl,
  shareOrCopyCodLinkInvite,
} from '../services/sessionService';

interface SocialShortcutChipsProps {
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  compact?: boolean;
}

export const SocialShortcutChips: React.FC<SocialShortcutChipsProps> = ({
  whatsappUrl,
  tiktokUrl,
  facebookUrl,
  compact = false,
}) => {
  const safeWhatsapp = sanitizeSocialProfileUrl('whatsapp', whatsappUrl);
  const safeTiktok = sanitizeSocialProfileUrl('tiktok', tiktokUrl);
  const safeFacebook = sanitizeSocialProfileUrl('facebook', facebookUrl);

  if (!safeWhatsapp && !safeTiktok && !safeFacebook) {
    return null;
  }

  const chipCls = compact
    ? 'h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors whitespace-nowrap'
    : 'h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {safeWhatsapp && (
        <a
          href={safeWhatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className={`${chipCls} bg-[#102419] hover:bg-[#163323] border-[#22C55E]/45 text-[#4ADE80]`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-3.5 h-3.5 shrink-0"
            aria-hidden="true"
          >
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.26-1.38a9.87 9.87 0 0 0 4.78 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.85 9.85 0 0 0 12.04 2Zm5.76 14.08c-.24.67-1.41 1.29-1.95 1.37-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.21-4.96-4.4-.14-.2-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.3.38-.43.51-.14.15-.29.31-.13.6.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.37Z" />
          </svg>
          <span>WhatsApp</span>
        </a>
      )}

      {safeTiktok && (
        <a
          href={safeTiktok}
          target="_blank"
          rel="noopener noreferrer"
          className={`${chipCls} bg-[#131924] hover:bg-[#1B2434] border-[#38BDF8]/45 text-[#BAE6FD]`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-3.5 h-3.5 shrink-0"
            aria-hidden="true"
          >
            <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.14Z" />
          </svg>
          <span>TikTok</span>
        </a>
      )}

      {safeFacebook && (
        <a
          href={safeFacebook}
          target="_blank"
          rel="noopener noreferrer"
          className={`${chipCls} bg-[#121D31] hover:bg-[#192845] border-[#3B82F6]/50 text-[#93C5FD]`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-3.5 h-3.5 shrink-0"
            aria-hidden="true"
          >
            <path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13A22.7 22.7 0 0 0 14.31 3c-2.45 0-4.13 1.5-4.13 4.25v2.35H7.4v3.2h2.78V21h3.32Z" />
          </svg>
          <span>Facebook</span>
        </a>
      )}
    </div>
  );
};

interface InviteCodLinkButtonProps {
  inviterTag?: string;
  className?: string;
}

export const InviteCodLinkButton: React.FC<InviteCodLinkButtonProps> = ({
  inviterTag,
  className = '',
}) => {
  const [statusLabel, setStatusLabel] = useState<string | null>(null);

  const handleInvite = async () => {
    const res = await shareOrCopyCodLinkInvite(inviterTag);
    if (res.message) {
      setStatusLabel(res.message);
      window.setTimeout(() => {
        setStatusLabel((prev) => (prev === res.message ? null : prev));
      }, 2400);
    }
  };

  return (
    <button
      type="button"
      onClick={handleInvite}
      className={`h-9 px-2.5 py-1 rounded-lg bg-[#1D180E] hover:bg-[#292214] border border-[#E2A43B]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${className}`}
    >
      {statusLabel ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />
          <span className="text-[#6EE7B7]">{statusLabel}</span>
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
          <span>Invitar / Probar COD LINK</span>
        </>
      )}
    </button>
  );
};
