import React, { useState } from 'react';
import { Crown, Shield, X } from 'lucide-react';
import { TACTICAL_SQUAD_SPECIALTIES } from '../services/tacticalSquadService';

interface CreateSquadModalProps {
  open: boolean;
  creating?: boolean;
  errorMessage?: string;
  onCreate: (input: {
    name: string;
    specialty: string;
    description?: string;
  }) => Promise<boolean>;
  onClose: () => void;
}

export const CreateSquadModal: React.FC<CreateSquadModalProps> = ({
  open,
  creating = false,
  errorMessage = '',
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState<string>(
    TACTICAL_SQUAD_SPECIALTIES[0]
  );
  const [customSpecialty, setCustomSpecialty] = useState('');
  const [description, setDescription] = useState('');
  const [localError, setLocalError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const cleanName = name.trim();
    const resolvedSpecialty =
      specialty === '__custom__'
        ? customSpecialty.trim() || 'Escuadra Táctica'
        : specialty;

    if (cleanName.length < 2) {
      setLocalError(
        'Ingresa un nombre para tu escuadra (mínimo 2 caracteres).'
      );
      return;
    }

    const ok = await onCreate({
      name: cleanName,
      specialty: resolvedSpecialty,
      description: description.trim() || undefined,
    });
    if (ok) {
      setName('');
      setCustomSpecialty('');
      setDescription('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-squad-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Escuadras Tácticas · Máx. 5 operadores</span>
            </div>
            <h2
              id="create-squad-modal-title"
              className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
            >
              Crear Escuadra
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Quedarás como Líder (1/5) y podrás reclutar hasta 4 amigos para chatear en tiempo real.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar creación de escuadra"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 overflow-y-auto space-y-4"
        >
          <div>
            <label
              htmlFor="tactical-squad-name"
              className="block text-xs font-semibold text-[#D1D5DB] mb-1.5"
            >
              Nombre de la escuadra
            </label>
            <input
              id="tactical-squad-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Alpha Snipers, Rush Leyenda, Escopetas BR..."
              maxLength={40}
              required
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
              Especialidad o rol táctico
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TACTICAL_SQUAD_SPECIALTIES.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => setSpecialty(spec)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    specialty === spec
                      ? 'bg-[#252B36] border-[#E2A43B] text-[#FBBF24]'
                      : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {spec}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSpecialty('__custom__')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  specialty === '__custom__'
                    ? 'bg-[#252B36] border-[#E2A43B] text-[#FBBF24]'
                    : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                Personalizada...
              </button>
            </div>

            {specialty === '__custom__' && (
              <input
                type="text"
                value={customSpecialty}
                onChange={(e) => setCustomSpecialty(e.target.value)}
                placeholder="Ej. Escuadra Quickscope, Dominio Pro..."
                maxLength={36}
                className="mt-2.5 w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="tactical-squad-desc"
              className="block text-xs font-semibold text-[#D1D5DB] mb-1.5"
            >
              Nota táctica (opcional)
            </label>
            <input
              id="tactical-squad-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Horario nocturno, micrófono activo en Ranked."
              maxLength={90}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#16191F] border border-[#E2A43B]/30 flex items-center gap-2.5 text-xs text-[#D1D5DB]">
            <Crown className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <span>
              Tu cuenta quedará registrada automáticamente como{' '}
              <strong className="text-[#FBBF24]">Líder</strong> (1 / 5 operadores).
            </span>
          </div>

          {(localError || errorMessage) && (
            <p
              role="alert"
              className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-xl px-3 py-2"
            >
              {localError || errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
            >
              {creating ? 'Creando...' : 'Crear Escuadra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
