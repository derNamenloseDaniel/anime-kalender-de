import type { Release, Title } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { readJson } from './util.ts'

type Lesung = Pick<GespeicherterVorschlag, 'titel' | 'zitat' | 'art' | 'plattform' | 'datum' | 'quelle'>

/** Artikel, Anbieter und Starttag → die Titel, deren Start der Artikel dort „weltweit exklusiv“ nennt. */
export type ExklusivBelege = ReadonlyMap<string, readonly string[]>

/** „exklusiv“ allein genügt nicht: Es kann „exklusiv in Deutschland“ oder „exklusive Vorpremiere“ heißen. */
const WELTWEIT_EXKLUSIV = /\bweltweit\s+exklusiv\b|\bexklusiv\s+weltweit\b/i

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
const schluessel = (artikel: string, anbieter: string, tag: string): string => `${artikel}|${anbieter}|${tag}`

export function exklusivBelege(lesungen: readonly Lesung[]): ExklusivBelege {
  const belege = new Map<string, string[]>()
  for (const l of lesungen) {
    if (l.art !== 'start' || !l.plattform || !l.datum || !WELTWEIT_EXKLUSIV.test(l.zitat)) continue
    const k = schluessel(l.quelle, l.plattform, l.datum)
    belege.set(k, [...(belege.get(k) ?? []), glatt(l.titel)])
  }
  return belege
}

/** Die Belege aus Claudes Lesung der Anime2You-Artikel. Sie verfallen nach 90 Tagen; dann trägt der aniSearch-Tag die Marke (`istErstausgabe`). */
export const ladeExklusivBelege = (): ExklusivBelege =>
  exklusivBelege(readJson<{ vorschlaege?: GespeicherterVorschlag[] }>('data/proposals/anime2you-extraktion.json', {}).vorschlaege ?? [])

/** Der Artikel, der genau diesen Termin „weltweit exklusiv“ nennt: gleicher Artikel, Anbieter, Tag und Titel. */
export function exklusivLaut(release: Release, title: Title, belege: ExklusivBelege): string | undefined {
  const namen = [title.titleDe, title.titleEn, title.titleRomaji].filter((n): n is string => Boolean(n)).map(glatt)
  return release.sources?.find((s) => belege.get(schluessel(s, release.platform, release.schedule.firstEpisodeDate))?.some((n) => namen.includes(n)))
}
