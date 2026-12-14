import React, { useEffect } from 'react';
import { Award, Camera, Crown, Shield, X } from 'lucide-react';
import { FOUNDER_BADGE_LABEL } from '../services/sessionService';
import { PlayerGender } from '../types/codlink';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

export interface ProfilePhotoViewerPayload {
  imageUrl: string;
  gamerTag: string;
  role?: string;
  isVip?: boolean;
  isFounder?: boolean;
  isVerifiedCreator?: boolean;
  gender?: PlayerGender | null;
  onRequestEdit?: () => void;
}

interface ProfilePhotoViewerModalProps {
  payload: ProfilePhotoViewerPayload | null;
  onClose: () => void;
}

export const ProfilePhotoViewerModal: React.FC<
  ProfilePhotoViewerModalProps
> = ({ payload, onClose }) => {
  useEffect(() => {
    if (!payload) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [payload, onClose]);

  if (!payload) return null;

  const frameBorderClass = payload.isFounder
    ? 'border-[#E2A43B]/70 shadow-[0_0_32px_rgba(226,164,59,0.28)]'
    : payload.isVip && payload.gender === 'female'
    ? 'border-[#EC4899]/70 shadow-[0_0_32px_rgba(236,72,153,0.28)]'
    : payload.isVip
    ? 'border-[#3B82F6]/70 shadow-[0_0_32px_rgba(59,130,246,0.28)]'
    : payload.isVerifiedCreator
    ? 'border-[#38BDF8]/65 shadow-[0_0_28px_rgba(56,189,248,0.22)]'
    : 'border-[#2D3543] shadow-2xl';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de perfil de ${payload.gamerTag}`}
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-black/88 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md bg-[#14171C] border rounded-2xl overflow-hidden flex flex-col ${frameBorderClass}`}
      >
        <div className="px-4 py-3 border-b border-[#222731] bg-[#101318] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5] truncate">
                {payload.gamerTag}
              </h2>
              {payload.isFounder && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                  <Award className="w-2.5 h-2.5" aria-hidden="true" />
                  {FOUNDER_BADGE_LABEL}
                </span>
              )}
              {payload.isVerifiedCreator && (
                <VerifiedCreatorBadge size="xs" />
              )}
              {payload.isVip && !payload.isFounder && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[10px] font-semibold text-[#FBBF24]">
                  <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                  VIP
                </span>
              )}
            </div>
            {payload.role && (
              <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1 mt-0.5">
                <Shield className="w-3 h-3 text-[#E2A43B]" aria-hidden="true" />
                <span>Rol: {payload.role}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor de foto"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-[#D1D5DB] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-[#0B0D10] flex items-center justify-center">
          <div className="w-full aspect-square max-h-[66dvh] rounded-2xl overflow-hidden bg-[#11151C] border border-[#232934] flex items-center justify-center">
            <img
              src={payload.imageUrl}
              alt={`Foto de perfil de ${payload.gamerTag}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#222731] bg-[#101318] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] text-[#8B93A1]">
            Foto de operador · COD LINK
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {payload.onRequestEdit && (
              <button
                type="button"
                onClick={() => {
                  const editCb = payload.onRequestEdit;
                  onClose();
                  editCb?.();
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#E2A43B]/45 text-xs font-semibold text-[#E2A43B] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cambiar foto</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
