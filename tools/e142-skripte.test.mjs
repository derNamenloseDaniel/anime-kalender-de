// Grenzen und Ablauf von tools/pr-mergen.mjs und tools/zweig-neu-pushen.mjs (E142): enge Freigabe im Auto-Modus nur, solange diese halten.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prNummer, mergeArgumente, ablauf as mergeAblauf, EXIT_ENTWURF } from './pr-mergen.mjs'
import { sperrGrund, fernGrund, pushArgumente, ablauf as pushAblauf } from './zweig-neu-pushen.mjs'

const SHA = 'a'.repeat(40)
const SHA2 = 'b'.repeat(40)

test('pr-mergen: nur genau eine PR-Nummer', () => {
  assert.equal(prNummer(['5949']), '5949')
  for (const a of [[], ['0'], ['59x'], ['5949', '--admin'], ['--admin'], ['1; rm']]) assert.equal(prNummer(a), null, a.join(' '))
})

test('pr-mergen: Squash auf festem Kopf, nie --admin, „(#N)“ nicht doppelt', () => {
  const a = mergeArgumente('5949', 'fix: x', SHA)
  assert.deepEqual(a, ['pr', 'merge', '5949', '--squash', '--subject', 'fix: x (#5949)', '--match-head-commit', SHA])
  assert.ok(!a.includes('--admin'))
  assert.equal(mergeArgumente('5949', 'fix: x (#5949)', SHA)[5], 'fix: x (#5949)')
  assert.throws(() => mergeArgumente('5949', 't', 'abc'))
})

/** Protokolliert die Schritte des Merge-Ablaufs; der Kopf wechselt nach dem Nachrechnen auf SHA2 (Push dazwischen). */
function mergeWelt(nachExit, { entwurf = 'false', bereitExit = 0, laeufe = [] } = {}) {
  const schritte = []
  let kopf = SHA
  const exit = mergeAblauf('5949', {
    lies: (f) => { schritte.push(`lies ${f}`); return f === 'headRefOid' ? kopf : f === 'isDraft' ? entwurf : 'fix: x' },
    prueferLaeufe: () => { schritte.push('pruefer'); return laeufe },
    bereit: () => { schritte.push('ready'); return bereitExit },
    rechneNach: () => { schritte.push('nachrechnen'); kopf = SHA2; return nachExit },
    merge: (args) => { schritte.push(`merge ${args.at(-1)}`); return 0 },
  })
  return { exit, schritte }
}

test('pr-mergen Ablauf: Kopf vor dem Nachrechnen, Merge auf diesem Kopf', () => {
  const { exit, schritte } = mergeWelt(0)
  assert.equal(exit, 0)
  assert.deepEqual(schritte, ['lies isDraft', 'lies headRefOid', 'pruefer', 'nachrechnen', 'lies title', `merge ${SHA}`])
})

test('pr-mergen Ablauf: Entwurf → nur ready, Exit 7, kein Nachrechnen und kein Merge', () => {
  const { exit, schritte } = mergeWelt(0, { entwurf: 'true' })
  assert.equal(exit, EXIT_ENTWURF)
  assert.equal(EXIT_ENTWURF, 7)
  assert.deepEqual(schritte, ['lies isDraft', 'ready'])
})

test('pr-mergen Ablauf: Entwurf und gh pr ready scheitert → dessen Exit, kein Merge', () => {
  const { exit, schritte } = mergeWelt(0, { entwurf: 'true', bereitExit: 1 })
  assert.equal(exit, 1)
  assert.deepEqual(schritte, ['lies isDraft', 'ready'])
})

test('pr-mergen Ablauf: Nachrechnen ≠ 0 → kein Merge, Exit durchgereicht', () => {
  for (const n of [2, 4, 5]) {
    const { exit, schritte } = mergeWelt(n)
    assert.equal(exit, n)
    assert.ok(!schritte.some((s) => s.startsWith('merge')), String(n))
  }
})

test('zweig-neu-pushen: main, zug, daten/ und Kurz-SHA gesperrt', () => {
  assert.equal(sperrGrund('fix/laufstatus-sofort', SHA), null)
  for (const z of ['main', 'zug', 'daten/x', 'fix/', 'HEAD', 'refs/heads/main', 'fix/a..b', 'fix/a b']) assert.ok(sperrGrund(z, SHA), z)
  assert.ok(sperrGrund('fix/a', '2b06500f53'))
})

test('zweig-neu-pushen: Fernzweig auf altem Kopf und offener PR ohne Fork nötig', () => {
  assert.equal(fernGrund('fix/a', SHA, SHA, [{ kopf: SHA, fork: false }]), null)
  assert.ok(fernGrund('fix/a', SHA, SHA2, [{ kopf: SHA, fork: false }]))
  assert.ok(fernGrund('fix/a', SHA, '', [{ kopf: SHA, fork: false }]))
  assert.ok(fernGrund('fix/a', SHA, SHA, []))
  assert.ok(fernGrund('fix/a', SHA, SHA, [{ kopf: SHA, fork: true }]))
})

test('zweig-neu-pushen Ablauf: Push nur mit Lease auf den alten Kopf, Grenze → Exit 2 ohne Push', () => {
  const pushes = []
  const welt = (fern) => ({ fernKopf: () => fern, offenePrs: () => [{ kopf: SHA, fork: false }], push: (a) => { pushes.push(a); return 0 }, melde: () => {} })
  assert.equal(pushAblauf('fix/a', SHA, welt(SHA)), 0)
  assert.deepEqual(pushes, [pushArgumente('fix/a', SHA)])
  assert.deepEqual(pushes[0], ['push', `--force-with-lease=fix/a:${SHA}`, 'origin', 'HEAD:fix/a'])
  assert.equal(pushAblauf('main', SHA, welt(SHA)), 2)
  assert.equal(pushAblauf('fix/a', SHA, welt(SHA2)), 2)
  assert.equal(pushes.length, 1)
})

test('pr-mergen Ablauf: Prüfer-Lauf läuft auf dem Kopf → Exit 8, weder Nachrechnen noch Merge', () => {
  const { exit, schritte } = mergeWelt(0, { laeufe: [{ displayTitle: `PR-Prüfer #5949 ${SHA.slice(0, 9)}`, status: 'in_progress' }] })
  assert.equal(exit, 8)
  assert.deepEqual(schritte, ['lies isDraft', 'lies headRefOid', 'pruefer'])
})
