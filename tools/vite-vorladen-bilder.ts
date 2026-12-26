import { MOSAIK_GANZ_IM_BILD } from '../shared/entdecken-mosaik.ts'
import { kinoFilmeAus } from '../shared/kino-filme.ts'
import type { StartKopf } from '../shared/start-koepfe.ts'
import { addDays } from '../shared/time.ts'
import { coverBild, KINO_COVER_BREITE, MOSAIK_COVER_BREITE } from '../web/src/lib/cover.ts'
import { KACHEL_BILD_HOCH, kachelCover } from '../web/src/lib/kachel-bild.ts'
import type { KopfBild, KopfBilder } from './vite-vorladen.ts'

/**
 * Die Bilder, die das Vorlade-Skript für die Datenbank mitholt (`bilderSkript` in `tools/vite-vorladen.ts`, N-843): die Cover der ersten `KACHEL_BILD_HOCH` Titel der
 * Kopfdatei (`datenbank-kopf.json`), also der Kacheln, die die Datenbank sofort und mit hohem Vorrang lädt (`kachelBildPlan`). `src`, `srcSet` und `sizes` kommen von
 * `kachelCover`, derselben Funktion wie die Kachel (`web/src/components/db-karte-teile.tsx`): nur dann nimmt der Browser das vorgeladene Bild für die Kachel.
 * Titel ohne Cover zählen nicht mit (die Kachel zeigt dann keins).
 */
export function kopfBilder(titel: readonly { coverImage?: string }[], anzahl: number = KACHEL_BILD_HOCH): { src: string; srcSet?: string; sizes?: string }[] {
  const bilder: { src: string; srcSet?: string; sizes?: string }[] = []
  for (const t of titel.slice(0, anzahl)) {
    const { src, srcSet, sizes } = kachelCover(t.coverImage)
    if (src) bilder.push({ src, ...(srcSet ? { srcSet } : {}), ...(sizes ? { sizes } : {}) })
  }
  return bilder
}

/**
 * Das größte Bild von „News“ (Cover des ersten Films im Karussell, am Tag des Baus und am Tag danach; derselbe Film an beiden steht einmal, ohne Tag) und von
 * „Entdecken“. Dieselben Funktionen und Breiten wie `KinoKarte` und `Cover`: nur dann nimmt der Browser das vorgeladene Bild.
 */
export function kopfAnsichtBilder({ news, entdecken }: { news?: StartKopf; entdecken?: StartKopf }, stand: string): KopfBilder {
  const bild = (tag: string, titel: { coverImage?: string } | undefined, breite: number): [string, KopfBild][] => {
    const { src, srcSet, sizes } = coverBild(titel?.coverImage, breite)
    return src ? [[tag, { src, srcSet, sizes }]] : []
  }
  const ersterFilm = (kopf: StartKopf, tag: string) => {
    const jeId = new Map(kopf.titles.filter((t) => !t.genres.includes('Ecchi')).map((t) => [t.id, t])) // das Karussell blendet sie aus
    return kinoFilmeAus(kopf.releases, tag).flatMap((f) => jeId.get(f.titelId) ?? [])[0]
  }
  const bilder: KopfBilder = {}
  if (news) {
    const morgen = addDays(stand, 1)
    const [erster, zweiter] = [ersterFilm(news, stand), ersterFilm(news, morgen)]
    bilder.news = erster === zweiter ? bild('', erster, KINO_COVER_BREITE) : [...bild(stand, erster, KINO_COVER_BREITE), ...bild(morgen, zweiter, KINO_COVER_BREITE)]
  }
  if (entdecken) bilder.entdecken = MOSAIK_GANZ_IM_BILD.flatMap((i) => bild('', entdecken.titles[i], MOSAIK_COVER_BREITE))
  return bilder
}
