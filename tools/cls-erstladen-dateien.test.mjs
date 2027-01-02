#!/usr/bin/env node
/**
 * **`cls-erstladen` liest die Verschiebungen erst, wenn alle Dateien der Route da sind und die Seite danach ruht** (N42, 25.12.2026): Nach festen 3 s
 * las ein ausgelasteter Rechner CLS 0, wo 0,0245 stand. Gefahren wird die echte Messung im Browser gegen ein Wegwerf-`dist`, dessen Seite spät lädt und spät springt.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { aenderungHaken, BELEGT_ANTEIL, DATEIEN_JE_ROUTE, dateienFuer, erstladenMessen, FOLGETAG_ROUTEN, ROUTEN, ruheAbwarten, RUHE_NACH_DATEI_MS, RUHE_TAKT_MS } from './cls-erstladen.mjs'

// Jede Route hat ihre Liste, keine Liste ohne Route, keine leer
assert.deepEqual(Object.keys(DATEIEN_JE_ROUTE).sort(), [...ROUTEN].sort())
assert.ok(Object.values(DATEIEN_JE_ROUTE).every((d) => d.includes('events.json')))
const SONNTAG = Date.parse('2026-12-27T12:00:00Z')
assert.deepEqual(FOLGETAG_ROUTEN.map((r) => [r.route, dateienFuer(r.route, '/gibt-es-nicht', SONNTAG).at(-1)]), [['#/woche', 'events.json'], ['#/datenbank', 'DatenbankBereich.js'], ['#/saison', 'SaisonView.js']])
// Mit geteilter Woche wartet die Messung auch auf deren Rest, und nur die der Woche
{
  const geteilt = mkdtempSync(path.join(tmpdir(), 'cls-woche-'))
  try {
    mkdirSync(path.join(geteilt, 'data'))
    writeFileSync(path.join(geteilt, 'data/woche-rest.json'), '{}')
    assert.deepEqual(['#/woche', '#/monat', '#/news'].map((r) => dateienFuer(r, geteilt, SONNTAG).includes('woche-rest.json')), [true, false, false])
    // Ab dem Montag nach dem Bau (Berliner Zeit) lädt die Woche das andere Dateipaar: Die Messung wartet auf dessen Rest, und nur, wenn es ihn gibt
    writeFileSync(path.join(geteilt, 'data/woche-start-naechste.json'), JSON.stringify({ von: '2026-12-28' }))
    const rest = (uhr) => dateienFuer('#/woche', geteilt, Date.parse(uhr)).filter((d) => d.startsWith('woche-'))
    assert.deepEqual([rest('2026-12-27T22:59:00Z'), rest('2026-12-27T23:00:00Z')], [['woche-rest.json'], []])
    writeFileSync(path.join(geteilt, 'data/woche-rest-naechste.json'), '{}')
    assert.deepEqual([rest('2026-12-27T22:59:00Z'), rest('2026-12-27T23:00:00Z')], [['woche-rest.json'], ['woche-rest-naechste.json']])
    assert.deepEqual(dateienFuer('#/monat', geteilt, Date.parse('2026-12-28T12:00:00Z')), DATEIEN_JE_ROUTE['#/monat'])
  } finally {
    rmSync(geteilt, { recursive: true, force: true })
  }
}
// Die große Titeldatei ist die, die der Bau führt: vor dem ersten Bestandsbau `titles.json`, danach `titles-rest.json`, nie beide
{
  const bau = mkdtempSync(path.join(tmpdir(), 'cls-titel-'))
  try {
    mkdirSync(path.join(bau, 'data'))
    const titel = () => ['#/datenbank', '#/entdecken'].map((r) => dateienFuer(r, bau, SONNTAG).filter((d) => d.startsWith('titles') && d !== 'titles-core.json'))
    assert.deepEqual(titel(), [['titles.json'], ['titles.json']])
    writeFileSync(path.join(bau, 'data/titles-rest.json'), '{}')
    assert.deepEqual(titel(), [['titles-rest.json'], ['titles-rest.json']])
  } finally {
    rmSync(bau, { recursive: true, force: true })
  }
}
// Ebenso die Termine: jede Route wartet auf die dünne Datei, wenn der Bau sie führt, sonst auf `events.json`, nie auf beide
{
  const bau = mkdtempSync(path.join(tmpdir(), 'cls-termine-'))
  try {
    mkdirSync(path.join(bau, 'data'))
    const termine = () => [...new Set(ROUTEN.map((r) => dateienFuer(r, bau, SONNTAG).filter((d) => d.startsWith('events')).join()))]
    assert.deepEqual(termine(), ['events.json'])
    writeFileSync(path.join(bau, 'data/events-duenn.json'), '{}')
    assert.deepEqual(termine(), ['events-duenn.json'])
    writeFileSync(path.join(bau, 'data/woche-rest.json'), '{}')
    assert.deepEqual(dateienFuer('#/woche', bau, SONNTAG), ['titles-core.json', 'releases.json', 'events-duenn.json', 'woche-rest.json'])
  } finally {
    rmSync(bau, { recursive: true, force: true })
  }
}
assert.deepEqual([RUHE_NACH_DATEI_MS, BELEGT_ANTEIL, RUHE_TAKT_MS], [1000, 0.5, 250])
// Jede Route wartet auf ihre letzten Daten und auf das Paket ihrer Ansicht (die Woche steckt im Startskript)
assert.deepEqual(
  ROUTEN.map((r) => [r, DATEIEN_JE_ROUTE[r].filter((d) => d.endsWith('.js'))]),
  [['#/woche', []], ['#/monat', ['MonthView.js']], ['#/datenbank', ['DatenbankBereich.js']], ['#/datenbank?sort=titel', ['DatenbankBereich.js']], ['#/datenbank?q=wolf', ['DatenbankBereich.js']], ['#/news', ['NewsView.js', 'news-spaet.js']], ['#/saison', ['SaisonView.js']], ['#/verpasst', ['VerpasstLeer.js']], ['#/entdecken', ['EmpfehlungView.js', 'Schritte.js']], ['#/abo', ['SeitenAnsicht.js']], ['#/newsletter', ['SeitenAnsicht.js']], ['#/quellen', ['SeitenAnsicht.js']]],
)
assert.ok(DATEIEN_JE_ROUTE['#/news'].includes('news.json') && DATEIEN_JE_ROUTE['#/entdecken'].includes('empfehlung.json'))

if (!browserDa('cls-erstladen-dateien', chromium)) process.exit(process.exitCode ?? 0)

/* #/spaet: die zweite Datei wird erst nach 3,6 s angefragt, der Sprung folgt 0,6 s nach ihr, dazwischen ändert sich nichts.
 * #/zaeh: beide Dateien kommen sofort, danach baut die Seite 4 s lang in Schritten weiter und springt am Ende.
 * #/rechnet: beide Dateien kommen sofort, nach 0,8 s Pause rechnet die Seite 3,5 s in kurzen Scheiben ohne jede DOM-Änderung und springt am Ende. */
