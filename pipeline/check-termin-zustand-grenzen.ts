/**
 * Zusicherung: Vorgaben und Durchreichen von `terminZustand` und `zaehltAlsDa`, Grenzfall in `ohneSichtungVon` und Ketten-Prüfung in
 * `terminVerlaesslich` (shared/termin-zustand.ts), Soll-Werte als Literale.
 * Anlass: Mutationsprobe N-616 (19.12.2026): zehn von 125 Mutanten überlebten (Vorgaben der Parameter, dritter Parameter von `zaehltAlsDa`
 * nicht durchgereicht, `>` zu `>=` bei der Sichtung, `&&` zu `||` beim Tag, `Math.max` mit Untergrenze). Läuft in `check:logic`.
 * Die Uhr-Vorgabe wird mit Terminen weit in Vergangenheit und Zukunft geprüft, deren Ergebnis nicht von der echten Uhr abhängt.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { ohneSichtungVon, terminVerlaesslich, terminZustand, zaehltAlsDa } from '../shared/termin-zustand.ts'
import type { Release } from '../shared/types.ts'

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

console.log('\nUhr-Vorgabe: ohne `jetzt` zählt die laufende Uhr (Ergebnis unabhängig von ihr)')
const lange = { date: '2000-01-01', time: '10:00' }
const noch = { date: '2999-01-01', time: '10:00' }
gleich('terminZustand: Termin im Jahr 2000 ist erschienen', terminZustand(lange), 'erschienen') // uhr-echt: Termin 2000, Ergebnis unabhängig von der Uhr
gleich('terminZustand: Termin im Jahr 2999 ist angekündigt', terminZustand(noch), 'angekuendigt') // uhr-echt: Termin 2999, Ergebnis unabhängig von der Uhr
gleich('zaehltAlsDa: Termin im Jahr 2000 zählt', zaehltAlsDa(lange), true) // uhr-echt: Termin 2000, Ergebnis unabhängig von der Uhr
gleich('zaehltAlsDa: Termin im Jahr 2999 zählt nicht', zaehltAlsDa(noch), false) // uhr-echt: Termin 2999, Ergebnis unabhängig von der Uhr

console.log('\nkatalogAmTagesbeginn: Vorgabe wahr, `zaehltAlsDa` reicht den Wert durch')
const katalog = { date: '2026-11-15', releaseType: 'batch' }
const vorMitternacht = new Date('2026-11-14T23:00:00Z') // 00:00 Berlin am 15.11.
gleich('terminZustand: Katalogstart ohne Uhrzeit, Vorgabe: ab 00:00', terminZustand(katalog, vorMitternacht), 'erschienen')
gleich('terminZustand: Katalogstart ohne Uhrzeit, false: erst 23:59', terminZustand(katalog, vorMitternacht, false), 'angekuendigt')
gleich('zaehltAlsDa: Katalogstart ohne Uhrzeit, Vorgabe: zählt ab 00:00', zaehltAlsDa(katalog, vorMitternacht), true)
gleich('zaehltAlsDa: Katalogstart ohne Uhrzeit, true: zählt ab 00:00', zaehltAlsDa(katalog, vorMitternacht, true), true)
gleich('zaehltAlsDa: Katalogstart ohne Uhrzeit, false: zählt noch nicht', zaehltAlsDa(katalog, vorMitternacht, false), false)
gleich('zaehltAlsDa: Katalogstart, false, nach Tagesschluss: zählt', zaehltAlsDa(katalog, new Date('2026-11-15T23:00:00Z'), false), true)

console.log('\nohneSichtungVon: ein Eintrag ohne Datum ist keine Sichtung der Folge')
const cr = { platform: 'crunchyroll', releaseType: 'weekly' } as Pick<Release, 'platform' | 'releaseType' | 'tvLetzteSichtung'>
type Plan = NonNullable<Release['schedule']>
const plan = (observed: Record<number, string>): Plan => ({ observed }) as unknown as Plan
gleich('Eintrag der Folge ohne Datum: weiter ohne Sichtung', ohneSichtungVon(cr, plan({ 2: '' }), 2), true)
gleich('Eintrag der Folge mit Datum: gesichtet', ohneSichtungVon(cr, plan({ 2: '2026-11-15' }), 2), false)
gleich('Eintrag einer späteren Folge ohne Datum überholt', ohneSichtungVon(cr, plan({ 3: '' }), 2), false)

console.log('\nterminVerlaesslich: eine Kette aus kaputten Tagen ist nie verlässlich')
// addDays macht aus einem kaputten Tag „NaN-NaN-NaN“; steht dieselbe Zeichenkette in der Beobachtung, darf sie die Kette nicht schließen.
const kaputt = 'NaN-NaN-NaN'
const takt = (observed: Record<number, string>): Plan => ({ estimated: false, episodeCountAssumed: false, observed }) as unknown as Plan
gleich('Kette aus „NaN-NaN-NaN“ und „x“, Termin „NaN-NaN-NaN“', terminVerlaesslich(takt({ 9: 'x', 10: kaputt, 11: kaputt }), 12, kaputt), false)
gleich('Kette aus „NaN-NaN-NaN“, Termin „NaN-NaN-NaN“', terminVerlaesslich(takt({ 9: kaputt, 10: kaputt, 11: kaputt }), 12, kaputt), false)
gleich('drei gültige Tage im Abstand von sieben Tagen: verlässlich', terminVerlaesslich(takt({ 9: '2026-11-22', 10: '2026-11-29', 11: '2026-12-06' }), 12, '2026-12-13'), true)
gleich('Folgen ab Nummer 1: Folge 4 nach 1 bis 3', terminVerlaesslich(takt({ 1: '2026-11-22', 2: '2026-11-29', 3: '2026-12-06' }), 4, '2026-12-13'), true)
gleich('Folge 1 ohne jede Beobachtung', terminVerlaesslich(takt({}), 1, '2026-12-13'), false)

if (verletzt) {
  console.error(`\ncheck-termin-zustand-grenzen: ${verletzt} Fehler`)
  process.exit(1)
}
console.log('\ncheck-termin-zustand-grenzen: ok')
