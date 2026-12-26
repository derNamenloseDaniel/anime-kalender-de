import type { EmpfehlungsDatei, Kandidat } from './empfehlung-pool.ts'

/** Zahl der Cover im Mosaik der Einleitung von „Entdecken“. */
export const MOSAIK_COVER = 24

/** Diese Plätze stehen am Handy als einzige ganz im Bild (zweite von drei Spalten, drittes und viertes Cover): Eines davon ist dort das größte Bild von „Entdecken“. */
export const MOSAIK_GANZ_IM_BILD = [6, 7]

/** Unter diesem Schlüssel merkt sich „Entdecken“ die letzten Vorschläge (`web/src/lib/empfehlung-reise-speicher.ts`). */
export const REISE_SCHLUESSEL = 'empfehlung:reise'

/** Die Datei ohne die Einstiege mit dem Genre „Ecchi“ (Genre-Index aus der Datei selbst). */
export function einstiegeOhneEcchi(datei: EmpfehlungsDatei): EmpfehlungsDatei {
  const ecchi = datei.genres.indexOf('Ecchi')
  return ecchi < 0 ? datei : { ...datei, einstiege: datei.einstiege.filter((k) => !k.g.includes(ecchi)) }
}

/** Gleichmäßig über den Pool verteilte Kennungen für das Cover-Mosaik der Einleitung (höchstens `anzahl`). */
export function mosaikIds(einstiege: Array<Pick<Kandidat, 'id'>>, anzahl: number): number[] {
  const schritt = Math.max(1, Math.floor(einstiege.length / anzahl))
  return einstiege.filter((_, i) => i % schritt === 0).slice(0, anzahl).map((k) => k.id)
}
