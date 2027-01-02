/**
 * Utilidad de retención automática EXCLUSIVA para el Panel del Fundador (7 días).
 * NO altera saldos (lc_balance), vitrinas, medallas ni el historial personal de los jugadores.
 */
export const FOUNDER_RETENTION_DAYS = 7;
export const FOUNDER_RETENTION_MS = FOUNDER_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function getFounderRetentionCutoffMs(days = FOUNDER_RETENTION_DAYS): number {
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

export function getFounderRetentionCutoffIso(days = FOUNDER_RETENTION_DAYS): string {
  return new Date(getFounderRetentionCutoffMs(days)).toISOString();
}

export function isWithinFounderRetention(
  rawDate?: string | null,
  days = FOUNDER_RETENTION_DAYS
): boolean {
  if (!rawDate || !String(rawDate).trim()) return true;
  const parsed = Date.parse(String(rawDate));
  if (!Number.isFinite(parsed)) return true;
  return parsed >= getFounderRetentionCutoffMs(days);
}

/**
 * En el Panel del Fundador las solicitudes "pendiente" SIEMPRE permanecen visibles
 * para no perder ningún pago por revisar. Las solicitudes ya resueltas
 * ("aprobado" / "cancelado") se conservan automáticamente durante los últimos 7 días.
 */
export function isPurchaseRequestActiveInFounderPanel(
  req: { status: string; createdAt?: string | null },
  days = FOUNDER_RETENTION_DAYS
): boolean {
  if (String(req.status ?? '').toLowerCase() === 'pendiente') {
    return true;
  }
  return isWithinFounderRetention(req.createdAt, days);
}
