/**
 * Test zu tools/deploy-anstossen.mjs: Entscheidung als Tabelle (kein Deploy geht verloren), Anstoß mit Neuversuchen.
 * Aufruf: node tools/deploy-anstossen.test.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BAU_BETREFF, deployNoetig, lauf as runLauf, stosseAn } from './deploy-anstossen.mjs'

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

// Ganzer Ablauf mit gh-Attrappe: Antworten je Abfrage; `angestossen` zählt die Dispatches.
const SHA = 'd'.repeat(40)
function attrappe({ laeufe, bauCommits = '0', oeffentlich = '0', fehler = [] }) {
  const aufrufe = []
  const ghFn = (args) => {
    aufrufe.push(args)
    const text = args.join(' ')
    if (fehler.some((f) => text.includes(f))) throw new Error('gh: Abruf scheitert')
    if (args[0] === 'run') return JSON.stringify(laeufe)
    if (args[0] === 'workflow') return ''
    if (text.includes('/actions/runs/')) return '2026-11-30T10:00:00Z\n'
    if (text.includes('commits?since=')) return `${bauCommits}\n`
    if (text.includes('commits/')) return '2026-11-30T09:00:00Z\n'
    if (text.includes('commits?path=public')) return `${oeffentlich}\n`
    throw new Error(`unerwartet: ${text}`)
  }
  return { ghFn, aufrufe, angestossen: () => aufrufe.filter((a) => a[0] === 'workflow').length }
}
const env = { GH_REPO: 'o/r', LAUF_ID: '42' }
const gruen = [lauf('success', 'completed', SHA)]
const stumm = (fn) => { const alt = console.log; const alteFehler = console.error; console.log = () => {}; console.error = () => {}; try { return fn() } finally { console.log = alt; console.error = alteFehler } }
const lauf1 = (cfg) => { const a = attrappe(cfg); const u = stumm(() => runLauf(env, a.ghFn)); return { u, a } }
const fall = (name, cfg, ja, dispatches) => { const { u, a } = lauf1(cfg); assert.equal(u.ja, ja, name); assert.equal(a.angestossen(), dispatches, `${name}: Dispatches`); return a }

fall('Bau-Commit seit Laufstart: ausliefern', { laeufe: gruen, bauCommits: '1' }, true, 1)
fall('kein Bau-Commit, public/ unverändert, Deploy grün: nichts', { laeufe: gruen }, false, 0)
const a1 = fall('kein Bau-Commit, aber ein fremder Commit auf public/ seit dem grünen Deploy: ausliefern', { laeufe: gruen, oeffentlich: '2' }, true, 1)
assert.ok(a1.aufrufe.some((x) => x.join(' ').includes('commits?path=public&since=2026-11-30T09%3A00%3A00Z')), 'Vergleich fragt die Commit-Liste mit Pfadfilter ab, nicht die Dateiliste')
assert.ok(!a1.aufrufe.some((x) => x.join(' ').includes('/compare/')), 'kein Dateilisten-Vergleich (30 je Seite, höchstens 300)')
fall('Bau-Commit-Abfrage scheitert: im Zweifel ausliefern', { laeufe: gruen, fehler: ['commits?since='] }, true, 1)
fall('Vergleich scheitert: im Zweifel ausliefern', { laeufe: gruen, fehler: ['commits?path=public'] }, true, 1)
assert.throws(() => stumm(() => runLauf({ ...env, GH_REPO: '' }, () => '')), /GH_REPO/)

// Der Betreff, nach dem der Schlussjob sucht, ist der, den der Bau committet.
const bau = readFileSync(new URL('../.github/workflows/bestand-bauen.yml', import.meta.url), 'utf8')
assert.ok(bau.includes(`commit-data.sh "${BAU_BETREFF}"`), 'BAU_BETREFF stimmt mit dem Commit-Schritt in bestand-bauen.yml überein')

console.log(`✓ deploy-anstossen: ${tabelle.length} Entscheidungsfälle, Vergleichsbasis, Neuversuche`)
