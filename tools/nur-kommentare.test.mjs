/**
 * Test von `tools/nur-kommentare.mjs`: Das Werkzeug vergleicht jede gegenüber HEAD geänderte Code-Datei vor und nach dem Entfernen der Kommentare
 * (`ts.transpileModule`) und meldet Exit 0 (nur Kommentare) oder 1 (Code geändert). Der Test baut ein Wegwerf-Repo (echtes git, `node_modules` verknüpft,
 * kein Netz), legt je Fall eine Datei an und ändert sie im Arbeitsordner: Kommentar innerhalb eines Objektliterals, Umbruch eines Objekts (zählt als Codeänderung),
 * ein Zeichen in einem Textliteral, Zahl, JSX-Datei, CSS (wird nicht geprüft), keine Änderung (0 Dateien) und ein Lauf mit zwei Dateien, von denen nur eine
 * Code ändert. Der Prüfling läuft im Wegwerf-Repo als Arbeitsordner.
 * Aufruf: node tools/nur-kommentare.test.mjs
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const WERKZEUG = join(hier, 'nur-kommentare.mjs')
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const repo = mkdtempSync(join(tmpdir(), 'nur-kommentare-'))
const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true }).trim()
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(repo, pfad)), { recursive: true })
  writeFileSync(join(repo, pfad), text)
}
const lauf = () => spawnSync(process.execPath, [WERKZEUG], { cwd: repo, encoding: 'utf8', timeout: 120000, windowsHide: true })
/** Alle Dateien auf den Ausgangsstand HEAD zurück (nur die Dateien dieses Tests, `git checkout` im Wegwerf-Repo). */
const zurueck = () => git('checkout', '-q', '--', '.')

const ALT = {
  'a.ts': 'export const wert = {\n  a: 1,\n  b: 2,\n}\nexport function f(x: number): number {\n  return x + 1\n}\n',
  'b.mjs': "export const name = 'eins'\nexport const zahl = 10\n",
  'c.tsx': 'export const K = () => <div className="a">Hallo</div>\n',
  'd.css': '.a { color: red }\n',
  'e.js': 'module.exports = { x: 1 }\n',
}

try {
  git('init', '-q')
  symlinkSync(resolve(hier, '../node_modules'), join(repo, 'node_modules'), 'dir')
  schreibe('package.json', '{ "name": "kulisse" }\n')
  schreibe('.gitignore', 'node_modules\n')
  for (const [p, t] of Object.entries(ALT)) schreibe(p, t)
  git('add', '.')
  git('commit', '-q', '-m', 'stand')

  const r0 = lauf()
  pruefe('nichts geändert: Exit 0, 0 Dateien geprüft', r0.status === 0 && r0.stdout.trim() === '0 Dateien geprüft, 0 mit Codeänderung.', [r0.status, r0.stdout, r0.stderr])

  schreibe('a.ts', ALT['a.ts'].replace('  a: 1,\n', '  // neue Erklärung im Objekt\n  a: 1, // und hinter dem Wert\n').replace('export function f', '/** Doku */\nexport function f'))
  const r1 = lauf()
  pruefe('Kommentare in Objektliteral, hinter dem Wert und als Doku: Exit 0', r1.status === 0 && r1.stdout.trim() === '1 Dateien geprüft, 0 mit Codeänderung.', [r1.status, r1.stdout, r1.stderr])
  zurueck()

  schreibe('a.ts', 'export const wert = { a: 1, b: 2 }\nexport function f(x: number): number { return x + 1 }\n')
  const r2 = lauf()
  pruefe('Umbruch und Einrückung geändert: Exit 1 (verglichen wird der übersetzte Text: ein einzeiliges Objekt ist ein anderer Text als ein mehrzeiliges)', r2.status === 1 && r2.stdout.includes('✖ a.ts'), [r2.status, r2.stdout])
  zurueck()

  schreibe('a.ts', ALT['a.ts'].replace('return x + 1', 'return x + 2'))
  const r3 = lauf()
  pruefe('Zahl im Code geändert: Exit 1, Datei genannt', r3.status === 1 && r3.stdout.includes('✖ a.ts: Code verschieden ab Zeichen') && r3.stdout.includes('1 Dateien geprüft, 1 mit Codeänderung.'), [r3.status, r3.stdout])
  pruefe('Ausgabe zeigt alte und neue Stelle', /…[^…]*x \+ 1[^…]*… \/ …[^…]*x \+ 2[^…]*…/.test(r3.stdout), r3.stdout)
  zurueck()

  schreibe('b.mjs', ALT['b.mjs'].replace("'eins'", "'zwei'"))
  const r4 = lauf()
  pruefe('Textliteral geändert (.mjs): Exit 1', r4.status === 1 && r4.stdout.includes('✖ b.mjs'), [r4.status, r4.stdout])
  zurueck()

  schreibe('c.tsx', ALT['c.tsx'].replace('Hallo', 'Tschüss'))
  const r5 = lauf()
  pruefe('JSX-Text geändert (.tsx): Exit 1', r5.status === 1 && r5.stdout.includes('✖ c.tsx'), [r5.status, r5.stdout])
  zurueck()
  schreibe('c.tsx', `// Kopf\n${ALT['c.tsx']}`)
  const r5b = lauf()
  pruefe('JSX-Datei: nur ein Kommentar neu: Exit 0', r5b.status === 0 && r5b.stdout.includes('1 Dateien geprüft, 0 mit Codeänderung.'), [r5b.status, r5b.stdout])
  zurueck()

  schreibe('d.css', '.a { color: blue }\n')
  const r6 = lauf()
  pruefe('CSS wird nicht geprüft: Exit 0, 0 Dateien', r6.status === 0 && r6.stdout.trim() === '0 Dateien geprüft, 0 mit Codeänderung.', [r6.status, r6.stdout])
  zurueck()

  schreibe('e.js', 'module.exports = { x: 2 }\n')
  const r7 = lauf()
  pruefe('.js zählt zu den geprüften Endungen: Exit 1', r7.status === 1 && r7.stdout.includes('✖ e.js'), [r7.status, r7.stdout])
  zurueck()

  // Zwei Dateien: nur Kommentar in a.ts, Code in b.mjs — Exit 1, nur b.mjs genannt, Zählung 2 / 1.
  schreibe('a.ts', `// Kopf\n${ALT['a.ts']}`)
  schreibe('b.mjs', ALT['b.mjs'].replace('10', '11'))
  const r8 = lauf()
  pruefe('zwei Dateien: Zählung 2 geprüft, 1 mit Codeänderung; nur b.mjs genannt', r8.status === 1 && r8.stdout.includes('2 Dateien geprüft, 1 mit Codeänderung.') && r8.stdout.includes('✖ b.mjs') && !r8.stdout.includes('✖ a.ts'), [r8.status, r8.stdout])
  zurueck()

  // Eine neue, nur eingereihte Datei kennt HEAD nicht: der Lauf bricht ab (Exit ≠ 0), er meldet nicht „nur Kommentare“.
  schreibe('neu.ts', 'export const n = 1\n')
  git('add', 'neu.ts')
  const r9 = lauf()
  pruefe('Datei, die HEAD nicht kennt: kein Exit 0', r9.status !== 0, [r9.status, r9.stdout])
} finally {
  rmSync(repo, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('nur-kommentare: ok')
