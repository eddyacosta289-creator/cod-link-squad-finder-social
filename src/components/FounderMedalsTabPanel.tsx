import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Receipt,
  Upload,
  X,
} from 'lucide-react';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
  getEffectiveMedalPriceLc,
} from '../data/tacticalMedals';
import {
  BufferedReceiptFile,
  materializePaymentReceiptInMemory,
  uploadPaymentReceiptMedia,
} from '../services/mediaStorageService';
import { createPurchaseRequestInSupabase } from '../services/purchaseRequestsService';
import { isStrictFounderAccount } from '../services/sessionService';
import { fetchTacticalMedalsCatalog } from '../services/tacticalMedalsService';
import {
  OtherPlayerProfile,
  PurchaseRequestRecord,
  UserProfile,
} from '../types/codlink';
import { PrivateReceiptImage } from './PrivateReceiptImage';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import { TacticalMedalsShowcase } from './TacticalMedalsShowcase';

export interface MedalPurchaseRequestSectionProps {
  profile: UserProfile;
  extraPlayersById: Record<string, OtherPlayerProfile>;
  purchaseRequests?: PurchaseRequestRecord[];
  inputId?: string;
  defaultExpanded?: boolean;
  onRefreshPurchaseRequests?: () => Promise<void>;
  onExpandReceipt?: (receiptUrl: string) => void;
}

interface FounderMedalsTabPanelProps {
  profile: UserProfile;
  extraPlayersById: Record<string, OtherPlayerProfile>;
  purchaseRequests: PurchaseRequestRecord[];
  onRefreshPurchaseRequests?: () => Promise<void>;
  onOwnLinkCoinsChanged?: (newBalance: number) => void;
  onExpandReceipt?: (receiptUrl: string) => void;
}

export const MedalPurchaseRequestSection: React.FC<
  MedalPurchaseRequestSectionProps
