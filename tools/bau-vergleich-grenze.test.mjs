/**
 * Test für `tools/bau-vergleich-grenze.mjs`: Auswahl (50 jüngste oder 14 Tage, je nachdem, was mehr übrig lässt; Schutz; nur Ablage-Namen)
 * mit fester Uhr, Räumen in einem Wegwerf-Ordner mit gesetzten mtimes, und die Verdrahtung in `bau-vergleich.mjs`.
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { BEHALTEN_ANZAHL, BEHALTEN_TAGE, ablageEintraege, raeumeAlteAblagen, ueberzaehligeAblagen } from './bau-vergleich-grenze.mjs'

const TAG = 24 * 60 * 60 * 1000
const JETZT = Date.UTC(2026, 11, 6, 12, 0, 0)
const hex = (i) => i.toString(16).padStart(12, '0')
const name = (i) => `${hex(i)}-auf-${hex(i)}-ersatz3`
/** `n` Ablagen, die i-te `alterTage(i)` Tage alt; i = 0 ist die jüngste. */
const ablagen = (n, alterTage) => Array.from({ length: n }, (_, i) => ({ name: name(i), mtimeMs: JETZT - alterTage(i) * TAG }))

assert.equal(BEHALTEN_ANZAHL, 50)
assert.equal(BEHALTEN_TAGE, 14)

// Alle alt: es bleiben genau die 50 jüngsten.
assert.deepEqual(ueberzaehligeAblagen(ablagen(52, (i) => 20 + i), JETZT), [name(50), name(51)], '52 alte Ablagen: die zwei ältesten gehen')
assert.deepEqual(ueberzaehligeAblagen(ablagen(50, (i) => 20 + i), JETZT), [], 'genau 50 alte Ablagen: alle bleiben')
// Alle jung: es bleibt alles, auch über 50.
assert.deepEqual(ueberzaehligeAblagen(ablagen(70, (i) => i / 10), JETZT), [], '70 Ablagen unter 14 Tagen: alle bleiben')
// Gemischt: 55 junge und 5 alte, die alten gehen, obwohl die jungen über 50 sind.
assert.deepEqual(ueberzaehligeAblagen(ablagen(60, (i) => (i < 55 ? i / 10 : 30 + i)), JETZT), [55, 56, 57, 58, 59].map(name), '55 junge + 5 alte')
// Grenze der Tage: genau 14 Tage alt bleibt, knapp darüber geht (nur jenseits von Rang 50).
const anGrenze = [...ablagen(50, () => 1), { name: name(100), mtimeMs: JETZT - 14 * TAG }, { name: name(101), mtimeMs: JETZT - 14 * TAG - 1 }]
assert.deepEqual(ueberzaehligeAblagen(anGrenze, JETZT), [name(101)], 'genau 14 Tage bleibt, 14 Tage + 1 ms geht')
const unterGrenze = [...ablagen(50, () => 1), { name: name(102), mtimeMs: JETZT - 13 * TAG }, { name: name(103), mtimeMs: JETZT - 15 * TAG }]
assert.deepEqual(ueberzaehligeAblagen(unterGrenze, JETZT), [name(103)], '13 Tage bleibt, 15 Tage geht')
// Reihenfolge der Eingabe ist egal; gleiche Zeit entscheidet der Name.
assert.deepEqual(ueberzaehligeAblagen(ablagen(52, (i) => 20 + i).reverse(), JETZT), [name(50), name(51)], 'Eingabe umgekehrt')
const gleichAlt = ablagen(52, () => 30).reverse()
assert.deepEqual(ueberzaehligeAblagen(gleichAlt, JETZT), [name(50), name(51)], 'gleiche Zeit, Eingabe umgekehrt: nach Name, die letzten zwei gehen')
// Schutz: die laufenden Ablagen bleiben, auch wenn sie die ältesten sind.
assert.deepEqual(ueberzaehligeAblagen(ablagen(52, (i) => 20 + i), JETZT, new Set([name(51)])), [name(50)], 'geschützte Ablage bleibt')
// Nur Ablage-Namen: baum-* und Unbekanntes bleiben, zählen aber nicht mit.
const fremd = [{ name: 'baum-0123456789ab', mtimeMs: JETZT - 99 * TAG }, { name: 'notizen', mtimeMs: JETZT - 99 * TAG }]
assert.deepEqual(ueberzaehligeAblagen([...fremd, ...ablagen(51, (i) => 20 + i)], JETZT), [name(50)], 'baum-* und fremde Ordner bleiben')

