/** Tests zu `tools/wissen-bezeichner.mjs`: Aufruf `node tools/wissen-bezeichner.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, codeDateien, istBezeichner, wissenBezeichner, woerter } from './wissen-bezeichner.mjs'

assert.equal(process.exitCode, undefined, 'der Import startet main() nicht')

// Bezeichner: camelCase und PascalCase ab sechs Zeichen; Pfad, Wort, Punkt, Leerzeichen, Kennung ausgeschlossen.
assert.equal(istBezeichner('taktFolgeNach'), true)
assert.equal(istBezeichner('WocheMeineNeu'), true, 'PascalCase')
assert.equal(istBezeichner('ladeBasis()'), true, 'Klammern am Ende gehören dazu')
assert.equal(istBezeichner('abcdeF'), true, 'genau sechs Zeichen')
assert.equal(istBezeichner('abcdF'), false, 'fünf Zeichen sind zu kurz')
assert.equal(istBezeichner('AbCd()'), false, 'die Klammern zählen nicht mit: vier Zeichen')
assert.equal(istBezeichner('Daten'), false, 'ein Wort')
assert.equal(istBezeichner('Wochenplan'), false, 'ein großgeschriebenes Wort ohne zweiten Großbuchstaben')
assert.equal(istBezeichner('wochenplan'), false, 'ein kleingeschriebenes Wort')
assert.equal(istBezeichner('tools/aBcdefg.ts'), false, 'Pfad')
assert.equal(istBezeichner('obj.fooBar'), false, 'Punkt')
assert.equal(istBezeichner('foo Bar'), false, 'Leerzeichen')
assert.equal(istBezeichner('foo_barBaz'), false, 'Unterstrich')
assert.equal(istBezeichner('fooBar_baz'), false, 'Unterstrich hinter einem camelCase-Anfang')
assert.equal(istBezeichner('GRENZE_PFAD'), false, 'KONSTANTE')
assert.equal(istBezeichner('B0HMCFML35'), false, 'Kennung ohne Kleinbuchstaben')
assert.equal(istBezeichner('--bericht'), false)
assert.equal(istBezeichner('fooBar()()'), false, 'nur ein Klammerpaar')
console.log('  ✓ Bezeichner: camelCase/PascalCase ab sechs Zeichen; Pfad, Wort, Punkt, Leerzeichen, Kennung ohne Urteil')

assert.deepEqual([...woerter('export function alphaEins() { return betaZwei$ + $gamma }')].sort(), ['$gamma', 'alphaEins', 'betaZwei$', 'export', 'function', 'return'])
assert.deepEqual(codeDateien(new Set(['tools/b.mjs', 'tools/a.ts', 'tools/x.json', 'tools/y.md', 'web/src/k.tsx', 'web/public/k.js', 'worker/src/w.ts', 'extension/e.js', 'shared/s.ts', 'pipeline/p.sh', 'docs/wissen/d.ts', 'status.ts', 'docs/tools/f.ts', 'x/pipeline/g.ts'])), ['extension/e.js', 'pipeline/p.sh', 'shared/s.ts', 'tools/a.ts', 'tools/b.mjs', 'web/src/k.tsx', 'worker/src/w.ts'])
console.log('  ✓ Code-Dateien: Endung und Ordner; Wörter als ganze Bezeichner')

// Text: Fixture-Code kennt nur vorhandenEins und vorhandenZwei; vorhandenEinsBis ist ein anderes Wort.
const kenntNur = (...namen) => (n) => namen.includes(n)
const kennt = kenntNur('vorhandenEins', 'VorhandenZwei')
const z = (text, k = kennt) => wissenBezeichner(text, k).map((f) => `${f.zeile}:${f.name}`).join(' ')
assert.equal(z('Hier `verschwundenEins` steht.'), '1:verschwundenEins', 'Treffer')
assert.equal(z('Hier `vorhandenEins` steht.'), '', 'vorhandener Bezeichner')
assert.equal(z('Hier `VorhandenZwei` steht.'), '', 'vorhandener PascalCase-Bezeichner')
assert.equal(z('Hier `vorhandenEinsBis` steht.'), '1:vorhandenEinsBis', 'ganzes Wort, nicht Anfang eines anderen')
assert.equal(z('Hier `verschwundenEins()` steht.'), '1:verschwundenEins', 'Klammern werden abgezogen')
assert.equal(z('Hier `vorhandenEins()` steht.'), '', 'mit Klammern vorhanden')
assert.equal(z('Hier `tools/verschwundenEins.ts` steht.'), '', 'Pfad')
assert.equal(z('Hier `verschwundenEins.ts` und `a.verschwundenZwei` steht.'), '', 'Punkt')
assert.equal(z('Hier `kuXy` und `Wort` steht.'), '', 'kurze Wörter und ein einfaches Wort')
assert.equal(z('Hier `verschwunden eins` steht.'), '', 'Leerzeichen')
assert.equal(z('Hier verschwundenEins ohne Backticks.'), '', 'ohne Backticks kein Urteil')
assert.equal(z('`aaaaaaB` und `aaaaaaB` doppelt.'), '1:aaaaaaB', 'je Zeile und Name ein Fund')
assert.equal(z('Zeile eins.\n`aaaaaaB` und `bbbbbbC`.\n`aaaaaaB` wieder.'), '2:aaaaaaB 2:bbbbbbC 3:aaaaaaB', 'Zeilennummern und Reihenfolge')
console.log('  ✓ Text: Treffer, vorhandener Name, ganzes Wort, Pfad, Punkt, kurz, Leerzeichen')

for (const w of ['entfernt', 'nicht mehr', 'gestrichen', 'früher', 'geplant', 'geplante', 'nie gebaut', 'noch nicht', 'im Code nicht gefunden', 'fremde Schnittstelle', 'entfallen', 'Früher', 'Noch nicht', 'ENTFERNT']) assert.equal(z(`Das ${w}: \`verschwundenEins\`.`), '', `Vermerkwort ${w}`)
assert.equal(z('Das ist `verschwundenEins` und der Vermerk entfernte Dinge.'), '1:verschwundenEins', 'entfernte ist ein anderes Wort')
assert.equal(z('Das ist `verschwundenEins` und fremde Schnittstellen hier.'), '1:verschwundenEins', 'fremde Schnittstellen ist ein anderes Wort')
assert.equal(z('Das ist `verschwundenEins`, im Code nicht gefunden, Stand 12.12.2026.'), '', 'Vermerk mit Komma')
assert.equal(z('Das ist unentfernt: `verschwundenEins`.'), '1:verschwundenEins', 'ein Wort, das auf einem Vermerkwort endet, ist keiner')
assert.equal(z('Er hat sich verplant: `verschwundenEins`.'), '1:verschwundenEins', 'Teil eines Wortes zählt nicht')
assert.equal(z('Das `entfernt` und `verschwundenEins`.'), '1:verschwundenEins', 'ein Vermerkwort in Backticks gilt nicht')
assert.equal(z('Entfernt.\n`verschwundenEins` folgt in der nächsten Zeile.'), '2:verschwundenEins', 'der Vermerk gilt nur für seine Zeile')
assert.equal(z('| `verschwundenEins` | früher da |'), '', 'Tabellenzeile mit Vermerk')
console.log('  ✓ Vermerkwort: nur ganze Wörter außerhalb von Backticks in derselben Zeile')

assert.equal(z('```\n`verschwundenEins`\n```\n`verschwundenZwei`'), '4:verschwundenZwei', 'Codezaun zählt nicht')
assert.equal(z('~~~\n`verschwundenEins`\n~~~\n`verschwundenZwei`'), '4:verschwundenZwei', 'Tilden-Zaun zählt nicht')
assert.equal(z('# Titel `verschwundenEins`'), '1:verschwundenEins', 'Überschrift zählt')
console.log('  ✓ Codezaun ausgenommen')

assert.match(basisFehler(5, { funde: 4 }), /funde 5 > Basis 4/)
assert.equal(basisFehler(4, { funde: 4 }), null)
assert.equal(basisFehler(3, { funde: 4 }), null)
assert.equal(basisFehler(9, null), null)
assert.equal(basisFehler(9, {}), null, 'Basis ohne Zahl: kein Vergleich')
const liste = lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/)
assert.ok(liste.includes('tools/wissen-bezeichner.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Ratsche: Vergleich mit der Basis; Verdrahtung in check:logic')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-bezeichner.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis } })
const schreibe = (wurzel, dateien) => {
  for (const [n, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, n)), { recursive: true })
    writeFileSync(join(wurzel, n), inhalt)
  }
}
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-bezeichner-'))
try {
  const dat = {
    'tools/a.ts': 'export function vorhandenEins() {}\n',
    'web/src/b.tsx': 'export const VorhandenZwei = 1\n',
    'web/public/c.js': 'var nurImPublicOrdner = 1\n',
    'docs/wissen/x.md': 'Weg `verschwundenEins` hier.\nGut `vorhandenEins` und `VorhandenZwei`.\nPfad `tools/pfadEinsZwei.ts` und kurz `kuXy`.\nVermerk: `verschwundenZwei` ist entfernt.\nNur public `nurImPublicOrdner` hier.\n',
    'docs/wissen/unter/y.md': 'Weg `verschwundenDrei`.\n',
  }
  schreibe(wegwerf, dat)
  assert.equal(spawnSync('git', ['-C', wegwerf, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', wegwerf, 'add', '-A'], { timeout: 60000 }).status, 0)
  writeFileSync(join(wegwerf, 'tools/lokal.ts'), 'export const nurLokalDa = 1\n') // nicht versioniert: kein Code
  writeFileSync(join(wegwerf, 'docs/wissen/z.md'), 'Lokal `nurLokalDa` hier.\n') // nicht versioniert: nicht geprüft
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, `--bericht Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('docs/wissen/x.md:1 verschwundenEins'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/x.md:5 nurImPublicOrdner'), `Code nur unter web/public zählt nicht: ${bericht.stdout}`)
  assert.ok(zeilen.some((l) => l === 'Summe: funde 2'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('verschwundenZwei') && !bericht.stdout.includes('verschwundenDrei') && !bericht.stdout.includes('pfadEinsZwei') && !bericht.stdout.includes('nurLokalDa'), `kein Fund: Vermerk, Unterordner, Pfad, nicht versioniert (${bericht.stdout})`)
  const grenzDatei = join(wegwerf, 'tools', 'wissen-bezeichner-grenze.json')
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: Grenze 0, rot')
  assert.ok(ohne.stderr.includes('2 (erlaubt 0)'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "funde": 2 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "funde": 1 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'über der Grenze rot')
  writeFileSync(grenzDatei, '{ "funde": 5 }\n')
  assert.ok(lauf(wegwerf).stdout.includes('Die Grenze kann sinken'), 'darunter: Hinweis')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.equal(JSON.parse(lies(grenzDatei, 'utf8')).funde, 2, 'festschreiben senkt auf den Stand')
  assert.match(lies(grenzDatei, 'utf8'), /^\{\n {2}"_hinweis": "Nur durch --festschreiben gesenkt[^"]*",\n {2}"funde": 2\n\}\n$/, 'Format der Grenzdatei')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), `${lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8')}Noch \`verschwundenVier\` da.\n`)
  writeFileSync(grenzDatei, '{ "funde": 2 }\n')
  const nie = lauf(wegwerf, '--festschreiben')
  assert.equal(nie.status, 0)
  assert.equal(lies(grenzDatei, 'utf8'), '{ "funde": 2 }\n', 'festschreiben hebt nie und schreibt bei gleichem Stand nichts')
  assert.ok(nie.stdout.includes('Grenze funde 2 → 2.'), nie.stdout)
  for (const kaputt of ['{ "funde": "x" }', '{ "funde": -1 }', '{ "funde": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(wegwerf)
    assert.notEqual(k.status, 0, `kaputte Grenze ${kaputt} ist kein Grün`)
    assert.ok(k.stderr.includes('„funde“ ist keine ganze Zahl ≥ 0'), k.stderr)
  }
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei, Festschreiben')

  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot, auch wenn der Stand darunter liegt.
  const pr = join(wegwerf, 'pr')
  const g = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', pr, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  schreibe(pr, { 'tools/a.ts': dat['tools/a.ts'], 'docs/wissen/x.md': 'Weg `verschwundenEins`.\n', 'tools/wissen-bezeichner-grenze.json': '{ "funde": 1 }\n' })
  assert.equal(spawnSync('git', ['-C', pr, 'init', '-q'], { timeout: 60000 }).status, 0)
  g('add', '-A')
  g('commit', '-q', '-m', 'basis')
  g('checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, 'tools', 'wissen-bezeichner-grenze.json'), '{ "funde": 5 }\n')
  g('commit', '-q', '-am', 'seite')
  g('checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis weiter')
  g('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('funde 5 > Basis 1'), hoeher.stderr)
  // Ohne Merge-Commit: kein Grün, weil die Basis fehlt.
  const leer = join(wegwerf, 'leer')
  schreibe(leer, { 'docs/wissen/x.md': 'Nichts.\n', 'tools/wissen-bezeichner-grenze.json': '{ "funde": 0 }\n' })
  assert.equal(spawnSync('git', ['-C', leer, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', leer, 'add', '-A'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', leer, 'commit', '-q', '-m', 'eins'], { timeout: 60000 }).status, 0)
  const unlesbar = lauf(leer)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('wissen-bezeichner: Basis nicht lesbar (PR-Basis: HEAD ist kein Merge-Commit'), unlesbar.stderr)
  ereignis = ''
  assert.equal(lauf(leer).status, 0, 'ohne PR-Ereignis grün')
  // Die Basis hat keine Grenzdatei (der PR legt sie an): kein Vergleich, es gilt nur die Grenzdatei.
  const neu = join(wegwerf, 'neu')
  const gn = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', neu, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  schreibe(neu, { 'docs/wissen/x.md': 'Nichts.\n' })
  assert.equal(spawnSync('git', ['-C', neu, 'init', '-q'], { timeout: 60000 }).status, 0)
  gn('add', '-A')
  gn('commit', '-q', '-m', 'basis')
  gn('checkout', '-q', '-b', 'seite')
  schreibe(neu, { 'tools/wissen-bezeichner-grenze.json': '{ "funde": 5 }\n' })
  gn('add', '-A')
  gn('commit', '-q', '-m', 'seite')
  gn('checkout', '-q', '-')
  writeFileSync(join(neu, 'README.md'), 'x\n')
  gn('add', '-A')
  gn('commit', '-q', '-m', 'basis weiter')
  gn('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const neueDatei = lauf(neu)
  assert.equal(neueDatei.status, 0, `Basis ohne Grenzdatei: grün (${neueDatei.stderr})`)
  ereignis = ''
  // Versioniert, aber von der Platte gelöscht: kein Absturz, kein Code.
  const weg = join(wegwerf, 'weg')
  schreibe(weg, { 'tools/a.ts': dat['tools/a.ts'], 'docs/wissen/x.md': 'Gut `vorhandenEins`.\n' })
  assert.equal(spawnSync('git', ['-C', weg, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', weg, 'add', '-A'], { timeout: 60000 }).status, 0)
  rmSync(join(weg, 'tools/a.ts'))
  const geloescht = lauf(weg, '--bericht')
  assert.equal(geloescht.status, 0, geloescht.stderr)
  assert.ok(geloescht.stdout.includes('docs/wissen/x.md:1 vorhandenEins'), geloescht.stdout)
  console.log('  ✓ Prozess: Basisvergleich im PR-Ereignis')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-bezeichner: alle Tests grün')
