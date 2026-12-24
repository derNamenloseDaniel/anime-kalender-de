import type { AnbieterStaffel } from './folgenbereiche.ts'
import { schluesselAdresse } from './zuordnung.ts'

type MitStreams = { id: number; streams?: Array<{ url: string; seite?: string }> }

/** Je Adresse, wie viele Verweise ein Titel dort über den ersten hinaus trägt (Cartoons: ein Verweis je Staffel, 24.12.2026). */
export type WeitereVerweise = Map<string, number>

/**
 * Adresse (Schlüssel wie `schluesselAdresse`) → alle Titel, die dort einen Verweis tragen; Staffeln teilen sich eine Adresse.
 *
 * **Jeder Titel steht einmal da** (24.12.2026). Cartoons tragen je Staffel einen eigenen Verweis auf dieselbe Seite. Hit-Monkey stand
 * deshalb zweimal an seiner Disney+-Adresse, die Zuordnung hielt das für zwei Titel zu je 20 Folgen und legte die Meldung (10 + 10) weg.
 * Wie viele Verweise es sind, steht in `weitere`: Ein „weg“ für eine einzelne Staffel darf nicht den ganzen Titel streichen.
 */
export function baueNachUrl(liste: MitStreams[], weitere: WeitereVerweise = new Map()): Map<string, number[]> {
  const nachUrl = new Map<string, number[]>()
  for (const t of liste) {
    for (const s of t.streams ?? []) {
      /* Die Prüfliste öffnet die Amazon-Seite (`seite`), nicht JustWatchs gti-Adresse (17.09.2026). */
      for (const schluessel of new Set([s.url, s.seite].filter((u): u is string => Boolean(u)).map(schluesselAdresse))) {
        const bisher = nachUrl.get(schluessel) ?? []
        if (bisher.includes(t.id)) weitere.set(schluessel, (weitere.get(schluessel) ?? 0) + 1)
        else nachUrl.set(schluessel, [...bisher, t.id])
      }
    }
  }
  return nachUrl
}

/** Dieselbe Toleranz wie `paareEinesTitels`: so weit dürfen Specials und Fassungen die Summe verschieben. */
const SUMME_TOLERANZ = 3

/**
 * Ein Titel mit mehreren Staffel-Verweisen, dessen Folgenzahl nicht zur Summe des Anbieters passt (Gigantosaurus: 78 gegen 156, Halbfolgen):
 * Welche unserer Folgen gemeint ist, bleibt offen, die Meldung gehört auf die Liste. Sonst `null`.
 */
export function summePasstNicht(folgen: number | undefined, anbieter: AnbieterStaffel[] | undefined, weitere: number): string | null {
  if (!weitere || !anbieter?.length || !folgen) return null
  const summe = anbieter.reduce((n, a) => n + a.folgen, 0)
  return Math.abs(summe - folgen) > SUMME_TOLERANZ ? `Der Anbieter führt zusammen ${summe} Folgen, wir ${folgen}` : null
}
