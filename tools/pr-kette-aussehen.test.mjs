/**
 * Test zu tools/pr-kette-aussehen.mjs (Issue 7874, 23.12.2026): Kein Aussehen-Teil fällt beim Zusammenlegen weg, jeder Teil holt den gemeinsamen Bau, der Baujob hat seine feste Form.
 * Aufruf: node tools/pr-kette-aussehen.test.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse } from 'yaml'
import { workflowOhneZweitversuch } from './checkout-zweitversuch.mjs'
import { einzelbefehle } from './aussehen-gruppe.mjs'
import { pruefeAussehen } from './pr-kette-aussehen.mjs'

/** Wie `pruefeKette`: Checkout und zweiter Versuch zusammengefasst (Abweichungen dort: tools/pr-kette-pruefen.test.mjs). */
const lies = () => workflowOhneZweitversuch(parse(readFileSync(resolve(import.meta.dirname, '../.github/workflows/pr-pruefung.yml'), 'utf8'))).jobs

/**
 * Die Teile der Kette (`<skript>[ <scheibe>]`). Nur mit Absicht kürzen: Was hier steht, muss in der Kette laufen.
 * 27.12.2026: Bühne-Messen 3 statt 5 Scheiben, Bühne-Basis 3 statt einer, Ansichten am Rechner in drei Teilen; gemessen wird dasselbe, nur anders verteilt.
 */
const VORHER = [
  'check:panel', 'check:ansichten-desktop', 'check:ansichten-allein', 'check:ansichten-kanten', 'check:ansichten-handy', 'check:cls-erstladen', 'check:cls-wechsel', 'check:einstellungen', 'check:suchhinweis', 'check:filter-tempo',
  'check:lighthouse', 'check:leerlauf', 'check:buehne-fenster', 'check:buehne-messen 1/3', 'check:buehne-messen 2/3', 'check:buehne-messen 3/3',
  'check:buehne-basis 1/3', 'check:buehne-basis 2/3', 'check:buehne-basis 3/3', 'check:buehne-panel', 'check:kasten',
]
const scheibeVon = (e) => e.scheibe ?? e.basisScheibe
const teile = (jobs) => jobs.aussehen.strategy.matrix.include.flatMap((e) => einzelbefehle(e.befehl).map((b) => b.replace('npm run ', '') + (scheibeVon(e) ? ` ${scheibeVon(e)}` : '')))
const fehlend = (jobs) => VORHER.filter((v) => !teile(jobs).includes(v))

const jetzt = teile(lies())
assert.equal(VORHER.length, 21)
assert.deepEqual(fehlend(lies()), [], 'Aussehen-Teil fehlt in der Kette')
assert.equal(new Set(jetzt).size, jetzt.length, `ein Teil läuft doppelt: ${jetzt}`)
{
  const jobs = lies()
  const gruppe = jobs.aussehen.strategy.matrix.include.find((e) => e.teil === 'Kurze Teile')
  gruppe.befehl = gruppe.befehl.replace(' "npm run check:suchhinweis"', '')
  assert.deepEqual(fehlend(jobs), ['check:suchhinweis'], 'ein aus der Gruppe gestrichener Teil fällt auf')
  jobs.aussehen.strategy.matrix.include = jobs.aussehen.strategy.matrix.include.filter((e) => e.scheibe !== '3/3')
  assert.deepEqual(fehlend(jobs), ['check:suchhinweis', 'check:buehne-messen 3/3'], 'eine gestrichene Scheibe fällt auf')
}

// Die Zeitmessung läuft allein, die Bühnen-Prüfungen (gemeinsames buehne-dist/) in einer Spur
{
  const { befehl } = lies().aussehen.strategy.matrix.include.find((e) => e.teil === 'Kurze Teile')
  assert.match(befehl, /--allein "npm run check:filter-tempo"$/)
  const mitBuehne = befehl.split('--spur').filter((s) => /check:(buehne|suchhinweis)/.test(s))
  assert.equal(mitBuehne.length, 1, 'zwei Spuren bauten gleichzeitig buehne-dist/')
}

assert.deepEqual(pruefeAussehen(lies()), [], 'echte Kette muss grün sein')
/** Verfälschte Kopie: `aendere` bekommt die Jobs, `muster` trifft den Verstoß. */
function fall(name, aendere, muster) {
  const jobs = lies()
  aendere(jobs)
  assert.match(pruefeAussehen(jobs).join('\n'), muster, name)
}
const BAU = /^Job "aussehen-bau" fehlt oder weicht/
const SCHRITTE = /^Job "aussehen": Schritte weichen/
const bau = (j) => j['aussehen-bau']
const schritt = (job, name) => job.steps.find((s) => s.name === name)
fall('Baujob fehlt', (j) => { delete j['aussehen-bau'] }, BAU)
fall('Baujob darf scheitern', (j) => { bau(j)['continue-on-error'] = true }, BAU)
fall('Baujob mit Worker-Adresse', (j) => { bau(j).steps[2].env = { VITE_NEWSLETTER_API: 'x' } }, BAU)
fall('Baujob mit stummem Bau', (j) => { bau(j).steps[2].run += ' || true' }, BAU)
fall('Baujob: fehlendes Archiv nur Warnung', (j) => { bau(j).steps[4].with['if-no-files-found'] = 'warn' }, BAU)
fall('Teile ohne Bau', (j) => { j.aussehen.steps = j.aussehen.steps.filter((s) => s.name !== 'Bau holen') }, SCHRITTE)
fall('Teile holen den Bau für den Deploy', (j) => { schritt(j.aussehen, 'Bau holen').with.name = 'github-pages' }, SCHRITTE)
fall('Entpacken behält die alte Zeit (dist-frisch)', (j) => { schritt(j.aussehen, 'Bau entpacken').run = 'tar -xzf "$RUNNER_TEMP/bau/dist.tar.gz"' }, SCHRITTE)
fall('Teile bauen wieder selbst', (j) => { j.aussehen.steps.splice(4, 0, { run: 'npm run build' }) }, SCHRITTE)
fall('Aussehen fehlt', (j) => { delete j.aussehen }, SCHRITTE)

console.log(`pr-kette-aussehen.test: ${VORHER.length} Teile vorher, ${jetzt.length} jetzt, keiner fehlt; Form von Bau und Teilen ok`)
