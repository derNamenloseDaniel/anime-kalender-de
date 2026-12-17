/**
 * **Erst das Kopfbild, dann die großen Dateien** (N-442, 17.12.2026).
 *
 * Öffnet die Seite direkt mit einem Titel (`/t/<titel>/`, `#/datenbank?t=…`), ist das Banner im Panel-Kopf das größte Bild
 * des ersten Bildschirms. Vorher teilte es sich die Leitung mit `titles.json`, `synonyme.json`, `cartoons.json` und
 * `franchises.json` (zusammen rund 1,6 MB gzip) und kam als letzte Anfrage an (Lighthouse live, 17.12.2026: Ende 1024 ms
 * nach `titles.json` bei 542 ms). Wer diese Dateien nicht für den ersten Bildschirm braucht, wartet mit `nachKopfBild`,
 * bis das Kopfbild geladen oder gescheitert ist (`kopfBildFertig`), höchstens `KOPF_BILD_FRIST_MS`.
 *
 * Das Zeichen gilt einmal je Seitenaufruf: Nach dem ersten Kopfbild wartet niemand mehr.
 */
export const KOPF_BILD_FRIST_MS = 3000

let fertig = false
const wartende = new Set<() => void>()

/** Das Kopfbild ist da (oder kommt nicht): alle Wartenden laufen los, spätere warten nicht mehr. */
export function kopfBildFertig(): void {
  if (fertig) return
  fertig = true
  /* Jeder Wartende nimmt sich selbst aus der Menge (`ende`); danach kommt keiner mehr hinzu. */
  for (const los of wartende) los()
}

/** Erfüllt sich, sobald das Kopfbild fertig ist, spätestens nach `frist` ms (ein Panel ohne Kopfbild hält nichts auf). */
export function nachKopfBild(frist = KOPF_BILD_FRIST_MS): Promise<void> {
  if (fertig) return Promise.resolve()
  return new Promise<void>((los) => {
    const ende = () => {
      clearTimeout(uhr)
      wartende.delete(ende)
      los()
    }
    const uhr = setTimeout(ende, frist)
    wartende.add(ende)
  })
}