// Räumen auf der Platte.
const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-grenze-'))
try {
  const ablage = path.join(wurzel, 'ablage')
  assert.deepEqual(ablageEintraege(ablage), [], 'fehlende Ablage: leer')
  mkdirSync(ablage)
  const setze = (ordner, alterTage) => utimesSync(ordner, (JETZT - alterTage * TAG) / 1000, (JETZT - alterTage * TAG) / 1000)
  for (let i = 0; i < 53; i++) {
    const ordner = path.join(ablage, name(i))
    mkdirSync(path.join(ordner, 'public'), { recursive: true })
    writeFileSync(path.join(ordner, '_protokoll.txt'), 'exit 0\n')
    setze(ordner, 20 + i)
  }
  mkdirSync(path.join(ablage, 'baum-0123456789ab'))
  setze(path.join(ablage, 'baum-0123456789ab'), 99)
  writeFileSync(path.join(ablage, `${hex(900)}-auf-${hex(900)}`), 'Datei, kein Ordner\n')
  symlinkSync(path.join(ablage, name(0)), path.join(ablage, `${hex(901)}-auf-${hex(901)}`), 'junction')
  assert.equal(ablageEintraege(ablage).length, 54, 'Ordner samt baum-*, ohne Datei und Link')

  const zeilen = []
  const log = console.log
  console.log = (z) => zeilen.push(z)
  let ergebnis
  try {
    ergebnis = raeumeAlteAblagen(ablage, JETZT, new Set([name(52)]), (pfad) => {
      if (pfad.endsWith(name(51))) throw Object.assign(new Error('gesperrt'), { code: 'EBUSY' })
      rmSync(pfad, { recursive: true, force: true })
    })
  } finally {
    console.log = log
  }
  assert.deepEqual(ergebnis, { entfernt: [name(50)], fehlgeschlagen: [name(51)], behalten: 53 }, 'eine gelöscht, eine gesperrt, eine geschützt')
  assert.ok(!existsSync(path.join(ablage, name(50))), 'überzählige Ablage ist weg')
  for (const bleibt of [name(49), name(51), name(52), 'baum-0123456789ab']) assert.ok(existsSync(path.join(ablage, bleibt)), `${bleibt} bleibt`)
  assert.equal(readdirSync(ablage).length, 55, 'Datei und Link bleiben liegen')
  assert.equal(zeilen.length, 1, 'genau eine Meldung')
  assert.match(zeilen[0], /1 alte Ablagen entfernt .*, 1 ließen sich nicht löschen .*, 53 Ordner bleiben\./)

  const stumm = []
  console.log = (z) => stumm.push(z)
  try {
    assert.deepEqual(raeumeAlteAblagen(ablage, JETZT, new Set([name(51), name(52)])).entfernt, [], 'unter der Grenze: nichts zu tun')
  } finally {
    console.log = log
  }
  assert.deepEqual(stumm, [], 'nichts zu tun: keine Meldung')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Verdrahtung: bau-vergleich.mjs räumt vor Bau A und schützt beide Ablagen des Laufs.
const quelle = readFileSync(path.join(import.meta.dirname, 'bau-vergleich.mjs'), 'utf8')
const aufruf = quelle.indexOf('raeumeAlteAblagen(ABLAGE, Date.now(), new Set([ablageName(basis, basis, KATALOG_CACHE, process.env), ablageName(kandidat, basis, KATALOG_CACHE, process.env)]))')
// Nach der Sperre und nach `wartAufSchwerenLauf`: erst dann liest `ablageName(…, process.env)` dieselbe Umgebung wie `baue()`.
const nachSperre = quelle.indexOf('Object.assign(process.env, await wartAufSchwerenLauf(')
assert.ok(nachSperre > quelle.indexOf("await wartAufSperre('bau-vergleich'"), 'Ausgangslage: Umgebung nach der Sperre')
assert.ok(aufruf > nachSperre, 'Aufruf mit Schutz beider Ablagen, nach Sperre und Umgebung')
assert.ok(aufruf < quelle.indexOf('const a = baue(basis, basis)'), 'Aufruf vor Bau A')

console.log('bau-vergleich-grenze: ok')
