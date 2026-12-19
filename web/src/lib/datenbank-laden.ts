import type { Title } from '@shared/types.ts'

/** Was der Ablauf braucht — im Betrieb die Ladefunktionen und der Zustand der App, im Test Attrappen. */
export interface DatenbankLaden {
  /** Die Kachel-Datei: die Liste steht daraus, ohne `titles.json`. Fehlt sie (offenes Panel: das Kopfbild geht vor), wird `voll` nach `planen` geladen (Bilder zuerst), nicht sofort. */
  start?: () => Promise<Title[]>
  /** `titles.json` samt Synonymen; scheitert nie (bei Fehlern der Kern). */
  voll: () => Promise<Title[]>
  /** Plant den Beginn des Nachladens, sobald die ersten Bilder da sind oder jemand die Seite bedient; gibt die Abbruchfunktion zurück. */
  planen: (los: () => void) => () => void
  zeigeStart: (titel: Title[]) => void
  zeigeVoll: (titel: Title[]) => void
  /** Ab jetzt dürfen die großen Nachlader (alle Titel, Cartoons) laufen. */
  nachladenFrei: () => void
}

/**
 * **Die Datenbank startet aus der Kachel-Datei und lädt die vollen Titel danach** (A-78: Die Liste wartete auf `titles.json`, 889 KB gzip,
 * dazu liefen Synonyme und Cartoons zugleich). Erst die Kachel-Datei; die Liste steht, dann beginnt das Nachladen, sobald die Bilder der ersten
 * Karten da sind. Fehlt die Kachel-Datei (alter Zwischenspeicher, Fehler), lädt sofort die volle Datei wie früher. Gibt die Abbruchfunktion zurück.
 */
export function starteDatenbankLaden(l: DatenbankLaden): () => void {
  let aus = false
  let abbau = (): void => {}
  const vollLaden = (): void => {
    if (aus) return
    l.nachladenFrei()
    l.voll().then((titel) => {
      if (!aus) l.zeigeVoll(titel)
    })
  }
  /* Ohne Kachel-Start (offenes Panel) wartet auch die volle Datei auf die Bilder: Das Kopfbild ist da (`voll` wartet selbst darauf), die Karten der Liste noch nicht (N-640). */
  if (!l.start) abbau = l.planen(vollLaden)
  else l.start().then(
    (titel) => {
      if (aus) return
      l.zeigeStart(titel)
      abbau = l.planen(vollLaden)
    },
    vollLaden,
  )
  return () => {
    aus = true
    abbau()
  }
}
