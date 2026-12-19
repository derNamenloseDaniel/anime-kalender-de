/** Tests zu `tools/wissen-bezeichner.mjs`: Aufruf `node tools/wissen-bezeichner.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUSGENOMMEN, BELEG, aenderungenVon, ausgenommen, ausnahmeUrteil, basisFehler, beruehrtName, bezeichnerVon, fremdFehler, gitPruefer, hatBeleg, leseFremd, kandidaten, neueGrenze, urteil, veraltet, vermerkAusnahme, woerter } from './wissen-bezeichner.mjs'

assert.equal(process.exitCode, undefined, 'der Import startet main() nicht')
const z = (r) => r.veraltet.map((e) => `${e.zeile}:${e.name}${e.datiert ? '*' : ''}`).join(' ')

// Code-Name: camelCase/PascalCase oder mit Klammern; gewöhnliches Wort, Pfad, Option, Konstante nicht.
assert.equal(bezeichnerVon('folgeNachTakt'), 'folgeNachTakt')
assert.equal(bezeichnerVon('folgeAmVerpasstenTermin()'), 'folgeAmVerpasstenTermin', 'Klammern werden abgeschnitten')
assert.equal(bezeichnerVon('DetailPanel'), 'DetailPanel', 'PascalCase')
assert.equal(bezeichnerVon('$deltaX'), '$deltaX')
assert.equal(bezeichnerVon('  alphaEins '), 'alphaEins', 'Leerraum am Rand')
assert.equal(bezeichnerVon('holen()'), 'holen', 'Klammern: ab drei Zeichen')
assert.equal(bezeichnerVon('get()'), 'get', 'Klammern: genau drei Zeichen genügen')
assert.equal(bezeichnerVon('ok()'), null, 'Klammern: zwei Zeichen sind ein Wort')
assert.equal(bezeichnerVon('Daten'), null, 'ein Wort')
assert.equal(bezeichnerVon('check'), null)
assert.equal(bezeichnerVon('GRENZE_PFAD'), null, 'KONSTANTE: kein Großbuchstabe nach Kleinbuchstabe')
assert.equal(bezeichnerVon('beta_zwei'), null, 'snake_case ohne Großbuchstaben')
assert.equal(bezeichnerVon('tools/a.ts'), null, 'Pfad')
assert.equal(bezeichnerVon('a.bC'), null, 'Punkt')
assert.equal(bezeichnerVon('--festSchreiben'), null, 'Option')
assert.equal(bezeichnerVon('foo Bar'), null, 'Leerraum innen')
assert.equal(bezeichnerVon('fooBar(1)'), null, 'Aufruf mit Argument')
assert.equal(bezeichnerVon('1fooBar'), null, 'beginnt mit Ziffer')
assert.equal(bezeichnerVon(''), null)
console.log('  ✓ Code-Name: camelCase, PascalCase, mit Klammern; kein Wort, Pfad, Option, Konstante')

// Wörter und Ausnahmen.
assert.deepEqual([...woerter('const a = fooBar($x) + fooBar_zwei; a.b')].sort(), ['$x', 'a', 'b', 'const', 'fooBar', 'fooBar_zwei'], 'ganze Wörter mit _ und $')
assert.equal(woerter('prefooBar fooBarBis').has('fooBar'), false, 'nur ganze Wörter')
assert.equal(woerter('').size, 0)
assert.equal(ausgenommen('docs/wissen/a.md'), true)
assert.equal(ausgenommen('daniel-zum-abarbeiten/00-wache.md'), true, 'Wache-Berichte nennen Namen aus Daten')
assert.equal(ausgenommen('data/titles.json'), true)
assert.equal(ausgenommen('public/data/pruefstand.json'), true)
assert.equal(ausgenommen('tools/wissen-bezeichner.test.mjs'), true, 'der Test nennt Beispielnamen')
assert.equal(ausgenommen('tools/wissen-bezeichner.mjs'), false, 'das Werkzeug selbst ist Code')
assert.equal(ausgenommen('tools/wissen-namen.mjs'), false)
assert.equal(ausgenommen('docsextra/x.ts'), false, 'Präfix nur als Ordner')
assert.equal(ausgenommen('pipeline/lib/ausgeblieben.ts'), false)
assert.ok(AUSGENOMMEN.every((a) => !a.endsWith('/')))
console.log('  ✓ Wörter ganz; Ausnahmen: Doku, Daten, Beispieldateien')

// Code der Fixture: folgeAmVerpasstenTermin und alphaEins gibt es, folgeNachTakt und gammaDrei nicht.
const code = woerter('export function folgeAmVerpasstenTermin() {}\nexport const alphaEins = 1\nfunction hilfeFuerMich() {}\nconst prefixGammaDrei = 2\n')

const text = [
  '# Titel (Stand 01.10.2026)', // 1: Datum nur auf Ebene 1: erbt nicht
  '',
  'Gut `alphaEins` und `folgeAmVerpasstenTermin()` gibt es.', // 3: beide im Code
  'Der Name `folgeNachTakt` steht in der Doku.', // 4: veraltet (Basisfall PR 6488)
  'Das Wort `Daten` und der Pfad `tools/a.ts` sind kein Name.', // 5: kein Code-Name
  'Dazu `gammaDrei()` und `prefixGammaDrei`.', // 6: gammaDrei veraltet (nur als Teil eines Wortes im Code), prefixGammaDrei gut
  'Früher hieß sie `folgeNachTakt` (a1b2c3d).', // 7: Vergangenheitswort mit Kurz-SHA: kein Urteil
  'Das ist `gammaVier` und nicht mehr gültig, siehe #6511.', // 8: „nicht mehr“ mit #PR: kein Urteil
  '| Spalte | `gammaDrei` | `alphaEins` |', // 9: Tabelle: nur gammaDrei veraltet
  '```',
  'Zaun `gammaDrei`', // 11
  '```',
  '## Lehre (12.11.2026)', // 13
  'Datiert `gammaDrei`.', // 14: veraltet, datiert
  '### Unterpunkt ohne Datum',
  'Erbt `gammaDrei`.', // 16: datiert (Überschrift darüber trägt Datum)
  '## Neuer Abschnitt',
  'Undatiert `gammaDrei`. Zweiter Satz mit `alphaEins`.', // 18: veraltet, nicht datiert
  'Ein Satz früher `gammaDrei` (733a2a1824). Der nächste `gammaDrei`.', // 19: erster Satz Vermerk mit SHA, zweiter zählt
  '~~~',
  'Zaun `gammaDrei`', // 21
  '~~~',
  '## Überschrift mit `gammaDrei`', // 23: eine Überschrift ist kein Satz
  'Mit `a.alphaEins` und `alphaEins`.', // 24: `a.alphaEins` ist kein Name, alphaEins gut
  'Alternativ `alphaEinsBis`.', // 25: ganzes Wort: alphaEinsBis gibt es nicht
  'Der Wert `bisher` und `gammaDrei`.', // 26: das Vermerkwort steht nur im Backtick: zählt nicht
  'Früher hieß sie `folgeNachTakt`.', // 27: Vermerkwort ohne Beleg: bleibt Kandidat (Fall 6617)
  'Nicht mehr da: `gammaDrei`, Zahl 1234567 und das Wort defaced.', // 28: Zahl und Wort sind kein Beleg
  'Ersetzt `gammaDrei` durch PR 6511.', // 29: PR-Nummer: kein Urteil
  'Entfernt: `gammaDrei` (Commit 733a2a1824).', // 30: SHA: kein Urteil
  'Entfernt: `gammaDrei` (#65).', // 31: zu kurze Nummer: kein Beleg
].join('\n')
assert.equal(z(veraltet(text, code)), '4:folgeNachTakt 6:gammaDrei 9:gammaDrei 14:gammaDrei* 16:gammaDrei* 18:gammaDrei 19:gammaDrei 25:alphaEinsBis 26:gammaDrei 27:folgeNachTakt 28:gammaDrei 31:gammaDrei')
assert.equal(z(veraltet(text, new Set([...code, 'gammaDrei', 'alphaEinsBis', 'folgeNachTakt']))), '', 'steht ein Name im Code, gibt es keinen Befund')
assert.equal(z(veraltet(text, new Set())), '3:alphaEins 3:folgeAmVerpasstenTermin 4:folgeNachTakt 6:gammaDrei 6:prefixGammaDrei 9:gammaDrei 9:alphaEins 14:gammaDrei* 16:gammaDrei* 18:gammaDrei 18:alphaEins 19:gammaDrei 24:alphaEins 25:alphaEinsBis 26:gammaDrei 27:folgeNachTakt 28:gammaDrei 31:gammaDrei', 'ohne Code ist jeder Name veraltet')
assert.equal(kandidaten(text).length, 18)
// Beleg-Commit (Fall 6617): Vermerkwort allein nimmt keinen Satz aus dem Urteil; je Glied (SHA, #PR, ohne) ein Fall.
assert.equal(hatBeleg('weg seit 733a2a1824'), true, 'Kurz-SHA, zehn Zeichen')
assert.equal(hatBeleg('weg seit a1b2c3d'), true, 'Kurz-SHA, genau sieben Zeichen')
assert.equal(hatBeleg('weg seit a1b2c3'), false, 'sechs Zeichen sind zu kurz')
assert.equal(hatBeleg(`weg seit ${'a1'.repeat(20)}`), true, 'volle 40 Zeichen')
assert.equal(hatBeleg(`weg seit ${'a1'.repeat(20)}b`), false, '41 Zeichen sind kein Hash')
assert.equal(hatBeleg('weg seit #6511'), true, '#PR')
assert.equal(hatBeleg('weg seit PR 6511'), true, 'PR-Nummer wie die Doku sie schreibt')
assert.equal(hatBeleg('weg seit #65'), false, 'zu kurze Nummer')
assert.equal(hatBeleg('weg seit 1234567'), false, 'bloße Zahl ohne Buchstaben a–f')
assert.equal(hatBeleg('weg und defaced'), false, 'Wort aus Hex-Buchstaben ohne Ziffer')
assert.equal(hatBeleg('weg ohne alles'), false)
assert.equal(vermerkAusnahme('Früher hieß sie `folgeNachTakt` (a1b2c3d).'), true, 'Vermerk + SHA')
assert.equal(vermerkAusnahme('Entfernt mit #6511.'), true, 'Vermerk + #PR')
assert.equal(vermerkAusnahme('Früher hieß sie `folgeNachTakt`.'), false, 'Vermerk ohne Beleg')
assert.equal(vermerkAusnahme('Der Name `folgeNachTakt` (a1b2c3d).'), false, 'Beleg ohne Vermerkwort schaltet nichts ab')
assert.equal(vermerkAusnahme('Der Wert `bisher` (a1b2c3d).'), false, 'Vermerkwort nur im Backtick')
// Beleg-Commit wirklich geprüft (V57): der Prüfer urteilt je (SHA, Name); je Glied ein Fall.
const attrappe = (tabelle) => (sha, name) => tabelle[`${sha} ${name}`] ?? 'nein'
const echt = attrappe({ 'a1b2c3d gammaDrei': 'ok', 'b2c3d4e1 gammaDrei': 'nein', 'c3d4e5f6 gammaDrei': 'unbekannt' })
const satzMit = (sha) => `Früher hieß sie \`gammaDrei\` (${sha}).`
assert.equal(ausnahmeUrteil(satzMit('a1b2c3d'), 'gammaDrei', echt), 'ok', 'echter SHA, der den Namen berührt')
assert.equal(ausnahmeUrteil(satzMit('b2c3d4e1'), 'gammaDrei', echt), null, 'echter SHA, der den Namen nicht berührt: kein Beleg')
assert.equal(ausnahmeUrteil(satzMit('d4e5f6a1'), 'gammaDrei', echt), null, 'erfundener SHA: kein Beleg')
assert.equal(ausnahmeUrteil(satzMit('c3d4e5f6'), 'gammaDrei', echt), 'unbekannt', 'Commit im flachen Klon nicht prüfbar')
assert.equal(ausnahmeUrteil(satzMit('a1b2c3d'), 'alphaEins', echt), null, 'der Beleg gilt je Name: der SHA berührt alphaEins nicht')
assert.equal(ausnahmeUrteil('Früher `gammaDrei` (b2c3d4e1, a1b2c3d).', 'gammaDrei', echt), 'ok', 'ein stimmender Beleg unter mehreren genügt')
assert.equal(ausnahmeUrteil('Früher `gammaDrei` (c3d4e5f6, b2c3d4e1).', 'gammaDrei', echt), 'unbekannt', 'unbekannt vor falsch')
assert.equal(ausnahmeUrteil('Früher `gammaDrei` (c3d4e5f6, a1b2c3d).', 'gammaDrei', echt), 'ok', 'stimmender Beleg vor unbekanntem')
assert.equal(ausnahmeUrteil('Früher `gammaDrei` (d4e5f6a1, #6511).', 'gammaDrei', echt), 'ok', 'PR-Nummer genügt der Form nach, auch neben falschem SHA')
assert.equal(ausnahmeUrteil('Der Name `gammaDrei` (a1b2c3d).', 'gammaDrei', echt), null, 'ohne Vermerkwort kein Urteil')
assert.equal(ausnahmeUrteil(satzMit('d4e5f6a1'), 'gammaDrei'), 'ok', 'ohne Prüfer zählt die Form')
const textBeleg = ['Früher `gammaDrei` und `alphaEinsBis` (a1b2c3d).', 'Früher `gammaDrei` (b2c3d4e1).', 'Früher `gammaDrei` (c3d4e5f6).'].join('\n')
const warnungen = []
assert.equal(z(veraltet(textBeleg, new Set(), echt, (w) => warnungen.push(`${w.zeile}:${w.name}`))), '1:alphaEinsBis 2:gammaDrei', 'je Name geurteilt: a1b2c3d trägt gammaDrei, nicht alphaEinsBis; b2c3d4e1 trägt nichts')
assert.deepEqual(warnungen, ['3:gammaDrei'], 'nicht prüfbar: Warnung statt Fehler')
assert.equal(z(veraltet(textBeleg, new Set(), echt)), '1:alphaEinsBis 2:gammaDrei', 'ohne warn-Hörer wirft ein nicht prüfbarer Beleg nicht')
// Diff eines Commits lesen (reine Logik): je Datei die hinzugefügten und entfernten Zeilen; Kopfzeilen und Pfade zählen nicht.
const patchBeispiel = ['diff --git a/x/fooBar.ts b/x/fooBar.ts', '--- a/x/fooBar.ts', '+++ b/x/fooBar.ts', '@@ -1 +1 @@', '-alt fooBar', '+neu', '@@ -9,0 +10 @@', '+noch fooBar fooBar', 'diff --git a/y.ts b/y.ts', '--- a/y.ts', '+++ b/y.ts', '@@ -1 +1 @@', '-fooBar', '+fooBar'].join('\n')
assert.deepEqual(aenderungenVon(patchBeispiel), [{ plus: ['neu', 'noch fooBar fooBar'], minus: ['alt fooBar'] }, { plus: ['fooBar'], minus: ['fooBar'] }])
assert.deepEqual(aenderungenVon(''), [], 'Merge-Commit oder leerer Commit: kein Diff')
assert.equal(beruehrtName(aenderungenVon(patchBeispiel), 'fooBar'), true, 'Datei 1: 1 → 2 Vorkommen')
assert.equal(beruehrtName(aenderungenVon(['diff --git a/a b/a', '@@ -1 +1 @@', '-fooBar', '+fooBar'].join('\n')), 'fooBar'), false, 'gleiche Zahl in derselben Datei: berührt nicht')
assert.equal(beruehrtName(aenderungenVon(['diff --git a/a b/a', '@@ -1 +1 @@', '-fooBar', '+x', 'diff --git a/b b/b', '@@ -1 +1 @@', '-y', '+fooBar'].join('\n')), 'fooBar'), true, 'Zahl je Datei, nicht über Dateien summiert (-S wie git)')
assert.equal(beruehrtName(aenderungenVon(patchBeispiel), 'x/fooBar'), false, 'der Pfad in der Kopfzeile ist kein Fundort')
assert.equal(beruehrtName(aenderungenVon(patchBeispiel), 'bazQux'), false)
// gitPruefer mit Attrappe: Diff (diff-tree), alter Weg bei Fehlschlag (cat-file: Commit da?, log -S: berührt?) und flacher Klon.
const aufrufe = []
const diffOhne = 'diff --git a/b b/b\n@@ -1 +1 @@\n-x\n+y\n'
const diffMitName = 'diff --git a/a b/a\n@@ -1 +1 @@\n-alt\n+neu fooBar\n'
const gitAttrappe = (flach, vorhanden, beruehrt, diffGeht = false) => (_w, args) => {
  aufrufe.push(args.join(' '))
  if (args[0] === 'diff-tree') return diffGeht ? { status: 0, stdout: beruehrt ? diffMitName : diffOhne } : { status: vorhanden ? null : 128, stdout: '', stderr: vorhanden ? '' : "fatal: ambiguous argument 'a1b2c3d^{commit}': unknown revision or path not in the working tree.\n" }
  if (args[0] === 'cat-file') return { status: vorhanden ? 0 : 1, stdout: '' }
  if (args[0] === 'rev-parse') return { status: 0, stdout: `${flach}\n` }
  return { status: 0, stdout: beruehrt ? 'abc\n' : '' }
}
assert.equal(gitPruefer('.', gitAttrappe(false, true, true))('a1b2c3d', 'fooBar'), 'ok')
assert.ok(aufrufe.includes('log -SfooBar --format=%H -n1 a1b2c3d^!'), `alter Weg: nur dieser Commit, nur dieser Name: ${aufrufe}`)
assert.equal(gitPruefer('.', gitAttrappe(false, true, false))('a1b2c3d', 'fooBar'), 'nein', 'Commit da, Name nicht berührt')
assert.equal(gitPruefer('.', gitAttrappe(false, false, true))('a1b2c3d', 'fooBar'), 'nein', 'voller Klon, Commit fehlt: erfunden')
assert.equal(gitPruefer('.', gitAttrappe(true, false, true))('a1b2c3d', 'fooBar'), 'unbekannt', 'flacher Klon, Commit fehlt: nicht prüfbar')
assert.equal(gitPruefer('.', gitAttrappe(true, true, false))('a1b2c3d', 'fooBar'), 'nein', 'flacher Klon, Commit da, Name nicht berührt: geprüft')
aufrufe.length = 0
assert.equal(gitPruefer('.', gitAttrappe(false, true, true, true))('a1b2c3d', 'fooBar'), 'ok', 'Diff liest den Namen')
assert.equal(gitPruefer('.', gitAttrappe(false, true, false, true))('a1b2c3d', 'fooBar'), 'nein', 'Diff ohne den Namen')
assert.ok(!aufrufe.some((a) => a.startsWith('log ') || a.startsWith('cat-file')), `geht der Diff, braucht es weder log noch cat-file: ${aufrufe}`)
aufrufe.length = 0
const einDiff = gitPruefer('.', gitAttrappe(false, true, true, true))
for (const name of ['fooBar', 'barBaz', 'quxQux']) einDiff('a1b2c3d', name)
assert.equal(aufrufe.length, 1, 'ein Prozess je Commit, nicht je Name')
aufrufe.length = 0
// Flacher Klon, Commit fehlt: ein diff-tree und ein rev-parse für alle Namen, kein cat-file (der Prozessweg darf dort nicht doppelt laufen).
const fehlt = gitPruefer('.', gitAttrappe(true, false, true))
for (const name of ['fooBar', 'barBaz', 'quxQux']) assert.equal(fehlt('a1b2c3d', name), 'unbekannt')
assert.deepEqual(aufrufe.map((a) => a.split(' ')[0]), ['diff-tree', 'rev-parse'], `fehlender Commit: ein diff-tree, ein rev-parse, kein cat-file: ${aufrufe}`)
aufrufe.length = 0
// Diff nicht lesbar, Commit da (zu groß): cat-file einmal je Commit, dann log -S je Name.
const zuGross = gitPruefer('.', gitAttrappe(false, true, true))
for (const name of ['fooBar', 'barBaz']) assert.equal(zuGross('a1b2c3d', name), 'ok')
assert.deepEqual(aufrufe.map((a) => a.split(' ')[0]), ['diff-tree', 'cat-file', 'log', 'log'], `ein cat-file je Commit, nicht je Name: ${aufrufe}`)
aufrufe.length = 0
// Diff ohne Fehlertext „unknown revision“ (anderer Fehlschlag), cat-file sagt „fehlt“: der alte Weg entscheidet (kein Kurzschluss, kein log).
const anderer = (flach) => (_w, args) => {
  aufrufe.push(args.join(' '))
  if (args[0] === 'diff-tree') return { status: null, stdout: '' }
  if (args[0] === 'cat-file') return { status: 1, stdout: '' }
  if (args[0] === 'rev-parse') return { status: 0, stdout: `${flach}\n` }
  return { status: 0, stdout: 'abc\n' }
}
assert.equal(gitPruefer('.', anderer(true))('a1b2c3d', 'fooBar'), 'unbekannt', 'cat-file: fehlt, flacher Klon')
assert.equal(gitPruefer('.', anderer(false))('a1b2c3d', 'fooBar'), 'nein', 'cat-file: fehlt, voller Klon: erfunden')
assert.ok(!aufrufe.some((a) => a.startsWith('log ')), `fehlender Commit: kein log: ${aufrufe}`)
aufrufe.length = 0
const gemerkt = gitPruefer('.', gitAttrappe(false, true, true))
gemerkt('a1b2c3d', 'fooBar')
gemerkt('a1b2c3d', 'fooBar')
assert.equal(aufrufe.length, 3, 'dasselbe Paar wird einmal gefragt (diff-tree, cat-file, log)')
console.log('  ✓ Beleg-Commit: existiert und berührt den Namen; erfunden, falscher Commit, flacher Klon')

// Liste fremder Namen (reine Logik): Quelle Pflicht, Name im Code ist eigen, ungenannt warnt.
const fr = fremdFehler({ fremdEins: 'AniList-API', fremdZwei: 'ADN', ohneA: '', ohneB: '     ', ohneC: 5, ohneD: 'ab', imCodeA: 'AniList', imCodeB: 'ADN', altEins: 'AniList', altZwei: 'ADN' }, new Set(['imCodeA', 'imCodeB']), new Set(['fremdEins', 'fremdZwei', 'ohneA', 'ohneB', 'ohneC', 'ohneD', 'imCodeA', 'imCodeB']))
assert.deepEqual(fr.fehler, ['ohneA: Quelle fehlt', 'ohneB: Quelle fehlt', 'ohneC: Quelle fehlt', 'ohneD: Quelle fehlt', 'imCodeA: steht im Code, ist also kein fremder Name (aus der Liste streichen)', 'imCodeB: steht im Code, ist also kein fremder Name (aus der Liste streichen)'])
assert.deepEqual(fr.warnungen, ['altEins: keine Doku nennt ihn mehr (aus der Liste streichen)', 'altZwei: keine Doku nennt ihn mehr (aus der Liste streichen)'])
assert.deepEqual(fremdFehler({}, new Set(), new Set()), { fehler: [], warnungen: [] })
console.log('  ✓ Liste fremder Namen: Quelle Pflicht, Name im Code ist eigen, ungenannt warnt')

// Basisbeleg PR 6488: die Zeile aus news-plan.md, die es nach dem Umbau nicht mehr geben darf.
assert.equal(z(veraltet('Nummer nach `folgeNachTakt`: letzte beobachtete Folge plus Wochen.', woerter('export function folgeAmVerpasstenTermin() {}'))), '1:folgeNachTakt')
assert.equal(z(veraltet('Nummer nach `folgeAmVerpasstenTermin()`: letzte beobachtete Folge plus Wochen.', woerter('export function folgeAmVerpasstenTermin() {}'))), '', 'der heutige Name ist in Ordnung')
console.log('  ✓ Text: veraltet, im Code, kein Code-Name, Vergangenheitswort, Zelle, Zaun, Überschrift, datierter Abschnitt getrennt')

// Ratsche.
assert.deepEqual(urteil(4, 4), { rot: false, senkbar: false })
assert.deepEqual(urteil(5, 4), { rot: true, senkbar: false })
assert.deepEqual(urteil(3, 4), { rot: false, senkbar: true })
assert.equal(neueGrenze(3, 4), 3)
assert.equal(neueGrenze(9, 4), 4, 'festschreiben hebt nie')
assert.match(basisFehler(5, { veraltet: 4 }), /veraltet 5 > Basis 4/)
assert.equal(basisFehler(4, { veraltet: 4 }), null)
assert.equal(basisFehler(3, { veraltet: 4 }), null)
assert.equal(basisFehler(9, null), null)
assert.equal(basisFehler(9, {}), null, 'Basis ohne Zahl: kein Vergleich')
const liste = lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/)
assert.ok(liste.includes('tools/wissen-bezeichner.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Ratsche: Urteil, Festschreiben, Vergleich mit der Basis; Verdrahtung in check:logic')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-bezeichner.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis } })
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-bezeichner-'))
const git = (wurzel, ...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', wurzel, ...a], { timeout: 60000 }).status, 0, a.join(' '))
const schreibe = (wurzel, dat) => {
  for (const [n, inhalt] of Object.entries(dat)) {
    mkdirSync(dirname(join(wurzel, n)), { recursive: true })
    writeFileSync(join(wurzel, n), inhalt)
  }
}
try {
  schreibe(wegwerf, {
    'tools/a.ts': 'export function alphaEins() {}\n',
    'tools/b.ts': 'export const betaZwei = 1\n',
    'data/x.json': '{ "nurInDaten": 1 }\n',
    'tools/bin.dat': 'nurInBinaer\0\n',
    'docs/wissen/x.md': 'Weg `gammaDrei` und gut `alphaEins`.\nGut `betaZwei()`.\n## Lehre (01.12.2026)\nWeg `deltaVier`.\nNur in Daten `nurInDaten`.\nBinär `nurInBinaer`.\nNur in Doku `nurInDoku`.\n',
    'docs/wissen/z.md': 'Nur hier `nurInDoku` und `nurInDoku()`.\n',
  })
  git(wegwerf, 'init', '-q')
  git(wegwerf, 'add', '-A')
  writeFileSync(join(wegwerf, 'tools/lokal.ts'), 'export const gammaDrei = 1\n') // nicht versioniert: zählt nicht als Fundort
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, `--bericht Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('  docs/wissen/x.md:1 veraltet (gammaDrei)'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:4 veraltet (deltaVier) [datierter Abschnitt]'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:5 veraltet (nurInDaten) [datierter Abschnitt]'), `Daten sind kein Fundort: ${bericht.stdout}`)
  assert.ok(zeilen.includes('  docs/wissen/x.md:7 veraltet (nurInDoku) [datierter Abschnitt]'), `Doku ist kein Fundort: ${bericht.stdout}`)
  assert.ok(zeilen.includes('docs/wissen/x.md: veraltet 5'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/z.md: veraltet 2'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('alphaEins)') && !bericht.stdout.includes('betaZwei)'), `Namen im Code: kein Befund (${bericht.stdout})`)
  assert.ok(zeilen.includes('Summe: veraltet 7, davon in datierten Abschnitten 4 (7 verschiedene Namen geprüft, 0 fremde Namen mit Quelle in tools/wissen-bezeichner-fremd.json)'), bericht.stdout)
  const grenzDatei = join(wegwerf, 'tools', 'wissen-bezeichner-grenze.json')
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: 0, rot')
  assert.ok(ohne.stderr.includes('7 (erlaubt 0)'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "veraltet": 7 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "veraltet": 6 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'über der Grenze rot')
  writeFileSync(grenzDatei, '{ "veraltet": 9 }\n')
  assert.ok(lauf(wegwerf).stdout.includes('Die Grenze kann sinken'), 'darunter: Hinweis')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.equal(JSON.parse(lies(grenzDatei, 'utf8')).veraltet, 7, 'festschreiben senkt auf den Stand')
  assert.match(lies(grenzDatei, 'utf8'), /^\{\n {2}"_hinweis": "Nur durch --festschreiben gesenkt[^"]*",\n {2}"veraltet": 7\n\}\n$/, 'Format der Grenzdatei')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), `${lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8')}Noch \`epsilonFuenf\`.\n`)
  writeFileSync(grenzDatei, '{ "veraltet": 7 }\n')
  const nie = lauf(wegwerf, '--festschreiben')
  assert.equal(nie.status, 0)
  assert.equal(lies(grenzDatei, 'utf8'), '{ "veraltet": 7 }\n', 'festschreiben hebt nie und schreibt bei gleichem Stand nichts')
  assert.ok(nie.stdout.includes('Grenze veraltet 7 → 7.'), nie.stdout)
  assert.equal(lauf(wegwerf).status, 1, 'ein neuer veralteter Name über der Grenze ist rot')
  for (const kaputt of ['{ "veraltet": "x" }', '{ "veraltet": -1 }', '{ "veraltet": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(wegwerf)
    assert.notEqual(k.status, 0, `kaputte Grenze ${kaputt} ist kein Grün`)
    assert.ok(k.stderr.includes('„veraltet“ ist keine ganze Zahl ≥ 0'), k.stderr)
  }
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei, Festschreiben')

  // Beleg-Commit am echten Git: ein Commit, der den Namen berührt, einer, der ihn nicht berührt, ein erfundener SHA.
  const beleg = join(wegwerf, 'beleg')
  const kopf = () => spawnSync('git', ['-C', beleg, 'rev-parse', '--short=10', 'HEAD'], { encoding: 'utf8', timeout: 60000 }).stdout.trim()
  // Feste Zeitstempel: Die SHAs hängen sonst an der Uhrzeit, und ein Kurz-SHA nur aus Ziffern oder nur aus a–f
  // passt nicht auf BELEG (roter Nachlauf 49530405217, 15.12.2026). Mit festem Datum ist jeder SHA überall derselbe.
  const fest = { ...process.env, GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z' }
  const gitFest = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', '-C', beleg, ...a], { timeout: 60000, env: fest }).status, 0, a.join(' '))
  schreibe(beleg, { 'tools/a.ts': 'export function gammaDrei() {}\n' })
  gitFest('init', '-q')
  gitFest('add', '-A')
  gitFest('commit', '-q', '-m', 'trägt gammaDrei')
  const traegt = kopf()
  schreibe(beleg, { 'tools/a.ts': 'export function alphaEins() {}\n' })
  gitFest('commit', '-q', '-am', 'entfernt gammaDrei')
  const entfernt = kopf()
  schreibe(beleg, { 'tools/b.ts': 'export const betaZwei = 1\n' })
  gitFest('add', '-A')
  gitFest('commit', '-q', '-m', 'fremd')
  const fremd = kopf()
  for (const sha of [traegt, entfernt, fremd]) assert.match(sha, BELEG, `Test-SHA ${sha} muss als Beleg erkannt werden`)
  const erfunden = 'deadbee123'
  schreibe(beleg, {
    'docs/wissen/b.md': [
      `Früher \`gammaDrei\` (${traegt}).`, // 1: Beleg berührt den Namen
      `Früher \`gammaDrei\` (${fremd}).`, // 2: Commit echt, berührt den Namen nicht
      `Früher \`gammaDrei\` (${erfunden}).`, // 3: erfundener SHA
      `Entfernt \`gammaDrei\` (${entfernt}).`, // 4: Commit entfernt den Namen: berührt
      `Früher \`gammaDrei\` (${erfunden}, #6511).`, // 5: PR-Nummer daneben
      '',
    ].join('\n'),
  })
  git(beleg, 'add', '-A')
  const echtLauf = lauf(beleg, '--bericht')
  assert.equal(echtLauf.status, 0, echtLauf.stderr)
  const echtZeilen = echtLauf.stdout.split('\n')
  assert.ok(echtZeilen.some((l) => l.includes('(1 verschiedene Namen geprüft')), `die Namen zählen mit dem Beleg-Urteil, nicht nach der Form (${echtLauf.stdout})`)
  assert.deepEqual(echtZeilen.filter((l) => l.startsWith('  docs')), ['  docs/wissen/b.md:2 veraltet (gammaDrei)', '  docs/wissen/b.md:3 veraltet (gammaDrei)'], `nur falscher und erfundener Beleg bleiben Fund (${echtLauf.stdout})`)
  assert.ok(!echtLauf.stdout.includes('WARNUNG'), 'voller Klon: keine Warnung')
  // Flacher Klon: `.git/shallow` macht das Repo flach; ein fehlender Commit ist dann nicht prüfbar (Warnung), kein Fund. Ein vorhandener Commit wird weiter geprüft.
  writeFileSync(join(beleg, '.git', 'shallow'), `${spawnSync('git', ['-C', beleg, 'rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 60000 }).stdout.trim()}\n`)
  const flachLauf = lauf(beleg, '--bericht')
  assert.equal(flachLauf.status, 0, flachLauf.stderr)
  const flachZeilen = flachLauf.stdout.split('\n')
  assert.deepEqual(flachZeilen.filter((l) => l.startsWith('  docs')), ['  docs/wissen/b.md:2 veraltet (gammaDrei)'], `flach: nur der echte falsche Beleg bleibt Fund (${flachLauf.stdout})`)
  assert.ok(flachZeilen.some((l) => l.startsWith('⚠ WARNUNG docs/wissen/b.md:3 (gammaDrei): Beleg-Commit nicht prüfbar')), flachLauf.stdout)
  assert.equal(flachZeilen.filter((l) => l.includes('WARNUNG')).length, 1, 'nur der fehlende Commit warnt')
  console.log('  ✓ Beleg-Commit am echten Git: berührt, berührt nicht, erfunden; flacher Klon warnt statt zu fehlen')

  // Liste fremder Namen: Name → Quelle; je Rolle zwei Glieder (gelistet, nicht gelistet, im Code, ohne Quelle, ungenannt).
  const fremdWurzel = join(wegwerf, 'fremd')
  const fremdDatei = join(fremdWurzel, 'tools', 'wissen-bezeichner-fremd.json')
  const fremdListe = (namen) => writeFileSync(fremdDatei, `${JSON.stringify({ namen })}\n`)
  schreibe(fremdWurzel, {
    'tools/code.ts': 'export const imCodeA = 1\nexport const imCodeB = 2\n',
    'tools/wissen-bezeichner-grenze.json': '{ "veraltet": 2 }\n',
    'docs/wissen/f.md': 'Felder `fremdEins`, `fremdZwei`, `nichtGelistetA` und `nichtGelistetB`; eigen `imCodeA` und `imCodeB`.\n',
  })
  git(fremdWurzel, 'init', '-q')
  git(fremdWurzel, 'add', '-A')
  fremdListe({ fremdEins: 'AniList-API, quellen.md', fremdZwei: 'ADN-Schnittstelle, quellen.md' })
  git(fremdWurzel, 'add', '-A') // die Liste ist versioniert: ihre Namen dürfen nicht als Fundort im Code zählen
  const gut = lauf(fremdWurzel)
  assert.equal(gut.status, 0, `Gate: zwei Funde an der Grenze 2, die gelisteten fremden Namen sind kein Fund (${gut.stdout}${gut.stderr})`)
  assert.deepEqual(gut.stdout.split('\n').filter((l) => l.startsWith('  docs')), ['  docs/wissen/f.md:1 veraltet (nichtGelistetA)', '  docs/wissen/f.md:1 veraltet (nichtGelistetB)'], gut.stdout)
  assert.ok(gut.stdout.includes('2 fremde Namen mit Quelle in tools/wissen-bezeichner-fremd.json'), gut.stdout)
  assert.ok(!gut.stdout.includes('WARNUNG') && !gut.stdout.includes('FEHLER'), gut.stdout)
  fremdListe({ fremdEins: 'AniList-API', fremdZwei: 'ADN', nichtGelistetA: 'x', nichtGelistetB: '' })
  const ohneQuelle = lauf(fremdWurzel)
  assert.equal(ohneQuelle.status, 1, 'Eintrag ohne brauchbare Quelle: rot')
  assert.ok(ohneQuelle.stderr.includes('2 Einträge falsch'), ohneQuelle.stderr)
  assert.ok(ohneQuelle.stdout.includes('FEHLER tools/wissen-bezeichner-fremd.json: nichtGelistetA: Quelle fehlt'), ohneQuelle.stdout)
  assert.ok(ohneQuelle.stdout.includes('FEHLER tools/wissen-bezeichner-fremd.json: nichtGelistetB: Quelle fehlt'), ohneQuelle.stdout)
  fremdListe({ fremdEins: 'AniList-API', fremdZwei: 'ADN', imCodeA: 'AniList-API', imCodeB: 'ADN' })
  const eigen = lauf(fremdWurzel)
  assert.equal(eigen.status, 1, 'Name steht im Code: rot')
  assert.ok(eigen.stdout.includes('FEHLER tools/wissen-bezeichner-fremd.json: imCodeA: steht im Code') && eigen.stdout.includes('imCodeB: steht im Code'), eigen.stdout)
  fremdListe({ fremdEins: 'AniList-API', fremdZwei: 'ADN', altEins: 'AniList-API', altZwei: 'ADN' })
  const ungenannt = lauf(fremdWurzel)
  assert.equal(ungenannt.status, 0, `ungenannte Einträge warnen nur (${ungenannt.stderr})`)
  assert.ok(ungenannt.stdout.includes('⚠ WARNUNG tools/wissen-bezeichner-fremd.json: altEins: keine Doku nennt ihn mehr') && ungenannt.stdout.includes('altZwei: keine Doku nennt ihn mehr'), ungenannt.stdout)
  writeFileSync(fremdDatei, '{ "namen": [] }\n')
  assert.throws(() => leseFremd(fremdWurzel), /kein Objekt/, 'eine Feldliste statt Name → Quelle wird abgewiesen')
  writeFileSync(fremdDatei, '{ "namen": "text" }\n')
  assert.throws(() => leseFremd(fremdWurzel), /kein Objekt/, 'ein Text statt Name → Quelle wird abgewiesen')
  writeFileSync(fremdDatei, '{ "namen": ["fremdEins"] }\n')
  writeFileSync(fremdDatei, '{ "namen": ["fremdEins"] }\n')
  assert.notEqual(lauf(fremdWurzel).status, 0, 'kaputte Liste ist kein Grün')
  rmSync(fremdDatei)
  const ohneListe = lauf(fremdWurzel)
  assert.equal(ohneListe.status, 1, 'ohne Liste sind die fremden Namen wieder Funde: 4 über Grenze 2')
  assert.ok(ohneListe.stderr.includes('4 (erlaubt 2)'), ohneListe.stderr)
  console.log('  ✓ Liste fremder Namen: gelistet gilt, ohne Quelle und im Code rot, ungenannt warnt, ohne Liste kein Freibrief')

  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot, auch wenn der Stand darunter liegt.
  const pr = join(wegwerf, 'pr')
  schreibe(pr, { 'tools/a.ts': 'export function alphaEins() {}\n', 'docs/wissen/x.md': 'Weg `gammaDrei`.\n', 'tools/wissen-bezeichner-grenze.json': '{ "veraltet": 1 }\n' })
  git(pr, 'init', '-q')
  git(pr, 'add', '-A')
  git(pr, 'commit', '-q', '-m', 'basis')
  git(pr, 'checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, 'tools', 'wissen-bezeichner-grenze.json'), '{ "veraltet": 5 }\n')
  git(pr, 'commit', '-q', '-am', 'seite')
  git(pr, 'checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  git(pr, 'add', '-A')
  git(pr, 'commit', '-q', '-m', 'basis weiter')
  git(pr, 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('veraltet 5 > Basis 1'), hoeher.stderr)
  // Ohne Merge-Commit: kein Grün, weil die Basis fehlt.
  const leer = join(wegwerf, 'leer')
  schreibe(leer, { 'docs/wissen/x.md': 'Nichts.\n', 'tools/wissen-bezeichner-grenze.json': '{ "veraltet": 0 }\n' })
  git(leer, 'init', '-q')
  git(leer, 'add', '-A')
  git(leer, 'commit', '-q', '-m', 'eins')
  ereignis = ''
  assert.equal(lauf(leer).status, 0, 'Grenze 0 ohne Treffer ist grün')
  ereignis = 'pull_request'
  const unlesbar = lauf(leer)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('wissen-bezeichner: Basis nicht lesbar'), unlesbar.stderr)
  console.log('  ✓ PR-Ereignis: höhere Grenze als auf der Basis rot, Basis nicht lesbar rot')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
