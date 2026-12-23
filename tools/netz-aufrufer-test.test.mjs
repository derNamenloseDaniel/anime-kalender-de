/**
 * Netzfehler in einem Test, der den echten Wächter fährt (19.12.2026, PR 7349 und 7355: tools/uhr-in-tests.test.mjs warf ein Assertion-Rot,
 * weil `git fetch … origin main` in der Kette am Netz scheiterte). Kulisse: tools/heute-utc.test.mjs in einem Wegwerf-Repo ohne origin (Remote nicht erreichbar).
 * Rollen (je zwei Glieder): PR nach zug ohne erreichbares main → der Test endet mit Exit 3 und der Zeile „Netz: …“ (nicht prüfbar, kein Assertion-Rot);
 * ohne Basis zug (kein Abruf) → der Test endet grün mit Exit 0. Das Verhalten bei erreichbarem main und Verstoß (Exit 1) prüfen ratsche-main.test.mjs
 * und ratsche-main-verdrahtung.test.mjs. Der Netz-Zweig in tools/uhr-in-tests.test.mjs ist gleich gebaut und hat eine eigene Kulisse (zweiter Teil unten):
 * von dem Test (150 s) laufen in der Kulisse nur Kopf und Schluss mit dem Zweig `status === 3`; Rollen: Netz weg → Exit 3 mit Zeile „Netz“,
 * Grenze verletzt (main nicht gefragt) → Exit 1 mit dem Assertion-Rot, Grenze eingehalten → Exit 0.
 * Aufruf: node tools/netz-aufrufer-test.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const REPO = resolve(import.meta.dirname, '..')
const KOPIEN = ['heute-utc.test.mjs', 'heute-utc.mjs', 'ratsche-main.mjs', 'text-vorfilter.mjs', 'netz-exit.mjs']
// Nur als Text gelesen (heute-utc.test.mjs prüft Zeilen darin), nie ausgeführt: gehören nicht in die Kopierliste der Importe.
const NUR_TEXT = ['commit-data.sh', 'check-logic-liste.txt', 'heute-utc-grenzen.json']
const UHR_KOPIEN = ['uhr-in-tests.mjs', 'ratsche-main.mjs', 'text-vorfilter.mjs', 'netz-exit.mjs', 'uhr-in-tests-grenzen.json']
const R = mkdtempSync(join(tmpdir(), 'netz-aufrufer-'))

const git = (...a) => {
  const r = spawnSync('git', ['-C', R, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000, windowsHide: true })
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
}
const lauf = (env, test = 'heute-utc.test.mjs') => spawnSync(process.execPath, [join(R, 'tools', test)], { encoding: 'utf8', timeout: 120000, windowsHide: true, cwd: R, env: { ...process.env, ...env } })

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

  // Kulisse für tools/uhr-in-tests.test.mjs: nur Kopf (bis `try {`) und Schluss (ab dem echten Bestand), der lange Teil dazwischen entfällt.
  const uhrText = readFileSync(join(REPO, 'tools/uhr-in-tests.test.mjs'), 'utf8')
  const TRY = '\ntry {\n'
  const kopf = uhrText.indexOf(TRY) + TRY.length
  const schluss = uhrText.indexOf('  const echt = spawnSync(process.execPath, [werkzeug]')
  assert.ok(kopf > TRY.length && schluss > kopf, 'Kopf und Schluss des Tests gefunden')
  assert.ok(uhrText.indexOf(TRY, kopf) < 0 || uhrText.indexOf(TRY, kopf) > schluss, 'kein zweites try zwischen Kopf und Schluss')
  writeFileSync(join(R, 'tools/uhr-in-tests.test.mjs'), uhrText.slice(0, kopf) + uhrText.slice(schluss))
  for (const f of UHR_KOPIEN) copyFileSync(join(REPO, 'tools', f), join(R, 'tools', f))
  git('add', '-A', 'tools')
  git('commit', '-q', '-m', 'kulisse uhr')
  const UHR = 'uhr-in-tests.test.mjs'

  const uhrNetz = lauf({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' }, UHR)
  assert.equal(uhrNetz.status, 3, `uhr-in-tests.test: PR nach zug, kein Remote: Exit 3 (nicht prüfbar), kein Assertion-Rot: ${uhrNetz.stdout}${uhrNetz.stderr}`)
  assert.match(uhrNetz.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
  assert.doesNotMatch(uhrNetz.stderr, /AssertionError/)
  assert.doesNotMatch(uhrNetz.stdout, /Alle Prüfungen grün/)
  console.log('  ✓ uhr-in-tests.test: main nicht holbar → Exit 3, Zeile „Netz: …“, kein „grün“')

  const uhrGruen = lauf({ GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '' }, UHR)
  assert.equal(uhrGruen.status, 0, `uhr-in-tests.test: ohne Basis zug kein Abruf, grün: ${uhrGruen.stdout}${uhrGruen.stderr}`)
  assert.match(uhrGruen.stdout, /Alle Prüfungen grün\./)
  console.log('  ✓ uhr-in-tests.test: ohne Basis zug grün, Exit 0')

  // Inhaltliches Rot bleibt Exit 1: Grenze unter dem Bestand (-1 statt 0 Funde), kein Netz im Spiel.
  writeFileSync(join(R, 'tools/uhr-in-tests-grenzen.json'), JSON.stringify({ erlaubt: -1, erlaubtIndirekt: 99, erlaubtVorgabe: 99, erlaubtLaufzeit: 99, erlaubtPipeline: 99, erlaubtIntern: 99 }))
  const uhrRot = lauf({ GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '' }, UHR)
  assert.equal(uhrRot.status, 1, `uhr-in-tests.test: Grenze verletzt: Exit 1: ${uhrRot.stdout}${uhrRot.stderr}`)
  assert.match(uhrRot.stderr, /der echte Bestand liegt in der Grenze/)
  assert.doesNotMatch(uhrRot.stderr, /^Netz:/m)
  console.log('  ✓ uhr-in-tests.test: Grenze verletzt → Exit 1 ohne Netz-Zeile')
} finally {
  rmSync(join(R, 'node_modules'), { force: true })
  rmSync(R, { recursive: true, force: true })
}
console.log('netz-aufrufer-test.test: ok')
