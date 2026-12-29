import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { ARCHIV_SEITEN } from './anisearch-relationen.ts'
import { ausArchiv } from './lauf-speicher.ts'
import { SCHLAGWORT_LISTE, SCHLAGWORT_MAX } from '../../shared/schlagworte.ts'

/**
 * **Bewertung und Schlagworte aus einer archivierten aniSearch-Seite** (`data/anisearch-raw/<Kennung>.html.gz`, Daniel 11.10.2026: aniSearch statt AniList).
 *
 * Bewertung ist der „Klarwert“ in Prozent (`Klarwert<b>4.00 = 80%</b>`, der Fünf-Sterne-Mittelwert auf 100 umgerechnet); 0 % heißt keine Stimme.
 * Stimmen sind die Mitglieder der fünf Sterne-Balken (`aria-label="N Mitglieder haben mit …"`) im Block `rating-stats`.
 * Seit dem 29.12.2026 heißt der Wert „Community“ (`<small>74 / 100</small>`), die Balken stehen in `rs-bars`; das Archiv enthält beide Formen.
 * Schlagworte sind die Tags (`href="anime/genre/tag/<kennung>"`) in der Reihenfolge der Seite, gefiltert durch die feste Liste (`shared/schlagworte.ts`).
 */
export type SeitenBewertung = { klarwert?: number; stimmen: number; schlagworte: string[] }

/** Klarwert in Prozent oder `undefined` (kein Wert, 0 %). */
export function parseKlarwert(html: string): number | undefined {
  /* Neue Form: nur der Block „Community“, daneben steht „Meine Bewertung“ in derselben Schreibweise. */
  const community = /<div class="rs-head">Community<\/div>(.*?)<div class="rs-head">/s.exec(html)?.[1] ?? ''
  const prozent = Number(/Klarwert<b>[\d.]+ = (\d+)%/.exec(html)?.[1] ?? /<small>(\d+) \/ 100<\/small>/.exec(community)?.[1])
  return prozent > 0 ? prozent : undefined
}

/** Zahl der Stimmen hinter dem Klarwert: Summe der fünf Sterne-Balken, 0 wenn die Seite keine zeigt. */
export function parseStimmen(html: string): number {
  const alt = html.indexOf('id="rating-stats"')
  const von = alt < 0 ? html.indexOf('<ul class="rs-bars">') : alt
  const bis = html.indexOf(alt < 0 ? '</ul>' : 'id="ratingstats"', von)
  if (von < 0 || bis < 0) return 0
  let summe = 0
  for (const m of html.slice(von, bis).matchAll(/aria-label="(\d+) Mitglieder haben mit/g)) summe += Number(m[1])
  return summe
}

/** Deutsche Anzeigenamen der erlaubten Tags dieser Seite, höchstens `SCHLAGWORT_MAX`. */
export function parseSchlagworte(html: string): string[] {
  const von = html.indexOf('<section id="genres-tags"')
  if (von < 0) return []
  const bis = html.indexOf('</section>', von)
  const namen: string[] = []
  for (const m of html.slice(von, bis < 0 ? undefined : bis).matchAll(/href="anime\/genre\/tag\/([a-z0-9_]+)"/g)) {
    const name = SCHLAGWORT_LISTE[m[1]!]
    if (name && !namen.includes(name)) namen.push(name)
  }
  return namen.slice(0, SCHLAGWORT_MAX)
}

let alle: Map<number, SeitenBewertung> | undefined
const PARSER = [new URL(import.meta.url), new URL('../../shared/schlagworte.ts', import.meta.url)]

/** Bewertung und Schlagworte aller Archivseiten, einmal je Prozess gelesen (≈ 5 s für 17.500 Seiten, 11.10.2026). */
export function ladeBewertungen(dir = ARCHIV_SEITEN): Map<number, SeitenBewertung> {
  if (alle && dir === ARCHIV_SEITEN) return alle
  const karte = ausArchiv('bewertungen', dir, PARSER, () => liesBewertungen(dir))
  if (dir === ARCHIV_SEITEN) alle = karte
  return karte
}

function liesBewertungen(dir: string): Map<number, SeitenBewertung> {
  const karte = new Map<number, SeitenBewertung>()
  for (const datei of existsSync(dir) ? readdirSync(dir) : []) {
    const id = Number(datei.replace('.html.gz', ''))
    if (!Number.isInteger(id)) continue
    const html = gunzipSync(readFileSync(`${dir}/${datei}`)).toString('utf8')
    karte.set(id, { klarwert: parseKlarwert(html), stimmen: parseStimmen(html), schlagworte: parseSchlagworte(html) })
  }
  return karte
}
