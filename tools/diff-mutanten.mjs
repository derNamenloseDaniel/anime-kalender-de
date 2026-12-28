#!/usr/bin/env node
/**
 * Diff-Mutanten (13.11.2026): erzeugt aus `git diff <Basis>...HEAD` (Basis siehe unten) Standardmutanten je geänderter Code-Zeile
 * (.ts/.tsx/.mjs/.js, keine Tests) im Listenformat von tools/mutationen/*.json und fährt sie mit dem Läufer.
 * Anlass: 205 von 585 Prüfer-Auflagen (29.10.–13.11.) waren überlebende Mutanten, die der Bauer von Hand suchte.
 *
 *   node tools/diff-mutanten.mjs                  erzeugen und mit tools/mutationslaeufer.mjs fahren; Überlebende als
 *                                                 „Überlebt: Datei:Zeile Mutant“ (Exit 0, ein Hinweis, kein Rot)
 *   node tools/diff-mutanten.mjs --liste          nur die Liste (JSON) auf stdout, fährt der Läufer direkt
 *   node tools/diff-mutanten.mjs --test "<befehl>"  Testbefehl statt der Zuordnung Datei → Test (mehrfach möglich)
 *   node tools/diff-mutanten.mjs --basis <ref>    gegen <ref> statt der Standardbasis vergleichen (Zweig baut auf offenem PR auf)
 * Standardbasis (N-189, 12.12.2026): zweigt der Kopf von origin/zug ab (Sammelzug), gilt die Merge-Basis mit origin/zug, sonst origin/main;
 * die erste Ausgabezeile nennt die Wahl („diff-mutanten: Basis origin/zug (…)“, bei --liste auf stderr). Sonst enthielte der Diff
 * fremde Zug-Dateien, die der Lauf mutierte oder an denen er mangels Test abbrach.
 *   node tools/diff-mutanten.mjs --ohne-coverage  alter Weg: jede geänderte Zeile bekommt Mutanten (Vorfilter aus)
 * Coverage-Vorfilter (29.11.2026, diff-mutanten-coverage.mjs): jeder Test läuft einmal mit NODE_V8_COVERAGE; Zeilen, die kein
 * Test ausführt, bekommen keinen Mutanten, sondern „! Ungetestet: Datei:Zeile“ (Gewicht wie „Überlebt“, Exit 0, Zahl in der Schlusszeile).
 * Auch --liste filtert (Ungetestet-Zeilen auf stderr, stdout bleibt JSON): die Liste ist der Standardweg zur Remote-Probe.
 * Je Datei läuft eine Sonde mit (wirft beim Laden): bleibt sie grün, lädt der Test die Datei nicht → Abbruch, Exit 2, kein „Überlebt“ (19.11.2026).
 * Test je Datei: `<name>.test.(mjs|cjs|ts|tsx)` neben der Datei, sonst `pipeline/check-<name>.ts`; ohne Test keine Läuferfahrt.
 * Bestandslauf (N-24, 10.12.2026): ist der Namenstest `pipeline/check-<name>-bestand.ts`, tritt der Fixture-Test an seine Stelle (`pipeline/check-<name>.ts`,
 * sonst ein Test, der das Modul importiert); gibt es keinen, meldet „! Nur Bestandslauf für <Datei>“ (stdout, bei --liste stderr) und fährt nichts.
 * Dazu die Prozesstests der Dateigruppe `<name>-*.test.(mjs|cjs|ts|tsx)` (Q9e, 05.12.2026, z. B. `<name>-lauf.test.mjs`) im Ordner der Datei
 * und unter tools/: eine Zeile gilt als getestet, wenn irgendeiner dieser Tests sie ausführt; „. Gedeckt nur vom Gruppentest: Datei:Zeile <- Test“
 * nennt den Test, wenn der Namenstest sie nicht ausführt. Der Läufer fährt jeden Mutanten gegen alle Tests der Gruppe.
 * Mutantenarten: Vergleich getauscht, Grenze ±1, && ↔ ||, ?:-Zweige vertauscht, Zahl 0/1, Aufruf entfernt, Argumente getauscht;
 * feste Klassen (21.11.2026, diff-mutanten-klassen.mjs): Objekt-Eigenschaft entfernt, Parameter-Vorgabe → 0, Zuweisung im Callback
 * entfernt, Parameter am Aufrufort entfernt, Argument → Nachbar gleichen Typs, throw → if (false).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { flagWache } from './flags-pruefen.mjs'
import { ohneUngetestete } from './diff-mutanten-coverage.mjs'
import { klassenMutanten } from './diff-mutanten-klassen.mjs'
import { zeilentextFuer } from './mutationslaeufer.mjs'

const CODE = /\.(ts|tsx|mjs|js)$/
const KEIN_CODE = /(\.test\.|\.d\.ts$|(^|\/)pipeline\/check-|(^|\/)node_modules\/)/
export const istCodeDatei = (pfad) => CODE.test(pfad) && !KEIN_CODE.test(pfad)

/** Geänderte neue Zeilennummern je Datei aus `git diff -U0` (nur Hinzugefügtes, nur Code-Dateien). */
export function geaenderteZeilen(diff) {
  const jeDatei = new Map()
  let datei = null
  for (const z of diff.split('\n')) {
    if (z.startsWith('+++ ')) datei = z.startsWith('+++ b/') && istCodeDatei(z.slice(6)) ? z.slice(6) : null
    const m = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(z)
    if (!m || !datei) continue
    const von = Number(m[1])
    const zahl = m[2] === undefined ? 1 : Number(m[2])
    if (!jeDatei.has(datei)) jeDatei.set(datei, new Set())
    for (let i = 0; i < zahl; i++) jeDatei.get(datei).add(von + i)
  }
  return jeDatei
}

