/** Tests für tools/mutationsanker-ankern.mjs (Option --ankern von tools/mutationsanker.mjs). */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankereAlle, ankereListeText, eindeutigeZeile, NACHBARBEREICH, waehleNachAbstand } from './mutationsanker-ankern.mjs'
import { findeStelle, normalisiereListe, parseListeText } from './mutationslaeufer.mjs'

// `--umschreiben`: jede Nummer nachziehen. Was die Kommandozeile ohne den Schalter anfasst, steht in mutationsanker-zeilentext.test.mjs.
const verankere = (text, lies, nurDatei = null, bezug = null) => ankereListeText(text, lies, nurDatei, process.cwd(), bezug, true)
/** Der Listentext ohne `zeilentext`: Hier geht es darum, welche Zeile gefunden wird. */
const nurZeilen = (text) => text.replace(/, "zeilentext": "(?:[^"\\]|\\.)*"/g, '')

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

// Liste 1: je Anker anderer Abstand (alpha -8, beta +3, delta -5 in aenderungen, epsilon +22), gamma stimmt, foo (3-mal, Zeilen 3, 6, 9) mit zeile 20 und 4 -> alle drei im Nachbarbereich, mehrdeutig,
// gleich1/gleich2 mehrdeutig (c.ts), zzz und nirgends ohne Treffer.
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
const soll1 = liste1({ alpha: 2, beta: 4, delta: 7, epsilon: 8, zwei: 2 })
const alt2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 7)},\n ${anker('delta2', 'a.ts', 'delta', 100)}\n]\n`
const soll2 = `[\n ${anker('alpha2', 'a.ts', 'alpha', 2)},\n ${anker('delta2', 'a.ts', 'delta', 7)}\n]\n`

// Reine Funktion: verschiedene Abstände je Anker, nur `zeile` ändert sich.
const r = verankere(alt1, lies)
pruefe('fünf Anker mit verschiedenem Abstand bekommen ihre Ist-Zeile; Text gleich Soll (nur die Zahlen)', r.text === soll1 && r.geaendert === 5)
pruefe('sechs Meldungen in Listenreihenfolge: vier mehrdeutige (mit #Name und Kandidaten im Nachbarbereich), zwei Anker ohne Treffer, je eine Zeile', r.fehler.length === 6 && r.fehler[0] === 'mehrdeutig: #foo Kandidaten Zeile 3, 6, 9 (a.ts, Anker „foo“, alte zeile 20); Abstand zu den Nachbarankern gleich für Zeile 3, 6, 9' && r.fehler[1] === 'mehrdeutig: #foo2 Kandidaten Zeile 3, 6, 9 (a.ts, Anker „foo“, alte zeile 4); Abstand zu den Nachbarankern gleich für Zeile 6, 9' && r.fehler[2] === 'mehrdeutig: #gleich1 Kandidaten Zeile 2, 4 (c.ts, Anker „foo“, alte zeile 3)' && r.fehler[3] === 'mehrdeutig: #gleich2 Kandidaten Zeile 3, 5, 6 (c.ts, Anker „bar“, alte zeile 4)' && r.fehler[4] === 'a.ts: Anker „nirgends“ (zeile 9) bleibt: nicht gefunden' && r.fehler[5] === 'a.ts: Anker „zzz“ (zeile 3) bleibt: nicht gefunden')
pruefe('mehrdeutige Anker und Anker ohne Treffer bleiben unverändert (zeile 20, 4, 3, 4, 3, 9)', r.text.includes(anker('foo', 'a.ts', 'foo', 20)) && r.text.includes(anker('foo2', 'a.ts', 'foo', 4)) && r.text.includes(anker('gleich1', 'c.ts', 'foo', 3)) && r.text.includes(anker('gleich2', 'c.ts', 'bar', 4)) && r.text.includes(anker('tot', 'a.ts', 'zzz', 3)) && r.text.includes(anker('tot2', 'a.ts', 'nirgends', 9)))
pruefe('mehrdeutiger Anker wandert nicht auf den „nächsten“ Treffer (foo 3-mal auf 3, 6, 9: zeile 20 und 4 sehen alle drei, kein Treffer 9 oder 3)', !r.text.includes(anker('foo', 'a.ts', 'foo', 9)) && !r.text.includes(anker('foo2', 'a.ts', 'foo', 3)))
pruefe('Anker auf der richtigen Zeile und Anker ohne zeile bleiben', r.text.includes(anker('gamma', 'a.ts', 'gamma', 5)) && r.text.includes(anker('ohne', 'a.ts', 'alpha', null)))
const nachher = normalisiereListe(parseListeText(r.text)).flatMap((m) => m.aenderungen).filter((a) => a.zeile !== undefined && lies(a.datei) !== null && !findeStelle(lies(a.datei), a).fehler)
pruefe('danach meldet findeStelle keinen verrutschten Anker mehr (dieselbe Suche wie die Messung)', nachher.every((a) => !findeStelle(lies(a.datei), a).verrutscht) && nachher.length === 6)
// Zweiter Lauf (N-837): die Nachbarn stehen jetzt auf ihrer Ist-Zeile (alpha 2, beta 4, gamma 5, delta 7, epsilon 8); foo (alt 20, vor gamma 5 mit Abstand 15) und foo2 (alt 4, vor beta 4 mit Abstand 0) haben nun einen Nachbarn und wandern auf 9 bzw. 3.
const r2 = verankere(r.text, lies)
pruefe('zweiter Lauf: foo 20 -> 9 und foo2 4 -> 3 über die Nachbarn, 2 geändert, vier Meldungen bleiben (gleich1, gleich2, tot, tot2); dritter Lauf ändert nichts mehr', r2.geaendert === 2 && nurZeilen(r2.text) === r.text.replace(anker('foo', 'a.ts', 'foo', 20), anker('foo', 'a.ts', 'foo', 9)).replace(anker('foo2', 'a.ts', 'foo', 4), anker('foo2', 'a.ts', 'foo', 3)) && r2.fehler.length === 4 && verankere(r2.text, lies).geaendert === 0)

// Grenzfälle der Suche.
const crlf = verankere(alt2, (p) => (p === 'a.ts' ? A.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle: Zeilen zählen wie im Läufer', crlf.text === soll2 && crlf.geaendert === 2)
pruefe('Zieldatei fehlt: Meldung statt Wurf, Anker bleibt', verankere(alt2, () => null).text === alt2 && verankere(alt2, () => null).fehler.length === 2)
pruefe('nr-Anker auf der richtigen Zeile (foo, zeile 6, nr 1) wird nicht verschoben, bekommt nur einen zeilentext', nurZeilen(verankere('[{"name":"n","datei":"a.ts","suche":"foo","ersetze":"X","zeile":6,"nr":1}]', lies).text) === '[{"name":"n","datei":"a.ts","suche":"foo","ersetze":"X","zeile":6,"nr":1}]')
pruefe('nr-Anker mit eindeutigem Treffer wandert auf die Ist-Zeile', verankere('[{"name":"n","datei":"a.ts","suche":"beta","ersetze":"X","zeile":9,"nr":1}]', lies).text === '[{"name":"n","datei":"a.ts","suche":"beta","ersetze":"X","zeile":4,"nr":1}]')
const klammer = '[{"name":"k","datei":"a.ts","suche":"beta","ersetze":"q\\"}{\\\\ \\"zeile\\": 1","zeile":9}]'
pruefe('Strings mit maskiertem "zeile": und Klammern: nur der Schlüssel wandert', verankere(klammer, lies).text === klammer.replace('"zeile":9}', '"zeile":4}'))
pruefe('Paar-Liste ohne Objekte bleibt unberührt', verankere('[["a","b"]]', lies).text === '[["a","b"]]')

// Filter auf eine Datei.
const nurB = verankere(alt1, lies, 'b.ts')
pruefe('mit <datei> = b.ts: nur der b.ts-Anker (zwei -> 2) ändert sich, keine Meldung aus a.ts', nurB.geaendert === 1 && nurB.fehler.length === 0 && nurB.text === alt1.replace('"zeile": 50', '"zeile": 2'))

// Mehrere Listen, neue Liste ausgelassen.
const geschrieben = {}
const alle = ankereAlle(['l1.json', 'l2.json', 'neu.json', 'weg.json'], (p) => ({ 'l1.json': alt1, 'l2.json': alt2, 'neu.json': alt2 })[p] ?? lies(p), (n, t) => { geschrieben[n] = t }, new Set(['neu.json']), null, null, true)
pruefe('ankereAlle: l1 und l2 geschrieben, neue Liste nicht, 7 Anker, 6 Meldungen, die mehrdeutigen mit Liste#Name', JSON.stringify(Object.keys(geschrieben).sort()) === '["l1.json","l2.json"]' && geschrieben['l1.json'] === soll1 && geschrieben['l2.json'] === soll2 && alle.geaendert === 7 && alle.fehler.length === 6 && alle.fehler[0].startsWith('mehrdeutig: l1.json#foo Kandidaten Zeile 3, 6, 9') && alle.fehler[4] === 'l1.json: a.ts: Anker „nirgends“ (zeile 9) bleibt: nicht gefunden')

// eindeutigeZeile: reine Entscheidung, feste Werte (Nachbarbereich 30).
const ez = (zeilen, soll) => eindeutigeZeile(zeilen, soll)
pruefe('eindeutigeZeile: genau ein Treffer im Nachbarbereich gilt ([3,6,9]: alle nah -> null; [3,60] bei 40 -> 60), Rand ±30 zählt, 31 nicht, zwei nahe Treffer (237, 244 bei 240) -> null, ein ferner Zweiter stört nicht, keine Treffer -> null', NACHBARBEREICH === 30 && ez([3, 6, 9], 20) === null && ez([3, 6, 9], 4) === null && ez([3, 60], 40) === 60 && ez([2, 4], 3) === null && ez([237, 244], 240) === null && ez([10], 40) === 10 && ez([10], 41) === null && ez([10, 90], 40) === 10 && ez([], 4) === null && ez([5], 5) === 5)
// CRLF-Quelle und nr: der einzige Treffer im Nachbarbereich gilt, nr zählt innerhalb seiner Zeile.
const crlfNah = verankere('[{"name":"n","datei":"a.ts","suche":"foo\\nbar","ersetze":"X","zeile":38}]', (p) => (p === 'a.ts' ? 'k\nfoo\nbar\nk\nfoo\nbar\nk\nfoo\nbar\n'.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle, Suchtext über das Zeilenende, Treffer auf 2, 5, 8: zeile 38 -> 8 (nur 8 im Nachbarbereich)', crlfNah.geaendert === 1 && crlfNah.fehler.length === 0 && nurZeilen(crlfNah.text).includes('"zeile":8}'))
const mehrzeilig = 'k\nfoo\nbar\nk\nfoo\nbar\nk\nfoo\nbar\n'
const lf = verankere('[{"name":"n","datei":"a.ts","suche":"foo\\nbar","ersetze":"X","zeile":38}]', (p) => (p === 'a.ts' ? mehrzeilig : null))
pruefe('LF-Quelle, Suchtext über das Zeilenende, Treffer auf 2, 5, 8: zeile 38 -> 8', lf.geaendert === 1 && lf.fehler.length === 0 && nurZeilen(lf.text).includes('"zeile":8}'))
const crlfSuche = verankere('[{"name":"n","datei":"a.ts","suche":"foo\\r\\nbar","ersetze":"X","zeile":38}]', (p) => (p === 'a.ts' ? mehrzeilig.replace(/\n/g, '\r\n') : null))
pruefe('CRLF-Quelle, Suchtext schon mit CRLF (nicht doppelt umgewandelt), Treffer auf 2, 5, 8: zeile 38 -> 8', crlfSuche.geaendert === 1 && crlfSuche.fehler.length === 0 && nurZeilen(crlfSuche.text).includes('"zeile":8}'))
const ppQuelle = 'pp pp\n' + 'x\n'.repeat(60) + 'pp\n'
// Zwei Treffer auf der einzigen Zeile im Nachbarbereich ohne nr: der Fehler der Stelle kommt durch, der Anker bleibt.
const ohneNr = verankere('[{"name":"d","datei":"d.ts","suche":"pp","ersetze":"X","zeile":8}]', (p) => (p === 'd.ts' ? ppQuelle : null))
pruefe('zwei Treffer auf der Zeile 1 im Nachbarbereich (der dritte auf Zeile 62 fern), kein nr: Meldung „mehrdeutig (2-mal)“, Anker bleibt auf 8', ohneNr.geaendert === 0 && ohneNr.fehler.length === 1 && ohneNr.fehler[0].includes('mehrdeutig (2-mal)') && ohneNr.text.includes('"zeile":8}'))
// Zwei Treffer auf derselben Zeile zählen als ein Treffer (nr wählt innerhalb der Zeile): kein Scheingleichstand.
const doppelt = verankere('[{"name":"d","datei":"d.ts","suche":"pp","ersetze":"X","zeile":8,"nr":1}]', (p) => (p === 'd.ts' ? ppQuelle : null))
pruefe('zwei Treffer auf Zeile 1 und einer auf Zeile 62, zeile 8: Zeile 1 gewinnt (die doppelte Zeile zählt einmal, kein Scheinkandidat)', doppelt.geaendert === 1 && doppelt.fehler.length === 0 && doppelt.text.includes('"zeile":1,'))

// N-766, echte Fälle: kurzer Suchtext „n = 2“ steht dreimal in der Quelle (Zeilen 2, 9, 50); PR 7370 landete so auf der falschen Zeile.
const kurzQuelle = Array.from({ length: 60 }, (_, i) => ([2, 9, 50].includes(i + 1) ? 'const n = 2' : 'x')).join('\n') + '\n'
const kurz = (name, zeile) => `{"name": "${name}", "datei": "q.ts", "suche": "n = 2", "ersetze": "n = 0", "zeile": ${zeile}}`
const kurzListe = `[\n ${kurz('eindeutig-a', 40)},\n ${kurz('eindeutig-b', 58)},\n ${kurz('mehrdeutig-a', 6)},\n {"name": "mehrdeutig-b", "aenderungen": [{"datei": "q.ts", "suche": "n = 2", "ersetze": "n = 0", "zeile": 5}]}\n]\n`
const kurzR = verankere(kurzListe, (p) => (p === 'q.ts' ? kurzQuelle : null))
pruefe('kurzer Suchtext, Treffer 2, 9, 50: die beiden eindeutigen Anker (zeile 40, 58) wandern auf 50, genau zwei geändert', kurzR.geaendert === 2 && nurZeilen(kurzR.text).includes(kurz('eindeutig-a', 50)) && nurZeilen(kurzR.text).includes(kurz('eindeutig-b', 50)))
pruefe('kurzer Suchtext: die beiden mehrdeutigen Anker (zeile 6 und 5, Treffer 2 und 9 im Nachbarbereich) bleiben byte-gleich, nichts wandert auf den „nächsten“ Treffer 9', kurzR.text.includes(kurz('mehrdeutig-a', 6)) && kurzR.text.includes('"zeile": 5}]}') && !kurzR.text.includes(kurz('mehrdeutig-a', 9)))
pruefe('kurzer Suchtext: je mehrdeutigem Anker genau eine Meldung mit #Name und beiden Kandidaten (Zeile 2, 9), die fernen 50 nicht', kurzR.fehler.length === 2 && kurzR.fehler[0].startsWith('mehrdeutig: #mehrdeutig-a Kandidaten Zeile 2, 9 (q.ts') && kurzR.fehler[1].startsWith('mehrdeutig: #mehrdeutig-b Kandidaten Zeile 2, 9 (q.ts'))
// Prozess: Exit 1 und Meldung „mehrdeutig: <liste>#<name> Kandidaten Zeile …“ auf stderr, Liste mit den eindeutigen Ankern verschoben, den mehrdeutigen unverändert.
const kurzW = mkdtempSync(join(tmpdir(), 'mutankern-kurz-'))
try {
  mkdirSync(join(kurzW, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(kurzW, 'q.ts'), kurzQuelle)
  const kurzDatei = join(kurzW, 'tools', 'mutationen', 'k.json')
  writeFileSync(kurzDatei, kurzListe)
  const k = spawnSync(process.execPath, [fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url)), '--ankern', '--umschreiben', 'q.ts'], { cwd: kurzW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess: Exit 1, stderr nennt „mehrdeutig: tools/mutationen/k.json#mehrdeutig-a Kandidaten Zeile 2, 9“, Liste = eindeutige verschoben, mehrdeutige unverändert', k.status === 1 && k.stderr.includes('mehrdeutig: tools/mutationen/k.json#mehrdeutig-a Kandidaten Zeile 2, 9') && readFileSync(kurzDatei, 'utf8') === kurzR.text && /2 Anker neu verankert, 2 nicht verankerbar/.test(k.stdout))
} finally {
  rmSync(kurzW, { recursive: true, force: true })
}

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
  const g = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  // N-485: --ankern zieht auch die neuen Listen des Zweigs (n1 committet, n2 unversioniert) ohne Zusatzoption nach.
  pruefe('Prozess mit git: Exit 1 (sechs nicht verankerbare), x, y, n1 und n2 im Soll, Zeile nennt 11 verankert, 6 offen, nichts ausgelassen', g.status === 1 && lese('x.json') === soll1 && lese('y.json') === soll2 && lese('n1.json') === soll2 && lese('n2.json') === soll2 && /11 Anker neu verankert, 6 nicht verankerbar$/m.test(g.stdout) && !/ausgelassen/.test(g.stdout))
  pruefe('Prozess mit git: je nicht verankerbarem Anker genau eine ✖-Zeile (sechs), keine aus den neuen Listen', g.stderr.split('\n').filter((z) => z.includes('✖')).length === 6 && !/n[12]\.json/.test(g.stderr))
  // --mit-neuen ist bei --ankern angenommen, ohne Wirkung (alte Aufrufe laufen weiter).
  lw('x.json', alt1)
  lw('y.json', alt2)
  lw('n1.json', alt2)
  lw('n2.json', alt2)
  const m = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben', '--mit-neuen'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen: gleiches Ergebnis wie ohne (n1, n2 im Soll), keine Zeile über neue Listen', lese('n1.json') === soll2 && lese('n2.json') === soll2 && lese('x.json') === soll1 && /11 Anker neu verankert/.test(m.stdout) && !/neue Listen/.test(m.stdout))
  lw('x.json', alt1)
  lw('y.json', alt2)
  lw('n1.json', alt1)
  const m2 = spawnSync(process.execPath, [skript, '--mit-neuen', '--ankern', '--umschreiben', 'b.ts'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen vor --ankern <datei>: --mit-neuen ist nicht die Datei, n1 (nur b.ts-Anker) verankert, a.ts-Anker byte-gleich', m2.status === 0 && lese('n1.json') === alt1.replace('"zeile": 50', '"zeile": 2') && /2 Anker neu verankert, 0 nicht verankerbar/.test(m2.stdout))
} finally {
  rmSync(gitW, { recursive: true, force: true })
}

// N-485: Anker ohne `zeile` mit mehreren Fundstellen werden gemeldet (nicht still übersprungen), eindeutige ohne `zeile` bleiben ruhig.
const ohneZeile = verankere(`[${anker('mehr', 'a.ts', 'foo', null)}, ${anker('eins', 'a.ts', 'beta', null)}, ${anker('weg', 'a.ts', 'zzz', null)}]`, lies)
pruefe('Anker ohne zeile: foo (3-mal) und zzz (0-mal) je eine Meldung „ohne zeile“, beta (eindeutig) keine, nichts geändert', ohneZeile.geaendert === 0 && ohneZeile.fehler.length === 2 && ohneZeile.fehler[0] === 'a.ts: Anker „foo“ (ohne zeile) bleibt: mehrdeutig (3-mal)' && ohneZeile.fehler[1] === 'a.ts: Anker „zzz“ (ohne zeile) bleibt: nicht gefunden')

// N-485: beide Listenformate, je zwei Listen (eine alt im Baum von zug, eine neu im Zweig), je Format ein verrutschter Anker; ein Anker ohne zeile mehrdeutig.
const flach = (nr, zeile) => `[\n ${anker(`flach${nr}a`, 'a.ts', 'alpha', zeile)},\n ${anker(`flach${nr}b`, 'a.ts', 'gamma', 5)}\n]\n`
const mitAend = (nr, zeile) => `[\n {"name": "aend${nr}a", "aenderungen": [{"datei": "a.ts", "suche": "beta", "ersetze": "Y", "zeile": ${zeile}}]},\n {"name": "aend${nr}b", "aenderungen": [{"datei": "a.ts", "suche": "delta", "ersetze": "Y", "zeile": 7}]}\n]\n`
const gitF = mkdtempSync(join(tmpdir(), 'mutankern-format-'))
try {
  mkdirSync(join(gitF, 'tools', 'mutationen'), { recursive: true })
  git(['init', '-q', '-b', 'zweig'], gitF)
  const schreibe = (n, t) => writeFileSync(join(gitF, 'tools', 'mutationen', n), t)
  const liesF = (n) => readFileSync(join(gitF, 'tools', 'mutationen', n), 'utf8')
  writeFileSync(join(gitF, 'a.ts'), A)
  schreibe('flach-alt.json', flach(1, 12))
  schreibe('aend-alt.json', mitAend(1, 15))
  git(['add', '.'], gitF)
  git(['commit', '-q', '-m', 'basis'], gitF)
  git(['update-ref', 'refs/remotes/origin/zug', 'HEAD'], gitF)
  schreibe('flach-neu.json', flach(2, 20))
  schreibe('aend-neu.json', mitAend(2, 30))
  git(['add', 'tools/mutationen'], gitF)
  git(['commit', '-q', '-m', 'zweig'], gitF)
  const f1 = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben'], { cwd: gitF, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('zwei Formate, je alte und neue Liste: alle vier verrutschten Anker auf der Ist-Zeile (alpha 2, beta 4), Exit 0, nichts ausgelassen', f1.status === 0 && liesF('flach-alt.json') === flach(1, 2) && liesF('flach-neu.json') === flach(2, 2) && liesF('aend-alt.json') === mitAend(1, 4) && liesF('aend-neu.json') === mitAend(2, 4) && /4 Anker neu verankert, 0 nicht verankerbar$/m.test(f1.stdout) && !/ausgelassen/.test(f1.stdout))
  schreibe('flach-neu.json', `[\n ${anker('mehrdeutig', 'a.ts', 'foo', null)},\n ${anker('verrutscht', 'a.ts', 'alpha', 9)}\n]\n`)
  const f2 = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben'], { cwd: gitF, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('neue Liste mit mehrdeutigem Anker ohne zeile: Exit 1, genau eine Meldung mit „mehrdeutig (3-mal)“, der verrutschte Nachbar wird trotzdem verankert', f2.status === 1 && f2.stderr.split('\n').filter((z) => z.includes('✖')).length === 1 && /✖ tools\/mutationen\/flach-neu\.json: a\.ts: Anker „foo“ \(ohne zeile\) bleibt: mehrdeutig \(3-mal\)/.test(f2.stderr) && /"name": "verrutscht".*"zeile": 2\}/.test(liesF('flach-neu.json')))
} finally {
  rmSync(gitF, { recursive: true, force: true })
}

// Prozess: Wegwerf-Ordner ohne git, alle Anker verankerbar -> Exit 0.
const wurzel = mkdtempSync(join(tmpdir(), 'mutankern-'))
try {
  mkdirSync(join(wurzel, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(wurzel, 'a.ts'), A)
  const datei = join(wurzel, 'tools', 'mutationen', 'x.json')
  writeFileSync(datei, alt2)
  const p = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess ohne git: Exit 0, Liste im Soll, Zeile nennt 2 verankert', p.status === 0 && readFileSync(datei, 'utf8') === soll2 && /2 Anker neu verankert, 0 nicht verankerbar/.test(p.stdout))
  // Mit <datei>: nur b.ts wird verankert; die Meldungen aus a.ts (mehrdeutig, tot) zählen nicht, Exit 0.
  writeFileSync(join(wurzel, 'b.ts'), B)
  writeFileSync(datei, alt1)
  const f = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben', 'b.ts'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit <datei> b.ts: Exit 0, nur der b.ts-Anker geändert, a.ts-Anker byte-gleich', f.status === 0 && readFileSync(datei, 'utf8') === alt1.replace('"zeile": 50', '"zeile": 2') && /1 Anker neu verankert, 0 nicht verankerbar/.test(f.stdout))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// N-837: mehrere Treffer im Nachbarbereich -> der Treffer, der den alten Abstand zu den Nachbarankern erhält; bei Gleichstand keine Wahl.
const wa = waehleNachAbstand
const nb = [{ alt: 10, neu: 2 }, { alt: 12, neu: 4 }]
pruefe('waehleNachAbstand: foo alt 11 zwischen uno (10 -> 2) und dos (12 -> 4), Treffer 3 und 8: Abweichung 0 gegen 10, Zeile 3 gewinnt', JSON.stringify(wa([3, 8], 11, nb)) === '{"zeile":3}' && JSON.stringify(wa([8, 3], 11, nb)) === '{"zeile":3}')
pruefe('waehleNachAbstand: ein Nachbar genügt (nur uno), nur der nächste zählt; Gleichstand (Nachbarn verschieden verschoben, Treffer 3 und 5) -> { gleich }, keine Nachbarn oder ein Kandidat -> null', JSON.stringify(wa([3, 8], 11, [{ alt: 10, neu: 2 }])) === '{"zeile":3}' && JSON.stringify(wa([3, 5], 11, [{ alt: 10, neu: 2 }, { alt: 12, neu: 6 }])) === '{"gleich":[3,5]}' && wa([3, 8], 11, []) === null && wa([3], 11, nb) === null && JSON.stringify(wa([8, 30], 11, [{ alt: 1, neu: 1 }, { alt: 10, neu: 2 }, { alt: 12, neu: 4 }])) === '{"zeile":8}')
// Kulisse d.ts (neuer Stand): 1 k, 2 uno, 3 foo, 4 dos, 5 bis 7 x, 8 foo. Alt: uno 10, foo 11, dos 12 (alle um 8 nach oben verrutscht); „foo“ steht zweimal im Nachbarbereich von 11.
const D = 'k\nuno\nfoo\ndos\nx\nx\nx\nfoo\n'
const dAnker = (name, suche, zeile) => `{"name": "${name}", "datei": "d.ts", "suche": "${suche}", "ersetze": "X", "zeile": ${zeile}}`
const dListe = (foo) => `[\n ${dAnker('uno', 'uno', 10)},\n ${dAnker('foo', 'foo', foo)},\n ${dAnker('dos', 'dos', 12)}\n]\n`
const dR = verankere(dListe(11), (p) => (p === 'd.ts' ? D : null))
pruefe('Mehrdeutigkeit mit klarer Abstands-Lösung (Treffer 3 und 8, Nachbarn uno 10 -> 2, dos 12 -> 4): foo 11 -> 3, uno 10 -> 2, dos 12 -> 4, keine Meldung', dR.fehler.length === 0 && dR.geaendert === 3 && nurZeilen(dR.text) === `[\n ${dAnker('uno', 'uno', 2)},\n ${dAnker('foo', 'foo', 3)},\n ${dAnker('dos', 'dos', 4)}\n]\n`)
// Unentschieden: dos steht zwei Zeilen weiter (Kulisse e.ts: 1 k, 2 uno, 3 foo, 4 x, 5 foo, 6 dos): uno um 8, dos um 6 verschoben, Treffer 3 und 5 gleich weit -> Meldung, Anker bleibt.
const E = 'k\nuno\nfoo\nx\nfoo\ndos\n'
const eListe = dListe(11).replaceAll('d.ts', 'e.ts')
const eR = verankere(eListe, (p) => (p === 'e.ts' ? E : null))
pruefe('Unentschieden (Treffer 3 und 5 gleich weit): foo bleibt auf 11, genau eine Meldung mit Mutant, Datei, beiden Kandidatenzeilen und dem Hinweis „gleich“', eR.text.includes(dAnker('foo', 'foo', 11).replace('d.ts', 'e.ts')) && eR.fehler.length === 1 && eR.fehler[0] === 'mehrdeutig: #foo Kandidaten Zeile 3, 5 (e.ts, Anker „foo“, alte zeile 11); Abstand zu den Nachbarankern gleich für Zeile 3, 5' && eR.geaendert === 2)
// Gleicher Suchtext zählt nicht als Nachbar: zwei Anker „foo“ (alt 11 und 13) in d.ts ohne weitere Nachbarn bleiben mehrdeutig.
const gleichText = verankere(`[\n ${dAnker('foo-a', 'foo', 11)},\n ${dAnker('foo-b', 'foo', 13)}\n]\n`, (p) => (p === 'd.ts' ? D : null))
pruefe('Anker mit demselben Suchtext sind keine Nachbarn: foo 11 und foo 13 bleiben beide, zwei Meldungen, nichts geändert', gleichText.geaendert === 0 && gleichText.fehler.length === 2 && gleichText.fehler.every((f) => f.startsWith('mehrdeutig: #foo-') && f.includes('Kandidaten Zeile 3, 8') && !f.includes('Abstand')))
pruefe('waehleNachAbstand: ein Nachbar auf derselben alten Zeile (Abstand 0) zählt als vorheriger: alt 11, Nachbar 11 -> 7, Treffer 7 und 20 -> 7', JSON.stringify(wa([20, 7], 11, [{ alt: 11, neu: 7 }])) === '{"zeile":7}')
// Alle Treffer fern der alten Zeile (je > 30): keine Wahl über die Nachbarn, die Meldung nennt die Treffer ohne Abstandshinweis. Kulisse f.ts: 1 uno, 2 foo, 3 x, 4 foo.
const F = 'uno\nfoo\nx\nfoo\n'
const fR = verankere(`[\n ${dAnker('uno', 'uno', 99).replace('d.ts', 'f.ts')},\n ${dAnker('foo', 'foo', 100).replace('d.ts', 'f.ts')}\n]\n`, (p) => (p === 'f.ts' ? F : null))
pruefe('Treffer 2 und 4 weit weg von zeile 100: foo bleibt auf 100, Meldung mit beiden Zeilen ohne Abstandshinweis, uno (99 -> 1) wird verankert', fR.geaendert === 1 && fR.text.includes('"zeile": 100}') && fR.fehler.length === 1 && fR.fehler[0] === 'mehrdeutig: #foo Kandidaten Zeile 2, 4 (f.ts, Anker „foo“, alte zeile 100)')

// Bezugsstand (N73, hier eingesteckt): e.ts 1 x, 2 foo, 3 bar, 4 foo; der Anker foo auf Zeile 2 passt, der Bezug weiß es besser.
const EB = 'x\nfoo\nbar\nfoo\n'
const mitBezug = (antwort) => verankere(`[\n ${anker('b', 'e.ts', 'foo', 2)}\n]\n`, (p) => (p === 'e.ts' ? EB : null), null, () => antwort)
const b4 = mitBezug({ zeile: 4 })
pruefe('Bezug nennt Zeile 4: der Anker folgt, obwohl Zeile 2 den Suchtext noch trägt', b4.geaendert === 1 && b4.text.includes('"zeile": 4, "zeilentext": "bar\\nfoo"}') && b4.fehler.length === 0)
const bu = mitBezug({ unklar: [4] }) // die alte Nummer 2 trifft noch
pruefe('Bezug ist unklar: Anker bleibt, Meldung mit Kandidaten und Grund', bu.geaendert === 0 && bu.fehler.length === 1 && bu.fehler[0].startsWith('mehrdeutig: #b Kandidaten Zeile 4 (e.ts') && bu.fehler[0].includes('passt nur noch zufällig'))
pruefe('Bezug ohne Nachfolgezeile: die Meldung sagt das', mitBezug({ unklar: [] }).fehler[0]?.startsWith('mehrdeutig: #b keine Nachfolgezeile (e.ts'))
pruefe('ohne Bezug (null) bleibt es bei der Zeilennummer', nurZeilen(mitBezug(null).text).includes('"zeile": 2}') && mitBezug(null).fehler.length === 0)

if (fehler.length) {
  console.error(`✗ mutationsanker-ankern: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-ankern: alle Fälle grün')
