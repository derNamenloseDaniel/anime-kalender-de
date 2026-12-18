/**
 * Banner der Titelseite früher laden (17.12.2026, N-461; 18.12.2026 an das `<img>` aus N-442 angepasst). Das Banner ist das LCP-Element der Seite
 * `/t/<Kennung>/`, wird aber erst nach dem Start von React entdeckt (`KopfGrund`, `web/src/components/detail/kopf-bild.tsx`). Ein `preload` im
 * statischen Kopf holt es schon beim Lesen des HTML, und zwar genau die Datei, die das `<img>` anfordert: Die Werte kommen aus derselben
 * Funktion `bannerBild` (`web/src/lib/banner-bild.ts`); bei TMDB `imagesrcset` und `imagesizes` wie am `<img>` (sonst holte der Browser `w1280`
 * vor und das Bild noch einmal in `w780`), bei AniList die Adresse unverändert. Das `preconnect` trägt kein `crossorigin`: Bilder laden ohne CORS.
 */
import { bannerBild } from '../../web/src/lib/banner-bild.ts'

/** Zwei Kopfzeilen (preconnect, preload) für das Banner; leer ohne Banner oder bei einer Adresse, die nicht https ist. */
export function bannerVorladen(banner: string | undefined): string {
  if (!banner || !/^https:\/\/[^\s"<>]+$/.test(banner)) return ''
  /* Das Muster lässt kein `"`, `<`, `>` zu; nur `&` ist zu maskieren. */
  const esc = (w: string): string => w.replace(/&/g, '&amp;')
  const herkunft = new URL(banner).origin
  const { src, srcSet, sizes } = bannerBild(banner)
  const bildAttr = srcSet ? ` imagesrcset="${esc(srcSet)}" imagesizes="${esc(sizes ?? '')}"` : ''
  return `    <link rel="preconnect" href="${esc(herkunft)}" />\n    <link rel="preload" as="image" href="${esc(src ?? banner)}"${bildAttr} fetchpriority="high" />\n`
}
