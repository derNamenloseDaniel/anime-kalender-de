#!/usr/bin/env node
/**
 * Wächter: die echte Uhr (`new Date()`, `Date()`, `Date.now`) in Testdateien darf nur weniger werden.
 * Eine Prüfung gegen die echte Uhr wird am UTC-Tageswechsel oder zur Sendestunde rot, ohne dass jemand etwas geändert hat
 * (main war am 19.10.2026 so einen Montag lang rot). Neue Tests nehmen eine feste Zeit (`tools/feste-uhr.ts`).
 * Auch die Umgehungen zählen: `globalThis['Date']`, ein Alias (`const D = Date`, `const { now } = Date`; die Bindung zählt einmal)
 * und `Reflect.construct(Date, [])` ohne Argumente; Klammern, `as`, `<T>`, `!` und `satisfies` darum herum werden ausgepackt.
 * Eigene Grenze `erlaubtIndirekt`: `todayIso()`/`nowHhMm()` ohne Argument aus shared/time.ts lesen intern `new Date()`; die direkte
 * Zählung sah sie nicht (Lücke, 01.12.2026: 46 Aufrufe in 23 Dateien). Auch `zeit.todayIso()` und `{ todayIso as heute }` zählen.
 * Eigene Grenze `erlaubtVorgabe` (02.12.2026): Funktionen mit Uhr-Vorgabe im Parameter (`jetzt = new Date()`, `= Date.now()`, `= todayIso()`)
 * lesen die echte Uhr, wenn ein Test das Argument weglässt. Gemeldet wird jeder Testaufruf `f(…)`/`x.f(…)`, dessen Argumentzahl die Position
 * des Uhr-Parameters nicht erreicht. Bewusst nur nach Namen (kein Typchecker, ein Lauf ~6 s): ein Name zählt nur, wenn alle seine Definitionen
 * in Nicht-Test-Quellen die Vorgabe an derselben Position tragen; definiert die Testdatei den Namen selbst, zählt er dort nicht; Aufrufe mit Spread
 * zählen nicht. Nicht erfasst: Optionen-Objekte (`{ jetzt = Date.now() } = {}`), Funktionen als Wert (`.map(f)`).
 * Eigene Grenze `erlaubtLaufzeit` (10.12.2026, PR 6420 rot an einem Laufzeitverhältnis): `performance.now`, `process.hrtime` (auch `.bigint`,
 * `globalThis.performance`, Bindung `const { now } = performance`, `import { hrtime } from 'node:process'`) messen Zeit, die mit der Last des Läufers schwankt.
 * Ausnahme nur mit Kommentar `laufzeit-echt: <Grund>` in der Zeile (`uhr-echt:` befreit hier nicht); nur Syntaxbaum, Browser-Code in Strings zählt nicht.
 * Nicht erfasst: Date als Objektwert, Parameter-Vorgabe an Funktionen als Argument, `window.Date`/`self.Date`, `{ Date: D } = globalThis`,
 * `let D; D = Date`, `(0, Date)()`, `Date.call()`.
 * Gezählt wird im Syntaxbaum aller getrackten `*.test.*`-Dateien und aller Einträge von tools/check-logic-liste.txt.
 * Misst der Test die Uhr bewusst (Wartezeit, Alter einer Datei), steht in einem Kommentar derselben Zeile
 * `uhr-echt: <Grund>` (ohne Grund oder in einem String gilt es nicht); die Stelle zählt dann nicht.
 * Grenze: tools/uhr-in-tests-grenzen.json (Grundstand 19.10.2026). Sie sinkt nur durch --festschreiben (tools/commit-data.sh auf main).
 *
 *   node tools/uhr-in-tests.mjs                              prüfen (Exit 1 bei mehr Vorkommen als erlaubt)
 *   node tools/uhr-in-tests.mjs --liste                      Datei:Zeile
 *   node tools/uhr-in-tests.mjs --festschreiben              Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *   --quelle <git-ordner> --grenzen <datei>                  andere Wurzel (für den Test)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { ratscheExit, wirksamOderNull } from './ratsche-main.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const TESTNAME = /\.test\.(ts|mts|cts|tsx|js|mjs|cjs|jsx)$/
const LISTE = 'tools/check-logic-liste.txt'
const GRUND = /uhr-echt:\s*[^\s*/]/
const GRUND_LAUFZEIT = /laufzeit-echt:\s*[^\s*/]/
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 19.10.2026; erlaubtIndirekt (todayIso()/nowHhMm()) Grundstand 01.12.2026; erlaubtVorgabe (Uhr-Vorgabe ohne Argument) Grundstand 02.12.2026; erlaubtLaufzeit (performance.now/process.hrtime) Grundstand 10.12.2026; erlaubtPipeline (Uhr-Vorgabe ohne Argument in pipeline/) Grundstand 12.12.2026; erlaubtIntern (Funktion mit Uhr im Rumpf aus pipeline/ gerufen) Grundstand 12.12.2026.'

