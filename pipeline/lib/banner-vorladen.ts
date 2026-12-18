/**
 * Banner der Titelseite früher laden (17.12.2026, N-461). Das Banner ist das LCP-Element der Seite `/t/<Kennung>/`, es ist aber ein CSS-Hintergrund
 * im Panel-Kopf (`KopfGrund`, `web/src/components/detail/kopf-bild.tsx`) und wird erst nach dem Start von React entdeckt. Ein `preload` im
 * statischen Kopf holt dieselbe Adresse (`title.bannerImage`, unverändert, `buehne.tsx`) schon beim Lesen des HTML; wegen der gleichen
 * Adresse bleibt es bei einem Abruf. Ein `<img>` mit `srcset` gibt es nicht, also auch kein `imagesrcset`. Das `preconnect` trägt kein
 * `crossorigin`: Hintergrundbilder laden ohne CORS, eine anonyme Verbindung würde nicht wiederverwendet.
 */
/** Zwei Kopfzeilen (preconnect, preload) für das Banner; leer ohne Banner oder bei einer Adresse, die nicht https ist. */
export function bannerVorladen(banner: string | undefined): string {
  if (!banner || !/^https:\/\/[^\s"<>]+$/.test(banner)) return ''
  /* Das Muster lässt kein `"`, `<`, `>` zu; nur `&` ist zu maskieren. */
  const esc = (w: string): string => w.replace(/&/g, '&amp;')
  const herkunft = new URL(banner).origin
  return `    <link rel="preconnect" href="${esc(herkunft)}" />\n    <link rel="preload" as="image" href="${esc(banner)}" fetchpriority="high" />\n`
}
