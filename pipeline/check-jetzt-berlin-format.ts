/**
 * Wächter zu `jetztBerlin` der Oberfläche (`web/src/lib/toggo.ts`): Berliner Ortszeit als „YYYY-MM-DDTHH:MM“ mit Soll-Literalen
 * (Winter, Sommer, Mitternacht, beide Umstellungstage), und der `Intl.DateTimeFormat` entsteht nur einmal — die Titelseite
 * ruft die Funktion rund hundertmal, jede Neuanlage kostete Hauptthread-Zeit (Hauptthread-Profil, 19.12.2026).
 * Die Uhr steht fest: jeder Aufruf bekommt sein Datum übergeben. Läuft in `check:logic`.
 */
import { jetztBerlin } from '../web/src/lib/toggo.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

/* Zählt jede Neuanlage; das Original bleibt wirksam. */
const Original = Intl.DateTimeFormat
let angelegt = 0
class Zaehler extends Original {
  constructor(...a: ConstructorParameters<typeof Intl.DateTimeFormat>) {
    super(...a)
    angelegt++
  }
}
Intl.DateTimeFormat = Zaehler as unknown as typeof Intl.DateTimeFormat

const faelle: [string, string, string][] = [
  ['Winter (MEZ, +1)', '2026-12-19T03:56:48Z', '2026-12-19T04:56'],
  ['Sommer (MESZ, +2), Tageswechsel', '2026-07-01T22:30:00Z', '2026-07-02T00:30'],
  ['Jahreswechsel, Mitternacht als 00 nicht 24', '2026-12-31T23:00:00Z', '2027-01-01T00:00'],
  ['Umstellung Frühjahr, letzte Minute MEZ', '2026-03-29T00:59:00Z', '2026-03-29T01:59'],
  ['Umstellung Frühjahr, erste Minute MESZ', '2026-03-29T01:00:00Z', '2026-03-29T03:00'],
  ['Umstellung Herbst, letzte Minute MESZ', '2026-10-25T00:59:00Z', '2026-10-25T02:59'],
  ['Umstellung Herbst, erste Minute MEZ', '2026-10-25T01:00:00Z', '2026-10-25T02:00'],
]
for (const [name, utc, soll] of faelle) pruefe(name, jetztBerlin(new Date(utc)) === soll, jetztBerlin(new Date(utc)))
/* Wiederholung gibt dasselbe (kein Zustand aus dem Merker). */
pruefe('zweiter Aufruf gleich', jetztBerlin(new Date(faelle[0]![1])) === faelle[0]![2])
for (let i = 0; i < 100; i++) jetztBerlin(new Date(faelle[1]![1]))
pruefe('Formatierer nur einmal angelegt', angelegt === 1, angelegt)

Intl.DateTimeFormat = Original
if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('jetzt-berlin-format: ok')
