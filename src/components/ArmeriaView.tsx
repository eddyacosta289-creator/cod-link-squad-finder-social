import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  ImagePlus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankById } from '../data/ranks';
import { uploadArmoryImageMedia } from '../services/mediaStorageService';
import { scrollToTopInstant } from '../utils/scroll';
import { FOUNDER_BADGE_LABEL } from '../services/sessionService';
import {
  ArmeriaLoadout,
  FeedComment,
  FeedPost,
  OtherPlayerProfile,
  ReactionType,
  ShareChannel,
  UserProfile,
} from '../types/codlink';
import {
  PostInteractionsBar,
  PostShareContext,
} from './PostInteractionsBar';
import { RankEmblem } from './RankEmblem';
import { TacticalEmojiInputPicker } from './TacticalEmojiInputPicker';

export interface PostInteractionSnapshot {
  reactions: FeedPost['reactions'];
  userReactions: ReactionType[];
  sharesCount: number;
  comments: FeedComment[];
}

interface ArmeriaViewProps {
  profile: UserProfile;
  loadouts: ArmeriaLoadout[];
  feedPosts?: FeedPost[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  onPublishLoadout: (input: {
    classTitle: string;
    weaponName: string;
    weaponClass: string;
    playstyleRole: string;
    mode: 'MJ' | 'BR';
    gunsmithCode: string;
    attachments: string[];
    tacticalNote: string;
    imageUrl: string;
    shareToFeed?: boolean;
  }) => void;
  onToggleReaction?: (
    postId: string,
    reaction: ReactionType,
    targetAuthorId?: string
  ) => void;
  onAddComment?: (
    postId: string,
    text: string,
    targetAuthorId?: string
  ) => void;
  onSharePost?: (channel: ShareChannel, context: PostShareContext) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
}

type ArmeriaFilter = 'Todas' | 'MJ' | 'BR' | 'Mis Clases';

const WEAPON_CLASSES = [
  'Fusil de asalto',
  'Subfusil',
  'Francotirador',
  'Ametralladora ligera',
  'Escopeta',
  'Tirador',
];

const PLAYSTYLE_ROLES = [
  'Rusher agresivo',
  'Soporte media-larga distancia',
  'Sniper de línea / Pick',
  'Control de objetivo / Anchor',
  'IGL / Rotación táctica',
];

const ATTACHMENT_SLOTS = [
  { label: '1. Boca / Cañón', placeholder: 'Ej. Silenciador táctico' },
  { label: '2. Cañón / Mira', placeholder: 'Ej. Cañón ligero o Mira punto rojo' },
  { label: '3. Culata / Láser', placeholder: 'Ej. Culata ágil o Láser táctico OWC' },
  { label: '4. Acople / Empuñadura', placeholder: 'Ej. Empuñadura frontal de operador' },
  { label: '5. Munición / Ventaja', placeholder: 'Ej. Cargador ampliado o Prestidigitación' },
];

interface ArmeriaExamplePreset {
  id: string;
  badge: string;
  classTitle: string;
  mode: 'MJ' | 'BR';
  weaponName: string;
  weaponClass: string;
  playstyleRole: string;
  attachments: [string, string, string, string, string];
  gunsmithCode: string;
  tacticalNote: string;
}

const ARMERIA_GUIDE_EXAMPLES: ArmeriaExamplePreset[] = [
  {
    id: 'bp50-mj',
    badge: 'Ejemplo 1 · MJ Ágil',
    classTitle: 'BP50 — Rusher Rápido MJ',
    mode: 'MJ',
    weaponName: 'BP50',
    weaponClass: 'Fusil de asalto',
    playstyleRole: 'Rusher agresivo',
    attachments: [
      'Silenciador táctico',
      'Cañón ligero',
      'Culata ágil',
      'Empuñadura frontal de operador',
      'Cargador ampliado',
    ],
    gunsmithCode: 'BP50-RUSH-MJ',
    tacticalNote:
      'Ideal para entrar rápido a objetivos y ganar duelos a corta/media distancia',
  },
  {
    id: 'ak117-br',
    badge: 'Ejemplo 2 · BR Asalto',
    classTitle: 'AK117 — Línea Media BR',
    mode: 'BR',
    weaponName: 'AK117',
    weaponClass: 'Fusil de asalto',
    playstyleRole: 'Soporte media-larga distancia',
    attachments: [
      'Silenciador monolítico',
      'Cañón extendido',
      'Mira holográfica o punto rojo',
      'Empuñadura frontal de Ranger',
      'Cargador ampliado',
    ],
    gunsmithCode: 'AK117-MED-BR',
    tacticalNote:
      'Excelente estabilidad para cubrir rotaciones de escuadra en campo abierto',
  },
  {
    id: 'dlq33-mj',
    badge: 'Ejemplo 3 · MJ Sniper',
    classTitle: 'DL Q33 — Precisión y Ángulo MJ',
    mode: 'MJ',
    weaponName: 'DL Q33',
    weaponClass: 'Francotirador',
    playstyleRole: 'Sniper de línea / Pick',
    attachments: [
      'Cañón ligero MIP',
      'Culata de combate YKM',
      'Láser táctico OWC',
      'Cinta de empuñadura punteada',
      'Prestidigitación',
    ],
    gunsmithCode: 'DLQ33-PICK-MJ',
    tacticalNote:
      'Apuntado rápido para tomar ángulos y rotar tras cada disparo',
  },
];

const DEFAULT_GUNSMITH_IMAGE = MEDIA_ASSETS.feedLoadoutSniper;

export const ArmeriaView: React.FC<ArmeriaViewProps> = ({
  profile,
  loadouts,
  feedPosts = [],
  extraPlayersById = {},
  extraInteractionsById = {},
  onPublishLoadout,
  onToggleReaction,
  onAddComment,
  onSharePost,
  onVisitPlayer,
}) => {
  const [armeriaTab, setArmeriaTab] = useState<'publicaciones' | 'buscar' | 'mis_clases'>('publicaciones');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ArmeriaFilter>('Todas');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedGuideIdx, setSelectedGuideIdx] = useState(0);

