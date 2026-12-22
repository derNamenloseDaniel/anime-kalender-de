/**
 * Test zu den reinen Teilen des Tors „zug + PR“: Verweise und Graph (`abhaengigkeits-graph.mjs`), Auswahl und Planung (`zug-tests-wahl.mjs`), der Läufer mit Frist
 * (`zug-tests-lauf.mjs`, Uhr und Start eingespeist) und die beiden Aufrufer (`nacht-merger-zugtests.mjs` im Lauf des Mergers, `pr-nachrechnen.mjs`).
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { abhaengige, istPruefung, istQuelle, rueckwaerts, verweise } from './abhaengigkeits-graph.mjs'
import { JOB_MS, zugTestsFall } from './nacht-merger-zugtests.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
import { ZUG_ABSTAND_JQ } from './pr-nachrechnen-zug.mjs'
import { main as nachrechnenMain } from './pr-nachrechnen.mjs'
import { auszug, fahre } from './zug-tests-lauf.mjs'
import { GEGENPROBE_MS, HOECHSTENS_MS, TESTS_FRIST_MS } from './zug-tests.mjs'
import { betroffene, planen, pruefungen } from './zug-tests-wahl.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(true)

let fehler = 0
let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`✗ ${name}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`)
}

// --- Verweise --------------------------------------------------------------------------------------------------------------------------------
const DA = new Set(['shared/a.ts', 'shared/b.ts', 'shared/typ.ts', 'web/src/lib/w.tsx', 'web/src/kasten/index.tsx', 'tools/h.mjs', 'tools/lib.sh', 'tools/start.sh', 'tools/x.test.mjs', 'tools/c.cjs', 'pipeline/lib/p.ts', 'pipeline/check-p.ts', 'tools/liste.txt'])
const von = (pfad, text) => [...verweise(pfad, text, (p) => DA.has(p))].sort()
gleich('Import, Export, dynamisch, require, URL', von('tools/n.ts', "import { a } from '../shared/a.ts'\nexport * from '../shared/b.ts'\nawait import('./h.mjs')\nrequire('./c.cjs')\nnew URL('./liste.txt', import.meta.url)\n"), ['shared/a.ts', 'shared/b.ts', 'tools/c.cjs', 'tools/h.mjs', 'tools/liste.txt'])
gleich('Alias @shared und @/, Ordner-Index, fehlende Endung, .js meint .ts', von('web/src/n.tsx', "import a from '@shared/a'\nimport { w } from '@/lib/w.tsx'\nimport k from './kasten'\nimport b from '../../shared/b.js'\n"), ['shared/a.ts', 'shared/b.ts', 'web/src/kasten/index.tsx', 'web/src/lib/w.tsx'])
gleich('mehrzeiliger Import; ein Glob in einem String verschluckt ihn nicht', von('tools/n.ts', "const g = 'web/**/*.ts'\nimport {\n  a,\n} from '../shared/a.ts'\n/* Ende */\n"), ['shared/a.ts'])
gleich('reine Typ-Importe zählen nicht, der Import dahinter schon', von('tools/n.ts', "import type { T } from '../shared/typ.ts'\nexport type { U } from '../shared/typ.ts'\nimport { a } from '../shared/a.ts'\n"), ['shared/a.ts'])
gleich('gemischter Import mit type-Glied zählt', von('tools/n.ts', "import { type T, x } from '../shared/typ.ts'\n"), ['shared/typ.ts'])
gleich('Pakete, unbekannte Ziele und die Datei selbst zählen nicht', von('tools/h.mjs', "import fs from 'node:fs'\nimport ts from 'typescript'\nimport './weg.mjs'\nimport './h.mjs'\n"), [])
const PFADTEXT = "// siehe tools/c.cjs\n * auch pipeline/lib/p.ts\nconst k = ['h.mjs', 'tools/start.sh'] // und tools/lib.sh\n"
gleich('Prüfdatei: Repo-Pfad und Nachbarname zählen, Kommentare nicht', von('tools/x.test.mjs', PFADTEXT), ['tools/h.mjs', 'tools/start.sh'])
gleich('Modul: Pfade im Text zählen nicht', von('tools/n.mjs', PFADTEXT), [])
gleich('Shell: Aufruf und BASH_SOURCE', von('tools/start.sh', '# tools/c.cjs\nnode tools/h.mjs x\nsource $(dirname "${BASH_SOURCE[0]}")/lib.sh\n'), ['tools/h.mjs', 'tools/lib.sh'])
gleich('Prüfdateien dem Namen nach', ['tools/a.test.ts', '.claude/hooks/a-test.mjs', 'pipeline/check-a.ts', 'tools/attest.mjs', 'pipeline/lib/a.ts'].map(istPruefung), [true, true, true, false, false])
gleich('Quellen', ['a.ts', 'a.tsx', 'a.mjs', 'a.cjs', 'a.sh', 'a.json', 'a.md'].map(istQuelle), [true, true, true, true, true, false, false])

