/** Tests für tools/mutationsanker-schieben.mjs (Option --schieben von tools/mutationsanker.mjs). */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankerDerDatei, auszulassende, neueListenNachsatz, neueListen, nullHinweis, schiebeAlle, schiebeListeText } from './mutationsanker-schieben.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

// Endstand von a.ts nach Einfügung zweier Zeilen vor der alten Zeile 3 (alt: foo foo foo bar foo).
const NEU = 'foo\nfoo\nneu1\nneu2\nfoo\nbar\nfoo\n'
const lies = (p) => ({ 'a.ts': NEU, 'b.ts': 'foo\nfoo\nfoo\nfoo\nfoo\nfoo\n' })[p.replace(/^\.\//, '')] ?? null
const liste = (z1, z2, z3, z4, z5, z6) => `[
 {"name": "Kontrolle", "aenderungen": []},
 {"name": "a-flach-1", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": ${z1}},
 {"name": "a-flach-2", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": ${z2}},
 {"name": "a-vorher-1", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": 1},
 {"name": "a-vorher-2", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": 2},
 {"name": "a-punkt", "datei": "./a.ts", "suche": "foo", "ersetze": "X", "zeile": ${z6}},
 {"name": "b-fremd-1", "datei": "b.ts", "suche": "foo", "ersetze": "X", "zeile": 5},
 {"name": "b-fremd-2", "datei": "./b.ts", "suche": "foo", "ersetze": "X", "zeile": 6},
 {"name": "mehrere", "aenderungen": [
   {"datei": "a.ts", "suche": "bar", "ersetze": "Y", "zeile": ${z3}},
   {"datei": "a.ts", "suche": "foo", "ersetze": "Y", "zeile": ${z4}},
   {"datei": "b.ts", "suche": "foo", "ersetze": "Y", "zeile": ${z5}}]},
 {"name": "ohne-zeile", "datei": "a.ts", "suche": "bar", "ersetze": "Z"}
]
`
const alt = liste(3, 5, 4, 5, 3, 3)
const soll = liste(5, 7, 6, 7, 3, 5)

const r = schiebeListeText(alt, 'a.ts', 3, 2, lies)
pruefe('+2 ab Zeile 3: Text gleich Soll (nur die fünf Zahlen der Zieldatei ab m ändern sich)', r.text === soll)
pruefe('fünf Anker verschoben (auch "./a.ts"), kein Fehler', r.geschoben === 5 && r.fehler.length === 0)
pruefe('Anker vor m (Zeile 1 und 2) bleiben', r.text.includes('"a-vorher-1", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": 1}') && r.text.includes('"a-vorher-2", "datei": "a.ts", "suche": "foo", "ersetze": "X", "zeile": 2}'))
pruefe('Anker anderer Datei (b.ts, auch ./b.ts und in aenderungen) bleiben', r.text.includes('"b-fremd-1", "datei": "b.ts", "suche": "foo", "ersetze": "X", "zeile": 5}') && r.text.includes('"datei": "./b.ts", "suche": "foo", "ersetze": "X", "zeile": 6}') && r.text.includes('"datei": "b.ts", "suche": "foo", "ersetze": "Y", "zeile": 3}'))
pruefe('Zeile genau m zählt mit (>=): im Soll-Stand liegen Anker auf 5, 6, 7, 7: ab 5 fünf, ab 6 drei', schiebeListeText(soll, 'a.ts', 5, 0, lies).geschoben === 5 && schiebeListeText(soll, 'a.ts', 6, 0, lies).geschoben === 3)

// Negativ: Rückweg liefert den Ausgangstext (Quelle dazu: alter Stand ohne die zwei Zeilen).
const ALT_QUELLE = 'foo\nfoo\nfoo\nbar\nfoo\n'
const zurueck = schiebeListeText(soll, 'a.ts', 5, -2, (p) => (p.endsWith('a.ts') ? ALT_QUELLE : lies(p)))
pruefe('n negativ: Rückweg ergibt den Ausgangstext', zurueck.text === alt && zurueck.fehler.length === 0)

// Prüfung nach dem Schieben: falscher Betrag trifft die Zeile nicht.
const falsch = schiebeListeText(alt, 'a.ts', 3, 1, lies)
pruefe('falscher Betrag (+1 statt +2): Fehler je verschobenem Anker, die nicht treffen', falsch.fehler.length === 5 && falsch.fehler[0] === 'a.ts: Anker „foo“ trifft nicht auf Zeile 4 (vorher 3)')
pruefe('Ziel unter Zeile 1 nach dem Schieben: Fehler', schiebeListeText(alt, 'a.ts', 3, -3, lies).fehler.length > 0)
pruefe('Zieldatei fehlt: Fehler statt Wurf', schiebeListeText(alt, 'a.ts', 3, 2, () => null).fehler.length === 5)
pruefe('Liste ohne Treffer: Text unverändert, nichts geschoben', schiebeListeText(alt, 'c.ts', 1, 5, lies).text === alt && schiebeListeText(alt, 'c.ts', 1, 5, lies).geschoben === 0)

// Geschweifte Klammern und maskierte Anführungszeichen in Strings stören die Objektsuche nicht.
const klammer = '[{"name":"k","datei":"a.ts","suche":"bar","ersetze":"q\\"}{\\\\","zeile":4},{"name":"k2","datei":"a.ts","suche":"bar","ersetze":"}","zeile":4}]'
const kr = schiebeListeText(klammer, 'a.ts', 3, 2, lies)
pruefe('Strings mit \\" und Klammern: beide Anker geschoben, Rest byte-gleich', kr.geschoben === 2 && kr.text === klammer.replaceAll('"zeile":4', '"zeile":6'))

const trick = '[{"name":"t","datei":"a.ts","suche":"bar","ersetze":"\\"zeile\\": 4","zeile":4}]'
pruefe('maskiertes "zeile": im ersetze-Text bleibt, nur der Schlüssel wandert', schiebeListeText(trick, 'a.ts', 3, 2, lies).text === trick.replace('"zeile":4}', '"zeile":6}'))

// Mehrere Listen: nur geänderte werden geschrieben.
const geschrieben = {}
const ganz = schiebeAlle(['l1.json', 'l2.json', 'weg.json'], 'a.ts', 3, 2, (p) => ({ 'l1.json': alt, 'l2.json': '[{"name":"x","datei":"b.ts","suche":"foo","ersetze":"X","zeile":9}]' })[p] ?? lies(p), (n, t) => { geschrieben[n] = t })
pruefe('schiebeAlle: nur l1 geschrieben, fünf Anker, kein Fehler', JSON.stringify(Object.keys(geschrieben)) === '["l1.json"]' && geschrieben['l1.json'] === soll && ganz.geschoben === 5 && ganz.fehler.length === 0)

// N-3: Listen, die der Zweig neu anlegt, stehen schon im Endstand (Zeilen nach der Einfügung geschrieben) und bleiben beim Schieben byte-gleich.
const geschriebenNeu = {}
const mitNeuen = schiebeAlle(['l1.json', 'neu1.json', 'neu2.json'], 'a.ts', 3, 2, (p) => ({ 'l1.json': alt, 'neu1.json': soll, 'neu2.json': soll })[p] ?? lies(p), (n, t) => { geschriebenNeu[n] = t }, new Set(['neu1.json', 'neu2.json']))
pruefe('schiebeAlle mit zwei neuen Listen: nur l1 geschrieben, nur ihre fünf Anker gezählt, kein Fehler', JSON.stringify(Object.keys(geschriebenNeu)) === '["l1.json"]' && mitNeuen.geschoben === 5 && mitNeuen.fehler.length === 0)
pruefe('neueListen: Liste im Basisbaum ist alt, Liste außerhalb ist neu (zwei Fälle je Rolle)', [...neueListen(['tools/mutationen/a.json', 'tools/mutationen/b.json', 'tools/mutationen/n1.json', 'tools/mutationen/n2.json'], ['tools/mutationen/a.json', 'tools/mutationen/b.json', 'README.md'])].join() === 'tools/mutationen/n1.json,tools/mutationen/n2.json')
pruefe('neueListen: leerer Basisbaum = alle neu', neueListen(['tools/mutationen/a.json', 'tools/mutationen/b.json'], []).size === 2)

// Prozess mit echtem git (K20): Basis origin/zug hat x.json; der Zweig legt n1.json (committet) und n2.json (unversioniert) im Endstand an.
const gitW = mkdtempSync(join(tmpdir(), 'mutschieb-git-'))
const gitT = (args, cwd) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 60000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
try {
  mkdirSync(join(gitW, 'tools', 'mutationen'), { recursive: true })
  gitT(['init', '-q', '-b', 'zweig'], gitW)
  writeFileSync(join(gitW, 'a.ts'), 'foo\nfoo\nfoo\nbar\nfoo\n')
  writeFileSync(join(gitW, 'tools', 'mutationen', 'x.json'), alt)
  gitT(['add', '.'], gitW)
  gitT(['commit', '-q', '-m', 'basis'], gitW)
  gitT(['update-ref', 'refs/remotes/origin/zug', 'HEAD'], gitW)
  writeFileSync(join(gitW, 'a.ts'), NEU)
  writeFileSync(join(gitW, 'tools', 'mutationen', 'n1.json'), soll)
  gitT(['add', 'a.ts', 'tools/mutationen/n1.json'], gitW)
  gitT(['commit', '-q', '-m', 'zweig'], gitW)
  writeFileSync(join(gitW, 'tools', 'mutationen', 'n2.json'), soll)
  const skript = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
  const g = spawnSync(process.execPath, [skript, '--schieben', 'a.ts', '3', '2'], { cwd: gitW, encoding: 'utf8', timeout: 60000, windowsHide: true })
  const lese = (n) => readFileSync(join(gitW, 'tools', 'mutationen', n), 'utf8')
  pruefe('Prozess mit git: alte Liste x geschoben, Exit 0, Zeile nennt zwei ausgelassene neue Listen', g.status === 0 && lese('x.json') === soll && /5 Anker in a\.ts ab Zeile 3 um 2 verschoben, 0 treffen nicht, 2 neue Listen ausgelassen/.test(g.stdout))
  pruefe('Prozess mit git: neue Listen n1 (committet) und n2 (unversioniert) byte-gleich', lese('n1.json') === soll && lese('n2.json') === soll)
} finally {
  rmSync(gitW, { recursive: true, force: true })
}

// Fallback: origin/zug ohne Listen im Baum sagt nichts über „neu“, dann gilt origin/main (sonst gälten alle Listen als neu und nichts würde geschoben).
const gitF = mkdtempSync(join(tmpdir(), 'mutschieb-fallback-'))
try {
  mkdirSync(join(gitF, 'tools', 'mutationen'), { recursive: true })
  gitT(['init', '-q', '-b', 'zweig'], gitF)
  writeFileSync(join(gitF, 'LIESMICH.txt'), 'leer\n')
  gitT(['add', 'LIESMICH.txt'], gitF)
  gitT(['commit', '-q', '-m', 'ohne Listen'], gitF)
  gitT(['update-ref', 'refs/remotes/origin/zug', 'HEAD'], gitF)
  writeFileSync(join(gitF, 'a.ts'), 'foo\nfoo\nfoo\nbar\nfoo\n')
  writeFileSync(join(gitF, 'tools', 'mutationen', 'x.json'), alt)
  writeFileSync(join(gitF, 'tools', 'mutationen', 'y.json'), alt)
  gitT(['add', '.'], gitF)
  gitT(['commit', '-q', '-m', 'mit Listen'], gitF)
  gitT(['update-ref', 'refs/remotes/origin/main', 'HEAD'], gitF)
  writeFileSync(join(gitF, 'a.ts'), NEU)
  writeFileSync(join(gitF, 'tools', 'mutationen', 'n1.json'), soll)
  const skript = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
  const h = spawnSync(process.execPath, [skript, '--schieben', 'a.ts', '3', '2'], { cwd: gitF, encoding: 'utf8', timeout: 60000, windowsHide: true })
  const lese = (n) => readFileSync(join(gitF, 'tools', 'mutationen', n), 'utf8')
  pruefe('Fallback origin/main: x und y geschoben, n1 (neu gegenüber main) byte-gleich, eine neue Liste ausgelassen', h.status === 0 && lese('x.json') === soll && lese('y.json') === soll && lese('n1.json') === soll && /10 Anker.*1 neue Listen ausgelassen/.test(h.stdout))
} finally {
  rmSync(gitF, { recursive: true, force: true })
}

// Prozess: CLI im Wegwerf-Ordner.
const wurzel = mkdtempSync(join(tmpdir(), 'mutschieb-'))
try {
  mkdirSync(join(wurzel, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(wurzel, 'a.ts'), NEU)
  writeFileSync(join(wurzel, 'b.ts'), 'foo\nfoo\nfoo\nfoo\nfoo\nfoo\n')
  const datei = join(wurzel, 'tools', 'mutationen', 'x.json')
  writeFileSync(datei, alt)
  const skript = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
  const fahre = (...a) => spawnSync(process.execPath, [skript, '--schieben', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  const f = fahre('a.ts', '3', '1')
  pruefe('Prozess falscher Betrag: Exit 1, Fehlerzeile', f.status === 1 && f.stderr.includes('trifft nicht auf Zeile 4'))
  writeFileSync(datei, alt)
  const g = fahre('a.ts', '3', '2')
  pruefe('Prozess richtiger Betrag: Exit 0, Zeile mit Zahl, Liste geschrieben', g.status === 0 && /5 Anker in a\.ts ab Zeile 3 um 2 verschoben, 0 treffen nicht/.test(g.stdout) && readFileSync(datei, 'utf8') === soll)
  writeFileSync(join(wurzel, 'a.ts'), ALT_QUELLE)
  const z = fahre('a.ts', '5', '-2')
  pruefe('Prozess negatives n: Exit 0, Liste wieder im Ausgangstext', z.status === 0 && readFileSync(datei, 'utf8') === alt)
  pruefe('Prozess ohne Argumente: Exit 2', fahre('a.ts').status === 2)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Echte Listenform (Ausschnitt aus der Liste zu PR 6683): zwei Anker auf Zeile 136, eine Zeile bei 70 eingefügt. ab = 137 (Zeile NACH der
// Einfügung statt der Einfügestelle) verschiebt 0 Anker und muss die Anker der Datei mit ihren Zeilen nennen; ab = 70 verschiebt beide.
const REAL = `[
  { "name": "Kontrolle (unmutiert)", "aenderungen": [], "tests": ["node tools/quellen-fristen-takt.test.mjs"] },
  { "name": "Frist 90 -> 30", "aenderungen": [{ "datei": "tools/quellen-fristen.mjs", "zeile": 136, "suche": "'anisearch-cover-eigen': 90,", "ersetze": "'anisearch-cover-eigen': 30," }], "tests": ["node tools/quellen-fristen-takt.test.mjs"] },
  { "name": "Frist 90 -> 4 (Standard)", "aenderungen": [{ "datei": "tools/quellen-fristen.mjs", "zeile": 136, "suche": "'anisearch-cover-eigen': 90,", "ersetze": "'anisearch-cover-eigen': 4," }], "tests": ["node tools/quellen-fristen-takt.test.mjs"] },
  { "name": "leer-Ausnahme", "aenderungen": [{ "datei": "tools/quellen-leer.mjs", "zeile": 21, "suche": "  'anilist-voices':\\n", "ersetze": "  'anilist-voices-x':\\n" }], "tests": ["npx tsx tools/quellen-leer.test.ts"] }
]
`
// Endstand: der Suchtext steht nach der Einfügung auf Zeile 137.
const realQuelle = () => Array.from({ length: 140 }, (_, i) => (i === 136 ? "  'anisearch-cover-eigen': 90," : `// z${i + 1}`)).join('\n') + '\n'
const liesReal = (p) => (p === 'x.json' ? REAL : realQuelle())
const rn = schiebeAlle(['x.json'], 'tools/quellen-fristen.mjs', 137, 1, liesReal, () => {})
const ank = ankerDerDatei(['x.json'], 'tools/quellen-fristen.mjs', liesReal)
pruefe('Echtform ab 137: 0 verschoben, beide Anker der Datei als unberührt gemeldet (der fremde nicht)', rn.geschoben === 0 && ank.length === 2 && ank.every((u) => u.includes('auf Zeile 136') && u.startsWith('x.json: tools/quellen-fristen.mjs:')))
const hinweis = nullHinweis('tools/quellen-fristen.mjs', 137, ank)
pruefe('Hinweis nennt ab und je Anker die Zeile', hinweis.length === 3 && hinweis[0].includes('>= 137') && hinweis[1].includes('auf Zeile 136'))
pruefe('kein Anker der Datei: kein Hinweis', nullHinweis('tools/andere.mjs', 3, ankerDerDatei(['x.json'], 'tools/andere.mjs', liesReal)).length === 0)
const ohneZ = ankerDerDatei(['x.json'], 'a.ts', (p) => (p === 'x.json' ? alt : null))
pruefe('Anker ohne zeile wird als "ohne Zeile" genannt, die mit Zeile mit ihrer Zahl', ohneZ.filter((u) => u.endsWith('ohne Zeile')).length === 1 && ohneZ.some((u) => u.endsWith('auf Zeile 3')))
const rw = schiebeAlle(['x.json'], 'tools/quellen-fristen.mjs', 70, 1, liesReal, () => {})
pruefe('Echtform ab 70: beide Anker verschoben', rw.geschoben === 2)
const wReal = mkdtempSync(join(tmpdir(), 'mutschieb-real-'))
try {
  mkdirSync(join(wReal, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(wReal, 'tools', 'quellen-fristen.mjs'), realQuelle())
  writeFileSync(join(wReal, 'tools', 'mutationen', 'real.json'), REAL)
  const skriptR = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
  const n = spawnSync(process.execPath, [skriptR, '--schieben', './tools/quellen-fristen.mjs', '137', '1'], { cwd: wReal, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess Echtform ab 137: Exit 0, "0 Anker", Hinweis mit beiden Zeilen-136-Ankern auf stderr, Liste unverändert', n.status === 0 && /0 Anker in/.test(n.stdout) && (n.stderr.match(/auf Zeile 136/g) ?? []).length === 2 && n.stderr.includes('Hinweis: kein Anker') && readFileSync(join(wReal, 'tools', 'mutationen', 'real.json'), 'utf8') === REAL)
  const m = spawnSync(process.execPath, [skriptR, '--schieben', 'tools/quellen-fristen.mjs', '70', '1'], { cwd: wReal, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess Echtform ab 70: Exit 0, 2 Anker, beide auf 137, kein Hinweis', m.status === 0 && /2 Anker in/.test(m.stdout) && (readFileSync(join(wReal, 'tools', 'mutationen', 'real.json'), 'utf8').match(/"zeile": 137/g) ?? []).length === 2 && !m.stderr.includes('Hinweis'))
} finally {
  rmSync(wReal, { recursive: true, force: true })
}

// N-310: Schalter --mit-neuen. Reine Funktionen, je zwei Glieder (neue/alte Liste, mit/ohne Schalter).
const listenN = ['tools/mutationen/a.json', 'tools/mutationen/n1.json']
const basisN = ['tools/mutationen/a.json']
pruefe('auszulassende ohne Schalter: nur die neue Liste n1', [...auszulassende(listenN, basisN, false)].join() === 'tools/mutationen/n1.json')
pruefe('auszulassende mit Schalter: nichts', auszulassende(listenN, basisN, true).size === 0)
pruefe('auszulassende ohne lesbare Basis: nichts (auch ohne Schalter)', auszulassende(listenN, null, false).size === 0)
pruefe('Nachsatz: ausgelassen nennt den Schalter; mitbearbeitet nennt die Zahl; keine neuen: leer', neueListenNachsatz(2, 0) === ', 2 neue Listen ausgelassen (mit --mit-neuen werden sie mitbearbeitet)' && neueListenNachsatz(0, 3) === ', 3 neue Listen mitbearbeitet (--mit-neuen)' && neueListenNachsatz(0, 0) === '' && neueListenNachsatz(1, 0).startsWith(', 1 neue Listen ausgelassen') && neueListenNachsatz(0, 1) === ', 1 neue Listen mitbearbeitet (--mit-neuen)')
const mitSchalter = {}
const rN = schiebeAlle(['a.json', 'n1.json'], 'a.ts', 3, 2, (p) => ({ 'a.json': alt, 'n1.json': alt })[p] ?? lies(p), (n, t) => { mitSchalter[n] = t }, auszulassende(['a.json', 'n1.json'], ['a.json'], true))
pruefe('schiebeAlle mit Schalter: alte und neue Liste geschoben (zehn Anker), beide im Soll', rN.geschoben === 10 && mitSchalter['a.json'] === soll && mitSchalter['n1.json'] === soll)

// Prozess mit echtem git: x.json im Basisbaum, n1.json (committet) und n2.json (unversioniert) neu, alle im Vor-Einfüge-Stand; --mit-neuen schiebt alle drei.
const gitM = mkdtempSync(join(tmpdir(), 'mutschieb-neu-'))
try {
  mkdirSync(join(gitM, 'tools', 'mutationen'), { recursive: true })
  gitT(['init', '-q', '-b', 'zweig'], gitM)
  writeFileSync(join(gitM, 'a.ts'), 'foo\nfoo\nfoo\nbar\nfoo\n')
  writeFileSync(join(gitM, 'tools', 'mutationen', 'x.json'), alt)
  gitT(['add', '.'], gitM)
  gitT(['commit', '-q', '-m', 'basis'], gitM)
  gitT(['update-ref', 'refs/remotes/origin/zug', 'HEAD'], gitM)
  writeFileSync(join(gitM, 'tools', 'mutationen', 'n1.json'), alt)
  gitT(['add', 'tools/mutationen/n1.json'], gitM)
  gitT(['commit', '-q', '-m', 'neue Liste'], gitM)
  writeFileSync(join(gitM, 'tools', 'mutationen', 'n2.json'), alt)
  writeFileSync(join(gitM, 'a.ts'), NEU)
  const skriptM = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
  const leseM = (n) => readFileSync(join(gitM, 'tools', 'mutationen', n), 'utf8')
  const ohne = spawnSync(process.execPath, [skriptM, '--schieben', 'a.ts', '3', '2'], { cwd: gitM, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess ohne Schalter: x geschoben, n1 und n2 unberührt, Zeile nennt --mit-neuen', ohne.status === 0 && leseM('x.json') === soll && leseM('n1.json') === alt && leseM('n2.json') === alt && /2 neue Listen ausgelassen \(mit --mit-neuen/.test(ohne.stdout))
  writeFileSync(join(gitM, 'tools', 'mutationen', 'x.json'), alt)
  const mit = spawnSync(process.execPath, [skriptM, '--schieben', 'a.ts', '3', '2', '--mit-neuen'], { cwd: gitM, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen (hinter den Werten): x, n1 und n2 geschoben (alle drei im Soll), Exit 0', mit.status === 0 && leseM('x.json') === soll && leseM('n1.json') === soll && leseM('n2.json') === soll && /2 neue Listen mitbearbeitet/.test(mit.stdout))
  for (const n of ['x.json', 'n1.json', 'n2.json']) writeFileSync(join(gitM, 'tools', 'mutationen', n), alt)
  const vorn = spawnSync(process.execPath, [skriptM, '--mit-neuen', '--schieben', 'a.ts', '3', '2'], { cwd: gitM, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen vor --schieben: gleiche Wirkung (n1 im Soll)', vorn.status === 0 && leseM('x.json') === soll && leseM('n1.json') === soll && leseM('n2.json') === soll)
  for (const n of ['x.json', 'n1.json', 'n2.json']) writeFileSync(join(gitM, 'tools', 'mutationen', n), alt)
  const zwischen = spawnSync(process.execPath, [skriptM, '--schieben', '--mit-neuen', 'a.ts', '3', '2'], { cwd: gitM, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess mit --mit-neuen zwischen --schieben und den Werten: Schalter ist kein Zielname, alle drei im Soll', zwischen.status === 0 && leseM('x.json') === soll && leseM('n1.json') === soll && leseM('n2.json') === soll)
} finally {
  rmSync(gitM, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-schieben: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-schieben: alle Fälle grün')