> = ({
  profile,
  extraPlayersById,
  purchaseRequests = [],
  inputId = 'medal-receipt-input',
  defaultExpanded = true,
  onRefreshPurchaseRequests,
  onExpandReceipt,
}) => {
  const isFounder = isStrictFounderAccount(profile);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [medalsCatalog, setMedalsCatalog] = useState<TacticalMedal[]>(
    TACTICAL_MEDALS_CATALOG
  );

  useEffect(() => {
    let active = true;
    fetchTacticalMedalsCatalog()
      .then((rows) => {
        if (active && rows.length > 0) {
          setMedalsCatalog(rows);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [selectedSlug, setSelectedSlug] = useState<string>(
    TACTICAL_MEDALS_CATALOG[0]?.slug ?? ''
  );
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'binance_pay'>(
    'binance_pay'
  );
  const [usdInput, setUsdInput] = useState('2.00');
  const [receiptFile, setReceiptFile] = useState<BufferedReceiptFile | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const receiptPreviewRef = useRef<string | null>(null);
  receiptPreviewRef.current = receiptPreview;
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (receiptPreviewRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewRef.current);
      }
    };
  }, []);

  const selectedMedal: TacticalMedal | undefined = useMemo(
    () =>
      medalsCatalog.find((m) => m.slug === selectedSlug) ?? medalsCatalog[0],
    [medalsCatalog, selectedSlug]
  );

  const medalRequests = useMemo(
    () =>
      purchaseRequests.filter((r) =>
        (r.packageId ?? '').toLowerCase().startsWith('medal:')
      ),
    [purchaseRequests]
  );

  const clearReceipt = () => {
    if (receiptPreview?.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreview);
    }
    setReceiptFile(null);
    setReceiptPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffered = await materializePaymentReceiptInMemory(file);
      if (receiptPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreview);
      }
      setReceiptFile(buffered);
      setReceiptPreview(buffered.previewDataUrl);
    } catch (err) {
      clearReceipt();
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo leer la imagen en tu dispositivo. Vuelve a seleccionarla (JPG, PNG, WEBP o GIF).',
      });
    }
  };

  const handleSubmitMedalReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedal || submitting) return;

    if (!receiptFile) {
      setFeedback({
        ok: false,
        message:
          'Adjunta la imagen del comprobante de pago antes de enviarlo al bucket privado.',
      });
      return;
    }

    const parsedUsd = Number(String(usdInput).replace(',', '.'));
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0) {
      setFeedback({
        ok: false,
        message: 'Ingresa un monto USD válido mayor a 0.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const uploadedRef = await uploadPaymentReceiptMedia(receiptFile);
      const priceLc = getEffectiveMedalPriceLc(
        selectedMedal.priceLc,
        isFounder
      );
      await createPurchaseRequestInSupabase({
        currentUser: profile,
        requestType: 'link_coins',
        packageId: `medal:${selectedMedal.slug}`,
        packageName: `Medalla · ${selectedMedal.name}`,
        coinsAmount: Math.max(0, priceLc),
        usdAmount: Number(parsedUsd.toFixed(2)),
        paymentMethod,
        receiptUrl: uploadedRef,
        playersById: extraPlayersById,
      });

      clearReceipt();
      setFeedback({
        ok: true,
        message: `Comprobante de "${selectedMedal.name}" enviado de forma privada (payment-receipts). Estado: Pendiente.`,
      });
      await onRefreshPurchaseRequests?.();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el comprobante de la medalla.';
      if (
        message.toLowerCase().includes('expiró') ||
        message.toLowerCase().includes('notreadableerror')
      ) {
        clearReceipt();
      }
      setFeedback({
        ok: false,
        message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-[#14171C] border border-[#E2A43B]/40 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Comprar / Solicitar medalla</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Adjunta tu comprobante de pago de forma segura en el bucket privado{' '}
            <strong className="text-[#FDE68A]">payment-receipts</strong> (URLs firmadas temporales).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-[#1A160E] border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
            {medalsCatalog.length} medallas
          </span>
          {!defaultExpanded && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-[#E2A43B] hover:bg-[#F59E0B] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
            >
              {expanded ? 'Ocultar' : 'Solicitar'}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <form onSubmit={handleSubmitMedalReceipt} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] font-semibold text-[#D1D5DB]">
                Selecciona medalla
              </span>
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              >
                {medalsCatalog.map((medal) => (
                  <option key={medal.slug} value={medal.slug}>
                    {medal.name} · {medal.priceLc.toLocaleString('es-ES')} LC
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#D1D5DB]">
                Monto (USD)
              </span>
              <input
                type="number"
                step="0.01"
                min="0.50"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs sm:text-sm font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              />
            </label>
          </div>

          {selectedMedal && (
            <div className="p-3 rounded-xl bg-[#0E1116] border border-[#242A35] flex items-center gap-3">
              <TacticalMedalArtwork medal={selectedMedal} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                  {selectedMedal.name}
                </p>
                <p className="text-[11px] text-[#9CA3AF] line-clamp-2">
                  {selectedMedal.description}
                </p>
                <p className="mt-0.5 text-[11px] font-mono-tabular text-[#FBBF24] inline-flex items-center gap-1">
                  <Coins className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {isFounder
                      ? 'Sin descuento (Fundador)'
                      : `${getEffectiveMedalPriceLc(
                          selectedMedal.priceLc,
                          isFounder
                        ).toLocaleString('es-ES')} LC`}
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'binance_pay', label: 'Binance Pay' },
                { id: 'paypal', label: 'PayPal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaymentMethod(opt.id)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  paymentMethod === opt.id
                    ? 'bg-[#2B2212] border-[#E2A43B] text-[#FDE68A]'
                    : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
              id={inputId}
            />
            {receiptPreview ? (
              <div className="p-2.5 rounded-xl bg-[#0E1116] border border-[#E2A43B]/45 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={receiptPreview}
                    alt="Vista previa del comprobante"
                    className="w-12 h-12 rounded-lg object-cover border border-[#2D3543] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                      {receiptFile?.name || 'Comprobante seleccionado'}
                    </p>
                    <p className="text-[10px] text-[#6EE7B7]">
                      Listo para subir a payment-receipts (privado)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearReceipt}
                  aria-label="Quitar comprobante"
                  className="w-8 h-8 rounded-lg bg-[#2B1618] border border-[#7F2932] text-[#FCA5A5] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor={inputId}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B0D10] hover:bg-[#141820] border border-dashed border-[#E2A43B]/50 text-xs font-semibold text-[#FDE68A] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                <span>Adjuntar comprobante de pago</span>
              </label>
            )}
          </div>

          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs ${
                feedback.ok
                  ? 'bg-[#12261C] border-emerald-500/45 text-[#86EFAC]'
                  : 'bg-[#2C1618] border-[#7F2932] text-[#FCA5A5]'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !receiptFile}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#F59E0B] disabled:opacity-50 text-[#0B0D10] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Subiendo comprobante privado...'
                : 'Enviar solicitud y comprobante'}
            </span>
          </button>
        </form>
      )}

      {/* Solicitudes de medallas registradas */}
      {medalRequests.length > 0 && (
        <div className="pt-3 border-t border-[#222731] space-y-2">
          <h3 className="text-xs font-bold text-[#FDE68A] uppercase tracking-wider flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Solicitudes de medallas ({medalRequests.length})</span>
          </h3>
          <div className="space-y-2">
            {medalRequests.slice(0, 12).map((req) => (
              <div
                key={req.id}
                className="p-2.5 rounded-xl bg-[#0E1116] border border-[#222731] flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {req.receiptUrl ? (
                    <button
                      type="button"
                      onClick={() => onExpandReceipt?.(req.receiptUrl)}
                      className="w-10 h-10 rounded-lg overflow-hidden border border-[#2D3543] hover:border-[#E2A43B] shrink-0 cursor-pointer"
                      title="Ampliar comprobante privado"
                    >
                      <PrivateReceiptImage
                        src={req.receiptUrl}
                        alt={`Comprobante ${req.packageName}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[#1A2029] border border-[#2D3543] flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F1F3F5] truncate">
                      {req.packageName}
                    </p>
                    <p className="text-[10px] text-[#9CA3AF] font-mono-tabular truncate">
                      {req.gamerTag} · ${req.usdAmount.toFixed(2)} USD ·{' '}
                      {req.createdAtLabel}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                    req.status === 'aprobado'
                      ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                      : req.status === 'cancelado'
                      ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                      : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                  }`}
                >
                  {req.status === 'aprobado'
                    ? 'Aprobado'
                    : req.status === 'cancelado'
                    ? 'Cancelado'
                    : 'Pendiente'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export const FounderMedalsTabPanel: React.FC<FounderMedalsTabPanelProps> = ({
  profile,
  extraPlayersById,
  purchaseRequests,
  onRefreshPurchaseRequests,
  onOwnLinkCoinsChanged,
  onExpandReceipt,
}) => {
  const isFounder = isStrictFounderAccount(profile);

  return (
    <div className="space-y-5">
      <MedalPurchaseRequestSection
        profile={profile}
        extraPlayersById={extraPlayersById}
        purchaseRequests={purchaseRequests}
        inputId="founder-medal-receipt-input"
        defaultExpanded
        onRefreshPurchaseRequests={onRefreshPurchaseRequests}
        onExpandReceipt={onExpandReceipt}
      />

      {/* Vitrina pública, progreso real y las 16 Medallas Tácticas */}
      <TacticalMedalsShowcase
        currentUser={profile}
        targetUserId={profile.id}
        targetUserName={profile.gamerTag}
        isOwnProfile
        isTargetFounder={isFounder}
        extraPlayersById={extraPlayersById}
        onOwnLinkCoinsChanged={onOwnLinkCoinsChanged}
      />
    </div>
  );
};