// --- Graph -----------------------------------------------------------------------------------------------------------------------------------
const TEXTE = new Map([
  ['shared/a.ts', "import { b } from './b.ts'\n"],
  ['shared/b.ts', "import { a } from './a.ts'\n"],
  ['pipeline/lib/p.ts', "import { a } from '../../shared/a.ts'\n"],
  ['pipeline/check-p.ts', "import { p } from './lib/p.ts'\n"],
  ['tools/x.test.mjs', "import { b } from '../shared/b.ts'\n"],
  ['tools/liste.txt', "import '../shared/a.ts'\n"],
])
const ZURUECK = rueckwaerts(TEXTE, DA)
gleich('Abstände über einen Kreis, Blätter ohne eigenen Text', [...abhaengige(ZURUECK, ['shared/b.ts'])].sort(), [['pipeline/check-p.ts', 3], ['pipeline/lib/p.ts', 2], ['shared/a.ts', 1], ['shared/b.ts', 0], ['tools/x.test.mjs', 1]])
gleich('unbekannte Datei: nur sie selbst', [...abhaengige(ZURUECK, ['docs/x.md'])], [['docs/x.md', 0]])

// --- Prüfungen der Kette und Auswahl --------------------------------------------------------------------------------------------------------
const STAND = new Map([
  ['tools/check-logic-liste.txt', '# Kopf\npipeline/check-p.ts\npipeline/check-nacht.ts\npipeline/check-weg.ts\n'],
  ['tools/pruefung-ort.json', JSON.stringify({ logik: { 'pipeline/check-nacht.ts': { ort: 'nachts' } }, tests: { 'tools/nacht.test.mjs': { ort: 'nachts' } } })],
  ['tools/pruef-dauern.json', JSON.stringify({ logik: { 'pipeline/check-p.ts': 5 }, tests: { 'x.test.mjs': 7, '../.claude/hooks/a-test.mjs': 9 } })],
  ['package.json', JSON.stringify({ scripts: { 'check:worker-schritte': 'tsc -p w && tsx tools/worker-a.test.ts &&tsx tools/worker-b.test.ts && node tools/y.test.mjs' } })],
  ...['pipeline/check-p.ts', 'pipeline/check-nacht.ts', 'pipeline/check-einzeln.ts', 'tools/x.test.mjs', 'tools/nacht.test.mjs', 'tools/unter/z.test.mjs', '.claude/hooks/a-test.mjs', 'tools/worker-a.test.ts', 'tools/worker-b.test.ts'].map((p) => [p, '']),
])
gleich('Prüfungen: Liste, Tests, Hooks, Worker; ohne Nacht, Gelöschtes und Ungelistetes', pruefungen(STAND).map((p) => [p.pfad, p.tsx, p.dauer]).sort(), [
  ['.claude/hooks/a-test.mjs', false, 9],
  ['pipeline/check-p.ts', true, 5],
  ['tools/worker-a.test.ts', true, 0.8],
  ['tools/worker-b.test.ts', true, 0.8],
  ['tools/x.test.mjs', false, 7],
])
gleich('Prüfungen: ohne Listen keine', pruefungen(new Map()), [])
const P = (pfad, dauer = 1) => ({ pfad, tsx: true, dauer })
const GRAPH = new Map([['pr.ts', ['nah', 'fern1', 'nurpr']], ['zug.ts', ['nah', 'fern1', 'nurzug']], ['fern1', ['fern', 'fern-kurz']]])
gleich('betroffen ist nur, was an beiden Seiten hängt; nahe zuerst, dann kurze', betroffene([P('fern', 3), P('nurpr'), P('fern-kurz'), P('nurzug'), P('nah', 9)], GRAPH, ['pr.ts'], ['zug.ts']).map((p) => [p.pfad, p.abstand]), [['nah', 2], ['fern-kurz', 4], ['fern', 4]])
const namen = ({ plan, rest }) => [plan.map((p) => p.pfad), rest.map((p) => p.pfad)]
gleich('planen: 100 s mal 2 Plätze, 85 % davon; zu lange fällt heraus, kürzere rücken nach', namen(planen([P('a', 85), P('b', 86), P('c', 84), P('d', 2), P('e', 1)], 100, 2)), [['a', 'c', 'e'], ['b', 'd']])
gleich('planen: länger als die Frist eines Platzes passt nie, auch wenn die Summe reicht', namen(planen([P('a', 86)], 100, 2)), [[], ['a']])
gleich('planen: genau voll passt', namen(planen([P('a', 85), P('b', 85)], 100, 2)), [['a', 'b'], []])

