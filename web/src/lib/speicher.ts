/**
 * **Der Browser-Speicher, der nie wirft.** Sind die Website-Daten gesperrt (Safari mit gesperrten Daten, Sandbox-iframe), wirft schon das
 * Lesen der Eigenschaft `localStorage` einen `SecurityError`; ein Zugriff ohne Schutz bricht dann die ganze Seite ab (weiße Seite beim
 * Start). Diese drei Funktionen fangen das ab: Lesen liefert `undefined`, Schreiben und Löschen melden `false`. Die Wahl gilt dann nur
 * für diesen Besuch. Neue Zugriffe laufen hier durch; `pipeline/check-speicher-geschuetzt.ts` hält die Zahl ungeschützter Stellen bei 0.
 */
export type SpeicherArt = 'lokal' | 'sitzung'

/** Schmal genug für `localStorage`, `sessionStorage` und die Kulissen der Tests. */
export interface SpeicherHandle {
  getItem(schluessel: string): string | null
  setItem(schluessel: string, wert: string): void
  removeItem(schluessel: string): void
}

/** Ein Speicher, der nichts behält — Ersatz, wenn der echte gesperrt ist. */
const LEER: SpeicherHandle = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }

/** Schon das Lesen der Eigenschaft kann werfen — nur innerhalb eines `try` aufrufen. */
const echt = (art: SpeicherArt): SpeicherHandle => (art === 'sitzung' ? sessionStorage : localStorage)

/** Der echte Speicher, oder der leere, wenn schon der Zugriff auf ihn wirft (für Aufrufer, die ein Objekt weiterreichen). */
export function speicherHandle(art: SpeicherArt = 'lokal'): SpeicherHandle {
  try {
    return echt(art)
  } catch {
    return LEER
  }
}

/** Der gespeicherte Wert; `undefined`, wenn nichts da ist oder der Speicher gesperrt ist. */
export function speicherLesen(schluessel: string, art: SpeicherArt = 'lokal'): string | undefined {
  try {
    return echt(art).getItem(schluessel) ?? undefined
  } catch {
    return undefined
  }
}

/** `true`, wenn der Wert abgelegt wurde; `false` bei gesperrtem oder vollem Speicher. */
export function speicherSchreiben(schluessel: string, wert: string, art: SpeicherArt = 'lokal'): boolean {
  try {
    echt(art).setItem(schluessel, wert)
    return true
  } catch {
    return false
  }
}

/** `true`, wenn der Eintrag entfernt wurde (oder keiner da war); `false` bei gesperrtem Speicher. */
export function speicherLoeschen(schluessel: string, art: SpeicherArt = 'lokal'): boolean {
  try {
    echt(art).removeItem(schluessel)
    return true
  } catch {
    return false
  }
}
