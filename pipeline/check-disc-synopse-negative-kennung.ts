/*
  Cartoons tragen eine negative Kennung und haben keine Disc-Ausgaben (Befund U-07):
  `loadDiscAusgaben(-5)` darf nichts abrufen (`disc/-5.json` gibt es nicht) und liefert das leere Ergebnis;
  ihre Handlung steht in eigenen Dateien (`synopses/c5.json`, 26.12.2026). Eine positive Kennung (37) fragt Gruppe 5 an.
  Der Abruf ist über `globalThis.fetch` gestubbt; geprüft wird der echte Aufrufweg `loadJson`.
*/
import assert from 'node:assert/strict'
import { SYNOPSEN_DATEIEN, gruppeVon, synopsenDatei } from '../shared/synopsis-gruppe.ts'
import { loadSynopsis } from '../web/src/lib/data.ts'
import { loadDiscAusgaben } from '../web/src/lib/data-panel.ts'

const abgerufen: string[] = []
let gesperrt = false
globalThis.fetch = (async (adresse: unknown) => {
  const a = String(adresse)
  abgerufen.push(a)
  if (a.includes('synopses/c5.json')) return new Response(JSON.stringify({ [-37]: { satz: 'Cartoon' } }), { status: 200, headers: { 'content-type': 'application/json' } })
  const gruppe = /(disc|synopses)\/(-?\d+)\.json/.exec(a)
  if (gruppe && gruppe[2] === '5') {
    const inhalt = gruppe[1] === 'disc' ? { 37: [['Box 1', 'b', 'g', '2020-01-01', 1]] } : { 37: { satz: 'Text' } }
    return new Response(JSON.stringify(inhalt), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  return new Response('nicht da', { status: gesperrt ? 403 : 404 })
}) as typeof fetch

function dateien(): string[] {
  return abgerufen.map((a) => /(disc|synopses)\/[-c]?\d+\.json/.exec(a)?.[0] ?? a)
}

// gruppeVon: reine Funktion mit festen Werten
assert.equal(gruppeVon(0), 0)
assert.equal(gruppeVon(37), 5)
assert.equal(gruppeVon(31), 31)
assert.equal(gruppeVon(32), 0)
assert.equal(gruppeVon(-5), undefined)
assert.equal(gruppeVon(-1), undefined)
assert.equal(gruppeVon(1.5), undefined)
assert.equal(gruppeVon(Number.NaN), undefined)

// synopsenDatei: Anime und Cartoons mit derselben Gruppe haben verschiedene Dateien
assert.deepEqual([0, 37, 31, 32, -37, -31, -32, -1, 1.5, Number.NaN].map(synopsenDatei), ['0', '5', '31', '0', 'c5', 'c31', 'c0', 'c1', undefined, undefined])
assert.equal(SYNOPSEN_DATEIEN.length, 64)
assert.equal(new Set(SYNOPSEN_DATEIEN).size, 64)
assert.ok([0, 31, 37, -1, -31, -32].every((id) => SYNOPSEN_DATEIEN.includes(synopsenDatei(id)!)))

// negative Kennung: keine Disc-Datei, leeres Ergebnis
assert.deepEqual(await loadDiscAusgaben(-5), [])
assert.deepEqual(dateien(), [], 'negative Kennung darf keine Disc-Datei abrufen')

// positive Kennung: genau die eigene Gruppe, mit Inhalt
assert.deepEqual(await loadDiscAusgaben(37), [['Box 1', 'b', 'g', '2020-01-01', 1]])
assert.deepEqual(await loadSynopsis(37), { satz: 'Text' })
assert.deepEqual(dateien(), ['disc/5.json', 'synopses/5.json'])

// derselbe Gruppe (69 % 32 = 5): aus dem Speicher, kein zweiter Abruf
assert.deepEqual(await loadDiscAusgaben(69), [])
assert.equal(await loadSynopsis(69), undefined)
assert.equal(dateien().length, 2, 'Gruppe 5 nur einmal abrufen')

// Cartoon: eigene Datei, nicht die gemerkte Anime-Gruppe 5; die zweite Kennung der Gruppe kommt aus dem Speicher
assert.deepEqual(await loadDiscAusgaben(-69), [])
assert.deepEqual(await loadSynopsis(-37), { satz: 'Cartoon' })
assert.equal(await loadSynopsis(-69), undefined)
assert.deepEqual(dateien(), ['disc/5.json', 'synopses/5.json', 'synopses/c5.json'])

// nicht ganzzahlig: kein Abruf
assert.equal(await loadSynopsis(1.5), undefined)
assert.equal(dateien().length, 3)

// Ohne Datei (404) führt die Gruppe niemanden, das ist gemerkt; ein Fehlschlag ist keine Antwort und wird beim nächsten Öffnen neu geholt
assert.equal(await loadSynopsis(38), undefined)
assert.equal(await loadSynopsis(70), undefined)
assert.equal(dateien().filter((d) => d === 'synopses/6.json').length, 1, '404 nur einmal abrufen')
gesperrt = true
await assert.rejects(loadSynopsis(39), /403/)
gesperrt = false
assert.equal(await loadSynopsis(39), undefined)
assert.equal(dateien().filter((d) => d === 'synopses/7.json').length, 2, 'nach einem Fehlschlag neu abrufen')
console.log('ok: negative Kennung ruft keine Disc-Datei ab, ihre Handlung aus synopses/c<n>.json')
