#!/usr/bin/env node
/**
 * **Takt-Wächter** (16.12.2026, Skill `performance-zuerst`, Fall 1a): Der 500-ms-Takt der Erweiterung lief endlos weiter, obwohl er seit Minuten nichts mehr las
 * (~400 ms Rechenzeit je Takt, Prime-Tab 100 % CPU). Am Diff war nicht zu sehen, dass dem Takt die Bremse fehlte.
 *
 * Statische Prüfung in `extension/*.js` und `web/src` (ohne Tests): Jeder dauerhafte Takt braucht eine erkennbare Bremse oder den Kommentar `// takt-ok: <Grund>`
 * in der Zeile des Aufrufs oder bis zu zwei Zeilen darüber.
 *  - `setInterval`: Bremse = ein `clearInterval(<Handle>)`, dem im selben Block kein Neustart mit festem Takt folgt (Abbruch), oder ein Neustart des Handles mit
 *    berechnetem Takt (Backoff, Sparmodus), oder `clearInterval` im eigenen Rückruf. Ohne Handle und ohne `clearInterval` im Rückruf: keine Bremse.
 *  - rekursive `setTimeout`-Kette (der Rückruf ruft die umgebende Funktion wieder): Bremse = Bedingung um den Aufruf bzw. früher `if (…) return`, berechnete Wartezeit
 *    (Backoff) oder `clearTimeout` des Handles.
 *  - `requestAnimationFrame`-Schleife (derselbe Aufbau): Bedingung/früher Ausstieg oder `cancelAnimationFrame` in der Datei.
 *  - `new MutationObserver`: Bremse = `<Handle>.disconnect()` in der Datei oder `disconnect()` über den Beobachter-Parameter des Rückrufs.
 *  - `akSichtbarerTakt` / `akSichtbareKette(rumpf, ms, …)` (Helfer `extension/sichtbarer-takt.js`): Takt mit Bremse (ruht im verdeckten Tab).
 * Bestand mit Begründung: `tools/takt-wache-bekannt.json` (Schlüssel Datei + Art + Aufruftext); ein Eintrag ohne Fund ist rot.
 *
 * Aufruf: `node tools/takt-wache.mjs [--dateien a.js …]`. Exit 1 bei neuem Fund oder veraltetem Bestandseintrag.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readdirSync } from 'node:fs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(wurzel, 'package.json'))('typescript')
const K = ts.SyntaxKind

export const BEKANNT_DATEI = 'tools/takt-wache-bekannt.json'
const ENDUNGEN = /\.(?:js|mjs|cjs|ts|tsx)$/
const TESTDATEI = /\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)__tests__\//

/** Gehört die Datei in den Prüfumfang (Erweiterung flach, web/src rekursiv, ohne Tests und .d.ts)? */
export function zuPruefen(rel) {
  if (!ENDUNGEN.test(rel) || /\.d\.[cm]?ts$/.test(rel) || TESTDATEI.test(rel)) return false
  return /^extension\/[^/]+\.js$/.test(rel) || rel.startsWith('web/src/')
}

export function quellDateien(basis = wurzel) {
  const aus = []
  const gehe = (ordner, tief) => {
    if (!existsSync(join(basis, ordner))) return
    for (const e of readdirSync(join(basis, ordner), { withFileTypes: true })) {
      const rel = `${ordner}/${e.name}`
      if (e.isDirectory()) { if (tief) gehe(rel, true) } else if (zuPruefen(rel)) aus.push(rel)
    }
  }
  gehe('extension', false)
  gehe('web/src', true)
  return aus.sort()
}

const istFunktion = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)
/** Aufrufname: `setInterval`, `window.setInterval`, `globalThis.setInterval`. */
const aufrufName = (n, q) => {
  const e = n.expression
  if (ts.isIdentifier(e)) return e.text
  if (ts.isPropertyAccessExpression(e) && /^(?:window|globalThis|self)$/.test(e.expression.getText(q))) return e.name.text
  return null
}
const nahesteFunktion = (n) => { for (let p = n.parent; p; p = p.parent) if (istFunktion(p)) return p; return null }
/** Name der Funktion: Deklaration, Variable (`const f = () =>`), Methode. */
function funktionsName(f) {
  if (!f) return null
  if (f.name && ts.isIdentifier(f.name)) return f.name.text
  const p = f.parent
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text
  if (p && ts.isBinaryExpression(p) && p.operatorToken.kind === K.EqualsToken) return p.left.getText()
  return null
}
const ruftAuf = (knoten, name) => {
  let ja = false
  const geh = (n) => {
    if (ja) return
    if (ts.isCallExpression(n)) {
      const e = n.expression
      if ((ts.isIdentifier(e) && e.text === name) || (ts.isPropertyAccessExpression(e) && e.name.text === name)) ja = true
    }
    ts.forEachChild(n, geh)
  }
  geh(knoten)
  return ja
}
const istZahl = (n) => !!n && (ts.isNumericLiteral(n) || (ts.isPrefixUnaryExpression(n) && ts.isNumericLiteral(n.operand)))
/** Feste Wartezeit: Zahl oder Konstantenname in GROSSBUCHSTABEN; alles andere zählt als berechnet (Backoff). */
const istFest = (n) => !n || istZahl(n) || (ts.isIdentifier(n) && /^[A-Z][A-Z0-9_]*$/.test(n.text))

