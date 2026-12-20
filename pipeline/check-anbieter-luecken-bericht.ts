/**
 * `anbieter-luecken-bericht.ts` und `lib/anbieter-unsere-folgen.ts` (Prüfer-Befund zu PR 7555): Das Skript läuft als Prozess in einer Wegwerf-Wurzel —
 * zwei Titel einer Netflix-Kennung, eine Kennung ohne Folgenliste. Der Ausfall muss gezählt und gewarnt werden, nicht still bleiben.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unsereFolgenAnSeite } from './lib/anbieter-unsere-folgen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean | undefined, gefunden?: unknown) => {
  if (!ok) fehler.push(`${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, jpYear: number | null, kennung: string) => ({ id, jpYear, streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${kennung}` }] })
const listen: Record<number, { f: [number, string][] }> = {
  1: { f: [[1, 'a'], [3, 'b']] },
  2: { f: [[1, 'c'], [2, 'd']] },
}
const lade = (id: number) => listen[id] ?? null

const zwei = unsereFolgenAnSeite('80000001', [titel(2, 2021, '80000001'), titel(1, 2020, '80000001'), titel(3, 2020, '80000009')], lade)
pruefe('zwei Titel nach Erstjahr, zweiter beginnt hinter der höchsten Nummer des ersten (3, nicht 2)', JSON.stringify(zwei.folgen) === JSON.stringify([[1, 'a'], [3, 'b'], [4, 'c'], [5, 'd']]), zwei)
pruefe('fremde Kennung zählt nicht mit', unsereFolgenAnSeite('80000009', [titel(1, 2020, '80000001')], lade).grund === 'kein-titel')
pruefe('Folgenliste fehlt: null mit Grund', unsereFolgenAnSeite('80000001', [titel(1, 2020, '80000001'), titel(9, 2021, '80000001')], lade).grund === 'ohne-folgenliste')
pruefe('zwei Titel ohne Erstjahr: null mit Grund', unsereFolgenAnSeite('80000001', [titel(1, null, '80000001'), titel(2, 2021, '80000001')], lade).grund === 'ohne-erstjahr')
pruefe('ein Titel ohne Erstjahr genügt', unsereFolgenAnSeite('80000001', [titel(2, null, '80000001')], lade).folgen?.length === 2)

const wurzel = mkdtempSync(join(tmpdir(), 'luecken-'))
try {
  mkdirSync(join(wurzel, 'data'))
  mkdirSync(join(wurzel, 'public/data/folgen'), { recursive: true })
  const rohFolge = (nr: number) => ({ t: `T${nr}`, s: null, ton: 'gemessen', b: 'dub', sp: null, am: '2026-08-31' })
  const seiteA = {
    staffeln: [
      { seq: 1, name: 'St. 1', folgen: 2, erste: 1 },
      { seq: 2, name: 'St. 2', folgen: 2, erste: 3 },
    ],
    staffelnAm: '2026-08-31',
    folgen: { 1: rohFolge(1), 2: rohFolge(2), 3: rohFolge(3) },
  }
  const seiteB = { staffeln: [{ seq: 1, name: 'St. 1', folgen: 1, erste: 1 }], staffelnAm: '2026-08-31', folgen: { 1: rohFolge(1) } }
  writeFileSync(join(wurzel, 'data/anbieter-roh.json'), JSON.stringify({ netflix: { '80000001': seiteA, '80000002': seiteB } }))
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify([titel(1, 2020, '80000001'), titel(2, 2021, '80000001'), titel(5, 2020, '80000002')]))
  writeFileSync(join(wurzel, 'public/data/folgen/1.json'), JSON.stringify({ f: [[1, 'a'], [2, 'b']] }))
  writeFileSync(join(wurzel, 'public/data/folgen/2.json'), JSON.stringify({ f: [[1, 'c'], [2, 'd']] }))
  /* Titel 5 hat keine Folgenliste: Seite B bleibt ohne Art b. */
  const lauf = execFileSync(process.execPath, ['--import', 'tsx', 'pipeline/anbieter-luecken-bericht.ts'], { env: { ...process.env, ANBIETER_WURZEL: wurzel }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const aus = JSON.parse(readFileSync(join(wurzel, 'data/anbieter-luecken.json'), 'utf8')) as Record<string, Record<string, { art: string; text: string }[]>>
  pruefe('Seite A: Folge 4 nicht gemeldet (Art c)', aus.netflix?.['80000001']?.some((l) => l.art === 'c' && l.text === '4 nicht gemeldet (Art c)'), aus.netflix?.['80000001'])
  pruefe('Seite A: kein Art b', !aus.netflix?.['80000001']?.some((l) => l.art === 'b'))
  pruefe('Seite B: wird nicht still fallen gelassen, hat nichts zu melden, steht aber nicht fälschlich mit Art b', !aus.netflix?.['80000002']?.some((l) => l.art === 'b'))
  pruefe('Zählzeile nennt den Ausfall: 1× ohne-folgenliste', /ohne Liste von uns \(kein Art b\): 1× ohne-folgenliste/.test(lauf), lauf)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`Lückenbericht: ${fehler.length ? fehler.length + ' Fehler' : 'ok'}`)
for (const f of fehler) console.error(`FEHLER: ${f}`)
process.exit(fehler.length ? 1 : 0)
