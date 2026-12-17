/**
 * **Restliste der Disc-Kauflinks ohne ASIN** (`npm run data:disc:asin-offen`, nach einem Bau): Disc-Termine ohne Kauflink und
 * Titel, deren deutsche Ausgabe eine EAN, aber keine bekannte ASIN hat. Ein lokaler Lauf löst sie über amazon.de auf (aus der
 * Cloud gesperrt) und trägt `EAN → ASIN` in `data/disc-asin.json` ein; der nächste Bau setzt dann die Produktseite
 * (`lib/disc-ean.ts`). Liest `public/data` (Kennung `ak`, die Ausgaben sind nach AniList-Kennung `al` geordnet). Kein Abruf.
 */
import { pathToFileURL } from 'node:url'
import { discEan, discIndexLaden } from './lib/disc-ean.ts'
import { ergaenzeEanHaendlerWege } from './lib/disc-haendler-weg.ts'
import { readJson, writeJson } from './lib/util.ts'
import { todayIso } from '../shared/time.ts'
import type { Release, Title } from '../shared/types.ts'

export interface AsinOffen {
  stand: string
  termine: { slug: string; titel: string; datum: string; ean?: string }[]
  titel: { al: number; titel: string; ean: string }[]
}

export function asinOffen(releases: Release[], titles: Title[], index = discIndexLaden(), stand = todayIso()): AsinOffen {
  const al = new Map(titles.map((t) => [t.id, t.al ?? t.id]))
  const termine = releases
    .filter((r) => r.releaseType === 'disc' && !r.buyUrl)
    .map((r) => {
      const datum = r.schedule.firstEpisodeDate ?? ''
      const ean = discEan(index, al.get(r.titleId), datum)
      return { slug: r.slug, titel: r.name, datum, ...(ean ? { ean } : {}) }
    })
  // Kopien: der Weg wird nur an ihnen gesetzt (neues Feld), der Bestand bleibt unverändert.
  const kopien = titles.map((t) => ({ ...t, id: t.al ?? t.id }))
  const titel = ergaenzeEanHaendlerWege(kopien, index).ohneAsin.map(({ id, name, ean }) => ({ al: id, titel: name, ean }))
  return { stand, termine, titel }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = readJson<Release[] | { releases: Release[] }>('public/data/releases.json', [])
  const t = readJson<Title[] | { titles: Title[] }>('public/data/titles.json', [])
  const offen = asinOffen(Array.isArray(r) ? r : r.releases, Array.isArray(t) ? t : t.titles)
  writeJson('data/disc-asin-offen.json', offen, true)
  console.log(`Disc ohne ASIN: ${offen.termine.length} Termine (${offen.termine.filter((x) => x.ean).length} mit EAN), ${offen.titel.length} Titel → data/disc-asin-offen.json`)
}
