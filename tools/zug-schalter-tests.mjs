/**
 * Wächter: Kein Test hängt am eingecheckten Zug-Schalter (tools/zug-aktiv.json). Er sucht die Schalter-Leser in tools/*.mjs
 * (Parameter, dessen Standardwert `leseZugAktiv`/`schalterDatei` ruft, auch über durchgereichte Parameter derselben Datei) und
 * meldet in tools/*.test.* jeden Aufruf ohne diesen Parameter sowie jeden Start eines Werkzeugs, das den Schalter liest, solange
 * die Testdatei die Stellung nicht über `schalterFest()` (tools/zug-schalter-fest.mjs) oder `ZUG_SCHALTER_DATEI` festlegt.
 * Spread, Variable statt Objekt und dynamischer Import gelten als „?“ (Verstoß). Anlass: PR 5628 (01.12.2026), beim Umlegen
 * kippten `main(['9'], gh, melde)` in zug-freigabe.test.mjs und zwei weitere Tests.
 * Aufruf: node tools/zug-schalter-tests.mjs [wurzel]  (Exit 1 bei Verstoß und wenn keine Testdatei gelesen wurde)
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

/** Benannte Ausnahmen: Testdatei → Grund. */
export const AUSNAHMEN = {
  'tools/erneut-melden.test.mjs': 'ersetzt pr-einreichen.sh in seiner Wegwerf-Kopie durch eine Attrappe',
  'tools/pr-create-sperre.test.mjs': 'liest pr-einreichen.sh nur als Text und nennt es in Hook-Eingaben, startet es nicht',
  'tools/pr-einreichen.test.mjs': 'legt zug-aktiv.mjs samt eigener Schalterdatei in seiner Wegwerf-Kopie ab (Option `zug`)',
  'tools/zug-schalter-tests.test.mjs': 'legt zug-aktiv.mjs nur als Fixture-Datei an und startet allein diesen Wächter',
}
const QUELLEN = ['leseZugAktiv', 'schalterDatei']
const STARTER = new Set(['spawnSync', 'spawn', 'execFileSync', 'execFile', 'execSync', 'exec', 'fork'])

const baum = (datei, text) => ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, /\.tsx?$/.test(datei) ? ts.ScriptKind.TS : ts.ScriptKind.JS)
function besuche(knoten, fn) {
  fn(knoten)
  ts.forEachChild(knoten, (k) => besuche(k, fn))
}
function nenntQuelle(knoten) {
  let ja = false
  besuche(knoten, (k) => { if (ts.isIdentifier(k) && QUELLEN.includes(k.text)) ja = true })
  return ja
}

/** Oberste Funktionen einer Datei: Name → { params, rumpf }. */
function funktionen(sf) {
  const karte = new Map()
  for (const s of sf.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) karte.set(s.name.text, s)
    if (!ts.isVariableStatement(s)) continue
    for (const d of s.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) karte.set(d.name.text, d.initializer)
    }
  }
  return karte
}

/** Schalter-Leser einer Quelldatei: Name → { index, schluessel } (schluessel bei destrukturiertem Parameter). */
export function leserVon(datei, text) {
  const fns = funktionen(baum(datei, text))
  const leser = new Map()
  for (const [name, fn] of fns) {
    fn.parameters.forEach((p, i) => {
      if (p.initializer && nenntQuelle(p.initializer)) leser.set(name, { index: i, schluessel: null })
      if (ts.isObjectBindingPattern(p.name)) {
        for (const el of p.name.elements) {
          if (el.initializer && nenntQuelle(el.initializer)) leser.set(name, { index: i, schluessel: (el.propertyName ?? el.name).getText() })
        }
      }
    })
  }
  // Durchreichen: f(a, b, zugAktiv) ruft leser(…, zugAktiv) → f liest an der Stelle von zugAktiv.
  for (let neu = true; neu;) {
    neu = false
    for (const [name, fn] of fns) {
      if (leser.has(name)) continue
      const params = fn.parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : null))
      besuche(fn, (k) => {
        if (leser.has(name) || !ts.isCallExpression(k) || !ts.isIdentifier(k.expression)) return
        const ziel = leser.get(k.expression.text)
        const arg = ziel && ziel.schluessel === null ? k.arguments[ziel.index] : undefined
        const j = arg && ts.isIdentifier(arg) ? params.indexOf(arg.text) : -1
        if (j >= 0) { leser.set(name, { index: j, schluessel: null }); neu = true }
      })
    }
  }
  return leser
}

