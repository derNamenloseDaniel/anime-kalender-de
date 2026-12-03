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
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('daten-detektiv-wache-lauf.test: ok')
