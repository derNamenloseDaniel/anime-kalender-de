/** Test zu `zug-tests-lauf.mjs`: gemeinsame Frist (Uhr und Start eingespeist) und Fehlerauszug. */
import assert from 'node:assert/strict'
import { auszug, fahre } from './zug-tests-lauf.mjs'

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

{
  let uhr = 0
  const gestartet = []
  const starte = async (auftrag, frist) => {
    const pfad = auftrag.args.at(-1)
    gestartet.push([pfad, frist])
    uhr += { lang: 6000, rot: 1000, kurz: 3500 }[pfad] ?? 0
    return { status: pfad === 'lang' ? 0 : 1, teile: [[2, `${pfad}\n`]] }
  }
  const liste = ['nie', 'kurz', 'rot', 'lang'].map((pfad, i) => ({ pfad, tsx: false, dauer: i + 1 }))
  const e = await fahre({ baum: '/b', fristMs: 10_000, pruefungen: liste }, { env: {}, plaetze: 1, starte, jetzt: () => uhr })
  gleich('Läufer: längste zuerst, jede bekommt nur die Restzeit, ohne Rest startet keine', gestartet, [['lang', 10], ['rot', 4], ['kurz', 3]])
  gleich('Läufer: von der Frist beendet oder nie gestartet ist „zeit“, nicht rot; Reihenfolge wie bestellt', e, [{ pfad: 'nie', stand: 'zeit', ende: [] }, { pfad: 'kurz', stand: 'zeit', ende: ['kurz'] }, { pfad: 'rot', stand: 'rot', ende: ['rot'] }, { pfad: 'lang', stand: 'gruen', ende: [] }])
}
gleich('Auszug: Fehlerzeile zuerst, dann der Schluss', auszug([[2, `AssertionError [ERR_ASSERTION]: verschiedene Tage\n${Array.from({ length: 9 }, (_, i) => `z${i}`).join('\n')}\n`]]), ['AssertionError [ERR_ASSERTION]: verschiedene Tage', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'])
gleich('Auszug: steht sie schon im Schluss, nicht doppelt', auszug([[1, '✗ Fall a\n1 von 2 rot\n']]), ['✗ Fall a', '1 von 2 rot'])

console.log(`zug-tests-lauf.test: ${anzahl} Fälle grün`)
