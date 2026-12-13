/** Tests für tools/mutationsanker-ankern.mjs (Option --ankern von tools/mutationsanker.mjs). */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankereAlle, ankereListeText } from './mutationsanker-ankern.mjs'
import { findeStelle, normalisiereListe, parseListeText } from './mutationslaeufer.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

// Zeile 1 kopf, 2 alpha, 3 foo, 4 beta, 5 gamma, 6 foo, 7 delta, 8 epsilon, 9 foo.
const A = 'kopf\nalpha\nfoo\nbeta\ngamma\nfoo\ndelta\nepsilon\nfoo\n'
const B = 'eins\nzwei\ndrei\n'
const lies = (p) => ({ 'a.ts': A, 'b.ts': B })[p.replace(/^\.\//, '')] ?? null
const anker = (name, datei, suche, zeile) => `{"name": "${name}", "datei": "${datei}", "suche": "${suche}", "ersetze": "X"${zeile === null ? '' : `, "zeile": ${zeile}`}}`

// Liste 1: je Anker anderer Abstand (alpha -8, beta +3, delta -5 in aenderungen, epsilon +22), gamma stimmt, foo mehrdeutig, zzz tot.
const liste1 = (z) => `[
 {"name": "Kontrolle", "aenderungen": []},
 ${anker('alpha', 'a.ts', 'alpha', z.alpha)},
 ${anker('beta', './a.ts', 'beta', z.beta)},
 ${anker('gamma', 'a.ts', 'gamma', 5)},
 ${anker('foo', 'a.ts', 'foo', 20)},
 ${anker('tot', 'a.ts', 'zzz', 3)},
 ${anker('ohne', 'a.ts', 'alpha', null)},
 {"name": "mehrere", "aenderungen": [
   {"datei": "a.ts", "suche": "delta", "ersetze": "Y", "zeile": ${z.delta}},
   {"datei": "a.ts", "suche": "epsilon", "ersetze": "Y", "zeile": ${z.epsilon}},
   {"datei": "b.ts", "suche": "zwei", "ersetze": "Y", "zeile": ${z.zwei}}]}
]
`
const alt1 = liste1({ alpha: 10, beta: 1, delta: 2, epsilon: 30, zwei: 50 })
const soll1 = liste1({ alpha: 2, beta: 4, delta: 7, epsilon: 8, zwei: 2 })
const alt2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 7)},\n ${anker('delta2', 'a.ts', 'delta', 100)}\n]\n`
const soll2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 2)},\n ${anker('delta2', 'a.ts', 'delta', 7)}\n]\n`

// Reine Funktion: verschiedene Abstände je Anker, nur `zeile` ändert sich.
const r = ankereListeText(alt1, lies)
pruefe('fünf Anker mit verschiedenem Abstand (-8, +3, -5, +22, -48) bekommen ihre Ist-Zeile; Text gleich Soll (nur die Zahlen)', r.text === soll1 && r.geaendert === 5)
pruefe('zwei Meldungen: mehrdeutiger und toter Anker, je eine Zeile', r.fehler.length === 2 && r.fehler[0].startsWith('a.ts: Anker „foo“ (zeile 20) bleibt: nicht gefunden auf Zeile 20') && r.fehler[1].startsWith('a.ts: Anker „zzz“ (zeile 3) bleibt: nicht gefunden'))
pruefe('mehrdeutiger Anker (foo, 3-mal) bleibt unverändert auf 20, toter auf 3', r.text.includes(anker('foo', 'a.ts', 'foo', 20)) && r.text.includes(anker('tot', 'a.ts', 'zzz', 3)))
pruefe('Anker auf der richtigen Zeile und Anker ohne zeile bleiben', r.text.includes(anker('gamma', 'a.ts', 'gamma', 5)) && r.text.includes(anker('ohne', 'a.ts', 'alpha', null)))
const nachher = normalisiereListe(parseListeText(r.text)).flatMap((m) => m.aenderungen).filter((a) => a.zeile !== undefined && lies(a.datei) !== null && !findeStelle(lies(a.datei), a).fehler)
pruefe('danach meldet findeStelle keinen verrutschten Anker mehr (dieselbe Suche wie die Messung)', nachher.every((a) => !findeStelle(lies(a.datei), a).verrutscht) && nachher.length === 6)
pruefe('zweiter Lauf: nichts mehr zu ändern (Text gleich), die zwei Meldungen bleiben', ankereListeText(r.text, lies).text === r.text && ankereListeText(r.text, lies).geaendert === 0 && ankereListeText(r.text, lies).fehler.length === 2)

