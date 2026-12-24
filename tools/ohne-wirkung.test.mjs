/**
 * Test zu `ohne-wirkung.mjs`: Welche Änderung erreicht keine andere Datei? Jeder Fall, der als wirkungslos gilt, hat einen Gegenfall, der sich nur in der Wirkung
 * unterscheidet; dazu die Leser des Textes. Läuft er auf einer neuen Node-Fassung rot, kann sie Quelltexte nicht mehr vergleichen (`stripTypeScriptTypes` ohne `transform`).
 */
import assert from 'node:assert/strict'
import { bleibende, codeKern, nurExportDazu, wirksame } from './ohne-wirkung.mjs'

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

const ALT = `import { a, type T } from './a.ts'
const LISTE = new Set<string>(['tv', 'disc'])
/** Rechnet. */
export function f(x: number): number {
  return LISTE.has(String(x)) ? a : x // hinten
}
`
/** Erreicht die Änderung ALT -> `neu` an `pfad` andere Dateien? `mehr` = weitere Quelltexte des Stands. */
const wirkt = (neu, { pfad = 'shared/m.ts', alt = ALT, mehr = {} } = {}) => {
  const texte = new Map(Object.entries({ [pfad]: neu ?? '', 'pipeline/nutzer.ts': "import { f } from '../shared/m.ts'\nf(1)\n", ...mehr }))
  return wirksame([pfad], { alt: new Map([[pfad, alt]]), neu: new Map([[pfad, neu]]), texte, pruefungen: new Set() }).ohne.length === 0
}
const mit = (von, nach) => {
  assert.equal(ALT.split(von).length, 2, von)
  return ALT.replace(von, () => nach)
}

gleich('diese Node-Fassung kann Quelltexte vergleichen', codeKern('const a: number = 1') === null, false)
gleich('Kommentar, Typ, Zeilenumbruch: keine Wirkung', [mit('Rechnet', 'Rechnet anders'), mit('x: number', 'x: number | bigint'), mit(', type T', ''), mit('? a', '\n    ? a')].map((n) => wirkt(n)), [false, false, false, false])
gleich('Wert, Name, Import, Reihenfolge: Wirkung', [mit("'tv', 'disc'", "'tv'"), mit(' : x //', ' : -x //'), mit("import { a, type T } from './a.ts'", "import { a } from './a.ts'\nimport './neu.ts'"), `${ALT}f(1)\n`].map((n) => wirkt(n)), [true, true, true, true])
gleich('nur `export` dazu: keine Wirkung; zusammen mit einem anderen Wert schon', [wirkt(mit('const LISTE', 'export const LISTE')), wirkt(mit('const LISTE', 'export const LISTE').replace("'disc'", "'kino'"))], [false, true])
gleich('`export` weg oder eine Deklaration dazu: Wirkung', [wirkt(mit('export function', 'function')), wirkt(`${ALT}export const neu = 1\n`)], [true, true])
gleich('`export` dazu, aber jemand bindet mit * ein: Wirkung', ["export * from './m.ts'", "import * as m from '../shared/m.js'", "export * as m from '@shared/m'", "export * from './n.ts'"].map((z) => wirkt(mit('const LISTE', 'export const LISTE'), { mehr: { 'shared/alle.ts': `${z}\n` } })), [true, true, true, false])
gleich('ein Kommentar stört auch bei * nicht', wirkt(mit('Rechnet', 'Zählt'), { mehr: { 'shared/alle.ts': "export * from './m.ts'\n" } }), false)
gleich('nicht lesbar, neu, gelöscht, andere Endung: Wirkung', [wirkt('const a = <div/>\n', { pfad: 'web/a.tsx', alt: 'const a = <div/> // x\n' }), wirkt('export const = 1\n'), wirkt(ALT, { alt: null }), wirkt(null), wirkt('{ }', { pfad: 'tools/a.json', alt: '{}' })], [true, true, true, true, true])
gleich('JavaScript zählt wie TypeScript', ['tools/a.mjs', 'tools/a.js', 'tools/a.cjs', 'tools/a.mts'].map((pfad) => wirkt('const a = 1 // neu\n', { pfad, alt: 'const a = 1\n' })), [false, false, false, false])

