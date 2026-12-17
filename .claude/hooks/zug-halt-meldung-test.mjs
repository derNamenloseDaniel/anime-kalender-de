// Test zu zug-halt-meldung.mjs: Zustand aus der Branch-API, Text, Cache-Frist, Netzfehler.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { zustandAus, text, meldung, FRIST_MS } from './zug-halt-meldung.mjs'

const HALT = { commit: { sha: 'a757cd626a0000', commit: { committer: { date: '2026-12-10T12:02:05Z' }, message: 'Zug-Halt: fremder Commit 0c6397ccb im Zug: PR #6443: Kette offen\n\nmehr' } } }

assert.deepEqual(zustandAus(404, null), { halt: false }, '404 heißt: kein Halt')
assert.equal(zustandAus(500, null), null, 'Serverfehler ist unlesbar, nicht „kein Halt“')
assert.equal(zustandAus(200, {}), null, '200 ohne Commit ist unlesbar')
assert.equal(zustandAus(500, HALT), null, 'nur 200 zählt als Halt, auch wenn der Körper einen Commit trägt')
const z = zustandAus(200, HALT)
assert.deepEqual(z, { halt: true, sha: 'a757cd626', zeit: '2026-12-10T12:02:05Z', grund: 'Zug-Halt: fremder Commit 0c6397ccb im Zug: PR #6443: Kette offen' })
assert.ok(text(z).startsWith('[ALARM Zug steht seit 2026-12-10T12:02:05Z (origin/zug-halt a757cd626): Zug-Halt: fremder Commit'), text(z))
// Daniel 17.12.2026: Technisches löst der Dirigent selbst; die Meldung darf den Halt nie an Daniel verweisen.
assert.match(text(z), /selbst lösen/, 'Meldung nennt den eigenen Weg')
assert.doesNotMatch(text(z), /Daniels „E/, 'Meldung verlangt keine Freigabe von Daniel')
assert.equal(text({ halt: false }), '', 'fährt der Zug, bleibt es still')
assert.equal(text(null), '', 'ohne Stand still')

const dir = mkdtempSync(join(tmpdir(), 'zug-halt-'))
try {
  const datei = join(dir, 'state', 'zug-halt.json')
  let aufrufe = 0
  const holen = async () => { aufrufe++; return zustandAus(200, HALT) }
  assert.match(await meldung(1000, holen, datei), /ALARM Zug steht/, 'erster Aufruf holt und meldet')
  assert.equal(aufrufe, 1)
  await meldung(1000 + FRIST_MS - 1, holen, datei)
  assert.equal(aufrufe, 1, 'innerhalb der Frist aus dem Cache')
  await meldung(1000 + FRIST_MS + 1, async () => { aufrufe++; return zustandAus(404, null) }, datei)
  assert.equal(aufrufe, 2, 'nach der Frist neu geholt')
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).halt, false, 'Freigabe landet im Cache')
  writeFileSync(datei, JSON.stringify({ ...zustandAus(200, HALT), geprueft: 0 }))
  assert.match(await meldung(FRIST_MS * 5, async () => { throw new Error('Netz weg') }, datei), /ALARM/, 'Netzfehler: alter Halt bleibt gemeldet')
  assert.match(await meldung(FRIST_MS * 5, async () => null, datei), /ALARM/, 'unlesbare Antwort überschreibt den Halt nicht')
  // Prüfer 6470: eine halb geschriebene Cache-Datei darf den Hook nicht dauerhaft stumm machen
  writeFileSync(datei, '{"halt":tr')
  assert.match(await meldung(FRIST_MS * 6, async () => zustandAus(200, HALT), datei), /ALARM Zug steht/, 'kaputte Cache-Datei: holt neu und meldet')
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).halt, true, 'kaputte Cache-Datei wird ersetzt')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log('zug-halt-meldung-test: ok')
