/**
 * Zusicherungen zu `lib/lauf-speicher.ts` (`ausArchiv`, `ladeYaml`): Der Speicher spart Arbeit, ändert aber nie ein Ergebnis. Ohne `AK_LAUF_SPEICHER` wird immer
 * gelesen; mit ihm genau einmal, bis sich eine Datei, der Ordner oder ein Parser ändert. Eine verwaiste Sperre hält niemanden auf. Dazu `sleep`: Die Pause
 * zwischen Abrufen bleibt im Betrieb ganz und wird nur mit `AK_PAUSE_HOECHSTENS_MS` gekürzt, nie verlängert. Wegwerf-Ordner, läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import yaml from 'js-yaml'
import { ausArchiv, ladeYaml } from './lib/lauf-speicher.ts'
import { sleep } from './lib/util.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const echterTimeout = globalThis.setTimeout
const pausen: number[] = []
globalThis.setTimeout = ((f: () => void, ms?: number) => {
  pausen.push(Number(ms))
  return echterTimeout(f, 0)
}) as typeof setTimeout
delete process.env.AK_PAUSE_HOECHSTENS_MS
await sleep(1500)
process.env.AK_PAUSE_HOECHSTENS_MS = '5'
await sleep(1500)
await sleep(2)
globalThis.setTimeout = echterTimeout
pruefe('sleep: im Betrieb die volle Pause, mit AK_PAUSE_HOECHSTENS_MS höchstens so viel', gleich(pausen, [1500, 5, 2]), pausen)

const ordner = mkdtempSync(join(tmpdir(), 'lauf-speicher-'))
try {
  const archiv = join(ordner, 'archiv')
  const anderes = join(ordner, 'anderes')
  const speicher = join(ordner, 'speicher')
  const parser = join(ordner, 'parser.ts')
  for (const d of [archiv, anderes]) {
    mkdirSync(d)
    writeFileSync(join(d, '900001.html.gz'), 'eins')
    writeFileSync(join(d, '900002.html.gz'), 'zwei')
    for (const n of ['900001', '900002']) utimesSync(join(d, `${n}.html.gz`), 1_700_000_000, 1_700_000_000)
  }
  writeFileSync(parser, 'fassung 1')

  let gelesen = 0
  const hole = (dir = archiv, name = 'probe') =>
    ausArchiv(name, dir, [pathToFileURL(parser)], () => ({ nr: ++gelesen, karte: new Map([[900001, ['a']]]), menge: new Set([900002]) }))

  delete process.env.AK_LAUF_SPEICHER
  hole()
  hole()
  pruefe('ohne AK_LAUF_SPEICHER wird jedes Mal gelesen', gelesen === 2, gelesen)

  process.env.AK_LAUF_SPEICHER = speicher
  gelesen = 0
  const erst = hole()
  const zweit = hole()
  pruefe('mit Speicher wird einmal gelesen', gelesen === 1 && zweit.nr === 1, [gelesen, zweit.nr])
  pruefe('Map und Set kommen gleich zurück', gleich([...zweit.karte], [...erst.karte]) && zweit.menge.has(900002) && zweit.menge.size === 1)
  zweit.karte.set(900003, ['b'])
  pruefe('jeder Aufruf bekommt eine eigene Kopie', !hole().karte.has(900003))
  pruefe('keine Sperre und keine Zwischendatei bleibt liegen', readdirSync(speicher).every((n) => n.endsWith('.v8')), readdirSync(speicher))

  const neuGelesen = (name: string, aendere: () => void, dir = archiv, art = 'probe'): void => {
    aendere()
    const vorher = gelesen
    hole(dir, art)
    pruefe(`neu gelesen: ${name}`, gelesen === vorher + 1, gelesen - vorher)
  }
  neuGelesen('gleicher Inhalt in einem anderen Ordner', () => undefined, anderes)
  neuGelesen('anderer Auszug desselben Ordners', () => undefined, archiv, 'zweiter')
  neuGelesen('Seite mit anderer Größe', () => writeFileSync(join(archiv, '900002.html.gz'), 'zwei und mehr'))
  neuGelesen('nur die Änderungszeit ist neu', () => utimesSync(join(archiv, '900001.html.gz'), 1_700_000_001, 1_700_000_001))
  neuGelesen('Seite kommt dazu', () => writeFileSync(join(archiv, '900003.html.gz'), 'drei'))
  neuGelesen('Seite fehlt', () => rmSync(join(archiv, '900001.html.gz')))
  neuGelesen('Parser geändert', () => writeFileSync(parser, 'fassung 2'))

  // Verwaiste Sperre: Der Prozess darin lebt nicht mehr, gelesen wird sofort statt nach der Frist.
  hole(archiv, 'verwaist')
  const [datei] = readdirSync(speicher).filter((n) => n.startsWith('verwaist-'))
  rmSync(join(speicher, datei!))
  writeFileSync(join(speicher, `${datei}.arbeit`), '2147483646')
  neuGelesen('Sperre eines toten Prozesses hält nicht auf', () => undefined, archiv, 'verwaist')

  // Wer nicht selbst sperrt (Prozess in der Sperre tot), entfernt auch keine fremde Sperre: ein dritter Prozess könnte sie inzwischen neu gesetzt haben.
  const [fremd] = readdirSync(speicher).filter((n) => n.startsWith('verwaist-') && n.endsWith('.arbeit'))
  pruefe('eine fremde Sperre bleibt stehen', fremd === `${datei}.arbeit`, readdirSync(speicher))

  // Ein Fehler beim Lesen kommt an und lässt nichts zurück.
  let fehlertext = ''
  try {
    ausArchiv('wirft', archiv, [], () => {
      throw new Error('kaputte Seite')
    })
  } catch (e) {
    fehlertext = (e as Error).message
  }
  pruefe('ein Lesefehler kommt beim Aufrufer an', fehlertext === 'kaputte Seite', fehlertext)
  pruefe('nach dem Fehler bleibt nichts im Speicher', !readdirSync(speicher).some((n) => n.startsWith('wirft-')), readdirSync(speicher))
  pruefe('fehlender Ordner: der Leser entscheidet', ausArchiv('leer', join(ordner, 'gibt-es-nicht'), [], () => 'leer') === 'leer')

  // YAML: gleiches Ergebnis wie yaml.load, auch mit Datum, null und Ankern; kleine Texte gehen nicht über den Speicher.
  const zeile = (i: number) => `- {id: ${i}, tag: 2026-12-22, leer: null, text: "Zeile ${i}", liste: [1, 2]}\n`
  const gross = Array.from({ length: 2000 }, (_, i) => zeile(i)).join('')
  const yamlDateien = () => readdirSync(speicher).filter((n) => n.startsWith('yaml-')).length
  ladeYaml(zeile(1))
  pruefe('kleiner Text bleibt außen vor', yamlDateien() === 0)
  pruefe('großer Text: erster Aufruf wie yaml.load', gleich(ladeYaml(gross), yaml.load(gross)) && yamlDateien() === 1, yamlDateien())
  const wieder = ladeYaml(gross) as { tag: Date }[]
  pruefe('großer Text: zweiter Aufruf wie yaml.load, Datum bleibt Datum', gleich(wieder, yaml.load(gross)) && wieder[0]!.tag instanceof Date)
  pruefe('anderer Text, anderer Eintrag', gleich(ladeYaml(gross + zeile(2000)), yaml.load(gross + zeile(2000))) && yamlDateien() === 2, yamlDateien())
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`check-lauf-speicher: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-lauf-speicher: ok')
