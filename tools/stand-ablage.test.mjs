import assert from 'node:assert/strict'
import { standAnfrage } from './stand-ablage.mjs'

const a = standAnfrage('daten.tar.gz', { LAUF_TOKEN: 't', LAUF_WORKER: 'https://w.example.invalid/' })
assert.equal(a.adresse, 'https://w.example.invalid/stand/daten.tar.gz')
assert.equal(a.kopf.Authorization, 'Bearer t')
assert.match(standAnfrage('x', { LAUF_TOKEN: 't' }).adresse, /^https:\/\/.+\/stand\/x$/)
assert.throws(() => standAnfrage('daten', {}), /LAUF_TOKEN/)
for (const schlecht of ['../x', 'A', '', '.a', 'a/b', undefined]) assert.throws(() => standAnfrage(schlecht, { LAUF_TOKEN: 't' }), /Ungültiger Name/)
console.log('stand-ablage.test: grün')
