/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`): die Last-Wächter `regex-last.mjs` und `takt-wache.mjs` (Skill `performance-zuerst`) laufen vor dem PR
 * für die Dateien des Diffs. Sonst würden sie erst in der Kette rot; der Fehler fällt am Diff nicht auf (Fall 1, 16.12.2026).
 * Ändert der Diff einen Wächter, seine Bestandsliste oder sein Urteil selbst, läuft der Gesamtlauf statt der Dateiliste.
 */
import { zuPruefen as regexUmfang } from './regex-last.mjs'
import { zuPruefen as taktUmfang } from './takt-wache.mjs'

const SELBST = /^tools\/(?:regex-last(?:-bekannt\.json|\.mjs)|takt-wache(?:-bekannt\.json|\.mjs))$/

/** Die Läufe, die der Diff braucht: `[{ skript, name, dateien }]`; `dateien` leer = Gesamtlauf. */
export function lastLaeufe(dateien) {
  const selbst = dateien.some((d) => SELBST.test(d))
  const lauf = (skript, name, umfang) => {
    const meine = dateien.filter(umfang)
    return selbst || meine.length ? { skript, name, dateien: selbst ? [] : meine } : null
  }
  return [lauf('tools/regex-last.mjs', 'Regex-Last (regex-last)', regexUmfang), lauf('tools/takt-wache.mjs', 'Takt ohne Bremse (takt-wache)', taktUmfang)].filter(Boolean)
}

/** Rote Befunde; `fahre(skript, name, dateien)` startet einen Lauf und liefert dessen Befunde (leer = grün). */
export function lastRot(dateien, fahre) {
  return lastLaeufe(dateien).flatMap((l) => fahre(l.skript, l.name, l.dateien))
}
