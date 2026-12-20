/**
 * Disney+: die Rohfolge in der Meldung (20.12.2026) — Anbieter-Staffel mit Name, Nummer, Titel, Ton, Untertitel,
 * je Feld gemessen oder nicht gelesen. Der echte `meldungKoerper` aus `disney.js` läuft im Sandkasten.
 */
const vm = require('node:vm')
const { lies, ausschnitt } = require('./melde-geruest.cjs')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const rohK = vm.createContext({})
rohK.globalThis = rohK
vm.runInContext(lies('roh-folge.js'), rohK)

const text = lies('disney.js')
const rumpf = ausschnitt(text, 'function meldungKoerper(', '\n  }\n')
const kontext = {
  JSON,
  Number,
  eintrag: { url: 'https://www.disneyplus.com/browse/entity-x', titel: 'Undead Unluck', staffeln: [] },
  location: { href: 'https://www.disneyplus.com/x' },
  anbieterStaffeln: [],
  globalThis: {
    akKontext: { meldungKopf: () => ({ version: '9' }) },
    AK_DISNEY_STAFFELN: { titelIdFuer: () => null },
    AK_ROH_FOLGE: rohK.AK_ROH_FOLGE,
  },
}
const koerper = vm.runInNewContext(`(function () { function meldungKoerper(${rumpf}\n return meldungKoerper })()`, kontext)
const rohfolge = (r) => JSON.parse(koerper(r, [])).rohfolgen[0]

console.log('Disney+: Rohfolge')
const a = rohfolge({ staffel: 99, nummer: 1, titel: 'Auftakt', playbackId: 'p1', block: 'Undead Unluck: Winter Arc', sprachen: ['de', 'ja'], untertitel: ['de'] })
pruefe('Staffel mit Kennung und Name, Nummer, Titel, Ton, Untertitel', a.staffelNr === 99 && a.staffelText === 'Undead Unluck: Winter Arc' && a.nummer === 1 && a.titel === 'Auftakt' && a.sprachen.join() === 'de,ja' && a.untertitel.join() === 'de', a)
pruefe('Ton und Untertitel gemessen', a.roh.gemessen === true && a.roh.felder.untertitel === true && a.roh.felder.ton === true, a.roh)

const b = rohfolge({ staffel: 1, nummer: 2, titel: '', playbackId: 'p2', sprachen: ['ja'] })
pruefe('Gegenprobe: kein Staffelname, keine Untertitelantwort → null, ungemessen', b.staffelText === null && b.untertitel === null && b.roh.felder.untertitel === false, b)
pruefe('Gegenprobe: leerer Titel zählt nicht als gelesen', b.titel === null && b.roh.felder.titel === false, b)
pruefe('Ton bleibt gemessen (jede Folge einzeln abgefragt)', b.roh.gemessen === true && b.roh.angenommen === false)

if (fehler.length) {
  console.log(`\n${fehler.length} Zusicherung(en) rot`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen zur Disney-Rohfolge halten.')
