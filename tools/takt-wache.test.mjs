/** Test für tools/takt-wache.mjs: Fälle je Taktart und Mutationsprobe an extension/amazon.js (Leerlauf-Bremse entfernt → rot). */
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { pruefeDateien, quellDateien, taktFunde, zuPruefen } from './takt-wache.mjs'

const ohne = (code) => taktFunde(code, 'extension/probe.js').filter((f) => !f.bremse)
const alle = (code) => taktFunde(code, 'extension/probe.js')

// setInterval: ohne Handle und Abbruch rot, mit Abbruch grün, mit Kommentar grün.
assert.equal(ohne('setInterval(arbeit, 500)').length, 1)
assert.equal(ohne('const t = setInterval(() => { if (fertig) clearInterval(t) }, 500)').length, 0)
assert.equal(ohne('let t = setInterval(f, 500)\nfunction stopp() { clearInterval(t) }').length, 0)
assert.equal(ohne('// takt-ok: billig, nur Adressvergleich\nsetInterval(arbeit, 500)').length, 0)
assert.equal(ohne('// takt-ok:\nsetInterval(arbeit, 500)').length, 1, 'ein Kommentar ohne Grund zählt nicht')
// Neustart mit festem Takt ist keine Bremse, mit berechnetem Takt schon.
assert.equal(ohne('let t = setInterval(f, 500)\nfunction neu() { clearInterval(t)\n t = setInterval(f, 500) }').length >= 1, true)
assert.equal(ohne('let t = setInterval(f, 500)\nfunction neu(l) { clearInterval(t)\n t = setInterval(f, l ? 4000 : 500) }').length, 0)

// setTimeout-Kette: unbedingt rekursiv rot; bedingt, mit Backoff oder mit Ausstieg grün; einmaliges setTimeout wird gar nicht gezählt.
assert.equal(ohne('function takt() { arbeit(); setTimeout(takt, 500) }').length, 1)
assert.equal(ohne('function takt() { arbeit(); if (!fertig) setTimeout(takt, 500) }').length, 0)
assert.equal(ohne('function takt() { if (fertig) return\n arbeit(); setTimeout(takt, 500) }').length, 0)
assert.equal(ohne('let warte = 500\nfunction takt() { arbeit(); warte *= 2; setTimeout(takt, warte) }').length, 0)
assert.equal(alle('function einmal() { setTimeout(() => ende(), 500) }').length, 0)
assert.equal(ohne('const takt = () => { arbeit(); setTimeout(() => takt(), 500) }').length, 1)

// requestAnimationFrame-Schleife und MutationObserver.
assert.equal(ohne('function schleife() { zeichne(); requestAnimationFrame(schleife) }').length, 1)
assert.equal(ohne('function schleife() { zeichne(); if (laeuft) requestAnimationFrame(schleife) }').length, 0)
assert.equal(ohne('new MutationObserver(f).observe(document, {})').length, 1)
assert.equal(ohne('const b = new MutationObserver(f)\nb.observe(document, {})\nfunction ende() { b.disconnect() }').length, 0)
assert.equal(ohne('new MutationObserver((m, o) => { if (da) o.disconnect() }).observe(document, {})').length, 0)
// Handle mit Punkt: wörtlich gesucht (`this.b`), ein ähnlicher Name (`thisXb`) zählt nicht.
assert.equal(ohne('this.b = new MutationObserver(f)\nfunction ende() { this.b.disconnect() }').length, 0)
assert.equal(ohne('this.b = new MutationObserver(f)\nfunction ende() { thisXb.disconnect() }').length, 1)

// Helfer akSichtbarerTakt: zählt als Takt mit Bremse (bloß und über globalThis); derselbe Rumpf als setInterval ist rot.
assert.deepEqual(alle('globalThis.akSichtbarerTakt(pruefe, 1000)').map((f) => [f.art, f.bremse]), [['sichtbarer Takt', true]])
assert.deepEqual(alle('akSichtbarerTakt(() => arbeit(), 250, { auchVerdeckt: () => an })').map((f) => [f.art, f.bremse]), [['sichtbarer Takt', true]])
// Kette über den Helfer: zählt als Takt mit Bremse; dieselbe Kette von Hand ohne Bedingung ist rot.
assert.deepEqual(alle('globalThis.akSichtbareKette(primeTakt, 500, { auchVerdeckt: () => lauf })').map((f) => [f.art, f.bremse]), [['sichtbare Kette', true]])
assert.equal(ohne('function primeTakt() { try { arbeit() } finally { setTimeout(primeTakt, 500) } }').length, 1)
const adn = readFileSync(new URL('../extension/adn.js', import.meta.url), 'utf8')
const SICHTBAR = 'globalThis.akSichtbarerTakt(pruefeAdresse, 1000)'
assert.ok(adn.includes(SICHTBAR), 'Anker des sichtbaren Takts in adn.js vorhanden')
const adnStand = (text) => pruefeDateien(['extension/adn.js'], { texte: { 'extension/adn.js': text } }).ohne
assert.equal(adnStand(adn).length, 0, 'adn.js unverändert: keine Takte ohne Bremse')
assert.equal(adnStand(adn.replace(SICHTBAR, 'setInterval(pruefeAdresse, 1000)')).length, 1, 'zurück auf setInterval: rot')

