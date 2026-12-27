import type { NewsEintrag } from '@shared/types.ts'
import { coverBild } from './cover.ts'

/**
 * Die Breite, für die der Browser das Banner der großen News-Kachel aussucht. Am Handy bewusst viel schmaler als die Kachel, bis zur dreieinhalbfachen Pixeldichte bleibt es so bei `w500` (rund 30 KB): Es reicht unter dem
 * dunklen Verlauf, `w780` wäre doppelt so schwer und eine Runde später da.
 */
export const BANNER_KACHEL_SIZES = '(min-width: 1024px) 660px, (min-width: 640px) 100vw, 140px'

/** Das Banner der großen Kachel; Ansicht und Vorladen (`tools/vite-vorladen-bilder.ts`) nehmen dieselben Angaben, sonst lädt es doppelt. */
export function bannerKachel(url: string): { src: string; srcSet?: string; sizes?: string } {
  const t = /\/t\/p\/w\d+\//.exec(url)
  if (!t) return { src: url }
  const variante = (w: number) => url.replace(t[0], `/t/p/w${w}/`)
  return { src: variante(500), srcSet: [500, 780, 1280].map((w) => `${variante(w)} ${w}w`).join(', '), sizes: BANNER_KACHEL_SIZES }
}

/** Das Bild der großen Kachel: das Banner, sonst das Cover. */
export const aufmacherBild = (e: Pick<NewsEintrag, 'banner' | 'cover'>): { src?: string; srcSet?: string; sizes?: string } => (e.banner ? bannerKachel(e.banner) : coverBild(e.cover, 180))
