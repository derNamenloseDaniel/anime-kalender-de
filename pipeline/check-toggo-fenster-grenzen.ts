/**
 * Zusicherung: `offeneFenster` (shared/toggo-fenster.ts) liefert aus den Blöcken die Vereinigung der noch offenen Fenster,
 * sortiert, überlappende und anstoßende zusammengelegt, in jeder Eingabereihenfolge gleich; geschlossene und verkehrte Blöcke fallen weg.
 * Anlass: Mutationsprobe N-616 (19.12.2026): sieben von 51 Mutanten überlebten, sechs davon in der Vergleichsfunktion der Sortierung (Zeile 13),
 * weil die Prüfungen nur schon sortierte Eingaben sahen. Soll-Werte als Literale, nie aus dem Prüfling. Läuft in `check:logic`.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { offeneFenster, type ToggoBlock } from '../shared/toggo-fenster.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  try {
    deepStrictEqual(ist, soll)
    console.log(`  ✓ ${name}`)
  } catch {
    verletzt++
    console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
  }
}

const block = (ab: string, ende: string, von = 1, bis = 1): ToggoBlock => ({ staffel: 1, von, bis, ab, ende })
const JETZT = '2026-12-20T10:00'

console.log('\nFilter: geschlossene und verkehrte Blöcke fallen weg')
gleich('keine Blöcke', offeneFenster([], JETZT), [])
gleich('Ende genau jetzt: geschlossen', offeneFenster([block('2026-12-20T08:00', JETZT)], JETZT), [])
gleich('Ende eine Minute nach jetzt: offen', offeneFenster([block('2026-12-20T08:00', '2026-12-20T10:01')], JETZT), [['2026-12-20T08:00', '2026-12-20T10:01']])
gleich('Ende vor jetzt: geschlossen', offeneFenster([block('2026-12-19T08:00', '2026-12-19T12:00')], JETZT), [])
gleich('bis kleiner als von: verkehrt', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00', 5, 4)], JETZT), [])
gleich('bis gleich von: gültig', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00', 5, 5)], JETZT), [['2026-12-21T08:00', '2026-12-21T12:00']])
gleich('bis größer als von: gültig', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00', 5, 6)], JETZT), [['2026-12-21T08:00', '2026-12-21T12:00']])
gleich('Beginn schon vorbei, Ende offen: bleibt mit altem Beginn', offeneFenster([block('2026-12-20T09:00', '2026-12-20T12:00')], JETZT), [['2026-12-20T09:00', '2026-12-20T12:00']])

console.log('\nZusammenlegen')
gleich('überlappend: ein Fenster bis zum späteren Ende', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00'), block('2026-12-21T10:00', '2026-12-21T14:00')], JETZT), [['2026-12-21T08:00', '2026-12-21T14:00']])
gleich('eingeschlossen: Ende des äußeren bleibt', offeneFenster([block('2026-12-21T08:00', '2026-12-21T14:00'), block('2026-12-21T10:00', '2026-12-21T12:00')], JETZT), [['2026-12-21T08:00', '2026-12-21T14:00']])
gleich('anstoßend (Ende gleich Beginn): ein Fenster', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00'), block('2026-12-21T12:00', '2026-12-21T14:00')], JETZT), [['2026-12-21T08:00', '2026-12-21T14:00']])
gleich('eine Minute Lücke: zwei Fenster', offeneFenster([block('2026-12-21T08:00', '2026-12-21T12:00'), block('2026-12-21T12:01', '2026-12-21T14:00')], JETZT), [['2026-12-21T08:00', '2026-12-21T12:00'], ['2026-12-21T12:01', '2026-12-21T14:00']])
gleich('gleicher Beginn, verschiedene Enden: längstes Ende', offeneFenster([block('2026-12-21T08:00', '2026-12-21T09:00'), block('2026-12-21T08:00', '2026-12-21T11:00')], JETZT), [['2026-12-21T08:00', '2026-12-21T11:00']])
gleich('Eingabe bleibt unverändert', (() => {
  const eingabe = [block('2026-12-22T08:00', '2026-12-22T09:00'), block('2026-12-21T08:00', '2026-12-21T09:00')]
  offeneFenster(eingabe, JETZT)
  return eingabe.map((b) => b.ab)
})(), ['2026-12-22T08:00', '2026-12-21T08:00'])

console.log('\nReihenfolge: alle Anordnungen von sieben Blöcken ergeben dasselbe')
const SIEBEN: ToggoBlock[] = [
  block('2026-12-20T09:00', '2026-12-20T12:00'),
  block('2026-12-21T10:00', '2026-12-22T10:00'),
  block('2026-12-23T08:00', '2026-12-23T12:00'),
  block('2026-12-23T12:00', '2026-12-23T18:00'),
  block('2026-12-23T09:00', '2026-12-23T10:00'),
  block('2026-12-25T10:00', '2026-12-25T11:00'),
  block('2026-12-25T10:00', '2026-12-25T12:00'),
]
const SOLL = [
  ['2026-12-20T09:00', '2026-12-20T12:00'],
  ['2026-12-21T10:00', '2026-12-22T10:00'],
  ['2026-12-23T08:00', '2026-12-23T18:00'],
  ['2026-12-25T10:00', '2026-12-25T12:00'],
]
function anordnungen<T>(liste: T[]): T[][] {
  if (liste.length <= 1) return [liste]
  return liste.flatMap((x, i) => anordnungen([...liste.slice(0, i), ...liste.slice(i + 1)]).map((rest) => [x, ...rest]))
}
let anzahl = 0
let abweichung: string | undefined
for (const a of anordnungen(SIEBEN)) {
  anzahl++
  try {
    deepStrictEqual(offeneFenster(a, JETZT), SOLL)
  } catch {
    abweichung ??= JSON.stringify(a.map((b) => `${b.ab}/${b.ende}`))
  }
}
gleich('5040 Anordnungen', anzahl, 5040)
gleich('keine Anordnung weicht ab', abweichung, undefined)

if (verletzt) {
  console.error(`\ncheck-toggo-fenster-grenzen: ${verletzt} Fehler`)
  process.exit(1)
}
console.log('\ncheck-toggo-fenster-grenzen: ok')
