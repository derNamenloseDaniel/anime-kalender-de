/**
 * **Preisaktionen für das Panel** (`public/data/aktionen.json`): laufende und künftige Einträge aus `data/aktionen.yaml`.
 * Nicht in `titles.json`, weil fast kein Titel eine Aktion hat (`ARCHITEKTUR.md`, Punkt 2); das Panel lädt die Datei mit dem Disc-Bereich
 * und prüft das Ende selbst gegen die Uhr — eine Aktion, die zwischen zwei Bauten endet, verschwindet trotzdem pünktlich.
 */
import { writeJson, log, ROOT } from '../lib/util.ts'
import { aktionenFuerSeite, aktionenLaden } from '../lib/preisaktion-laden.ts'
import { OUT } from './grundlagen.ts'

export function schreibeAktionen(jetzt: number = Date.now()): void {
  const alle = aktionenLaden(ROOT)
  const sichtbar = aktionenFuerSeite(alle, jetzt)
  writeJson(`${OUT}/aktionen.json`, sichtbar)
  log(`Preisaktionen: ${sichtbar.length} laufend oder künftig ausgeliefert, ${alle.length - sichtbar.length} abgelaufen (bleiben in data/aktionen.yaml)`)
}
