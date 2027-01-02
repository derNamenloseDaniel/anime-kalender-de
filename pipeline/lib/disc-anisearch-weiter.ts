/**
 * **aniSearch ist schon weiter** (02.01.2027, Bocchi the Rock! Vol. 2): Nannte die Seite einer Ausgabe unseren Tag früher selbst und nennt heute einen
 * späteren, dann wiederholt eine Meldung mit dem alten Tag nur den überholten Stand, auch wenn sie jünger ist. Gemessen an der Verschiebungstabelle vom
 * 19.12.2026 (14 AniMoon-Zeilen): 11 neue Tage standen dort schon ein bis drei Wochen vorher, 2 hatte aniSearch da bereits wieder verlassen.
 *
 * Verknüpft wird über den gemeinsamen früheren Tag, nicht über den Namen; deshalb gilt die Regel auch für Gesamtausgaben, die keine Nummer tragen.
 * Nicht gegen einen Shop oder Verlag in den Quellen (er muss liefern), nicht für eine Ausgabe ohne deutschen Ton, nie auf einen früheren Tag.
 */
import type { Release } from '../../shared/types.ts'
import type { DiscAusgabeRoh, DiscIndex } from './disc-ean.ts'
import { discNummer } from './disc-termin.ts'

export interface WeitererTag {
  datum: string
  url: string
}

const artikelZu = (a: DiscAusgabeRoh, index: DiscIndex): DiscIndex['artikel'][string] | undefined => index.artikel[/article\/(\d+)/.exec(a.url ?? '')?.[1] ?? '']

const nurMagazin = (r: Pick<Release, 'sources'>): boolean => r.sources.every((u) => /^https:\/\/(?:www\.)?(?:anime2you|anisearch)\.de\//.test(u))

/** 31.12. und „März 2027“ (Tag 00) sind Platzhalter, keine Tage. */
export const echterTag = (t: string): boolean => !/-(?:12-31|00)$/.test(t)

/** Ein Band im Namen muss derselbe sein; ohne Nummer genügt der gemeinsame frühere Tag. */
function gleicherBand(r: Pick<Release, 'name'>, a: DiscAusgabeRoh): boolean {
  const eigen = discNummer(r.name)
  const fremd = discNummer(a.kurz ?? '')
  return !eigen || (fremd?.art === eigen.art && fremd.nr === eigen.nr)
}

/** Der spätere Tag, den aniSearch heute für die Ausgabe nennt, deren früheren Tag wir zeigen; nur bei genau einem. */
export function weitererTag(r: Pick<Release, 'name' | 'titleId' | 'sources' | 'schedule'>, index: DiscIndex): WeitererTag | undefined {
  const unserer = r.schedule.firstEpisodeDate
  if (!unserer || !nurMagazin(r)) return undefined
  const ausgaben = (index.ausgaben[String(r.titleId)] ?? []).filter((a) => gleicherBand(r, a) && artikelZu(a, index)?.audio?.some((s) => s.startsWith('Deutsch')))
  /* Steht noch eine Ausgabe auf unserem Tag, kann es ihr Termin sein. */
  if (ausgaben.some((a) => a.datum === unserer)) return undefined
  const weiter = ausgaben.filter((a) => a.datum > unserer && echterTag(a.datum) && artikelZu(a, index)?.tageVorher?.includes(unserer))
  const ziel = weiter.find((a) => a.format === 'Blu-ray') ?? weiter[0]
  return ziel?.url && new Set(weiter.map((a) => a.datum)).size === 1 ? { datum: ziel.datum, url: ziel.url } : undefined
}

const schluessel = (titleId: number, url: string): string => `${titleId}|${url.replace(/\/$/, '')}`

/**
 * Meldungen, die für einen Titel nicht mehr der jüngste Stand sind: aniSearch ist für einen Band weiter, den sie nennen. Ihre übrigen Bände schlagen den
 * aniSearch-Tag dann auch nicht mehr (Takamine: Vol. 1 und 2 überholt, Vol. 3 stand sonst am selben Tag wie Vol. 2).
 */
export function ueberholteMeldungen(releases: Release[], index: DiscIndex): Set<string> {
  const weiter = releases.filter((r) => r.releaseType === 'disc' && weitererTag(r, index))
  return new Set(weiter.flatMap((r) => r.sources.map((u) => schluessel(r.titleId, u))))
}

export const istUeberholt = (ueberholt: ReadonlySet<string>, titleId: number, url: string): boolean => ueberholt.has(schluessel(titleId, url))
