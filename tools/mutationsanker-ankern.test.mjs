/** Tests für tools/mutationsanker-ankern.mjs (Option --ankern von tools/mutationsanker.mjs). */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankereAlle, ankereListeText, naechsteZeilen } from './mutationsanker-ankern.mjs'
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
// c.ts: foo auf 2 und 4, bar auf 3, 5 und 6 (Gleichstände für zeile 3 bzw. 4).
const C = 'x\nfoo\nbar\nfoo\nbar\nbar\n'
const lies = (p) => ({ 'a.ts': A, 'b.ts': B, 'c.ts': C })[p.replace(/^\.\//, '')] ?? null
const anker = (name, datei, suche, zeile) => `{"name": "${name}", "datei": "${datei}", "suche": "${suche}", "ersetze": "X"${zeile === null ? '' : `, "zeile": ${zeile}`}}`

// Liste 1: je Anker anderer Abstand (alpha -8, beta +3, delta -5 in aenderungen, epsilon +22), gamma stimmt, foo (3-mal) mit zeile 20 und 4 -> nächster Treffer 9 bzw. 3,
// gleich1/gleich2 Gleichstand (c.ts), zzz und nirgends ohne Treffer.
const liste1 = (z) => `[
 {"name": "Kontrolle", "aenderungen": []},
 ${anker('alpha', 'a.ts', 'alpha', z.alpha)},
 ${anker('beta', './a.ts', 'beta', z.beta)},
 ${anker('gamma', 'a.ts', 'gamma', 5)},
 ${anker('foo', 'a.ts', 'foo', 20)},
 ${anker('foo2', 'a.ts', 'foo', 4)},
 ${anker('gleich1', 'c.ts', 'foo', 3)},
 ${anker('gleich2', 'c.ts', 'bar', 4)},
 ${anker('tot2', 'a.ts', 'nirgends', 9)},
 ${anker('tot', 'a.ts', 'zzz', 3)},
 ${anker('ohne', 'a.ts', 'alpha', null)},
 {"name": "mehrere", "aenderungen": [
   {"datei": "a.ts", "suche": "delta", "ersetze": "Y", "zeile": ${z.delta}},
   {"datei": "a.ts", "suche": "epsilon", "ersetze": "Y", "zeile": ${z.epsilon}},
   {"datei": "b.ts", "suche": "zwei", "ersetze": "Y", "zeile": ${z.zwei}}]}
]
`
const alt1 = liste1({ alpha: 10, beta: 1, delta: 2, epsilon: 30, zwei: 50 })
const soll1 = liste1({ alpha: 2, beta: 4, delta: 7, epsilon: 8, zwei: 2 }).replace(anker('foo', 'a.ts', 'foo', 20), anker('foo', 'a.ts', 'foo', 9)).replace(anker('foo2', 'a.ts', 'foo', 4), anker('foo2', 'a.ts', 'foo', 3))
const alt2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 7)},\n ${anker('delta2', 'a.ts', 'delta', 100)}\n]\n`
const soll2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 2)},\n ${anker('delta2', 'a.ts', 'delta', 7)}\n]\n`

// Reine Funktion: verschiedene Abstände je Anker, nur `zeile` ändert sich.
const r = ankereListeText(alt1, lies)
pruefe('sieben Anker (fünf mit verschiedenem Abstand, zwei mehrdeutige mit nächstem Treffer) bekommen ihre Ist-Zeile; Text gleich Soll (nur die Zahlen)', r.text === soll1 && r.geaendert === 7)
pruefe('vier Meldungen in Listenreihenfolge: zwei Gleichstände (mit Trefferzeilen), zwei Anker ohne Treffer, je eine Zeile', r.fehler.length === 4 && r.fehler[0] === 'c.ts: Anker „foo“ (zeile 3) bleibt: nicht gefunden auf Zeile 3; Gleichstand zwischen den gleich nahen Treffern auf Zeile 2, 4' && r.fehler[1] === 'c.ts: Anker „bar“ (zeile 4) bleibt: nicht gefunden auf Zeile 4; Gleichstand zwischen den gleich nahen Treffern auf Zeile 3, 5' && r.fehler[2] === 'a.ts: Anker „nirgends“ (zeile 9) bleibt: nicht gefunden' && r.fehler[3] === 'a.ts: Anker „zzz“ (zeile 3) bleibt: nicht gefunden')
pruefe('Gleichstand-Anker und Anker ohne Treffer bleiben unverändert (zeile 3, 4, 3, 9)', r.text.includes(anker('gleich1', 'c.ts', 'foo', 3)) && r.text.includes(anker('gleich2', 'c.ts', 'bar', 4)) && r.text.includes(anker('tot', 'a.ts', 'zzz', 3)) && r.text.includes(anker('tot2', 'a.ts', 'nirgends', 9)))
pruefe('mehrdeutiger Anker wandert auf den nächsten Treffer (foo 3-mal auf 3, 6, 9: zeile 20 -> 9, zeile 4 -> 3)', r.text.includes(anker('foo', 'a.ts', 'foo', 9)) && r.text.includes(anker('foo2', 'a.ts', 'foo', 3)))
pruefe('Anker auf der richtigen Zeile und Anker ohne zeile bleiben', r.text.includes(anker('gamma', 'a.ts', 'gamma', 5)) && r.text.includes(anker('ohne', 'a.ts', 'alpha', null)))
const nachher = normalisiereListe(parseListeText(r.text)).flatMap((m) => m.aenderungen).filter((a) => a.zeile !== undefined && lies(a.datei) !== null && !findeStelle(lies(a.datei), a).fehler)
pruefe('danach meldet findeStelle keinen verrutschten Anker mehr (dieselbe Suche wie die Messung)', nachher.every((a) => !findeStelle(lies(a.datei), a).verrutscht) && nachher.length === 8)
pruefe('zweiter Lauf: nichts mehr zu ändern (Text gleich), die vier Meldungen bleiben', ankereListeText(r.text, lies).text === r.text && ankereListeText(r.text, lies).geaendert === 0 && ankereListeText(r.text, lies).fehler.length === 4)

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
pruefe('ankereAlle: l1 und l2 geschrieben, neue Liste nicht, 9 Anker, 4 Meldungen mit Listenname', JSON.stringify(Object.keys(geschrieben).sort()) === '["l1.json","l2.json"]' && geschrieben['l1.json'] === soll1 && geschrieben['l2.json'] === soll2 && alle.geaendert === 9 && alle.fehler.length === 4 && alle.fehler[0].startsWith('l1.json: c.ts: Anker „foo“'))

