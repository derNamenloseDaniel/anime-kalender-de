/**
 * **Eine Rückkehr macht eine ältere Messung ungültig** (Issue 8043): Liegt der letzte Handbeleg eines Wegs vor der belegten Rückkehr zum selben
 * Anbieter, galt er dem Angebot davor. Der Titel kommt wieder auf die Prüfliste (`tools/verdacht-ungemessene-folgen.mjs`), und bis zur neuen
 * Messung steht der Weg als „laut Anime2You“ ohne Folgenangabe da: weder „nur Folge 24“ noch „alle Folgen“.
 *
 * Rückkehr ist ein Eintrag `rueckkehr` der belegten Geschichte oder ein Release mit `rueckkehr` (`data/curated/`, Sammelartikel).
 */
import { magazineVon, type StandBeleg } from './anbieter-stand.ts'
import type { Geschichten, Release, ReleaseEvent, Title } from './types.ts'

export interface Rueckkehr {
  titleId: number
  platform: string
  /** Tag der jüngsten Rückkehr bis heute. */
  am: string
  /** Das Magazin, das sie nennt. */
  quelle?: string
}

export interface VorRueckkehrGemessen extends Rueckkehr {
  /** Tag der letzten Messung, älter als `am`. */
  gemessen: string
}

export interface RueckkehrBeleg extends StandBeleg {
  nachgemessenAm?: string
  dubRanges?: unknown[]
}

type ReleaseRueckkehr = Pick<Release, 'titleId' | 'platform' | 'rueckkehr' | 'sources' | 'schedule'>

const schluessel = (titleId: number, platform: string): string => `${titleId}|${platform}`

/** Je Titel und Anbieter die jüngste Rückkehr bis `heute`; eine widerlegte oder von einem späteren Abgang überholte zählt nicht. */
export function rueckkehren(geschichten: Geschichten, releases: readonly ReleaseRueckkehr[], heute: string): Map<string, Rueckkehr> {
  const je = new Map<string, Rueckkehr>()
  const merke = (titleId: number, platform: string, am: string, quellen: readonly string[]): void => {
    const k = schluessel(titleId, platform)
    if (am > heute || am <= (je.get(k)?.am ?? '')) return
    const quelle = magazineVon(quellen)[0]
    je.set(k, { titleId, platform, am, ...(quelle ? { quelle } : {}) })
  }
  for (const [id, eintraege] of Object.entries(geschichten)) {
    for (const e of eintraege) {
      if (e.art !== 'rueckkehr' || !e.platform) continue
      const ueberholt = eintraege.some(
        (x) => x.platform === e.platform && ((x.art === 'messung' && x.widerlegt === e.am) || (x.art === 'abgang' && x.am > e.am && x.am < heute)),
      )
      if (!ueberholt) merke(Number(id), e.platform, e.am, [e.beleg.url])
    }
  }
  for (const r of releases) {
    if (r.rueckkehr && r.schedule.firstEpisodeDate) merke(r.titleId, r.platform, r.schedule.firstEpisodeDate, r.sources)
  }
  return je
}

/** Der jüngste Tag, an dem jemand für diesen Titel und Anbieter etwas über Deutsch oder die Verfügbarkeit gesagt hat. */
function zuletztGemessen(belege: readonly RueckkehrBeleg[]): Map<string, string> {
  const je = new Map<string, string>()
  for (const b of belege) {
    /* Ein Eintrag nur mit Adresse ist keine Messung, ein Artikel auch nicht. */
    if (b.nurArtikel) continue
    if (b.dub === undefined && b.available === undefined && !b.dubRanges?.length) continue
    const [am, nach] = [String(b.checkedAt ?? '').slice(0, 10), String(b.nachgemessenAm ?? '').slice(0, 10)]
    const tag = nach > am ? nach : am
    const k = schluessel(b.anilistId, b.platform)
    if (tag > (je.get(k) ?? '')) je.set(k, tag)
  }
  return je
}

/** Titel und Anbieter, deren letzte Messung vor der Rückkehr liegt. Ohne jede Messung gibt es nichts, was überholt wäre. */
export function vorRueckkehrGemessen(
  geschichten: Geschichten,
  releases: readonly ReleaseRueckkehr[],
  belege: readonly RueckkehrBeleg[],
  heute: string,
): Map<string, VorRueckkehrGemessen> {
  const gemessen = zuletztGemessen(belege)
  const raus = new Map<string, VorRueckkehrGemessen>()
  for (const [k, r] of rueckkehren(geschichten, releases, heute)) {
    const tag = gemessen.get(k)
    if (tag && tag < r.am) raus.set(k, { ...r, gemessen: tag })
  }
  return raus
}

/** Der Tag einer Messung am Weg (`hand@2026-08-22`, `katalog@…`); `artikel@…` ist keine. */
const belegTag = (dubBeleg: string | undefined): string => /^(?:hand|katalog)@(\d{4}-\d\d-\d\d)$/.exec(dubBeleg ?? '')?.[1] ?? ''

/**
 * Nimmt den betroffenen Wegen die Folgenangabe und kennzeichnet sie samt den Terminen ab der Rückkehr. Ein Weg mit eigenem Beleg seit der
 * Rückkehr (Katalog) bleibt. Gibt die Zahl der gekennzeichneten Wege zurück.
 */
export function kennzeichneNachzumessen(
  { releases, events, titles }: { releases: Release[]; events: ReleaseEvent[]; titles: ReadonlyMap<number, Title> },
  offen: ReadonlyMap<string, VorRueckkehrGemessen>,
): number {
  let wege = 0
  for (const { titleId, platform, am, quelle } of offen.values()) {
    for (const s of titles.get(titleId)?.streams ?? []) {
      if (s.platform !== platform || s.dub !== true || belegTag(s.dubBeleg) >= am) continue
      delete s.dubRanges
      s.nachzumessen = true
      if (quelle) s.gemeldet = quelle
      wege++
    }
    if (!quelle) continue
    const slugs = new Set<string>()
    for (const r of releases) {
      if (r.titleId !== titleId || r.platform !== platform || (r.schedule.firstEpisodeDate ?? '') < am) continue
      r.gemeldet = quelle
      slugs.add(r.slug)
    }
    for (const e of events) if (slugs.has(e.releaseSlug)) e.gemeldet = quelle
  }
  return wege
}
