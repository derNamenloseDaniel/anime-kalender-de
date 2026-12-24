/**
 * Vorfälle je Tag, Art und Anbieter. `17-vorfaelle.md` zeigt nur den jüngsten Abruf; am 23.12.2026 kam „keine Tonspur“ zwölfmal, verteilt
 * auf mehrere Abrufe, und niemand sah die Häufung. Das Urteil fällt in `tools/briefkasten-wache-logik.mjs` (`vorfallHaeufungen`).
 */
import { addDays } from '../../shared/time.ts'

export const ZAEHLER_DATEI = 'data/vorfall-zaehler.json'
export const TAGE_BEHALTEN = 14

export interface VorfallZaehler {
  /** Höchste gezählte Kennung: Scheitert das Löschen im Worker, kommen dieselben Vorfälle noch einmal. */
  letzteId: number
  /** Tag → „Art|Anbieter“ → Anzahl. */
  tage: Record<string, Record<string, number>>
}

export function zaehleVorfaelle(
  bisher: VorfallZaehler | null,
  vorfaelle: readonly { id: number; art: string; plattform: string; gemeldet_am: string }[],
  heute: string,
): VorfallZaehler {
  const letzteId = bisher?.letzteId ?? 0
  const ab = addDays(heute, -TAGE_BEHALTEN)
  const tage = Object.fromEntries(Object.entries(bisher?.tage ?? {}).filter(([tag]) => tag >= ab).map(([tag, n]) => [tag, { ...n }]))
  for (const v of vorfaelle) {
    const tag = v.gemeldet_am.slice(0, 10)
    if (v.id <= letzteId || tag < ab) continue
    const jeArt = (tage[tag] ??= {})
    const schluessel = `${v.art}|${v.plattform}`
    jeArt[schluessel] = (jeArt[schluessel] ?? 0) + 1
  }
  return { letzteId: Math.max(letzteId, ...vorfaelle.map((v) => v.id)), tage }
}
