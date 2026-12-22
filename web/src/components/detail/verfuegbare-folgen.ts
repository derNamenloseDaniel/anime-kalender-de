import type { Antwort } from './antwort-typ.ts'

/**
 * **Wie viele deutsche Folgen laut Antwortkasten da sind**, für „gesehen bis“ (Daniel, 22.12.2026: bei „Bright: Samurai Soul“ fehlte das Feld).
 * Der Kalender kennt nur Titel mit Termin; was schon immer im Katalog liegt, hat keinen. Ein Film mit deutscher Fassung zählt als eine Folge, ein
 * angekündigter erst ab seinem Start. 0: nichts zum Eintragen.
 */
export function verfuegbareFolgen(antwort: Antwort | undefined): number {
  switch (antwort?.art) {
    case 'fertig':
      return antwort.raus ?? antwort.gesamt ?? 0
    case 'laeuft':
    case 'teilweise':
      return antwort.raus ?? 0
    case 'film':
      return antwort.hatSynchro ? 1 : 0
    case 'filmDe':
      return antwort.kino?.raus || antwort.stream?.raus ? 1 : 0
    default:
      return 0
  }
}
