/** Test für tools/daten-detektiv/wache-lauf.ts: --wache und --bekannt-schreiben mit Fixture-Regeln und Listendatei im Temp-Ordner. */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { wacheLauf } from './daten-detektiv/wache-lauf.ts'

const tr = (k) => ({ schluessel: k, text: `Text ${k}` })
const regeln = [
  { id: 'DD-02', name: 'a', folge: 'f', geprueft: 2, treffer: [tr('a'), tr('b')] },
  { id: 'DD-16', name: 'b', folge: 'f', geprueft: 2, treffer: [tr('x'), tr('y')] },
]
const heute = '2026-12-03'
const eintrag = (ablauf) => ({ grund: 'gewollt', geprueft: '2026-09-01', ablauf })
const start = {
  'DD-02': { a: eintrag('2026-12-04') },
  'DD-16': { x: eintrag('2026-12-02'), y: eintrag('2027-01-01'), weg: eintrag('2027-01-01') },
}

const ordner = mkdtempSync(join(tmpdir(), 'dd-wache-lauf-'))
try {
  const pfad = join(ordner, 'bekannt.json')
  const setze = () => writeFileSync(pfad, JSON.stringify(start))
  const lauf = (argv, tag = heute) => {
    const zeilen = []
    wacheLauf(regeln, tag, argv, pfad, (z) => zeilen.push(z))
    return zeilen
  }
  const datei = () => JSON.parse(readFileSync(pfad, 'utf8'))

  // --wache: neue Funde und Listenmängel; "heute" entscheidet über den Ablauf (x läuft gestern ab, a erst morgen)
  setze()
  const zeilen = lauf(['--wache'])
  assert.equal(zeilen.length, 1, 'genau eine JSON-Zeile')
  assert.deepEqual(JSON.parse(zeilen[0]), {
    neu: [{ id: 'DD-02', schluessel: 'b', text: 'Text b' }],
    liste: [{ art: 'abgelaufen', id: 'DD-16', schluessel: 'x' }, { art: 'tot', id: 'DD-16', schluessel: 'weg' }],
  })
  assert.deepEqual(JSON.parse(lauf(['--wache'], '2026-12-05')[0]).liste.map((b) => `${b.art} ${b.schluessel}`), ['abgelaufen a', 'abgelaufen x', 'tot weg'], 'ein späteres heute lässt auch a ablaufen')
  assert.deepEqual(datei(), start, '--wache schreibt nichts')
  const mitOffen = []
  wacheLauf(regeln, heute, ['--wache'], pfad, (z) => mitOffen.push(z), undefined, { 'DD-02': new Set(['b']) })
  assert.deepEqual(JSON.parse(mitOffen[0]).neu, [], 'die offene Liste erreicht die Wache-Zeile: b ist nicht mehr neu')

  // ohne --neue-aufnehmen: Datei wird nur kleiner (weg fällt), Bekanntes behält seinen Eintrag
  assert.deepEqual(lauf(['--bekannt-schreiben']), ['Bekannt: 3 Schlüssel in 2 Regeln geschrieben'])
  assert.deepEqual(datei(), { 'DD-02': { a: start['DD-02'].a }, 'DD-16': { x: start['DD-16'].x, y: start['DD-16'].y } })

  // --neue-aufnehmen ohne --grund wirft und lässt die Datei unberührt
  setze()
  assert.throws(() => lauf(['--bekannt-schreiben', '--neue-aufnehmen']), /braucht --grund/)
  assert.throws(() => lauf(['--bekannt-schreiben', '--neue-aufnehmen', '--grund']), /braucht --grund/, 'Grund fehlt hinter dem Schalter')
  assert.deepEqual(datei(), start, 'nach dem Fehler unverändert')

  // mit Grund, ohne --ablauf: Ablauf = heute + 90 Tage, Prüfdatum heute; Bekanntes bleibt
  assert.deepEqual(lauf(['--bekannt-schreiben', '--neue-aufnehmen', '--grund', 'geprüft gewollt']), ['Bekannt: 4 Schlüssel in 2 Regeln geschrieben'])
  assert.deepEqual(datei(), {
    'DD-02': { a: start['DD-02'].a, b: { grund: 'geprüft gewollt', geprueft: heute, ablauf: '2027-03-03' } },
    'DD-16': { x: start['DD-16'].x, y: start['DD-16'].y },
  })

  // mit --ablauf: der gegebene Tag gilt, nicht der Standard
  setze()
  lauf(['--bekannt-schreiben', '--neue-aufnehmen', '--grund', 'g', '--ablauf', '2027-01-15'])
  assert.deepEqual(datei()['DD-02'].b, { grund: 'g', geprueft: heute, ablauf: '2027-01-15' })

  // Filter: zwei Regeln mit je zwei neuen Funden (n1/n2 bei DD-02, m1/m2 bei DD-16), DD-10 hat nur Bekanntes
  const regelnF = [
    { id: 'DD-02', name: 'a', folge: 'f', geprueft: 2, treffer: [tr('n1'), tr('n2')] },
    { id: 'DD-16', name: 'b', folge: 'f', geprueft: 2, treffer: [tr('m1'), tr('m2')] },
    { id: 'DD-10', name: 'c', folge: 'f', geprueft: 1, treffer: [tr('k')] },
    { id: 'DD-01', name: 'd', folge: 'f', geprueft: 1, treffer: [tr('z')] },
  ]
  const startF = { 'DD-10': { k: eintrag('2027-02-02') }, 'DD-16': { m1: eintrag('2027-01-01') } }
  const setzeF = () => writeFileSync(pfad, JSON.stringify(startF))
  const laufF = (zusatz) => {
    const zeilen = []
    wacheLauf(regelnF, heute, ['--bekannt-schreiben', '--neue-aufnehmen', '--grund', 'F', ...zusatz], pfad, (z) => zeilen.push(z))
    return zeilen
  }
  const neuF = { grund: 'F', geprueft: heute, ablauf: '2027-03-03' }

  // ohne Filter bleibt es wie bisher: alle neuen Funde aller Regeln
  setzeF()
  laufF([])
  assert.deepEqual(datei(), {
    'DD-02': { n1: neuF, n2: neuF },
    'DD-10': startF['DD-10'],
    'DD-16': { m1: startF['DD-16'].m1, m2: neuF },
  })

  // --regel DD-02: nur dessen neue Funde; DD-16 bekommt m2 nicht, bestehende Einträge anderer Regeln bleiben
  setzeF()
  assert.deepEqual(laufF(['--regel', 'DD-02']), ['Bekannt: 4 Schlüssel in 3 Regeln geschrieben'])
  assert.deepEqual(datei(), { 'DD-02': { n1: neuF, n2: neuF }, 'DD-10': startF['DD-10'], 'DD-16': { m1: startF['DD-16'].m1 } })

  // --regel mit zwei Regeln, Leerraum um den Namen toleriert
  setzeF()
  laufF(['--regel', 'DD-02, DD-16'])
  assert.deepEqual(Object.keys(datei()['DD-16']).sort(), ['m1', 'm2'])
  assert.deepEqual(Object.keys(datei()['DD-02']).sort(), ['n1', 'n2'])

  // --schluessel: nur dieser Fund, auch quer über Regeln
  setzeF()
  laufF(['--schluessel', 'n2,m2'])
  assert.deepEqual(datei(), { 'DD-02': { n2: neuF }, 'DD-10': startF['DD-10'], 'DD-16': { m1: startF['DD-16'].m1, m2: neuF } })

  // beide Filter: beides muss passen (n1 gehört zu DD-02, m2 zu DD-16)
  setzeF()
  laufF(['--regel', 'DD-02', '--schluessel', 'n1,m2'])
  assert.deepEqual(datei(), { 'DD-02': { n1: neuF }, 'DD-10': startF['DD-10'], 'DD-16': { m1: startF['DD-16'].m1 } })

  // unbekannte Namen, fehlende Listen und Filter ohne --neue-aufnehmen sind Fehler; die Datei bleibt unberührt
  setzeF()
  assert.throws(() => laufF(['--regel', 'DD-02,DD-99']), /unbekannte Regel DD-99/)
  assert.throws(() => laufF(['--regel', 'DD-01']), /unbekannte Regel DD-01/, 'DD-01 läuft, ist aber keine weiche Regel')
  assert.throws(() => laufF(['--schluessel', 'z']), /unbekannter Schlüssel z/, 'z gehört nur der nicht weichen Regel')
  assert.throws(() => laufF(['--schluessel', 'n1,gibtsnicht']), /unbekannter Schlüssel gibtsnicht/)
  assert.throws(() => laufF(['--regel']), /--regel braucht eine Liste/)
  assert.throws(() => laufF(['--schluessel', ',']), /--schluessel braucht eine Liste/)
  assert.throws(() => lauf(['--bekannt-schreiben', '--regel', 'DD-02']), /brauchen --neue-aufnehmen/)
  assert.deepEqual(datei(), startF, 'nach den Fehlern unverändert')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('daten-detektiv-wache-lauf.test: ok')
