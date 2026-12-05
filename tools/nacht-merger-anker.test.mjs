/**
 * Test zu tools/nacht-merger-anker.mjs (Ankerprüfung gegen den Test-Merge, Basis+PR) und zu den neuen Weltfunktionen `nachziehen` und `ankerRot`
 * in tools/nacht-merger-welt.mjs. Ersatz-`gh` als Funktion; die Antworten sind die, die GitHub liefert (REST-Formen von `pulls`, `commits`, `contents`).
 */
import { echteWelt } from './nacht-merger-welt.mjs'
import { ankerRotAmTestMerge } from './nacht-merger-anker.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const BASIS = 'b'.repeat(40)
const TESTMERGE = 'c'.repeat(40)
const liste = (datei, suche) => JSON.stringify([{ name: 'm', datei, suche, ersetze: 'X' }])
const LISTEN = { 'tools/mutationen/x.json': liste('a.ts', 'zwei'), 'tools/mutationen/y.json': liste('a.ts', 'verschwunden'), 'tools/mutationen/z.json': liste('b.ts', 'drei') }
const DATEIEN = { 'a.ts': 'eins zwei\n', 'b.ts': 'drei vier\n' }
const kennung = (pfad) => `blob-${pfad.split('/').pop()}`

/** Ersatz-gh über den Test-Merge `o.merge` (Standard TESTMERGE) auf Elternteil `o.eltern` (Standard BASIS); `aufrufe` sammelt jeden Aufruf. */
function ghAttrappe(o = {}) {
  const aufrufe = []
  const M = o.sha ?? TESTMERGE
  const K = o.kopf ?? KOPF
  const R = o.ref ?? M // Stand, von dem Verzeichnis und Dateien kommen (bei der Überlagerung die Basis)
  const gh = (args) => {
    const s = args.join(' ')
    aufrufe.push(s)
    if (s === 'api repos/o/r/pulls/7') return JSON.stringify({ merge_commit_sha: o.merge === undefined ? M : o.merge, base: o.base === undefined ? { ref: 'zug' } : o.base })
    if (s === `api repos/o/r/commits/${M} --jq .parents[0].sha`) return `${o.eltern ?? BASIS}\n`
    if (s.startsWith('api repos/o/r/git/ref/heads/zug ')) return `${BASIS}\n`
    if (s.startsWith(`api repos/o/r/contents/tools/mutationen?ref=${R}`)) {
      // das Verzeichnis enthält auch Nicht-Listen (ein Unterordner, eine Markdown-Datei): sie dürfen nie als Liste gelesen werden
      const beiwerk = [{ type: 'dir', name: 'unter', path: 'tools/mutationen/unter', sha: 'blob-unter' }, { type: 'dir', name: 'ordner.json', path: 'tools/mutationen/ordner.json', sha: 'blob-ordner.json' }, { type: 'file', name: 'notiz.md', path: 'tools/mutationen/notiz.md', sha: 'blob-notiz.md' }]
      return JSON.stringify([...beiwerk, ...Object.keys(o.listen ?? LISTEN).map((pfad) => ({ type: 'file', name: pfad.split('/').pop(), path: pfad, sha: kennung(pfad) }))])
    }
    const blob = /^api repos\/o\/r\/git\/blobs\/(blob-\S+) /.exec(s)
    if (blob) return (o.listen ?? LISTEN)[`tools/mutationen/${blob[1].slice(5)}`]
    if (s === `api repos/o/r/compare/${K}...${BASIS}`) return JSON.stringify({ files: o.vergleich ?? [] })
    const vomKopf = new RegExp(`^api repos/o/r/contents/(\\S+)\\?ref=${K} `).exec(s)
    if (vomKopf) {
      const t = (o.dateienKopf ?? {})[vomKopf[1]]
      if (t === undefined) throw new Error(`HTTP 404: Not Found (${vomKopf[1]})`)
      return t
    }
    const datei = new RegExp(`^api repos/o/r/contents/(\\S+)\\?ref=${R} `).exec(s)
    if (datei) {
      if (o.datei500 === datei[1]) throw new Error('HTTP 500: Server Error')
      const text = (o.dateien ?? DATEIEN)[datei[1]]
      if (text === undefined) throw new Error(`HTTP 404: Not Found (${datei[1]})`)
      return text
    }
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  return { gh, aufrufe }
}
const pr = { nummer: 7, kopf: KOPF, pfade: ['a.ts'] }
const zaehle = (aufrufe, muster) => aufrufe.filter((a) => muster.test(a)).length

{
  const { gh, aufrufe } = ghAttrappe()
  const speicher = new Map()
  const r = ankerRotAmTestMerge(gh, 'o/r', pr, speicher)
  pruefe('Test-Merge: ein toter Anker (y.json) gegen Basis+PR, der lebende (x.json) und die unberührte Liste (z.json) bleiben still', r.unklar === null && r.fehler.length === 1 && r.fehler[0].includes('y.json') && r.fehler[0].includes('nicht gefunden'), JSON.stringify(r))
  pruefe('Test-Merge: gelesen wird am Test-Merge (commits/ und ref/heads/zug verglichen), a.ts einmal, b.ts nie (keine Liste mit Ziel b.ts im Diff nötig)', zaehle(aufrufe, /contents\/a\.ts\?ref=c{40}/) === 1 && zaehle(aufrufe, /contents\/b\.ts/) === 0, aufrufe)
  const vorher = zaehle(aufrufe, /git\/blobs\//)
  ankerRotAmTestMerge(gh, 'o/r', pr, speicher)
  pruefe('Speicher: die Listen werden je Lauf einmal gelesen (drei Blobs, zweite Prüfung liest keine neu)', vorher === 3 && zaehle(aufrufe, /git\/blobs\//) === 3, String(vorher))
}
// --- Test-Merge veraltet oder fehlt (Q8f): der Merger leitet Basis+PR selbst ab -------------------------------------------
const BEWEGT = { eltern: 'd'.repeat(40), ref: BASIS } // GitHub rechnet nach der Basisbewegung nicht neu: Elternteil alt, Basis neu
const TOT_ZWEI = { 'a.ts': 'eins drei\n' } // Kopf des PR: a.ts ohne „zwei“ und ohne „verschwunden“ -> x.json und y.json tot
{
  const { gh, aufrufe } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'neu1.md' }, { filename: 'neu2.md' }], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'c.md'] })
  pruefe('Basis bewegt, Test-Merge alt: wird geprüft (nicht „unklar“); a.ts vom PR-Kopf, b.ts von der Basis: zwei tote Anker (x.json, y.json), z.json still', r.unklar === null && r.fehler.length === 2 && r.fehler.some((f) => f.includes('x.json')) && r.fehler.some((f) => f.includes('y.json')) && !r.fehler.some((f) => f.includes('z.json')), JSON.stringify(r))
  pruefe('Überlagerung: a.ts nur vom PR-Kopf gelesen (nie vom veralteten Test-Merge), Vergleich Basis gegen Kopf einmal', zaehle(aufrufe, /contents\/a\.ts\?ref=a1b2c3d4/) === 1 && zaehle(aufrufe, /contents\/a\.ts\?ref=[bc]/) === 0 && zaehle(aufrufe, /\/compare\//) === 1, aufrufe)
}
{
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'neu1.md' }, { filename: 'neu2.md' }], dateienKopf: { 'a.ts': 'eins zwei verschwunden\n' } })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'c.md'] })
  pruefe('Basis bewegt, Test-Merge alt, PR-Kopf hält beide Anker (zwei Wörter): sauber, kein „unklar“', r.unklar === null && r.fehler.length === 0, JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ merge: null, ref: BASIS, vergleich: [], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Test-Merge fehlt (merge_commit_sha null): Überlagerung statt „unklar“, zwei tote Anker', r.unklar === null && r.fehler.length === 2, JSON.stringify(r))
}
{
  // Basis und PR ändern beide eine Datei, die für die Anker zählt (Ziel von Listen; eine Liste selbst): kein Merge-Stand ableitbar
  const ziel = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'a.ts' }, { filename: 'neu1.md' }], dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('Gemeinsame Zieldatei (a.ts) in Basis und PR: unklar mit Dateiname, nichts gemeldet', typeof ziel.unklar === 'string' && ziel.unklar.includes('a.ts') && ziel.fehler.length === 0, JSON.stringify(ziel))
  const umbenannt = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'a2.ts', previous_filename: 'a.ts' }], dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('Basis hat a.ts umbenannt (Ursprungsname zählt): unklar', typeof umbenannt.unklar === 'string' && umbenannt.unklar.includes('a.ts'))
  const liste = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'tools/mutationen/y.json' }], dateienKopf: { 'tools/mutationen/y.json': LISTEN['tools/mutationen/y.json'] } }).gh, 'o/r', { ...pr, pfade: ['tools/mutationen/y.json'] })
  pruefe('Gemeinsame Mutationsliste (y.json) in Basis und PR: unklar', typeof liste.unklar === 'string' && liste.unklar.includes('y.json'))
}
{
  // gemeinsame Datei, die keine Liste nennt (zwei Markdown-Dateien): zählt nicht, der Merge-Stand ist ableitbar
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'docs/eins.md' }, { filename: 'docs/zwei.md' }], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'docs/eins.md', 'docs/zwei.md'] })
  pruefe('Gemeinsame Dateien ohne Bezug zu Listen (docs/eins.md, docs/zwei.md): kein „unklar“, die zwei toten Anker kommen', r.unklar === null && r.fehler.length === 2, JSON.stringify(r))
}
{
  const viele = Array.from({ length: 300 }, (_, i) => ({ filename: `f${i}.md` }))
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  const knapp = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele.slice(1), dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('Vergleich mit 300 Dateien kann abgeschnitten sein: unklar; mit 299 wird geprüft', typeof r.unklar === 'string' && r.fehler.length === 0 && knapp.unklar === null && knapp.fehler.length === 2, JSON.stringify([r.unklar, knapp.unklar]))
}
{
  // Der PR löscht eine Liste der Basis (y.json: 404 am Kopf) und legt eine neue mit totem Anker an: nur die neue wird gemeldet
  const neu = liste('a.ts', 'fehlt-ganz')
  const { gh } = ghAttrappe({ ...BEWEGT, dateienKopf: { 'a.ts': 'eins zwei\n', 'tools/mutationen/neu.json': neu } })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'tools/mutationen/y.json', 'tools/mutationen/neu.json'] })
  pruefe('Überlagerung: gelöschte Liste (y.json) schweigt, neue Liste (neu.json) mit totem Anker wird gefunden, x.json lebt', r.unklar === null && r.fehler.length === 1 && r.fehler[0].includes('neu.json'), JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [], dateienKopf: {} })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Überlagerung: Datei am PR-Kopf gelöscht (404): die Listen mit Ziel melden „fehlt“ (zwei)', r.fehler.length === 2 && r.fehler.every((f) => f.includes('a.ts fehlt')), JSON.stringify(r))
}
{
  const { gh, aufrufe } = ghAttrappe({ base: null })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Antwort ohne Basisnamen: unklar, es wird weder die Basis noch eine Datei gelesen', typeof r.unklar === 'string' && zaehle(aufrufe, /git\/ref|contents|blobs/) === 0, JSON.stringify(r))
}
{
  // Zwei Test-Merges (zwei PR) teilen den Speicher des Laufs: gleiche Datei, anderer Test-Merge, anderer Inhalt -> anderer Befund
  const speicher = new Map()
  const alt = ghAttrappe({ sha: TESTMERGE, dateien: { 'a.ts': 'eins zwei\n', 'b.ts': 'drei\n' } })
  const neu = ghAttrappe({ sha: 'e'.repeat(40), dateien: { 'a.ts': 'eins zwei verschwunden\n', 'b.ts': 'drei\n' } })
  const ersterBefund = ankerRotAmTestMerge(alt.gh, 'o/r', pr, speicher).fehler.length
  const zweiterBefund = ankerRotAmTestMerge(neu.gh, 'o/r', pr, speicher).fehler.length
  pruefe('Speicher: Dateien gelten je Test-Merge (alt 1 toter Anker in y.json, neu 0, weil a.ts dort das Wort enthält)', ersterBefund === 1 && zweiterBefund === 0, `${ersterBefund} ${zweiterBefund}`)
}
{
  const { gh } = ghAttrappe({ dateien: { 'b.ts': 'drei vier\n' } })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Datei am Test-Merge gelöscht (404): die Listen mit Ziel melden „fehlt“', r.fehler.length === 2 && r.fehler.every((f) => f.includes('a.ts fehlt')), JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ datei500: 'a.ts' })
  let msg = ''
  try {
    ankerRotAmTestMerge(gh, 'o/r', pr)
  } catch (e) {
    msg = e.message
  }
  pruefe('anderer Lesefehler als 404 wird weitergereicht (nie als „Datei fehlt“ gelesen)', msg === 'HTTP 500: Server Error', msg)
}
{
  const nur = { 'tools/mutationen/y.json': LISTEN['tools/mutationen/y.json'] }
  const { gh } = ghAttrappe({ listen: nur })
  const r = ankerRotAmTestMerge(gh, 'o/r', { nummer: 7, pfade: ['tools/mutationen/y.json'] })
  pruefe('Liste im Diff des PR: wird geprüft, auch ohne dass ihre Zieldatei im Diff steht', r.fehler.length === 1 && r.fehler[0].includes('y.json'), JSON.stringify(r))
}

