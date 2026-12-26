import { anbieterDerMeldung, type Vorschlag } from './meldungen.ts'
import { spracheDerMeldung, type Sprachbefund } from './sprachbefund.ts'

/**
 * Simulcast-Anbieter: Nennt eine Meldung dort keine Sprache, ist es ein Start mit Untertiteln. Gemessen am 26.12.2026 an den Anime2You-Lesungen seit
 * 08.10.2026 (Titel ohne Synchro-Beleg, Starttag, Anbieter): Crunchyroll, ADN und Aniverse 26-mal ausdrücklich nur Untertitel, 3-mal ohne Angabe (alle drei
 * Simulcasts). Dort zählt deshalb nur ein ausdrückliches „Sprache noch offen“. Netflix: 3-mal ohne Angabe; bei zweien davon nennt eine andere Meldung nur
 * Untertitel (`nur-untertitel-gemeldet.ts`).
 */
const SIMULCAST_ANBIETER = new Set(['crunchyroll', 'adn', 'aniverse'])

/** Lässt der Befund die Sprache so offen, dass eine deutsche Fassung möglich ist? */
export const offenBeiAnbieter = (sprache: Sprachbefund, anbieter: string): boolean => sprache === 'offen' || (sprache === 'unklar' && !SIMULCAST_ANBIETER.has(anbieter))

/** Eine Streaming-Meldung, die einen Start nennt, den Anbieter kennt und die Sprache offen lässt (`offenBeiAnbieter`). Abgang und Preisaktion sortiert `releasesAus` aus. */
export function spracheOffenGenug(v: Vorschlag): boolean {
  if (v.category !== 'streaming') return false
  const anbieter = anbieterDerMeldung(v)
  return anbieter !== undefined && offenBeiAnbieter(spracheDerMeldung(v), anbieter)
}
