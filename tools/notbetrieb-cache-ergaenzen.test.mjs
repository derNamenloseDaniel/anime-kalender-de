/**
 * Test von `tools/notbetrieb-vm/cache-ergaenzen.mjs` (Cache-Saat der Oracle-VM): fehlende Schlüssel kommen dazu, vorhandene bleiben,
 * kaputte oder fehlende Eingaben schreiben nichts. Die Fälle laufen als echter Prozess gegen Wegwerf-Dateien.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ergaenze, saatIstJuenger } from './notbetrieb-vm/cache-ergaenzen.mjs'

const skript = fileURLToPath(new URL('./notbetrieb-vm/cache-ergaenzen.mjs', import.meta.url))
const fahre = (...args) => spawnSync(process.execPath, [skript, ...args], { encoding: 'utf8', timeout: 30000 })

// Reine Funktion: drei Schlüssel in der Saat, der mittlere steht im Ziel mit anderem Wert
const { ergebnis, neu } = ergaenze({ 2265: { s: 'saat' }, 100: { s: 'saat' }, 2268: { s: 'saat' } }, { 100: { s: 'ziel' }, 7: { s: 'ziel' } })
assert.deepEqual(neu, ['2265', '2268'])
assert.deepEqual(ergebnis, { 7: { s: 'ziel' }, 100: { s: 'ziel' }, 2265: { s: 'saat' }, 2268: { s: 'saat' } }, 'Vorhandenes bleibt, Fehlendes kommt dazu')
assert.deepEqual(ergaenze({}, { a: 1 }).ergebnis, { a: 1 }, 'leere Saat ändert nichts')
assert.deepEqual(ergaenze({ a: 0 }, {}).ergebnis, { a: 0 }, 'Wert 0 zählt als Wert')
assert.deepEqual(ergaenze({ a: null }, { a: 1 }).neu, [], 'ein Schlüssel mit Wert im Ziel wird nie überschrieben')

const ordner = mkdtempSync(join(tmpdir(), 'nb-ergaenzen-'))
const datei = (name, inhalt) => {
  const pfad = join(ordner, name)
  writeFileSync(pfad, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  return pfad
}
const lies = (pfad) => JSON.parse(readFileSync(pfad, 'utf8'))

{ // Prozess: ergänzt nur Fehlendes, Exit 0, Ausgabe nennt die Schlüssel
  const saat = datei('saat1.json', { 2265: { id: 2265 }, 2268: { id: 2268 }, 305: { id: 305, aus: 'saat' } })
  const ziel = datei('ziel1.json', { 305: { id: 305, aus: 'ziel' }, 1: { id: 1 } })
  const r = fahre(saat, ziel)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /2 Schlüssel .* ergänzt \(2265,2268\)/)
  assert.deepEqual(lies(ziel), { 1: { id: 1 }, 305: { id: 305, aus: 'ziel' }, 2265: { id: 2265 }, 2268: { id: 2268 } })
  const zweiter = fahre(saat, ziel)
  assert.equal(zweiter.status, 0)
  assert.match(zweiter.stdout, /0 Schlüssel/, 'zweiter Lauf ändert nichts')
}
{ // nichts zu ergänzen: Datei bleibt byte-gleich (kein Umschreiben)
  const saat = datei('saat2.json', { 1: 1 })
  const ziel = datei('ziel2.json', '{ "1" : 5 }')
  assert.equal(fahre(saat, ziel).status, 0)
  assert.equal(readFileSync(ziel, 'utf8'), '{ "1" : 5 }')
}
{ // Ziel fehlt: wird angelegt
  const saat = datei('saat3.json', { 9: { id: 9 } })
  const ziel = join(ordner, 'neu.json')
  assert.equal(fahre(saat, ziel).status, 0)
  assert.deepEqual(lies(ziel), { 9: { id: 9 } })
}
{ // Saat fehlt, Saat kaputt, Saat kein Objekt: Exit 1, Ziel unverändert, keine Temp-Datei
  const ziel = datei('ziel4.json', { 1: 1 })
  for (const [name, saat] of [['fehlt', join(ordner, 'gibt-es-nicht.json')], ['kaputt', datei('kaputt.json', '{"a":')], ['Liste', datei('liste.json', [1, 2])]]) {
    const r = fahre(saat, ziel)
    assert.equal(r.status, 1, `Saat ${name}: Exit 1`)
    assert.match(r.stderr, /Cache-Ergänzung ROT/, `Saat ${name}: Fehlertext`)
    assert.deepEqual(lies(ziel), { 1: 1 }, `Saat ${name}: Ziel unverändert`)
  }
}
{ // Ziel kaputt oder Liste: Exit 1, Datei bleibt, wie sie ist
  const saat = datei('saat5.json', { 2: 2 })
  for (const inhalt of ['{"a":', '[1]']) {
    const ziel = datei('ziel5.json', inhalt)
    const r = fahre(saat, ziel)
    assert.equal(r.status, 1, inhalt)
    assert.equal(readFileSync(ziel, 'utf8'), inhalt, 'Ziel nicht überschrieben')
  }
}
{ // falscher Aufruf: Exit 2
  assert.equal(fahre().status, 2)
  assert.equal(fahre(join(ordner, 'x.json')).status, 2)
}
// Katalog: die Saat gilt nach geholtAm, nicht nach Änderungszeit
const alt = { geholtAm: '2026-09-03T00:00:00.000Z' }
const jung = { geholtAm: '2026-11-28T04:04:35.109Z' }
assert.equal(saatIstJuenger(jung, alt), true, 'jüngere Saat gilt')
assert.equal(saatIstJuenger(alt, jung), false, 'ältere Saat gilt nicht')
assert.equal(saatIstJuenger(jung, jung), false, 'gleicher Stand: nichts zu tun')
assert.equal(saatIstJuenger(jung, {}), true, 'Ziel ohne Stand weicht')
assert.equal(saatIstJuenger(jung, { geholtAm: 'kaputt' }), true, 'Ziel mit unlesbarem Stand weicht')
assert.equal(saatIstJuenger({}, alt), false, 'Saat ohne Stand gilt nie')
assert.equal(saatIstJuenger({ geholtAm: 'kaputt' }, {}), false, 'Saat mit unlesbarem Stand gilt nie')
{ // Prozess --katalog
  const saatJung = datei('kat-jung.json', { ...jung, k: 'saat' })
  const zielAlt = datei('kat-ziel1.json', { ...alt, k: 'ziel' })
  const r = fahre('--katalog', saatJung, zielAlt)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /ersetzt/)
  assert.equal(lies(zielAlt).k, 'saat')
  const zielJung = datei('kat-ziel2.json', { geholtAm: '2026-11-29T00:00:00.000Z', k: 'ziel' })
  assert.equal(fahre('--katalog', saatJung, zielJung).status, 0)
  assert.equal(lies(zielJung).k, 'ziel', 'frischerer VM-Katalog bleibt')
  const neuZiel = join(ordner, 'kat-neu.json')
  assert.equal(fahre('--katalog', saatJung, neuZiel).status, 0)
  assert.equal(lies(neuZiel).k, 'saat', 'fehlendes Ziel wird angelegt')
  assert.equal(fahre('--katalog', join(ordner, 'gibt-es-nicht.json'), neuZiel).status, 1, 'Saat fehlt: Exit 1')
  assert.equal(fahre('--katalog', saatJung).status, 2, 'ein Pfad fehlt: Exit 2')
}
assert.equal(readdirSync(ordner).some((n) => n.endsWith('.neu')), false, 'keine Temp-Dateien liegen geblieben')
assert.equal(existsSync(join(ordner, 'neu.json.neu')), false)
rmSync(ordner, { recursive: true, force: true })
console.log('notbetrieb-cache-ergaenzen.test: ok')