/** Getrackte Testdateien plus die Einträge der check:logic-Liste (relative Pfade mit `/`). */
function testdateien(quelle) {
  const getrackt = execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 })
    .split('\0')
    .filter(Boolean)
  const liste = existsSync(join(quelle, LISTE)) ? readFileSync(join(quelle, LISTE), 'utf8').split('\n') : []
  const eintraege = liste.map((z) => z.trim()).filter((z) => z && existsSync(join(quelle, z)))
  return [...new Set([...getrackt.filter((p) => TESTNAME.test(p)), ...eintraege])].sort()
}

// Klammern, `as`, `<T>`, `!` und `satisfies` um einen Ausdruck ändern nicht, was er ist.
const auspacken = (n) => ts.skipOuterExpressions(n)

const istGlobalThis = (roh) => {
  const n = auspacken(roh)
  return ts.isIdentifier(n) && n.text === 'globalThis'
}

const istDate = (roh) => istDateKern(auspacken(roh))

const istDateKern = (n) =>
  (ts.isIdentifier(n) && n.text === 'Date') ||
  (ts.isPropertyAccessExpression(n) && n.name.text === 'Date' && istGlobalThis(n.expression)) ||
  (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'Date' && istGlobalThis(n.expression))

/** `const D = Date` / `const { now } = Date`: der Alias liest die Uhr später unter anderem Namen. */
const istAlias = (n) => ts.isVariableDeclaration(n) && n.initializer !== undefined && istDate(n.initializer)

/** `Reflect.construct(Date, [])` ohne Argumente (oder ohne Argumentliste) liest die Uhr wie `new Date()`. */
function istReflectUhr(n) {
  const f = n.expression
  if (!ts.isPropertyAccessExpression(f) || f.name.text !== 'construct' || !ts.isIdentifier(f.expression) || f.expression.text !== 'Reflect') return false
  const [ziel, liste] = n.arguments
  if (!ziel || !istDate(ziel)) return false
  return liste === undefined || (ts.isArrayLiteralExpression(liste) && liste.elements.length === 0)
}

const istJetzt = (n) =>
  (ts.isPropertyAccessExpression(n) && n.name.text === 'now' && istDate(n.expression)) ||
  (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'now' && istDate(n.expression))

const wirdZugewiesen = (n) => ts.isBinaryExpression(n.parent) && n.parent.left === n && n.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken

/** Liest die echte Uhr: `new Date()`/`new Date`, `Date()`, `Date.now` (außer als Zuweisungsziel). */
function liestUhr(n) {
  if (ts.isNewExpression(n)) return istDate(n.expression) && !n.arguments?.length
  if (ts.isCallExpression(n)) return istDate(n.expression) || istReflectUhr(n)
  if (istAlias(n)) return true
  return istJetzt(n) && !wirdZugewiesen(n)
}

const ZEIT_HELFER = new Set(['todayIso', 'nowHhMm'])

/** Ruft eine Funktion dieses Namens auf (`todayIso()` oder `zeit.todayIso()`). */
function ruftAuf(n, namen) {
  if (!ts.isCallExpression(n)) return false
  const f = auspacken(n.expression)
  return (ts.isIdentifier(f) && namen.has(f.text)) || (ts.isPropertyAccessExpression(f) && namen.has(f.name.text))
}

/**
 * Liest die echte Uhr über shared/time.ts: `todayIso()`/`nowHhMm()` ohne Argument (beide rufen intern `new Date()`),
 * auch als `zeit.todayIso()`; ein Import unter anderem Namen (`{ todayIso as heute }`) zählt einmal an der Bindung.
 */
function liestUhrIndirekt(n) {
  if (ruftAuf(n, ZEIT_HELFER)) return n.arguments.length === 0
  return ts.isImportSpecifier(n) && n.propertyName !== undefined && ZEIT_HELFER.has(n.propertyName.text) && n.propertyName.text !== n.name.text
}

/** Ist der Ausdruck der globale Name `name` (`performance`, `globalThis.performance`, `globalThis['performance']`)? */
function istGlobal(roh, name) {
  const n = auspacken(roh)
  if (ts.isIdentifier(n)) return n.text === name
  if (ts.isPropertyAccessExpression(n)) return n.name.text === name && istGlobalThis(n.expression)
  return ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === name && istGlobalThis(n.expression)
}

/** `ziel.name` oder `ziel['name']` mit `ziel` als globalem Namen. */
function greiftZu(n, ziel, name) {
  if (ts.isPropertyAccessExpression(n)) return n.name.text === name && istGlobal(n.expression, ziel)
  return ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === name && istGlobal(n.expression, ziel)
}

