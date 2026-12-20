import { KACHEL_BILD_HOCH, kachelCover } from '../web/src/lib/kachel-bild.ts'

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
