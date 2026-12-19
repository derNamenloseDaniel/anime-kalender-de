/** Spätestens so lange wartet der Leerlauf nach `load`, danach läuft die Anmeldung trotzdem. */
export const REGISTRIERUNG_LEERLAUF_FRIST_MS = 2000

/** Das, was die Planung vom Fenster braucht (Prüfungen reichen eine Kulisse hinein). */
export type AnmeldeFenster = {
  addEventListener: (ereignis: 'load', f: () => void) => void
  requestIdleCallback?: (f: () => void, optionen: { timeout: number }) => unknown
}

/**
 * Plant die Anmeldung des Service Workers: nach `load`, dann im Leerlauf (Frist `REGISTRIERUNG_LEERLAUF_FRIST_MS`), ohne feste Wartezeit.
 * Der Worker legt keine Daten mehr vor (`public/sw.js`), sein Einrichten überträgt nur Shell und Bündel, die der Browser meist schon hat;
 * die vollen Dateien holt die Seite selbst (`planeNachladen`) und der Worker legt genau diese Antworten ab. Ohne `requestIdleCallback` (Safari): sofort im nächsten Takt.
 */
export function planeAnmeldung(fenster: AnmeldeFenster, anmelden: () => void, spaeter: (f: () => void, ms: number) => unknown = setTimeout): void {
  fenster.addEventListener('load', () => {
    if (fenster.requestIdleCallback) fenster.requestIdleCallback(anmelden, { timeout: REGISTRIERUNG_LEERLAUF_FRIST_MS })
    else spaeter(anmelden, 0)
  })
}
