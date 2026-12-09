/**
 * Zusicherungen zu `lib/adn-katalog-frist.ts` (Vorschlag Bauer 3296, 09.11.2026): Ablauffrist für leere ADN-Antworten (zwei Läufe in Folge) und
 * Schwund-Wache (mehr als 5 % oder mehr als 5 Serien weniger als im Stand auf main). Der Ablauf durch `fetch-adn.ts` steht in `check-adn-katalog-frist-lauf.ts`.
 */
import { katalogMitFrist, LEERE_LAEUFE_BIS_STREICHUNG, schrumpftZuStark, zaehleLeereLaeufe } from './lib/adn-katalog-frist.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const auskunft = (gefragt: number[], leer: number[], entschieden = gefragt) => ({ gefragt: new Set(gefragt), entschieden: new Set(entschieden), leer: new Set(leer) })
const ids = (...n: number[]) => new Set(n)

// Zähler
const eins = zaehleLeereLaeufe({}, ids(1, 2), auskunft([1, 2], [1]))
pruefe('eine leere Antwort: Zähler 1, nichts gestrichen', JSON.stringify(eins) === '{"zaehler":{"1":1},"gestrichen":[]}', eins)
const zwei = zaehleLeereLaeufe({ '1': 1 }, ids(1, 2), auskunft([1, 2], [1]))
pruefe('zweite leere Antwort in Folge: gestrichen, Zähler weg', JSON.stringify(zwei) === '{"zaehler":{},"gestrichen":[1]}', zwei)
const zurueck = zaehleLeereLaeufe({ '1': 1 }, ids(1), auskunft([1], []))
pruefe('leer, dann voll: Zähler zurück', JSON.stringify(zurueck) === '{"zaehler":{},"gestrichen":[]}', zurueck)
const abbruch = zaehleLeereLaeufe({ '1': 1 }, ids(1), auskunft([1], [], []))
pruefe('gefragt und abgebrochen: Zähler bleibt', JSON.stringify(abbruch.zaehler) === '{"1":1}' && !abbruch.gestrichen.length, abbruch)
const ungefragt = zaehleLeereLaeufe({ '1': 1 }, ids(1), auskunft([], []))
pruefe('nicht gefragt: Zähler bleibt', JSON.stringify(ungefragt.zaehler) === '{"1":1}', ungefragt)
const fremd = zaehleLeereLaeufe({ '9': 1 }, ids(1), auskunft([], []))
pruefe('Kennung ohne Katalogeintrag fällt aus dem Zähler', JSON.stringify(fremd.zaehler) === '{}', fremd)
pruefe('Frist ist zwei Läufe', LEERE_LAEUFE_BIS_STREICHUNG === 2)
const drei = zaehleLeereLaeufe({ '1': 2 }, ids(1), auskunft([1], [1]))
pruefe('Stand über der Frist (3. leere Antwort) streicht ebenfalls', drei.gestrichen.join() === '1', drei)

// Schwund
pruefe('6 % Schwund: rot', schrumpftZuStark(100, 94))
pruefe('4 % Schwund: grün', !schrumpftZuStark(100, 96))
pruefe('genau 5 %: grün', !schrumpftZuStark(100, 95))
pruefe('5,1 %: rot', schrumpftZuStark(1000, 949))
pruefe('Wachstum: grün', !schrumpftZuStark(100, 120))
pruefe('leerer alter Katalog: grün', !schrumpftZuStark(0, 0))
pruefe('Katalog von 1 verliert seine einzige Serie: rot (Grenzfall der Leer-Bedingung)', schrumpftZuStark(1, 0))
// Absolute Grenze (5 Serien): Fälle, in denen nur sie entscheidet (Anteil unter 5 %), und einer, in dem nur der Anteil entscheidet
pruefe('6 von 200 (3 %): rot über die absolute Grenze', schrumpftZuStark(200, 194))
pruefe('genau 5 von 200 (2,5 %): grün', !schrumpftZuStark(200, 195))
pruefe('6 von 1000 (0,6 %): rot', schrumpftZuStark(1000, 994))
pruefe('4 von 1000: grün', !schrumpftZuStark(1000, 996))
pruefe('2 von 20 (10 %, unter der absoluten Grenze): rot über den Anteil', schrumpftZuStark(20, 18))
pruefe('5 von 90 (5,6 %, genau an der absoluten Grenze): rot über den Anteil', schrumpftZuStark(90, 85))

