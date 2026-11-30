/**
 * Test zu tools/deploy-anstossen.mjs: Entscheidung als Tabelle (kein Deploy geht verloren), Anstoß mit Neuversuchen.
 * Aufruf: node tools/deploy-anstossen.test.mjs
 */
import assert from 'node:assert/strict'
import { deployNoetig, stosseAn } from './deploy-anstossen.mjs'

const lauf = (conclusion, status = 'completed', headSha = 'a'.repeat(40)) => ({ conclusion, status, headSha })
const gleich = () => false // public/ unverändert
const anders = () => true
const unbekannt = () => null
const tabelle = [
  ['Bau hat gepusht: immer ausliefern, auch wenn der letzte Deploy grün war', { committed: true, laeufe: [lauf('success')], oeffentlichGeaendert: gleich }, true],
  ['Bau hat gepusht, ein Deploy läuft: trotzdem anstoßen (die Gruppe `pages` reiht ein)', { committed: true, laeufe: [lauf('', 'in_progress')], oeffentlichGeaendert: gleich }, true],
  ['Kein Commit, letzter Deploy grün, public/ gleich: nichts', { committed: false, laeufe: [lauf('success')], oeffentlichGeaendert: gleich }, false],
  ['Kein Commit, übersprungene Läufe davor zählen nicht', { committed: false, laeufe: [lauf('skipped'), lauf('skipped'), lauf('success')], oeffentlichGeaendert: gleich }, false],
  ['Kein Commit, aber public/ seit dem grünen Deploy verändert (roter Bau pushte noch): ausliefern', { committed: false, laeufe: [lauf('success')], oeffentlichGeaendert: anders }, true],
  ['Kein Commit, Vergleich nicht möglich: ausliefern (im Zweifel ein Deploy zu viel, nie einer zu wenig)', { committed: false, laeufe: [lauf('success')], oeffentlichGeaendert: unbekannt }, true],
  ['Kein Commit, letzter echter Deploy rot: nachholen', { committed: false, laeufe: [lauf('skipped'), lauf('failure'), lauf('success')], oeffentlichGeaendert: gleich }, true],
  ['Kein Commit, letzter Deploy abgebrochen: nachholen', { committed: false, laeufe: [lauf('cancelled')], oeffentlichGeaendert: gleich }, true],
  ['Kein Commit, Deploy läuft: abwarten', { committed: false, laeufe: [lauf('', 'in_progress'), lauf('failure')], oeffentlichGeaendert: anders }, false],
  ['Kein Commit, Deploy wartet: abwarten', { committed: false, laeufe: [lauf('', 'queued')], oeffentlichGeaendert: anders }, false],
  ['Kein Commit, nur übersprungene Läufe: ausliefern', { committed: false, laeufe: [lauf('skipped')], oeffentlichGeaendert: gleich }, true],
  ['Kein Commit, keine Läufe: ausliefern', { committed: false, laeufe: [], oeffentlichGeaendert: gleich }, true],
]
for (const [name, eingabe, soll] of tabelle) assert.equal(deployNoetig(eingabe).ja, soll, name)

// Der Vergleich bekommt den Stand des letzten GRÜNEN Deploys, nicht den eines roten davor.
let gefragt
deployNoetig({ committed: false, laeufe: [lauf('success', 'completed', 'b'.repeat(40)), lauf('failure', 'completed', 'c'.repeat(40))], oeffentlichGeaendert: (sha) => ((gefragt = sha), false) })
assert.equal(gefragt, 'b'.repeat(40), 'Vergleichsbasis ist der neueste echte Lauf, hier der grüne')

// Anstoß: zweiter Versuch gelingt; dauerhaft kaputt wirft (Schlussjob wird rot); der Aufruf nennt deploy.yml auf main.
let n = 0
const aufrufe = []
stosseAn((args) => { aufrufe.push(args); if (++n < 2) throw new Error('503') }, 'o/r')
assert.equal(n, 2, 'zweiter Versuch genügt')
assert.deepEqual(aufrufe[1], ['workflow', 'run', 'deploy.yml', '--repo', 'o/r', '--ref', 'main'])
let pausen = 0
assert.throws(() => stosseAn(() => { throw new Error('403') }, 'o/r', () => { pausen++ }), /403/, 'nach drei Versuchen Fehler')
assert.equal(pausen, 3)

console.log(`✓ deploy-anstossen: ${tabelle.length} Entscheidungsfälle, Vergleichsbasis, Neuversuche`)
