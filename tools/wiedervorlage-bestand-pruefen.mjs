/**
 * Bestandsprüfung (`check:bestand`, nach dem Bau und den neu erzeugten Listen): Jede offene Wiedervorlage steht in Prüfliste und Prüfstand.
 * Im PR ohne Bau ist das nur ein Hinweis (`erneut-melden.mjs --pruefen`), weil die Listen nicht mitcommittet werden.
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { YAML, ladeTitel, offeneWiedervorlagen, wiedervorlagePruefung, yamlFehler, zurueckgestellteIds } from './wiedervorlage-luecken.mjs'

const wurzel = process.env.AK_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..')
const titel = ladeTitel(wurzel)
const fehler = yamlFehler(wurzel, titel)
const zurueck = zurueckgestellteIds(wurzel)
const { luecken } = wiedervorlagePruefung(wurzel, titel)
for (const { id, plattform } of offeneWiedervorlagen(wurzel)) {
  if (zurueck.has(id)) continue
  const fehlt = luecken(id, plattform)
  if (fehlt.length) fehler.push(`${titel.get(id)?.titleDe ?? titel.get(id)?.titleEn ?? '?'} (${id}, ${plattform}) steht in ${YAML}, fehlt in: ${fehlt.join(', ')}`)
}
for (const f of fehler) console.log(`✖ ${f}`)
console.log(`VERSTÖSSE: ${fehler.length}`)
if (fehler.length) process.exit(1)
console.log('Wiedervorlagen: alle offenen stehen in Prüfliste und Prüfstand')
