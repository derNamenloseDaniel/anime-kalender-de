/**
 * Die Regeln aus `netflix-staffelwahl.js` einzeln, mit festen Werten (je Zweig ein Fall, der ihn trennt),
 * dazu die Naht in `melder.js` (`staffelnDerGruppe` reicht den Briefkasten an `belegte` weiter).
 *
 * Aufruf: `node extension/netflix-staffelwahl-regeln.test.cjs`
 */
const assert = require('node:assert')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const modul = readFileSync(resolve(__dirname, 'netflix-staffelwahl.js'), 'utf8')
const kontext = vm.createContext({})
vm.runInContext(modul, kontext)
const wahl = kontext.akStaffelWahl

let n = 0
const pruefe = (name, ist, soll) => {
  assert.strictEqual(JSON.stringify(ist), JSON.stringify(soll), name)
  n++
  console.log(`  ✓ ${name}`)
}
const gleich = (menge) => [...menge].sort((a, b) => a - b)
const folgen = (anzahl, videoVon = 100, seasonId = 'a') =>
  Array.from({ length: anzahl }, (_, i) => ({ nummer: i + 1, videoId: videoVon + i, seasonId }))

console.log('Staffelwahl: Regeln einzeln')

/* ausMeldung */
const zwei12 = [
  { nr: 1, folgen: 12, erste: 1, film: false },
  { nr: 2, folgen: 12, erste: 1, film: false },
]
pruefe('Meldung mit passender Folgenzahl nennt ihre Staffel', wahl.ausMeldung(new Map([['100', { staffel: 2 }]]), zwei12, folgen(12)), [2])
pruefe('Meldung mit falscher Folgenzahl zählt nicht', wahl.ausMeldung(new Map([['100', { staffel: 2 }]]), [{ nr: 2, folgen: 30, erste: 1 }], folgen(12)), null)
pruefe('Meldung für eine Staffel ohne Eintrag in unserer Liste zählt', wahl.ausMeldung(new Map([['100', { staffel: 3 }]]), zwei12, folgen(12)), [3])
pruefe('Meldung ohne Staffel zählt nicht', wahl.ausMeldung(new Map([['100', { staffel: null }]]), zwei12, folgen(12)), null)
pruefe('ohne Briefkasten keine Meldung', wahl.ausMeldung(undefined, zwei12, folgen(12)), null)

/* belegte */
const fremd = folgen(12, 500, 'b')
const perKennung = (g) => (g === fremd ? 2 : 1)
pruefe('belegt ist, was eine andere Gruppe über Kennungen trägt, nicht die eigene', gleich(wahl.belegte(folgen(12), new Map([['a', folgen(12)], ['b', fremd]]), perKennung, undefined)), [2])
pruefe('eine Gruppe ohne Kennung zählt nicht', gleich(wahl.belegte(folgen(12), new Map([['', fremd]]), perKennung, undefined)), [])
pruefe('eine Gruppe ohne Staffel zählt nicht', gleich(wahl.belegte(folgen(12), new Map([['b', fremd]]), () => null, undefined)), [])
const briefkasten = new Map([
  ['100', { staffel: 1 }],
  ['900', { staffel: 2 }],
  ['901', { staffel: null }],
])
pruefe('der Briefkasten belegt nur mit Folgen außerhalb der Gruppe', gleich(wahl.belegte(folgen(12), new Map(), perKennung, briefkasten)), [2])

/* nachFolgenzahl */
const nummern = (g) => g.map((f) => f.nummer)
pruefe('zwei gleich lange Staffeln ohne Beleg bleiben beide Kandidaten', wahl.nachFolgenzahl(zwei12, folgen(12), nummern(folgen(12)), () => new Set()), [1, 2])
pruefe('ist eine belegt, bleibt die andere', wahl.nachFolgenzahl(zwei12, folgen(12), nummern(folgen(12)), () => new Set([1])), [2])
pruefe('sind beide belegt, bleiben beide', wahl.nachFolgenzahl(zwei12, folgen(12), nummern(folgen(12)), () => new Set([1, 2])), [1, 2])
pruefe('eine eindeutige Staffel fragt die Belege nicht', wahl.nachFolgenzahl([zwei12[0]], folgen(12), nummern(folgen(12)), () => assert.fail('belegtFn gerufen')), [1])
const luecke = [...nummern(folgen(11)), 20]
pruefe('Nummernbereich muss am Ende passen', wahl.nachFolgenzahl([zwei12[0]], folgen(12), luecke, () => new Set()), [])
pruefe('Filme gelten nicht', wahl.nachFolgenzahl([{ nr: 1, folgen: 12, erste: 1, film: true }], folgen(12), nummern(folgen(12)), () => new Set()), [])

