/**
 * Schreibt `events-duenn.json` (`shared/termin-duenn.ts`) in einen übersetzten Datenordner. Im Seitenbau statt im Datenbau: Die Datei kann so nie von `events.json`
 * und `releases.json` derselben Auslieferung abweichen, liegt nicht ein zweites Mal im Repo und ist ab der ersten Auslieferung da.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { duenneTermine, pruefeDuenneTermine, TERMIN_DUENN_DATEI } from '../../shared/termin-duenn.ts'
import type { Release, ReleaseEvent } from '../../shared/types.ts'

/** Liefert die Zahl der Termine; fehlt eine der beiden Quellen, entsteht keine Datei, und die Seite lädt `events.json`. Ein Widerspruch bricht den Bau ab. */
export function ergaenzeDuenneTermine(datenOrdner: string): number | undefined {
  const pfad = (name: string) => join(datenOrdner, `${name}.json`)
  if (!existsSync(pfad('events')) || !existsSync(pfad('releases'))) return undefined
  const lies = <T>(name: string): T => JSON.parse(readFileSync(pfad(name), 'utf8')) as T
  const [events, releases] = [lies<ReleaseEvent[]>('events'), lies<Release[]>('releases')]
  const liste = duenneTermine(events, releases)
  const fehler = pruefeDuenneTermine(liste, events, releases)
  if (fehler.length) throw new Error(`${TERMIN_DUENN_DATEI}.json: ${fehler.join('; ')}`)
  writeFileSync(pfad(TERMIN_DUENN_DATEI), JSON.stringify(liste))
  return events.length
}
