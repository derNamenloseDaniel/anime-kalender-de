import type { PlatformId, StreamLink, Title } from '../../shared/types.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { log } from '../lib/util.ts'

type BelegFuer = (titleId: number, plattform: PlatformId, url?: string, anzahlWege?: number) => DubCheck | undefined

/**
 * **Ein Hand-Ja gilt auch dem Weg, den eine JustWatch-Runde erst anlegt** (06.12.2026).
 *
 * Die Runde, die Handbelege anwendet (`09-2`), läuft vor den Runden, die aus JustWatch Wege anlegen (`11-2-2` bis `11-2-4`, ohne Urteil:
 * JustWatch ist kein Beleg). Ein Ja, das zu einem so entstandenen Weg gehört, blieb ohne Haken, und `check:handbelege` verwarf jeden
 * Bestandsbau: Suzume bei Disney+, Ja vom Anime2You-Automaten (Artikel 01.12.2026), Weg erst aus JustWatch.
 *
 * Nur ein **Ja** und nur Wege, die nicht schon vor den Runden da waren (`vorher`): Ein Nein verhindert den Weg schon beim Anlegen
 * (`handNein`), und was früher da war, hat `09-2` bereits beurteilt. Derselbe Lesepfad wie dort (`belegFuer`), damit Adresse und Vorrang gleich bleiben.
 * Gibt die Zahl der beurteilten Wege zurück.
 */
export function wendeHandJaAufNeueWegeAn(titles: Iterable<Title>, vorher: ReadonlySet<StreamLink>, belegFuer: BelegFuer): number {
  let beurteilt = 0
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      if (vorher.has(s) || s.dub !== undefined) continue
      const beleg = belegFuer(t.id, s.platform, s.url, (t.streams ?? []).filter((x) => x.platform === s.platform).length)
      if (beleg?.dub !== true) continue
      s.dub = true
      if (beleg.dubRanges?.length) s.dubRanges = beleg.dubRanges.map((r) => ({ from: r.from, to: r.to, dub: r.dub }))
      beurteilt++
    }
  }
  if (beurteilt) log(`${beurteilt} aus JustWatch angelegte Wege tragen das Hand-Ja ihres Belegs`)
  return beurteilt
}