const istFestgelegt = (sf) => {
  let ja = false
  besuche(sf, (k) => {
    if ((ts.isIdentifier(k) || ts.isStringLiteralLike(k)) && k.text === 'ZUG_SCHALTER_DATEI') ja = true
    if (ts.isCallExpression(k) && ts.isIdentifier(k.expression) && k.expression.text === 'schalterFest') ja = true
  })
  return ja
}

/** Aufruf im Standardwert eines Parameters: das ist die Leser-Definition selbst, kein Lesen beim Start. */
function imStandardwert(k) {
  for (let p = k.parent; p; p = p.parent) if ((ts.isParameter(p) || ts.isBindingElement(p)) && p.initializer && k.pos >= p.initializer.pos && k.end <= p.initializer.end) return true
  return false
}

/** Urteil über einen Aufruf: null = gut, sonst Grund. */
function aufrufUrteil(args, { index, schluessel }) {
  for (let i = 0; i <= Math.min(index, args.length - 1); i++) if (ts.isSpreadElement(args[i])) return '? Spread-Argument'
  const arg = args[index]
  if (!arg || (ts.isIdentifier(arg) && arg.text === 'undefined')) return `ohne Schalter-Argument (Stelle ${index + 1})`
  if (schluessel === null) return null
  if (!ts.isObjectLiteralExpression(arg)) return `? Argument ist kein Objekt mit \`${schluessel}\``
  if (arg.properties.some((p) => ts.isSpreadAssignment(p))) return '? Spread im Objekt'
  return arg.properties.some((p) => p.name?.getText() === schluessel) ? null : `Objekt ohne \`${schluessel}\``
}

/** Aufrufe von Schalter-Lesern ohne Schalter-Argument in einem Syntaxbaum (importierte und, mit `eigene`, dateieigene Leser). */
function aufrufVerstoesse(sf, datei, leserJeModul, eigene = new Map()) {
  const verstoesse = []
  const ort = (k) => `${datei}:${sf.getLineAndCharacterOfPosition(k.getStart()).line + 1}`
  const lokal = new Map(eigene)
  const raum = new Map()
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s) || !s.importClause) continue
    const leser = leserJeModul.get(path.basename(s.moduleSpecifier.text))
    if (!leser || !s.moduleSpecifier.text.startsWith('.')) continue
    const b = s.importClause.namedBindings
    if (b && ts.isNamespaceImport(b)) raum.set(b.name.text, leser)
    if (b && ts.isNamedImports(b)) for (const el of b.elements) if (leser.has((el.propertyName ?? el.name).text)) lokal.set(el.name.text, leser.get((el.propertyName ?? el.name).text))
  }
  besuche(sf, (k) => {
    if (ts.isCallExpression(k) && k.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(k.arguments[0] ?? k) && leserJeModul.has(path.basename(k.arguments[0].text))) {
      verstoesse.push(`${ort(k)}: ? dynamischer Import eines Schalter-Lesers`)
    }
    if (!ts.isCallExpression(k)) return
    const e = k.expression
    const leser = ts.isIdentifier(e) ? lokal.get(e.text) : ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) ? raum.get(e.expression.text)?.get(e.name.text) : undefined
    const grund = leser && !imStandardwert(k) && aufrufUrteil(k.arguments, leser)
    if (grund) verstoesse.push(`${ort(k)}: ${e.getText()}(…) ${grund}`)
  })
  return verstoesse
}