const SEITE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#unten{height:300px;background:#333}.neu{height:200px}</style><div id="oben"></div><div id="unten">Text</div>
<script>
const springe = () => document.getElementById('oben').insertAdjacentHTML('beforeend', '<div class="neu"></div>')
const hole = (n) => fetch('data/' + n).then((r) => r.json())
if (location.hash === '#/spaet') hole('a.json').then(() => setTimeout(() => hole('b.json').then(() => setTimeout(springe, 600)), 3600))
if (location.hash === '#/zaeh') Promise.all([hole('a.json'), hole('b.json')]).then(() => {
  let n = 0
  const uhr = setInterval(() => { document.body.dataset.stand = ++n; if (n === 10) { clearInterval(uhr); springe() } }, 400)
})
if (location.hash === '#/rechnet') Promise.all([hole('a.json'), hole('b.json')]).then(() => setTimeout(() => {
  const ende = performance.now() + 3500
  const kanal = new MessageChannel()
  kanal.port1.onmessage = () => {
    const scheibe = performance.now() + 8
    while (performance.now() < scheibe);
    if (performance.now() < ende) kanal.port2.postMessage(0)
    else springe()
  }
  kanal.port2.postMessage(0)
}, 800))
</script>`

const dist = mkdtempSync(path.join(tmpdir(), 'cls-dateien-'))
try {
  mkdirSync(path.join(dist, 'data'))
  writeFileSync(path.join(dist, 'index.html'), SEITE)
  for (const n of ['a.json', 'b.json']) writeFileSync(path.join(dist, 'data', n), '{}')
  const dateien = ['a.json', 'b.json']
  const ergebnisse = await erstladenMessen({ dist, profil: 'handy', routen: [{ route: '#/spaet', dateien }, { route: '#/zaeh', dateien }, { route: '#/rechnet', dateien }] })
  assert.deepEqual(ergebnisse.map((r) => [r.route, r.cls > 0.05]), [['#/spaet', true], ['#/zaeh', true], ['#/rechnet', true]], 'jeder späte Sprung gemessen')
  await assert.rejects(
    erstladenMessen({ dist, profil: 'handy', routen: [{ route: '#/spaet', dateien: ['a.json', 'nie.json', 'auch-nie.json'] }], frist: 1500 }),
    /#\/spaet: nie\.json, auch-nie\.json nach 1500 ms nicht abgerufen/,
    'kommt eine Datei nie, ist der Lauf rot und nennt genau die fehlenden',
  )
  await assert.rejects(erstladenMessen({ dist, profil: 'handy', routen: ['#/unbekannt'] }), /#\/unbekannt ohne Dateiliste/)
  // Eine Seite, die nie zur Ruhe kommt, ist rot statt halb gemessen
  const browser = await chromium.launch()
  try {
    const seite = await browser.newPage()
    await seite.route('**/*', (r) => r.abort())
    await seite.setContent('<script>let n = 0; setInterval(() => (document.body.dataset.n = ++n), 100)</script>')
    await seite.evaluate(aenderungHaken)
    await assert.rejects(ruheAbwarten(seite, 1000, 2000), /nach 2000 ms nicht in Ruhe/)
  } finally {
    await browser.close()
  }
} finally {
  rmSync(dist, { recursive: true, force: true })
}
console.log('cls-erstladen-dateien: wartet auf die Dateien der Route und auf Ruhe, fehlende Datei ist rot')