// Grenzfälle der Suche.
const crlf = ankereListeText(alt2, (p) => (p === 'a.ts' ? A.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle: Zeilen zählen wie im Läufer', crlf.text === soll2 && crlf.geaendert === 2)
pruefe('Zieldatei fehlt: Meldung statt Wurf, Anker bleibt', ankereListeText(alt2, () => null).text === alt2 && ankereListeText(alt2, () => null).fehler.length === 2)
pruefe('nr-Anker auf der richtigen Zeile (foo, zeile 6, nr 1) wird nicht verschoben', ankereListeText('[{"name":"n","datei":"a.ts","suche":"foo","ersetze":"X","zeile":6,"nr":1}]', lies).geaendert === 0)
pruefe('nr-Anker mit eindeutigem Treffer wandert auf die Ist-Zeile', ankereListeText('[{"name":"n","datei":"a.ts","suche":"beta","ersetze":"X","zeile":9,"nr":1}]', lies).text === '[{"name":"n","datei":"a.ts","suche":"beta","ersetze":"X","zeile":4,"nr":1}]')
const klammer = '[{"name":"k","datei":"a.ts","suche":"beta","ersetze":"q\\"}{\\\\ \\"zeile\\": 1","zeile":9}]'
pruefe('Strings mit maskiertem "zeile": und Klammern: nur der Schlüssel wandert', ankereListeText(klammer, lies).text === klammer.replace('"zeile":9}', '"zeile":4}'))
pruefe('Paar-Liste ohne Objekte bleibt unberührt', ankereListeText('[["a","b"]]', lies).text === '[["a","b"]]')

// Filter auf eine Datei.
const nurB = ankereListeText(alt1, lies, 'b.ts')
pruefe('mit <datei> = b.ts: nur der b.ts-Anker (zwei -> 2) ändert sich, keine Meldung aus a.ts', nurB.geaendert === 1 && nurB.fehler.length === 0 && nurB.text === alt1.replace('"zeile": 50', '"zeile": 2'))

// Mehrere Listen, neue Liste ausgelassen.
const geschrieben = {}
const alle = ankereAlle(['l1.json', 'l2.json', 'neu.json', 'weg.json'], (p) => ({ 'l1.json': alt1, 'l2.json': alt2, 'neu.json': alt2 })[p] ?? lies(p), (n, t) => { geschrieben[n] = t }, new Set(['neu.json']))
pruefe('ankereAlle: l1 und l2 geschrieben, neue Liste nicht, 7 Anker, 2 Meldungen mit Listenname', JSON.stringify(Object.keys(geschrieben).sort()) === '["l1.json","l2.json"]' && geschrieben['l1.json'] === soll1 && geschrieben['l2.json'] === soll2 && alle.geaendert === 7 && alle.fehler.length === 2 && alle.fehler[0].startsWith('l1.json: a.ts: Anker „foo“'))

// Prozess mit echtem git (K20): Basis origin/zug hat x.json und y.json; der Zweig legt n1.json (committet) und n2.json (unversioniert) an.
const git = (args, cwd) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 60000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
const skript = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
const gitW = mkdtempSync(join(tmpdir(), 'mutankern-git-'))
try {
  mkdirSync(join(gitW, 'tools', 'mutationen'), { recursive: true })
  git(['init', '-q', '-b', 'zweig'], gitW)
  const lw = (n, t) => writeFileSync(join(gitW, 'tools', 'mutationen', n), t)
  const lese = (n) => readFileSync(join(gitW, 'tools', 'mutationen', n), 'utf8')
  writeFileSync(join(gitW, 'a.ts'), A)
  writeFileSync(join(gitW, 'b.ts'), B)
  lw('x.json', alt1)
  lw('y.json', alt2)
  git(['add', '.'], gitW)
  git(['commit', '-q', '-m', 'basis'], gitW)
  git(['update-ref', 'refs/remotes/origin/zug', 'HEAD'], gitW)
  lw('n1.json', alt2)
  git(['add', 'tools/mutationen/n1.json'], gitW)
  git(['commit', '-q', '-m', 'zweig'], gitW)
  lw('n2.json', alt2)
  const g = spawnSync(process.execPath, [skript, '--ankern'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit git: Exit 1 (zwei nicht verankerbare), x und y im Soll, Zeile nennt 7 verankert, 2 offen, 2 neue Listen ausgelassen', g.status === 1 && lese('x.json') === soll1 && lese('y.json') === soll2 && /7 Anker neu verankert, 2 nicht verankerbar, 2 neue Listen ausgelassen/.test(g.stdout))
  pruefe('Prozess mit git: je nicht verankerbarem Anker genau eine ✖-Zeile; neue Listen n1 (committet) und n2 (unversioniert) byte-gleich', g.stderr.split('\n').filter((z) => z.includes('✖')).length === 2 && lese('n1.json') === alt2 && lese('n2.json') === alt2)
  pruefe('Prozess mit git: die Ergebniszeile nennt den Schalter --mit-neuen', /2 neue Listen ausgelassen \(mit --mit-neuen/.test(g.stdout))
  // N-310: mit --mit-neuen werden auch n1 und n2 verankert (an zug ist der Schalter unbekannt: Exit 2, n1/n2 blieben alt).
  const m = spawnSync(process.execPath, [skript, '--ankern', '--mit-neuen'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen: n1 und n2 im Soll (wie x/y vorher), Zeile nennt 2 mitbearbeitet', lese('n1.json') === soll2 && lese('n2.json') === soll2 && /2 neue Listen mitbearbeitet/.test(m.stdout))
  lw('x.json', alt1)
  lw('y.json', alt2)
  lw('n1.json', alt1)
  const m2 = spawnSync(process.execPath, [skript, '--mit-neuen', '--ankern', 'b.ts'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen vor --ankern <datei>: --mit-neuen ist nicht die Datei, n1 (nur b.ts-Anker) verankert, a.ts-Anker byte-gleich', m2.status === 0 && lese('n1.json') === alt1.replace('"zeile": 50', '"zeile": 2') && !/2 neue Listen ausgelassen/.test(m2.stdout) && /neue Listen mitbearbeitet/.test(m2.stdout))
} finally {
  rmSync(gitW, { recursive: true, force: true })
}

// Prozess: Wegwerf-Ordner ohne git, alle Anker verankerbar -> Exit 0.
const wurzel = mkdtempSync(join(tmpdir(), 'mutankern-'))
try {
  mkdirSync(join(wurzel, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(wurzel, 'a.ts'), A)
  const datei = join(wurzel, 'tools', 'mutationen', 'x.json')
  writeFileSync(datei, alt2)
  const p = spawnSync(process.execPath, [skript, '--ankern'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess ohne git: Exit 0, Liste im Soll, Zeile nennt 2 verankert', p.status === 0 && readFileSync(datei, 'utf8') === soll2 && /2 Anker neu verankert, 0 nicht verankerbar/.test(p.stdout))
  // Mit <datei>: nur b.ts wird verankert; die Meldungen aus a.ts (mehrdeutig, tot) zählen nicht, Exit 0.
  writeFileSync(join(wurzel, 'b.ts'), B)
  writeFileSync(datei, alt1)
  const f = spawnSync(process.execPath, [skript, '--ankern', 'b.ts'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit <datei> b.ts: Exit 0, nur der b.ts-Anker geändert, a.ts-Anker byte-gleich', f.status === 0 && readFileSync(datei, 'utf8') === alt1.replace('"zeile": 50', '"zeile": 2') && /1 Anker neu verankert, 0 nicht verankerbar/.test(f.stdout))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-ankern: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-ankern: alle Fälle grün')
