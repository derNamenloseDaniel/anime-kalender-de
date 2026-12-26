/**
 * **Meldungen kommen in Serien — die Anzeige erfährt sie gebündelt** (04.12.2026).
 *
 * Daniel am 04.12.2026: Nach einem Melde-Durchgang zeigte die Erweiterung bei Disney+ 0 offene Titel, die
 * Laufstatus-App noch 2. Ursache: Sie holte nach dem Ereignis `?stand=1` neu, bekam aber die Antwort aus dem
 * Edge-Cache (fünf Minuten). Den Cache bei jeder Meldung zu verwerfen kostete am 24.09.2026 1.834 Neuberechnungen
 * und 9,2 Mio. gelesene Zeilen (Kopf von `handlePruefung`).
 *
 * Statt dessen: Ereignisse vom Typ `pruefung` lösen **keinen** Versand aus, sondern setzen einen Alarm des Durable
 * Objects — {@link ENTPRELLEN_MS} nach der letzten Meldung, spätestens {@link HOECHSTFRIST_MS} nach der ersten der
 * Serie. Der Alarm sendet genau ein Ereignis `{typ:'pruefung', v}`; `v` (ms) ist die neue **Fassung**. Die Anzeige
 * fragt dann `?stand=1&v=<v>` (`pruefung-stand-fassung.ts`): eine Berechnung je Fassung, geteilt von allen Lesern.
 *
 * Dazu {@link ABSTAND_MS} zwischen zwei Fassungen (26.12.2026): Drei Durchgänge zugleich ließen den Stand den ganzen Nachmittag
 * neu rechnen (375-mal am Tag, je 3.554 Zeilen allein in `staffelnSeit`); der Lese-Deckel riss, Prüflisten und Meldungen standen.
 */

/** Ruhe nach der letzten Meldung, bevor gesendet wird. */
export const ENTPRELLEN_MS = 2_000

/** Längstes Warten ab der ersten Meldung einer Serie — bei Dauerfeuer (1 Meldung/s) kommt so alle 15 s ein Ereignis. */
export const HOECHSTFRIST_MS = 15_000

/** Mindestabstand zweier Fassungen: Nach einer Pause wirkt die erste Meldung nach 2 s, im Durchgang gibt es höchstens eine Fassung je 2 min. */
export const ABSTAND_MS = 120_000

/** Schlüssel im Speicher des Durable Objects: aktuelle Fassung und Beginn der laufenden Serie. */
export const FASSUNG = 'fassung'
export const SERIE_BEGINN = 'serieBeginn'

/**
 * Wann der Alarm feuert: `ENTPRELLEN_MS` nach `jetzt`, nie später als `HOECHSTFRIST_MS` nach `erster`, aber frühestens `ABSTAND_MS`
 * nach der vorigen Fassung. Die letzte Meldung einer Serie geht nie verloren, sie wartet höchstens den Rest des Abstands.
 */
export function alarmZeit(jetzt: number, erster: number, vorigeFassung: number): number {
  return Math.max(Math.min(jetzt + ENTPRELLEN_MS, erster + HOECHSTFRIST_MS), vorigeFassung + ABSTAND_MS)
}

/** Der `typ` einer Nachricht (JSON); `null`, wenn sie keiner ist — dann geht sie sofort hinaus, wie bisher. */
export function typDerNachricht(nachricht: string): string | null {
  try {
    const roh = JSON.parse(nachricht) as { typ?: unknown }
    return typeof roh.typ === 'string' ? roh.typ : null
  } catch {
    console.log('[ereignisse] Nachricht ohne gültiges JSON, geht ungebündelt hinaus')
    return null
  }
}
