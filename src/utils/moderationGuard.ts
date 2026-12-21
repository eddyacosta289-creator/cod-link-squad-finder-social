import type { UserMedalRecord } from '../services/tacticalMedalsService';

export function isBanOrPermissionError(err: unknown): boolean {
  if (!err) return false;
  const obj = typeof err === 'object' ? (err as Record<string, unknown>) : null;
  const code = String(obj?.code ?? '');
  const message =
    err instanceof Error
      ? err.message
      : String(obj?.message ?? obj?.error ?? err ?? '');
  const combined = `${code} ${message}`.toLowerCase();

  return (
    code === '42501' ||
    code === 'PGRST301' ||
    combined.includes('row-level security') ||
    combined.includes('permission denied') ||
    combined.includes('insufficient_privilege') ||
    combined.includes('is_banned') ||
    combined.includes('banned') ||
    combined.includes('banead') ||
    combined.includes('suspendid') ||
    combined.includes('cuenta suspendida') ||
    combined.includes('forbidden')
  );
}

export function formatSafeModerationError(
  err: unknown,
  fallback = 'No se pudo completar la operación en Supabase. Intenta nuevamente.'
): string {
  if (!err) return fallback;
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object'
      ? String(
          (err as Record<string, unknown>).message ??
            (err as Record<string, unknown>).error ??
            ''
        )
      : String(err);

  if (isBanOrPermissionError(err)) {
    if (
      /banned|banead|suspendid|is_banned/i.test(rawMessage)
    ) {
      return 'Tu cuenta se encuentra suspendida y no puede realizar esta acción.';
    }
    return 'Acceso denegado por políticas de seguridad o estado de la cuenta.';
  }

  const trimmed = rawMessage.trim();
  if (!trimmed) return fallback;
  if (/failed to fetch|networkerror|load failed|timeout/i.test(trimmed)) {
    return 'Problema de conexión con el servidor. Verifica tu señal y pulsa Reintentar.';
  }
  return trimmed;
}

export interface OriginBadgeMeta {
  label: string;
  className: string;
}

export function getMedalOriginBadgeMeta(
  unlockMethod?: UserMedalRecord['unlockMethod'] | string | null
): OriginBadgeMeta | null {
  switch (String(unlockMethod ?? '').toLowerCase()) {
    case 'merit':
      return {
        label: 'Mérito',
        className:
          'bg-emerald-500/15 border-emerald-500/45 text-[#6EE7B7]',
      };
    case 'founder_grant':
      return {
        label: 'Fundador',
        className:
          'bg-[#E2A43B]/20 border-[#E2A43B]/55 text-[#FDE68A]',
      };
    case 'event':
      return {
        label: 'Evento',
        className:
          'bg-sky-500/15 border-sky-500/45 text-[#BAE6FD]',
      };
    case 'gift':
      return {
        label: 'Regalo',
        className:
          'bg-purple-500/15 border-purple-500/45 text-[#E9D5FF]',
      };
    case 'purchase':
      return {
        label: 'Tienda',
        className:
          'bg-[#1D2430] border-[#333F52] text-[#D1D5DB]',
      };
    default:
      return null;
  }
}
