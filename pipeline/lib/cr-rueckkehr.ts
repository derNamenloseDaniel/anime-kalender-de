/**
 * **Eine gemeldete Rückkehr macht die Serie sofort fällig** (Issue 8043, Demon Slayer): Die deutsche Tonspur der ersten Staffel kam am 22.12.
 * zurück, gelesen war die Serie am 21.12. Eine zurückgekehrte Spur ist keine neue Folge, also sah der Katalogfund sie nicht; die nächste
 * Wiedervorlage wäre erst nach der Frist von 28 Tagen gekommen, und bis dahin blieb der Weg ohne Sprachangabe.
 */
import type { Geschichten, Release, Title } from '../../shared/types.ts'
import type { CrSerie } from './crunchyroll-dub.ts'

type TitelWege = Pick<Title, 'id' | 'streams' | 'entfernteStreams'>
type ReleaseRueckkehr = Pick<Release, 'titleId' | 'platform' | 'rueckkehr' | 'schedule'>

/** Tag der jüngsten Crunchyroll-Rückkehr je Titel: belegte Geschichte und Releases mit `rueckkehr`, nur bis `heute`. */
function rueckkehrJeTitel(geschichten: Geschichten, releases: readonly ReleaseRueckkehr[], heute: string): Map<number, string> {
  const je = new Map<number, string>()
  const merke = (id: number, am: string | undefined): void => {
    if (am && am <= heute && am > (je.get(id) ?? '')) je.set(id, am)
  }
  for (const [id, eintraege] of Object.entries(geschichten)) {
    for (const e of eintraege) if (e.art === 'rueckkehr' && e.platform === 'crunchyroll') merke(Number(id), e.am)
  }
  for (const r of releases) if (r.rueckkehr && r.platform === 'crunchyroll') merke(r.titleId, r.schedule.firstEpisodeDate)
  return je
}

/** Dieselbe Auskunft je Serienkennung, über die Crunchyroll-Adressen der Titel (auch die entfernten). */
export function rueckkehrSeitJeSerie(
  titles: readonly TitelWege[],
  geschichten: Geschichten,
  releases: readonly ReleaseRueckkehr[],
  bestand: ReadonlyMap<string, CrSerie>,
  heute: string,
): Map<string, string> {
  const jeTitel = rueckkehrJeTitel(geschichten, releases, heute)
  const jeSerie = new Map<string, string>()
  for (const t of titles) {
    const am = jeTitel.get(t.id)
    if (!am) continue
    for (const s of [...t.streams, ...(t.entfernteStreams ?? [])]) {
      if (s.platform !== 'crunchyroll') continue
      const id = bestand.get(s.url)?.seriesId ?? /\/series\/([A-Z0-9]+)/i.exec(s.url)?.[1]
      if (id && am > (jeSerie.get(id) ?? '')) jeSerie.set(id, am)
    }
  }
  return jeSerie
}
