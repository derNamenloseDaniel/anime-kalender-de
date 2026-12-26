/** Test zu `nacht-merger-zugtests.mjs`: was der Nacht-Merger aus dem Urteil über „zug + PR“ macht, und dass die echte Welt das echte Tor bindet. */
import assert from 'node:assert/strict'
import { JOB_MS, zugTestsFall } from './nacht-merger-zugtests.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'
import { GEGENPROBE_MS, HOECHSTENS_MS, TESTS_FRIST_MS } from './zug-tests.mjs'

schalterFest(true)

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

{
  const fall = (u, { zeit = 0, hinter = 2 } = {}) => {
    const zeilen = []
    const gefragt = []
    const welt = { jetzt: () => 1000 + zeit, zeile: (t) => zeilen.push(t), zugTests: (p) => (gefragt.push(p.nummer), u) }
    return { tor: zugTestsFall(welt, { nummer: 7, basis: 'zug', hinterZug: hinter }, { start: 1000 }), zeilen, gefragt }
  }
  gleich('Merger: frei, Protokollzeile je PR', fall({ art: 'frei', zeilen: ['3 von 3'] }), { tor: null, zeilen: ['ZUG-TESTS #7: 3 von 3'], gefragt: [7] })
  gleich('Merger: rot sperrt, nennt die Prüfung und zieht zug nach', fall({ art: 'rot', grund: 'rot: tools/a.test.ts', zeilen: [] }), { tor: { grund: 'ZUG-TESTS ROT: rot: tools/a.test.ts', hinterZug: true }, zeilen: ['NICHT GEMERGT #7: ZUG-TESTS ROT: rot: tools/a.test.ts'], gefragt: [7] })
  gleich('Merger: nicht messbar zieht nach', fall({ art: 'nachziehen', grund: 'Frist', zeilen: [] }).tor, { grund: 'ZUG-TESTS: Frist, zug nachziehen', hinterZug: true })
  gleich('Merger: Kopf enthält die Spitze: keine Frage, auch spät im Lauf', fall({ art: 'rot', zeilen: [] }, { hinter: 0, zeit: JOB_MS }), { tor: null, zeilen: [], gefragt: [] })
  const grenze = JOB_MS - HOECHSTENS_MS
  gleich('Merger: reicht die Zeit gerade noch, wird gefragt', fall({ art: 'frei', zeilen: [] }, { zeit: grenze }).gefragt, [7])
  const spaet = fall({ art: 'frei', zeilen: [] }, { zeit: grenze + 1 })
  gleich('Merger: eine Millisekunde später: unentschieden, nächster Lauf', [spaet.tor, spaet.gefragt], [{ grund: 'Zeit bis zum Job-Ende reicht nicht für die Prüfungen auf zug + PR, kommt im nächsten Lauf dran', unentschieden: true }, []])
  gleich('Zeiten: Job 19 min, Tor höchstens 510 s, darin beide Gegenproben, 120 s Pakete und zwei Stände je 30 s', [JOB_MS, HOECHSTENS_MS, HOECHSTENS_MS >= TESTS_FRIST_MS + 2 * GEGENPROBE_MS + 180_000], [1_140_000, 510_000, true])
}
const KOPF = 'a'.repeat(40)
const BASIS = 'e'.repeat(40)
{
  // Ohne eingespeistes Tor nimmt die echte Welt das echte: git scheitert hier, das Urteil ist darum „nachziehen“ statt eines stillen „frei“
  const pfade = []
  const gitAufrufe = []
  const gh = (args) => (pfade.push(args[1]), args[1].includes('/compare/zug...') ? `2\n${BASIS}\n1\na.ts` : '1\nb.ts')
  const welt = echteWelt({ gh, git: (args) => { gitAufrufe.push(args[0]); throw new Error('kein git') }, repo: 'o/r', zeileAus: () => {} })
  gleich('echteWelt: das Tor ist verdrahtet', welt.zugTests({ kopf: KOPF, fremd: false }), { art: 'nachziehen', grund: 'Prüfungen auf zug + PR nicht messbar (geänderte Dateien unlesbar)', zeilen: [] })
  gleich('echteWelt: das Tor nutzt das git und das Repo der Welt', [pfade[0], gitAufrufe.length > 0], [`repos/o/r/compare/zug...${KOPF}`, true])
  gleich('echteWelt: ein Fork wird als solcher gemeldet', welt.zugTests({ kopf: KOPF, fremd: true }).grund, 'Zweig aus einem Fork: sein Code läuft hier nicht')
}

console.log(`nacht-merger-zugtests.test: ${anzahl} Fälle grün`)
