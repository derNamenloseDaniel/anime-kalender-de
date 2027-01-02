/**
 * **„Ab sofort“ nennt den Meldetag, nicht den Starttag** (02.01.2027): Ein Sammelartikel ohne Tag trägt seinen Veröffentlichungstag als geschätztes Datum.
 * Disney+ zeigt „Twisted-Wonderland: Episode of Savanaclaw“ seit dem 23.12.2026, Anime2You meldete es am 26.12.; Berserk Part 2 lief bei Aniverse ab dem
 * 24.12. und stand ebenfalls am 26.12. in der Meldung. Ein Termin kurz vor dem Meldetag ist derselbe Start.
 */
import { addDays } from '../../shared/time.ts'

/** Älter ist der belegte Tag höchstens so weit, sonst kann es ein zweiter Zugang sein. */
export const DOPPELSTART_TAGE = 14

/** Liegt `start` am Meldetag oder höchstens `DOPPELSTART_TAGE` davor? */
export function startVorMeldetag(start: string | undefined, meldetag: string): boolean {
  return start !== undefined && start <= meldetag && start >= addDays(meldetag, -DOPPELSTART_TAGE)
}
