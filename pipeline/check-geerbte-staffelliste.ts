/**
 * Zusicherungen zu `lib/geerbte-staffelliste.ts` (Steel Ball Run, 27.12.2026): Die geerbte Netflix-Liste nennt für Staffel 2 eine Folge,
 * gemeldet sind elf. Der Weg durch den Abholer steht in `check-netflix-ohne-staffel-lauf.ts` („Phasenreihe“, „Lückenreihe“).
 */
import type { AnbieterStaffel } from './lib/folgenbereiche.ts'
import { mitVerlaengerterListe, verlaengereListe } from './lib/geerbte-staffelliste.ts'

let fehler = 0
const pruefe = (name: string, ist: unknown, soll: unknown) => {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return console.log(`  ✓ ${name}`)
  fehler++
  console.log(`  ✗ ${name} — ist ${a}, soll ${b}`)
}

const st = (seq: number, folgen: number, erste: number): AnbieterStaffel => ({ seq, name: `St. ${seq}`, folgen, erste })
const m = (staffel: number | null, folge_nr: number | null, befund = 'dub') => ({ staffel, folge_nr, befund })
const bis = (staffel: number, von: number, ende: number) => Array.from({ length: ende - von + 1 }, (_, i) => m(staffel, von + i))
const zahlen = (l: AnbieterStaffel[]) => l.map((s) => s.folgen)
const ALT = [st(1, 1, 1), st(2, 1, 2)]

console.log('\nGeerbte Staffelliste: wächst mit den gemeldeten Folgen')
pruefe('Steel Ball Run: Staffel 2 hat elf Folgen', zahlen(verlaengereListe(ALT, [m(1, 1), ...bis(2, 2, 12)])), [1, 11])
pruefe('Name, Nummer und Beginn bleiben', verlaengereListe(ALT, bis(2, 2, 12))[1], st(2, 11, 2))
pruefe('Lücke: nur bis davor', zahlen(verlaengereListe(ALT, [...bis(2, 2, 3), ...bis(2, 5, 12)])), [1, 2])
pruefe('die nächste Staffel begrenzt', zahlen(verlaengereListe([st(1, 1, 1), st(2, 1, 2), st(3, 5, 6)], [...bis(1, 1, 9), ...bis(2, 2, 12)])), [1, 4, 5])
pruefe('zählt die nächste Staffel neu ab 1, begrenzt sie nicht', zahlen(verlaengereListe([st(1, 2, 1), st(2, 2, 1)], [...bis(1, 1, 12), ...bis(2, 1, 5)])), [12, 5])
pruefe('nichts Neues: unverändert', zahlen(verlaengereListe([st(1, 13, 1), st(2, 12, 14)], [m(1, 13), m(2, 14)])), [13, 12])
pruefe('andere Staffel, „weg“ und Meldung ohne Folge zählen nicht', zahlen(verlaengereListe(ALT, [m(1, 3), m(2, 3, 'weg'), m(2, null), m(null, 3)])), [1, 1])

console.log('\nNur Meldungen mit geerbter Liste')
const text = JSON.stringify(ALT)
const zeile = (id: number, url: string, staffel: number | null, folge_nr: number, staffeln: string | null = text) => ({ id, url, staffeln, ...m(staffel, folge_nr) })
const eigene = zeile(3, 'a', 2, 3)
const ohne = zeile(4, 'a', 2, 4, null)
const fremd = zeile(6, 'b', 2, 3)
const aus = mitVerlaengerterListe([zeile(1, 'a', 1, 1), zeile(2, 'a', 2, 3), eigene, ohne, zeile(5, 'a', 2, 5), fremd, zeile(7, 'c', 2, 3, 'kaputt')], new Set([1, 2, 4, 5, 7]))
pruefe('alle geerbten Zeilen der Adresse bekommen dieselbe Liste', [aus[0], aus[1], aus[4]].map((z) => zahlen(JSON.parse(z!.staffeln!))), [[1, 4], [1, 4], [1, 4]])
pruefe('der Rest der Meldung bleibt', { ...aus[1], staffeln: null }, { ...zeile(2, 'a', 2, 3), staffeln: null })
pruefe('eine Meldung mit eigener Liste bleibt, wie sie ist', aus[2] === eigene, true)
pruefe('ohne Liste entsteht keine', aus[3] === ohne, true)
pruefe('andere Adresse ohne geerbte Zeile bleibt', aus[5] === fremd, true)
pruefe('eine unlesbare Liste bleibt stehen', aus[6]?.staffeln, 'kaputt')

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
