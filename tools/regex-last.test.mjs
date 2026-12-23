/** Test für tools/regex-last.mjs: Mutationsprobe mit dem alten Ausdruck aus Fall 1b (prime-seitentitel.js, 16.12.2026) und Bestandsliste. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { feindlicheEingaben, pruefeDateien, pruefeMuster, quellDateien, regexFunde, zuPruefen } from './regex-last.mjs'

const ALT = String.raw`/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i`
const datei = 'extension/probe.js'
const lauf = (code, bekannt = []) => pruefeDateien([datei], { texte: { [datei]: code }, bekannt })

// Mutationsprobe: der alte, quadratische Ausdruck muss rot werden, mit Zeile.
const alt = lauf(`const x = 1\nconst R = ${ALT}\n`)
assert.equal(alt.gesehen, 1)
assert.equal(alt.neu.length, 1, 'alter Ausdruck aus Fall 1b ist ein neuer Überschreiter')
assert.equal(alt.neu[0].zeile, 2)
assert.equal(alt.neu[0].datei, datei)

// Gegenprobe: einfache lineare Ausdrücke bleiben grün, ebenso ein Muster, das nicht kompiliert.
assert.equal(lauf('const R = /^\\d{4}-\\d{2}$/; const S = /abc/g').neu.length, 0)
assert.equal(pruefeMuster('(', ''), null)

// `new RegExp` mit festem Muster zählt, ein dynamisches nicht.
assert.equal(lauf(`new RegExp(${JSON.stringify(ALT.slice(1, -2))}, 'i')`).neu.length, 1)
assert.equal(regexFunde('new RegExp(variable)', 'a.js').length, 0)

// Bestandsliste: bekannter Überschreiter ist nicht neu; ein Eintrag ohne Überschreitung ist veraltet.
const muster = ALT.slice(1, -2)
assert.equal(lauf(`const R = ${ALT}`, [{ datei, muster, grund: 'Probe' }]).neu.length, 0)
const veraltet = lauf('const R = /abc/', [{ datei, muster, grund: 'Probe' }])
assert.equal(veraltet.veraltet.length, 1)

// Eingaben: Leerraum und Randzeichen des Musters kommen vor, in allen drei Formen.
const eingaben = feindlicheEingaben('xyz', 100)
assert.ok(eingaben.includes(' '.repeat(100)) && eingaben.includes(`${'x'.repeat(100)}!`) && eingaben.includes(`!${'z'.repeat(100)}`))

// Umfang: Tests, Typdateien und fremde Ordner fallen heraus; der Bestand enthält die Erweiterung.
assert.equal(zuPruefen('extension/amazon.js'), true)
assert.equal(zuPruefen('shared/titles.ts'), true)
assert.equal(zuPruefen('web/src/lib/x.tsx'), true)
assert.equal(zuPruefen('shared/titles.test.ts'), false)
assert.equal(zuPruefen('extension/sub/x.js'), false)
assert.equal(zuPruefen('tools/regex-last.mjs'), false)
assert.ok(quellDateien().includes('extension/amazon.js'))
// Nachmessen (20.12.2026): eine einmalige Überschreitung (Pause im CI) wird nicht gemeldet, aber gezählt; eine dauerhafte schon. Messfunktion eingespeist, keine echte Zeit.
const stufe = [{ laenge: 100, grenzeMs: 200 }]
const folge = (werte) => { let i = 0; const aufrufe = []; return { f: () => { aufrufe.push(i); return werte[Math.min(i++, werte.length - 1)] }, aufrufe } }
{
  const z = { ausreisser: 0 }
  const m = folge([5, 5, 300, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5])
  assert.equal(pruefeMuster('abc', '', stufe, { messfunktion: m.f, zaehler: z }), null, 'einmalige Überschreitung wird nicht gemeldet')
  assert.equal(z.ausreisser, 1, 'der Ausreißer wird gezählt')
}
{
  const z = { ausreisser: 0 }
  const treffer = pruefeMuster('abc', '', stufe, { messfunktion: () => 300, zaehler: z })
  assert.ok(treffer && treffer.ms === 300 && treffer.laenge === 100, 'dauerhafte Überschreitung wird gemeldet')
  assert.equal(z.ausreisser, 0)
}
{ // zwei Überschreitungen hintereinander, dritte Messung ok: nicht bestätigt; Normalfall ohne Überschreitung misst genau einmal je Eingabe
  const z = { ausreisser: 0 }
  assert.equal(pruefeMuster('abc', '', stufe, { messfunktion: folge([300, 300, 5, 5]).f, zaehler: z }), null)
  assert.equal(z.ausreisser, 1)
  const m = folge([5])
  pruefeMuster('abc', '', stufe, { messfunktion: m.f })
  assert.equal(m.aufrufe.length, feindlicheEingaben('abc', 100).length, 'ohne Überschreitung keine Nachmessung')
  const gleich = folge([200])
  assert.equal(pruefeMuster('abc', '', stufe, { messfunktion: gleich.f }), null, 'genau die Grenze ist keine Überschreitung')
  assert.equal(gleich.aufrufe.length, feindlicheEingaben('abc', 100).length, 'genau die Grenze löst keine Nachmessung aus')
}
{ // durchgereicht bis pruefeDateien, mit Zähler im Ergebnis
  const r = pruefeDateien([datei], { texte: { [datei]: 'const R = /abc/' }, stufen: stufe, messfunktion: folge([300, 5]).f })
  assert.equal(r.neu.length, 0)
  assert.equal(r.ausreisser, 1)
}
// Datei zwischen Auflisten und Lesen verschwunden (oder im Diff gelöscht): kein Absturz, ihr Bestandseintrag gilt nicht als veraltet; andere Fehler bleiben laut.
{
  const basis = fileURLToPath(new URL('..', import.meta.url))
  const r = pruefeDateien(['web/src/weg.ts', 'extension/amazon.js'], { basis, bekannt: [{ datei: 'web/src/weg.ts', muster: 'x', flags: '' }] })
  assert.deepEqual(r.veraltet.filter((b) => b.datei === 'web/src/weg.ts'), [])
  assert.throws(() => pruefeDateien(['web/src'], { basis }), { code: 'EISDIR' })
}
// Das Überspringen wird gemeldet (nie still), und gelesen wird unter `basis`, nicht im Arbeitsordner.
{
  const basis = mkdtempSync(join(tmpdir(), 'regex-last-basis-'))
  const meldungen = []
  const warn = console.warn
  console.warn = (t) => meldungen.push(t)
  try {
    mkdirSync(join(basis, 'extension'))
    writeFileSync(join(basis, 'extension/nur-hier.js'), 'const x = 1')
    pruefeDateien(['extension/nur-hier.js', 'extension/weg.js'], { basis })
  } finally {
    console.warn = warn
    rmSync(basis, { recursive: true, force: true })
  }
  assert.equal(meldungen.length, 1)
  assert.match(meldungen[0], /^regex-last: .*weg\.js ist verschwunden/)
}
console.log('regex-last.test: ok')
