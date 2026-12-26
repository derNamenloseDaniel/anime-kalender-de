import { log, warn } from '../lib/util.ts'
import { ladeSaetze, satzDateiFehler, type EinSatz, type SatzDatei } from '../lib/handlung-satz.ts'
import type { Title } from '../../shared/types.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'

/** Alle Einträge der Teil-Dateien; eine fehlerhafte Datei bricht den Bau ab. */
function gepruefteEintraege(dateien: SatzDatei[]): EinSatz[] {
  const fehler = satzDateiFehler(dateien)
  if (fehler.length) throw new Error(`data/curated/ein-satz-handlung fehlerhaft:\n${fehler.join('\n')}`)
  return dateien.flatMap((d) => d.eintraege)
}

/**
 * **Ein Satz Handlung je Titel** (`ergaenzeEigeneHandlungen` läuft später und behält den Satz): `satz` kommt neben `de`/`en` in die Synopsen-Gruppe, `satzReihe` wenn er die Reihe beschreibt.
 * Eine fehlerhafte Datei bricht den Bau ab; ein Satz zu einem Titel, den der Bestand nicht führt, steht als Warnung im Protokoll. Cartoons: `setzeCartoonSaetze`.
 */
export function ergaenzeSaetze(synopses: Record<number, SynopsisEintrag>, bekannt: ReadonlySet<number>, dateien: SatzDatei[] = ladeSaetze()): number {
  let eingebunden = 0
  for (const e of gepruefteEintraege(dateien)) {
    if (e.id < 0) continue
    if (!bekannt.has(e.id)) { warn(`Ein-Satz-Handlung ${e.id}: Titel nicht im Bestand — Eintrag löschen`); continue }
    synopses[e.id] = { ...synopses[e.id], satz: e.satz.trim(), ...(e.umfang === 'reihe' ? { satzReihe: true as const } : {}) }
    eingebunden++
  }
  log(`Ein-Satz-Handlung: ${eingebunden} eingebunden`)
  return eingebunden
}

/**
 * Dasselbe für Cartoons (negative Kennung, 26.12.2026): Sie haben keine Synopsen-Gruppe, ihre Handlung steht am Titel, also auch `satz`.
 * Läuft vor dem Schreiben von `cartoons.json`; Kern, Woche und Kopfdateien schneiden daraus.
 */
export function setzeCartoonSaetze(cartoons: Title[], dateien: SatzDatei[] = ladeSaetze()): number {
  const nachId = new Map(cartoons.map((t) => [t.id, t]))
  let gesetzt = 0
  for (const e of gepruefteEintraege(dateien)) {
    if (e.id > 0) continue
    const cartoon = nachId.get(e.id)
    if (!cartoon) { warn(`Ein-Satz-Handlung ${e.id}: Cartoon nicht im Bestand — Eintrag löschen`); continue }
    cartoon.satz = e.satz.trim()
    gesetzt++
  }
  log(`Ein-Satz-Handlung: ${gesetzt} Cartoons`)
  return gesetzt
}
