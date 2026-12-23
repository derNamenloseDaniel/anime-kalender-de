import type { StreamLink, Title } from '@shared/types.ts'
import { anbieterName } from '@shared/types.ts'
import { berlinToUtc } from '@shared/time.ts'
import { berechneAntwort } from '../components/detail/antwort-berechnen.ts'
import { titelMitTerminBereichen } from '../components/detail/stream-bereiche.ts'
import { verfuegbareFolgen } from '../components/detail/verfuegbare-folgen.ts'
import type { Dataset } from './data.ts'
import type { Verfuegbar } from './verpasst.ts'

/** Nennt der Weg eine deutsche Folge nach `bis`? Ohne Bereiche gilt der ganze Titel. */
const hatWeiteres = (w: StreamLink, bis: number): boolean => w.dub === true && (!w.dubRanges?.length || w.dubRanges.some((b) => b.dub && b.to > bis))

/** Anbieter mit Folgen nach `bis`; Kauf und Leihe nur, wenn es sonst keinen gibt. */
function anbieterAb(title: Title, bis: number): string[] {
  const wege = (title.streams ?? []).filter((w) => hatWeiteres(w, bis))
  const ohneKauf = wege.filter((w) => w.zugang !== 'kauf')
  return [...new Set((ohneKauf.length ? ohneKauf : wege).map((w) => anbieterName(w.platform)))]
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
    const releases = data.releasesByTitle.get(titelId) ?? []
    const title = titelMitTerminBereichen(roh, releases, jetzt) ?? roh
    const antwort = berechneAntwort({ title, releases, today: heute, jetzt })
    const folgen = verfuegbareFolgen(antwort, { title, releases, heute })
    const imStream = [...(title.streams ?? []), ...(title.entfernteStreams ?? [])].some((w) => w.dub === true)
    if (!folgen && !imStream) return undefined
    return { folgen: folgen || 0, wo: anbieterAb(title, bis), film: antwort?.art === 'film' || antwort?.art === 'filmDe', imStream }
  }
}
