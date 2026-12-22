/** Bezug und Stufe der Karte „Verpasst?“ (`verpasst-anteil.ts`): Schwellen genau auf der Kante, ohne Bezug, unplausible Gesamtzahl. */
import assert from 'node:assert/strict'
import { ANTEIL_SCHWELLEN, anteilStufe, bezugFolgen } from '../web/src/lib/verpasst-anteil.ts'

assert.deepEqual(ANTEIL_SCHWELLEN, [0.25, 0.5, 0.75], 'Schwellen sind Teil der Zusage im PR-Text')
assert.deepEqual(bezugFolgen(13, 7), { zahl: 7, art: 'erschienen' }, 'laufende Staffel (Black Clover, Staffel 2): Bezug sind die 7 erschienenen Folgen, nicht die 13 geplanten')
assert.deepEqual(bezugFolgen(12, 11), { zahl: 11, art: 'erschienen' }, 'eine Folge fehlt noch: weiter die erschienenen')
assert.deepEqual(bezugFolgen(undefined, 11), { zahl: 11, art: 'erschienen' }, 'ohne Gesamtzahl: erschienene Folgen')
assert.deepEqual(bezugFolgen(8, 11), { zahl: 11, art: 'erschienen' }, 'Gesamtzahl kleiner als Erschienenes ist unplausibel')
assert.deepEqual(bezugFolgen(0, 5), { zahl: 5, art: 'erschienen' }, '0 ist keine Gesamtzahl')
assert.deepEqual(bezugFolgen(12, 12), { zahl: 12, art: 'gesamt' }, 'Gesamtzahl gleich Erschienenes: Serie ist komplett erschienen, der Text heißt „von 12“')
assert.equal(bezugFolgen(undefined, 0), undefined, 'gar kein Bezug')
assert.equal(bezugFolgen(12, 0), undefined, 'nichts erschienen: die geplante Zahl ist kein Bezug')

const bezug = bezugFolgen(100, 100)
const stufe = (n: number) => anteilStufe(n, bezug)
assert.deepEqual([1, 24, 25, 49, 50, 74, 75, 100].map(stufe), [1, 1, 2, 2, 3, 3, 4, 4], 'Kanten: 25 %, 50 %, 75 % gehören zur höheren Stufe')
assert.equal(anteilStufe(3, undefined), undefined, 'ohne Bezug keine Stufe')
assert.equal(anteilStufe(0, bezug), undefined, 'nichts offen: keine Stufe')
assert.equal(anteilStufe(11, bezugFolgen(12, 11)), 4, '11 von 11 erschienenen')
assert.equal(anteilStufe(11, bezugFolgen(24, 11)), 4, '11 von 11 erschienenen, 24 geplant: alles Erschienene ist verpasst')
assert.equal(anteilStufe(11, bezugFolgen(24, 24)), 2, '11 von 24 = 46 %')
assert.equal(anteilStufe(1, bezugFolgen(undefined, 7)), 1, '1 von 7')
assert.equal(anteilStufe(9, bezugFolgen(undefined, 7)), 4, 'mehr offen als Bezug: oberste Stufe')
console.log('check-verpasst-anteil: ok')