/** Steht der Aufruf unter einer Bedingung oder hinter einem frühen `if (…) return` seiner Funktion? */
function bedingt(aufruf, funktion) {
  for (let p = aufruf.parent; p && p !== funktion; p = p.parent) {
    if (ts.isIfStatement(p) || ts.isConditionalExpression(p)) return true
    if (ts.isBinaryExpression(p) && (p.operatorToken.kind === K.AmpersandAmpersandToken || p.operatorToken.kind === K.BarBarToken || p.operatorToken.kind === K.QuestionQuestionToken)) return true
  }
  const rumpf = funktion?.body
  if (rumpf && ts.isBlock(rumpf)) {
    for (const s of rumpf.statements) {
      if (s.getStart() >= aufruf.getStart()) break
      if (ts.isIfStatement(s) && /\breturn\b/.test(s.thenStatement.getText())) return true
    }
  }
  return false
}

const behandleText = (n) => (n ? n.getText().replace(/\s+/g, '') : null)
/** Handle des Aufrufs: `x = setInterval(…)` bzw. `const x = …`. */
function handleVon(aufruf) {
  const p = aufruf.parent
  if (p && ts.isBinaryExpression(p) && p.operatorToken.kind === K.EqualsToken && p.right === aufruf) return behandleText(p.left)
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text
  if (p && ts.isPropertyAssignment(p)) return null
  return null
}

/** Hat der Beobachter `n` eine Bremse: `<Handle>.disconnect()` in der Datei oder `disconnect()` über den Beobachter-Parameter des Rückrufs? */
function beobachterBremse(n, q, text) {
  const handle = handleVon(n)
  const rueckruf = n.arguments?.[0]
  let bremse = false
  if (handle && new RegExp(`${handle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:\\?\\.)?\\.?disconnect\\s*\\(`).test(text)) bremse = true
  const beobachter = rueckruf && istFunktion(rueckruf) ? rueckruf.parameters[1]?.name?.getText(q) : null
  if (beobachter && text.slice(rueckruf.getStart(), rueckruf.getEnd()).includes(`${beobachter}.disconnect(`)) bremse = true
  return bremse
}

/** Alle Takt-Aufrufe einer Datei mit Urteil `bremse` (true/false). */
export function taktFunde(text, datei) {
  const art = /\.tsx$/.test(datei) ? ts.ScriptKind.TSX : /\.ts$/.test(datei) ? ts.ScriptKind.TS : ts.ScriptKind.JS
  const q = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, art)
  const zeilen = text.split('\n')
  const aufrufe = []
  const knoten = []
  const sammle = (n) => {
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) knoten.push(n)
    ts.forEachChild(n, sammle)
  }
  sammle(q)
  const rufe = (name) => knoten.filter((n) => ts.isCallExpression(n) && aufrufName(n, q) === name)
  const clearI = rufe('clearInterval')
  const setI = rufe('setInterval')
  const clearT = rufe('clearTimeout')
  const cancelA = rufe('cancelAnimationFrame')
  const zeileVon = (n) => q.getLineAndCharacterOfPosition(n.getStart(q)).line
  const markiert = (n) => {
    const z = zeileVon(n)
    for (let i = Math.max(0, z - 2); i <= z + (n.getEnd() > 0 ? q.getLineAndCharacterOfPosition(n.getEnd()).line - z : 0); i++) if (/takt-ok:\s*\S/.test(zeilen[i] ?? '')) return true
    return false
  }
  const melde = (n, artName, bremse) => aufrufe.push({ datei, zeile: zeileVon(n) + 1, art: artName, aufruf: n.getText(q).split('\n')[0].trim().slice(0, 80), bremse: bremse || markiert(n) })

  // setInterval
  for (const n of setI) {
    const handle = handleVon(n)
    const rueckruf = n.arguments[0]
    let bremse = false
    if (rueckruf && ruftAuf(rueckruf, 'clearInterval')) bremse = true
    if (handle) {
      for (const c of clearI) {
        if (behandleText(c.arguments[0]) !== handle) continue
        // Neustart mit festem Takt im selben Block heißt: kein Abbruch, nur Neuaufzug.
        const block = c.parent?.parent
        const neu = block && (ts.isBlock(block) || ts.isSourceFile(block)) ? block.statements.some((s) => {
          const e = ts.isExpressionStatement(s) ? s.expression : null
          return e && ts.isBinaryExpression(e) && behandleText(e.left) === handle && ts.isCallExpression(e.right) && aufrufName(e.right, q) === 'setInterval' && istFest(e.right.arguments[1])
        }) : false
        if (!neu) bremse = true
      }
      // Neustart des Handles mit berechnetem Takt (Sparmodus/Backoff).
      for (const s of setI) if (s !== n || false) {
        if (handleVon(s) === handle && !istFest(s.arguments[1])) bremse = true
      }
      if (!istFest(n.arguments[1])) bremse = true
    } else if (!istFest(n.arguments[1])) bremse = true
    melde(n, 'setInterval', bremse)
  }

  // Takt über die Helfer `akSichtbarerTakt`/`akSichtbareKette` (`extension/sichtbarer-takt.js`, 17.12.2026): ruht verdeckt. Die Bremse prüft
  // `extension/sichtbarer-takt.test.cjs` im Verhalten (falsche Uhr, verdeckte Seite), nicht diese Wache am Text.
  for (const [name, artName] of [['akSichtbarerTakt', 'sichtbarer Takt'], ['akSichtbareKette', 'sichtbare Kette']]) for (const n of rufe(name)) melde(n, artName, true)

  // rekursive setTimeout-Kette und requestAnimationFrame-Schleife
  for (const [name, artName, cancel] of [['setTimeout', 'setTimeout-Kette', clearT], ['requestAnimationFrame', 'requestAnimationFrame-Schleife', cancelA]]) {
    for (const n of rufe(name)) {
      const f = nahesteFunktion(n)
      const fname = funktionsName(f)
      const a = n.arguments[0]
      if (!f || !fname || !a) continue
      const rekursiv = (ts.isIdentifier(a) && a.text === fname) || (istFunktion(a) && ruftAuf(a, fname)) || (ts.isPropertyAccessExpression(a) && a.name.text === fname)
      if (!rekursiv) continue
      const handle = handleVon(n)
      let bremse = bedingt(n, f) || (name === 'setTimeout' && !istFest(n.arguments[1]))
      if (handle && cancel.some((c) => behandleText(c.arguments[0]) === handle)) bremse = true
      if (!handle && name === 'requestAnimationFrame' && cancel.length) bremse = true
      melde(n, artName, bremse)
    }
  }

  // MutationObserver
  for (const n of knoten) if (ts.isNewExpression(n) && n.expression.getText(q) === 'MutationObserver') melde(n, 'MutationObserver', beobachterBremse(n, q, text))
  return aufrufe
}

