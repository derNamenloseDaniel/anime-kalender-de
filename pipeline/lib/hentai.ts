import { readJson } from './util.ts'

/**
 * **Die eine Regel „ist Hentai"** (Daniel, 25.12.2026, F194): Draußen bleibt nur, was aniSearch (Hauptgenre oder Schlagwort „Hentai") oder
 * AniList (Genre „Hentai") so führt; widersprechen sich die Quellen, bleibt der Titel draußen. „Keine Jugendfreigabe" (aniSearch) und
 * `isAdult` (AniList) sperren allein nicht; sie entscheiden nur, ob ein Bild erst angesehen werden muss (`ab18-bild.ts`).
 */
export const AUSGELASSEN = 'data/anisearch-eintraege-ausgelassen.json'

/** Warum der Sammler eine aniSearch-Kennung nicht führt; `ohne-antwort`: die API liefert sie nicht mehr. */
export type AuslassGrund = 'hentai' | 'hentai-anilist' | 'unnoetig' | 'ohne-antwort'
export type Ausgelassen = Record<string, { g: AuslassGrund; mal?: number }>

type AniSearchRoh = { genres?: { main?: string[]; tags?: string[] } }

export const istHentaiAniSearch = (r: AniSearchRoh): boolean => [...(r.genres?.main ?? []), ...(r.genres?.tags ?? [])].some((g) => /hentai/i.test(g))

export const istHentaiAniList = (m: { genres?: string[] | null }): boolean => (m.genres ?? []).includes('Hentai')

/** Was aniSearch als Hentai führt, als aniSearch- und MAL-Kennungen (aus der Liste der Ausgelassenen). */
export type HentaiKennungen = { ids: Set<number>; mal: Set<number> }

export function hentaiLautAniSearch(liste: Ausgelassen = readJson<Ausgelassen>(AUSGELASSEN, {})): HentaiKennungen {
  const laut: HentaiKennungen = { ids: new Set(), mal: new Set() }
  for (const [id, e] of Object.entries(liste)) {
    if (e.g !== 'hentai') continue
    laut.ids.add(Number(id))
    if (e.mal) laut.mal.add(e.mal)
  }
  return laut
}

/** Welche Quelle einen AniList-Titel als Hentai führt; `undefined`: keine. `anisearchId` ist die zugeordnete aniSearch-Seite, wo es eine gibt. */
export function hentaiGrund(m: { idMal?: number | null; genres?: string[] | null }, laut: HentaiKennungen, anisearchId?: number): 'AniList' | 'aniSearch' | undefined {
  if (istHentaiAniList(m)) return 'AniList'
  return (m.idMal && laut.mal.has(m.idMal)) || (anisearchId && laut.ids.has(anisearchId)) ? 'aniSearch' : undefined
}