/** Verstöße einer Testdatei gegen die Leserkarte (`modul` → Leser) und die Menge der Schalter-Werkzeuge (Dateinamen). */
export function pruefeTest(datei, text, leserJeModul, werkzeuge) {
  const sf = baum(datei, text)
  if (istFestgelegt(sf)) return []
  const verstoesse = aufrufVerstoesse(sf, datei, leserJeModul)
  let startet = false
  besuche(sf, (k) => { if (ts.isCallExpression(k) && ts.isIdentifier(k.expression) && STARTER.has(k.expression.text)) startet = true })
  if (!startet) return verstoesse
  besuche(sf, (k) => {
    const name = ts.isStringLiteralLike(k) && !ts.isImportDeclaration(k.parent) && !ts.isExportDeclaration(k.parent) ? path.basename(k.text) : ''
    if (werkzeuge.has(name)) verstoesse.push(`${datei}:${sf.getLineAndCharacterOfPosition(k.getStart()).line + 1}: startet „${name}“ (liest den Schalter), Stellung nicht festgelegt`)
  })
  return verstoesse
}

/**
 * Werkzeuge, die beim Start selbst den Schalter lesen: zug-aktiv.mjs, Skripte, die es aufrufen, und Module, die einen Leser
 * ohne Schalter-Argument rufen (z. B. `main(process.argv…)`). Wer sie nur importiert, zählt nicht (sein Test ruft sie selbst).
 */
function schalterWerkzeuge(quellen, leserJeModul) {
  const menge = new Set(['zug-aktiv.mjs'])
  for (const [name, { text, leser }] of quellen) {
    if (name.endsWith('.sh') ? /node tools\/zug-aktiv\.mjs/.test(text) : aufrufVerstoesse(baum(name, text), name, leserJeModul, leser).length > 0) menge.add(name)
  }
  return menge
}

export function pruefeAlle(wurzel) {
  const ordner = path.join(wurzel, 'tools')
  const namen = fs.readdirSync(ordner).filter((n) => /\.(mjs|sh)$/.test(n) && !/test/.test(n))
  const quellen = new Map(namen.map((n) => {
    const text = fs.readFileSync(path.join(ordner, n), 'utf8')
    return [n, { text, leser: n.endsWith('.mjs') ? leserVon(n, text) : new Map() }]
  }))
  const leserJeModul = new Map([...quellen].filter(([, q]) => q.leser.size > 0).map(([n, q]) => [n, q.leser]))
  const werkzeuge = schalterWerkzeuge(quellen, leserJeModul)
  const tests = fs.readdirSync(ordner).filter((n) => /\.test\.(mjs|ts|cjs|js)$/.test(n))
  const verstoesse = []
  for (const n of tests) {
    const rel = `tools/${n}`
    if (AUSNAHMEN[rel]) continue
    verstoesse.push(...pruefeTest(rel, fs.readFileSync(path.join(ordner, n), 'utf8'), leserJeModul, werkzeuge))
  }
  const leserZahl = [...leserJeModul.values()].reduce((s, l) => s + l.size, 0)
  return { verstoesse, tests: tests.length, leser: leserZahl, werkzeuge: werkzeuge.size }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = pruefeAlle(path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..')))
  for (const v of r.verstoesse) console.error(`✖ ${v}`)
  if (r.tests === 0 || r.leser === 0) console.error('✖ keine Testdatei oder kein Schalter-Leser gelesen')
  console.log(`zug-schalter-tests: ${r.tests} Testdateien, ${r.leser} Schalter-Leser, ${r.werkzeuge} Schalter-Werkzeuge, ${r.verstoesse.length} Verstöße`)
  process.exit(r.verstoesse.length > 0 || r.tests === 0 || r.leser === 0 ? 1 : 0)
}
