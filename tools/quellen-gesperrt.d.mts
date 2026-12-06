/** Tage ohne Erfolg, ab denen eine gesperrte oder fehlerhafte Quelle ein Blocker wird. */
export const GESPERRT_TAGE: number
/** Quellen mit Fehler oder Sperre, deren letzter Erfolg länger als `tage` Tage zurückliegt (oder fehlt); nach Name sortiert. */
export function gesperrteQuellen(
  gesundheit: Record<string, { lastOk?: string; lastRun?: string; lastCount?: number; lastError?: string; gesperrt?: boolean }>,
  jetztMs: number,
  tage?: number,
): string[]
