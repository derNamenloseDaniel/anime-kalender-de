/**
 * **Eine jüngere Messung des Anbieters hebt die Obergrenze eines alten Handbelegs** (24.12.2026, Overgeared).
 *
 * Ein Handbeleg „Folge 1–1 auf Deutsch“ hält den Stand seines Prüftags fest, der Bau las ihn als Grenze: Overgeared stand mit dem Beleg vom
 * 07.10. auf „1 von 12“, während der Crunchyroll-Katalog am 13.12. alle zwölf Folgen deutsch führte und der Kalender sie zeigte.
 *
 * Gehoben wird je Folge und nur mit einem gemessenen Ja: Was die Messung nicht deutsch führt, behält das Urteil des Handbelegs, ein Nein also
 * auch. Quelle ist allein der deutsche Crunchyroll-Katalog (`data/crunchyroll-dub.json`). JustWatch misst nicht beim Anbieter. ADN fehlt
 * absichtlich: Am 03.12.2026 trugen auf einen Schlag 509 alte Folgen `vde`, darunter 402 von One Piece, die drei Tage vorher keines hatten.
 */
import type { StreamLink, Title } from '../../shared/types.ts'
import { frischesteSerieJeKennung } from '../lib/cr-block-standardname.ts'
import { gleicherBlock } from '../lib/cr-nein-ueberholt.ts'
import { zerlege } from '../lib/cr-staffel-nummer.ts'
import { crunchyrollSeriesId } from '../lib/crunchyroll.ts'
import type { CrDubData, CrSerie, CrStaffel } from '../lib/crunchyroll-dub.ts'
import { vereinigeBereiche } from '../lib/dub-bereiche.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { log } from '../lib/util.ts'
import { staffelDesTitels } from './widerlegung-staffel.ts'

type BelegFuer = (titleId: number, plattform: StreamLink['platform'], url?: string) => DubCheck | undefined

/** Die Staffelnummer des Titels in seiner Reihe; allein in der Reihe ist er Staffel 1, als Teil einer Staffel hat er keine. */
function eigeneStaffel(title: Title, titles: Map<number, Title>): number | undefined {
  const mitReihe = title.franchiseId !== undefined && [...titles.values()].some((t) => t.id !== title.id && t.franchiseId === title.franchiseId)
  return mitReihe ? staffelDesTitels(title, titles.values()) : 1
}

/** Meint der Block genau diese Staffel: über den Namen oder, wo er nur „Staffel N“ heißt, über die Nummer in der Reihe? */
function blockGehoert(block: CrStaffel, title: Title, titles: Map<number, Title>): boolean {
  const namen = [title.titleDe, title.titleEn, title.titleRomaji].filter((n): n is string => Boolean(n))
  if (namen.some((n) => gleicherBlock(n, block.name))) return true
  const { nr, kern } = zerlege(block.name)
  return kern === '' && nr === eigeneStaffel(title, titles)
}

/**
 * Die deutschen Folgen dieser Staffel laut Katalog; leer, wo die Zuordnung nicht eindeutig ist. Eine durchlaufende Zählung (Staffel 3 als
 * Folge 25–36, The 100 Girlfriends) fällt heraus: Die Nummern beginnen dann nicht bei 1 oder reichen über die Folgenzahl.
 */
function gemesseneFolgen(serie: CrSerie, title: Title, titles: Map<number, Title>): number[] {
  const eigene = (serie.staffeln ?? []).filter((b) => b.deutscheFolgen?.length && blockGehoert(b, title, titles))
  if (eigene.length !== 1) return []
  const nummern = eigene[0]!.deutscheFolgen!.map((f) => Number(f.nummer)).filter((n) => Number.isInteger(n) && n > 0)
  return nummern.includes(1) && Math.max(...nummern) <= (title.episodes ?? 0) ? nummern : []
}

/** Hebt die Bereiche veralteter Crunchyroll-Handbelege an; gibt je gehobenem Weg den Tag der Messung zurück (für `belegtBis`). */
export function hebeHandbelegeAufMessung(titles: Map<number, Title>, crDub: CrDubData, belegFuer: BelegFuer): Map<StreamLink, string> {
  const gehoben = new Map<StreamLink, string>()
  const serien = frischesteSerieJeKennung(crDub)
  const kennungJeUrl = new Map(crDub.serien.map((s) => [s.url, s.seriesId]))
  for (const title of titles.values()) {
    for (const stream of title.streams) {
      if (stream.platform !== 'crunchyroll' || stream.dub !== true || !stream.dubRanges?.length) continue
      const beleg = belegFuer(title.id, stream.platform, stream.url)
      const serie = serien.get(kennungJeUrl.get(stream.url) ?? crunchyrollSeriesId(stream.url) ?? '')
      if (!beleg?.dubRanges?.length || !serie?.geprueftAm || serie.geprueftAm <= beleg.checkedAt) continue
      const alt = stream.dubRanges
      const neu = gemesseneFolgen(serie, title, titles).filter((n) => !alt.some((r) => r.dub && r.from <= n && n <= r.to))
      if (!neu.length) continue
      stream.dubRanges = vereinigeBereiche(alt, neu.map((n) => ({ from: n, to: n, dub: true })))
      gehoben.set(stream, serie.geprueftAm)
      stream.messTag = serie.geprueftAm
      log(`  ${title.id}: Crunchyroll-Messung vom ${serie.geprueftAm} ergänzt den Handbeleg vom ${beleg.checkedAt} um ${neu.length} deutsche Folgen`)
    }
  }
  return gehoben
}
