import type { AniListMedia } from '../lib/anilist.ts'
import { setzeAb18Sperre } from '../lib/ab18-bild.ts'
import { ladeKatalogEintraege } from '../lib/katalog-eingefroren.ts'
import { log } from '../lib/util.ts'
import { alle, ANISEARCH_ID_BASIS, setzeZusatzPaare } from './anisearch-titel.ts'

type Eintrag = { mal?: number; a18?: 1 }
type Medium = Pick<AniListMedia, 'id' | 'idMal' | 'isAdult'>

/**
 * **Ein AniList-Titel ab 18 und seine aniSearch-Seite sind ein Werk.** Solange `isAdult` sperrte, hat kein Abruf sie verbunden; ohne das Paar
 * stünde derselbe Anime zweimal da (AniList-Titel und aniSearch-Zeile). Verbunden wird nur über die MAL-Kennung, die aniSearch selbst am Eintrag
 * nennt, und nur bei genau einer Seite je Kennung.
 */
export function ab18Paare(medien: Medium[], eintraege: Record<string, Eintrag>): [anilist: number, anisearchId: number][] {
  const seiten = new Map<number, number[]>()
  for (const [asId, e] of Object.entries(eintraege)) if (e.mal) seiten.set(e.mal, [...(seiten.get(e.mal) ?? []), Number(asId)])
  return medien.flatMap((m) => {
    const treffer = m.isAdult && m.idMal ? seiten.get(m.idMal) : undefined
    return treffer?.length === 1 ? [[m.id, treffer[0]!] as [number, number]] : []
  })
}

/** Alle Titelkennungen ab 18: AniList `isAdult` (Titel und Katalog), die aniSearch-Zeilen dazu und die mit Vermerk `a18`. */
export function ab18Kennungen(medien: Medium[], eintraege: Record<string, Eintrag>, katalog: { id: number; ab18?: boolean }[]): number[] {
  const mal = new Set(medien.flatMap((m) => (m.isAdult && m.idMal ? [m.idMal] : [])))
  return [
    ...medien.filter((m) => m.isAdult).map((m) => m.id),
    ...katalog.filter((e) => e.ab18).map((e) => e.id),
    ...Object.entries(eintraege).filter(([, e]) => e.a18 || (e.mal && mal.has(e.mal))).map(([asId]) => ANISEARCH_ID_BASIS + Number(asId)),
  ]
}

/** Vor den aniSearch-Zeilen: meldet die Paare und die Bildsperre an. */
export function bereiteAb18Vor(medien: (AniListMedia | undefined)[]): void {
  /* MyDubList und by-id überschneiden sich: jede Kennung nur einmal paaren. */
  const echte = [...new Map(medien.flatMap((m) => (m?.id ? [[m.id, m] as const] : []))).values()]
  const paare = ab18Paare(echte, alle())
  setzeZusatzPaare(paare)
  const gesperrt = setzeAb18Sperre(ab18Kennungen(echte, alle(), ladeKatalogEintraege()))
  log(`Ab 18: ${paare.length} AniList-Titel mit ihrer aniSearch-Seite verbunden, ${gesperrt} Kennungen ohne Bild (ungeprüft)`)
}
