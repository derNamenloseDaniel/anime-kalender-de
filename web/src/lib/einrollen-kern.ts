/** Schwelle in Pixeln: so weit muss am Stück in eine Richtung gescrollt werden, bevor die Kopfleiste ein- oder ausrollt. */
export const SCHWELLE = 8

/** Was die Kopfleiste nach einem Scroll-Ereignis tun soll: `zeigen` (Merker löschen), `verstecken` (Merker setzen), `lassen`. */
export type KopfSchritt = 'zeigen' | 'verstecken' | 'lassen'

/** Zustand zwischen zwei Ereignissen: letzte Scrollhöhe und Summe der Bewegung in gleicher Richtung. */
export interface EinrollZustand {
  letzte: number
  summe: number
}

/**
 * Reine Entscheidung ohne DOM-Zugriff. `hoehe` ist die zwischengespeicherte Höhe der Kopfleiste (kein Layout-Lesen im
 * Scroll-Hörer), `gesperrt` der Fokus in einem Eingabefeld der Leiste, `nutzer` ob der Scroll vom Nutzer kommt.
 * Oben auf der Seite und bei Sperre bleibt die Leiste sichtbar; ein Sprung per Code (`nutzer` falsch) lässt sie stehen.
 */
export function einrollSchritt(z: EinrollZustand, y: number, hoehe: number, nutzer: boolean, gesperrt: () => boolean): { z: EinrollZustand; kopf: KopfSchritt } {
  const dy = y - z.letzte
  if (y < hoehe || gesperrt()) return { z: { letzte: y, summe: 0 }, kopf: 'zeigen' }
  if (!nutzer) return { z: { letzte: y, summe: z.summe }, kopf: 'lassen' }
  const summe = Math.sign(dy) === Math.sign(z.summe) ? z.summe + dy : dy
  const kopf = summe >= SCHWELLE ? 'verstecken' : summe <= -SCHWELLE ? 'zeigen' : 'lassen'
  return { z: { letzte: y, summe }, kopf }
}