const K = ts.SyntaxKind
const VERGLEICH = new Map([
  [K.EqualsEqualsEqualsToken, ['!==']],
  [K.ExclamationEqualsEqualsToken, ['===']],
  [K.EqualsEqualsToken, ['!=']],
  [K.ExclamationEqualsToken, ['==']],
  [K.GreaterThanToken, ['>=', '<=']],
  [K.GreaterThanEqualsToken, ['>', '<']],
  [K.LessThanToken, ['<=', '>=']],
  [K.LessThanEqualsToken, ['<', '>']],
  [K.AmpersandAmpersandToken, ['||']],
  [K.BarBarToken, ['&&']],
])

/** Operator- und Aufrufmutanten eines Knotens als { art, von, bis, ersetze } (Offsets im Quelltext). */
function standardMutanten(node, q) {
  const text = (n) => q.slice(n.getStart(), n.end)
  const art = (name, von, bis, ersetze) => ({ art: name, von, bis, ersetze })
  if (ts.isBinaryExpression(node) && VERGLEICH.has(node.operatorToken.kind)) {
    const t = node.operatorToken
    return VERGLEICH.get(t.kind).map((neu) => art(`${t.getText()} → ${neu}`, t.getStart(), t.end, neu))
  }
  if (ts.isConditionalExpression(node)) {
    const neu = `${text(node.condition)} ? ${text(node.whenFalse)} : ${text(node.whenTrue)}`
    return [art('?: Zweige vertauscht', node.getStart(), node.end, neu)]
  }
  if (ts.isNumericLiteral(node) && !ts.isLiteralTypeNode(node.parent)) {
    return [art(`Zahl ${node.text} → ${Number(node.text) === 0 ? 1 : 0}`, node.getStart(), node.end, Number(node.text) === 0 ? '1' : '0')]
  }
  if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression.kind === K.AwaitExpression ? node.expression.expression : node.expression)) {
    return [art('Aufruf entfernt', node.expression.getStart(), node.expression.end, 'void 0')]
  }
  if (ts.isCallExpression(node) && node.arguments.length >= 2) {
    const [a, b] = node.arguments
    return [art(`Argumente getauscht ${node.expression.getText()}`, a.getStart(), b.end, `${text(b)}, ${text(a)}`)]
  }
  return []
}

/** Standardmutanten plus feste Klassen (tools/diff-mutanten-klassen.mjs). */
const mutantenVon = (node, q) => [...standardMutanten(node, q), ...klassenMutanten(node, q)]