const LAUFZEIT_MODULE = new Set(['process', 'node:process'])

/** Bindung `const p = performance` / `const { now } = performance` / `const { hrtime } = process`: die Messung liegt dann unter anderem Namen. */
function istLaufzeitBindung(n) {
  if (!ts.isVariableDeclaration(n) || n.initializer === undefined) return false
  const wert = auspacken(n.initializer)
  const perf = istGlobal(wert, 'performance')
  if (!perf && !istGlobal(wert, 'process')) return false
  if (!ts.isObjectBindingPattern(n.name)) return perf
  const gesucht = perf ? 'now' : 'hrtime'
  return n.name.elements.some((e) => ts.isIdentifier(e.propertyName ?? e.name) && (e.propertyName ?? e.name).text === gesucht)
}

/**
 * Misst die Laufzeit: `performance.now`, `process.hrtime` (auch `.bigint`), auch als `globalThis.performance`/`['now']`,
 * als Bindung unter anderem Namen und als `import { hrtime } from 'node:process'`. Ein Fund je Stelle, nicht je Aufruf davon.
 * Nicht erfasst: `performance.timeOrigin`/`mark`/`measure`, `Date`-Differenzen (zählt `liestUhr`), `performance` als Argument.
 */
function misstLaufzeit(n) {
  if (greiftZu(n, 'performance', 'now') || greiftZu(n, 'process', 'hrtime')) return true
  if (istLaufzeitBindung(n)) return true
  return ts.isImportSpecifier(n) && (n.propertyName ?? n.name).text === 'hrtime' && ts.isImportDeclaration(n.parent.parent.parent) && LAUFZEIT_MODULE.has(n.parent.parent.parent.moduleSpecifier.text)
}

/** Zeilen (1-basiert) mit einem Kommentar nach dem Muster `grund` (Vorgabe `uhr-echt: <Grund>`): Kommentare hängen als Trivia an einem Token, nie in einem String. */
function ausnahmeZeilen(sf, text, grund) {
  const zeilen = new Set()
  if (!grund.test(text)) return zeilen
  // Hinter dem Ende von Knoten und Token: ein Kommentar derselben Zeile ist immer Trailing-Trivia des Tokens davor.
  const kommentare = (pos) => ts.getTrailingCommentRanges(text, pos) ?? []
  const besuche = (n) => {
    for (const k of [...kommentare(n.pos), ...kommentare(n.end)]) {
      if (!grund.test(text.slice(k.pos, k.end))) continue
      const von = sf.getLineAndCharacterOfPosition(k.pos).line + 1
      const bis = sf.getLineAndCharacterOfPosition(k.end).line + 1
      for (let z = von; z <= bis; z++) zeilen.add(z)
    }
    ts.forEachChild(n, besuche)
  }
  besuche(sf)
  return zeilen
}

// Eine Schreibweise mit Escape (`D\u0061te`) sieht kein Textfilter: solche Dateien werden immer geparst.
const ESCAPE = String.raw`\\[ux]`
/** Ohne einen dieser Namen im Text findet die Regel nichts, der Syntaxbaum entfällt (22.12.2026: 41 s → siehe PR „Datenprüfungen wieder schneller“). */
const VORFILTER = new Map([
  [liestUhr, new RegExp(`Date|${ESCAPE}`)],
  [liestUhrIndirekt, new RegExp(`todayIso|nowHhMm|${ESCAPE}`)],
  [misstLaufzeit, new RegExp(`performance|hrtime|${ESCAPE}`)],
])

let zuletzt = { pfad: '', text: '', sf: undefined }
/** Syntaxbaum einer Quelle; der letzte bleibt liegen, weil mehrere Regeln nacheinander dieselbe Datei lesen. */
function syntaxbaum(pfad, text) {
  if (zuletzt.pfad !== pfad || zuletzt.text !== text) zuletzt = { pfad, text, sf: ts.createSourceFile(pfad, text, ts.ScriptTarget.Latest, true) }
  return zuletzt.sf
}

/** Fundstellen `pfad:zeile` einer Quelle, eine je Vorkommen; `liest` entscheidet je Knoten (Vorgabe: direkte Uhr). */
export function stellenInQuelle(pfad, text, liest = liestUhr, grund = GRUND) {
  if (VORFILTER.get(liest)?.test(text) === false) return []
  const sf = syntaxbaum(pfad, text)
  const frei = ausnahmeZeilen(sf, text, grund)
  const funde = []
  const besuche = (n) => {
    const zeile = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1
    if (liest(n) && !frei.has(zeile)) funde.push(`${pfad}:${zeile}`)
    ts.forEachChild(n, besuche)
  }
  besuche(sf)
  return funde
}

export function fundstellen(quelle, liest = liestUhr, grund = GRUND) {
  return testdateien(quelle).flatMap((pfad) => stellenInQuelle(pfad, readFileSync(join(quelle, pfad), 'utf8'), liest, grund))
}

