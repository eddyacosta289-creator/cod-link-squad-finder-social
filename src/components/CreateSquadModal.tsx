import React, { useRef, useState } from 'react';
import {
  Crown,
  ImagePlus,
  Lock,
  Shield,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { uploadSquadCoverMedia } from '../services/mediaStorageService';
import {
  MAX_SQUAD_MEMBERS,
  TACTICAL_SQUAD_MODES,
  TACTICAL_SQUAD_SPECIALTIES,
} from '../services/tacticalSquadService';
import { SquadJoinMode } from '../types/codlink';

interface CreateSquadModalProps {
  open: boolean;
  creating?: boolean;
  errorMessage?: string;
  leaderName?: string;
  onCreate: (input: {
    name: string;
    mode: string;
    maxMembers: number;
    joinMode: SquadJoinMode;
    specialty: string;
    description?: string;
    coverImageUrl?: string;
    leaderName?: string;
  }) => Promise<boolean>;
  onClose: () => void;
}

export const CreateSquadModal: React.FC<CreateSquadModalProps> = ({
  open,
  creating = false,
  errorMessage = '',
  leaderName = 'Operador',
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<string>(TACTICAL_SQUAD_MODES[0]);
  const [role, setRole] = useState<string>(TACTICAL_SQUAD_SPECIALTIES[0]);
  const [joinMode, setJoinMode] = useState<SquadJoinMode>('abierta');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState<string>('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [localError, setLocalError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleCoverFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError('');
    setUploadingCover(true);
    try {
      const res = await uploadSquadCoverMedia(file);
      setCoverImageUrl(res.url);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de portada.'
      );
    } finally {
      setUploadingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resetAndClose = () => {
    if (creating) return;
    setLocalError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const cleanName = name.trim();

    if (cleanName.length < 2) {
      setLocalError(
        'Ingresa un nombre para la escuadra (mínimo 2 caracteres).'
      );
      return;
    }

    const ok = await onCreate({
      name: cleanName,
      mode,
      maxMembers: MAX_SQUAD_MEMBERS,
      joinMode,
      specialty: role,
      description: description.trim() || undefined,
      coverImageUrl: coverImageUrl || undefined,
      leaderName,
    });
    if (ok) {
      setName('');
      setMode(TACTICAL_SQUAD_MODES[0]);
      setRole(TACTICAL_SQUAD_SPECIALTIES[0]);
      setJoinMode('abierta');
      setDescription('');
      setCoverImageUrl('');
      setLocalError('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-squad-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={resetAndClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#0D111A] border-t sm:border border-[#F5C451]/40 hud-brackets rounded-t-2xl sm:rounded-xl max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-[#243044] flex items-start justify-between gap-3 bg-[#131822]">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00E5FF]">
              <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Escuadras Tácticas · 5 cupos</span>
            </div>
            <h2
              id="create-squad-modal-title"
              className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]"
            >
              Crear Escuadra
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Cerrar creación de escuadra"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 overflow-y-auto space-y-4"
        >
          {/* Vista previa compacta con portada opcional */}
          {coverImageUrl && (
            <div className="relative h-28 w-full rounded-xl overflow-hidden border border-[#252B36] bg-[#090B0E]">
              <img
                src={coverImageUrl}
                alt="Portada de la escuadra"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D1016]/90 via-transparent to-transparent" />
              <button
                type="button"
                onClick={() => setCoverImageUrl('')}
                aria-label="Quitar portada"
                className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/75 hover:bg-[#7F1D1D] text-white flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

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
              placeholder="Ej. Lobos Alpha, Snipers BR, Rush Leyenda..."
              maxLength={40}
              required
              autoFocus
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#283040] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Modo
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {TACTICAL_SQUAD_MODES.map((m) => {
                  const selected = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`min-h-[38px] px-2.5 py-1 hud-bevel-sm text-xs font-bold border transition-colors cursor-pointer truncate ${
                        selected
                          ? 'bg-[#F5C451]/18 border-[#F5C451] text-[#F5C451]'
                          : 'bg-[#0A0D12] border-[#253042] text-[#8B96A9] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Rol / Clase principal
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {TACTICAL_SQUAD_SPECIALTIES.map((spec) => {
                  const selected = role === spec;
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setRole(spec)}
                      className={`min-h-[38px] px-2.5 py-1 hud-bevel-sm text-xs font-bold border transition-colors cursor-pointer truncate ${
                        selected
                          ? 'bg-[#00E5FF]/14 border-[#00E5FF]/80 text-[#67E8F9]'
                          : 'bg-[#0A0D12] border-[#253042] text-[#8B96A9] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {spec}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
              Acceso
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setJoinMode('abierta')}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  joinMode === 'abierta'
                    ? 'bg-emerald-500/15 border-emerald-400/70 text-[#F1F3F5]'
                    : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Unlock
                    className={`w-3.5 h-3.5 shrink-0 ${
                      joinMode === 'abierta' ? 'text-emerald-400' : 'text-[#8B93A1]'
                    }`}
                  />
                  <span>Entrada libre</span>
                </div>
                <p className="mt-0.5 text-[10.5px] text-[#9CA3AF]">
                  Se unen directo si hay cupos.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setJoinMode('solicitud')}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  joinMode === 'solicitud'
                    ? 'bg-[#E2A43B]/15 border-[#E2A43B] text-[#F1F3F5]'
                    : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Lock
                    className={`w-3.5 h-3.5 shrink-0 ${
                      joinMode === 'solicitud' ? 'text-[#FBBF24]' : 'text-[#8B93A1]'
                    }`}
                  />
                  <span>Con aprobación</span>
                </div>
                <p className="mt-0.5 text-[10.5px] text-[#9CA3AF]">
                  Tú apruebas cada ingreso.
                </p>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="tactical-squad-desc"
                className="text-xs font-semibold text-[#D1D5DB]"
              >
                Nota táctica opcional
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-semibold text-[#E2A43B] hover:text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {uploadingCover
                    ? 'Subiendo...'
                    : coverImageUrl
                    ? 'Cambiar portada'
                    : 'Portada opcional'}
                </span>
              </button>
            </div>
            <input
              id="tactical-squad-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Horario nocturno, micrófono activo en Ranked."
              maxLength={90}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#1A160D] border border-[#E2A43B]/40 flex items-center gap-2.5 text-xs text-[#FDE68A]">
            <Crown className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>
              Quedarás registrado como Líder (1/{MAX_SQUAD_MEMBERS} cupos) ·{' '}
              <strong className="text-[#F1F3F5]">{leaderName}</strong>
            </span>
          </div>

          {(localError || errorMessage) && (
            <p
              role="alert"
              className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/60 rounded-xl px-3 py-2"
            >
              {localError || errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#243044]">
            <button
              type="button"
              disabled={creating}
              onClick={resetAndClose}
              className="min-h-[42px] px-4 py-2 hud-bevel-btn bg-[#131822] hover:bg-[#1D2636] border border-[#2C384E] text-xs font-semibold text-[#D1D5DB] cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating}
              className="min-h-[42px] px-5 py-2 hud-bevel-btn bg-[#F5C451] hover:bg-[#E5B83B] disabled:opacity-50 text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {creating ? 'Guardando...' : 'Guardar Escuadra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
