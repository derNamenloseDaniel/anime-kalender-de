/**
 * Eigene Datei statt `cover.ts`: Nur das Detail-Panel braucht sie, so bleibt sie im Panel-Bündel und nicht im Startbündel.
 */

/**
 * Breite des Panels (`max-w-lg`, 32 rem); am Handy bewusst kleiner als die volle Breite: 260 px × Dichte 3 = 780, so nimmt jedes Handy bis Dichte 3
 * `w780` (77 statt 151 KB im Mittel von 12 Titeln, 01.01.2027). Ein `vw`-Wert kippt auf breiten Handys zurück auf `w1280`.
 */
export const PANEL_BILD_SIZES = '(min-width: 512px) 512px, 260px'

/**
 * **Das Banner im Panel-Kopf als `<img>` in passender Breite** (N-442, 17.12.2026). Alle TMDB-Banner im Bestand stehen als `w1280`;
 * das Handy nimmt `w780` (`PANEL_BILD_SIZES`), erst breitere Schirme `w1280`. AniList-Banner gibt es nur in einer Größe: unverändert.
 */
export function bannerBild(url: string | undefined): { src?: string; srcSet?: string; sizes?: string } {
  const t = url && /\/t\/p\/w\d+\//.exec(url)
  if (!url || !t) return url ? { src: url } : {}
  const variante = (w: number) => url.replace(t[0], `/t/p/w${w}/`)
  return { src: variante(780), srcSet: `${variante(780)} 780w, ${variante(1280)} 1280w`, sizes: PANEL_BILD_SIZES }
}