/** Die Uhr über shared/time.ts: eigene Grenze `erlaubtIndirekt`, sonst hätte jede Zeile die direkte Grenze gehoben. */
export const fundstellenIndirekt = (quelle) => fundstellen(quelle, liestUhrIndirekt)

/** Laufzeitmessung (`performance.now`, `process.hrtime`): eigene Grenze `erlaubtLaufzeit`, Ausnahme nur mit `laufzeit-echt: <Grund>`. */
export const fundstellenLaufzeit = (quelle) => fundstellen(quelle, misstLaufzeit, GRUND_LAUFZEIT)

const QUELLNAME = /\.(ts|mts|cts|tsx|js|mjs|cjs|jsx)$/
const FUNKTION = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)

/** Die Uhr als Wert: `new Date()`, `Date.now()`, `todayIso()`/`nowHhMm()` ohne Argument. */
function istUhrWert(roh) {
  const n = auspacken(roh)
  if (ts.isCallExpression(n) && istJetzt(auspacken(n.expression))) return true
  return liestUhr(n) || (ts.isCallExpression(n) && ruftAuf(n, ZEIT_HELFER) && n.arguments.length === 0)
}

/** Name, unter dem eine Funktion aufgerufen wird: eigener Name, `const f = () => …`, `{ f: () => … }`, `x.f = () => …`. */
function funktionsName(fn) {
  if (fn.name && (ts.isIdentifier(fn.name) || ts.isStringLiteralLike(fn.name))) return fn.name.text
  const p = fn.parent
  if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text
  if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))) return p.name.text
  if (ts.isBinaryExpression(p) && p.right === fn) {
    if (ts.isIdentifier(p.left)) return p.left.text
    if (ts.isPropertyAccessExpression(p.left)) return p.left.name.text
  }
  return undefined
}

// Je Datei einmal gelesen: Vorgaben, Pipeline und Rumpf fragen dieselben Quellen ab.
const FUNKTIONEN = new Map()

/**
 * Funktionen mit Rumpf und Name samt Position des ersten Parameters mit Uhr-Vorgabe (`jetzt = new Date()`), sonst -1.
 * Destrukturierte Optionen (`{ jetzt = Date.now() } = {}`) bleiben außen vor: dort gibt es keine feste Argumentposition.
 */
export function funktionen(pfad, text) {
  const bekannt = FUNKTIONEN.get(pfad)
  if (bekannt?.text === text) return bekannt.funde
  const sf = syntaxbaum(pfad, text)
  const funde = []
  FUNKTIONEN.set(pfad, { text, funde })
  const besuche = (n) => {
    const name = FUNKTION(n) && n.body ? funktionsName(n) : undefined
    if (name) funde.push({ name, pos: n.parameters.findIndex((p) => p.initializer !== undefined && istUhrWert(p.initializer)) })
    ts.forEachChild(n, besuche)
  }
  besuche(sf)
  return funde
}

/** Namen, deren sämtliche Definitionen die Uhr-Vorgabe an derselben Position tragen (sonst wäre ein Aufruf nicht zuzuordnen); -1 = keine Vorgabe, trifft nie. */
export function uhrVorgaben(definitionen) {
  const nach = new Map()
  for (const { name, pos } of definitionen) nach.set(name, [...(nach.get(name) ?? []), pos])
  const eindeutig = new Map()
  for (const [name, positionen] of nach) if (positionen.every((p) => p === positionen[0])) eindeutig.set(name, positionen[0])
  return eindeutig
}

/** Aufrufstelle `f(…)`/`x.f(…)` ohne Spread, deren Argumentzahl die Uhr-Position nicht erreicht. */
function laesstUhrWeg(n, vorgaben, eigene) {
  if (!ts.isCallExpression(n)) return false
  const f = auspacken(n.expression)
  const name = ts.isIdentifier(f) ? f.text : ts.isPropertyAccessExpression(f) ? f.name.text : undefined
  const pos = name === undefined || eigene.has(name) ? undefined : vorgaben.get(name)
  return pos !== undefined && n.arguments.length <= pos && !n.arguments.some(ts.isSpreadElement)
}

/** Steht einer der Namen im Text (oder eine Escape-Schreibweise)? Sonst ruft die Datei keinen, der Syntaxbaum entfällt. */
const nenntEinen = (text, namen) => namen.some((n) => text.includes(n)) || /\\[ux]/.test(text)

/** Aufrufe in einer Testdatei, die das Uhr-Argument weglassen; ein lokal neu definierter Name zählt nicht. */
export function stellenOhneUhrArgument(pfad, text, vorgaben) {
  if (!nenntEinen(text, [...vorgaben].filter(([, pos]) => pos >= 0).map(([name]) => name))) return []
  const eigene = new Set(funktionen(pfad, text).map((f) => f.name))
  return stellenInQuelle(pfad, text, (n) => laesstUhrWeg(n, vorgaben, eigene))
}