{
  // Zwei PR mit derselben Datei a.ts, aber verschiedenem Kopf, teilen den Speicher des Laufs: jeder sieht seinen eigenen Inhalt
  const KOPF2 = '9'.repeat(40)
  const speicher = new Map()
  const eins = ghAttrappe({ ...BEWEGT, dateienKopf: TOT_ZWEI })
  const zwei = ghAttrappe({ ...BEWEGT, kopf: KOPF2, dateienKopf: { 'a.ts': 'eins zwei verschwunden\n' } })
  const a = ankerRotAmTestMerge(eins.gh, 'o/r', pr, speicher).fehler.length
  const b = ankerRotAmTestMerge(zwei.gh, 'o/r', { ...pr, kopf: KOPF2 }, speicher).fehler.length
  pruefe('Überlagerung: Speicher gilt je PR-Kopf (PR 1 zwei tote Anker, PR 2 mit anderem Kopf keiner)', a === 2 && b === 0, `${a} ${b}`)
}

// --- echteWelt: nachziehen und ankerRot ---------------------------------------------------------------------------------
{
  const aufrufe = []
  const gh = (args) => {
    const s = args.join(' ')
    aufrufe.push(s)
    if (s === `api -X PUT repos/{owner}/{repo}/pulls/7/update-branch -f expected_head_sha=${KOPF}`) return ''
    if (s === 'api repos/{owner}/{repo}/pulls/7 --jq .head.sha') return `${NEU}\n`
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  pruefe('echteWelt.nachziehen: PUT update-branch mit dem erwarteten Kopf, Rückgabe ist der neue Kopf', w.nachziehen(7, KOPF) === NEU && aufrufe.length === 2, aufrufe.join(' | '))
}
{
  // GitHub braucht einen Moment: der Kopf ist beim ersten Lesen noch der alte, die Welt wartet (echter `schlafe`) und liest erneut
  const koepfe = [KOPF, NEU]
  const gh = (args) => {
    const s = args.join(' ')
    if (s.startsWith('api -X PUT')) return ''
    if (s === 'api repos/{owner}/{repo}/pulls/7 --jq .head.sha') return `${koepfe.shift()}\n`
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const neu = w.nachziehen(7, KOPF)
  pruefe('echteWelt.nachziehen: alter Kopf beim ersten Lesen: die Welt wartet (echter Schlaf) und liefert danach den neuen Kopf', neu === NEU && koepfe.length === 0, String(neu))
}
{
  const gh = () => {
    throw new Error('HTTP 422: merge conflict between base and head')
  }
  const meldungen = []
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: (t) => meldungen.push(t), zugAktiv: () => true })
  pruefe('echteWelt.nachziehen: 4xx-Abweisung: null und eine Zeile im Protokoll', w.nachziehen(7, KOPF) === null && meldungen.length === 1 && meldungen[0].includes('update-branch abgewiesen'), meldungen.join('|'))
}
{
  const { gh, aufrufe } = ghAttrappe()
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const r1 = w.ankerRot(pr)
  const r2 = w.ankerRot(pr)
  pruefe('echteWelt.ankerRot: Befund wie das Modul, der Blob-Speicher gilt für die ganze Welt (Lauf)', r1.fehler.length === 1 && r2.fehler.length === 1 && zaehle(aufrufe, /git\/blobs\//) === 3, aufrufe.join(' | '))
}

if (fehler > 0) {
  console.error(`nacht-merger-anker.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-anker.test: ${anzahl} Fälle grün (Ankerprüfung am Test-Merge, Nachzug und Anker in der echten Welt)`)
