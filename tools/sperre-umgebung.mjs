/** Umgebung für Prüfungen unter der Bestandssperre (`tools/bestand-sperre.cjs`): lädt sie per `NODE_OPTIONS` auch in Unterprozesse. */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ohneBauVariablen, ohneCiToken, ohneGeheimnisse } from './bau-umgebung.mjs'

const vorlader = (datei) => join(dirname(fileURLToPath(import.meta.url)), datei).replace(/\\/g, '/')
const sperre = vorlader('bestand-sperre.cjs')
// Nur Tempo, kein Urteil: fehlt die Datei (Kopien des Läufers in Tests), läuft alles gleich, nur langsamer.
const tempo = vorlader('tsx-tempo.cjs')
const VORLADEN = [sperre, ...(existsSync(tempo) ? [tempo] : [])].map((datei) => `--require ${datei}`).join(' ')

/** `erlaubt`: Pfade einer Ausnahme (kommagetrennt), `spurDatei`: Ablage der erlaubten Lesezugriffe. */
export function sperreUmgebung(erlaubt = '', spurDatei = '') {
  const optionen = `${process.env.NODE_OPTIONS ?? ''} ${VORLADEN}`.trim()
  return { ...ohneCiToken(ohneGeheimnisse(ohneBauVariablen())), NODE_OPTIONS: optionen, BESTAND_ERLAUBT: erlaubt, BESTAND_SPUR: spurDatei }
}
