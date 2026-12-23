/** ADNs eigene Schnittstellen-Adressen als Quelle eines Termins. Ohne Dateizugriff, damit jeder Bauschritt sie laden kann. */

/**
 * Woher die ADN-Termine **wirklich** stammen.
 *
 * Hier stand bis zum 15.08.2026 die deutsche Startseite von ADN — und die ist
 * keine Quelle: Dort steht kein einziger dieser Termine, und wer den Link
 * öffnet, kann nichts nachprüfen. Daniel hat es gemeldet („das ist keine
 * quelle").
 *
 * Die Termine kommen aus ADNs eigener Programmschnittstelle, die
 * `fetch-adn.ts` abfragt. Die Adresse steht jetzt hier, weil sie die Wahrheit
 * ist; die Oberfläche verlinkt sie **nicht**, sondern schreibt „Termine direkt
 * von ADN ausgelesen". Ein Link auf einen API-Endpunkt hilft niemandem weiter.
 */
export const ADN_CALENDAR_URL = 'https://gw.api.animationdigitalnetwork.com/video/calendar'

/** Serien, die nur der Katalog-Lauf kennt, kommen aus ihrer Folgenliste (`fetch-adn.ts`, `ladeSerie`), nicht aus dem Kalender. */
export function adnKatalogUrl(showId: number): string {
  return `https://gw.api.animationdigitalnetwork.com/video/show/${showId}`
}

/** Die Serienkennung einer Katalog-Adresse (`adnKatalogUrl`), sonst `undefined`. */
export function adnKatalogShow(url: string): number | undefined {
  const m = /^https:\/\/gw\.api\.animationdigitalnetwork\.com\/video\/show\/(\d+)$/.exec(url)
  return m ? Number(m[1]) : undefined
}
