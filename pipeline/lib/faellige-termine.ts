/**
 * Fällige Termine mit „≈“ oder „offen“ (23.12.2026): welche es sind und welche JustWatch zuerst fragt. Eine Definition für den JustWatch-Lauf
 * (`fetch-justwatch-audio.ts`) und die Prüfliste der Erweiterung (`tools/prime-faellig.mjs`). Ohne TV und ohne Ausgebliebene.
 */
import { addDays } from '../../shared/time.ts'
import { istAusgeblieben } from '../../shared/termin-zustand.ts'
import type { ReleaseEvent } from '../../shared/types.ts'

/** So weit zurück gilt ein Termin als fällig und wird nachgeprüft. */
export const FAELLIG_TAGE = 14
/** So viele fällige Titel kommen je JustWatch-Lauf nach vorn (je Titel bis zu drei Suchanfragen). */
export const FAELLIG_JE_LAUF = 40

/** Fällige Termine der letzten `FAELLIG_TAGE` Tage bis heute, jüngste zuerst. */
export function faelligeTermine(events: readonly ReleaseEvent[], heute: string): ReleaseEvent[] {
  const ab = addDays(heute, -FAELLIG_TAGE)
  return events
    .filter((e) => e.platform !== 'tv' && e.date >= ab && e.date <= heute && (e.estimated || e.sprache) && !istAusgeblieben(e))
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Die Titel, die der Lauf zuerst fragt: je Titel einmal, die jüngsten Termine zuerst, höchstens `FAELLIG_JE_LAUF`. */
export function faelligeTitel(events: readonly ReleaseEvent[], heute: string): Set<number> {
  const titel = new Set<number>()
  for (const e of faelligeTermine(events, heute)) {
    if (titel.size >= FAELLIG_JE_LAUF) break
    titel.add(e.titleId)
  }
  return titel
}
