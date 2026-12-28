import type { NewsEintrag } from '@shared/types.ts'
import { coverBild } from './cover.ts'

/**
 * Die Breite, für die der Browser das Banner der großen News-Kachel aussucht. Am Handy bewusst viel schmaler als die Kachel, bis zur dreieinhalbfachen Pixeldichte bleibt es so bei `w500` (rund 30 KB): Es reicht unter dem
 * dunklen Verlauf, `w780` wäre doppelt so schwer und eine Runde später da.
 */
export const BANNER_KACHEL_SIZES = '(min-width: 1024px) 660px, (min-width: 640px) 100vw, 140px'

const TMDB_BREITE = /\/t\/p\/w(\d+)\//

interface Bild {
  src?: string
  srcSet?: string
  sizes?: string
}

/** Das Banner der großen Kachel; Ansicht und Vorladen (`tools/vite-vorladen-bilder.ts`) nehmen dieselben Angaben, sonst lädt es doppelt. */
export function bannerKachel(url: string): Bild & { src: string } {
  const t = TMDB_BREITE.exec(url)
  if (!t) return { src: url }
  const variante = (w: number) => url.replace(t[0], `/t/p/w${w}/`)
  return { src: variante(500), srcSet: [500, 780, 1280].map((w) => `${variante(w)} ${w}w`).join(', '), sizes: BANNER_KACHEL_SIZES }
}

/**
 * Das Cover der großen Kachel, wenn ein Banner fehlt. In `w342` wiegt es 28 bis 55 KB und hielt am Handy das Start-Bündel auf (28.12.2026). Darum zuerst eine halb so schwere
 * Fassung, die den Platz schon füllt (190 px breit), und die scharfe darüber, sobald sie zu sehen ist. `sizes` entscheidet: Am Handy trägt die erste Angabe bis zur
 * dreifachen Pixeldichte nur die leichte. Nur TMDB hat diese Größen, und nur ein Original ab `w342`.
 */
function coverStufen(url: string | undefined): { zuerst: Bild; scharf: Bild } | undefined {
  const t = TMDB_BREITE.exec(url ?? '')
  if (!t || Number(t[1]) < 342) return undefined
  const [leicht, ganz] = ['w220_and_h330_face', 'w342'].map((w) => url!.replace(t[0], `/t/p/${w}/`))
  const bild = { src: leicht, srcSet: `${leicht} 220w, ${ganz} 342w` }
  return { zuerst: { ...bild, sizes: '(min-width: 640px) 180px, 70px' }, scharf: { ...bild, sizes: '180px' } }
}

type MitBild = Pick<NewsEintrag, 'banner' | 'cover'>

/** Das Bild der großen Kachel: das Banner, sonst das Cover. Das Vorladen im Kopf nimmt dieselben Angaben. */
export const aufmacherBild = (e: MitBild): Bild => (e.banner ? bannerKachel(e.banner) : (coverStufen(e.cover)?.zuerst ?? coverBild(e.cover, 180)))

/** Die scharfe Fassung für danach; ein Banner und ein Cover mit nur einer Größe haben keine. */
export const aufmacherScharf = (e: MitBild): Bild | undefined => (e.banner ? undefined : coverStufen(e.cover)?.scharf)
