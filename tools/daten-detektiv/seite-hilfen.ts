/** Gemeinsame Hilfen der Seiten-Detektiv-Regeln (`regeln-seite.ts`, `regeln-seite-reiter.ts`). */
import { berlinToUtc, toIsoDate, utcZeitInBerlin } from '../../shared/time.ts'
import type { Bestand } from './laden.ts'

/** Der Zeitpunkt der Rechnung: der des Bestands, sonst Mittag des Stichtags in Berlin. */
export const jetztVon = (b: Pick<Bestand, 'heute' | 'jetzt'>): Date => b.jetzt ?? berlinToUtc(b.heute, '12:00')

/** Tag und Uhrzeit (Berlin) eines Zeitpunkts, wie die Oberfläche sie an `neuesteErschienen` gibt. */
export function tagUndUhr(jetzt: Date): { heute: string; uhr: string } {
  const iso = jetzt.toISOString()
  return { heute: toIsoDate(jetzt), uhr: utcZeitInBerlin(iso.slice(0, 10), iso.slice(11, 16)) }
}

/** Je Titelkennung die Einträge einer Liste (Releases oder Termine). */
export function jeTitel<T extends { titleId: number }>(liste: T[]): Map<number, T[]> {
  const je = new Map<number, T[]>()
  for (const x of liste) {
    const l = je.get(x.titleId)
    if (l) l.push(x)
    else je.set(x.titleId, [x])
  }
  return je
}