/** Funktionen mit Uhr-Vorgabe in den Nicht-Test-Quellen; Zweideutigkeit wird an allen Definitionen eines Namens geprüft. */
export function vorgabenImBestand(quelle, tests) {
  const quellen = execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 })
    .split('\0')
    .filter((p) => QUELLNAME.test(p) && !tests.includes(p))
  const texte = new Map(quellen.map((p) => [p, readFileSync(join(quelle, p), 'utf8')]))
  const kandidaten = new Set()
  for (const [p, t] of texte) {
    if (!/Date|todayIso|nowHhMm/.test(t)) continue
    for (const f of funktionen(p, t)) if (f.pos >= 0) kandidaten.add(f.name)
  }
  const definitionen = []
  for (const [p, t] of texte) {
    if (![...kandidaten].some((k) => t.includes(k))) continue
    definitionen.push(...funktionen(p, t))
  }
  return uhrVorgaben(definitionen)
}

/** Testaufrufe von Funktionen mit Uhr-Vorgabe ohne das Argument: die Uhr kommt dann still aus der Vorgabe. */
export function fundstellenVorgabe(quelle) {
  const tests = testdateien(quelle)
  const vorgaben = vorgabenImBestand(quelle, tests)
  return tests.flatMap((p) => stellenOhneUhrArgument(p, readFileSync(join(quelle, p), 'utf8'), vorgaben))
}

function argument(name, vorgabe) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? resolve(process.argv[i + 1]) : vorgabe
}

