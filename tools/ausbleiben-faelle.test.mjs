// Test für tools/ausbleiben-faelle.mjs. Aufruf: node tools/ausbleiben-faelle.test.mjs (Exit-Code meldet).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SOFORT_S, alsText, liesFaelle, werteAus } from './ausbleiben-faelle.mjs'
import { fileURLToPath } from 'node:url'

const fall = (zustand, verzugS, ersteLesungS = 60, slot = '2026-12-05T14:00:00.000Z') => JSON.stringify({ k: 'GT:1:d', slot, zustand, verzugS, ersteLesungS, lesungen: 1 })
// bewusst unsortiert; ein erschienener Fall ohne Verzugszahl und ein ausgeblieben mit Zahl dürfen den Verzug nicht berühren
const text = [fall('erschienen', 5000, 60, '2026-11-01T14:00:00.000Z'), fall('erschienen', 336), fall('erschienen', SOFORT_S + 1), fall('erschienen', 36), fall('erschienen', SOFORT_S), fall('erschienen', null), fall('ausgeblieben', null), fall('ausgeblieben', 99999), fall('offen', null), fall('unbekannt', null, 60, '2026-12-20T14:00:00.000Z'), 'kaputt', '', '{"x":1}'].join('\n')

const e = werteAus(text)
assert.equal(e.von, '2026-11-01T14:00:00.000Z', 'erster Slot der Datei')
assert.equal(e.bis, '2026-12-20T14:00:00.000Z', 'letzter Slot der Datei')
assert.equal(e.anzahl, 10, 'zehn gültige Fälle')
assert.equal(e.beschaedigt, 2, 'zwei beschädigte Zeilen gezählt (Müll und Objekt ohne Zustand)')
assert.equal(e.sofort, 3, 'sofort: 36, 336 und genau SOFORT_S')
assert.equal(e.verspaetet, 2, 'verspätet: SOFORT_S + 1 und 5000')
assert.equal(e.ausgeblieben, 2)
assert.equal(e.offen, 1)
assert.equal(e.unbekannt, 1)
assert.equal(e.verzugMedianS, 600, 'Median von 36, 336, 600, 601, 5000')
assert.equal(e.verzugMaxS, 5000)
assert.equal(e.ersteLesungMedianS, 60)
assert.equal(werteAus(`${fall('erschienen', 10)}\n${fall('erschienen', 30)}`).verzugMedianS, 20, 'Median gerader Zahl: Mittel der beiden mittleren')
assert.equal(werteAus(fall('ausgeblieben', null)).verzugMedianS, null, 'ohne erschienenen Fall kein Verzug')
assert.equal(werteAus(fall('ausgeblieben', null)).verzugMaxS, null)
assert.deepEqual(liesFaelle('').faelle, [], 'leerer Text')
assert.match(alsText(e), /Fälle: 10 \(2 beschädigte Zeilen übergangen\)/)
assert.match(alsText(e), /sofort \(≤ 600 s\): 3 · verspätet: 2 · ausgeblieben: 2 · offen: 1 · unbekannt: 1/)
assert.match(alsText(e), /Median 600 s, Höchstwert 5000 s/)

// Kindprozess: Exit-Codes und Ausgabe
const ordner = mkdtempSync(join(tmpdir(), 'faelle-'))
const datei = join(ordner, 'p.jsonl')
writeFileSync(datei, text)
const lauf = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./ausbleiben-faelle.mjs', import.meta.url)), ...a], { encoding: 'utf8', timeout: 20_000 })
const gut = lauf(datei)
assert.equal(gut.status, 0, gut.stderr)
assert.match(gut.stdout, /Fälle: 10/)
assert.equal(lauf(join(ordner, 'gibtsnicht')).status, 2, 'fehlende Datei: Exit 2')
writeFileSync(join(ordner, 'leer.jsonl'), '')
assert.equal(lauf(join(ordner, 'leer.jsonl')).status, 2, 'ohne Fall: Exit 2')
console.log('ausbleiben-faelle: alle Prüfungen grün')
