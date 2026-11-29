/**
 * Zusicherung (29.11.2026): Eine Abweichung des Wochenprogramms wird nur einmal an den Worker gemeldet, nicht mit jedem stündlichen Lauf
 * neu (Beispiel c797e1f783: dieselben vier Vorfälle um 04:01 und 05:01). Echter Aufrufer `artikelAuswerten` mit Wegwerf-`AK_ROOT` und
 * fetch-Attrappe; Fixture nach dem Fall „Aoashi Staffel 2, Folge 6 am 2026-11-29 (Kalender: zuletzt Folge 24 am 2026-07-15)“.
 * Aufruf: `tsx pipeline/check-woche-vorfaelle.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ordner = mkdtempSync(join(tmpdir(), 'woche-vorfaelle-'))
mkdirSync(join(ordner, 'data'))
process.env.AK_ROOT = ordner
process.env.LAUF_TOKEN = 'attrappe'
const { normalizeTitle } = await import('./lib/crunchyroll.ts')
const { artikelAuswerten } = await import('./scrape-crunchyroll-woche.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const gesendet: string[] = []
globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
  gesendet.push((JSON.parse(init?.body ?? '{}') as { text: string }).text)
  return new Response('{}')
}) as typeof fetch

const kalender = (zuletzt: number) => ({
  scrapedAt: '',
  slots: [],
  german: {
    [normalizeTitle('Aoashi Staffel 2')]: { seriesId: 'G4PH0WX5J', observations: [{ episode: zuletzt, date: '2026-07-15' }] },
    [normalizeTitle('Overgeared')]: { seriesId: 'GT00384004', observations: [{ episode: 4, date: '2026-10-18' }] },
  },
})
const zeile = (titel: string, serie: string, folge: number) => ({
  tag: 'Sonntag',
  seriesUrl: `https://www.crunchyroll.com/series/${serie}/x`,
  titel,
  zeilen: [{ flagge: 'https://x/deutschland.png', text: `Folge ${folge} / 17:00 Uhr` }],
})
const roh = (folgen: [number, number]) => ({
  ueberschrift: 'Wochenprogramm vom 23. bis 29. November',
  jahr: '2026',
  eintraege: [zeile('Aoashi Staffel 2', 'G4PH0WX5J', folgen[0]), zeile('Overgeared', 'GT00384004', folgen[1])],
})
const lauf = async (folgen: [number, number]): Promise<string[]> => {
  gesendet.length = 0
  await artikelAuswerten(roh(folgen), 'https://x/artikel', '2026-11-28')
  return [...gesendet]
}

writeFileSync(join(ordner, 'data/crunchyroll.json'), JSON.stringify(kalender(24)))
const erste = await lauf([6, 10])
pruefe('erster Lauf: beide Abweichungen gemeldet', erste.length === 2 && erste.some((t) => t.includes('Aoashi')) && erste.some((t) => t.includes('Overgeared')), erste)
const zweite = await lauf([6, 10])
pruefe('nächste Stunde, unverändert: keine Meldung', zweite.length === 0, zweite)
const dritte = await lauf([6, 11])
pruefe('eine Zeile ändert sich (Overgeared Folge 11): nur sie wird gemeldet', dritte.length === 1 && dritte[0].includes('Overgeared Folge 11'), dritte)
writeFileSync(join(ordner, 'data/crunchyroll.json'), JSON.stringify(kalender(25)))
const vierte = await lauf([6, 11])
pruefe('anderer Grund (Kalender zuletzt Folge 25): Aoashi wird neu gemeldet', vierte.length === 1 && vierte[0].includes('zuletzt Folge 25'), vierte)

const { neueAbweichungen } = await import('./lib/woche-vorfaelle.ts')
const basis = { titel: 'A', seriesId: 'S1', von: 3, bis: 3, datum: '2026-11-29', grund: 'g' }
const neu = (aenderung: Partial<typeof basis>) => neueAbweichungen([{ ...basis, ...aenderung }], [basis]).length
pruefe('gleiche Abweichung: nicht neu', neu({}) === 0)
pruefe('andere Folge (von): neu', neu({ von: 4 }) === 1)
pruefe('anderes Ende (bis): neu', neu({ bis: 4 }) === 1)
pruefe('anderes Datum: neu', neu({ datum: '2026-11-30' }) === 1)
pruefe('andere Serie: neu', neu({ seriesId: 'S2' }) === 1)
pruefe('gleiche Kennung, anderer Titel: nicht neu (die Kennung zählt)', neu({ titel: 'B' }) === 0)
pruefe('ohne Kennung zählt der Titel', neueAbweichungen([{ ...basis, seriesId: null, titel: 'B' }], [{ ...basis, seriesId: null }]).length === 1)

rmSync(ordner, { recursive: true, force: true })
if (verletzt) {
  console.error(`check-woche-vorfaelle: ${verletzt} Prüfung(en) verletzt.`)
  process.exit(1)
}
console.log('check-woche-vorfaelle: grün.')
