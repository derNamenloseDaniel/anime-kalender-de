/**
 * Test von `tools/pruefstand-bekannt-pruefen.mjs` (Teil von `npm run check:extension`): Das Werkzeug ist eine Zusicherung zu `bekannteFolgen()` aus
 * `tools/pruefstand-bekannt.mjs` und endet mit Exit 0 oder 1. Der Test fährt es erstens als Kind gegen den echten Code und erwartet Exit 0, fünf bestandene
 * Zusicherungen und die Schlusszeile. Zweitens fährt er eine Kopie in einer Wegwerf-Wurzel neben zwei Attrappen von `bekannteFolgen`: eine, die nichts findet
 * (genau die erste Zusicherung reißt: „die obere Grenze“), und eine, die jeden Verweis ohne Prüfung meldet (die vier Gegenfälle reißen: Teilsynchro, geteilte
 * Adresse, ohne Spannen, anderer Anbieter). Exit 1 und die Zahl der gerissenen Zusicherungen stehen dann in der Schlusszeile. Kein Netz.
 * Aufruf: node tools/pruefstand-bekannt-pruefen.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}
const lauf = (skript) => spawnSync(process.execPath, [skript], { encoding: 'utf8', timeout: 60000, windowsHide: true })
const zeilen = (text, anfang) => text.split('\n').filter((z) => z.trimStart().startsWith(anfang))
const letzte = (text) => text.trim().split('\n').pop()

// ---- 1. echter Code ----
const echt = lauf(join(hier, 'pruefstand-bekannt-pruefen.mjs'))
pruefe('echter Code: Exit 0', echt.status === 0, [echt.status, echt.stderr, echt.stdout])
pruefe('echter Code: fünf Zusicherungen bestanden, keine gerissen', zeilen(echt.stdout, '✓ ').length === 5 && zeilen(echt.stdout, '✖ ').length === 0, echt.stdout)
pruefe('echter Code: Schlusszeile', letzte(echt.stdout) === 'Alle Zusicherungen zu `bekannt` halten.', echt.stdout)

// ---- 2. Attrappen ----
const wurzel = mkdtempSync(join(tmpdir(), 'pruefstand-bekannt-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  copyFileSync(join(hier, 'pruefstand-bekannt-pruefen.mjs'), join(wurzel, 'tools/pruefstand-bekannt-pruefen.mjs'))
  const kopie = (koerper) => {
    writeFileSync(join(wurzel, 'tools/pruefstand-bekannt.mjs'), koerper)
    return lauf(join(wurzel, 'tools/pruefstand-bekannt-pruefen.mjs'))
  }

  const nichts = kopie('export const bekannteFolgen = () => ({})\n')
  pruefe('Attrappe „findet nichts“: Exit 1', nichts.status === 1, [nichts.status, nichts.stderr])
  pruefe('Attrappe „findet nichts“: genau die Zusicherung zur oberen Grenze gerissen', zeilen(nichts.stdout, '✖ ').length === 1 && zeilen(nichts.stdout, '✖ ')[0].includes('rein deutsche Spanne: die obere Grenze') && zeilen(nichts.stdout, '✓ ').length === 4, nichts.stdout)
  pruefe('Attrappe „findet nichts“: Schlusszeile nennt 1 gerissene Zusicherung auf stderr', nichts.stderr.trim() === '1 Zusicherung(en) gerissen.', nichts.stderr)

  // Meldet jeden Verweis mit der oberen Grenze seiner letzten Spanne, ohne die Fälle auszusortieren.
  const alles = kopie(`export function bekannteFolgen(titel, anbieter, kennung) {
  const aus = {}
  for (const t of titel) for (const s of t.streams) {
    const id = kennung(s.url)
    const spannen = s.dubRanges ?? [{ to: 11 }]
    if (id) aus[id] = spannen[spannen.length - 1].to
  }
  return aus
}
`)
  const gerissen = zeilen(alles.stdout, '✖ ')
  pruefe('Attrappe „meldet alles“: Exit 1', alles.status === 1, [alles.status, alles.stderr])
  pruefe('Attrappe „meldet alles“: vier Gegenfälle gerissen (Teilsynchro, geteilte Adresse, ohne Spannen, anderer Anbieter), die obere Grenze besteht', gerissen.length === 4 && gerissen.some((z) => z.includes('Teilsynchro')) && gerissen.some((z) => z.includes('zwei Einträge an einer Adresse')) && gerissen.some((z) => z.includes('ohne Spannen')) && gerissen.some((z) => z.includes('anderer Anbieter')) && zeilen(alles.stdout, '✓ ').length === 1, alles.stdout)
  pruefe('Attrappe „meldet alles“: Schlusszeile nennt 4 gerissene Zusicherungen', alles.stderr.trim() === '4 Zusicherung(en) gerissen.', alles.stderr)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('pruefstand-bekannt-pruefen: ok')
