import React, { useState } from 'react';
import { Shield, UserCheck } from 'lucide-react';
import { OPERATOR_AVATAR_PRESETS } from '../data/seedFeed';
import { PlayerRole } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface OnboardingScreenProps {
  onComplete: (input: {
    gamerTag: string;
    codUid: string;
    role: PlayerRole;
    avatarUrl: string;
  }) => void;
}

const ROLES: { value: PlayerRole; hint: string }[] = [
  { value: 'Rusher', hint: 'Primera línea y presión rápida' },
  { value: 'Sniper', hint: 'Control de líneas largas y pick inicial' },
  { value: 'IGL', hint: 'Rotaciones y lectura táctica' },
  { value: 'Soporte', hint: 'Ancla de punto y rachas' },
  { value: 'Flex', hint: 'Adaptación según mapa y modo' },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onComplete,
}) => {
  const [gamerTag, setGamerTag] = useState('');
  const [codUid, setCodUid] = useState('');
  const [role, setRole] = useState<PlayerRole>('Rusher');
  const [avatarUrl, setAvatarUrl] = useState(OPERATOR_AVATAR_PRESETS[0].url);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = gamerTag.trim();
    if (trimmed.length < 3) {
      setError('Ingresa tu Gamer Tag (mínimo 3 caracteres).');
      return;
    }
    setError('');
    onComplete({
      gamerTag: trimmed,
      codUid: codUid.trim(),
      role,
      avatarUrl,
    });
  };

  return (
    <div className="min-h-dvh bg-[#0B0D10] text-[#F1F3F5] flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3.5 mb-4">
            <CodLinkLogo size="lg" shape="rounded" />
            <div>
              <span className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] block leading-none">
                COD LINK
              </span>
              <span className="mt-1 inline-block text-xs font-medium text-[#E2A43B]">
                Comunidad táctica · COD: Mobile
              </span>
            </div>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F3F5] text-balance">
            Configura tu perfil de operador
          </h1>
          <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
            Este registro inicial se guarda una sola vez. Al terminar entrarás directo al feed de la comunidad y a tu Refugio.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#14171C] border border-[#242932] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          {/* Selección de avatar */}
          <div>
            <label className="block text-sm font-medium text-[#E5E7EB] mb-2.5">
              Aspecto inicial de operador
            </label>
            <div className="grid grid-cols-2 gap-3">
              {OPERATOR_AVATAR_PRESETS.map((preset) => {
                const selected = avatarUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    className={`min-h-[44px] flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[#1D222A] border-[#E2A43B] text-[#F1F3F5]'
                        : 'bg-[#0F1216] border-[#242932] text-[#9CA3AF] hover:border-[#374151]'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#1F242D]"
                    />
                    <span className="text-xs font-semibold leading-tight">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gamer Tag */}
          <div>
            <label
              htmlFor="gamer-tag"
              className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
            >
              Gamer Tag en COD: Mobile
            </label>
            <input
              id="gamer-tag"
              type="text"
              value={gamerTag}
              onChange={(e) => setGamerTag(e.target.value)}
              placeholder="Ej. Shadow_LATAM"
              maxLength={24}
              autoComplete="username"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
            />
          </div>

          {/* UID opcional */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="cod-uid"
                className="text-sm font-medium text-[#E5E7EB]"
              >
                UID de jugador
              </label>
              <span className="text-xs text-[#6B7280]">Opcional</span>
            </div>
            <input
              id="cod-uid"
              type="text"
              inputMode="numeric"
              value={codUid}
              onChange={(e) => setCodUid(e.target.value)}
              placeholder="Ej. 6842-9910-4412"
              maxLength={22}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
            />
          </div>

          {/* Rol principal */}
          <div>
            <label className="block text-sm font-medium text-[#E5E7EB] mb-2">
              Rol principal
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ROLES.map((item) => {
                const active = role === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setRole(item.value)}
                    title={item.hint}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                        : 'bg-[#0F1216] border-[#262C36] text-[#D1D5DB] hover:border-[#3A4252]'
                    }`}
                  >
                    {item.value}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#9CA3AF]">
              {ROLES.find((r) => r.value === role)?.hint}
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            <span>Crear perfil y entrar</span>
          </button>

          <div className="pt-2 border-t border-[#20252E] flex items-center gap-2 text-xs text-[#6B7280]">
            <Shield className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
            <span>
              Registro de operador estándar. Puedes adquirir Link Coins o VIP ($5) dentro de la comunidad.
            </span>
          </div>
        </form>
      </div>
    </div>
  );
};