const schluessel = (f) => `${f.datei}\u0000${f.art}\u0000${f.aufruf}`

/** Text der Datei; null, wenn sie zwischen Auflisten und Lesen verschwunden ist (paralleler Lauf, im Diff gelöscht). Andere Fehler bleiben laut. */
function liesOderNull(pfad) {
  try {
    return readFileSync(pfad, 'utf8')
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    console.warn(`takt-wache: ${pfad} ist verschwunden, übersprungen`)
    return null
  }
}

/** Prüft die Dateien; `texte` (datei → Inhalt) für Tests. Liefert alle Funde ohne Bremse, davon neue, und veraltete Bestandseinträge. */
export function pruefeDateien(dateien, { bekannt = [], texte = null, basis = wurzel } = {}) {
  const alle = []
  const geprueft = new Set()
  for (const d of dateien) {
    const text = texte ? texte[d] : liesOderNull(join(basis, d))
    if (text === null) continue
    geprueft.add(d)
    alle.push(...taktFunde(text, d))
  }
  const ohne = alle.filter((f) => !f.bremse)
  const kennt = new Set(bekannt.map((b) => `${b.datei}\u0000${b.art}\u0000${b.aufruf}`))
  const neu = ohne.filter((f) => !kennt.has(schluessel(f)))
  const genutzt = new Set(ohne.map(schluessel))
  const veraltet = bekannt.filter((b) => geprueft.has(b.datei) && !genutzt.has(`${b.datei}\u0000${b.art}\u0000${b.aufruf}`))
  return { gesehen: alle.length, ohne, neu, veraltet }
}

export function leseBekannt(basis = wurzel) {
  const pfad = join(basis, BEKANNT_DATEI)
  return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : []
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf('--dateien')
  const dateien = i > 0 ? process.argv.slice(i + 1).filter((a) => !a.startsWith('--')).map((p) => relative(wurzel, join(process.cwd(), p))).filter(zuPruefen) : quellDateien()
  const t0 = Date.now()
  const { gesehen, ohne, neu, veraltet } = pruefeDateien(dateien, { bekannt: leseBekannt() })
  console.log(`takt-wache: ${gesehen} Takte in ${dateien.length} Dateien, ${ohne.length} ohne erkennbare Bremse (${neu.length} neu, ${ohne.length - neu.length} im Bestand), ${Date.now() - t0} ms`)
  for (const f of neu) console.error(`✖ ${f.datei}:${f.zeile}  ${f.art} ohne erkennbare Bremse: ${f.aufruf}\n    Bremse einbauen (Abbruch, Sparmodus bei fehlendem Fortschritt, Backoff, disconnect) oder \`// takt-ok: <Grund>\` über den Aufruf.`)
  for (const b of veraltet) console.error(`✖ Bestandseintrag veraltet (Takt hat jetzt eine Bremse oder ist weg): ${b.datei} ${b.art} ${b.aufruf} in ${BEKANNT_DATEI} streichen.`)
  process.exit(neu.length || veraltet.length ? 1 : 0)
}
