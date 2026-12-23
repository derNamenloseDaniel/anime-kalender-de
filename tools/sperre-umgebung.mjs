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

const D = 'data'
/**
 * Bot-Dateien, die die Kette sonst liest (Bau, Validierung, check:logic), `check:workflows` aber nicht. Ihre Bewegung entwertet den Beleg eines früheren
 * Deploy-Laufs nicht (`ZAEHLT`, tools/workflows-beleg.mjs). Ordner ohne Endstrich. Gemessen am 22.12.2026 mit `strace` über alle Tests; seither hält es
 * die Sperre: `tests-alle` reicht die Liste als `SPERRE_ZUSATZ` weiter, ein lesender Test ist rot.
 */
const OHNE_LESER_DATEN = [
  'adn-anisearch-offen.json',
  'adn-catalog.json',
  'adn-katalog-stand.json',
  'adn-offen-seit.json',
  'adn-raw',
  'anisearch-raw',
  'anisearch-reihen-abweichungen.json',
  'anisearch-sprecher.json',
  'crunchyroll-neu.json',
  'crunchyroll-raw',
  'crunchyroll-woche-belege.json',
  'crunchyroll-woche.json',
  'luecken-titel.json',
  'maengel.json',
  'news-historie.json',
  'prime-teilseiten-pruefliste.json',
  'proposals/anime2you-extraktion.json',
  'proposals/anime2you.json',
  'proposals/synchro-beobachtung.json',
  'quellen-historie.json',
  'sprecher-quellen.json',
  'termine-verpasst.json',
  'tv-programm.json',
  'urteile.json',
]
/** Außerhalb von `data/`: Kennung der Vorschaubilder und zwei Listen, die nur Läufe schreiben. */
const OHNE_LESER_SONST = ['public/og/kennung.txt', 'daniel-zum-abarbeiten/00-wache.md', 'daniel-zum-abarbeiten/listen/justwatch-widersprueche.md']
export const OHNE_LESER_WORKFLOWS = [...OHNE_LESER_DATEN.map((n) => `${D}/${n}`), ...OHNE_LESER_SONST]

/** `erlaubt`: Pfade einer Ausnahme (kommagetrennt), `spurDatei`: Ablage der erlaubten Lesezugriffe, `zusatz`: weitere gesperrte Pfade. */
export function sperreUmgebung(erlaubt = '', spurDatei = '', zusatz = []) {
  const optionen = `${process.env.NODE_OPTIONS ?? ''} ${VORLADEN}`.trim()
  return { ...ohneCiToken(ohneGeheimnisse(ohneBauVariablen())), NODE_OPTIONS: optionen, BESTAND_ERLAUBT: erlaubt, BESTAND_SPUR: spurDatei, SPERRE_ZUSATZ: zusatz.join(',') }
}
