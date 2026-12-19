/**
 * `tools/tests-alle.mjs` nennt nach dem Abbruch beim ersten roten Test alle Tests, die nie liefen („Nicht gestartet (N): …“, alphabetisch).
 * Anlass (N-194, 12.12.2026): Der Prüfer konnte „lief nicht“ nicht von „fehlt“ unterscheiden, weil nur „Weitere Fehler dahinter bleiben verdeckt“ im Log stand.
 * Läufer-Kopie in einem Wegwerf-Git-Repo: ein roter Test (`a-rot`) und neun langsame grüne, jeder schreibt beim Start eine Markerdatei.
 * Erwartet wird aus den Markerdateien abgeleitet (wer nie startete), nicht aus dem Prüfling. Mit `--alle` darf die Zeile nicht stehen, alle laufen.
 * Aufruf: `node tools/tests-alle-nicht-gestartet.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { nichtGestartetZeilen } from './arbeiterpool.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const KOPIEN = ['tests-alle.mjs', 'tests-teil.mjs', 'arbeiterpool.mjs', 'netz-exit.mjs', 'ergebnis-muster.mjs', 'git-stand-wache.mjs', 'sperre-umgebung.mjs', 'temp-lauf.mjs', 'bau-umgebung.mjs', 'bestand-sperre.cjs', 'pr-basis.mjs', 'ratsche-main.mjs', 'tests-liste.mjs', 'pruefung-ort.mjs']
const GRUEN = ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'z'].map((k) => `${k}-langsam`)
const ALLE = ['a-rot', ...GRUEN]
const testText = (name, exit, warte) => `import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const m = join(import.meta.dirname, '..', 'marker')
mkdirSync(m, { recursive: true })
writeFileSync(join(m, ${JSON.stringify(name)}), '')
setTimeout(() => process.exit(${exit}), ${warte})
`

// Einheit: sortiert, Zahl, Umbruch mit Einrückung, leer = keine Zeile.
assert.deepEqual(nichtGestartetZeilen([]), [])
assert.deepEqual(nichtGestartetZeilen(['tools/c.test.mjs', 'tools/a.test.mjs']), ['Nicht gestartet (2): tools/a.test.mjs, tools/c.test.mjs'])
assert.deepEqual(nichtGestartetZeilen(['tools/z.mjs', 'tools/a.mjs', 'tools/m.mjs'], 40), ['Nicht gestartet (3): tools/a.mjs,', '  tools/m.mjs, tools/z.mjs'])
assert.deepEqual(nichtGestartetZeilen(['sehr-langer-name-ohne-platz.mjs'], 10), ['Nicht gestartet (1): sehr-langer-name-ohne-platz.mjs'])
// Grenze: „Nicht gestartet (2): x, y“ ist genau 25 Zeichen lang; bei Breite 25 eine Zeile, bei 24 ein Umbruch.
assert.deepEqual(nichtGestartetZeilen(['y', 'x'], 25), ['Nicht gestartet (2): x, y'])
assert.deepEqual(nichtGestartetZeilen(['y', 'x'], 24), ['Nicht gestartet (2): x,', '  y'])
console.log('  ✓ nichtGestartetZeilen: sortiert, gezählt, umbrochen')

const ordner = mkdtempSync(join(tmpdir(), 'tests-alle-ng-'))
const marker = (n) => existsSync(join(ordner, 'marker', n))
try {
  mkdirSync(join(ordner, 'tools'))
  mkdirSync(join(ordner, '.claude', 'hooks'), { recursive: true })
  for (const k of KOPIEN) copyFileSync(join(WURZEL, 'tools', k), join(ordner, 'tools', k))
  copyFileSync(join(WURZEL, 'package.json'), join(ordner, 'package.json'))
  symlinkSync(join(WURZEL, 'node_modules'), join(ordner, 'node_modules'), 'junction')
  for (const n of ALLE) writeFileSync(join(ordner, 'tools', `${n}.test.mjs`), testText(n, n === 'a-rot' ? 1 : 0, n === 'a-rot' ? 0 : 400))
  writeFileSync(join(ordner, '.gitignore'), 'node_modules\nmarker\n')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: ordner, stdio: 'ignore', timeout: 30_000 })
  git('init', '-q')
  git('add', '.')
  git('commit', '-q', '-m', 'a')
  const fahre = (...args) => spawnSync(process.execPath, [join(ordner, 'tools', 'tests-alle.mjs'), ...args], { cwd: ordner, encoding: 'utf8', timeout: 120_000 })

  // Ohne --alle: Abbruch, Exit 1, Zeile nennt genau die Tests ohne Markerdatei.
  const r = fahre()
  assert.equal(r.status, 1, `Exit ${r.status}\n${r.stdout}\n${r.stderr}`)
  assert.match(r.stderr, /Weitere Fehler dahinter bleiben verdeckt/)
  const nie = ALLE.filter((n) => !marker(n)).map((n) => `tools/${n}.test.mjs`)
  assert.ok(nie.includes('tools/z-langsam.test.mjs'), 'Der letzte Test kann bei höchstens 6 Arbeitern nie gestartet sein')
  assert.ok(marker('a-rot'), 'der rote Test lief')
  const zeilen = r.stderr.split('\n')
  const k = zeilen.findIndex((z) => z.startsWith('Nicht gestartet ('))
  assert.ok(k >= 0, `Zeile fehlt:\n${r.stderr}`)
  const text = zeilen.slice(k).join(' ').replace(/\s+/g, ' ').trim()
  assert.equal(text, `Nicht gestartet (${nie.length}): ${nie.join(', ')}`)
  console.log(`  ✓ ohne --alle: Exit 1, Nicht gestartet (${nie.length}) = Tests ohne Start`)

  // Mit --alle: alle laufen, keine solche Zeile, Exit 1 wegen des roten.
  rmSync(join(ordner, 'marker'), { recursive: true, force: true })
  const a = fahre('--alle')
  assert.equal(a.status, 1, `Exit ${a.status}\n${a.stdout}\n${a.stderr}`)
  assert.doesNotMatch(a.stderr + a.stdout, /Nicht gestartet/)
  assert.deepEqual(ALLE.filter((n) => !marker(n)), [], 'mit --alle starten alle')
  assert.match(a.stderr, /1 von 10 Tests rot/)
  console.log('  ✓ mit --alle: alle gestartet, keine Zeile')

  // Alles grün: keine Zeile.
  unlinkSync(join(ordner, 'tools', 'a-rot.test.mjs'))
  const g = fahre()
  assert.equal(g.status, 0, `Exit ${g.status}\n${g.stdout}\n${g.stderr}`)
  assert.doesNotMatch(g.stderr + g.stdout, /Nicht gestartet/)
  console.log('  ✓ grün: keine Zeile')
  console.log('tests-alle-nicht-gestartet.test: ok')
} finally {
  unlinkSync(join(ordner, 'node_modules')) // Link zuerst lösen, damit rmSync nicht ins echte node_modules greift
  rmSync(ordner, { recursive: true, force: true })
}
