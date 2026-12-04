// Grenzen von tools/pr-mergen.mjs und tools/zweig-neu-pushen.mjs (E142): enge Freigabe im Auto-Modus nur, solange diese halten.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prNummer, mergeArgumente } from './pr-mergen.mjs'
import { sperrGrund, fernGrund } from './zweig-neu-pushen.mjs'

const SHA = 'a'.repeat(40)

test('pr-mergen: nur genau eine PR-Nummer', () => {
  assert.equal(prNummer(['5949']), '5949')
  for (const a of [[], ['0'], ['59x'], ['5949', '--admin'], ['--admin'], ['1; rm']]) assert.equal(prNummer(a), null, a.join(' '))
})

test('pr-mergen: Squash auf festem Kopf, nie --admin', () => {
  const a = mergeArgumente('5949', 'fix: x', SHA)
  assert.deepEqual(a, ['pr', 'merge', '5949', '--squash', '--subject', 'fix: x (#5949)', '--match-head-commit', SHA])
  assert.ok(!a.includes('--admin'))
  assert.throws(() => mergeArgumente('5949', 't', 'abc'))
})

test('zweig-neu-pushen: main, zug, daten/ und Kurz-SHA gesperrt', () => {
  assert.equal(sperrGrund('fix/laufstatus-sofort', SHA), null)
  for (const z of ['main', 'zug', 'daten/x', 'fix/', 'HEAD', 'refs/heads/main', 'fix/a..b', 'fix/a b']) assert.ok(sperrGrund(z, SHA), z)
  assert.ok(sperrGrund('fix/a', '2b06500f53'))
})

test('zweig-neu-pushen: Fernzweig auf altem Kopf und offener PR nötig', () => {
  assert.equal(fernGrund('fix/a', SHA, SHA, [SHA]), null)
  assert.ok(fernGrund('fix/a', SHA, 'b'.repeat(40), [SHA]))
  assert.ok(fernGrund('fix/a', SHA, '', [SHA]))
  assert.ok(fernGrund('fix/a', SHA, SHA, ['']))
})
