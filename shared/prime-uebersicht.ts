/**
 * Prime-Titelseiten öffnen in der Übersicht, nicht im Player (F177, 13.12.2026).
 *
 * Steht im Konto Fortschritt („S102 F1 fortsetzen“), startet `amazon.de/gp/video/detail/<ASIN>` in einem neuen Tab
 * sofort die Wiedergabe. Mit `autoplay=0` erscheint die Übersicht; `ref=…`, `primevideo.com/detail/…` und ein #-Teil
 * wirken nicht (Daniel, Chrome, 13.12.2026). Im eigenen Code startet nichts eine Wiedergabe, die Ursache ist Amazons Fortsetzen.
 *
 * **Nur an der Ausgabe anbringen** — dort, wo eine Adresse geöffnet oder zum Öffnen gereicht wird. Schlüssel, Vergleiche
 * (`adressKern`, `adresseErledigt`, `gedeckt`) und gespeicherte oder gemeldete Adressen bleiben ohne Zusatz.
 */

const PRIME_DETAIL = /^https?:\/\/(?:www\.)?amazon\.de\/gp\/video\/detail\//i

/** Hängt `autoplay=0` an eine amazon.de-Detailadresse; Query bleibt, kein doppelter Parameter, der #-Teil bleibt hinten. Alles andere unverändert. */
export function primeUebersicht<T extends string | null | undefined>(url: T): T | string {
  if (!url || !PRIME_DETAIL.test(url)) return url
  const hash = url.indexOf('#')
  const ohneHash = hash < 0 ? url : url.slice(0, hash)
  const rest = hash < 0 ? '' : url.slice(hash)
  const frage = ohneHash.indexOf('?')
  const pfad = frage < 0 ? ohneHash : ohneHash.slice(0, frage)
  const teile = (frage < 0 ? '' : ohneHash.slice(frage + 1)).split('&').filter(Boolean)
  const hatAutoplay = teile.some((t) => /^autoplay(=|$)/.test(t))
  const neu = hatAutoplay ? teile.map((t) => (/^autoplay(=|$)/.test(t) ? 'autoplay=0' : t)) : [...teile, 'autoplay=0']
  return `${pfad}?${neu.join('&')}${rest}`
}
