import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          install().catch(() => {});
        }}
        title="Instalar COD LINK en tu dispositivo"
        className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Instalar COD LINK en iPhone / iPad"
          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          >
            <div className="w-full sm:max-w-sm bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-[#F1F3F5]"
                >
                  Instalar COD LINK en iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar guía de instalación"
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                1. Pulsa el botón{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[#FBBF24]">
                  <Share className="w-3.5 h-3.5" aria-hidden="true" /> Compartir
                </span>{' '}
                en la barra de Safari.
                <br />
                2. Desliza hacia abajo y selecciona{' '}
                <strong className="text-[#F1F3F5]">
                  Añadir a pantalla de inicio
                </strong>
                .
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[40px] rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold cursor-pointer transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
