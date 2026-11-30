/** Test zu tools/umfang-basis.mjs: drei einzeln grüne PR sind zusammen rot (Issue 5487); rotes main sperrt senkende Commits nicht. */
import assert from 'node:assert/strict'
import { gegenGrenzen } from './umfang-pruefen.mjs'
import { grenzenAusBasis } from './umfang-basis.mjs'

const erlaubt = { ueberlaenge: { extension: { funktionen: 0, dateien: 13234, ketten: 0 } } }
const stand = (dateien) => ({ extension: { funktionen: 0, dateien, ketten: 0 } })
const rot = (s, grenzen) => gegenGrenzen(s, grenzen).zuViel.length > 0

// Nachgestellter Fall: main steht bei 13224 (die Datei ist stale-hoch), drei PR wachsen je um 10.
const main0 = stand(13224)
const prs = [stand(13234), stand(13234), stand(13234)]
assert.ok(prs.every((p) => !rot(p, erlaubt)), 'alt: jeder PR einzeln grün (Befund)')
assert.ok(rot(stand(13224 + 30), erlaubt), 'alt: zusammen rot (Befund)')
const gegenBasis = grenzenAusBasis(erlaubt, main0)
assert.ok(prs.every((p) => rot(p, gegenBasis)), 'neu: jeder wachsende PR ist einzeln rot')
assert.ok(!rot(stand(13224), gegenBasis) && !rot(stand(13200), gegenBasis), 'neu: gleich oder sinkend bleibt grün')

// Rotes main (13325 > 13234): ein senkender Commit geht durch, ein wachsender nicht.
const rotesMain = stand(13325)
assert.ok(rot(stand(13300), erlaubt), 'alt: senkender Commit bei rotem main gesperrt (Befund)')
const gegenRot = grenzenAusBasis(erlaubt, rotesMain)
assert.ok(!rot(stand(13300), gegenRot), 'neu: senkender Commit geht durch')
assert.ok(rot(stand(13326), gegenRot), 'neu: wachsender Commit bleibt rot')

// Bereich, der in der Basis fehlt (0), und die Eingabe bleibt unverändert.
assert.equal(grenzenAusBasis(erlaubt, {}).ueberlaenge.extension.dateien, 0)
assert.equal(erlaubt.ueberlaenge.extension.dateien, 13234)
// Bereich nur in der Basis (nicht in der festen Datei): bekommt seine Grenze aus der Basis; Bereich nur in der festen Datei: 0
const gemischt = grenzenAusBasis(erlaubt, { neu: { funktionen: 3, dateien: 4, ketten: 5 } }).ueberlaenge
assert.deepEqual(gemischt.neu, { funktionen: 3, dateien: 4, ketten: 5 })
assert.deepEqual(gemischt.extension, { funktionen: 0, dateien: 0, ketten: 0 })
console.log('umfang-basis: ok')
