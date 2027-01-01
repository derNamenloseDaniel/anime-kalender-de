import type { Title } from '../../shared/types.ts'
import { DB_KACHEL_DATEI, baueDatenbankKacheln, pruefeDatenbankKacheln } from '../../shared/datenbank-kacheln.ts'
import { TITEL_REST_DATEI } from '../../shared/titel-rest.ts'
import { schreibeDuenneListen } from '../lib/duenne-listen.ts'
import { readJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

/**
 * **`datenbank-kacheln.json` — der Start der Datenbank.** Wird aus der fertig geschriebenen `titles.json` geschnitten (nach deren letztem Schreiber),
 * damit jeder Eintrag in den vollen Dateien steht; stimmt das nicht, bricht der Bau ab. Die Seite zeigt die Liste daraus und lädt `titles-rest.json` danach.
 * Beide Dateien tragen die Titel des Kerns nur noch dünn (`shared/titel-rest.ts`).
 */
export function schreibeDatenbankKacheln(): void {
  const titles = readJson<Title[]>(`${OUT}/titles.json`, [])
  const kacheln = baueDatenbankKacheln(titles)
  brichAbBeiWiderspruch(pruefeDatenbankKacheln(kacheln, titles), 'Widerspruch/Widersprüche in datenbank-kacheln.json — Bau abgebrochen.')
  const listen = [[DB_KACHEL_DATEI, kacheln], [TITEL_REST_DATEI, titles]] as const
  schreibeDuenneListen(OUT, listen, readJson<Title[]>(`${OUT}/titles-core.json`, []))
}
