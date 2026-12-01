/**
 * Zähler über den gebauten Bestand (`public/data/titles.json`, `cartoons.json`), jeder mit Ratsche (`tools/daten-zaehler-grenzen.json`):
 *  - gleicheAdresse: Titel, dessen Anbieter-Pillen (`streams`) dieselbe Adresse zweimal tragen (zwei Pillen, ein Ziel; Teile derselben Seite mit verschiedenem `teilBereich` zählen nicht);
 *  - suchAdresse: Titel, dessen Anbieter-Pille oder Stream-Weg (`watchLinks` mit `kind: 'stream'`) in eine Suche statt auf die Titelseite führt;
 *  - deutschAngenommen: Titel mit einem Weg „deutsch“ (`dub: true`), dessen Ja nur angenommen ist (`dubAbgeleitet`), nicht belegt.
 * Reine Funktionen auf den Wegen eines Titels; Lesen und Melden steht in `check-daten-zaehler-bestand.ts`.
 */
import { SUCHADRESSE } from './amazon-adresse.ts'

export interface WegKurz {
  url?: string
  teilBereich?: { von: number; bis: number }
  kind?: string
  dub?: boolean
  dubAbgeleitet?: string
}

export interface TitelKurz {
  id: number
  streams?: WegKurz[]
  watchLinks?: WegKurz[]
}

export const ZAEHLER = ['gleicheAdresse', 'suchAdresse', 'deutschAngenommen'] as const
export type ZaehlerName = (typeof ZAEHLER)[number]
export type Fund = Record<ZaehlerName, number[]>

/** Suchseite statt Titelseite: Amazon-Suche oder ein `suche`/`search`-Pfad bzw. -Parameter. */
const SUCHE = /\/(?:suche|search|results)\b|[?&](?:search|search_query|q|query)=/i

export function istSuchAdresse(url: string): boolean {
  return SUCHADRESSE.test(url) || SUCHE.test(url)
}

function hatDoppelAdresse(streams: WegKurz[]): boolean {
  const schluessel = streams.filter((s) => s.url).map((s) => `${s.url}|${s.teilBereich?.von ?? ''}-${s.teilBereich?.bis ?? ''}`)
  return new Set(schluessel).size < schluessel.length
}

export function zaehleTitel(titel: readonly TitelKurz[]): Fund {
  const fund: Fund = { gleicheAdresse: [], suchAdresse: [], deutschAngenommen: [] }
  for (const t of titel) {
    const streams = t.streams ?? []
    const streamWege = (t.watchLinks ?? []).filter((w) => w.kind === 'stream')
    if (hatDoppelAdresse(streams)) fund.gleicheAdresse.push(t.id)
    if ([...streams, ...streamWege].some((w) => w.url && istSuchAdresse(w.url))) fund.suchAdresse.push(t.id)
    if (streams.some((s) => s.dub === true && s.dubAbgeleitet)) fund.deutschAngenommen.push(t.id)
  }
  return fund
}

export interface GrenzenStand {
  stand: string
  hoechstens: Record<ZaehlerName, number>
}

/** Zählername → Zeilen der Ratsche; ein Zähler über seiner Grenze meldet alle Kennungen, einer darunter die neue Grenze. */
export function zaehlerZeilen(fund: Fund, grenzen: GrenzenStand): string[] {
  const zeilen: string[] = []
  for (const name of ZAEHLER) {
    const anzahl = fund[name].length
    const grenze = grenzen.hoechstens[name]
    if (anzahl > grenze) zeilen.push(`  ⚠ WARNUNG Daten-Zähler ${name}: ${anzahl} Titel, mehr als die Grenze ${grenze} (Stand ${grenzen.stand}) — Kennungen: ${fund[name].join(', ')}`)
    else if (anzahl < grenze) zeilen.push(`  ⚠ WARNUNG Daten-Zähler ${name}: ${anzahl} Titel liegen unter der Grenze ${grenze}, Grenze in tools/daten-zaehler-grenzen.json auf ${anzahl} senken`)
  }
  return zeilen
}