// Zusammenspiel: Katalog von 20, `rot` nur über die Wache
const eintrag = (showId: number) => ({ showId, titel: `S${showId}` })
const alt = Array.from({ length: 20 }, (_, i) => eintrag(i + 1))
const beide = katalogMitFrist(alt, [], auskunft([1, 2], [1, 2], [1, 2]), { '1': 1, '2': 1 })
pruefe('zwei Streichungen aus 20: nichts gestrichen, Katalog bleibt 20, rot', beide.shows.length === 20 && beide.rot && beide.gestrichen === 0, beide)
pruefe('zwei Streichungen: Zähler läuft weiter (2), Zeile nennt Verlust', beide.zaehler['1'] === 2 && beide.zaehler['2'] === 2 && beide.zeilen.some((z) => z.includes('verlöre 2 von 20')), beide)
const zugang = katalogMitFrist(alt, [eintrag(21), eintrag(22)], auskunft([1, 2, 21, 22], [1, 2]), { '1': 1, '2': 1 })
pruefe('Zugänge verdecken Streichungen nicht: 2 Streichungen bei 2 neuen Serien sind rot, Katalog 22', zugang.rot && zugang.shows.length === 22, zugang)
const alleLeer = katalogMitFrist(alt, [], auskunft(alt.map((e) => e.showId), alt.map((e) => e.showId)), Object.fromEntries(alt.map((e) => [String(e.showId), 1])))
pruefe('alle leer im zweiten Lauf (Gateway-Ausfall): Katalog bleibt 20, rot', alleLeer.shows.length === 20 && alleLeer.rot && alleLeer.gestrichen === 0, alleLeer)
const ungefragt404 = zaehleLeereLaeufe({ '1': 1 }, ids(1), auskunft([], []))
pruefe('Serie im Zähler, nicht gefragt: keine Streichung', ungefragt404.gestrichen.length === 0, ungefragt404)
const eineS = katalogMitFrist(alt, [], auskunft([1], [1]), { '1': 1 })
pruefe('eine Streichung aus 20 (5 %): grün, Zähler leer', !eineS.rot && eineS.shows.length === 19 && Object.keys(eineS.zaehler).length === 0, eineS)
const erste = katalogMitFrist(alt, [], auskunft([1], [1]), {})
pruefe('erste leere Antwort: Serie bleibt, Zähler 1', erste.shows.length === 20 && erste.zaehler['1'] === 1 && !erste.rot, erste)
pruefe('Logzeile nennt Anzahl und Kennungen', eineS.zeilen[0] === 'ADN-Katalog: 1 Serien nach 2 leeren Antworten in Folge gestrichen (1), 0 mit leerer Antwort vorgemerkt', eineS.zeilen[0])
pruefe('Logzeile: erste leere Antwort wird als vorgemerkt gezählt', erste.zeilen[0] === 'ADN-Katalog: 0 Serien nach 2 leeren Antworten in Folge gestrichen, 1 mit leerer Antwort vorgemerkt', erste.zeilen[0])
const echt = katalogMitFrist(alt, [eintrag(1)], auskunft([1], []), { '1': 1 })
pruefe('frische Antwort mit Deutsch ersetzt den alten Eintrag, Zähler leer', echt.shows.length === 20 && Object.keys(echt.zaehler).length === 0, echt)
pruefe('frisch ohne Deutsch (vollständig, nicht leer): fällt wie bisher heraus, zählt als entfernt', katalogMitFrist(alt, [], auskunft([3], []), {}).entfernt === 1)

// Absolute Grenze im Zusammenspiel: Katalog von 200, Anteil bleibt unter 5 %
const gross = Array.from({ length: 200 }, (_, i) => eintrag(i + 1))
const vorgemerkt = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), 1]))
const leerIds = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const sechs = katalogMitFrist(gross, [], auskunft(leerIds(6), leerIds(6)), vorgemerkt(6))
pruefe('6 Streichungen aus 200: nichts gestrichen, Katalog bleibt 200, rot', sechs.shows.length === 200 && sechs.rot && sechs.gestrichen === 0, { n: sechs.shows.length, rot: sechs.rot, g: sechs.gestrichen })
pruefe('6 aus 200: laute Zeile nennt Zahl und beide Grenzen, Zähler läuft weiter (2)', sechs.zeilen.some((z) => z.startsWith('⚠ ADN-Katalog verlöre 6 von 200 Serien (mehr als 5 % oder mehr als 5 Serien)')) && sechs.zaehler['6'] === 2, sechs.zeilen)
const fuenf = katalogMitFrist(gross, [], auskunft(leerIds(5), leerIds(5)), vorgemerkt(5))
pruefe('5 Streichungen aus 200: normal gestrichen, Katalog 195, grün, keine laute Zeile', fuenf.shows.length === 195 && !fuenf.rot && fuenf.gestrichen === 5 && !fuenf.zeilen.some((z) => z.startsWith('⚠')), { n: fuenf.shows.length, rot: fuenf.rot, z: fuenf.zeilen })

console.log()
if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt.`)
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('Alle Zusicherungen halten.')
console.log('VERSTÖSSE: 0')
