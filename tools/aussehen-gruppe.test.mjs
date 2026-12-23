/**
 * Test zu tools/aussehen-gruppe.mjs: Argumente, Reihenfolge (Spuren nebeneinander, `--allein` danach einzeln), rote Befehle, echter Prozess mit npm.
 * Aufruf: node tools/aussehen-gruppe.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { einzelbefehle, fahre, leseGruppe } from './aussehen-gruppe.mjs'

const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((n) => `npm run ${n}`)

// Argumente: alles, was still wegfiele, wirft
assert.deepEqual(leseGruppe(['--spur', A, B, '--spur', C, '--allein', D, E]), { spuren: [[A, B], [C]], allein: [D, E] })
assert.deepEqual(leseGruppe(['--allein', D]), { spuren: [], allein: [D] })
assert.throws(() => leseGruppe([A]), /Befehl vor/)
assert.throws(() => leseGruppe([]), /keine Befehle/)
assert.throws(() => leseGruppe(['--spur', '--spur', A]), /leere Spur/)
assert.throws(() => leseGruppe(['--spur', A, '--allein', A]), /doppelt/)
for (const fremd of ['npm run a && true', 'npm run a; true', 'node x.mjs', '--spurr']) assert.throws(() => leseGruppe(['--spur', fremd]), /nur "npm run <name>" erlaubt/, fremd)

// Matrix-Eintrag: Gruppe zerlegt, einfacher Befehl unverändert
assert.deepEqual(einzelbefehle(`node tools/aussehen-gruppe.mjs --spur "${A}" "${B}" --allein "${C}"`), [A, B, C])
assert.deepEqual(einzelbefehle(A), [A])

/** Attrappe: jeder Befehl endet erst auf Zuruf; `verlauf` hält Start und Ende fest. */
function attrappe(codes = {}) {
  const verlauf = []
  const offen = new Map()
  const fuehre = (befehl) => {
    verlauf.push(`+${befehl.at(-1)}`)
    return new Promise((fertig) => offen.set(befehl, () => { verlauf.push(`-${befehl.at(-1)}`); fertig({ code: codes[befehl] ?? 0, aus: `Ausgabe ${befehl}\n` }) }))
  }
  const beende = async (befehl) => {
    offen.get(befehl)()
    await new Promise((r) => setImmediate(r))
  }
  return { verlauf, fuehre, beende }
}

// Spuren laufen nebeneinander, in der Spur nacheinander; --allein startet erst nach der letzten Spur und je einzeln; Rot hält nichts auf
{
  const { verlauf, fuehre, beende } = attrappe({ [A]: 3, [D]: 1 })
  const zeilen = []
  let zeit = 0
  const lauf = fahre({ spuren: [[A, B], [C]], allein: [D, E] }, fuehre, (z) => zeilen.push(z), () => (zeit += 1000))
  assert.deepEqual(verlauf, ['+a', '+c'], 'beide Spuren starten sofort, b wartet auf a')
  await beende(A)
  assert.deepEqual(verlauf, ['+a', '+c', '-a', '+b'], 'b läuft trotz rotem a')
  await beende(B)
  assert.deepEqual(verlauf.slice(4), ['-b'], 'd wartet auf die Spur c')
  await beende(C)
  assert.deepEqual(verlauf.slice(5), ['-c', '+d'], 'd läuft allein, e wartet')
  await beende(D)
  await beende(E)
  assert.deepEqual(verlauf.slice(7), ['-d', '+e', '-e'])
  assert.deepEqual(await lauf, [A, D], 'die roten Befehle')
  assert.ok(zeilen.includes(`▶ ${A}`), 'Startzeile')
  assert.ok(zeilen.includes(`::group::${B}\nAusgabe ${B}\n::endgroup::`), 'Ausgabe am Stück')
  assert.ok(zeilen.some((z) => /^✗ npm run a \(\d+ s, Exit 3\)$/.test(z)))
  assert.ok(zeilen.some((z) => /^✓ npm run e \(1 s, Exit 0\)$/.test(z)))
}

// Prozess: echte npm-Skripte; Exit-Code und beide Ausgabeströme
{
  const ordner = mkdtempSync(join(tmpdir(), 'aussehen-gruppe-'))
  try {
    writeFileSync(join(ordner, 'package.json'), JSON.stringify({ scripts: { gut: 'echo laeuft', schlecht: 'echo kaputt >&2 && exit 4' } }))
    const lauf = (...args) => spawnSync(process.execPath, [resolve(import.meta.dirname, 'aussehen-gruppe.mjs'), ...args], { cwd: ordner, encoding: 'utf8', timeout: 30_000, windowsHide: true })
    const gruen = lauf('--spur', 'npm run gut')
    assert.equal(gruen.status, 0, gruen.stderr)
    assert.match(gruen.stdout, /^laeuft\s*$/m)
    assert.doesNotMatch(gruen.stdout, /::error::/)
    const rot = lauf('--spur', 'npm run schlecht', 'npm run gut')
    assert.equal(rot.status, 1)
    assert.match(rot.stdout, /^kaputt\s*$/m)
    assert.match(rot.stdout, /^laeuft\s*$/m, 'der Befehl nach dem roten lief')
    assert.match(rot.stdout, /^::error::Rot: npm run schlecht$/m)
    assert.notEqual(lauf().status, 0, 'ohne Befehle rot')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

console.log('aussehen-gruppe.test: Argumente, Reihenfolge, Rot und Prozess ok')
