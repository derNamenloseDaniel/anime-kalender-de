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

/*
 * Die großen Dateien der Datenbank (`titles.json` samt Synonymen und Cartoons) sind eingeplant, aber noch nicht angefordert (N-640): Sie warten bei offenem
 * Panel auf die Bilder der Liste (`planeNachladen`). Wer an ihnen hängt (`franchises.json` folgt `titles.json`), wartet mit, statt allein vor ihnen
 * loszulaufen. Das Warten endet mit der Anforderung von `titles.json` (`gibGrosseFrei`) oder mit dem Abbruch des Plans.
 */
let grosseErwartet = false
const grosseWartende = new Set<() => void>()

/** Die großen Dateien sind eingeplant; gibt die Freigabe zurück (dieselbe wie `gibGrosseFrei`). */
export function erwarteGrosse(): () => void {
  grosseErwartet = true
  return gibGrosseFrei
}

/** `titles.json` wird angefordert oder der Plan ist abgebrochen: alle Wartenden laufen los. */
export function gibGrosseFrei(): void {
  grosseErwartet = false
  for (const los of [...grosseWartende]) los()
  grosseWartende.clear()
}

/** Erfüllt sich sofort, wenn nichts eingeplant ist, sonst mit der Freigabe der großen Dateien. */
export function nachGrossen(): Promise<void> {
  if (!grosseErwartet) return Promise.resolve()
  return new Promise<void>((los) => grosseWartende.add(los))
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
