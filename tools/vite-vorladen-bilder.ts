import { MOSAIK_GANZ_IM_BILD } from '../shared/entdecken-mosaik.ts'
import { aufmacherAus } from '../shared/news-aufmacher.ts'
import type { StartKopf } from '../shared/start-koepfe.ts'
import { addDays } from '../shared/time.ts'
import { coverBild, MOSAIK_COVER_BREITE, MOSAIK_DICHTE } from '../web/src/lib/cover.ts'
import { KACHEL_BILD_HOCH, kachelCover } from '../web/src/lib/kachel-bild.ts'
import { aufmacherBild } from '../web/src/lib/news-bild.ts'
import type { KopfBild, KopfBilder } from './vite-vorladen.ts'

/**
 * Die Bilder, die das Vorlade-Skript für die Datenbank mitholt (`bilderSkript` in `tools/vite-vorladen.ts`, N-843): die Cover der ersten `KACHEL_BILD_HOCH` Titel der
 * Kopfdatei (`datenbank-kopf.json`), also der Kacheln mit hohem Vorrang (`kachelBildPlan`): Das erste lädt das Skript, zum Rechner des zweiten verbindet es nur. `src`, `srcSet` und `sizes` kommen von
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
 * Das größte Bild von „News“ (die große Kachel, am Tag des Baus und am Tag danach; dasselbe Bild an beiden steht einmal, ohne Tag) und von
 * „Entdecken“. Dieselben Funktionen und Breiten wie `NewsAufmacher` und `Cover`: nur dann nimmt der Browser das vorgeladene Bild.
 */
export function kopfAnsichtBilder({ news, entdecken }: { news?: StartKopf; entdecken?: StartKopf }, stand: string): KopfBilder {
  const bilder: KopfBilder = {}
  const eintrag = (tag: string, { src, srcSet, sizes }: { src?: string; srcSet?: string; sizes?: string } = {}): [string, KopfBild][] => (src ? [[tag, { src, srcSet, sizes }]] : [])
  const grosseKachel = (kopf: StartKopf, tag: string) => {
    const weg = new Set(kopf.titles.filter((t) => t.genres.includes('Ecchi')).map((t) => t.id)) // die Seite blendet sie aus
    const erster = aufmacherAus(kopf.news ?? [], tag, (id) => weg.has(id))[0]
    return erster && aufmacherBild(erster.e)
  }
  if (news) {
    const morgen = addDays(stand, 1)
    const [erstes, zweites] = [grosseKachel(news, stand), grosseKachel(news, morgen)]
    bilder.news = erstes?.src === zweites?.src ? eintrag('', erstes) : [...eintrag(stand, erstes), ...eintrag(morgen, zweites)]
  }
  if (entdecken) bilder.entdecken = MOSAIK_GANZ_IM_BILD.flatMap((i) => eintrag('', coverBild(entdecken.titles[i]?.coverImage, MOSAIK_COVER_BREITE, undefined, MOSAIK_DICHTE)))
  return bilder
}
