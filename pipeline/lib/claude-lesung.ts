import type { Release } from '../../shared/types.ts'

/** Anfang des Slugs eines Termins, den `anime2you-uebernahme.ts` aus einer Claude-Lesung baut (kollidiert nicht mit dem tv.de-Muster `auto-<Zahl>-tv-`). */
export const CLAUDE_SLUG = 'auto-a2y-'

/** Stammt der Termin aus einer Claude-Lesung? Ein Termin ohne `slug` (Testdaten, ältere Einträge) ist es nicht, die Frage wirft nie. */
export const istClaudeLesung = (r: Partial<Pick<Release, 'slug'>>): boolean => r.slug?.startsWith(CLAUDE_SLUG) === true
