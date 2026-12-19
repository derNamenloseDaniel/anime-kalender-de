/**
 * Zusicherung: `aktionFehler` (shared/preisaktion.ts) meldet jeden Mangel eines Eintrags von `data/aktionen.yaml` mit festem Wortlaut,
 * einen heilen Eintrag gar nicht; `ohneAffiliate` lässt nur den Partner-Zusatz weg.
 * Anlass: Mutationsprobe N-605 (19.12.2026): 34 von 126 Mutanten überlebten, fast alle in `aktionFehler` und `produktFehler`
 * (check-preisaktion prüfte nur den Partner-Zusatz einer Produktadresse). Läuft in `check:logic`.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { aktionFehler, ohneAffiliate } from '../shared/preisaktion.ts'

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

type Roh = Record<string, unknown>
const HEIL: Roh = {
  id: 'a',
  anbieter: 'Shop',
  titleIds: [1, 2],
  ende: '2026-12-08 23:59',
  quelle: 'https://example.org/artikel',
  gemeldetAm: '2026-12-01',
  zitat: 'Nur bis Montag',
  produkte: [{ name: 'Blu-ray', url: 'https://example.org/p' }],
}
const mit = (rest: Roh): string[] => aktionFehler({ ...HEIL, ...rest })
const ohne = (feld: string): string[] => {
  const e = { ...HEIL }
  delete e[feld]
  return aktionFehler(e)
}

console.log('\nHeiler Eintrag')
gleich('keine Fehler', aktionFehler(HEIL), [])
gleich('Beginn mit und ohne Uhrzeit ist in Ordnung', [mit({ beginn: '2026-12-01' }), mit({ beginn: '2026-12-01 10:00' })], [[], []])
gleich('Produkt ohne Adresse ist in Ordnung', mit({ produkte: [{ name: 'Blu-ray' }] }), [])

console.log('\nid')
const ID = ['id fehlt oder kommt doppelt vor']
gleich('fehlt', ohne('id'), ID)
gleich('leer oder nur Leerzeichen', [mit({ id: '' }), mit({ id: '  ' })], [ID, ID])
gleich('keine Zeichenkette', mit({ id: 5 }), ID)
gleich('kommt doppelt vor', aktionFehler(HEIL, new Set(['a'])), ID)
gleich('andere Kennung in der Menge ist kein Fund', aktionFehler(HEIL, new Set(['b'])), [])

console.log('\nanbieter, zitat')
gleich('anbieter fehlt', ohne('anbieter'), ['anbieter fehlt'])
gleich('anbieter nur Leerzeichen', mit({ anbieter: ' ' }), ['anbieter fehlt'])
gleich('zitat fehlt', ohne('zitat'), ['zitat fehlt'])
gleich('zitat nur Leerzeichen', mit({ zitat: ' ' }), ['zitat fehlt'])

console.log('\ntitleIds')
gleich('fehlt', ohne('titleIds'), ['titleIds fehlt'])
gleich('leere Liste', mit({ titleIds: [] }), ['titleIds fehlt'])
gleich('keine Liste', mit({ titleIds: 5 }), ['titleIds fehlt'])
gleich('Zeichenkette statt Zahl', mit({ titleIds: ['1'] }), ['titleIds fehlt'])
gleich('Kommazahl', mit({ titleIds: [1, 1.5] }), ['titleIds fehlt'])
gleich('eine ganze Zahl reicht', mit({ titleIds: [7] }), [])

console.log('\nende')
const ENDE = ['ende ist kein „JJJJ-MM-TT HH:MM“']
gleich('fehlt', ohne('ende'), ENDE)
gleich('ohne Uhrzeit', mit({ ende: '2026-12-08' }), ENDE)
gleich('mit Rest davor oder dahinter', [mit({ ende: ' 2026-12-08 23:59' }), mit({ ende: '2026-12-08 23:59:00' })], [ENDE, ENDE])
gleich('Kurzform des Jahres', mit({ ende: '26-12-08 23:59' }), ENDE)

console.log('\nbeginn')
const BEGINN = ['beginn ist kein „JJJJ-MM-TT[ HH:MM]“']
gleich('Kurzform', mit({ beginn: '8.12.' }), BEGINN)
gleich('Uhrzeit ohne Minuten', mit({ beginn: '2026-12-08 10' }), BEGINN)
gleich('Rest davor', mit({ beginn: 'ab 2026-12-08' }), BEGINN)
gleich('leere Zeichenkette ist ein Fund (nicht „nicht angegeben“)', mit({ beginn: '' }), BEGINN)
gleich('null ist ein Fund', mit({ beginn: null }), BEGINN)

console.log('\nquelle, gemeldetAm')
const QUELLE = ['quelle ist keine https-Adresse']
gleich('quelle fehlt', ohne('quelle'), QUELLE)
gleich('http statt https', mit({ quelle: 'http://example.org/a' }), QUELLE)
gleich('ohne Pfad nach dem Host', mit({ quelle: 'https://example.org' }), QUELLE)
gleich('mit Leerzeichen im Host', mit({ quelle: 'https://exa mple.org/a' }), QUELLE)
const GEMELDET = ['gemeldetAm ist kein JJJJ-MM-TT']
gleich('gemeldetAm fehlt', ohne('gemeldetAm'), GEMELDET)
gleich('gemeldetAm einstellig', mit({ gemeldetAm: '2026-12-1' }), GEMELDET)
gleich('gemeldetAm mit Uhrzeit', mit({ gemeldetAm: '2026-12-01 10:00' }), GEMELDET)

console.log('\nprodukte')
gleich('fehlen', ohne('produkte'), ['produkte fehlt'])
gleich('leere Liste', mit({ produkte: [] }), ['produkte fehlt'])
gleich('keine Liste', mit({ produkte: 'Blu-ray' }), ['produkte fehlt'])
gleich('Name fehlt', mit({ produkte: [{ url: 'https://example.org/p' }] }), ['produkte[0].name fehlt'])
gleich('Name nur Leerzeichen', mit({ produkte: [{ name: ' ' }] }), ['produkte[0].name fehlt'])
gleich('Name keine Zeichenkette', mit({ produkte: [{ name: 5 }] }), ['produkte[0].name fehlt'])
gleich('die Nummer im Text ist die Stelle in der Liste', mit({ produkte: [{ name: 'a' }, { name: 'b' }, {}] }), ['produkte[2].name fehlt'])
const KEINE_ADRESSE = (i: number) => `produkte[${i}].url ist keine https-Adresse`
gleich('Adresse ohne https', mit({ produkte: [{ name: 'a', url: 'http://example.org/p' }] }), [KEINE_ADRESSE(0)])
gleich('Adresse ohne Pfad', mit({ produkte: [{ name: 'a', url: 'https://example.org' }] }), [KEINE_ADRESSE(0)])
gleich('Adresse keine Zeichenkette', mit({ produkte: [{ name: 'a', url: 5 }] }), [KEINE_ADRESSE(0)])
gleich('Adresse leer ist ein Fund (nicht „nicht angegeben“)', mit({ produkte: [{ name: 'a', url: '' }] }), [KEINE_ADRESSE(0)])
gleich('Adresse mit Partner-Zusatz', mit({ produkte: [{ name: 'a' }, { name: 'b', url: 'https://example.org/p?ref=X' }] }), ['produkte[1].url trägt einen Partner-Zusatz – entfernen'])
gleich('Adresse mit anderem Zusatz ist in Ordnung', mit({ produkte: [{ name: 'a', url: 'https://example.org/p?variant=3' }] }), [])
gleich(
  'Name und Adresse beide falsch: beide Fälle, Name zuerst, in Listenreihenfolge der Produkte',
  mit({ produkte: [{ name: '', url: 'http://x/y' }, { url: 'https://example.org/p?tag=1' }] }),
  ['produkte[0].name fehlt', KEINE_ADRESSE(0), 'produkte[1].name fehlt', 'produkte[1].url trägt einen Partner-Zusatz – entfernen'],
)

console.log('\nmehrere Mängel: Reihenfolge der Meldungen')
gleich(
  'alles fehlt',
  aktionFehler({}),
  [
    'id fehlt oder kommt doppelt vor',
    'anbieter fehlt',
    'titleIds fehlt',
    'ende ist kein „JJJJ-MM-TT HH:MM“',
    'quelle ist keine https-Adresse',
    'gemeldetAm ist kein JJJJ-MM-TT',
    'zitat fehlt',
    'produkte fehlt',
  ],
)

console.log('\nohneAffiliate')
gleich('nur der Partner-Parameter: die Adresse ohne „?“', ohneAffiliate('https://shop.de/p?ref=x'), 'https://shop.de/p')
gleich('ein leerer Abfrageteil verliert das „?“', ohneAffiliate('https://shop.de/p?'), 'https://shop.de/p')
gleich('alle Partner-Namen fallen weg, Groß-/Kleinschreibung egal', ohneAffiliate('https://shop.de/p?REF=1&tag=2&aff=3&affiliate=4&partner=5&utm_source=6&campaign=7&ascsubtag=8&x=9'), 'https://shop.de/p?x=9')
gleich('ähnliche Namen bleiben', ohneAffiliate('https://shop.de/p?reference=1&utm=2&refx=3'), 'https://shop.de/p?reference=1&utm=2&refx=3')
gleich('ohne Parameter unverändert', ohneAffiliate('https://shop.de/p'), 'https://shop.de/p')

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK')