  const switchArmeriaTab = (next: 'publicaciones' | 'buscar' | 'mis_clases') => {
    setArmeriaTab(next);
    if (next === 'mis_clases') {
      setFilter('Mis Clases');
    } else if (filter === 'Mis Clases' && next === 'publicaciones') {
      setFilter('Todas');
    }
    scrollToTopInstant();
  };

  // Estado del formulario "+ Publicar Clase"
  const [classTitle, setClassTitle] = useState('');
  const [weaponName, setWeaponName] = useState('');
  const [weaponClass, setWeaponClass] = useState(WEAPON_CLASSES[0]);
  const [playstyleRole, setPlaystyleRole] = useState(PLAYSTYLE_ROLES[0]);
  const [mode, setMode] = useState<'MJ' | 'BR'>('MJ');
  const [gunsmithCode, setGunsmithCode] = useState('');
  const [attachments, setAttachments] = useState<string[]>(['', '', '', '', '']);
  const [tacticalNote, setTacticalNote] = useState('');
  const tacticalNoteRef = useRef<HTMLInputElement | null>(null);
  const tacticalNoteSelectionRef = useRef<{
    start: number;
    end: number;
  } | null>(null);
  const [imageUrl, setImageUrl] = useState<string>(DEFAULT_GUNSMITH_IMAGE);
  const [imageUploading, setImageUploading] = useState(false);
  const [shareToFeed, setShareToFeed] = useState(true);
  const [formError, setFormError] = useState('');
  const [publishBanner, setPublishBanner] = useState('');

  const activeGuide = ARMERIA_GUIDE_EXAMPLES[selectedGuideIdx] ?? ARMERIA_GUIDE_EXAMPLES[0];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleLoadouts = loadouts.filter((item) => {
    if (armeriaTab === 'mis_clases') {
      return item.authorId === profile.id;
    }
    const modeOk =
      filter === 'Todas'
        ? true
        : filter === 'MJ'
        ? item.mode === 'MJ'
        : filter === 'BR'
        ? item.mode === 'BR'
        : item.authorId === profile.id;
    if (!modeOk) return false;
    if (!normalizedQuery) return true;
    const hay = `${item.weaponName} ${item.weaponClass} ${item.classTitle ?? ''} ${item.playstyleRole ?? ''} ${item.authorName} ${item.gunsmithCode ?? ''}`.toLowerCase();
    return hay.includes(normalizedQuery);
  });
  const mySavedCount = loadouts.filter((i) => i.authorId === profile.id).length;

