/**
 * Tests für tools/mutationsanker-basis.mjs: mehrdeutige Anker gegen die PR-Basis. Die Prozessfälle fahren die echte Kommandozeile in Wegwerf-Repos,
 * mit den zwei Lagen vom 01.01.2027: #8813 (zweimal dieselbe Checkout-Zeile, Anker auf die zweite gezogen) und #8825 (drei Zeilen eingefügt, Anker blieben stehen).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisRef, listeAbweichungen, setzeAbweichungen } from './mutationsanker-basis.mjs'
import { hunksZwischen } from './mutationsanker-bezug.mjs'

const CLI = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
const fehler = []
const pruefe = (name, ok, mehr = '') => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${mehr ? `\n      ${mehr.slice(0, 900)}` : ''}`)
}
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const quelle = (...zeilen) => `${zeilen.join('\n')}\n`
const liste = (...mutanten) => `[\n${mutanten.map(([name, suche, zeile, datei = 'q.ts']) => ` ${JSON.stringify({ name, datei, suche, ersetze: 'X', zeile })}`).join(',\n')}\n]\n`

// ---- Vergleich ohne git-Repo: Basis und heutiger Stand als Attrappen.
const LISTE = 'tools/mutationen/l.json'
function stand(alt, neu, textBasis) {
  return { lies: (d) => neu[d] ?? null, liesBasis: (d) => alt[d] ?? null, hunks: (_, a, b) => hunksZwischen(a, b), textBasis }
}
const funde = (alt, neu, listeAlt, listeNeu, nur = null) => listeAbweichungen(listeNeu, stand({ 'q.ts': alt, 'r.ts': alt }, { 'q.ts': neu, 'r.ts': neu }, listeAlt), nur)
const kurz = (f) => f.map((e) => [e.name, e.ist, e.soll])

const ALT = quelle('a', '  dep', 'b', '  dep', 'c')
const NEU = quelle('neu1', 'neu2', 'a', '  dep', 'b', '  dep', 'c')
const L_ALT = liste(['erster', '  dep\n', 2])
pruefe('Anker auf die zweite Fundstelle gezogen: gemeldet mit Soll', gleich(kurz(funde(ALT, NEU, L_ALT, liste(['erster', '  dep\n', 6]))), [['erster', 6, 4]]))
pruefe('Anker auf der abgebildeten Fundstelle: kein Befund', gleich(funde(ALT, NEU, L_ALT, liste(['erster', '  dep\n', 4])), []))
pruefe('unveränderter Eintrag, dessen alte Nummer die andere Fundstelle trifft: gemeldet', gleich(kurz(funde(ALT, NEU, liste(['zweiter', '  dep\n', 4]), liste(['zweiter', '  dep\n', 4]))), [['zweiter', 4, 6]]))
pruefe('zweiter Mutant mit neuem Namen auf der anderen Fundstelle: gewollt, kein Befund', gleich(funde(ALT, NEU, L_ALT, liste(['erster', '  dep\n', 4], ['auch der zweite', '  dep\n', 6])), []))
pruefe('Suchtext auf nur einer Zeile: die Nummer ist ein Hinweis, kein Befund', gleich(funde(ALT, NEU, liste(['u', 'b', 3]), liste(['u', 'b', 3])), []))
pruefe('Quelle und Liste unverändert: kein Befund', gleich(funde(ALT, ALT, L_ALT, L_ALT), []))
pruefe('Liste geändert, Quelle unverändert: der PR berichtigt womöglich einen alten Anker, kein Befund', gleich(funde(ALT, ALT, L_ALT, liste(['erster', '  dep\n', 4])), []))
pruefe('neue Liste (an der Basis keine): nichts zu vergleichen', gleich(funde(ALT, NEU, null, liste(['erster', '  dep\n', 6])), []))
const zweiDateien = liste(['q', '  dep\n', 6], ['r', '  dep\n', 6, 'r.ts'])
pruefe('--ankern <datei> beschränkt auf diese Datei', gleich(kurz(funde(ALT, NEU, liste(['q', '  dep\n', 2], ['r', '  dep\n', 2, 'r.ts']), zweiDateien, 'r.ts')), [['r', 6, 4]]))
pruefe('Zeilenzahl im Namen gehört nicht zum Wiedererkennen', gleich(kurz(funde(ALT, NEU, liste(['q.ts:2 weg', '  dep\n', 2]), liste(['q.ts:6 weg', '  dep\n', 6]))), [['q.ts:6 weg', 6, 4]]))
// Zwei gleich benannte Mutanten auf zwei Fundstellen: paarweise der Reihe nach, der richtige bleibt.
const PAAR = liste(['p', '  dep\n', 2], ['p', '  dep\n', 4])
pruefe('gleich benannte Mutanten: nur der falsche bekommt ein Soll', gleich(kurz(funde(ALT, NEU, PAAR, liste(['p', '  dep\n', 4], ['p', '  dep\n', 4]))), [['p', 4, 6]]))
pruefe('gleich benannte Mutanten richtig, in anderer Reihenfolge: kein Befund', gleich(funde(ALT, NEU, PAAR, liste(['p', '  dep\n', 6], ['p', '  dep\n', 4])), []))
const beide = funde(ALT, NEU, liste(['p', '  dep\n', 2]), liste(['p', '  dep\n', 6], ['p', '  dep\n', 6]))
pruefe('unklar, welcher Mutant welcher war: ohne Vorschlag, Kandidaten genannt', gleich(kurz(beide), [['p', 6, null], ['p', 6, null]]) && gleich(beide[0].kandidaten, [4]), JSON.stringify(beide))
pruefe('Zeile an der Basis gelöscht: keine Vermutung', gleich(funde(ALT, quelle('a', 'b', '  dep', 'c', '  dep'), L_ALT, liste(['erster', '  dep\n', 5])), []))

// Eine Liste über zwei Dateien, nur q.ts hat sich geändert: q wird verglichen, der in r.ts umgesetzte Anker ist eine gewollte Berichtigung.
const einGeaendert = listeAbweichungen(liste(['q', '  dep\n', 6], ['r', '  dep\n', 4, 'r.ts']), stand({ 'q.ts': ALT, 'r.ts': ALT }, { 'q.ts': NEU, 'r.ts': ALT }, liste(['q', '  dep\n', 2], ['r', '  dep\n', 2, 'r.ts'])))
pruefe('zwei Dateien, eine unverändert: nur die geänderte wird verglichen', gleich(kurz(einGeaendert), [['q', 6, 4]]), JSON.stringify(einGeaendert))
pruefe('eine von zwei Zeilen der Gruppe gelöscht: keine Vermutung über die andere', gleich(funde(ALT, quelle('  dep', 'a', '  dep', 'b', 'c'), PAAR, liste(['p', '  dep\n', 1], ['p', '  dep\n', 1])), []))
const ohneZiel = setzeAbweichungen(liste(['p', '  dep\n', 6], ['p', '  dep\n', 6]), beide, () => NEU)
pruefe('ohne eindeutiges Ziel bleibt die Liste, wie sie ist', ohneZiel.geaendert === 0 && ohneZiel.text === liste(['p', '  dep\n', 6], ['p', '  dep\n', 6]), ohneZiel.text)

const vorher = liste(['q.ts:2 erster', '  dep\n', 6], ['bleibt', 'b', 3])
const gesetzt = setzeAbweichungen(vorher, funde(ALT, NEU, liste(['q.ts:2 erster', '  dep\n', 2], ['bleibt', 'b', 3]), vorher), () => NEU)
pruefe('Setzen ändert nur den falschen Anker (Zeile und zeilentext)', gesetzt.geaendert === 1 && JSON.parse(gesetzt.text)[0].zeile === 4 && JSON.parse(gesetzt.text)[0].zeilentext === 'a\ndep' && gesetzt.text.split('\n')[2] === vorher.split('\n')[2], gesetzt.text)

// ---- Wahl der Basis
const fragen = (antworten) => (args) => antworten[args.slice(1).join(' ')] ?? null
pruefe('ANKER_BASIS gewinnt', basisRef({ ANKER_BASIS: 'abc' }, fragen({})) === 'abc')
pruefe('Zweig von zug: die jüngere Merge-Basis (zug)', basisRef({}, fragen({ 'HEAD origin/zug': 'z', 'HEAD origin/main': 'm' })) === 'z')
pruefe('Zweig von main, zug älter: main', basisRef({}, fragen({ 'HEAD origin/zug': 'z', 'HEAD origin/main': 'm', '--is-ancestor z m': '' })) === 'm')
pruefe('nur main lesbar: main', basisRef({}, fragen({ 'HEAD origin/main': 'm' })) === 'm')
pruefe('weder zug noch main: keine Basis', basisRef({}, fragen({})) === null)

// ---- Echte Kommandozeile in Wegwerf-Repos
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|GITHUB_|ANKER_BASIS)/.test(k)))
const wurzeln = []
/** Repo mit Quelle und Liste als origin/zug, danach der Stand des Zweigs. */
function repo(datei, alt, listeAlt, neu, listeNeu) {
  const w = mkdtempSync(join(tmpdir(), 'anker-basis-test-'))
  wurzeln.push(w)
  const git = (...a) => execFileSync('git', a, { cwd: w, env, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q', '-b', 'main')
  for (const [k, v] of [['user.email', 't@example.org'], ['user.name', 't'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', k, v)
  const schreibe = (pfad, text) => {
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  const commit = (botschaft) => {
    git('add', '-A')
    git('commit', '-q', '-m', botschaft)
  }
  schreibe(datei, alt)
  schreibe(LISTE, listeAlt)
  commit('Basis')
  git('update-ref', 'refs/remotes/origin/zug', 'HEAD')
  git('checkout', '-q', '-b', 'zweig')
  schreibe(datei, neu)
  schreibe(LISTE, listeNeu)
  commit('Zweig')
  const lauf = (args, mehr = {}) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: w, env: { ...env, ...mehr }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  }
  const text = () => readFileSync(join(w, LISTE), 'utf8')
  return { w, git, lauf, text, zeilen: () => JSON.parse(text()).map((m) => m.zeile) }
}

try {
  // #8813: die Checkout-Liste steht zweimal im Workflow; der Zweig fügt davor Zeilen ein, der Anker landet auf der zweiten statt der ersten.
  const DEPLOY = '            tools/deploy-anstossen.mjs'
  const block = (...davor) => ['      - uses: actions/checkout@v4', ...davor, '          sparse-checkout: |', DEPLOY, '            tools/pr-basis.mjs']
  const yml = 'w.yml'
  const altYml = quelle('jobs:', ...block(), ...block('        if: failure()'))
  const neuYml = quelle('jobs:', ...block('        # 1', '        # 2', '        # 3', '        # 4'), ...block('        if: failure()'))
  const zeileIn = (text, n) => text.split('\n').flatMap((z, i) => (z === DEPLOY ? [i + 1] : []))[n]
  const name = 'nach-gruen: Deploy-Skript nicht ausgecheckt'
  const eintrag = (zeile) => liste([name, `${DEPLOY}\n`, zeile, yml])
  const a = repo(yml, altYml, eintrag(zeileIn(altYml, 0)), neuYml, eintrag(zeileIn(neuYml, 1)))
  for (const args of [['--alle'], ['--diff'], [LISTE]]) {
    const r = a.lauf(args, args[0] === '--diff' ? { ANKER_BASIS: 'origin/zug' } : {})
    pruefe(`#8813 ${args[0].startsWith('--') ? args[0] : 'mit Liste'}: Exit 1 mit getroffener und gemeinter Zeile`, r.status === 1 && r.aus.includes(`trifft Zeile ${zeileIn(neuYml, 1)}, laut Basis gemeint ist Zeile ${zeileIn(neuYml, 0)}`) && r.aus.includes('0 Anker nicht auffindbar'), r.aus)
  }
  const an = a.lauf(['--ankern'])
  pruefe('#8813 --ankern setzt auf die gemeinte Zeile', an.status === 0 && gleich(a.zeilen(), [zeileIn(neuYml, 0)]), `${a.text()}\n${an.aus}`)
  pruefe('#8813 danach ist --alle grün', a.lauf(['--alle']).status === 0)
  const einmal = a.text()
  a.lauf(['--ankern'])
  pruefe('#8813 ein zweites --ankern ändert nichts', a.text() === einmal)

  // #8825: drei Zeilen eingefügt, die Liste blieb stehen. Eindeutige Suchtexte sind richtig (kein Wechsel ohne Not); „ziel)“ steht zweimal und die alte Nummer trifft die falsche.
  const rumpf = ["const ziel = ''", 'const sprung = JSON.stringify(ziel)', 'const a = 1', 'const b = 2', 'const zahl = { seite: 0 }', 'return encodeURI(ziel)']
  const altTs = quelle('// kopf', 'f(ziel)', 'const c = 3', ...rumpf)
  const neuTs = quelle('// kopf', '// 1', '// 2', '// 3', 'f(ziel)', 'const c = 3', ...rumpf)
  const stehen = liste(['JSON.stringify', 'JSON.stringify(ziel)', 5], ['seite', 'seite: 0', 8], ['stringify Argument', 'ziel)', 5])
  const b = repo('q.ts', altTs, stehen, neuTs, stehen)
  const rb = b.lauf(['--alle'])
  pruefe('#8825 --alle nennt genau den Anker auf der falschen Fundstelle', rb.status === 1 && rb.aus.includes('„stringify Argument“') && rb.aus.includes('trifft Zeile 5, laut Basis gemeint ist Zeile 8') && rb.aus.includes('0 Anker nicht auffindbar') && rb.aus.includes('1 mehrdeutige Anker'), rb.aus)
  const ab = b.lauf(['--ankern'])
  pruefe('#8825 --ankern zieht nur ihn nach, eindeutige bleiben stehen', ab.status === 0 && gleich(b.zeilen(), [5, 8, 8]) && b.lauf(['--alle']).status === 0, `${b.text()}\n${ab.aus}`)

  // Kette: im PR-Ereignis gilt der erste Elternteil des Merge-Commits, und der PR-Text kann die Absicht nennen.
  a.git('checkout', '-q', '-f', '-b', 'merge', 'origin/zug')
  a.git('merge', '-q', '--no-ff', '-m', 'Merge', 'zweig')
  const ereignis = join(a.w, '.git', 'ereignis.json')
  const pr = (body) => {
    writeFileSync(ereignis, JSON.stringify({ pull_request: { body } }))
    return a.lauf(['--alle'], { GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: ereignis })
  }
  const ohne = pr('nichts')
  pruefe('PR-Ereignis: Befund gegen den ersten Elternteil', ohne.status === 1 && ohne.aus.includes('1 mehrdeutige Anker'), ohne.aus)
  const mit = pr('Text\nAnker: absichtlich – zweiter Block gemeint')
  pruefe('PR-Ereignis: „Anker: absichtlich – Grund“ im PR-Text gilt', mit.status === 0, mit.aus)

  const ohneBasis = repo('q.ts', altTs, stehen, neuTs, stehen)
  ohneBasis.git('update-ref', '-d', 'refs/remotes/origin/zug')
  const ro = ohneBasis.lauf(['--alle'])
  pruefe('ohne lesbare Basis: genannt statt still', ro.status === 0 && ro.aus.includes('Fundstellen nicht verglichen'), ro.aus)
} finally {
  for (const w of wurzeln) rmSync(w, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-basis: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-basis: alle Fälle grün')
