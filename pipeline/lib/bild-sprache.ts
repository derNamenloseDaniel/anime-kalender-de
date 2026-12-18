import type { Title } from '../../shared/types.ts'

/** Was die Regel aus einem Eintrag in `data/tmdb-poster.json` liest (`PlakatEintrag`; eigener Typ, damit der Bau den Abrufcode nicht importiert). */
export type PlakatWahl = { p: string; l: string | null; nurJa?: true }

/** Bestandseintrag eines Bildes: `undefined` = nie gesucht, `null` = TMDB hat keins. */
export type BildLookup<T> = (id: number) => T | null | undefined

/** Ein Bildbestand wie der Bau ihn liest: was `gilt` gegenüber `roh` verwirft (geteilter Film), hat für den Titel kein Bild (`null`). */
export function alsLookup<T>(roh: Record<string, T | null>, gilt: Record<string, T | null>): BildLookup<T> {
  return (id) => (String(id) in roh && !(String(id) in gilt) ? null : gilt[String(id)])
}

/**
 * Titel, für die belegt ist, dass TMDB dort kein eigenes Werk führt, bekommen nie einen Bildabruf (`holeBanner` fragt nur Titel mit Kennung, die
 * Plakatsuchen nehmen sie über `ohneKennungen` aus): „nie gesucht“ ist für sie falsch, TMDB hat kein Bild (`null`). Ein vorhandener Eintrag gewinnt.
 * Ein `miss` ohne Kennung genügt als Beleg nicht: er heißt nur „Namensabgleich fand nichts“ oder „Suche scheiterte“.
 */
export function bildOhneTmdbWerk<T>(bild: BildLookup<T>, ohneWerk: ReadonlySet<number>): BildLookup<T> {
  return (id) => {
    const eintrag = bild(id)
    return eintrag === undefined && ohneWerk.has(id) ? null : eintrag
  }
}

/** Grund, warum ein Bild mit fremder Schrift zu Recht steht. */
export const KEINE_LESBARE = 'keine-lesbare-fassung'

/**
 * Die Bilder eines Titels mit japanischer Schrift oder als AniList-Key-Visual: je Bild, ob es nachweislich keine lesbare TMDB-Fassung gibt.
 * Leer = kein solches Bild. Gemessen wird nur, was belegt ist: die Sprache des gewählten TMDB-Plakats und die Herkunft AniList.
 */
export function fremdeBilder(t: Title, plakat: BildLookup<PlakatWahl>, banner: BildLookup<{ p: string }>, serienbildFremd: (t: Title) => boolean): boolean[] {
  const aus: boolean[] = []
  const cover = t.coverImage ?? ''
  const p = plakat(t.id)
  if (cover.includes('image.tmdb.org') && p && cover.endsWith(p.p) && p.l === 'ja') aus.push(p.nurJa === true)
  if (cover.includes('anilist.co')) aus.push(p === null)
  // Ein übernommenes Banner (`bannerVon`) zählt beim Spender, nicht noch einmal beim Empfänger.
  // Hat TMDB nur das Serienbild einer größeren Serie (`serienbildFremd`), zeigt der Bau das AniList-Banner (`wechsel`, `bannerEntscheidung`): für genau diesen Teil gibt es bei TMDB nachweislich keine lesbare Fassung, wie bei „kein Banner“. Nie gesucht (`undefined`) bleibt offen.
  if (t.bannerVon === undefined && t.bannerImage?.includes('anilist.co')) {
    const tmdb = banner(t.id)
    aus.push(tmdb === null || (tmdb !== undefined && serienbildFremd(t)))
  }
  // Das Serienbild einer anderen Staffel (`serienbildFremd`), das mangels AniList-Banner stehen bleibt: nie ohne Grund, also offen.
  if (t.bannerVon === undefined && t.bannerImage?.includes('image.tmdb.org') && serienbildFremd(t)) aus.push(false)
  return aus
}
