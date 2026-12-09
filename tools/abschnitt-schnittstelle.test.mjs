/** Test zu `tools/abschnitt-schnittstelle.mjs`: Aufruf `node tools/abschnitt-schnittstelle.test.mjs`. Wegwerf-Wurzel unter tmpdir, Prozess mit Frist. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'abschnitt-schnittstelle.mjs')
const wurzel = mkdtempSync(join(tmpdir(), 'abschnitt-schnittstelle-'))

// Die Zahl am Ende jeder Zeile ist ihre Zeilennummer in der Quelle (Kommentar der Testdatei, nicht der Quelle).
const QUELLE = [
  'const aussen = 5', // 1
  'function huelle(a: number) {', // 2
  '  let x = 1', // 3
  '  let y = 2', // 4
  '  const z = a + x', // 5
  '  y = y + 1', // 6
  '  x++', // 7
  '  const o = { y }', // 8
  '  return z + o.y + x + aussen + nachher', // 9
  '}', // 10
  'const nachher = 7', // 11
  'function zweite(n: number) {', // 12
  '  let w = n', // 13
  '  w += 2', // 14
  '  w ^= 1', // 15
  '  ++w', // 16
  '  w--', // 17
  '  return w', // 18
  '}', // 19
  'function dritte(n: number): number {', // 20
  '  const { k } = { k: n }', // 21
  '  function innen() { return k }', // 22
  '  if (n > 0) return dritte(n - 1)', // 23
  '  return innen() + k', // 24
  '}', // 25
  'function vierte(n: number) {', // 26
  '  type F = (', // 27
  '    a: number,', // 28
  '  ) => void', // 29
  '  let v = 0, p = v', // 30
  '  v = n', // 31
  '  return -v', // 32
  '}', // 33
  '',
].join('\n')
writeFileSync(join(wurzel, 'quelle.ts'), QUELLE)

const lauf = (...args) => spawnSync(process.execPath, [WERKZEUG, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, windowsHide: true })
let faelle = 0
const fall = (name, args, status, stdout, stderr) => {
  const r = lauf(...args)
  assert.equal(r.status, status, `${name}: Exit ${r.status}, stderr ${r.stderr}`)
  if (stdout !== undefined) assert.equal(r.stdout, stdout, `${name}: stdout`)
  if (stderr !== undefined) assert.match(r.stderr, stderr, `${name}: stderr`)
  faelle += 1
  console.log(`  ✓ ${name}`)
}
const bericht = (von, bis, funktion, ein, aendert, aus) =>
  [`Abschnitt quelle.ts:${von}-${bis} in ${funktion}`, `ein    (${ein.length ? ein.split(', ').length : 0}): ${ein || '—'}`, `ändert (${aendert.length ? aendert.split(', ').length : 0}): ${aendert || '—'}`, `aus    (${aus.length ? aus.split(', ').length : 0}): ${aus || '—'}`, ''].join('\n')

try {
  // Z. 5–7 liest a, x, y (vorher deklariert), schreibt y (`=`) und x (`x++`); z wird danach gebraucht.
  fall('ein, ändert und aus in einem Abschnitt', ['quelle.ts', '5', '7'], 0, bericht(5, 7, 'huelle', 'a (Z. 2), x (Z. 3), y (Z. 4)', 'y, x', 'z (Z. 5)'))
  // Z. 8: `{ y }` ist die Kurzschreibweise und liest die Variable y; o wird danach gebraucht.
  fall('Kurzschreibweise { y } zählt als Lesen der Variable', ['quelle.ts', '8', '8'], 0, bericht(8, 8, 'huelle', 'y (Z. 4)', '', 'o (Z. 8)'))
  fall('Zuweisung `=` ist schreibend, nur genannte Namen erscheinen', ['quelle.ts', '6', '6'], 0, bericht(6, 6, 'huelle', 'y (Z. 4)', 'y', ''))
  // Namen außerhalb der Funktion (davor `aussen`, danach `nachher`) und der Funktionsname selbst zählen nicht.
  fall('Namen außerhalb der Hülle zählen nicht', ['quelle.ts', '9', '9'], 0, bericht(9, 9, 'huelle', 'x (Z. 3), z (Z. 5), o (Z. 8)', '', ''))
  // `+=` und `^=` (die beiden Enden der Zuweisungs-Tokens), `++w`, `w--`.
  fall('zusammengesetzte Zuweisung `+=` ändert', ['quelle.ts', '14', '14'], 0, bericht(14, 14, 'zweite', 'w (Z. 13)', 'w', ''))
  fall('Zuweisung `^=` (letztes Zuweisungs-Token) ändert', ['quelle.ts', '15', '15'], 0, bericht(15, 15, 'zweite', 'w (Z. 13)', 'w', ''))
  fall('Präfix `++w` ändert', ['quelle.ts', '16', '16'], 0, bericht(16, 16, 'zweite', 'w (Z. 13)', 'w', ''))
  fall('Postfix `w--` ändert', ['quelle.ts', '17', '17'], 0, bericht(17, 17, 'zweite', 'w (Z. 13)', 'w', ''))
  fall('Lesen allein (`return w`) ändert nicht', ['quelle.ts', '18', '18'], 0, bericht(18, 18, 'zweite', 'w (Z. 13)', '', ''))
  // Z. 21–22: Destrukturierung und innere Funktionsdeklaration werden danach gebraucht.
  fall('BindingElement und innere Funktion sind Ausgaben', ['quelle.ts', '21', '22'], 0, bericht(21, 22, 'dritte', 'n (Z. 20)', '', 'k (Z. 21), innen (Z. 22)'))
  // Z. 23: der rekursive Aufruf nennt die Hülle selbst, die kein Eingang ist.
  fall('Rekursion: die Hülle selbst ist kein Eingang', ['quelle.ts', '23', '23'], 0, bericht(23, 23, 'dritte', 'n (Z. 20)', '', ''))
  // Z. 28 liegt im Typ `(a: number) => void`: ein Funktionstyp ohne Rumpf umschließt nicht, die Hülle ist `vierte`.
  fall('Funktionstyp ohne Rumpf ist keine Hülle', ['quelle.ts', '28', '28'], 0, bericht(28, 28, 'vierte', '', '', ''))
  // Z. 30: `p` wird nie gelesen, `v` erst danach; Z. 31: rechte Seite von `=` ändert n nicht; Z. 32: unäres `-` ändert nicht.
  fall('Deklaration und Lesen auf der Endzeile: nur v wird gebraucht', ['quelle.ts', '30', '30'], 0, bericht(30, 30, 'vierte', '', '', 'v (Z. 30)'))
  fall('rechte Seite von `=` ändert nicht', ['quelle.ts', '31', '31'], 0, bericht(31, 31, 'vierte', 'n (Z. 26), v (Z. 30)', 'v', ''))
  fall('unäres Minus ändert nicht', ['quelle.ts', '32', '32'], 0, bericht(32, 32, 'vierte', 'v (Z. 30)', '', ''))
  fall('keine umschließende Funktion', ['quelle.ts', '11', '11'], 2, '', /Keine Funktion umschließt diesen Abschnitt\./)
  // Der Abschnitt muss ganz innerhalb liegen: Z. 2 ist der Funktionskopf, Z. 10 die schließende Klammer.
  fall('Abschnitt ab der Kopfzeile wird nicht umschlossen', ['quelle.ts', '2', '4'], 2, '', /Keine Funktion umschließt/)
  fall('Abschnitt bis zur schließenden Klammer wird nicht umschlossen', ['quelle.ts', '8', '10'], 2, '', /Keine Funktion umschließt/)
  fall('Aufruf ohne Argumente', [], 2, '', /Aufruf: node tools\/abschnitt-schnittstelle\.mjs <datei> <von> <bis>/)
  fall('Aufruf mit zwei Argumenten', ['quelle.ts', '4'], 2, '', /Aufruf: /)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`abschnitt-schnittstelle.test: ${faelle} Fälle ok`)