// naechsteZeilen: reine Entscheidung, feste Werte.
const nz = (zeilen, soll) => JSON.stringify(naechsteZeilen(zeilen, soll))
pruefe('naechsteZeilen: nächster Treffer davor oder danach ([3,6,9]: 20 -> 9, 1 -> 3, 4 -> 3, 8 -> 9, 5 -> 6), Gleichstand beide, keine Treffer leer', nz([3, 6, 9], 20) === '[9]' && nz([3, 6, 9], 1) === '[3]' && nz([3, 6, 9], 4) === '[3]' && nz([3, 6, 9], 8) === '[9]' && nz([3, 6, 9], 5) === '[6]' && nz([2, 4], 3) === '[2,4]' && nz([3, 5, 6], 4) === '[3,5]' && nz([], 4) === '[]' && nz([5], 5) === '[5]')
// CRLF-Quelle und nr: der nächste Treffer gilt, nr zählt innerhalb seiner Zeile.
const crlfNah = ankereListeText('[{"name":"n","datei":"a.ts","suche":"foo\\nbar","ersetze":"X","zeile":6}]', (p) => (p === 'a.ts' ? 'k\nfoo\nbar\nk\nfoo\nbar\nk\nfoo\nbar\n'.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle, Suchtext über das Zeilenende, Treffer auf 2, 5, 8: zeile 6 -> 5', crlfNah.geaendert === 1 && crlfNah.fehler.length === 0 && crlfNah.text.includes('"zeile":5}'))
const mehrzeilig = 'k\nfoo\nbar\nk\nfoo\nbar\nk\nfoo\nbar\n'
const lf = ankereListeText('[{"name":"n","datei":"a.ts","suche":"foo\\nbar","ersetze":"X","zeile":9}]', (p) => (p === 'a.ts' ? mehrzeilig : null))
pruefe('LF-Quelle, Suchtext über das Zeilenende, Treffer auf 2, 5, 8: zeile 9 -> 8', lf.geaendert === 1 && lf.fehler.length === 0 && lf.text.includes('"zeile":8}'))
const crlfSuche = ankereListeText('[{"name":"n","datei":"a.ts","suche":"foo\\r\\nbar","ersetze":"X","zeile":6}]', (p) => (p === 'a.ts' ? mehrzeilig.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle, Suchtext schon mit CRLF (nicht doppelt umgewandelt), Treffer auf 2, 5, 8: zeile 6 -> 5', crlfSuche.geaendert === 1 && crlfSuche.fehler.length === 0 && crlfSuche.text.includes('"zeile":5}'))
// Zwei Treffer auf der nächsten Zeile ohne nr: der Fehler der Stelle kommt durch, der Anker bleibt.
const ohneNr = ankereListeText('[{"name":"d","datei":"d.ts","suche":"pp","ersetze":"X","zeile":2}]', (p) => (p === 'd.ts' ? 'pp pp\nx\nx\nx\npp\n' : null))
pruefe('zwei Treffer auf der nächsten Zeile 1, kein nr: Meldung „mehrdeutig (2-mal)“, Anker bleibt auf 2', ohneNr.geaendert === 0 && ohneNr.fehler.length === 1 && ohneNr.fehler[0].includes('mehrdeutig (2-mal)') && ohneNr.text.includes('"zeile":2}'))
// Zwei Treffer auf derselben Zeile zählen als ein Treffer (nr wählt innerhalb der Zeile): kein Scheingleichstand.
const doppelt = ankereListeText('[{"name":"d","datei":"d.ts","suche":"pp","ersetze":"X","zeile":2,"nr":1}]', (p) => (p === 'd.ts' ? 'pp pp\nx\nx\nx\npp\n' : null))
pruefe('zwei Treffer auf Zeile 1 und einer auf Zeile 5, zeile 2: Zeile 1 gewinnt (kein Gleichstand durch die doppelte Zeile)', doppelt.geaendert === 1 && doppelt.fehler.length === 0 && doppelt.text.includes('"zeile":1,'))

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
  writeFileSync(join(gitW, 'c.ts'), C)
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
  pruefe('Prozess mit git: Exit 1 (vier nicht verankerbare), x und y im Soll, Zeile nennt 9 verankert, 4 offen, 2 neue Listen ausgelassen', g.status === 1 && lese('x.json') === soll1 && lese('y.json') === soll2 && /9 Anker neu verankert, 4 nicht verankerbar, 2 neue Listen ausgelassen/.test(g.stdout))
  pruefe('Prozess mit git: je nicht verankerbarem Anker genau eine ✖-Zeile (vier); neue Listen n1 (committet) und n2 (unversioniert) byte-gleich', g.stderr.split('\n').filter((z) => z.includes('✖')).length === 4 && lese('n1.json') === alt2 && lese('n2.json') === alt2)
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
