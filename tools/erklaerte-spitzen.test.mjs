/**
 * Prüft `tools/erklaerte-spitzen.mjs`: Zeitraum (Grenzen einschließlich), Ablauf (ganzer Tag), Metrik, Eintragsprüfung.
 * Aufruf: node tools/erklaerte-spitzen.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { erklaerung, erklaertZeile, ladeErklaerte } from './erklaerte-spitzen.mjs'

const eintrag = { metrik: 'cronP99Ms', von: '2026-11-25', bis: '2026-11-28', ursache: 'Termine-Ausschnitt', link: 'docs/x.md', ablauf: '2026-12-05' }
const jetzt = (s) => Date.parse(s)
const e = [eintrag]

/* Zeitraum: beide Grenzen gelten, ein Tag davor und danach nicht. */
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-25', jetzt('2026-12-01')), eintrag)
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-28', jetzt('2026-12-01')), eintrag)
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-24', jetzt('2026-12-01')), undefined, 'neue Spitze davor bleibt offen')
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-29', jetzt('2026-12-01')), undefined, 'neue Spitze danach bleibt offen')
/* Ablauf: der Ablauftag selbst gilt noch, ab dem Folgetag nicht mehr. */
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-26', jetzt('2026-12-05T23:59:00Z')), eintrag)
assert.equal(erklaerung(e, 'cronP99Ms', '2026-11-26', jetzt('2026-12-06T00:00:00Z')), undefined, 'abgelaufen')
/* Metrik: ein Eintrag erklärt nur seine eigene. */
assert.equal(erklaerung(e, 'ueberCpu', '2026-11-26', jetzt('2026-12-01')), undefined)
assert.equal(erklaerung([], 'cronP99Ms', '2026-11-26', jetzt('2026-12-01')), undefined)
/* Zeile nennt Link und Ablauf. */
assert.match(erklaertZeile(eintrag, 'Cron-CPU p99 72,8 ms am 2026-11-25'), /erklärt: docs\/x\.md .*gilt bis 2026-12-05/)

/* Eintragsprüfung. */
const ordner = mkdtempSync(join(tmpdir(), 'erklaert-'))
const lade = (inhalt) => {
  const d = join(ordner, `${Math.random()}.json`)
  writeFileSync(d, JSON.stringify(inhalt))
  return ladeErklaerte(d)
}
assert.deepEqual(lade([eintrag]), [eintrag])
assert.throws(() => lade([{ ...eintrag, link: '' }]), /ohne „link“/)
assert.throws(() => lade([{ ...eintrag, metrik: 'gibtsNicht' }]), /unbekannte Metrik/)
assert.throws(() => lade([{ ...eintrag, ablauf: '5.12.2026' }]), /kein Datum/)
assert.throws(() => lade([{ ...eintrag, von: '2026-11-29' }]), /von nach bis/)

console.log('erklaerte-spitzen: alle Prüfungen bestanden')
