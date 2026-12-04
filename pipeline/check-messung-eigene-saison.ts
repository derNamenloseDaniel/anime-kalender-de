/**
 * Q6ak: Grenzen von `istSchlecht` (`shared/schnellmessung-regeln.ts`, langsam ab mehr als 3000 ms), `ohneEigene` (`shared/eigene-titel.ts`,
 * eigener Kennungsbereich 5.000.000 bis unter 6.000.000) und `saisonText` (`shared/saison.ts`, deutscher Saisonname und Jahr).
 * Alle Grenzwerte stehen hier als eigene Literale, nicht aus dem Prüfling importiert.
 */
import { alarmEntscheidung, istSchlecht } from '../shared/schnellmessung-regeln.ts'
import { ohneEigene } from '../shared/eigene-titel.ts'
import { saisonText } from '../shared/saison.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

console.log('istSchlecht: Grenze 3000 ms')
pruefe('ok, 2999 ms: gut', istSchlecht({ ok: 1, total_ms: 2999 }), false)
pruefe('ok, genau 3000 ms: gut', istSchlecht({ ok: 1, total_ms: 3000 }), false)
pruefe('ok, 3001 ms: schlecht', istSchlecht({ ok: 1, total_ms: 3001 }), true)
pruefe('ok, 10000 ms: schlecht', istSchlecht({ ok: 1, total_ms: 10000 }), true)
pruefe('ok = 0, schnell (10 ms): schlecht', istSchlecht({ ok: 0, total_ms: 10 }), true)
pruefe('ok = false, schnell (10 ms): schlecht', istSchlecht({ ok: false, total_ms: 10 }), true)
pruefe('ok = true, schnell (10 ms): gut', istSchlecht({ ok: true, total_ms: 10 }), false)
pruefe('ok = 0 und langsam: schlecht', istSchlecht({ ok: 0, total_ms: 5000 }), true)

console.log('alarmEntscheidung: drei schlechte in Folge, zwei gute schließen')
const gut = { ok: 1, total_ms: 3000 }
const langsam = { ok: 1, total_ms: 3001 }
const kaputt = { ok: 0, total_ms: 50 }
pruefe('3 Messungen genau 3000 ms: kein Alarm', alarmEntscheidung([gut, gut, gut], false), 'nichts')
pruefe('3 Messungen 3001 ms: Alarm auf', alarmEntscheidung([langsam, langsam, langsam], false), 'auf')
pruefe('3 gemischt langsam/fehlgeschlagen: Alarm auf', alarmEntscheidung([kaputt, langsam, kaputt], false), 'auf')
pruefe('nur 2 schlechte vorhanden: nichts', alarmEntscheidung([langsam, langsam], false), 'nichts')
pruefe('2 schlechte, dann gute: nichts', alarmEntscheidung([langsam, langsam, gut], false), 'nichts')
pruefe('gute vorn, 3 schlechte dahinter: nichts', alarmEntscheidung([gut, langsam, langsam, langsam], false), 'nichts')
pruefe('4 schlechte, Alarm schon offen: nichts', alarmEntscheidung([langsam, langsam, langsam, langsam], true), 'nichts')
pruefe('offen, 2 gute (3000 ms): zu', alarmEntscheidung([gut, gut, langsam], true), 'zu')
pruefe('offen, nur 1 gute vorhanden: nichts', alarmEntscheidung([gut], true), 'nichts')
pruefe('offen, neueste gut, davor schlecht: nichts', alarmEntscheidung([gut, langsam, gut], true), 'nichts')
pruefe('offen, neueste schlecht, davor gut: nichts', alarmEntscheidung([langsam, gut, gut], true), 'nichts')
pruefe('nicht offen, 2 gute: nichts', alarmEntscheidung([gut, gut], false), 'nichts')

console.log('ohneEigene: Bereich 5000000 bis unter 6000000')
const titel = (id: number) => ({ id, name: `t${id}` })
const eingabe = [titel(220000), titel(4999999), titel(5000000), titel(5000001), titel(5500000), titel(5999999), titel(6000000), titel(6000001), titel(10000042)]
pruefe(
  'nur Kennungen außerhalb bleiben, Reihenfolge unverändert',
  ohneEigene(eingabe).map((t) => t.id),
  [220000, 4999999, 6000000, 6000001, 10000042],
)
pruefe('untere Grenze 5000000 fällt weg', ohneEigene([titel(5000000), titel(4999999)]).map((t) => t.id), [4999999])
pruefe('obere Grenze 5999999 fällt weg, 6000000 bleibt', ohneEigene([titel(6000000), titel(5999999)]).map((t) => t.id), [6000000])
pruefe('Reihenfolge absteigend bleibt', ohneEigene([titel(9), titel(7000000), titel(3), titel(5000005)]).map((t) => t.id), [9, 7000000, 3])
pruefe('Objekte unverändert durchgereicht', ohneEigene([titel(1)]), [{ id: 1, name: 't1' }])
pruefe('leere Liste', ohneEigene([]), [])
pruefe('nur eigene: leer', ohneEigene([titel(5000000), titel(5999999)]), [])

console.log('saisonText: deutscher Name und Jahr')
pruefe('Winter', saisonText({ jahr: 2026, saison: 'WINTER' }), 'Winter 2026')
pruefe('Frühling', saisonText({ jahr: 2026, saison: 'SPRING' }), 'Frühling 2026')
pruefe('Sommer', saisonText({ jahr: 2025, saison: 'SUMMER' }), 'Sommer 2025')
pruefe('Herbst', saisonText({ jahr: 2027, saison: 'FALL' }), 'Herbst 2027')

if (fehler > 0) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-messung-eigene-saison: ok')