  const handleCopyCode = (id: string, code: string) => {
    if (!code.trim()) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const handleAttachmentChange = (index: number, value: string) => {
    setAttachments((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  const applyGuidePreset = (preset: ArmeriaExamplePreset) => {
    setClassTitle(preset.classTitle);
    setMode(preset.mode);
    setWeaponName(preset.weaponName);
    setWeaponClass(preset.weaponClass);
    setPlaystyleRole(preset.playstyleRole);
    setAttachments([...preset.attachments]);
    setGunsmithCode(preset.gunsmithCode);
    setTacticalNote(preset.tacticalNote);
    setFormError('');
    setFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setImageUploading(true);
    try {
      const publicUrl = await uploadArmoryImageMedia(file);
      setImageUrl(publicUrl);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir la captura a Supabase Storage.'
      );
    } finally {
      setImageUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = classTitle.trim();
    const cleanWeapon = weaponName.trim();
    const cleanRole = playstyleRole.trim() || PLAYSTYLE_ROLES[0];
    const cleanCode = gunsmithCode.trim().toUpperCase();
    const cleanAttachments = attachments
      .map((a) => a.trim())
      .filter((a) => a.length > 0);

    if (cleanTitle.length < 3) {
      setFormError(
        'Escribe el título de la clase (ej. BP50 — Rusher Rápido MJ).'
      );
      return;
    }
    if (cleanWeapon.length < 2) {
      setFormError('Escribe el nombre del arma (ej. BP50, AK117, DL Q33).');
      return;
    }
    if (cleanAttachments.length === 0) {
      setFormError('Agrega al menos 1 accesorio clave para la clase.');
      return;
    }

    setFormError('');
    onPublishLoadout({
      classTitle: cleanTitle,
      weaponName: cleanWeapon,
      weaponClass,
      playstyleRole: cleanRole,
      mode,
      gunsmithCode: cleanCode,
      attachments: cleanAttachments.slice(0, 5),
      tacticalNote:
        tacticalNote.trim() ||
        `${cleanRole} optimizado para ${
          mode === 'MJ' ? 'Multijugador (MJ)' : 'Battle Royale (BR)'
        }.`,
      imageUrl: imageUrl || DEFAULT_GUNSMITH_IMAGE,
      shareToFeed,
    });

    const wasSharedToFeed = shareToFeed;
    setClassTitle('');
    setWeaponName('');
    setPlaystyleRole(PLAYSTYLE_ROLES[0]);
    setGunsmithCode('');
    setAttachments(['', '', '', '', '']);
    setTacticalNote('');
    setImageUrl(DEFAULT_GUNSMITH_IMAGE);
    setShareToFeed(true);
    setFormOpen(false);
    setFilter('Todas');
    setPublishBanner(
      wasSharedToFeed
        ? 'Clase publicada en Armería Meta y compartida en el Feed Táctico.'
        : 'Clase guardada en tu Armería Meta.'
    );
    setTimeout(() => setPublishBanner(''), 3500);
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Cabecera Armería y Botón + Publicar Clase */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#60A5FA]">
              <Crosshair className="w-4 h-4" aria-hidden="true" />
              <span>Armería Meta · Clases y Configuraciones</span>
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
              Armería Meta
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              Publica tus clases con rol, 5 accesorios, nota táctica y captura; usa los ejemplos guía para rellenar en segundos.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
              formOpen
                ? 'bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/60 text-[#FECACA]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {formOpen ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Cancelar</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>+ Publicar Clase</span>
              </>
            )}
          </button>
        </div>

        {/* Sub-pestañas superiores claras de Armería Meta */}
        <div
          role="tablist"
          aria-label="Secciones de Armería Meta"
          className="sticky top-[54px] z-20 flex items-center gap-1 p-1 rounded-xl bg-[#0D1014]/95 backdrop-blur-md border border-[#222731] overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'buscar', label: 'Buscar / Filtros' },
              { id: 'publicaciones', label: `Publicaciones / Capturas (${loadouts.length})` },
              { id: 'mis_clases', label: `Mis Clases (${mySavedCount})` },
            ] as { id: 'publicaciones' | 'buscar' | 'mis_clases'; label: string }[]
          ).map((tab) => {
            const active = armeriaTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchArmeriaTab(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex-1 cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#161B23]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Bloque de búsqueda y filtros (visible en Buscar / Filtros) */}
        {armeriaTab === 'buscar' && (
          <div className="space-y-3 pt-1">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por arma, categoría, rol, código o creador..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0D1014] border border-[#2A313E] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0D1014] border border-[#222731] max-w-full">
              {(
                [
                  { id: 'Todas', label: 'Todas' },
                  { id: 'MJ', label: 'Multijugador (MJ)' },
                  { id: 'BR', label: 'Battle Royale (BR)' },
                  { id: 'Mis Clases', label: 'Mis Clases' },
                ] as { id: ArmeriaFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFilter(item.id);
                    scrollToTopInstant();
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === item.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#9CA3AF]">
              Mostrando <strong className="text-[#F1F3F5] font-mono-tabular">{visibleLoadouts.length}</strong> clase(s) coincidentes.
            </p>
          </div>
        )}
      </section>

      {publishBanner && (
        <div className="p-3.5 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-[#34D399]" />
          <span>{publishBanner}</span>
        </div>
      )}

      {/* Formulario "+ Publicar Clase" con Tarjeta de Ejemplos Guía */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#14171C] border border-[#E2A43B]/40 rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                Publicar clase en Armería Meta
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Completa los campos o carga uno de los 3 ejemplos guía de abajo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Cerrar formulario de clase"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1D222B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tarjeta "Ejemplo de cómo rellenar" con 3 ejemplos completos */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#0D1117] border border-[#3B82F6]/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#93C5FD]">
                <BookOpen className="w-4 h-4 text-[#60A5FA]" aria-hidden="true" />
                <span>Ejemplo de cómo rellenar (3 clases guía)</span>
              </span>
              <button
                type="button"
                onClick={() => applyGuidePreset(activeGuide)}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rellenar con ejemplo</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ARMERIA_GUIDE_EXAMPLES.map((ex, idx) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedGuideIdx(idx)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    selectedGuideIdx === idx
                      ? 'bg-[#1D2B44] border-[#60A5FA] text-[#F1F3F5]'
                      : 'bg-[#12161D] border-[#242B37] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {ex.badge}
                </button>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[#12161E] border border-[#222936] text-xs space-y-1.5 text-[#D1D5DB]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 text-[#FBBF24] font-bold text-[11px]">
                  {activeGuide.mode}
                </span>
                <span className="font-bold text-[#F1F3F5]">
                  {activeGuide.classTitle}
                </span>
              </div>
              <p>
                <strong className="text-[#9CA3AF]">Arma / Categoría:</strong>{' '}
                {activeGuide.weaponName} ({activeGuide.weaponClass}) ·{' '}
                <strong className="text-[#9CA3AF]">Rol:</strong>{' '}
                {activeGuide.playstyleRole}
              </p>
              <p className="leading-relaxed">
                <strong className="text-[#9CA3AF]">5 Accesorios:</strong>{' '}
                {activeGuide.attachments.join(', ')}
              </p>
              <p>
                <strong className="text-[#9CA3AF]">Nota táctica:</strong>{' '}
                {activeGuide.tacticalNote}
              </p>
            </div>
          </div>

          {/* Título de la clase */}
          <div>
            <label
              htmlFor="armeria-title"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Título de la clase
            </label>
            <input
              id="armeria-title"
              type="text"
              value={classTitle}
              onChange={(e) => setClassTitle(e.target.value)}
              placeholder="Ej. BP50 — Rusher Rápido MJ"
              maxLength={64}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          {/* Modo de juego + Arma + Categoría */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Modo de juego
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'MJ', label: 'MJ' },
                    { value: 'BR', label: 'BR' },
                  ] as { value: 'MJ' | 'BR'; label: string }[]
                ).map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMode(m.value)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      mode === m.value
                        ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                        : 'bg-[#0B0D10] border-[#252B35] text-[#D1D5DB] hover:border-[#3A4352]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="armeria-weapon"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Arma
              </label>
              <input
                id="armeria-weapon"
                type="text"
                value={weaponName}
                onChange={(e) => setWeaponName(e.target.value)}
                placeholder="Ej. BP50, AK117, DL Q33"
                maxLength={36}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>

            <div>
              <label
                htmlFor="armeria-class"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Categoría
              </label>
              <select
                id="armeria-class"
                value={weaponClass}
                onChange={(e) => setWeaponClass(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              >
                {WEAPON_CLASSES.map((wc) => (
                  <option key={wc} value={wc}>
                    {wc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Rol / Estilo de juego + Código opcional */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="armeria-role"
                className="block text-xs font-medium text-[#D1D5DB]"
              >
                Rol / Estilo de juego
              </label>
              <input
                id="armeria-role"
                type="text"
                value={playstyleRole}
                onChange={(e) => setPlaystyleRole(e.target.value)}
                placeholder="Ej. Rusher agresivo, Soporte media-larga distancia"
                maxLength={48}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
              <div className="flex flex-wrap gap-1">
                {PLAYSTYLE_ROLES.slice(0, 4).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPlaystyleRole(r)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium border cursor-pointer transition-colors ${
                      playstyleRole === r
                        ? 'bg-[#E2A43B]/20 border-[#E2A43B] text-[#FBBF24]'
                        : 'bg-[#0B0D10] border-[#252B35] text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="armeria-code"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Código de armería (opcional)
              </label>
              <input
                id="armeria-code"
                type="text"
                value={gunsmithCode}
                onChange={(e) => setGunsmithCode(e.target.value)}
                placeholder="Opcional · Ej. BP50-1A2B3C4D"
                maxLength={28}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
              <p className="mt-1 text-[11px] text-[#8B93A1]">
                Si no tienes código exportado a la mano, puedes dejarlo vacío.
              </p>
            </div>
          </div>

          {/* Lista de los 5 accesorios */}
          <div>
            <p className="text-xs font-medium text-[#D1D5DB] mb-2">
              Los 5 accesorios (boca/cañón, mira/culata, acople/empuñadura, munición/ventaja)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ATTACHMENT_SLOTS.map((slot, index) => (
                <div key={slot.label} className="space-y-1">
                  <span className="block text-[11px] font-medium text-[#9CA3AF]">
                    {slot.label}
                  </span>
                  <input
                    type="text"
                    value={attachments[index] ?? ''}
                    onChange={(e) => handleAttachmentChange(index, e.target.value)}
                    placeholder={slot.placeholder}
                    maxLength={48}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Nota táctica corta */}
          <div>
            <label
              htmlFor="armeria-note"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Nota táctica corta
            </label>
            <div className="flex items-center gap-1.5">
              <input
                ref={tacticalNoteRef}
                id="armeria-note"
                type="text"
                value={tacticalNote}
                onChange={(e) => setTacticalNote(e.target.value)}
                onSelect={(e) => {
                  const el = e.currentTarget;
                  tacticalNoteSelectionRef.current = {
                    start: el.selectionStart ?? el.value.length,
                    end: el.selectionEnd ?? el.value.length,
                  };
                }}
                onKeyUp={(e) => {
                  const el = e.currentTarget;
                  tacticalNoteSelectionRef.current = {
                    start: el.selectionStart ?? el.value.length,
                    end: el.selectionEnd ?? el.value.length,
                  };
                }}
                placeholder="Ej. Ideal para entrar rápido a objetivos y ganar duelos a corta/media distancia"
                maxLength={140}
                className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
              <TacticalEmojiInputPicker
                inputRef={tacticalNoteRef}
                selectionRef={tacticalNoteSelectionRef}
                value={tacticalNote}
                onChange={setTacticalNote}
                preferDirection="up"
                ariaLabel="Insertar ícono táctico en nota de arma"
              />
            </div>
          </div>

          {/* Subida de imagen / captura de pantalla */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#D1D5DB]">
                Captura de pantalla de la clase
              </span>
              <label
                className={`min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0D1014] hover:bg-[#191E26] border border-[#252B35] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-2 ${
                  imageUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <ImagePlus className="w-4 h-4 text-[#E2A43B]" />
                <span>{imageUploading ? 'Subiendo captura...' : 'Subir captura'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={imageUploading}
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            </div>

            {imageUrl && (
              <div className="relative rounded-xl overflow-hidden border border-[#252B35] bg-[#0B0D10]">
                <img
                  src={imageUrl}
                  alt="Vista previa de clase"
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover"
                />
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#0B0D10] border border-[#252B35] cursor-pointer">
            <input
              type="checkbox"
              checked={shareToFeed}
              onChange={(e) => setShareToFeed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#E2A43B] cursor-pointer"
            />
            <span className="text-xs text-[#D1D5DB] leading-relaxed">
              <strong className="text-[#F1F3F5]">
                Compartir en el Feed Táctico
              </strong>{' '}
              · Publica automáticamente esta clase en Inicio para recibir reacciones y comentarios.
            </span>
          </label>

          {formError && (
            <p
              role="alert"
              className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
            >
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F27] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={imageUploading}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-semibold cursor-pointer transition-colors"
            >
              {imageUploading ? 'Subiendo...' : 'Publicar clase'}
            </button>
          </div>
        </form>
      )}

      {/* Listado de tarjetas de Armería */}
      {visibleLoadouts.length === 0 ? (
        <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="text-center">
            <Crosshair className="w-8 h-8 text-[#4B5563] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#F1F3F5]">
              No hay clases en esta vista todavía
            </p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Publica tu primera clase o prueba al instante con uno de los 3 ejemplos guía de Armería Meta:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ARMERIA_GUIDE_EXAMPLES.map((ex) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 text-[#FBBF24] text-[10px] font-bold">
                      {ex.mode}
                    </span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {ex.weaponClass}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#F1F3F5]">
                    {ex.classTitle}
                  </p>
                  <p className="text-[11px] font-medium text-[#60A5FA]">
                    Rol: {ex.playstyleRole}
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                    {ex.attachments.join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applyGuidePreset(ex)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Usar ejemplo</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleLoadouts.map((loadout) => {
            const isMine = loadout.authorId === profile.id;
            const rank = getRankById(
              isMine ? profile.equippedRankId : loadout.authorRankId
            );
            const authorName = isMine ? profile.gamerTag : loadout.authorName;
            const authorProfile = !isMine
              ? extraPlayersById[loadout.authorId]
              : undefined;
            const isCopied = copiedId === loadout.id;
            const hasCode = Boolean(loadout.gunsmithCode?.trim());

            return (
              <article
                key={loadout.id}
                className="bg-[#14171C] border border-[#232832] rounded-2xl overflow-hidden"
              >
                <div className="relative h-44 sm:h-48 bg-[#0B0D10]">
                  <img
                    src={loadout.imageUrl}
                    alt={loadout.classTitle || loadout.weaponName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14171C] via-[#0B0D10]/55 to-transparent" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0B0D10]/85 border border-[#E2A43B]/40 text-xs font-bold text-[#E2A43B]">
                        {loadout.mode}
                      </span>
                      {loadout.playstyleRole && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#0B0D10]/85 border border-[#3B82F6]/45 text-xs font-semibold text-[#93C5FD]">
                          {loadout.playstyleRole}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-[#E5E7EB] bg-[#0B0D10]/80 px-2.5 py-1 rounded-lg">
                      {loadout.weaponName} · {loadout.weaponClass}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-4 right-4">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] truncate">
                      {loadout.classTitle || loadout.weaponName}
                    </h2>
                    <p className="text-xs text-[#D1D5DB] line-clamp-2">
                      {loadout.tacticalNote}
                    </p>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {/* Accesorios en etiquetas compactas */}
                  <div>
                    <p className="text-xs font-semibold text-[#9CA3AF] mb-2">
                      Accesorios ({loadout.attachments.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {loadout.attachments.map((att, idx) => (
                        <span
                          key={`${att}-${idx}`}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F1216] border border-[#222731] text-xs text-[#E5E7EB] inline-flex items-center gap-1.5"
                        >
                          <span className="font-mono-tabular text-[#E2A43B] font-semibold">
                            0{idx + 1}
                          </span>
                          <span>{att}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Código de armería (si fue proporcionado) */}
                  {hasCode ? (
                    <div className="p-3 rounded-xl bg-[#0D1014] border border-[#252B36] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#8B93A1]">
                          Código de armería
                        </p>
                        <p className="text-sm font-mono-tabular font-semibold text-[#F1F3F5] truncate">
                          {loadout.gunsmithCode}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(loadout.id, loadout.gunsmithCode)
                        }
                        className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                          isCopied
                            ? 'bg-[#172C22] border border-[#2D6249] text-[#6EE7B7]'
                            : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-4 h-4" aria-hidden="true" />
                            <span>¡Código copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" aria-hidden="true" />
                            <span>Copiar código</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-[#0D1014] border border-[#222731] text-[11px] text-[#8B93A1]">
                      Código de armería: opcional (no adjunto)
                    </div>
                  )}

                  {/* Autor + Visitar perfil */}
                  <div className="pt-2 border-t border-[#1F242D] flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
                      <span>Autor:</span>
                      <span className="font-semibold text-[#F1F3F5]">
                        {authorName}
                      </span>
                      <RankEmblem rank={rank} size="xs" />
                      {(isMine
                        ? Boolean(profile.isFounder)
                        : Boolean(
                            loadout.authorIsFounder || authorProfile?.isFounder
                          )) && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                          <Award className="w-2.5 h-2.5" aria-hidden="true" />
                          {FOUNDER_BADGE_LABEL}
                        </span>
                      )}
                    </div>

                    {authorProfile && (
                      <button
                        type="button"
                        onClick={() => onVisitPlayer(authorProfile)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A1F27] hover:bg-[#232A35] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Visitar perfil</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Barra completa de reacciones, comentarios y compartir */}
                {(() => {
                  const linkedPost = feedPosts.find(
                    (fp) =>
                      fp.id === loadout.id ||
                      (fp.category === 'Armería' &&
                        fp.authorId === loadout.authorId &&
                        ((loadout.gunsmithCode &&
                          fp.armeriaMeta?.gunsmithCode?.toUpperCase() ===
                            loadout.gunsmithCode.toUpperCase()) ||
                          (fp.armeriaMeta?.weaponName === loadout.weaponName &&
                            fp.armeriaMeta?.mode === loadout.mode)))
                  );
                  const targetPostId = linkedPost?.id ?? loadout.id;
                  const fallbackState = extraInteractionsById[targetPostId];
                  const reactions = linkedPost?.reactions ??
                    fallbackState?.reactions ?? {
                      like: 0,
                      dislike: 0,
                      fire: 0,
                      heart: 0,
                    };
                  const userReactions =
                    linkedPost?.userReactions ??
                    fallbackState?.userReactions ??
                    [];
                  const sharesCount =
                    linkedPost?.sharesCount ?? fallbackState?.sharesCount ?? 0;
                  const comments =
                    linkedPost?.comments ?? fallbackState?.comments ?? [];

                  return (
                    <PostInteractionsBar
                      postId={targetPostId}
                      profile={profile}
                      reactions={reactions}
                      userReactions={userReactions}
                      sharesCount={sharesCount}
                      comments={comments}
                      extraPlayersById={extraPlayersById}
                      shareContext={{
                        postId: targetPostId,
                        authorId: loadout.authorId,
                        authorName,
                        title: `Armería ${loadout.mode}: ${
                          loadout.classTitle || loadout.weaponName
                        }`,
                        text: loadout.tacticalNote,
                        gunsmithCode: loadout.gunsmithCode || undefined,
                        weaponName: loadout.weaponName,
                      }}
                      onToggleReaction={(pid, reaction) =>
                        onToggleReaction?.(pid, reaction, loadout.authorId)
                      }
                      onAddComment={(pid, text) =>
                        onAddComment?.(pid, text, loadout.authorId)
                      }
                      onShare={(channel, ctx) => onSharePost?.(channel, ctx)}
                    />
                  );
                })()}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
