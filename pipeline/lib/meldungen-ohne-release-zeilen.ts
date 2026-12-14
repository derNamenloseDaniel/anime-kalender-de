import { HERABGESTUFT } from './bestand-warnzeile.ts'
import { gegenBekannte, type OhneReleaseBefund } from './meldungen-ohne-release.ts'
import type { Verluste, Vorschlag } from './meldungen.ts'

/** Die Ausgabezeilen des Bestandswächters: eine Zählzeile, dazu je Abweichung von der Liste eine `⚠ WARNUNG`-Zeile (`bestand_warnungen`). */
export function zeilenOhneRelease(befunde: OhneReleaseBefund[], bekannt: readonly string[], stand: string): string[] {
  const { neu, erledigt } = gegenBekannte(befunde, bekannt)
  const zeilen = [`Meldungen mit Termin und deutschem Ton ohne Release, älter als 2 Tage: ${befunde.length} (Stand ${stand}, bekannt ${bekannt.length}, neu ${neu.length}, erledigt ${erledigt.length}, Ziel 0)`]
  if (neu.length) zeilen.push(`⚠ WARNUNG ${HERABGESTUFT} Meldung mit Termin und deutschem Ton ohne Release, nicht auf der Liste: ${neu.length} neu — Ursache suchen, nicht auf die Liste setzen: ${neu.join(' ;; ')}`)
  if (erledigt.length) zeilen.push(`⚠ WARNUNG Meldung ohne Release erledigt: ${erledigt.length} von der Liste pipeline/lib/meldungen-ohne-release-bekannt.ts streichen: ${erledigt.join(' ;; ')}`)
  return zeilen
}

/** Die mehrdeutigen Kurznamen mit Überschrift, wie bei den Part-/Cour-Hinweisen: eine Zahl allein lässt sich nicht nachprüfen. */
export function mehrdeutigZeile(v: Verluste): string | undefined {
  return v.mehrdeutig.length ? `${v.mehrdeutig.length} Meldungen mit mehrdeutigem Kurznamen keinem Titel sicher zuzuordnen — kein Termin: ${v.mehrdeutig.map((m) => m.articleTitle).join(' | ')}` : undefined
}

/** Die Logzeile des Baus (`bau/08-news-tv.ts`): Meldungen mit Termin ohne Release nach Grund; die letzten beiden zählen mit, sind aber kein Verlust. */
export function verlustZeile(v: Verluste): string {
  const gezaehlt = `${v.nurStart.length} nur Sammelartikel-Start, ${v.schonBelegt.length} schon belegt`
  return `Meldungen mit Termin ohne Release: ${v.ohneTitel.length} ohne Titel, ${v.mehrdeutig.length} mit mehrdeutigem Kurznamen, ${v.ohneTeil.length} mit unklarem Teil, ${v.ohneAnbieter.length} ohne Anbieter; gezählt, kein Verlust: ${gezaehlt} (Streaming mit deutschem Ton: data/proposals/nicht-zugeordnet.json)`
}

/** Die Logzeile von `schreibeMeldungen`: Meldungen, die nur über die Reihe dem ältesten Titel zugeordnet sind (unsicher, `lib/titel-namensgleich.ts`) — in `meldungen.json`, aber mit Überschrift im Log, weil `Meldung` kein Feld dafür trägt. */
export function reihenZuordnungZeile(liste: Pick<Vorschlag, 'articleTitle'>[]): string | undefined {
  return liste.length ? `${liste.length} Meldungen nennen einen Namen, den mehrere Titel einer Reihe tragen, ohne Staffelangabe — unsicher dem ältesten Titel der Reihe zugeordnet: ${liste.map((m) => m.articleTitle).join(' | ')}` : undefined
}

/** Die Logzeile von `schreibeMeldungen`: Meldungen, deren Name mehrere Titel trägt, ohne Merkmal, das einen wählt (`lib/titel-namensgleich.ts`) — nicht in `meldungen.json`, mit Überschrift. */
export function mehrdeutigeMeldungenZeile(liste: Pick<Vorschlag, 'articleTitle'>[]): string | undefined {
  return liste.length ? `${liste.length} Meldungen nennen einen Namen, den mehrere Titel tragen, ohne Jahr, Format oder Teil, der einen wählt — keinem Titel zugeordnet: ${liste.map((m) => m.articleTitle).join(' | ')}` : undefined
}
