/**
 * Die Marke „im Angebot“ am Termin. Als Erweiterung von `ReleaseEvent` hier statt in `types.ts`, weil diese Datei schon über der Dateigrenze liegt.
 * Gesetzt wird sie in `expandEvents` aus `Release.dateMeaning: 'available-from'` — Worker und Kalenderdatei haben die Releases nicht.
 */
declare module './types.ts' {
  interface ReleaseEvent {
    /** Das Datum sagt, seit wann der Anbieter den Titel führt, nicht wann die deutsche Fassung erschien. */
    imAngebot?: boolean
    /** Das Datum ist laut aniSearch oder Quelle der erste Tag der deutschen Fassung überhaupt (F9, 14.10.2026): statt „Neu bei …“ die Erstveröffentlichung. */
    erstausgabe?: boolean
    /** Ein anderer Anbieter führt diese Folge schon vorher belegt auf Deutsch (`shared/wiederholung.ts`): kein Staffelstart, kein Finale. */
    wiederholung?: true
    /** Der Anbieter führte den Titel schon einmal: „Wieder bei …“ statt „Neu bei …“ (immer zusammen mit `imAngebot`). */
    rueckkehr?: true
  }

  interface Release {
    /** Der erste Tag der deutschen Fassung, belegt durch aniSearch oder `exklusivBeleg`, ohne dass ein Anbieter früher war (`markiereErstausgabe`). */
    erstausgabe?: true
    /** Artikel, der diesen Start „weltweit exklusiv“ bei diesem Anbieter nennt (GROTESQQQUE, Netflix, 24.12.2026): „Neu bei …“ wäre falsch, auch solange die Synchro offen ist. */
    exklusivBeleg?: string
    /** Die Meldung sagt „Rückkehr ins Programm“ (DRAMAtical Murder, 23.12.2026). Nur mit diesem Beleg, nie aus fehlenden früheren Daten geschlossen. */
    rueckkehr?: true
  }
}

/** „Neu bei“ oder, belegt, „Wieder bei“ – ein Wort für Kachel, Kalender-Abo und Newsletter. */
export const angebotsWort = (ev: { rueckkehr?: true }): 'Neu' | 'Wieder' => (ev.rueckkehr ? 'Wieder' : 'Neu')
