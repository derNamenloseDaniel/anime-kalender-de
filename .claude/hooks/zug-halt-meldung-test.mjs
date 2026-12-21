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
assert.deepEqual(z, { halt: true, sha: 'a757cd626', zeit: '2026-12-10T12:02:05Z', grund: 'Zug-Halt: fremder Commit 0c6397ccb im Zug: PR #6443: Kette offen', ohneSpitze: true })
assert.ok(text(z).startsWith('[ALARM Zug steht seit 2026-12-10T12:02:05Z (origin/zug-halt a757cd626): Zug-Halt: fremder Commit'), text(z))
// N-450 (17.12.2026, E152): der Halt wird selbst gelöst, nie auf Daniels „E<n> ja“ gewartet; zwei Halt-Fälle
const MIT_SPITZE = { commit: { sha: 'b1c2d3e4f5a6', commit: { committer: { date: '2026-12-17T01:00:00Z' }, message: `Zug-Halt: Fahrt rot\n\nZug-Spitze: ${'c'.repeat(40)}` } } }
for (const h of [HALT, MIT_SPITZE]) {
  const t = text(zustandAus(200, h))
  assert.ok(!/E<n> ja|Freigabe nur mit/.test(t), `keine Wartepflicht auf Daniel: ${t}`)
  assert.match(t, /selbst lösen, ohne Frage an Daniel \(E152, Daniel 17\.12\.\)/, t)
  assert.match(t, /zug-fahrt\.yml -f modus=start/, 'nennt den Neustart')
  if (h === MIT_SPITZE) assert.match(t, /kein Fahrt-PR mehr offen/, 'warnt vor dem Start bei offenem Fahrt-PR (20.12.2026: start meldete nur „Fahrt läuft, keine neue“)')
}
// Selbstheilung (18.12.2026, Prüfer A1 PR 7246): mit Marke Zug-Spitze löst grüne Probe den Halt, ohne Marke (alter Halt) nur von Hand
{
  assert.equal(zustandAus(200, MIT_SPITZE).ohneSpitze, false)
  const mit = text(zustandAus(200, MIT_SPITZE))
  assert.match(mit, /der Halt löst sich bei grüner Probe selbst/, mit)
  assert.match(mit, /von Hand löschen nur, wenn die Probe trotz Fix rot bleibt/, mit)
  const ohne = text(zustandAus(200, HALT))
  assert.match(ohne, /dieser Halt trägt keine Zug-Spitze \(vor der Selbstheilung gesetzt\) und löst sich nicht selbst: nach grünem Fix zug-halt von Hand löschen/, ohne)
  assert.ok(!/löst sich bei grüner Probe selbst/.test(ohne), ohne)
}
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