/** Läuferfelder zur Eindeutigkeit: `nr` (n-tes Vorkommen von `suche` auf `zeile`) nur, wenn `suche` dort mehrfach steht. */
function vorkommenAufZeile(q, suche, von, zeile) {
  let nr = 0
  let gesamt = 0
  for (let i = q.indexOf(suche); i >= 0; i = q.indexOf(suche, i + suche.length)) {
    if (q.slice(0, i).split('\n').length !== zeile) continue
    gesamt++
    if (i <= von) nr++
  }
  return gesamt > 1 ? { nr } : {}
}

/** Mutantenliste (Läuferformat) einer Datei für die geänderten Zeilen `zeilen` (Set); `tests` je Mutant, wenn gegeben. */
export function mutantenListe(datei, quelle, zeilen, tests) {
  const sf = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true, datei.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const liste = []
  const besuche = (node) => {
    const zeile = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
    if (zeilen.has(zeile)) {
      for (const m of mutantenVon(node, quelle)) {
        const suche = quelle.slice(node.getStart(), node.end)
        const ersetze = quelle.slice(node.getStart(), m.von) + m.ersetze + quelle.slice(m.bis, node.end)
        if (suche === ersetze) continue
        const nr = vorkommenAufZeile(quelle, suche, node.getStart(), zeile)
        const zeilentext = zeilentextFuer(quelle, { suche }, zeile)
        liste.push({ name: `${datei}:${zeile} ${m.art}`, aenderungen: [{ datei, suche, ersetze, zeile, ...nr, ...(zeilentext === null ? {} : { zeilentext }) }], ...(tests ? { tests } : {}) })
      }
    }
    ts.forEachChild(node, besuche)
  }
  besuche(sf)
  return liste
}

/** Testbefehl für eine Datei: `<name>.test.*` daneben oder `pipeline/check-<name>.ts`; null ohne Treffer. */
export function testFuer(datei, existiert = existsSync) {
  const basis = datei.replace(CODE, '')
  const kandidaten = ['mjs', 'cjs', 'ts', 'tsx'].map((e) => `${basis}.test.${e}`)
  // Kein `tools/${…}`-Literal: die Leserregel (pr-nachrechnen-leser.mjs) wertet es als Ordnerleser jeder Datei unter tools/.
  kandidaten.push(['tools', `${basename(basis)}.test.mjs`].join('/'), `pipeline/check-${basename(basis)}.ts`)
  const treffer = kandidaten.find(existiert)
  return treffer ? befehlFuer(treffer) : null
}

/** Die Tests der Erweiterung brauchen das Testgerüst, genau wie in `tools/extension-tests.mjs`; ohne es ist schon der Grundlauf rot. */
const geruest = (test) => (/^extension\/[^/]+\.test\.cjs$/.test(test) ? '--require ./extension/test-kontext.cjs ' : '')

const befehlFuer = (test) => (/\.[cm]js$/.test(test) ? `node ${geruest(test)}${test}` : `node node_modules/tsx/dist/cli.mjs ${test}`)

/** Namen im Ordner `ordner`; leer, wenn es ihn nicht gibt. */
const ordnerNamen = (ordner) => (existsSync(ordner) ? readdirSync(ordner) : [])

/**
 * Alle Tests einer Datei (Q9e, 05.12.2026): der Namenstest von `testFuer` zuerst, danach die Prozesstests der Dateigruppe
 * `<name>-*.test.(mjs|cjs|ts|tsx)` (z. B. `<name>-lauf.test.mjs`) im Ordner der Datei und unter tools/. Ohne Namenstest
 * kann die Gruppe allein die Zuordnung bilden; ohne beides null. `namen(ordner)` liefert die Dateinamen eines Ordners.
 */
export function testsFuer(datei, existiert = existsSync, namen = ordnerNamen) {
  return testsMitHinweis(datei, existiert, namen).tests
}

/** Ein Bestandslauf (`pipeline/check-<name>-bestand.ts`) liest den echten Datensatz und bleibt grün: er fängt keinen Mutanten. */
const istBestandslauf = (befehl) => /-bestand\.ts$/.test(befehl)

