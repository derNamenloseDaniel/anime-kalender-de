/*
  Cartoons tragen eine negative Kennung und haben keine Gruppendatei (Befund U-07):
  `loadDiscAusgaben(-5)` und `loadSynopsis(-5)` dürfen nichts abrufen (`disc/-5.json` gibt es nicht)
  und liefern das leere Ergebnis; eine positive Kennung (37) fragt Gruppe 5 an.
  Der Abruf ist über `globalThis.fetch` gestubbt; geprüft wird der echte Aufrufweg `loadJson`.
*/
import assert from 'node:assert/strict'
import { gruppeVon } from '../shared/synopsis-gruppe.ts'
import { loadDiscAusgaben, loadSynopsis } from '../web/src/lib/data.ts'

const abgerufen: string[] = []
globalThis.fetch = (async (adresse: unknown) => {
  const a = String(adresse)
  abgerufen.push(a)
  const gruppe = /(disc|synopses)\/(-?\d+)\.json/.exec(a)
  if (gruppe && gruppe[2] === '5') {
    const inhalt = gruppe[1] === 'disc' ? { 37: [['Box 1', 'b', 'g', '2020-01-01', 1]] } : { 37: { de: 'Text' } }
    return new Response(JSON.stringify(inhalt), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  return new Response('nicht da', { status: 404 })
}) as typeof fetch

function dateien(): string[] {
  return abgerufen.map((a) => /(disc|synopses)\/-?\d+\.json/.exec(a)?.[0] ?? a)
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

// negative Kennung: kein Abruf, leeres Ergebnis
assert.deepEqual(await loadDiscAusgaben(-5), [])
assert.equal(await loadSynopsis(-5), undefined)
assert.deepEqual(dateien(), [], 'negative Kennung darf nichts abrufen')

// positive Kennung: genau die eigene Gruppe, mit Inhalt
assert.deepEqual(await loadDiscAusgaben(37), [['Box 1', 'b', 'g', '2020-01-01', 1]])
assert.deepEqual(await loadSynopsis(37), { de: 'Text' })
assert.deepEqual(dateien(), ['disc/5.json', 'synopses/5.json'])

// derselbe Gruppe (69 % 32 = 5): aus dem Speicher, kein zweiter Abruf
assert.deepEqual(await loadDiscAusgaben(69), [])
assert.equal(await loadSynopsis(69), undefined)
assert.equal(dateien().length, 2, 'Gruppe 5 nur einmal abrufen')

// weitere negative Kennung nach einem positiven Abruf: weiterhin kein Abruf
await loadDiscAusgaben(-69)
await loadSynopsis(-69)
assert.equal(dateien().length, 2)
console.log('ok: negative Kennung ruft weder disc noch synopses ab')
