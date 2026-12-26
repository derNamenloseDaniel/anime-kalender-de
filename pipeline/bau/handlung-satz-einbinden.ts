import { log, warn } from '../lib/util.ts'
import { ladeSaetze, satzDateiFehler, type EinSatz, type SatzDatei } from '../lib/handlung-satz.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'

/** Alle Einträge der Teil-Dateien; eine fehlerhafte Datei bricht den Bau ab. */
function gepruefteEintraege(dateien: SatzDatei[]): EinSatz[] {
  const fehler = satzDateiFehler(dateien)
  if (fehler.length) throw new Error(`data/curated/ein-satz-handlung fehlerhaft:\n${fehler.join('\n')}`)
  return dateien.flatMap((d) => d.eintraege)
}

/** Setzt die Sätze in die Synopsen-Einträge; `eintraege` sind die einer Sorte (Anime oder Cartoons). Ein Satz zu einem Titel, den der Bestand nicht führt, steht als Warnung im Protokoll. */
function setzeSaetze(synopses: Record<number, SynopsisEintrag>, bekannt: ReadonlySet<number>, eintraege: EinSatz[], sorte: string): number {
  let eingebunden = 0
  for (const e of eintraege) {
    if (!bekannt.has(e.id)) { warn(`Ein-Satz-Handlung ${e.id}: Titel nicht im Bestand — Eintrag löschen`); continue }
    synopses[e.id] = { ...synopses[e.id], satz: e.satz.trim(), ...(e.umfang === 'reihe' ? { satzReihe: true as const } : {}) }
    eingebunden++
  }
  log(`Ein-Satz-Handlung (${sorte}): ${eingebunden} eingebunden`)
  return eingebunden
}

/** **Ein Satz Handlung je Titel** (`ergaenzeEigeneHandlungen` läuft später und behält den Satz): `satz` kommt neben `de`/`en` in die Synopsen-Gruppe, `satzReihe` wenn er die Reihe beschreibt. */
export function ergaenzeSaetze(synopses: Record<number, SynopsisEintrag>, bekannt: ReadonlySet<number>, dateien: SatzDatei[] = ladeSaetze()): number {
  return setzeSaetze(synopses, bekannt, gepruefteEintraege(dateien).filter((e) => e.id > 0), 'Anime')
}

/** Dasselbe für die Cartoons (negative Kennung); ihre Einträge entstehen erst in `lagereCartoonHandlungenAus`. */
export function ergaenzeCartoonSaetze(synopses: Record<number, SynopsisEintrag>, bekannt: ReadonlySet<number>, dateien: SatzDatei[] = ladeSaetze()): number {
  return setzeSaetze(synopses, bekannt, gepruefteEintraege(dateien).filter((e) => e.id < 0), 'Cartoons')
}
