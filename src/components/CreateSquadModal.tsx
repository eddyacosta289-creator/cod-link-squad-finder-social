import React, { useRef, useState } from 'react';
import {
  Crown,
  ImagePlus,
  Lock,
  Shield,
  Trash2,
  Unlock,
  Users,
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

const SLOT_OPTIONS: { value: number; label: string; hint: string }[] = [
  { value: 2, label: '2 cupos', hint: 'Dúo' },
  { value: 3, label: '3 cupos', hint: 'Trío' },
  { value: 4, label: '4 cupos', hint: 'Escuadra' },
  { value: 5, label: '5 cupos', hint: 'Completa' },
];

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
  const [maxMembers, setMaxMembers] = useState<number>(MAX_SQUAD_MEMBERS);
  const [joinMode, setJoinMode] = useState<SquadJoinMode>('abierta');
  const [specialty, setSpecialty] = useState<string>(
    TACTICAL_SQUAD_SPECIALTIES[0]
  );
  const [customSpecialty, setCustomSpecialty] = useState('');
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
      mode,
      maxMembers,
      joinMode,
      specialty: resolvedSpecialty,
      description: description.trim() || undefined,
      coverImageUrl: coverImageUrl || undefined,
      leaderName,
    });
    if (ok) {
      setName('');
      setMode(TACTICAL_SQUAD_MODES[0]);
      setMaxMembers(MAX_SQUAD_MEMBERS);
      setJoinMode('abierta');
      setCustomSpecialty('');
      setDescription('');
      setCoverImageUrl('');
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
              <span>Escuadras Tácticas · Hasta {maxMembers} operadores</span>
            </div>
            <h2
              id="create-squad-modal-title"
              className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
            >
              Crear Escuadra
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Quedarás como Líder (1/{maxMembers}) y otros jugadores podrán unirse si hay cupos disponibles.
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
          {/* Vista previa de encabezado con nombre grande y líder */}
          <div className="rounded-2xl bg-[#0D1016] border border-[#252B36] overflow-hidden">
            {coverImageUrl ? (
              <div className="relative h-32 w-full bg-[#090B0E]">
                <img
                  src={coverImageUrl}
                  alt="Portada de la escuadra"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1016] via-[#0D1016]/35 to-transparent" />
                <button
                  type="button"
                  onClick={() => setCoverImageUrl('')}
                  aria-label="Quitar portada"
                  className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/70 hover:bg-[#7F1D1D] text-white flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : null}
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-tight truncate">
                  {name.trim() || 'Nombre de tu Escuadra'}
                </p>
                <p className="text-[11px] text-[#E2A43B]">
                  {specialty === '__custom__'
                    ? customSpecialty.trim() || 'Escuadra Táctica'
                    : specialty}{' '}
                  · {mode} · máx. {maxMembers}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-xs font-bold text-[#FBBF24] shrink-0">
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Líder: {leaderName}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#191F29] hover:bg-[#222A38] border border-[#313A4B] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <span>
                {uploadingCover
                  ? 'Cargando portada...'
                  : coverImageUrl
                  ? 'Cambiar imagen / captura'
                  : 'Subir imagen o captura de portada'}
              </span>
            </button>
          </div>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Modo de juego
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TACTICAL_SQUAD_MODES.map((m) => {
                  const selected = mode === m;
                  const modeColor =
                    m === 'BR'
                      ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                      : m === 'MJ'
                      ? 'border-sky-400/70 bg-sky-500/15 text-sky-200'
                      : 'border-[#E2A43B] bg-[#252B36] text-[#FBBF24]';
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        selected
                          ? modeColor
                          : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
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
                Cantidad de cupos
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {SLOT_OPTIONS.map((opt) => {
                  const selected = maxMembers === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMaxMembers(opt.value)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#252B36] border-[#E2A43B] text-[#FBBF24]'
                          : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" aria-hidden="true" />
                        {opt.label}
                      </span>
                      <span className="text-[10px] opacity-80">{opt.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
              Acceso a la escuadra
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setJoinMode('abierta')}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  joinMode === 'abierta'
                    ? 'bg-emerald-500/15 border-emerald-400/70 text-[#F1F3F5]'
                    : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Unlock
                    className={`w-3.5 h-3.5 ${
                      joinMode === 'abierta' ? 'text-emerald-400' : 'text-[#8B93A1]'
                    }`}
                  />
                  <span>Entrada libre</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Cualquier jugador entra directo si hay cupo.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setJoinMode('solicitud')}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  joinMode === 'solicitud'
                    ? 'bg-[#E2A43B]/15 border-[#E2A43B] text-[#F1F3F5]'
                    : 'bg-[#0F1216] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Lock
                    className={`w-3.5 h-3.5 ${
                      joinMode === 'solicitud' ? 'text-[#FBBF24]' : 'text-[#8B93A1]'
                    }`}
                  />
                  <span>Con aprobación</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Los jugadores piden solicitud y tú decides si entran.
                </p>
              </button>
            </div>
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
              <strong className="text-[#FBBF24]">Líder</strong> (1 / {maxMembers} cupos · Modo {mode}).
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
