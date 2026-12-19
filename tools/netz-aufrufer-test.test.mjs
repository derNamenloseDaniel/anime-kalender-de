/**
 * Netzfehler in einem Test, der den echten Wächter fährt (19.12.2026, PR 7349 und 7355: tools/uhr-in-tests.test.mjs warf ein Assertion-Rot,
 * weil `git fetch … origin main` in der Kette am Netz scheiterte). Kulisse: tools/heute-utc.test.mjs in einem Wegwerf-Repo ohne origin (Remote nicht erreichbar).
 * Rollen (je zwei Glieder): PR nach zug ohne erreichbares main → der Test endet mit Exit 3 und der Zeile „Netz: …“ (nicht prüfbar, kein Assertion-Rot);
 * ohne Basis zug (kein Abruf) → der Test endet grün mit Exit 0. Das Verhalten bei erreichbarem main und Verstoß (Exit 1) prüfen ratsche-main.test.mjs
 * und ratsche-main-verdrahtung.test.mjs. Die Netz-Zweige in tools/uhr-in-tests.test.mjs und tools/heute-utc.test.mjs sind gleich gebaut.
 * Aufruf: node tools/netz-aufrufer-test.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const REPO = resolve(import.meta.dirname, '..')
const KOPIEN = ['heute-utc.test.mjs', 'heute-utc.mjs', 'ratsche-main.mjs', 'netz-exit.mjs']
// Nur als Text gelesen (heute-utc.test.mjs prüft Zeilen darin), nie ausgeführt: gehören nicht in die Kopierliste der Importe.
const NUR_TEXT = ['commit-data.sh', 'check-logic-liste.txt', 'heute-utc-grenzen.json']
const R = mkdtempSync(join(tmpdir(), 'netz-aufrufer-'))

const git = (...a) => {
  const r = spawnSync('git', ['-C', R, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000, windowsHide: true })
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
}
const lauf = (env) => spawnSync(process.execPath, [join(R, 'tools/heute-utc.test.mjs')], { encoding: 'utf8', timeout: 120000, windowsHide: true, cwd: R, env: { ...process.env, ...env } })

try {
  mkdirSync(join(R, 'tools'))
  mkdirSync(join(R, 'pipeline'))
  for (const f of [...KOPIEN, ...NUR_TEXT]) copyFileSync(join(REPO, 'tools', f), join(R, 'tools', f))
  writeFileSync(join(R, 'pipeline/leer.ts'), 'export const t = 1\n')
  symlinkSync(join(REPO, 'node_modules'), join(R, 'node_modules'), 'junction')
  git('init', '-q', '-b', 'main')
  git('add', '-A', 'tools', 'pipeline')
  git('commit', '-q', '-m', 'kulisse')

  const netz = lauf({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' })
  assert.equal(netz.status, 3, `PR nach zug, kein Remote: Exit 3 (nicht prüfbar), kein Assertion-Rot: ${netz.stdout}${netz.stderr}`)
  assert.match(netz.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
  assert.doesNotMatch(netz.stderr, /AssertionError/)
  console.log('  ✓ Test mit echtem Wächter: main nicht holbar → Exit 3, Zeile „Netz: …“')

  const gruen = lauf({ GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '' })
  assert.equal(gruen.status, 0, `ohne Basis zug kein Abruf, grün: ${gruen.stdout}${gruen.stderr}`)
  assert.match(gruen.stdout, /Alle Prüfungen grün\./)
  console.log('  ✓ Test mit echtem Wächter: ohne Basis zug grün, Exit 0')
} finally {
  rmSync(join(R, 'node_modules'), { force: true })
  rmSync(R, { recursive: true, force: true })
}
console.log('netz-aufrufer-test.test: ok')
