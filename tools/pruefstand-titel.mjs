/**
 * **Zwei Seiten, ein Name — in der Prüfliste unterscheidbar** (05.12.2026, „Call of the Night“ stand zweimal in der Liste).
 *
 * Prime führt denselben Anime regelmäßig zweimal: als Kauftitel (`B0B6FVJXST`) und als zweite Ausgabe unter einer
 * GTI-Kennung. Das sind zwei Seiten, die beide geprüft werden müssen — keine Dopplung; nur sah man es der Liste nicht an.
 * Gleiche Titel bekommen darum das Ende ihrer Kennung angehängt, einzelne bleiben unverändert.
 */

/** Hängt gleichnamigen Zielen das Ende ihrer Kennung an; `kennung` ist die Regel des Anbieters, ohne Kennung bleibt der Titel. */
export function unterscheideGleicheTitel(ziele, kennung) {
  const anzahl = new Map()
  for (const z of ziele) if (z.titel) anzahl.set(z.titel, (anzahl.get(z.titel) ?? 0) + 1)
  return ziele.map((z) => {
    const k = z.titel && anzahl.get(z.titel) > 1 ? (kennung(z.url) ?? '') : ''
    return k ? { ...z, titel: `${z.titel} · …${k.slice(-6)}` } : z
  })
}
