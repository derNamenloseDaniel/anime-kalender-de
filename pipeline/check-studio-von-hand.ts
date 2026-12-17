/**
 * Test von `lib/studio-von-hand.ts` (Handstudios, `data/studio-von-hand.yaml`) und seiner Verdrahtung in `bau/12-meta.ts` (`baueMeta`).
 * Anlass 22.11.2026: 104 Titel ohne Studio, AniList und aniSearch-Archiv liefern keins, ein Handweg fehlte. Kulisse im Wegwerf-Ordner über `AK_ROOT`;
 * die echte Datei wird nur auf Struktur geprüft (`public/data` darf `check:logic` nicht lesen, unbekannte Kennungen meldet der Bau als Warnzeile).
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import yaml from 'js-yaml'
import type { Title } from '../shared/types.ts'
import { ladeStudioVonHand, ohneStudioGruende, pruefeStudioVonHand, setzeStudiosVonHand } from './lib/studio-von-hand.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
/** Fehlertext der Prüfung, sonst ''. */
function fehler(roh: unknown): string {
  try {
    pruefeStudioVonHand(roh)
    return ''
  } catch (e) {
    return (e as Error).message
  }
}
const wirft = (roh: unknown): boolean => fehler(roh) !== ''

const gut = { id: 1, studios: ['A'], quellen: ['https://example.org/a'] }
pruefe('gültige Zeile', !wirft([gut]))
pruefe('leere Datei', pruefeStudioVonHand(null).length === 0)
pruefe('keine Liste', wirft({ id: 1 }))
pruefe('id fehlt', wirft([{ ...gut, id: undefined }]))
pruefe('id doppelt', wirft([gut, gut]))
pruefe('Studios leer', wirft([{ ...gut, studios: [] }]))
pruefe('Studios mit leerem Namen', wirft([{ ...gut, studios: ['A', ' '] }]))
pruefe('vier Studios', wirft([{ ...gut, studios: ['A', 'B', 'C', 'D'] }]))
pruefe('drei Studios sind erlaubt', !wirft([{ ...gut, studios: ['A', 'B', 'C'] }]))
pruefe('Quelle fehlt', wirft([{ ...gut, quellen: [] }]))
pruefe('Quelle ohne https', wirft([{ ...gut, quellen: ['http://example.org/a'] }]))
pruefe('Fehlertext nennt Eintrag 2 und Kennung 7', fehler([gut, { ...gut, id: 7, studios: [] }]).includes('Eintrag 2 (id 7): studios'), fehler([gut, { ...gut, id: 7, studios: [] }]))
pruefe('Fehlertext der Quelle nennt https', fehler([{ ...gut, quellen: [] }]).includes('https'), fehler([{ ...gut, quellen: [] }]))
pruefe('Fehlertext: keine Liste', fehler({ id: 1 }).includes('keine Liste'), fehler({ id: 1 }))
pruefe('Prüfung gibt Quellen zurück', pruefeStudioVonHand([gut])[0]?.quellen.join() === 'https://example.org/a')

// N-449: Eintrag „ohneStudio“ (Pflichtgrund, Quelle); zwei Glieder je Rolle.
const ohne = { id: 2, ohneStudio: 'Musikvideo aus Illustrationen', quellen: ['https://example.org/o'] }
pruefe('ohneStudio mit Grund und Quelle ist gültig (zwei Einträge)', !wirft([ohne, { ...ohne, id: 3, ohneStudio: 'Kurzfilm aus Fotos' }]))
pruefe('ohneStudio: Prüfung gibt Grund zurück und leere Studios', pruefeStudioVonHand([ohne])[0]?.ohneStudio === 'Musikvideo aus Illustrationen' && pruefeStudioVonHand([ohne])[0]?.studios.length === 0)
pruefe('ohneStudio ohne Grund (leerer Text) ist rot', wirft([{ ...ohne, ohneStudio: ' ' }]))
pruefe('ohneStudio ohne Grund (kein Text) ist rot, mit dem Fehlertext der Prüfung (kein TypeError)', fehler([{ ...ohne, ohneStudio: true }]).includes('ohneStudio braucht einen Grund'), fehler([{ ...ohne, ohneStudio: true }]))
pruefe('ohneStudio ohne Quelle ist rot', wirft([{ ...ohne, quellen: [] }]))
pruefe('ohneStudio mit Quelle ohne https ist rot', wirft([{ ...ohne, quellen: ['http://example.org/o'] }]))
pruefe('ohneStudio zusammen mit studios ist rot', wirft([{ ...ohne, studios: ['A'] }]))
pruefe('Fehlertext: ohneStudio nennt den Grund', fehler([gut, { ...ohne, ohneStudio: '' }]).includes('Eintrag 2 (id 2): ohneStudio braucht einen Grund'), fehler([gut, { ...ohne, ohneStudio: '' }]))
pruefe('normaler Studio-Eintrag bleibt ohne ohneStudio', pruefeStudioVonHand([gut])[0]?.ohneStudio === undefined)
pruefe('ohneStudioGruende: nur Einträge mit Grund (Kennung → Grund)', JSON.stringify(ohneStudioGruende(pruefeStudioVonHand([gut, ohne, { ...ohne, id: 3, ohneStudio: 'Kurzfilm aus Fotos' }]))) === JSON.stringify({ 2: 'Musikvideo aus Illustrationen', 3: 'Kurzfilm aus Fotos' }))
const karte2 = new Map<number, Title>([[2, { id: 2, studios: [] } as unknown as Title], [3, { id: 3, studios: [] } as unknown as Title], [1, { id: 1, studios: [] } as unknown as Title]])
const gesetzt2 = setzeStudiosVonHand(karte2, pruefeStudioVonHand([gut, ohne, { ...ohne, id: 3 }]))
pruefe('ohneStudio setzt kein Studio und zählt nicht (zwei Titel leer, einer gesetzt)', karte2.get(2)!.studios?.length === 0 && karte2.get(3)!.studios?.length === 0 && karte2.get(1)!.studios?.join() === 'A' && gesetzt2 === 1, gesetzt2)