// --- Läufer mit gemeinsamer Frist --------------------------------------------------------------------------------------------------------------
{
  let uhr = 0
  const gestartet = []
  const starte = async (auftrag, frist) => {
    const pfad = auftrag.args.at(-1)
    gestartet.push([pfad, frist])
    uhr += { lang: 6000, rot: 1000, kurz: 3500 }[pfad] ?? 0
    return { status: pfad === 'lang' ? 0 : 1, teile: [[2, `${pfad}\n`]] }
  }
  const liste = ['nie', 'kurz', 'rot', 'lang'].map((pfad, i) => ({ pfad, tsx: false, dauer: i + 1 }))
  const e = await fahre({ baum: '/b', fristMs: 10_000, pruefungen: liste }, { env: {}, plaetze: 1, starte, jetzt: () => uhr })
  gleich('Läufer: längste zuerst, jede bekommt nur die Restzeit, ohne Rest startet keine', gestartet, [['lang', 10], ['rot', 4], ['kurz', 3]])
  gleich('Läufer: von der Frist beendet oder nie gestartet ist „zeit“, nicht rot; Reihenfolge wie bestellt', e, [{ pfad: 'nie', stand: 'zeit', ende: [] }, { pfad: 'kurz', stand: 'zeit', ende: ['kurz'] }, { pfad: 'rot', stand: 'rot', ende: ['rot'] }, { pfad: 'lang', stand: 'gruen', ende: [] }])
}
gleich('Auszug: Fehlerzeile zuerst, dann der Schluss', auszug([[2, `AssertionError [ERR_ASSERTION]: verschiedene Tage\n${Array.from({ length: 9 }, (_, i) => `z${i}`).join('\n')}\n`]]), ['AssertionError [ERR_ASSERTION]: verschiedene Tage', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'])
gleich('Auszug: steht sie schon im Schluss, nicht doppelt', auszug([[1, '✗ Fall a\n1 von 2 rot\n']]), ['✗ Fall a', '1 von 2 rot'])

// --- Nacht-Merger ------------------------------------------------------------------------------------------------------------------------------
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
  gleich('Merger: eine Millisekunde später: unentschieden, nächster Lauf', [spaet.tor.unentschieden, spaet.gefragt], [true, []])
  gleich('Zeiten: Job 19 min, Tor höchstens 340 s, darin beide Gegenproben und 120 s Pakete', [JOB_MS, HOECHSTENS_MS, HOECHSTENS_MS >= TESTS_FRIST_MS + 2 * GEGENPROBE_MS + 120_000], [1_140_000, 340_000, true])
}
const KOPF = 'a'.repeat(40)
const BASIS = 'e'.repeat(40)
{
  // Ohne eingespeistes Tor nimmt die echte Welt das echte: git scheitert hier, das Urteil ist darum „nachziehen“ statt eines stillen „frei“
  const gh = (args) => (args[1].includes('/compare/zug...') ? `2\n${BASIS}\n1\na.ts` : '1\nb.ts')
  const welt = echteWelt({ gh, git: () => { throw new Error('kein git') }, repo: 'o/r', zeileAus: () => {} })
  gleich('echteWelt: das Tor ist verdrahtet', welt.zugTests({ kopf: KOPF, fremd: false }), { art: 'nachziehen', grund: 'Prüfungen auf zug + PR nicht messbar (geänderte Dateien unlesbar)', zeilen: [] })
  gleich('echteWelt: ein Fork wird als solcher gemeldet', welt.zugTests({ kopf: KOPF, fremd: true }).grund, 'Zweig aus einem Fork: sein Code läuft hier nicht')
}

// --- Handweg: pr-nachrechnen ------------------------------------------------------------------------------------------------------------------
const PR = { number: 7, state: 'OPEN', mergeable: 'MERGEABLE', headRefOid: KOPF, headRefName: 'fix/x', baseRefName: 'zug', isDraft: false, labels: [], author: { login: 'x' }, isCrossRepository: false, commits: [], statusCheckRollup: [{ __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', startedAt: '2026-12-05T09:00:00Z', completedAt: '2026-12-05T09:30:00Z' }], comments: [{ author: { login: 'github-actions' }, body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**`, createdAt: '2026-12-05T10:00:00Z' }] }
const antwort = (pr) => (args) => {
  const j = args.join(' ')
  if (j.startsWith('pr view 7')) return JSON.stringify(pr)
  if (j.startsWith('pr list')) return '[]'
  if (j.includes('/compare/zug...')) return `2\n${BASIS}\n1\na.ts`
  if (j.includes('/compare/')) return '1\nb.ts'
  if (j.includes('/commits/')) return '2026-12-05T08:00:00Z'
  throw new Error(`unbekannt: ${j}`)
}
const ohneGit = () => { throw new Error('kein git') }
{
  const rechne = (u, pr = PR) => {
    const zeilen = []
    const gefragt = []
    const exit = nachrechnenMain(['7'], antwort(pr), (t) => zeilen.push(t), true, ohneGit, u === undefined ? undefined : (kopf, o) => (gefragt.push([kopf, o.fremd]), u))
    return { exit, zeilen, gefragt }
  }
  const rot = rechne({ art: 'rot', grund: 'rot: tools/a.test.ts', zeilen: ['1 von 2'] })
  gleich('nachrechnen: rot -> Exit 10, Prüfung genannt, kein „frei“', [rot.exit, rot.zeilen], [10, ['PR 7: ZUG-TESTS: 1 von 2', 'PR 7: ZUG-TESTS ROT, nicht mergen: rot: tools/a.test.ts']])
  gleich('nachrechnen: das Tor bekommt Kopf und Herkunft', [rot.gefragt, rechne({ art: 'frei', zeilen: [] }, { ...PR, isCrossRepository: undefined }).gefragt], [[[KOPF, false]], [[KOPF, true]]])
  const nach = rechne({ art: 'nachziehen', grund: 'Frist', zeilen: [] })
  gleich('nachrechnen: nicht messbar -> Exit 6', [nach.exit, nach.zeilen], [6, ['PR 7: ZUG-TESTS, erst zug nachziehen: Frist']])
  const frei = rechne({ art: 'frei', zeilen: ['2 von 2'] })
  gleich('nachrechnen: frei -> Exit 0 mit beiden Zeilen', [frei.exit, frei.zeilen.length, frei.zeilen[0], frei.zeilen[1].includes('; frei (')], [0, 2, 'PR 7: ZUG-TESTS: 2 von 2', true])
  gleich('nachrechnen ohne Tor (Nacht-Merger) -> Exit 0', rechne(undefined).exit, 0)
  const rotKette = rechne({ art: 'rot', grund: 'x', zeilen: [] }, { ...PR, statusCheckRollup: [{ ...PR.statusCheckRollup[0], conclusion: 'FAILURE' }] })
  gleich('nachrechnen: ist schon die Kette rot, laufen keine Prüfungen', [rotKette.exit, rotKette.gefragt], [5, []])
}
{
  // Die Befehlszeile bindet das Tor ein: außerhalb eines Repos scheitert git, ohne Tor wäre es Exit 0
  const ordner = mkdtempSync(join(tmpdir(), 'zug-tests-wahl-'))
  const tools = dirname(fileURLToPath(import.meta.url))
  const felder = 'number,state,mergeable,headRefOid,headRefName,comments,commits,baseRefName,isDraft,statusCheckRollup,labels,author,isCrossRepository'
  const REPO = 'repos/{owner}/{repo}'
  const daten = {
    [`pr view 7 --json ${felder}`]: { aus: JSON.stringify(PR) },
    'pr list --state open --limit 200 --json number,title,body': { aus: '[]' },
    [`api ${REPO}/commits/${KOPF} --jq .commit.committer.date`]: { aus: '2026-12-05T08:00:00Z' },
    [`api ${REPO}/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`]: { aus: `2\n${BASIS}\n1\na.ts` },
    [`api ${REPO}/compare/${BASIS}...zug --jq (.files | length), (.files[] | .filename, (.previous_filename // empty))`]: { aus: '1\nb.ts' },
  }
  const env = { ...process.env, ATTRAPPE_DATEN: join(ordner, 'daten.json'), ATTRAPPE_LOG: join(ordner, 'log'), GIT_CEILING_DIRECTORIES: tmpdir() }
  writeFileSync(env.ATTRAPPE_DATEN, JSON.stringify(daten))
  writeFileSync(env.ATTRAPPE_LOG, '')
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(tools, 'pr-nachrechnen-mock.mjs')).href, join(tools, 'pr-nachrechnen.mjs'), '7'], { cwd: ordner, encoding: 'utf8', timeout: 60_000, windowsHide: true, env })
  gleich('Prozess pr-nachrechnen: das Tor läuft (Exit 6 mit Grund)', [r.status, r.stdout.trim(), readFileSync(env.ATTRAPPE_LOG, 'utf8').split('\n').length > 5], [6, 'PR 7: ZUG-TESTS, erst zug nachziehen: Prüfungen auf zug + PR nicht messbar (geänderte Dateien unlesbar)', true])
  rmSync(ordner, { recursive: true, force: true })
}

if (fehler > 0) {
  console.error(`zug-tests-wahl.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`zug-tests-wahl.test: ${anzahl} Fälle grün`)
