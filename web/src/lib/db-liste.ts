import type { Release, Title } from '@shared/types.ts'
import { RELEVANZ_REIHENFOLGE, gruppiereNachRelevanz, istGruppiert, type RelevanzArt } from './db-relevanz.ts'
import { sortiereNachTitel } from './titel-sortierung.ts'
import { teileDemnaechst, type Bereich } from './db-demnaechst.ts'

interface Kachel {
  main: Title
  members: Title[]
}

/** Eine Kachel der Liste; in der Gruppenansicht mit ihrer Gruppe und, wo bekannt, dem Start der deutschen Fassung. */
export type ListenEintrag = Kachel & { art?: RelevanzArt; ab?: string; titelId?: number; staffel?: string; bereich?: Bereich; auchDisc?: boolean; zeitraum?: string }

/** Kacheln je Gruppe und, unter „Demnächst“, je Bereich (die Namen beider Mengen überschneiden sich nicht). */
export type ListenZahlen = Partial<Record<RelevanzArt | Bereich, number>>

/**
 * Bringt die Kacheln der Datenbank in die gewählte Reihenfolge. „Relevanz" ohne Suche gruppiert (`zahlen`: Kacheln je
 * Gruppe); mit Suche bleibt die Eingabe in Treffergüte stehen, die anderen Wahlen sortieren die Kacheln selbst.
 */
export function ordneListe(
  base: Kachel[],
  sort: string,
  suche: string,
  releasesByTitle: Map<number, Release[]>,
  today: string,
): { liste: ListenEintrag[]; zahlen: ListenZahlen } {
  const zahlen: ListenZahlen = {}
  if (istGruppiert(sort, suche)) {
    const liste: ListenEintrag[] = []
    const { bald, rest } = teileDemnaechst(gruppiereNachRelevanz(base, releasesByTitle, today), base, releasesByTitle, today)
    for (const art of RELEVANZ_REIHENFOLGE) {
      if (art === 'bald') {
        if (bald.length) zahlen.bald = bald.length
        for (const e of bald) {
          zahlen[e.bereich] = (zahlen[e.bereich] ?? 0) + 1
          liste.push({ ...e, art })
        }
        continue
      }
      for (const e of rest.find((g) => g.art === art)?.eintraege ?? []) {
        zahlen[art] = (zahlen[art] ?? 0) + 1
        liste.push({ ...e.gruppe, art, ab: e.ab, titelId: e.titelId, staffel: e.staffel })
      }
    }
    return { liste, zahlen }
  }
  if (sort === 'titel') sortiereNachTitel(base)
  else if (sort === 'jahr') base.sort((a, b) => (b.main.jpYear ?? 0) - (a.main.jpYear ?? 0))
  else if (sort === 'score') base.sort((a, b) => (b.main.score ?? 0) - (a.main.score ?? 0))
  return { liste: base, zahlen }
}
