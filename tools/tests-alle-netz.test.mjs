/**
 * `tools/tests-alle.mjs` wiederholt einen Test mit Exit 3 („nicht prüfbar (Netz)“, tools/netz-exit.mjs) einmal, wie check-logic-alle.mjs (19.12.2026):
 * Ein Test, der den echten Wächter fährt (tools/uhr-in-tests.test.mjs, heute-utc.test.mjs), endet bei gescheitertem Abruf von origin/main mit Exit 3.
 * Läufer-Kopie in einem Wegwerf-Git-Repo, Tests als Fakes mit Zählerdatei. Rollen (je zwei Glieder):
 * Netz kurz weg (erst 3, dann 0) → grün, zwei Läufe; Netz bleibt weg (zweimal 3) → rot, Exit 3, Zeile „nicht prüfbar (Netz)“, zwei Läufe, keine Schleife;
 * echtes Urteil (Exit 1, auch nach Exit 3) → rot ohne Netz-Zeile; grün (Exit 0) → ein Lauf.
 * Aufruf: `node tools/tests-alle-netz.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const WURZEL = resolve(import.meta.dirname, '..')
const KOPIEN = ['tests-alle.mjs', 'tests-teil.mjs', 'arbeiterpool.mjs', 'netz-exit.mjs', 'ergebnis-muster.mjs', 'git-stand-wache.mjs', 'sperre-umgebung.mjs', 'bau-umgebung.mjs', 'bestand-sperre.cjs', 'pr-basis.mjs', 'tests-liste.mjs', 'pruefung-ort.mjs']
const ordner = mkdtempSync(join(tmpdir(), 'tests-alle-netz-'))

/** Fake-Test: hängt je Lauf ein Zeichen an `marker/<name>` und liefert die Exit-Codes der Reihe nach (der letzte gilt weiter). */
const testText = (name, codes) => `import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const m = join(import.meta.dirname, '..', 'marker')
mkdirSync(m, { recursive: true })
appendFileSync(join(m, ${JSON.stringify(name)}), 'x')
const n = readFileSync(join(m, ${JSON.stringify(name)}), 'utf8').length
const codes = ${JSON.stringify(codes)}
process.exit(codes[Math.min(n, codes.length) - 1])
`
const laeufe = (name) => {
  try {
    return readFileSync(join(ordner, 'marker', name), 'utf8').length
  } catch {
    return 0
  }
}

try {
  mkdirSync(join(ordner, 'tools'))
  mkdirSync(join(ordner, '.claude', 'hooks'), { recursive: true })
  for (const k of KOPIEN) copyFileSync(join(WURZEL, 'tools', k), join(ordner, 'tools', k))
  copyFileSync(join(WURZEL, 'package.json'), join(ordner, 'package.json'))
  symlinkSync(join(WURZEL, 'node_modules'), join(ordner, 'node_modules'), 'junction')
  writeFileSync(join(ordner, '.gitignore'), 'node_modules\nmarker\n')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: ordner, stdio: 'ignore', timeout: 30_000 })
  git('init', '-q')
  const fahre = (faelle) => {
    rmSync(join(ordner, 'marker'), { recursive: true, force: true })
    for (const f of readdirTests()) unlinkSync(join(ordner, 'tools', f))
    for (const [name, codes] of Object.entries(faelle)) writeFileSync(join(ordner, 'tools', `${name}.test.mjs`), testText(name, codes))
    git('add', '.')
    git('commit', '-q', '-m', 'a', '--allow-empty')
    return spawnSync(process.execPath, [join(ordner, 'tools', 'tests-alle.mjs'), '--alle'], { cwd: ordner, encoding: 'utf8', timeout: 120_000, env: { ...process.env, NETZ_WIEDERHOLEN_PAUSE_S: '0.05' } })
  }
  const readdirTests = () => execFileSync('git', ['ls-files', 'tools'], { cwd: ordner, encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.test.mjs')).map((f) => f.replace(/^tools\//, ''))

  // Netz kurz weg: zwei Fälle, beide grün nach genau einer Wiederholung.
  let r = fahre({ 'kurz-1': [3, 0], 'kurz-2': [3, 0] })
  assert.equal(r.status, 0, `Netz kurz weg: grün: ${r.stdout}${r.stderr}`)
  assert.deepEqual([laeufe('kurz-1'), laeufe('kurz-2')], [2, 2], 'je eine Wiederholung')
  console.log('  ✓ Netz kurz weg (zwei Tests): eine Wiederholung, grün')

  // Netz bleibt weg: rot, Netz-Zeile, genau zwei Läufe je Test.
  r = fahre({ 'weg-1': [3, 3], 'weg-2': [3, 3] })
  assert.equal(r.status, 1, `Netz bleibt weg: rot (mit --alle Exit 1): ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /tools\/weg-1\.test\.mjs \(nicht prüfbar \(Netz\)\)/)
  assert.match(r.stderr, /tools\/weg-2\.test\.mjs \(nicht prüfbar \(Netz\)\)/)
  assert.deepEqual([laeufe('weg-1'), laeufe('weg-2')], [2, 2], 'keine Schleife: genau zwei Läufe')
  console.log('  ✓ Netz bleibt weg (zwei Tests): zwei Läufe, rot mit Netz-Zeile')

  // Ohne --alle: Exit 3 des roten Tests, Zeile nennt „nicht prüfbar (Netz)“.
  rmSync(join(ordner, 'marker'), { recursive: true, force: true })
  const ohneAlle = spawnSync(process.execPath, [join(ordner, 'tools', 'tests-alle.mjs')], { cwd: ordner, encoding: 'utf8', timeout: 120_000, env: { ...process.env, NETZ_WIEDERHOLEN_PAUSE_S: '0.05' } })
  assert.equal(ohneAlle.status, 3, `ohne --alle: Exit 3 = nicht prüfbar (Netz): ${ohneAlle.stdout}${ohneAlle.stderr}`)
  assert.match(ohneAlle.stderr, /nicht prüfbar \(Netz\), auch nach einer Wiederholung \(Exit 3\), und damit rot/)
  console.log('  ✓ ohne --alle: Exit 3 mit Netz-Zeile')

  // Urteil und grün: keine Wiederholung ohne Exit 3, keine Netz-Zeile.
  r = fahre({ 'urteil-1': [1], 'urteil-2': [3, 1], 'gruen-1': [0], 'gruen-2': [0] })
  assert.equal(r.status, 1, `Urteil: rot: ${r.stdout}${r.stderr}`)
  assert.doesNotMatch(r.stderr, /nicht prüfbar \(Netz\)/)
  assert.deepEqual([laeufe('urteil-1'), laeufe('urteil-2'), laeufe('gruen-1'), laeufe('gruen-2')], [1, 2, 1, 1], 'Exit 1 nie wiederholt, Exit 3 dann Urteil einmal, grün ein Lauf')
  console.log('  ✓ Urteil und grün: ohne Netz-Zeile, Läufe 1/2/1/1')
  console.log('tests-alle-netz.test: ok')
} finally {
  unlinkSync(join(ordner, 'node_modules')) // Link zuerst lösen, damit rmSync nicht ins echte node_modules greift
  rmSync(ordner, { recursive: true, force: true })
}
