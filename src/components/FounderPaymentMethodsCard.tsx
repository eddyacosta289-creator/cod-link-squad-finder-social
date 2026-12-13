import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  QrCode,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  OFFICIAL_BINANCE_PAY_ID,
  OFFICIAL_BINANCE_PAY_URL,
  OFFICIAL_PAYPAL_EMAIL,
  OFFICIAL_PAYPAL_URL,
} from '../data/seedFeed';

interface FounderPaymentMethodsCardProps {
  amountUsd: number;
  conceptLabel: string;
  gamerTag: string;
  codUid?: string;
  helperText?: string;
}

export const FounderPaymentMethodsCard: React.FC<
  FounderPaymentMethodsCardProps
> = ({ amountUsd, conceptLabel, gamerTag, codUid, helperText }) => {
  const [method, setMethod] = useState<'paypal' | 'binance'>('paypal');
  const [copiedPaypal, setCopiedPaypal] = useState(false);
  const [copiedBinance, setCopiedBinance] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);

  const binancePayQr = MEDIA_ASSETS.binancePayQr;

  const handleCopyPaypal = () => {
    navigator.clipboard?.writeText(OFFICIAL_PAYPAL_EMAIL).catch(() => {});
    setCopiedPaypal(true);
    window.setTimeout(() => setCopiedPaypal(false), 2200);
  };

  const handleCopyBinance = () => {
    if (!OFFICIAL_BINANCE_PAY_ID) return;
    navigator.clipboard?.writeText(OFFICIAL_BINANCE_PAY_ID).catch(() => {});
    setCopiedBinance(true);
    window.setTimeout(() => setCopiedBinance(false), 2200);
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#0E1218] border border-[#2B3445] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
            Pago oficial al Director Fundador (Eddyboom28)
          </p>
          <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
            {conceptLabel}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-[#221B0D] border border-[#E2A43B]/45 text-sm font-bold font-mono-tabular tabular-nums text-[#FBBF24] shrink-0">
          ${amountUsd.toFixed(2)} USD
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0D12] border border-[#222731]">
        <button
          type="button"
          onClick={() => setMethod('paypal')}
          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
            method === 'paypal'
              ? 'bg-[#0070BA] text-white'
              : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
          }`}
        >
          <span>PayPal</span>
        </button>
        <button
          type="button"
          onClick={() => setMethod('binance')}
          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
            method === 'binance'
              ? 'bg-[#F0B90B] text-[#0B0D10]'
              : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
          }`}
        >
          <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Binance Pay (QR)</span>
        </button>
      </div>

      {method === 'paypal' ? (
        <div className="p-3 rounded-xl bg-[#0F1520] border border-[#0070BA]/40 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#93C5FD]">
              PayPal Oficial
            </span>
            <span className="text-xs font-mono-tabular tabular-nums font-semibold text-[#E2A43B]">
              Enviar ${amountUsd.toFixed(2)} USD
            </span>
          </div>

          <div className="p-2 rounded-lg bg-[#0B0D10] border border-[#252B35] flex items-center justify-between gap-2">
            <span className="text-xs font-mono-tabular text-[#F1F3F5] truncate select-all">
              {OFFICIAL_PAYPAL_EMAIL}
            </span>
            <button
              type="button"
              onClick={handleCopyPaypal}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-[11px] font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copiedPaypal ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#34D399]" />
                  <span className="text-[#6EE7B7]">¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#E2A43B]" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>

          <a
            href={OFFICIAL_PAYPAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Abrir PayPal (${amountUsd.toFixed(2)} USD)</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-[#15130D] border border-[#F0B90B]/40 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#FCD34D]">
              Binance Pay · QR Oficial
            </span>
            <span className="text-xs font-mono-tabular tabular-nums font-semibold text-[#FCD34D]">
              {amountUsd.toFixed(2)} USDT
            </span>
          </div>

          {OFFICIAL_BINANCE_PAY_ID && (
            <div className="p-2 rounded-lg bg-[#0B0D10] border border-[#252B35] flex items-center justify-between gap-2">
              <span className="text-xs font-mono-tabular text-[#F1F3F5] truncate select-all">
                {OFFICIAL_BINANCE_PAY_ID}
              </span>
              <button
                type="button"
                onClick={handleCopyBinance}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-[11px] font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedBinance ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    <span className="text-[#6EE7B7]">¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#F0B90B]" />
                    <span>Copiar ID</span>
                  </>
                )}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={() => setQrZoomOpen(true)}
              className="p-2 rounded-xl bg-white border-2 border-[#F0B90B]/70 cursor-pointer hover:scale-[1.02] transition-transform shrink-0"
              title="Ampliar QR de Binance Pay"
            >
              <img
                src={binancePayQr}
                alt="Código QR oficial de Binance Pay COD LINK"
                className="w-28 h-28 object-contain"
              />
            </button>
            <div className="flex-1 w-full space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setQrZoomOpen(true)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#1D222B] hover:bg-[#262D38] border border-[#323A49] text-[11px] font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#F0B90B]" />
                  <span>Ampliar QR</span>
                </button>
                <a
                  href={binancePayQr}
                  download="binance-pay-qr-codlink.png"
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#1D222B] hover:bg-[#262D38] border border-[#323A49] text-[11px] font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#F0B90B]" />
                  <span>Descargar</span>
                </a>
              </div>
              <a
                href={OFFICIAL_BINANCE_PAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F0B90B] hover:bg-[#E0AC08] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Abrir Binance ({amountUsd.toFixed(2)} USDT)</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
        {helperText || (
          <>
            Incluye tu Gamer Tag (
            <strong className="text-[#E2A43B]">{gamerTag}</strong>
            {codUid ? ` · ID ${codUid}` : ''}) en la nota del envío y pega abajo tu referencia o ID de transacción.
          </>
        )}
      </p>

      {qrZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[#14171C] border border-[#F0B90B]/55 rounded-2xl p-4 space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-[#FCD34D]">
                Binance Pay QR · ${amountUsd.toFixed(2)} USDT
              </p>
              <button
                type="button"
                onClick={() => setQrZoomOpen(false)}
                aria-label="Cerrar QR ampliado"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1D222B] text-[#E5E7EB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-white inline-block">
              <img
                src={binancePayQr}
                alt="QR oficial Binance Pay COD LINK ampliado"
                className="w-64 h-64 object-contain"
              />
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Escanea desde Binance y envía exactamente{' '}
              <strong className="text-[#FCD34D]">
                {amountUsd.toFixed(2)} USDT
              </strong>
              .
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