{
  const imText = 'const t = `\nconst a = 1;\n`;\nconst b = 2;\n'
  gleich('Zeile in einem mehrzeiligen Text ist kein Code', [nurExportDazu(imText, imText.replace('const a', 'export const a')), nurExportDazu(imText, imText.replace('const b', 'export const b'))], [false, true])
  gleich('jede Art von Deklaration, sonst nichts', ['const a = 1;', 'let a = 1;', 'class A {', 'function f() {', 'async function f() {', 'a = 1;', 'constant();'].map((z) => nurExportDazu(z, `export ${z}`)), [true, true, true, true, true, false, false])
  gleich('eine Zeile mehr oder weniger', [nurExportDazu('a;\nb;', 'a;'), nurExportDazu('a;', 'a;\nb;')], [false, false])
}

{
  // Zwei wirkungslose, zwei wirksame Dateien; die Leser nennen eine wirkungslose
  const pfade = ['shared/m.ts', 'shared/n.ts', 'shared/echt.ts', 'docs/x.md']
  const alt = new Map([['shared/m.ts', 'const a = 1\n'], ['shared/n.ts', 'const b = 1\n'], ['shared/echt.ts', 'const c = 1\n'], ['docs/x.md', 'a']])
  const neu = new Map([['shared/m.ts', 'const a = 1 // m\n'], ['shared/n.ts', 'export const b = 1\n'], ['shared/echt.ts', 'const c = 2\n'], ['docs/x.md', 'b']])
  const texte = new Map(Object.entries({
    'pipeline/check-liest.ts': "readFileSync(join('shared', 'm.ts'))\n",
    'tools/liest-adresse.mjs': "readFileSync(new URL('../shared/n.ts', import.meta.url))\n",
    'pipeline/nutzer.ts': "import { b } from '../shared/n.ts'\nconst m = await import('../shared/m.ts')\nrequire('./m.ts')\n",
    'pipeline/kommentar.ts': '// siehe shared/m.ts\n * m.ts\nweiter()\n',
    'pipeline/andere.ts': "liest('shared/echt.ts')\n",
  }))
  const r = wirksame(pfade, { alt, neu, texte, pruefungen: new Set() })
  gleich('ohne Wirkung sind genau die zwei', r.ohne, ['shared/m.ts', 'shared/n.ts'])
  gleich('es bleiben die übrigen und wer den Text der zwei lesen könnte, nicht wer sie importiert oder im Kommentar nennt', r.start, ['shared/echt.ts', 'docs/x.md', 'pipeline/check-liest.ts', 'tools/liest-adresse.mjs'])
  gleich('eine geänderte Prüfung läuft immer', wirksame(pfade, { alt, neu, texte, pruefungen: new Set(['shared/m.ts']) }).ohne, ['shared/n.ts'])
  gleich('auch eine einzelne wirkungslose fällt heraus', wirksame(['shared/m.ts', 'docs/x.md'], { alt, neu, texte: new Map(), pruefungen: new Set() }), { start: ['docs/x.md'], ohne: ['shared/m.ts'] })
  gleich('ohne wirkungslose Datei bleibt die Liste', wirksame(['docs/x.md'], { alt, neu, texte, pruefungen: new Set() }), { start: ['docs/x.md'], ohne: [] })
}

{
  const p = (pfad) => ({ pfad, dauer: 1 })
  const texte = new Map([['a.ts', 'x()'], ['b.ts', 'x()'], ['c.ts', "readdirSync('shared')"], ['d.ts', "globSync('**')"], ['e.ts', "git('ls-files')"]])
  gleich('es bleiben die nahen und die, die Ordner durchgehen, in alter Reihenfolge', bleibende(['e.ts', 'c.ts', 'b.ts', 'a.ts', 'd.ts', 'f.ts'].map(p), [p('a.ts'), p('fremd.ts')], texte).map((x) => x.pfad), ['e.ts', 'c.ts', 'a.ts', 'd.ts'])
}

console.log(`ohne-wirkung.test: ${anzahl} Fälle grün`)
