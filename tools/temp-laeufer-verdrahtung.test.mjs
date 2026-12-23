/**
 * Prüft, dass `check-logic-alle.mjs` und `tests-alle.mjs` den Lauf-Ordner (`tools/temp-lauf.mjs`, N-767) wirklich einhängen: Kopie der Läufer in einem Temp-Git-Repo, eine Wegwerf-Prüfung
 * legt per `mkdtemp(join(tmpdir(), …))` einen Ordner an und schreibt `tmpdir()` samt Ordner in eine Marke außerhalb des Repos. Erwartet: `tmpdir()` ist `<Basis>/lauf-temp-<hex>`,
 * und nach dem Lauf ist die Basis leer, auch wenn die Prüfung rot endet (Prüfer-Befund 1 zu PR 7471). Ohne `temp.umgebung(…)` an den Aufrufseiten ist dieser Test rot.
 * Aufruf: `node tools/temp-laeufer-verdrahtung.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const WURZEL = resolve(import.meta.dirname, '..')
const KOPIEN = ['check-logic-alle.mjs', 'lauf-tempo.mjs', 'tests-alle.mjs', 'tests-teil.mjs', 'arbeiterpool.mjs', 'netz-exit.mjs', 'ergebnis-muster.mjs', 'git-stand-wache.mjs', 'sperre-umgebung.mjs', 'temp-lauf.mjs', 'bau-umgebung.mjs', 'bestand-sperre.cjs', 'check-logic-vollstaendig.mjs', 'check-logic-historie.mjs', 'liste-pruefen.mjs', 'pr-basis.mjs', 'ratsche-main.mjs', 'tests-liste.mjs', 'pruefung-ort.mjs']
const PRUEFUNG = (exit) => `import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const d = mkdtempSync(join(tmpdir(), 'leck-'))
writeFileSync(process.env.MARKE, tmpdir() + '|' + d)
process.exit(${exit})
`

/** Eine Kopie der Läufer im Temp-Git-Repo `top/repo`; `top/basis` ist das Temp, das der Läufer sieht; die Marke liegt in `top`, außerhalb des Repos (sonst meldet der Git-Wächter eine neue Datei). */
function baueRepo(name, exit) {
  const top = mkdtempSync(join(tmpdir(), 'temp-laeufer-'))
  const repo = join(top, 'repo')
  mkdirSync(join(top, 'basis'))
  mkdirSync(join(repo, 'tools'), { recursive: true })
  mkdirSync(join(repo, '.claude', 'hooks'), { recursive: true })
  for (const k of KOPIEN) copyFileSync(join(WURZEL, 'tools', k), join(repo, 'tools', k))
  copyFileSync(join(WURZEL, 'package.json'), join(repo, 'package.json'))
  symlinkSync(join(WURZEL, 'node_modules'), join(repo, 'node_modules'), 'junction')
  writeFileSync(join(repo, name), PRUEFUNG(exit))
  writeFileSync(join(repo, 'liste.txt'), `${name}\n`)
  writeFileSync(join(repo, '.gitignore'), 'node_modules\n')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, stdio: 'ignore', timeout: 30_000 })
  git('init', '-q')
  git('add', '.')
  git('commit', '-q', '-m', 'a')
  return { top, repo }
}

const alle = []

function pruefeLaeufer(titel, skript, name, args, exit) {
  const { top, repo } = baueRepo(name, exit)
  alle.push(repo, top)
  const basis = join(top, 'basis')
  const marke = join(top, 'marke.txt')
  const env = { ...process.env, TMPDIR: basis, TEMP: basis, TMP: basis, MARKE: marke }
  const r = spawnSync(process.execPath, [join(repo, 'tools', skript), ...args], { cwd: repo, encoding: 'utf8', env, timeout: 120_000 })
  const zeigen = `${r.stdout}\n${r.stderr}`
  assert.equal(r.status === 0, exit === 0, `${titel} (Prüfung Exit ${exit}): Läufer-Exit ${r.status}\n${zeigen}`)
  assert.ok(existsSync(marke), `${titel} (Exit ${exit}): die Prüfung lief nicht\n${zeigen}`)
  const [sieht, leck] = readFileSync(marke, 'utf8').split('|')
  assert.match(sieht.slice(basis.length), /^\/lauf-temp-[0-9a-f]{6}$/, `${titel} (Exit ${exit}): tmpdir() der Prüfung ist nicht der Lauf-Ordner: ${sieht}`)
  assert.ok(sieht.startsWith(`${basis}/`) && leck.startsWith(`${sieht}/leck-`), `${titel} (Exit ${exit}): das Leck liegt nicht im Lauf-Ordner: ${leck}`)
  assert.ok(!existsSync(leck), `${titel} (Exit ${exit}): das Leck der Prüfung blieb liegen`)
  assert.deepEqual(readdirSync(basis), [], `${titel} (Exit ${exit}): nach dem Lauf liegt etwas im Temp`)
  console.log(`  ✓ ${titel}: Prüfung sieht den Lauf-Ordner, danach ist das Temp leer (Prüfung Exit ${exit})`)
}

try {
  for (const exit of [0, 1]) {
    pruefeLaeufer('check-logic-alle', 'check-logic-alle.mjs', 'leckt.mjs', ['liste.txt', 'check:bestand-liste'], exit)
    pruefeLaeufer('tests-alle', 'tests-alle.mjs', 'tools/leckt.test.mjs', [], exit)
  }
  console.log('temp-laeufer-verdrahtung.test: ok')
} finally {
  for (const o of alle) {
    rmSync(join(o, 'node_modules'), { force: true }) // nur der Link (ohne recursive), damit der folgende rmSync nicht ins echte node_modules greift; fehlt er, ist das kein Fehler
    rmSync(o, { recursive: true, force: true })
  }
}