/* beiEinzigerStaffel */
const einzig = [{ nr: 4, folgen: 10, erste: 1, film: false }]
const ohneAnzeige = () => null
pruefe('einzige Staffel: Nummern im Bereich', wahl.beiEinzigerStaffel(einzig, [1, 10], ohneAnzeige), [4])
pruefe('einzige Staffel: eine Nummer über dem Ende', wahl.beiEinzigerStaffel(einzig, [1, 11], ohneAnzeige), null)
pruefe('einzige Staffel: eine Nummer unter dem Anfang', wahl.beiEinzigerStaffel(einzig, [0, 5], ohneAnzeige), null)
pruefe('einzige Staffel: Netflix-Staffel 2 beginnt wieder bei E1', wahl.beiEinzigerStaffel(einzig, [1, 5], () => 2), null)
pruefe('einzige Staffel: angezeigte Staffel 1 ist keine Wiederholung', wahl.beiEinzigerStaffel(einzig, [1, 5], () => 1), [4])
pruefe('zwei eigene Staffeln sind nicht eindeutig', wahl.beiEinzigerStaffel([...einzig, { nr: 5, folgen: 10, erste: 11, film: false }], [1, 5], ohneAnzeige), null)
pruefe('Filme und leere Staffeln zählen nicht mit', wahl.beiEinzigerStaffel([...einzig, { nr: 5, folgen: 1, erste: 1, film: true }, { nr: 6, folgen: 0, erste: 1, film: false }], [1, 5], ohneAnzeige), [4])
pruefe('ohne Nummern keine Zuordnung', wahl.beiEinzigerStaffel(einzig, [], ohneAnzeige), null)

/* Naht in melder.js: der Briefkasten reicht bis `belegte` durch. */
const quelle = readFileSync(resolve(__dirname, 'melder.js'), 'utf8')
const schneide = (name) => {
  const i = quelle.search(new RegExp(`\\n(?:async )?function ${name}\\(`))
  return quelle.slice(i + 1, quelle.indexOf('\n}\n', i + 1) + 3)
}
const teile = ['anbieterAufteilung', 'rechnetInNetflixStaffeln', 'folgenJeStaffel', 'staffelPerKennung', 'staffelnDerGruppe'].map(schneide)
assert.ok(teile.every(Boolean), 'Funktionen auffindbar')
function ausMelder(jeFolge) {
  const k = {
    MELDUNGEN: new Map([['1', { jeFolge }]]),
    anbieterStaffeln: {},
    offeneTitel: { 1: { titel: 'Test', staffeln: zwei12.map((s) => ({ ...s, offen: true })) } },
    DURCHLAUF: { alleFolgen: [] },
    stand: { staffel: null },
    imPlayer: () => false,
    angezeigteNetflixStaffel: () => null,
    gruppe: folgen(12, 5000, 's'),
    ergebnis: null,
  }
  vm.createContext(k)
  vm.runInContext(modul + '\n' + teile.join('\n\n') + '\nergebnis = staffelnDerGruppe(1, gruppe)', k)
  return k.ergebnis
}
pruefe('Naht: ohne Meldung bleiben zwei Staffeln Kandidaten', ausMelder(new Map()), [1, 2])
pruefe('Naht: eine Meldung zu Folgen außerhalb der Gruppe belegt deren Staffel', ausMelder(new Map([['9000', { staffel: 1 }]])), [2])

console.log(`\n${n} Zusicherungen gelten.`)
