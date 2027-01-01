/**
 * Prime: jede Folge, die Amazon führt, geht als Rohfolge mit — auch ohne Nummer, auch bei Nummernkollision
 * (Randlücke, 20.12.2026). Bisher führte `metaJeFolge` je Nummer eine Folge; was keine eindeutige Nummer trug, fiel heraus.
 *
 * Der Leser läuft in einer IIFE; die gebrauchten Funktionen werden aus der Quelldatei geschnitten und im Sandkasten
 * ausgewertet (wie `amazon-film.test.cjs`), die Meldungsseite ist die echte `prime-meldung-koerper.js`.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const { amazonQuelltext } = require('./test-lader.cjs')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const lies = (n) => readFileSync(resolve(__dirname, n), 'utf8')

/* --- Der Leser: Abschnitt auswerten --------------------------------------------------------------------------- */
const quelle = amazonQuelltext('amazon-leser.js')
function schneide(name) {
  const start = quelle.indexOf(`function ${name}(`)
  if (start < 0) throw new Error(`Funktion ${name} nicht gefunden`)
  let tiefe = 0
  for (let i = quelle.indexOf('{', start); i < quelle.length; i++) {
    if (quelle[i] === '{') tiefe++
    else if (quelle[i] === '}' && --tiefe === 0) return quelle.slice(start, i + 1)
  }
  throw new Error(`Funktion ${name} endet nicht`)
}
const leser = vm.createContext({ JSON, Number, Array, Map, Set })
vm.runInContext(
  `${['namenAus', 'folgeAusDetail', 'tagZahl', 'istZweiteAusgabe', 'ausgabeRang', 'uebernehmen', 'rohMerken', 'abschnittAuswerten'].map(schneide).join('\n')}\n;globalThis.__auswerten = abschnittAuswerten; globalThis.__uebernehmen = uebernehmen; globalThis.__tag = tagZahl;`,
  leser,
)
const detail = (kennung, nummer, titel, extra = {}) => ({
  titleID: kennung,
  self: { compactGTI: `gti-${kennung}` },
  detail: { episodeNumber: nummer, title: titel, audioTracks: ['Deutsch'], subtitles: ['Deutsch'], ...extra },
})
const zustand = () => ({ folgen: new Map(), rohAlle: new Map() })

console.log('Leser: Rohliste neben den Folgen mit eindeutiger Nummer')
const z = zustand()
leser.__auswerten(z, 't1', { episodes: [detail('A', 1, 'Eins'), detail('B', 2, 'Zwei')] })
const zweiter = leser.__auswerten(z, 't2', { episodes: [detail('D', 2, 'Zwei, andere Folge'), detail('C', undefined, 'Ohne Nummer')] })
pruefe('Folgen mit Nummer: die Kollision überschreibt Folge B nicht', z.folgen.size === 2 && z.folgen.get(2).kennung === 'B', [...z.folgen.keys()])
pruefe('Rohliste: alle vier, auch die ohne Nummer und die Kollision', z.rohAlle.size === 4 && ['A', 'B', 'C', 'D'].every((k) => z.rohAlle.has(k)), [...z.rohAlle.keys()])
pruefe('Folge ohne Nummer trägt nummer null, nicht 0 oder undefined', z.rohAlle.get('C').nummer === null)
pruefe('Abschnitt zählt die Auslassung weiter (offen bleibt offen)', zweiter.ohneNummer === 1 && zweiter.kollisionen === 1, zweiter)
pruefe('Gegenprobe: ohne Untertitelfeld ist untertitel null, mit Feld die Liste', (() => {
  const z2 = zustand()
  leser.__auswerten(z2, 't', { episodes: [detail('E', 1, 'x', { subtitles: undefined }), detail('F', 2, 'y', { subtitles: [] })] })
  return z2.rohAlle.get('E').untertitel === null && Array.isArray(z2.rohAlle.get('F').untertitel) && z2.rohAlle.get('F').untertitel.length === 0
})())
pruefe('Gegenprobe: leere Tonspuren überschreiben keine gefüllten', (() => {
  const z3 = zustand()
  leser.__auswerten(z3, 't', { episodes: [detail('G', 1, 'x')] })
  leser.__auswerten(z3, 't', { episodes: [detail('G', 1, 'x', { audioTracks: [] })] })
  return z3.rohAlle.get('G').sprachen.length === 1
})())

