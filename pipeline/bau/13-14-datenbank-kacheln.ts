import { gzipSync } from 'node:zlib'
import type { Title } from '../../shared/types.ts'
import { DB_KACHEL_DATEI, baueDatenbankKacheln, pruefeDatenbankKacheln } from '../../shared/datenbank-kacheln.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

const kb = (n: number): string => (n / 1024).toFixed(0)

/**
 * **`datenbank-kacheln.json` — der Start der Datenbank.** Wird aus der fertig geschriebenen `titles.json` geschnitten (nach deren letztem Schreiber),
 * damit jeder Eintrag in den vollen Dateien steht; stimmt das nicht, bricht der Bau ab. Die Seite zeigt die Liste daraus und lädt `titles.json` danach.
 */
export function schreibeDatenbankKacheln(): void {
  const titles = readJson<Title[]>(`${OUT}/titles.json`, [])
  const kacheln = baueDatenbankKacheln(titles)
  brichAbBeiWiderspruch(pruefeDatenbankKacheln(kacheln, titles), 'Widerspruch/Widersprüche in datenbank-kacheln.json — Bau abgebrochen.')
  writeJson(`${OUT}/${DB_KACHEL_DATEI}.json`, kacheln)
  const klein = gzipSync(JSON.stringify(kacheln)).length
  const gross = gzipSync(JSON.stringify(titles)).length
  log(`datenbank-kacheln.json: ${kacheln.length} Titel, ${kb(klein)} KB gzip statt ${kb(gross)} KB für titles.json`)
}
