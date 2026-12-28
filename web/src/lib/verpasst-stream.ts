import type { Release, StreamLink, Title } from '@shared/types.ts'
import { anbieterName } from '@shared/types.ts'
import { berlinToUtc } from '@shared/time.ts'
import { berechneAntwort } from '../components/detail/antwort-berechnen.ts'
import { titelMitTerminBereichen } from '../components/detail/stream-bereiche.ts'
import { verfuegbareFolgen } from '../components/detail/verfuegbare-folgen.ts'
import type { Dataset } from './data.ts'
import type { Verfuegbar } from './verpasst.ts'

/** Nennt der Weg eine deutsche Folge nach `bis`? Ohne Bereiche gilt der ganze Titel. */
const hatWeiteres = (w: StreamLink, bis: number): boolean => w.dub === true && (!w.dubRanges?.length || w.dubRanges.some((b) => b.dub && b.to > bis))

/** Erste deutsche Folge nach `bis` über alle Wege; ein Weg ohne Bereiche führt den ganzen Titel. */
const ersteNach = (wege: StreamLink[], bis: number): number =>
  Math.min(...wege.flatMap((w) => (w.dubRanges?.length ? w.dubRanges.filter((b) => b.dub && b.to > bis).map((b) => Math.max(b.from, bis + 1)) : [bis + 1])))

/** Anbieter der Wege; Kauf und Leihe nur, wenn es sonst keinen gibt. */
function anbieterVon(wege: StreamLink[]): string[] {
  const ohneKauf = wege.filter((w) => w.zugang !== 'kauf')
  return [...new Set((ohneKauf.length ? ohneKauf : wege).map((w) => anbieterName(w.platform)))]
}

interface Stand {
  folgen: number
  film: boolean
  imStream: boolean
  wege: StreamLink[]
}

const OHNE_RELEASES: Release[] = []

/** Was das Panel zu einem Titel sagt, unabhängig von „gesehen bis“. Gemerkt je Minute: „Verpasst?“ fragt bei jedem Zeichnen jeden Favoriten. */
const GEMERKT = new WeakMap<Title, { um: number; releases: Release[]; stand: Stand }>()
function standVon(roh: Title, releases: Release[], heute: string, jetzt: Date): Stand {
  const um = jetzt.getTime()
  const alt = GEMERKT.get(roh)
  if (alt && alt.um === um && alt.releases === releases) return alt.stand
  const title = titelMitTerminBereichen(roh, releases, jetzt) ?? roh
  const antwort = berechneAntwort({ title, releases, today: heute, jetzt })
  const wege = title.streams ?? []
  const stand: Stand = {
    folgen: verfuegbareFolgen(antwort, { title, releases, heute }) || 0,
    film: antwort?.art === 'film' || antwort?.art === 'filmDe',
    imStream: [...wege, ...(title.entfernteStreams ?? [])].some((w) => w.dub === true),
    wege,
  }
  GEMERKT.set(roh, { um, releases, stand })
  return stand
}

/**
 * **Was das Panel als verfügbar nennt**, für „Verpasst?“: dieselbe Zahl wie hinter „gesehen bis“ (`verfuegbareFolgen`). Viele Titel liegen im Stream, ohne
 * dass der Kalender je einen Termin dafür hatte (Black Clover: 170 Folgen, einziger Termin eine Disc).
 */
export function verfuegbarLautPanel(data: Pick<Dataset, 'titleById' | 'releasesByTitle'>, heute: string, uhr: string): Verfuegbar {
  const jetzt = berlinToUtc(heute, uhr)
  return (titelId, bis) => {
    const roh = data.titleById.get(titelId)
    if (!roh) return undefined
    const { folgen, film, imStream, wege } = standVon(roh, data.releasesByTitle.get(titelId) ?? OHNE_RELEASES, heute, jetzt)
    if (!folgen && !imStream) return undefined
    const weitere = wege.filter((w) => hatWeiteres(w, bis))
    return { folgen, wo: anbieterVon(weitere), ...(weitere.length > 0 && { ab: ersteNach(weitere, bis) }), film, imStream }
  }
}
