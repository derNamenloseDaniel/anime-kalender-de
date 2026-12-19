/** Ab dieser Zeit seit Navigationsbeginn (ms) ist das Nachladen der vollen Dateien (≤ 6 s, `ZIELE.md`) abgeschlossen; erst dann richtet sich der Worker ein. */
export const REGISTRIERUNG_FRUEHESTENS_MS = 6000
/** Spätestens so lange wartet der Leerlauf, danach läuft die Anmeldung trotzdem. */
export const REGISTRIERUNG_LEERLAUF_FRIST_MS = 2000

/** Wartezeit bis zur Anmeldung des Service Workers: der Rest bis `REGISTRIERUNG_FRUEHESTENS_MS`, nie negativ. */
export function registrierungWartezeit(seitNavigationMs: number): number {
  return Math.max(0, REGISTRIERUNG_FRUEHESTENS_MS - seitNavigationMs)
}
