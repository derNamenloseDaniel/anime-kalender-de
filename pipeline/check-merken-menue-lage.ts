/** Das Kalender-Menü im Titelpanel bleibt im Fenster (Issue 7883): unter dem Knopf, unten am Rand darüber. */
import assert from 'node:assert/strict'
import { MERKEN_MENUE_HOEHE, merkenMenueLage } from '../web/src/components/detail/merken-optik.ts'

const HOEHE = 844
assert.deepEqual(merkenMenueLage({ top: 100, bottom: 144 }, HOEHE), { top: 148 })
assert.deepEqual(merkenMenueLage({ top: 780, bottom: 824 }, HOEHE), { bottom: HOEHE - 780 + 4 })
/* Grenze: passt genau, ein Pixel weniger Platz klappt nach oben. */
const genau = HOEHE - 4 - MERKEN_MENUE_HOEHE
assert.deepEqual(merkenMenueLage({ top: genau - 44, bottom: genau }, HOEHE), { top: genau + 4 })
assert.ok('bottom' in merkenMenueLage({ top: genau - 43, bottom: genau + 1 }, HOEHE))

console.log('ok merken-menue-lage')
