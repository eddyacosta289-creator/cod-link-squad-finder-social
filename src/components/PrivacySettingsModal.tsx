import React, { useState } from 'react';
import { CheckCircle2, Globe, Lock, Shield, X } from 'lucide-react';
import {
  ContactPrivacyMode,
  PrivacyLevel,
  PrivacySettings,
} from '../types/codlink';

interface PrivacySettingsModalProps {
  privacy: PrivacySettings;
  onSavePrivacy: (next: PrivacySettings) => void;
  onClose: () => void;
}

const PRIVACY_OPTIONS: { value: PrivacyLevel; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'amigos', label: 'Solo amigos' },
  { value: 'solo_yo', label: 'Solo yo' },
];

type PrivacyLevelSectionKey = 'badges' | 'rank' | 'friends' | 'wall' | 'gifts';

const PRIVACY_SECTIONS: {
  key: PrivacyLevelSectionKey;
  title: string;
  description: string;
}[] = [
  {
    key: 'badges',
    title: 'Insignias',
    description: 'Vitrina de insignias y logros desbloqueados.',
  },
  {
    key: 'rank',
    title: 'Rango',
    description: 'Rango actual equipado y puntos competitivos.',
  },
  {
    key: 'friends',
    title: 'Amistades',
    description: 'Lista de amigos agregados en COD LINK.',
  },
  {
    key: 'wall',
    title: 'Muro / Publicaciones',
    description: 'Tus publicaciones y victorias visibles en tu perfil.',
  },
  {
    key: 'gifts',
    title: 'Vitrina de regalos',
    description: 'Regalos virtuales recibidos y exhibidos.',
  },
];

export const PrivacySettingsModal: React.FC<PrivacySettingsModalProps> = ({
  privacy,
  onSavePrivacy,
  onClose,
}) => {
  const [draft, setDraft] = useState<PrivacySettings>(privacy);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleChange = (key: PrivacyLevelSectionKey, value: PrivacyLevel) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    onSavePrivacy(next);
    setSavedFeedback(true);
  };

  const handleContactModeChange = (mode: ContactPrivacyMode) => {
    const next = { ...draft, contactMode: mode };
    setDraft(next);
    onSavePrivacy(next);
    setSavedFeedback(true);
  };

  const handleToggleShowCodUidPublic = () => {
    const next = {
      ...draft,
      showCodUidPublic: !(draft.showCodUidPublic === true),
    };
    setDraft(next);
    onSavePrivacy(next);
    setSavedFeedback(true);
  };

  const activeContactMode: ContactPrivacyMode =
    draft.contactMode === 'privado' ? 'privado' : 'publico';
  const showCodUidPublic = draft.showCodUidPublic === true;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
        <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Control de Refugio</span>
            </div>
            <h2
              id="privacy-modal-title"
              className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
            >
              Configuración de Privacidad
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              Decide quién puede ver cada apartado cuando visiten tu perfil.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de privacidad"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedFeedback && (
          <div className="mt-4 p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34D399]" />
            <span>Privacidad actualizada y guardada en tu sesión.</span>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#E2A43B]/35 space-y-2.5">
            <div>
              <p className="text-sm font-semibold text-[#F1F3F5]">
                Contacto con otros jugadores
              </p>
              <p className="text-xs text-[#8B93A1]">
                Define si otros jugadores pueden enviarte solicitudes/mensajes directos o mantener tu contacto oculto.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0D10] border border-[#1E232C]">
              <button
                type="button"
                onClick={() => handleContactModeChange('publico')}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeContactMode === 'publico'
                    ? 'bg-[#E2A43B] text-[#0B0D10]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Público</span>
              </button>
              <button
                type="button"
                onClick={() => handleContactModeChange('privado')}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeContactMode === 'privado'
                    ? 'bg-[#E2A43B] text-[#0B0D10]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Privado</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p
                id="modal-toggle-show-cod-uid-label"
                className="text-sm font-semibold text-[#F1F3F5]"
              >
                Mostrar mi ID públicamente
              </p>
              <p className="text-xs text-[#8B93A1] mt-0.5 leading-snug">
                {showCodUidPublic
                  ? 'Visible en tu perfil público.'
                  : 'Oculto por defecto: otros verán "ID protegido (se comparte por privado al armar squad)".'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showCodUidPublic}
              aria-labelledby="modal-toggle-show-cod-uid-label"
              onClick={handleToggleShowCodUidPublic}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                showCodUidPublic
                  ? 'bg-[#E2A43B] border-[#E2A43B]'
                  : 'bg-[#1D222B] border-[#323A49]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  showCodUidPublic
                    ? 'translate-x-6 bg-[#0B0D10]'
                    : 'translate-x-1 bg-[#9CA3AF]'
                }`}
              />
            </button>
          </div>

          {PRIVACY_SECTIONS.map((section) => {
            const currentVal = draft[section.key];
            return (
              <div
                key={section.key}
                className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] space-y-2.5"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F1F3F5]">
                    {section.title}
                  </p>
                  <p className="text-xs text-[#8B93A1]">
                    {section.description}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0B0D10] border border-[#1E232C]">
                  {PRIVACY_OPTIONS.map((opt) => {
                    const active = currentVal === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleChange(section.key, opt.value)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#E2A43B] text-[#0B0D10]'
                            : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 pt-4 border-t border-[#222731] flex items-center justify-between gap-3">
          <span className="text-xs text-[#8B93A1] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#E2A43B]" />
            Cambios aplicados al instante
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1E242E] hover:bg-[#272F3C] border border-[#323A49] text-xs font-semibold text-[#F1F3F5] cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
