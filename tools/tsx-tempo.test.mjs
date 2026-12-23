/**
 * Gegenprobe zu tools/tsx-tempo.cjs und tools/lauf-tempo.mjs: Die Abkürzungen ändern nur das Tempo. Der tsx-Cache behält jeden Eintrag und zeigt nie einen halben,
 * andere Dateien schreibt und löscht Node wie immer, `tsx/cli` verhält sich mit und ohne Vorlader gleich (Ausgabe, Exit-Code, Argumente) und startet mit ihm
 * keinen zweiten Prozess, und das Vorwärmen übersetzt alles, ohne eine einzige Prüfung auszuführen.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sammelimport, tempoUmgebung, VORWAERMEN_AB, waermeVor } from './lauf-tempo.mjs'

const tools = dirname(fileURLToPath(import.meta.url))
const wurzel = join(tools, '..')
const vorlader = join(tools, 'tsx-tempo.cjs').replace(/\\/g, '/')
const cli = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const lader = pathToFileURL(createRequire(join(wurzel, 'package.json')).resolve('tsx')).href
const ordner = mkdtempSync(join(tmpdir(), 'tsx-tempo-'))

try {
  // --- Cache: Eintrag sofort da und ganz, nie gelöscht; andere Pfade unverändert.
  const cache = join(ordner, 'tsx-0')
  mkdirSync(cache)
  const eintrag = join(cache, `17979-${'a'.repeat(40)}`)
  const fremd = join(ordner, 'fremd.txt')
  const probe = join(ordner, 'probe.mjs')
  writeFileSync(probe, `import fs from 'node:fs'
const [eintrag, fremd, art] = process.argv.slice(2)
if (art === 'abbruch') { fs.promises.writeFile(eintrag, 'ganz'); process.exit(0) }
await fs.promises.writeFile(eintrag, 'neu')
await fs.promises.unlink(eintrag)
await fs.promises.writeFile(fremd, 'weg')
await fs.promises.unlink(fremd)
`)
  const probiere = (art) => spawnSync(process.execPath, ['--require', vorlader, probe, eintrag, fremd, art], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
  assert.equal(probiere('abbruch').status, 0)
  assert.equal(readFileSync(eintrag, 'utf8'), 'ganz', 'process.exit direkt nach dem Schreiben verliert den Eintrag nicht')
  assert.equal(probiere('').status, 0)
  assert.equal(readFileSync(eintrag, 'utf8'), 'neu', 'ein Cache-Eintrag wird ersetzt, aber nicht gelöscht')
  assert.equal(existsSync(fremd), false, 'andere Dateien löscht Node wie immer')
  assert.deepEqual(readdirSync(cache), [`17979-${'a'.repeat(40)}`], 'keine Zwischendatei bleibt liegen')

  // --- tsx/cli: mit und ohne Vorlader dasselbe Verhalten.
  writeFileSync(join(ordner, 'package.json'), '{"type":"module"}')
  mkdirSync(join(ordner, 'cjs'))
  writeFileSync(join(ordner, 'cjs', 'package.json'), '{}')
  writeFileSync(join(ordner, 'cjs', 'haupt.ts'), 'const n: number = 1\nconsole.log(n, require.main === module)\n')
  writeFileSync(join(ordner, 'teil.ts'), 'export enum Farbe { Rot = "rot" }\n')
  const skript = join(ordner, 'skript.ts')
  writeFileSync(skript, `import { Farbe } from './teil.ts'
const art: string = process.argv[2] ?? ''
const einstieg = import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]!).href
console.log(JSON.stringify({ farbe: Farbe.Rot, argv: process.argv.slice(1), einstieg }))
if (process.env.PPID_AUS) console.log(process.ppid)
if (art === 'wirft') throw new Error('Absicht')
if (art === 'sieben') process.exit(7)
`)
  const ruf = (args, mit) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 60_000, windowsHide: true, cwd: ordner, env: { ...process.env, NODE_OPTIONS: mit ? `--require ${vorlader}` : '' } })
  for (const args of [['skript.ts', 'eins', '--zwei'], [skript], ['skript.ts', 'wirft'], ['skript.ts', 'sieben'], ['fehlt.ts'], ['cjs/haupt.ts'], ['--no-warnings', 'skript.ts', 'x']]) {
    const [ohne, mit] = [ruf(args, false), ruf(args, true)]
    assert.equal(mit.status, ohne.status, `Exit-Code gleich: ${args}`)
    assert.equal(mit.stdout, ohne.stdout, `Ausgabe gleich: ${args}`)
  }
  assert.equal(ruf(['cjs/haupt.ts'], true).stdout, '1 true\n', 'ein CommonJS-Skript bleibt das Hauptmodul')
  assert.equal(ruf(['skript.ts', 'wirft'], true).status, 1)
  assert.match(ruf(['skript.ts', 'wirft'], true).stderr, /Error: Absicht/)
  // Derselbe Prozess: der Elternprozess des Skripts ist dieser Test, nicht das CLI. Beginnt das Argument mit „-“, bleibt es beim CLI.
  const eltern = (args) => Number(spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 60_000, windowsHide: true, cwd: ordner, env: { ...process.env, NODE_OPTIONS: `--require ${vorlader}`, PPID_AUS: '1' } }).stdout.trim().split('\n')[1])
  assert.equal(eltern(['skript.ts']), process.pid, 'mit Vorlader läuft das Skript ohne zweiten Prozess')
  assert.notEqual(eltern(['--no-warnings', 'skript.ts']), process.pid, 'mit einem Schalter übernimmt das echte CLI')

  // --- typescript: derselbe Standardexport mit und ohne Vorlader, auch neben `require`.
  const tsProbe = join(wurzel, 'node_modules', '.tsx-tempo-probe.mjs')
  writeFileSync(tsProbe, `import { createRequire } from 'node:module'
import ts from 'typescript'
const cjs = createRequire(import.meta.url)('typescript')
console.log(ts.version, ts === cjs, Object.keys(ts).length, ts.createSourceFile('a.ts', 'const a = 1', 99).statements.length)
`)
  try {
    const [ohne, mit] = ['', `--require ${vorlader}`].map((NODE_OPTIONS) => spawnSync(process.execPath, ['--import', lader, tsProbe], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, NODE_OPTIONS } }))
    assert.equal(mit.status, 0, mit.stderr)
    assert.equal(mit.stdout, ohne.stdout, 'typescript: gleiche Fassung, gleiches Objekt wie require, gleiche Namen')
    assert.match(mit.stdout, / true \d+ 1\n$/)
  } finally {
    rmSync(tsProbe, { force: true })
  }

  // --- Reines Node: ein Skript mit `module.register` läuft unter dem Vorlader weiter (im selben Prozess darf dann kein `registerHooks` aktiv sein).
  const register = join(ordner, 'register.mjs')
  writeFileSync(join(ordner, 'ziel.mjs'), 'export const wert = 5\n')
  writeFileSync(register, `import { register } from 'node:module'
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s, k, n) { return n(s === 'alias' ? './ziel.mjs' : s, k) }"))
console.log((await import('alias')).wert)
`)
  const mitRegister = spawnSync(process.execPath, ['--require', vorlader, register], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
  assert.equal(mitRegister.stdout, '5\n', mitRegister.stderr)

  // --- Vorwärmen: alles übersetzt, nichts ausgeführt, unter der Schwelle gar nichts.
  const lauf = join(ordner, 'lauf')
  mkdirSync(lauf)
  const spur = join(ordner, 'gelaufen.txt')
  const pruefungen = Array.from({ length: VORWAERMEN_AB }, (_, i) => join(ordner, `check-${i}.ts`))
  for (const [i, datei] of pruefungen.entries()) writeFileSync(datei, `import { appendFileSync } from 'node:fs'\nconst nr: number = ${i}\nappendFileSync(${JSON.stringify(spur)}, String(nr))\n`)
  const env = { ...process.env, NODE_OPTIONS: `--require ${vorlader}`, TMPDIR: lauf, TEMP: lauf, TMP: lauf, ...tempoUmgebung(lauf) }
  const uebersetzt = () => readdirSync(lauf).filter((n) => /^tsx(-|$)/.test(n)).flatMap((n) => readdirSync(join(lauf, n))).length
  await waermeVor(pruefungen.slice(1), { wurzel, ordner: join(lauf, 'warm'), lader, env })
  assert.equal(uebersetzt(), 0, `unter ${VORWAERMEN_AB} Dateien bleibt es aus`)
  await waermeVor(pruefungen, { wurzel, ordner: join(lauf, 'warm'), lader, env })
  assert.ok(uebersetzt() >= VORWAERMEN_AB, `alle ${VORWAERMEN_AB} Prüfungen liegen übersetzt im Cache (${uebersetzt()})`)
  assert.equal(existsSync(spur), false, 'keine Prüfung wurde beim Vorwärmen ausgeführt')
  assert.match(sammelimport(['a.ts'], ordner, join(ordner, 'leer.mjs')), /import "file:.*\/a\.ts"\nimport \{ gibtEsNicht \}/)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('tsx-tempo: ok')