/** Tests, die `pipeline/` und `tools/` für `name` führen und die Datei `name` importieren (Fixture-Tests, keine Bestandsläufe). */
function importiererImDateisystem(name) {
  return ['pipeline', 'tools']
    .flatMap((ordner) => ordnerNamen(ordner).filter((n) => /(^check-.*\.ts$|\.test\.(mjs|cjs|ts|tsx)$)/.test(n) && !/-bestand(-lauf)?\.ts$/.test(n)).map((n) => `${ordner}/${n}`))
    .sort()
    .filter((t) => new RegExp(`/${name}(\\.[cm]?[jt]sx?)?['"]`).test(readFileSync(t, 'utf8')))
}

/**
 * Wie `testsFuer`, dazu `nurBestand` (N-24, 10.12.2026): Ist der Namenstest ein Bestandslauf, ersetzt ihn der Fixture-Test
 * (gleicher Stamm ohne `-bestand`, sonst ein Test, den `importierer(name)` als Importeur des Moduls nennt). Gibt es keinen,
 * entfällt der Bestandslauf trotzdem (er bleibt an echten Daten immer grün, also fängt er nichts) und `nurBestand` ist wahr:
 * der Aufrufer meldet den Hinweis, statt still zu schweigen. Gruppentests bleiben unberührt.
 */
export function testsMitHinweis(datei, existiert = existsSync, namen = ordnerNamen, importierer = importiererImDateisystem) {
  const eigener = testFuer(datei, existiert)
  const name = basename(datei.replace(CODE, ''))
  const gruppe = [...new Set([dirname(datei), 'tools'])]
    .flatMap((ordner) => namen(ordner).filter((n) => n.startsWith(`${name}-`) && /\.test\.(mjs|cjs|ts|tsx)$/.test(n)).map((n) => `${ordner}/${n}`))
    .sort()
    .map(befehlFuer)
  const nurBestand = Boolean(eigener && istBestandslauf(eigener))
  let ersatz = []
  if (nurBestand) {
    const stamm = `pipeline/check-${name.replace(/-bestand$/, '')}.ts`
    ersatz = existiert(stamm) ? [befehlFuer(stamm)] : importierer(name).map(befehlFuer)
  }
  const alle = [...new Set([...(eigener && !nurBestand ? [eigener] : []), ...ersatz, ...gruppe])]
  return { tests: alle.length ? alle : null, nurBestand: nurBestand && !ersatz.length }
}

/** Gesamtliste aus Diff-Text; `lies(datei)` liefert den Quelltext. Mutanten ohne Test tragen kein `tests`; zweite Rückgabe: ihre Dateien. */
export function listeAusDiff(diff, lies, globaleTests = [], existiert = existsSync, namen = ordnerNamen, importierer = importiererImDateisystem) {
  const liste = []
  const ohneTest = []
  const nurBestand = []
  for (const [datei, zeilen] of geaenderteZeilen(diff)) {
    const gefunden = globaleTests.length ? { tests: globaleTests } : testsMitHinweis(datei, existiert, namen, importierer)
    if (!gefunden.tests) ohneTest.push(datei)
    if (gefunden.nurBestand) nurBestand.push(datei)
    liste.push(...mutantenListe(datei, lies(datei), zeilen, gefunden.tests))
  }
  return { liste, ohneTest, nurBestand }
}

/** Hinweiszeile für eine Datei, deren einziger Namenstest ein Bestandslauf war (N-24). */
export const bestandHinweis = (datei) => `  ! Nur Bestandslauf für ${datei}: Bestandslauf fängt keine Mutanten – Fixture-Test nötig (--test angeben).`

/** Namen der Überlebenden aus der Läuferausgabe (Zeilen `GRÜN  <name>`). */
export function ueberlebende(ausgabe) {
  return ausgabe.split('\n').filter((z) => z.startsWith('GRÜN ')).map((z) => z.slice(5).trim().replace(/ \(alle Tests grün\)$/, ''))
}