const titel = (id: number, studios: string[]): [number, Title] => [id, { id, studios } as Title]
const karte = new Map([titel(1, []), titel(2, ['AniList']), titel(3, [])])
const gesetzt = setzeStudiosVonHand(karte, [
  { id: 1, studios: ['Hand'], quellen: ['https://example.org/1'] },
  { id: 2, studios: ['Hand'], quellen: ['https://example.org/2'] },
  { id: 99, studios: ['Hand'], quellen: ['https://example.org/99'] },
])
pruefe('Titel ohne Studio bekommt das Handstudio', karte.get(1)!.studios?.join() === 'Hand', karte.get(1)!.studios)
pruefe('vorhandenes AniList-Studio bleibt', karte.get(2)!.studios?.join() === 'AniList', karte.get(2)!.studios)
pruefe('Titel ohne Eintrag bleibt leer', karte.get(3)!.studios?.length === 0)
pruefe('Zahl der gesetzten Titel: 1 (unbekannte Kennung zählt nicht)', gesetzt === 1, gesetzt)

// Unbekannte Kennung: Warnzeile im Bau (check:logic darf `public/data` nicht lesen, die Kennungen prüft deshalb der Bau).
const zeilen: string[] = []
const echtesLog = console.log
console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
setzeStudiosVonHand(new Map([titel(1, [])]), [{ id: 99, studios: ['Hand'], quellen: ['https://example.org/99'] }])
console.log = echtesLog
pruefe('unbekannte Kennung 99 gibt eine Warnzeile', zeilen.some((z) => z.includes('⚠ WARNUNG') && z.includes('Kennung 99')), zeilen)

// Die echte Datei besteht die Strukturprüfung (ladeStudioVonHand wirft sonst).
const echt = ladeStudioVonHand()
pruefe('echte Datei hat Einträge', echt.length > 0, echt.length)
pruefe('echte Datei: 99643 Ookami Heart führt ohneStudio mit Grund (N-449)', Boolean(ohneStudioGruende(echt)['99643']), ohneStudioGruende(echt))

// Verdrahtung: baueMeta im Kindprozess gegen eine Kulisse (Mutant „Aufruf in baueMeta entfernt“ muss rot werden).
const wurzel = mkdtempSync(join(tmpdir(), 'studio-von-hand-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'studio-von-hand.yaml'), yaml.dump([{ id: 11, studios: ['Hand'], quellen: ['https://example.org/11'] }, { id: 12, studios: ['Hand'], quellen: ['https://example.org/12'] }]))
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
const kind = `
import { baueMeta } from ${JSON.stringify(new URL('./bau/12-meta.ts', import.meta.url).href)}
const t = (id, studios) => [id, { id, studios, genres: [], keywords: [], watchLinks: [] }]
const titles = new Map([t(10, []), t(11, []), t(12, ['AniList'])])
baueMeta({ titles, releases: [], events: [], motnBelege: 0 })
console.log('ERGEBNIS ' + JSON.stringify([...titles.values()].map((x) => [x.id, x.studios])))
`
const lauf = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', kind], { encoding: 'utf8', windowsHide: true, timeout: 60000, env: { ...process.env, AK_ROOT: wurzel } })
const zeile = lauf.stdout.split('\n').find((z) => z.startsWith('ERGEBNIS '))
const ergebnis = new Map<number, string[]>(zeile ? (JSON.parse(zeile.slice(9)) as [number, string[]][]) : [])
pruefe('Kindprozess lief bis zum Ende (Exit 0, Ergebniszeile)', lauf.status === 0 && Boolean(zeile), { status: lauf.status, err: lauf.stderr.slice(0, 300) })
pruefe('baueMeta setzt das Handstudio bei Titel 11', ergebnis.get(11)?.join() === 'Hand', ergebnis.get(11))
pruefe('baueMeta lässt Titel 10 ohne Eintrag leer', ergebnis.get(10)?.length === 0, ergebnis.get(10))
pruefe('baueMeta lässt das AniList-Studio von Titel 12', ergebnis.get(12)?.join() === 'AniList', ergebnis.get(12))

if (verletzt) {
  console.error(`check-studio-von-hand: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-studio-von-hand: alle Zusicherungen halten')