function zuViel(funde, erlaubt) {
  console.error(
    `✖ Tests mit echter Uhr (new Date() / Date() / Date.now): ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Neue Tests nehmen eine feste Zeit (tools/feste-uhr.ts); misst der Test die Uhr bewusst, steht „uhr-echt: Grund“ als Kommentar in der Zeile.\n' +
      'Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}

function zuVielIndirekt(funde, erlaubt) {
  console.error(
    `✖ Tests mit echter Uhr über shared/time.ts (todayIso() / nowHhMm() ohne Argument): ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Beide Helfer lesen die echte Uhr; neue Tests nehmen ein festes Datum (tools/feste-uhr.ts) oder reichen `heute` hinein, bewusst steht „uhr-echt: Grund“ als Kommentar in der Zeile.\n' +
      'Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}

function zuVielVorgabe(funde, erlaubt) {
  console.error(
    `✖ Tests, die eine Funktion mit Uhr-Vorgabe (\`jetzt = new Date()\`, \`heute = todayIso()\`) ohne dieses Argument aufrufen: ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Die Uhr kommt dann still aus der Vorgabe; neue Tests reichen ein festes Datum hinein (tools/feste-uhr.ts), bewusst steht „uhr-echt: Grund“ als Kommentar in der Zeile.\n' +
      'Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}

function zuVielLaufzeit(funde, erlaubt) {
  console.error(
    `✖ Tests mit Laufzeitmessung (performance.now / process.hrtime): ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Gemessene Zeiten schwanken mit der Last des Läufers (PR 6420 war so rot). Neue Tests prüfen Zählwerte (Schleifendurchläufe, übergebene Drossel, Aufrufzahl) oder eine feste Uhr (tools/feste-uhr.ts);\n' +
      'ein Verhältnis oder eine Obergrenze aus Messzeit ist keine Prüfung. Misst der Test die Zeit ausdrücklich (Tempo-Tor, echtes Warten), steht „laufzeit-echt: Grund“ als Kommentar in der Zeile.\n' +
      'Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}

function zahlDa(grenzen, feld) {
  if (Number.isInteger(grenzen[feld])) return true
  console.error(`✖ Grenzdatei: Feld „${feld}“ fehlt oder ist keine Zahl.`)
  return false
}

export function main() {
  const quelle = argument('--quelle', WURZEL)
  const grenzDatei = argument('--grenzen', join(WURZEL, 'tools/uhr-in-tests-grenzen.json'))
  const funde = fundstellen(quelle)
  const indirekt = fundstellenIndirekt(quelle)
  const vorgabe = fundstellenVorgabe(quelle)
  const laufzeit = fundstellenLaufzeit(quelle)
  const pipeline = fundstellenPipeline(quelle)
  const intern = fundstellenIntern(quelle)
  if (process.argv.includes('--liste')) {
    console.log([...funde, ...indirekt, ...vorgabe, ...laufzeit, ...pipeline, ...intern].join('\n'))
    return 0
  }
  let grenzen = JSON.parse(readFileSync(grenzDatei, 'utf8'))
  if (!['erlaubt', 'erlaubtIndirekt', 'erlaubtVorgabe', 'erlaubtLaufzeit', 'erlaubtPipeline', 'erlaubtIntern'].every((feld) => zahlDa(grenzen, feld))) return 1
  // Bei Basis zug gilt je Zahl das Minimum mit der Datei auf origin/main (tools/ratsche-main.mjs); main nicht lesbar → rot.
  grenzen = wirksamOderNull(grenzen, grenzDatei, { cwd: WURZEL })
  if (!grenzen) return ratscheExit()
  if (funde.length > grenzen.erlaubt) return zuViel(funde, grenzen.erlaubt)
  if (indirekt.length > grenzen.erlaubtIndirekt) return zuVielIndirekt(indirekt, grenzen.erlaubtIndirekt)
  if (vorgabe.length > grenzen.erlaubtVorgabe) return zuVielVorgabe(vorgabe, grenzen.erlaubtVorgabe)
  if (laufzeit.length > grenzen.erlaubtLaufzeit) return zuVielLaufzeit(laufzeit, grenzen.erlaubtLaufzeit)
  if (pipeline.length > grenzen.erlaubtPipeline) return zuVielPipeline(pipeline, grenzen.erlaubtPipeline)
  if (intern.length > grenzen.erlaubtIntern) return zuVielIntern(intern, grenzen.erlaubtIntern)
  if (process.argv.includes('--festschreiben')) {
    const neu = { _hinweis: HINWEIS, erlaubt: funde.length, erlaubtIndirekt: indirekt.length, erlaubtVorgabe: vorgabe.length, erlaubtLaufzeit: laufzeit.length, erlaubtPipeline: pipeline.length, erlaubtIntern: intern.length }
    writeFileSync(grenzDatei, JSON.stringify(neu, null, 2) + '\n')
    console.log(`Grenze auf ${funde.length}, indirekt ${indirekt.length}, Vorgabe ${vorgabe.length}, Laufzeit ${laufzeit.length}, Pipeline ${pipeline.length} und Uhr im Rumpf ${intern.length} gesetzt.`)
    return 0
  }
  console.log(`Uhr in Tests in Ordnung: ${funde.length} Vorkommen, höchstens ${grenzen.erlaubt} erlaubt.`)
  console.log(`Uhr über shared/time.ts in Ordnung: ${indirekt.length} Vorkommen, höchstens ${grenzen.erlaubtIndirekt} erlaubt.`)
  console.log(`Uhr-Vorgabe ohne Argument in Ordnung: ${vorgabe.length} Vorkommen, höchstens ${grenzen.erlaubtVorgabe} erlaubt.`)
  console.log(`Laufzeitmessung in Tests in Ordnung: ${laufzeit.length} Vorkommen, höchstens ${grenzen.erlaubtLaufzeit} erlaubt.`)
  console.log(`Uhr-Vorgabe ohne Argument in pipeline/ in Ordnung: ${pipeline.length} Vorkommen, höchstens ${grenzen.erlaubtPipeline} erlaubt.`)
  console.log(`Uhr im Rumpf (web/src, shared) aus pipeline/ gerufen in Ordnung: ${intern.length} Vorkommen, höchstens ${grenzen.erlaubtIntern} erlaubt.`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())

/*
 * Uhr-Vorgabe in der Pipeline (12.12.2026, PR 6583): Eine exportierte Funktion aus web/src/ oder shared/ mit Uhr-Vorgabe (`jetzt = new Date()`),
 * die pipeline/ (Bau, Prüfungen) ohne dieses Argument ruft, liest die echte Uhr; eine Prüfung mit festem Datum wird dann am Kalendertag rot
 * (11.12.2026: jeder PR rot, zweimal derselbe Fehler: Folgen-Angabe, Prime-Kanal). Grenze `erlaubtPipeline`: Aufrufe in Quellen unter pipeline/, die
 * keine Testdatei sind (Prüfungen aus der check:logic-Liste zählt `erlaubtVorgabe` schon). Namensbasiert wie dort (kein Typchecker); Ausnahme `uhr-echt: Grund`.
 * Nur Definitionen mit `export` direkt an der Funktion bzw. Variable; `export { f }`-Listen und Optionen-Objekte sind nicht erfasst.
 * Hier am Dateiende (nur Funktionsdeklarationen: `main()` läuft vor diesem Abschnitt), damit die Zeilenanker der Mutationslisten oben nicht wandern.
 */

/** Hat die Anweisung einen `export`-Modifizierer? */
function istExportiert(anweisung) {
  return ts.canHaveModifiers(anweisung) && (ts.getModifiers(anweisung) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
}

/** Namen der Funktionen auf oberster Ebene mit `export` und einem Parameter mit Uhr-Vorgabe (`function f(x, jetzt = new Date())`, `export const f = (jetzt = Date.now()) => …`). */
export function exportierteUhrVorgaben(pfad, text) {
  if (!/Date|todayIso|nowHhMm|\\[ux]/.test(text)) return []
  const sf = syntaxbaum(pfad, text)
  const mitUhr = (fn) => fn.parameters.some((p) => p.initializer !== undefined && istUhrWert(p.initializer))
  const namen = []
  for (const a of sf.statements) {
    if (!istExportiert(a)) continue
    if (ts.isFunctionDeclaration(a) && a.name && a.body && mitUhr(a)) namen.push(a.name.text)
    if (!ts.isVariableStatement(a)) continue
    for (const d of a.declarationList.declarations) {
      const wert = d.initializer && auspacken(d.initializer)
      if (ts.isIdentifier(d.name) && wert && (ts.isArrowFunction(wert) || ts.isFunctionExpression(wert)) && mitUhr(wert)) namen.push(d.name.text)
    }
  }
  return namen
}

/** Die Uhr-Vorgaben des Bestands (`vorgabenImBestand`), eingeschränkt auf Namen, die web/src/ oder shared/ mit `export` und Uhr-Vorgabe anbieten. */
export function pipelineVorgaben(quelle, tests) {
  const alle = vorgabenImBestand(quelle, tests)
  const git = execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }).split('\0')
  const angeboten = new Set()
  for (const p of git) {
    if (!/^(web\/src|shared)\//.test(p) || !QUELLNAME.test(p) || tests.includes(p) || TESTNAME.test(p)) continue
    for (const name of exportierteUhrVorgaben(p, readFileSync(join(quelle, p), 'utf8'))) angeboten.add(name)
  }
  return new Map([...alle].filter(([name]) => angeboten.has(name)))
}

/** Aufrufe in Nicht-Test-Quellen unter pipeline/, die das Uhr-Argument einer solchen Funktion weglassen (`pfad:zeile`). */
export function fundstellenPipeline(quelle) {
  const tests = testdateien(quelle)
  const vorgaben = pipelineVorgaben(quelle, tests)
  const git = execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }).split('\0')
  const quellen = git.filter((p) => /^pipeline\//.test(p) && QUELLNAME.test(p) && !tests.includes(p) && !TESTNAME.test(p))
  return quellen.flatMap((p) => stellenOhneUhrArgument(p, readFileSync(join(quelle, p), 'utf8'), vorgaben))
}

function zuVielPipeline(funde, erlaubt) {
  console.error(
    `✖ Aufrufe aus pipeline/, die das Uhr-Argument einer Funktion mit Uhr-Vorgabe aus web/src/ oder shared/ weglassen: ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Die Funktion liest dann die echte Uhr; eine Prüfung mit festem Datum wird am Kalendertag rot (11.12.2026, PR 6583). Reiche die Uhr hinein (Parameter, `berlinToUtc(heute, …)`),\n' +
      'bewusst steht „uhr-echt: Grund“ als Kommentar in der Zeile. Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}

/*
 * Uhr im Rumpf (12.12.2026, Vorschlag N-166): Beide Lecks der Woche (Folgen-Angabe, Prime-Kanal) waren Funktionen OHNE Uhr-Parameter, die im Rumpf
 * `new Date()`/`Date.now()` lasen und aus pipeline/ gerufen wurden; `erlaubtPipeline` sieht nur Funktionen mit Uhr-Vorgabe. Grenze `erlaubtIntern`:
 * Aufrufe aus Quellen unter pipeline/ (Prüfungen der check:logic-Liste eingeschlossen, Testdateien nicht) von Funktionen, die in web/src/ oder shared/
 * mit `export` stehen, im Rumpf die echte Uhr lesen und keinen Parameter mit Uhr-Vorgabe haben. Namensbasiert wie dort: ein Name zählt nur, wenn
 * alle seine Definitionen in Nicht-Test-Quellen die Uhr im Rumpf lesen; definiert die aufrufende Datei den Namen selbst, zählt er dort nicht.
 * Gleich ob ein Argument fehlt: die Funktion hat keinen Platz für eine Uhr, der Aufrufer kann sie nicht festlegen. Ausnahme `uhr-echt: Grund`.
 * Nicht erfasst: `export { f }`-Listen, Klassenmethoden, Aufrufe über Alias/Wert (`.map(f)`), Uhr erst in einer Hilfsfunktion.
 */

/** Liest der Rumpf (samt innerer Funktionen) die echte Uhr? */
function liestUhrImRumpf(fn) {
  let gefunden = false
  const besuche = (n) => {
    if (gefunden) return
    if (liestUhr(n)) gefunden = true
    else ts.forEachChild(n, besuche)
  }
  if (fn.body) besuche(fn.body)
  return gefunden
}

/** Hat die Funktion einen Parameter mit Uhr-Vorgabe (`jetzt = new Date()`)? Das fängt `erlaubtPipeline`. */
function hatUhrVorgabe(fn) {
  return fn.parameters.some((p) => p.initializer !== undefined && istUhrWert(p.initializer))
}

/** Alle benannten Funktionen mit Rumpf: Name, ob die Uhr im Rumpf gelesen wird (ohne Vorgabe-Parameter), ob oberste Ebene mit `export`. */
export function uhrImRumpf(pfad, text) {
  const sf = syntaxbaum(pfad, text)
  const funde = []
  const oben = new Set()
  for (const a of sf.statements) {
    if (!istExportiert(a)) continue
    if (ts.isFunctionDeclaration(a)) oben.add(a)
    if (ts.isVariableStatement(a)) for (const d of a.declarationList.declarations) if (d.initializer) oben.add(auspacken(d.initializer))
  }
  const besuche = (n) => {
    const name = FUNKTION(n) && n.body ? funktionsName(n) : undefined
    if (name) funde.push({ name, intern: liestUhrImRumpf(n) && !hatUhrVorgabe(n), exportiert: oben.has(n) })
    ts.forEachChild(n, besuche)
  }
  besuche(sf)
  return funde
}

/**
 * Namen mit Uhr im Rumpf: mindestens eine Definition in web/src/ oder shared/ mit `export`, alle Definitionen im Bestand lesen die Uhr im Rumpf.
 * `todayIso`/`nowHhMm` (shared/time.ts) sind die gewollte Uhrquelle des Baus; ihre Aufrufe ohne Argument zählt schon `erlaubtIndirekt` (in Tests).
 */
export function internVorgaben(definitionen) {
  const nach = new Map()
  for (const d of definitionen) nach.set(d.name, [...(nach.get(d.name) ?? []), d])
  const angeboten = (ds) => ds.some((d) => d.exportiert && /^(web\/src|shared)\//.test(d.pfad))
  return new Set([...nach].filter(([name, ds]) => !ZEIT_HELFER.has(name) && ds.every((d) => d.intern) && angeboten(ds)).map(([name]) => name))
}

/** Aufrufe `f(…)`/`x.f(…)` der Namen in einer Quelle (unabhängig von der Argumentzahl); ein lokal definierter Name zählt nicht. */
export function stellenInternAufruf(pfad, text, namen) {
  if (!nenntEinen(text, [...namen])) return []
  const eigene = new Set(funktionen(pfad, text).map((f) => f.name))
  const gesucht = new Set([...namen].filter((n) => !eigene.has(n)))
  return stellenInQuelle(pfad, text, (n) => ruftAuf(n, gesucht))
}

/** Aufrufe aus pipeline/ von Funktionen aus web/src/ oder shared/, die die Uhr im Rumpf lesen (`pfad:zeile`). */
export function fundstellenIntern(quelle) {
  const git = execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }).split('\0')
  const quellen = git.filter((p) => QUELLNAME.test(p) && !TESTNAME.test(p))
  const texte = new Map(quellen.map((p) => [p, readFileSync(join(quelle, p), 'utf8')]))
  const lies = ([p, t]) => uhrImRumpf(p, t).map((d) => ({ ...d, pfad: p }))
  const angebot = (p) => /^(web\/src|shared)\//.test(p)
  const eigene = [...texte].filter(([p]) => angebot(p)).flatMap(lies)
  // Nur ein dort exportierter Name mit Uhr im Rumpf kann zählen; andere Dateien zählen als Definition nur, wenn sie einen solchen Namen nennen.
  const kandidaten = [...new Set(eigene.filter((d) => d.exportiert && d.intern).map((d) => d.name))]
  const nennt = (t) => kandidaten.some((k) => t.includes(k)) || /\\[ux]/.test(t)
  const fremde = [...texte].filter(([p, t]) => !angebot(p) && nennt(t)).flatMap(lies)
  const namen = internVorgaben([...eigene, ...fremde])
  return [...texte].filter(([p]) => /^pipeline\//.test(p)).flatMap(([p, t]) => stellenInternAufruf(p, t, namen))
}

function zuVielIntern(funde, erlaubt) {
  console.error(
    `✖ Aufrufe aus pipeline/ von Funktionen aus web/src/ oder shared/, die im Rumpf die echte Uhr lesen (new Date() / Date.now()): ${funde.length} statt höchstens ${erlaubt}.\n` +
      'Die Funktion hat keinen Uhr-Parameter; eine Prüfung mit festem Datum wird am Kalendertag rot (11.12.2026, PR 6583). Gib der Funktion einen Parameter (`jetzt: Date`) und reiche die Uhr hinein,\n' +
      'bewusst steht „uhr-echt: Grund“ als Kommentar in der Zeile. Fundstellen: node tools/uhr-in-tests.mjs --liste. Die Grenze wird nicht angehoben.',
  )
  return 1
}
