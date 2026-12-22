/**
 * Gegenprobe zu tools/text-vorfilter.mjs: Der Filter darf nur ausschließen, was auch der Syntaxbaum nicht findet. Verglichen wird mit dem Text, den TypeScript
 * für Zeichenketten und Bezeichner liefert, für jede Escape-Art und jeden gewöhnlichen Buchstaben hinter einem Rückstrich.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as vorfilter from './text-vorfilter.mjs'

const { kannEnthalten } = vorfilter

/** Nennt eine Zeichenkette oder ein Bezeichner der Quelle den Namen (nach dem Entschlüsseln)? */
function imBaum(text, name) {
  let ja = false
  const besuche = (n) => {
    if ((ts.isStringLiteralLike(n) || ts.isIdentifier(n)) && n.text.includes(name)) ja = true
    ts.forEachChild(n, besuche)
  }
  besuche(ts.createSourceFile('a.ts', text, ts.ScriptTarget.Latest, true))
  return ja
}

const r = String.raw
let gefunden = 0
const quellen = [
  'new Date()', r`g['D\ate']`, r`g['D\x61te']`, r`g['D\u0061te']`, r`g['D\u{61}te']`, r`new D\u0061te()`, r`g['\104ate']`, "g['Da\\\nte']", "g['Da\\\r\nte']", "g['Da\\\u2028te']",
  r`g['\D\a\t\e']`, r`g["D\nate"]`, 'const x = 1', r`const s = 'a\n\tb'`, 'g[`Date`]',
  // Jedes druckbare Zeichen einmal hinter einem Rückstrich mitten im Namen.
  ...Array.from({ length: 94 }, (_, i) => `g["Da${'\\'}${String.fromCharCode(33 + i)}te"]`),
]
for (const q of quellen) {
  const baum = imBaum(q, 'Date')
  gefunden += Number(baum)
  if (baum) assert.equal(kannEnthalten(q, ['Date']), true, `der Syntaxbaum findet den Namen, der Filter muss durchlassen: ${JSON.stringify(q)}`)
}
assert.ok(gefunden >= 11, `die Gegenprobe ist nicht leer (${gefunden})`)
for (const buchstabe of 'acdeghijklmopqswyzACDEFGHIJKLMNOPQRSTUVWXYZ_-./') {
  const q = `g['vor${'\\'}${buchstabe}nach']`
  assert.equal(imBaum(q, `vor${buchstabe}nach`), true)
  assert.equal(kannEnthalten(q, [`vor${buchstabe}nach`]), true, `Rückstrich vor „${buchstabe}“`)
}

// Er filtert auch wirklich, und jeder der Namen zählt.
assert.equal(kannEnthalten('const x = 1', ['Date']), false)
assert.equal(kannEnthalten(r`const s = 'a\n\tb'`, ['Date']), false, 'Zeilenumbruch und Tabulator schalten den Filter nicht ab')
assert.equal(kannEnthalten('performance.now()', ['Date', 'performance']), true, 'der zweite Name zählt')
assert.equal(kannEnthalten('const x = 1', []), false, 'ohne Namen nichts zu finden')

// Die Typdatei (nur für tsc) beschreibt genau die Ausfuhren des Moduls, mit derselben Parameterzahl.
const typen = [...readFileSync(new URL('./text-vorfilter.d.mts', import.meta.url), 'utf8').matchAll(/^export function (\w+)\(([^)]*)\): (\w+)$/gm)]
assert.deepEqual(typen.map((m) => [m[1], m[2].split(',').length, m[3]]), Object.entries(vorfilter).map(([name, f]) => [name, f.length, 'boolean']))
console.log('text-vorfilter: ok')