// Mutationsprobe: die Leerlauf-Bremse in amazon.js (taktBremse: Takt auf 4 s) fällt weg → ein neuer Fund; Bestand der Datei ist sonst bekannt.
const echt = readFileSync(new URL('../extension/amazon.js', import.meta.url), 'utf8')
const BREMSE = 'taktGeber = setInterval(taktSchritt, langsam ? 4000 : 500)'
assert.ok(echt.includes(BREMSE), 'Anker der Bremse in amazon.js vorhanden')
const stand = (text) => pruefeDateien(['extension/amazon.js'], { texte: { 'extension/amazon.js': text } }).ohne.filter((f) => /taktGeber|taktSchritt/.test(f.aufruf))
assert.equal(stand(echt).length, 0, 'unverändert: der Takt hat seine Bremse')
const mutiert = stand(echt.replace(BREMSE, 'taktGeber = setInterval(taktSchritt, 500)'))
assert.ok(mutiert.length >= 1, 'Bremse entfernt: rot')
assert.equal(mutiert[0].art, 'setInterval')

// Bestandsliste: bekannter Fund ist nicht neu, ein Eintrag ohne Fund ist veraltet.
const d = 'extension/probe.js'
const code = 'setInterval(arbeit, 500)'
const b = { datei: d, art: 'setInterval', aufruf: 'setInterval(arbeit, 500)', grund: 'Probe' }
assert.equal(pruefeDateien([d], { texte: { [d]: code }, bekannt: [b] }).neu.length, 0)
assert.equal(pruefeDateien([d], { texte: { [d]: 'const x = 1' }, bekannt: [b] }).veraltet.length, 1)

// Umfang.
assert.equal(zuPruefen('extension/amazon.js'), true)
assert.equal(zuPruefen('web/src/lib/x.ts'), true)
assert.equal(zuPruefen('web/src/lib/x.test.ts'), false)
assert.equal(zuPruefen('shared/titles.ts'), false)
assert.ok(quellDateien().length > 400)
// Datei zwischen Auflisten und Lesen verschwunden (oder im Diff gelöscht): kein Absturz, ihr Bestandseintrag gilt nicht als veraltet; andere Fehler bleiben laut.
{
  const basis = fileURLToPath(new URL('..', import.meta.url))
  const r = pruefeDateien(['web/src/weg.ts', 'extension/amazon.js'], { basis, bekannt: [{ datei: 'web/src/weg.ts', art: 'setInterval', aufruf: 'setInterval(f, 1)' }] })
  assert.deepEqual(r.veraltet.filter((b) => b.datei === 'web/src/weg.ts'), [])
  assert.throws(() => pruefeDateien(['web/src'], { basis }), { code: 'EISDIR' })
}
// Das Überspringen wird gemeldet (nie still), und gelesen wird unter `basis`, nicht im Arbeitsordner.
{
  const basis = mkdtempSync(join(tmpdir(), 'takt-wache-basis-'))
  const meldungen = []
  const warn = console.warn
  console.warn = (t) => meldungen.push(t)
  try {
    mkdirSync(join(basis, 'extension'))
    writeFileSync(join(basis, 'extension/nur-hier.js'), 'setInterval(arbeit, 500)')
    pruefeDateien(['extension/nur-hier.js', 'extension/weg.js'], { basis })
  } finally {
    console.warn = warn
    rmSync(basis, { recursive: true, force: true })
  }
  assert.equal(meldungen.length, 1)
  assert.match(meldungen[0], /^takt-wache: .*weg\.js ist verschwunden/)
}
console.log('takt-wache.test: ok')