const inZweiAusgaben = (...folgen) => {
  const z4 = { ...zustand(), zweitAusgaben: new Set() }
  leser.__uebernehmen(z4, folgen.map((f) => ({ nummer: 1, erschienen: '11. Jan. 2011', sprachen: ['English'], ...f })))
  return [z4.folgen.get(1).kennung, [...z4.zweitAusgaben].join()].join('|')
}
pruefe('zwei Ausgaben: eine gesperrte deutsche schlägt die abrufbare fremde nicht', inZweiAusgaben({ kennung: 'FREMD' }, { kennung: 'DE', sprachen: ['Deutsch'], verfuegbar: false }) === 'FREMD|DE')
pruefe('zwei Ausgaben: wird dieselbe Seite noch einmal gelesen, bleibt es bei einer zweiten', inZweiAusgaben({ kennung: 'FREMD' }, { kennung: 'DE', sprachen: ['Deutsch'] }, { kennung: 'FREMD' }, { kennung: 'DE', sprachen: ['Deutsch'] }) === 'DE|FREMD')
pruefe('zwei Ausgaben: wird die deutsche später doch abrufbar, zählt nur die fremde als zweite', inZweiAusgaben({ kennung: 'FREMD' }, { kennung: 'DE', sprachen: ['Deutsch'], verfuegbar: false }, { kennung: 'DE', sprachen: ['Deutsch'] }) === 'DE|FREMD')
pruefe('Erscheinungstag: Juni, März und Sept. lesbar, eine andere Form nicht', leser.__tag('1. Juni 2011') - leser.__tag('31. März 2011') === 62 && leser.__tag('2. Sept. 2011') - leser.__tag('1. Juni 2011') === 93 && leser.__tag('Jan 9, 2011') === null && leser.__tag(null) === null)

/* --- Die Meldung: jede Rohfolge geht mit ---------------------------------------------------------------------- */
const meldung = vm.createContext({})
meldung.globalThis = meldung
vm.runInContext(lies('roh-folge.js') + '\n' + lies('prime-meldung-koerper.js'), meldung)
const rohfolgen = meldung.akPrimeRohfolgen

console.log('Meldung: Rohfolgen')
const meta = new Map([[1, { kennung: 'A', nummer: 1, titel: 'Eins', sprachen: ['Deutsch'], untertitel: ['Deutsch'] }], [2, { kennung: 'B', nummer: 2, titel: 'Zwei', sprachen: ['日本語'], untertitel: [] }]])
const gesehen = {
  metaJeFolge: meta,
  gesperrt: new Map([['S', { kennung: 'S', nummer: 3, titel: 'Gesperrt', sprachen: [], verfuegbar: false }]]),
  rohFolgen: [...z.rohAlle.values(), { kennung: 'S', nummer: 3, titel: 'Gesperrt', sprachen: [], verfuegbar: false }],
}
const r = rohfolgen({ gesehen, gemeldeterBand: 'Staffel 2', staffelNummer: () => 2 })
pruefe('alle fünf Folgen gemeldet (2 lesbar, 1 gesperrt, Kollision, ohne Nummer), keine doppelt', r.length === 5 && new Set(r.map((x) => x.asin)).size === 5, r.map((x) => x.asin))
const c = r.find((x) => x.asin === 'C')
pruefe('Folge ohne Nummer: Staffel und Titel da, Nummer null und ungemessen', c.nummer === null && c.titel === 'Ohne Nummer' && c.staffelText === 'Staffel 2' && c.staffelNr === 2 && c.roh.felder.nummer === false, c)
const a = r.find((x) => x.asin === 'A')
pruefe('Ton und Untertitel gemessen, Anbieter-Staffel mit Name', a.roh.gemessen === true && a.roh.felder.untertitel === true && a.sprachen[0] === 'Deutsch' && a.untertitel[0] === 'Deutsch', a)
const s = r.find((x) => x.asin === 'S')
pruefe('Gesperrte Folge: vorhanden nein, Ton nicht gemessen → angenommen', s.vorhanden === 'nein' && s.ton_de === 'unbekannt' && s.roh.gemessen === false && s.roh.angenommen === true, s)
pruefe('Nummer gemessen, wo Amazon sie nennt (A), ungemessen, wo nicht (C)', a.roh.felder.nummer === true && c.roh.felder.nummer === false, [a.roh.felder.nummer, c.roh.felder.nummer])
const nurRoh = rohfolgen({
  gesehen: {
    metaJeFolge: new Map(),
    gesperrt: new Map(),
    rohFolgen: [
      { kennung: 'V', nummer: null, titel: 'Nur roh, gesperrt', sprachen: [], verfuegbar: false },
      { kennung: 'W', nummer: null, titel: 'Nur roh, lesbar', sprachen: ['Deutsch'] },
    ],
  },
  gemeldeterBand: null,
  staffelNummer: () => null,
})
const nurV = nurRoh.find((x) => x.asin === 'V')
const nurW = nurRoh.find((x) => x.asin === 'W')
pruefe('Folge nur in der Rohliste: verfuegbar false → vorhanden nein, sonst ja', nurV?.vorhanden === 'nein' && nurV.ton_de === 'unbekannt' && nurW?.vorhanden === 'ja' && nurW.ton_de === 'ja', [nurV, nurW])
pruefe('Gegenprobe: ohne Rohliste bleibt es bei den bisherigen Folgen', rohfolgen({ gesehen: { metaJeFolge: meta, gesperrt: new Map() }, gemeldeterBand: null, staffelNummer: () => null }).length === 2)

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) rot`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen zu den Prime-Rohfolgen halten.')
