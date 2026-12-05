/**
 * Prüft die Verdrahtung: `bewerteKapazitaet` zeigt eine erklärte Cron-CPU-Überschreitung als „erklärt“ statt Warnung, meldet
 * abgelaufene und fremde Spitzen weiter, und der echte Eintrag in `erklaerte-spitzen.json` ist gültig.
 * Aufruf: node tools/erklaerte-spitzen-wache.test.mjs
 */
import assert from 'node:assert/strict'
import { ladeErklaerte } from './erklaerte-spitzen.mjs'
import { bewerteKapazitaet } from './kapazitaet-bewertung.mjs'

const eintrag = { metrik: 'cronMedian5Ms', von: '2026-11-25', bis: '2026-11-26', ursache: 'Ursache X', link: 'docs/x.md', ablauf: '2026-12-12' }
const tag = (datum, cronMedian5Ms) => ({ datum, anfragen: 0, geschrieben: 0, cronMedian5Ms, ueberCpu: 0 })
const jetzt = Date.parse('2026-11-28T08:00:00Z')

/* erklärt: keine Warnung, keine Befunde, eine „erklärt“-Zeile mit Link und dem schlimmsten erklärten Tag */
const a = bewerteKapazitaet([tag('2026-11-25', 7.8), tag('2026-11-26', 5.6)], { erklaerte: [eintrag], jetztMs: jetzt })
assert.deepEqual(a.warnungen, [])
assert.deepEqual(a.befunde, [])
assert.equal(a.erklaert.length, 1)
assert.match(a.erklaert[0], /Median des \*\/5 \* \* \* \*-Triggers 7\.8 ms am 2026-11-25 — erklärt: docs\/x\.md/)

/* abgelaufen: dieselbe Spitze meldet wieder */
const b = bewerteKapazitaet([tag('2026-11-25', 7.8)], { erklaerte: [eintrag], jetztMs: Date.parse('2026-12-13T00:00:00Z') })
assert.equal(b.warnungen.length, 1)
assert.deepEqual(b.erklaert, [])

/* neue Spitze daneben (anderer Tag, höher): sie warnt, die erklärte bleibt erklärt */
const c = bewerteKapazitaet([tag('2026-11-25', 7.8), tag('2026-11-27', 9)], { erklaerte: [eintrag], jetztMs: jetzt })
assert.equal(c.warnungen.length, 1)
assert.match(c.warnungen[0], /9\.0 ms am 2026-11-27/)
assert.equal(c.erklaert.length, 1)

/* ohne Einträge und mit Aufruf wie früher: unverändert */
const d = bewerteKapazitaet([tag('2026-11-25', 7.8)])
assert.equal(d.warnungen.length, 1)
assert.deepEqual(d.erklaert, [])

/* ein Tag unter der Schwelle erzeugt keine „erklärt“-Zeile */
assert.deepEqual(bewerteKapazitaet([tag('2026-11-25', 5)], { erklaerte: [eintrag], jetztMs: jetzt }).erklaert, [])

/* die echte Datei ist gültig */
assert.ok(ladeErklaerte().length >= 1)

console.log('erklaerte-spitzen-wache: alle Prüfungen bestanden')