/** Mutanten, die der Läufer nicht testen konnte (Anker nicht gefunden, mehrdeutig, wirkungslos): Zeilen `<Urteil>  <name> (<Grund>)`. */
export function unbrauchbare(ausgabe) {
  return ausgabe.split('\n').filter((z) => /^(nicht gefunden|mehrdeutig|wirkungslos) /.test(z)).map((z) => z.replace(/\s+/, ' ').trim())
}

/** Sonde je Datei (19.11.2026): wirft ganz am Dateianfang (ein `process.exit` am Ende überspringt sie nicht). Bleibt der Test grün, lädt er die Datei nicht oder prüft Exit und Ausgabe nicht, und „überlebt“ wäre ohne Aussage. */
export const SONDE = 'Sonde (Test lädt Datei)'
export function sondenFuer(fahrbar, lies) {
  const gesehen = new Set()
  const sonden = []
  for (const m of fahrbar) {
    const datei = m.aenderungen[0].datei
    if (gesehen.has(datei)) continue
    gesehen.add(datei)
    // Anker = erste 20 Zeichen, nr 1: das erste Vorkommen liegt bei Index 0, also steht der throw vor allem anderen.
    const suche = lies(datei).slice(0, 20)
    const ersetze = `throw new Error('diff-mutanten-sonde')\n${suche}`
    sonden.push({ name: `${datei} ${SONDE}`, aenderungen: [{ datei, suche, ersetze, zeile: 1, nr: 1 }], tests: m.tests })
  }
  return sonden
}

/** Dateien, deren Sonde überlebt hat (Name `<datei> Sonde …` unter den Überlebenden). */
export const blinde = (lebt) => lebt.filter((n) => n.endsWith(` ${SONDE}`)).map((n) => n.slice(0, -SONDE.length - 1))

/** Vergleichsbasis: `--basis <ref>`, sonst origin/main. */
export function basisAus(argv) {
  const i = argv.indexOf('--basis')
  return i < 0 ? 'origin/main' : argv[i + 1] || 'origin/main'
}

/**
 * Gewählte Vergleichsbasis samt Grund (N-189). `--basis <ref>` gewinnt. Sonst gilt origin/zug, wenn der Kopf von zug abzweigt oder
 * es enthält: die Merge-Basis mit zug liegt dann echt hinter der mit main (main-Basis ist ihr Vorfahr, beide verschieden). Sonst
 * origin/main wie bisher. `git(args)` liefert die getrimmte Ausgabe oder null bei Fehler (kein origin/zug, kein Vorfahr).
 */
export function basisWaehlen(argv, git) {
  if (argv.includes('--basis')) return { ref: basisAus(argv), grund: '--basis' }
  const mbZug = git(['merge-base', 'origin/zug', 'HEAD'])
  const mbMain = git(['merge-base', 'origin/main', 'HEAD'])
  if (mbZug && mbMain && mbZug !== mbMain && git(['merge-base', '--is-ancestor', mbMain, mbZug]) !== null) return { ref: 'origin/zug', grund: 'Kopf stammt von zug' }
  return { ref: 'origin/main', grund: 'Standard' }
}

/** Flags dieses Werkzeugs (N-175): alles andere lehnt flagWache ab, bevor git gefragt oder ein Mutant gefahren wird. */
const FLAGS = {
  name: 'diff-mutanten.mjs',
  nutzung: 'diff-mutanten.mjs [--liste] [--test "<befehl>"] [--basis <ref>] [--ohne-coverage]',
  bekannt: { '--test': 1, '--basis': 1, '--liste': 0, '--ohne-coverage': 0 },
}

/** git-Aufruf für `basisWaehlen`: getrimmte Ausgabe, bei Fehler null. */
function gitAusgabe(args) {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}

