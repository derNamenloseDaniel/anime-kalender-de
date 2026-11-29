import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { standAnfrage } from './stand-ablage.mjs'

const a = standAnfrage('daten.tar.gz', { LAUF_TOKEN: 't', LAUF_WORKER: 'https://w.example.invalid/' })
assert.equal(a.adresse, 'https://w.example.invalid/stand/daten.tar.gz')
assert.equal(a.kopf.Authorization, 'Bearer t')
assert.match(standAnfrage('x', { LAUF_TOKEN: 't' }).adresse, /^https:\/\/.+\/stand\/x$/)
assert.throws(() => standAnfrage('daten', {}), /LAUF_TOKEN/)
for (const schlecht of ['../x', 'A', '', '.a', 'a/b', undefined]) assert.throws(() => standAnfrage(schlecht, { LAUF_TOKEN: 't' }), /Ungültiger Name/)
// Die Aufrufer enden vor jedem Netzzugriff: ohne Argumente Exit 2, ohne Token Exit 1.
const lauf = (datei, args) => spawnSync(process.execPath, [`tools/${datei}`, ...args], { encoding: 'utf8', timeout: 20_000, env: { PATH: process.env.PATH } })
for (const datei of ['stand-ablegen.mjs', 'stand-holen.mjs']) {
  assert.equal(lauf(datei, []).status, 2, `${datei} ohne Argumente`)
  const ohneToken = lauf(datei, ['x', 'y'])
  assert.equal(ohneToken.status, 1, `${datei} ohne Token`)
  assert.match(ohneToken.stderr, /LAUF_TOKEN fehlt/)
}
console.log('stand-ablage.test: grün')
