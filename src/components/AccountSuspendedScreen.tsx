import React, { useState } from 'react';
import { Ban, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types/codlink';
import { SafetyPrivacyPolicyModal } from './SafetyPrivacyPolicyModal';

interface AccountSuspendedScreenProps {
  profile: UserProfile;
  onSignOut: () => Promise<void> | void;
}

export const AccountSuspendedScreen: React.FC<AccountSuspendedScreenProps> = ({
  profile,
  onSignOut,
}) => {
  const [policyOpen, setPolicyOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const bannedDateLabel = profile.bannedAt
    ? new Date(profile.bannedAt).toLocaleString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const displayReason =
    profile.banReason?.trim() ||
    'Incumplimiento de la Política de Seguridad y Privacidad de COD LINK.';

  return (
    <div className="min-h-dvh w-full bg-[#0B0D10] text-[#F1F3F5] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#14171C] border border-[#EF4444]/55 shadow-2xl p-6 sm:p-8 space-y-5 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2C1618] border border-[#EF4444]/55 flex items-center justify-center">
          <Ban className="w-8 h-8 text-[#F87171]" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2C1618] border border-[#EF4444]/40 text-[11px] font-bold uppercase tracking-wider text-[#FCA5A5]">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Acceso bloqueado
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F9FAFB]">
            Cuenta suspendida
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF]">
            La cuenta <strong className="text-[#F1F3F5]">{profile.gamerTag}</strong>{' '}
            tiene el acceso suspendido en COD LINK.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0E1116] border border-[#2B313C] text-left space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FCA5A5]">
            Motivo registrado
          </p>
          <p className="text-sm text-[#F1F3F5] leading-relaxed break-words">
            {displayReason}
          </p>
          {bannedDateLabel && (
            <p className="text-[11px] text-[#8B93A1]">
              Fecha de suspensión: {bannedDateLabel}
            </p>
          )}
        </div>

        <p className="text-xs text-[#9CA3AF] leading-relaxed">
          Mientras tu cuenta permanezca suspendida no podrás acceder al feed, chats
          privados, escuadras, Refugio, ruleta táctica ni compras. Estas normas
          aplican por igual a usuarios normales, VIP y creadores.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setPolicyOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2F3847] text-xs font-semibold text-[#E5E7EB] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
            <span>Ver Política de Seguridad</span>
          </button>

          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              try {
                await onSignOut();
              } finally {
                setSigningOut(false);
              }
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{signingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </div>

      <SafetyPrivacyPolicyModal
        open={policyOpen}
        onClose={() => setPolicyOpen(false)}
      />
    </div>
  );
};