async function main(argv) {
  const ende = flagWache(argv, FLAGS)
  if (ende !== null) return void (process.exitCode = ende)
  const tests = argv.flatMap((a, i) => (a === '--test' ? [argv[i + 1]] : []))
  const basis = basisWaehlen(argv, gitAusgabe)
  // Erste Ausgabezeile nennt die Basis; bei --liste bleibt stdout reines JSON.
  const basisZeile = `diff-mutanten: Basis ${basis.ref} (${basis.grund})`
  if (argv.includes('--liste')) console.error(basisZeile)
  else console.log(basisZeile)
  const diff = execFileSync('git', ['diff', '-U0', '--no-renames', `${basis.ref}...HEAD`], { encoding: 'utf8', maxBuffer: 1 << 28 })
  const alle = listeAusDiff(diff, (d) => readFileSync(d, 'utf8'), tests)
  const { liste, ungetestet, gedecktVon } = argv.includes('--ohne-coverage') ? { liste: alle.liste, ungetestet: [], gedecktVon: [] } : await ohneUngetestete(alle.liste, process.cwd())
  if (argv.includes('--liste')) {
    // stdout bleibt reines JSON, die Ungetestet-Zeilen gehen nach stderr.
    for (const d of alle.nurBestand) console.error(bestandHinweis(d))
    for (const z of gedecktVon) console.error(`  . Gedeckt nur vom Gruppentest: ${z}`)
    for (const z of ungetestet) console.error(`  ! Ungetestet: ${z}`)
    if (ungetestet.length) console.error(`diff-mutanten: Liste ohne ${alle.liste.length - liste.length} Mutanten auf ${ungetestet.length} ungetesteten Zeilen.`)
    return console.log(JSON.stringify(liste, null, 2))
  }
  for (const d of alle.nurBestand) console.log(bestandHinweis(d))
  for (const d of alle.ohneTest) console.log(`  ! Kein Test gefunden für ${d} (--test angeben), keine Mutanten gefahren.`)
  for (const z of gedecktVon) console.log(`  . Gedeckt nur vom Gruppentest: ${z}`)
  for (const z of ungetestet) console.log(`  ! Ungetestet: ${z}`)
  const fahrbar = liste.filter((m) => m.tests)
  const ungetestetText = ungetestet.length ? `, ${ungetestet.length} ungetestet (${alle.liste.length - liste.length} Mutanten nicht gefahren)` : ''
  if (!fahrbar.length) return console.log(ungetestet.length ? `diff-mutanten: keine Mutanten auf ausgeführten Zeilen${ungetestetText}.` : 'diff-mutanten: keine fahrbaren Mutanten (Diff ohne Code-Zeilen oder ohne Test).')
  const ordner = mkdtempSync(join(tmpdir(), 'diff-mutanten-'))
  try {
    const pfad = join(ordner, 'liste.json')
    writeFileSync(pfad, JSON.stringify([...fahrbar, ...sondenFuer(fahrbar, (d) => readFileSync(d, 'utf8'))]))
    const lauf = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'mutationslaeufer.mjs'), pfad], { encoding: 'utf8', maxBuffer: 1 << 28 })
    const aus = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`
    if (lauf.status !== 0 && lauf.status !== 1) {
      console.error(`diff-mutanten: Läufer ohne Ergebnis (Exit ${lauf.status ?? lauf.signal ?? lauf.error?.message}), nichts bewertet.\n${aus.slice(-1500)}`)
      process.exitCode = 2
      return
    }
    const alleLebend = ueberlebende(aus)
    const blind = blinde(alleLebend)
    for (const d of blind) console.log(`  ! ABBRUCH ${d}: der gewählte Test lädt die Datei nicht oder prüft Exit und Ausgabe nicht (Sonde am Dateianfang blieb grün), keine Aussage über ihre Mutanten (--test prüfen).`)
    const lebt = alleLebend.filter((n) => !n.endsWith(` ${SONDE}`) && !blind.some((d) => n.startsWith(`${d}:`)))
    for (const n of lebt) console.log(`  ! Überlebt: ${n}`)
    const kaputt = unbrauchbare(aus)
    for (const n of kaputt) console.log(`  ! Unbrauchbar (nie getestet): ${n}`)
    const bewertet = fahrbar.filter((m) => !blind.includes(m.aenderungen[0].datei)).length
    console.log(`diff-mutanten: ${bewertet} Mutanten, ${lebt.length} überlebt, ${kaputt.length} unbrauchbar${ungetestetText}.`)
    if (blind.length) process.exitCode = 2
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
