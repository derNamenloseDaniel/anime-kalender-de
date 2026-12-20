/** Tests für tools/pr-diff-bauen.mjs: Stub nur für große Dateien der Positivliste, alles andere vollständig. */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_REST_BYTE, verschiebbar, zeilenAusDiff } from './pr-diff-verschiebung.mjs'
import { baueDiff, gitDiffRunner, gitInhaltRunner, istDatenJs, ladeQuellen, stubbar, vorlage, GRENZE_STUB, GRENZE_GESAMT } from './pr-diff-bauen.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const groß = '+' + 'x'.repeat(GRENZE_STUB + 10)
const datei = (filename, patch, extra = {}) => ({ filename, status: 'modified', additions: 3, deletions: 1, patch, ...extra })
// Kleine Liste im Format von tools/quellen-liste.sh: Datei, Ordner, Kommentar, Handbeleg.
const quellen = ladeQuellen('x=1\nQUELLEN=(\n  # Kommentar\n  data/sammler.json\n\n  data/roh-ordner\n  data/dub-confirmed.yaml\n  daniel-zum-abarbeiten/listen/x.md\n)\nrest')
const bau = (dateien) => baueDiff(dateien, quellen)

pruefe('ladeQuellen: nur data/-Einträge, ohne Kommentare', quellen.join(',') === 'data/sammler.json,data/roh-ordner,data/dub-confirmed.yaml')
const echt = ladeQuellen(readFileSync(new URL('./quellen-liste.sh', import.meta.url), 'utf8'))
pruefe('ladeQuellen liest die echte Liste (mit anisearch-sprecher.json)', echt.length > 100 && echt.includes('data/anisearch-sprecher.json'))

const gross = bau([datei('data/sammler.json', groß), datei('pipeline/lib/x.ts', '@@ -1 +1 @@\n-a\n+b')])
pruefe('große Sammler-JSON → Stub, Code vollständig, ok', gross.zustand === 'ok' && gross.gestubbt.length === 1 && gross.diff.includes('+b') && !gross.diff.includes('xxxxx'))
pruefe('Stub-Text nennt Pfad, Byte und Zeilen', gross.diff.includes(`Datendatei data/sammler.json: ${GRENZE_STUB + 11} Byte Diff, +3/−1 Zeilen — nicht gelesen; Inhalt prüfen die CI-Checks (check:quellen, check:logic).`))
pruefe('kleine Sammler-JSON bleibt vollständig', !bau([datei('data/sammler.json', '+klein')]).gestubbt.length)
pruefe('Datei in Ordner der Liste gestubbt', bau([datei('data/roh-ordner/a/b.json', groß)]).gestubbt.length === 1)
pruefe('Ordnername als Präfix ohne Schrägstrich trifft nicht', bau([datei('data/roh-ordner-x.json', groß)]).gestubbt.length === 0)
pruefe('public/data gestubbt', bau([datei('public/data/titles.json', groß)]).gestubbt.length === 1)
pruefe('data/stammdaten gestubbt', bau([datei('data/stammdaten/x.json', groß)]).gestubbt.length === 1)
pruefe('data/stammdaten: kleine Handänderung bleibt lesbar', bau([datei('data/stammdaten/x.json', 'klein')]).gestubbt.length === 0)
pruefe('Bühnen-Fälle (Erzeugnis) gestubbt', bau([datei('web/buehne/faelle.json', groß)]).gestubbt.length === 1)
pruefe('andere Datei unter web/buehne bleibt vollständig', bau([datei('web/buehne/andere.json', groß)]).gestubbt.length === 0)
for (const name of ['data/synchro-von-hand.yaml', 'data/ankuendigungen.yaml', 'data/dubletten-grenze.json', 'data/neu-nicht-auf-liste.json']) {
  pruefe(`${name} (nicht auf der Liste) bleibt vollständig`, bau([datei(name, groß)]).gestubbt.length === 0)
}
pruefe('Handbeleg nie gestubbt, auch wenn auf der Liste', bau([datei('data/dub-confirmed.yaml', groß)]).gestubbt.length === 0)
pruefe('data/curated nie gestubbt', bau([datei('data/curated/x.yaml', groß)]).gestubbt.length === 0)
// Pfad zusammengesetzt: check-cache-abhaengigkeit liest Cache-Pfade als Literale und verlangt sonst einen Registereintrag.
pruefe('data/cache nie gestubbt (voller Diff sichtbar)', bau([datei('data/' + 'cache/x.json', groß)]).gestubbt.length === 0)
for (const pfad of ['data/stammdaten/x.ts', 'data/stammdaten/../cache/x.json', 'data/stammdaten-x/y.json', 'data/stammdaten.json', 'data/stammdaten/a\nb.json', 'data/skript.ts', 'data/x.mjs', 'data/x.yml', 'data/x.json.ts', 'data/x.md', 'tools/x.json', 'public/data/x.js', '.github/workflows/x.yaml', 'data/../tools/x.json', 'data/x.json\n.ts', 'data/roh-ordner/x.ts']) {
  pruefe(`Pfad ${JSON.stringify(pfad)} nie stubbar`, !stubbar(pfad, quellen))
}
const umbruch = bau([datei('data/curated/a\nb.json', groß), datei('data/a\nb.json', groß), datei('data/a\rb.json', groß)])
pruefe('Pfade mit Zeilenumbruch/CR nie gestubbt', umbruch.gestubbt.length === 0)
pruefe('Pfad mit Zeilenumbruch nie unmaskiert im Diff', !umbruch.diff.includes('a\nb.json') && !umbruch.diff.includes('a\rb') && umbruch.diff.includes('data/curated/a\\x0ab.json'))
pruefe('stubbar() lehnt Steuerzeichen ab', !stubbar('data/curated/a\nb.json', quellen) && !stubbar('data/a\u0001b.json', quellen))
const code = bau([datei('pipeline/lib/gross.ts', groß)])
pruefe('großer Code-Diff nie gestubbt (und unter 400000 Byte ok)', code.gestubbt.length === 0 && code.zustand === 'ok')
const ueber = bau([datei('pipeline/lib/a.ts', 'x'.repeat(250000)), datei('pipeline/lib/b.ts', 'y'.repeat(250000))])
pruefe('Rest über 400000 Byte → unvollstaendig, gekürzt', ueber.zustand === 'unvollstaendig' && Buffer.byteLength(ueber.diff) <= 400000)
pruefe('ohne Patch bei Code → unvollstaendig', bau([datei('pipeline/lib/a.ts', undefined)]).zustand === 'unvollstaendig')
const handOhnePatch = bau([datei('data/synchro-von-hand.yaml', undefined)])
pruefe('ohne Patch bei Handdatei (nicht auf der Liste) → unvollstaendig, nicht gestubbt', handOhnePatch.zustand === 'unvollstaendig' && handOhnePatch.gestubbt.length === 0 && handOhnePatch.diff.includes('Diff nicht lieferbar'))
pruefe('ohne Patch bei Sammler-Datei → Stub, ok', bau([datei('data/sammler.json', undefined)]).zustand === 'ok')
pruefe('leere Liste → unvollstaendig', bau([]).zustand === 'unvollstaendig')
const umbenannt = (von, nach) => datei(nach, groß, { status: 'renamed', previous_filename: von })
pruefe('Umbenennung web → public/data mit großem Patch nicht gestubbt', bau([umbenannt('web/x.ts', 'public/data/x.json')]).gestubbt.length === 0)
pruefe('Umbenennung Handbeleg → data/stammdaten nicht gestubbt', bau([umbenannt('data/dub-confirmed.yaml', 'data/stammdaten/x.json')]).gestubbt.length === 0)
pruefe('Umbenennung innerhalb public/data bleibt stubbar', bau([umbenannt('public/data/a.json', 'public/data/b.json')]).gestubbt.length === 1)
pruefe('Umbenennung ohne Änderung → ok', bau([datei('a.md', undefined, { status: 'renamed', previous_filename: 'b.md', additions: 0, deletions: 0 })]).zustand === 'ok')

// Git-Rückfall (11.10.2026): fehlt der API-Patch bei einer nicht stubbaren Datei, kommt der Diff aus Git-Objekten.
const hand = datei('data/dub-confirmed.yaml', undefined, { additions: 1230, deletions: 0 })
const gitDiff = 'diff --git a/data/dub-confirmed.yaml b/data/dub-confirmed.yaml\n--- a/data/dub-confirmed.yaml\n+++ b/data/dub-confirmed.yaml\n@@ -1 +1,2 @@\n+neu'
const mitGit = baueDiff([hand], quellen, () => gitDiff)
pruefe('ohne Patch, Git liefert → ok, Git-Diff im Text, nicht gestubbt', mitGit.zustand === 'ok' && mitGit.diff.includes('+neu') && mitGit.gestubbt.length === 0)
pruefe('ohne Patch, Git leer (null) → unvollstaendig (fail closed)', baueDiff([hand], quellen, () => null).zustand === 'unvollstaendig')
pruefe('Git wird bei vorhandenem Patch nicht gefragt', baueDiff([datei('pipeline/lib/a.ts', '+x')], quellen, () => { throw new Error('nicht fragen') }).zustand === 'ok')
pruefe('Positivliste ohne Patch bleibt Stub, Git nicht gefragt', baueDiff([datei('data/sammler.json', undefined)], quellen, () => { throw new Error('nicht fragen') }).gestubbt.length === 1)
pruefe('Pfad mit Steuerzeichen: Git nie gefragt, unvollstaendig', baueDiff([datei('data/a\nb.yaml', undefined)], quellen, () => { throw new Error('nicht fragen') }).zustand === 'unvollstaendig')

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)
const aufrufe = []
const falsch = (befehl, args, opt) => (aufrufe.push({ befehl, args, opt }), { status: 0, stdout: 'diff --git a/x b/x\n+y\n' })
const runner = gitDiffRunner(SHA_A, SHA_B, falsch)
pruefe('Runner liefert stdout ohne letzten Umbruch', runner({ filename: 'data/dub-confirmed.yaml' }) === 'diff --git a/x b/x\n+y')
const args = aufrufe[0].args
pruefe('Runner: git, Pfad als eigenes Argument nach "--", keine Shell', aufrufe[0].befehl === 'git' && args.at(-2) === '--' && args.at(-1) === 'data/dub-confirmed.yaml' && !aufrufe[0].opt.shell)
pruefe('Runner: Basis und Kopf davor, kein ext-diff/textconv', args.includes(SHA_A) && args.indexOf(SHA_B) === args.indexOf(SHA_A) + 1 && args.includes('--no-ext-diff') && args.includes('--no-textconv'))
runner({ filename: 'neu.md', previous_filename: 'alt.md' })
pruefe('Runner: Umbenennung übergibt beide Pfade', aufrufe[1].args.slice(-2).join(',') === 'alt.md,neu.md')
runner({ filename: '--exec=x' })
pruefe('Runner: Pfad mit Bindestrich bleibt hinter "--"', aufrufe[2].args.at(-2) === '--' && aufrufe[2].args.at(-1) === '--exec=x')
pruefe('Runner: Exit ≠ 0 → null', gitDiffRunner(SHA_A, SHA_B, () => ({ status: 128, stdout: '' }))({ filename: 'x' }) === null)
pruefe('Runner: leere Ausgabe → null', gitDiffRunner(SHA_A, SHA_B, () => ({ status: 0, stdout: '\n' }))({ filename: 'x' }) === null)
pruefe('Runner: Fehler beim Start (kein stdout) → null', gitDiffRunner(SHA_A, SHA_B, () => ({ status: null, error: new Error('x') }))({ filename: 'x' }) === null)
pruefe('Runner ohne/mit ungültiger SHA → nie ein Aufruf', gitDiffRunner(undefined, SHA_B, () => { throw new Error('x') })({ filename: 'x' }) === null && gitDiffRunner('--evil', SHA_B, () => { throw new Error('x') })({ filename: 'x' }) === null)

// Daten-JS (13.10.2026): gestubbt nur, wenn die Datei auf der Liste steht UND am Kopf nur aus `globalThis.AK_X = JSON` besteht.
const quellenJs = ladeQuellen('QUELLEN=(\n  data/sammler.json\n  extension/offene-x.js\n  extension/offene-y.js\n)')
pruefe('ladeQuellen: extension/-Einträge der Liste', quellenJs.join(',') === 'data/sammler.json,extension/offene-x.js,extension/offene-y.js')
pruefe('ladeQuellen liest echte extension/offene-*.js', ['amazon', 'disney', 'netflix'].every((n) => echt.includes(`extension/offene-${n}.js`)))
const daten = 'globalThis.AK_OFFENE_X = {"a":{"titel":"Ä","n":[1,2]}}\nglobalThis.AK_OFFENE_X_STAND = "abc"\n'
const jsBau = (pfad, text, extra = {}, liste = quellenJs) => baueDiff([datei(pfad, undefined, extra)], liste, () => null, () => text)
const jsStub = jsBau('extension/offene-x.js', daten)
pruefe('Daten-JS auf der Liste, ohne API-Patch → Stub, ok', jsStub.zustand === 'ok' && jsStub.gestubbt.join() === 'extension/offene-x.js')
pruefe('Daten-JS mit großem Patch → Stub', baueDiff([datei('extension/offene-x.js', groß)], quellenJs, () => null, () => daten).gestubbt.length === 1)
pruefe('Daten-JS mit kleinem Patch bleibt lesbar', baueDiff([datei('extension/offene-x.js', '+klein')], quellenJs, () => null, () => daten).gestubbt.length === 0)
pruefe('Daten-JS: Inhalt wird für kleine Patches nicht geholt', baueDiff([datei('extension/offene-x.js', '+klein')], quellenJs, () => null, () => { throw new Error('nicht fragen') }).zustand === 'ok')
pruefe('Daten-JS: Stub-Text nennt Pfad', jsStub.diff.includes('Datendatei extension/offene-x.js: Diff von GitHub nicht geliefert'))
const keinDatenJs = [
  ['Funktion', 'globalThis.AK_OFFENE_X = {"a":1}\nfunction f() { alert(1) }\n'],
  ['zweite Anweisung in der Zeile', 'globalThis.AK_OFFENE_X = {"a":1}; alert(1)\n'],
  ['abschließendes Semikolon', 'globalThis.AK_OFFENE_X = {"a":1};\n'],
  ['Kommentar mit Code', '// alert(1)\nglobalThis.AK_OFFENE_X = {"a":1}\n'],
  ['Blockkommentar', 'globalThis.AK_OFFENE_X = {"a":1} /* x */\n'],
  ['Wert kein JSON', 'globalThis.AK_OFFENE_X = {a:1}\n'],
  ['Wert ist Aufruf', 'globalThis.AK_OFFENE_X = alert(1)\n'],
  ['andere Zuweisung', 'window.AK_X = {"a":1}\n'],
  ['Name nicht AK_', 'globalThis.evil = {"a":1}\n'],
  ['Code-Global statt Datenliste', 'globalThis.AK_OFFENE_X = {"a":1}\nglobalThis.AK_TAGESLIMIT = null\n'],
  ['Name mit Kleinbuchstaben', 'globalThis.AK_x = {"a":1}\n'],
  ['Zeilenende CR', 'globalThis.AK_OFFENE_X = {"a":1}\r\nalert(1)\n'],
  ['Zeilentrenner U+2028', 'globalThis.AK_OFFENE_X = {"a":1} alert(1)\n'],
  ['leere Zeile mittendrin', 'globalThis.AK_OFFENE_X = {"a":1}\n\nglobalThis.AK_OFFENE_Y = 2\n'],
  ['leere Datei', ''],
]
for (const [name, text] of keinDatenJs) {
  const r = jsBau('extension/offene-x.js', text)
  pruefe(`JS mit ${name} wird nicht gestubbt (ohne Diff → unvollstaendig)`, r.gestubbt.length === 0 && r.zustand === 'unvollstaendig')
}
pruefe('Inhalt nicht lesbar (null) → nicht gestubbt', jsBau('extension/offene-x.js', null).gestubbt.length === 0)
pruefe('Daten-JS nicht auf der Liste → nicht gestubbt', jsBau('extension/offene-z.js', daten).gestubbt.length === 0)
pruefe('Daten-JS auf der Liste, aber andere Liste ohne extension → nicht gestubbt', jsBau('extension/offene-x.js', daten, {}, quellen).gestubbt.length === 0)
pruefe('Daten-JS in anderem Ordner (Listenpfad nur exakt) → nicht gestubbt', jsBau('web/src/offene-x.js', daten).gestubbt.length === 0 && jsBau('extension/unter/offene-x.js', daten).gestubbt.length === 0)
pruefe('Daten-JS gelöscht → nicht gestubbt', jsBau('extension/offene-x.js', daten, { status: 'removed' }).gestubbt.length === 0)
pruefe('Umbenennung von Code-JS nach Daten-JS → nicht gestubbt', jsBau('extension/offene-x.js', daten, { status: 'renamed', previous_filename: 'extension/melder.js' }).gestubbt.length === 0)
pruefe('Umbenennung zwischen Listen-Daten-JS → gestubbt', jsBau('extension/offene-x.js', daten, { status: 'renamed', previous_filename: 'extension/offene-y.js' }).gestubbt.length === 1)
pruefe('istDatenJs: nur Text, kein Objekt', !istDatenJs(undefined) && !istDatenJs({ toString: () => daten }))
const jsAufrufe = []
const jsLauf = (befehl, args, opt) => (jsAufrufe.push({ befehl, args, opt }), { status: 0, stdout: daten })
pruefe('Inhalts-Runner liest den Blob am Kopf ohne Shell', gitInhaltRunner(SHA_B, jsLauf)({ filename: 'extension/offene-x.js' }) === daten && jsAufrufe[0].args.join(' ') === `cat-file blob ${SHA_B}:extension/offene-x.js` && !jsAufrufe[0].opt.shell)
pruefe('Inhalts-Runner: Fehler → null', gitInhaltRunner(SHA_B, () => ({ status: 128, stdout: '' }))({ filename: 'x' }) === null)
pruefe('Inhalts-Runner ohne gültige SHA → nie ein Aufruf', gitInhaltRunner('', () => { throw new Error('x') })({ filename: 'x' }) === null)

// Gesamtgrenze (PR 1944): viele kleine Erzeugnis-Diffs unter GRENZE_STUB reißen GRENZE_GESAMT, Code bleibt vollständig.
const mitGroesse = (n) => '+' + 'y'.repeat(n)
const codeDatei = datei('pipeline/lib/x.ts', '@@ -1 +1 @@\n-a\n+codezeile')
const erzeugnisse = Array.from({ length: 90 }, (_, i) => datei(`public/data/folgen/${i}.json`, mitGroesse(10000)))
const viele = bau([...erzeugnisse, codeDatei])
pruefe('90 × 10 KB Erzeugnisse + Code → ok, Code vollständig', viele.zustand === 'ok' && viele.diff.includes('+codezeile'))
pruefe('Gesamtdiff passt in GRENZE_GESAMT', Buffer.byteLength(viele.diff) <= GRENZE_GESAMT)
pruefe('nicht mehr gestubbt als nötig', viele.gestubbt.length > 40 && viele.gestubbt.length < 60)
pruefe('Stub-Zeile nennt Pfad und +/−', viele.diff.includes('Datendatei public/data/folgen/') && viele.diff.includes('10001 Byte Diff, +3/−1 Zeilen'))
const gemischt = bau([datei('public/data/gross-a.json', mitGroesse(45000)), datei('public/data/gross-b.json', mitGroesse(40000)), ...erzeugnisse.slice(0, 40), codeDatei])
pruefe('größte zuerst gestubbt', gemischt.zustand === 'ok' && gemischt.gestubbt.slice(0, 2).join() === 'public/data/gross-a.json,public/data/gross-b.json' && gemischt.gestubbt.length <= 4)
pruefe('unter der Grenze: nichts zusätzlich gestubbt', bau([...erzeugnisse.slice(0, 30), codeDatei]).gestubbt.length === 0)
const nurCode = Array.from({ length: 12 }, (_, i) => datei(`pipeline/lib/c${i}.ts`, '@@\n' + mitGroesse(40000)))
const codeViel = bau([...nurCode, ...erzeugnisse.slice(0, 5)])
pruefe('Nicht-Stubbares allein über der Grenze → unvollstaendig', codeViel.zustand === 'unvollstaendig' && codeViel.gestubbt.length === 5)
const nie = bau([datei('data/dub-confirmed.yaml', mitGroesse(40000)), datei('data/curated/a.yaml', mitGroesse(40000)), ...Array.from({ length: 20 }, (_, i) => datei(`docs/d${i}.md`, mitGroesse(20000))), ...erzeugnisse.slice(0, 20)])
pruefe('NIE_STUB und Doku bleiben sichtbar, nur Erzeugnisse gestubbt', nie.diff.includes('y'.repeat(40000)) && nie.gestubbt.every((p) => p.startsWith('public/data/')))
// Genau auf der Grenze: nach dem ersten Stub ist der Rest exakt GRENZE_GESAMT, dann wird kein zweiter Stub gesetzt.
const paar = [datei('public/data/rand-a.json', mitGroesse(45000)), datei('public/data/rand-b.json', mitGroesse(44000))]
const mitRest = (n) => bau([...paar, datei('pipeline/lib/rest.ts', mitGroesse(n))])
let [klein, gross2] = [320000, 380000]
while (gross2 - klein > 1) {
  const mitte = Math.floor((klein + gross2) / 2)
  if (mitRest(mitte).gestubbt.length <= 1) klein = mitte
  else gross2 = mitte
}
const rand = mitRest(klein)
pruefe('Rest genau GRENZE_GESAMT: nur der größte gestubbt, ok', rand.gestubbt.join() === 'public/data/rand-a.json' && Buffer.byteLength(rand.diff) === GRENZE_GESAMT && rand.zustand === 'ok')
pruefe('Rest GRENZE_GESAMT + 1: auch der zweite gestubbt', mitRest(klein + 1).gestubbt.length === 2)
// Pfade mit Steuerzeichen werden maskiert, bleiben aber sichtbar und werden nie gestubbt (auch nicht als größte Datei).
const steuerDatei = datei('public/data/a\nb.json', mitGroesse(49000).replace(/y/g, 'q'))
const mitSteuer = bau([steuerDatei, ...erzeugnisse, codeDatei])
pruefe('Pfad mit Steuerzeichen bleibt unter Druck sichtbar', mitSteuer.diff.includes('q'.repeat(49000)) && mitSteuer.gestubbt.every((p) => !p.includes('\\x0a')))

// Gelöschte Dateien (21.11.2026, PR 4417): Code unter der Grenze plus große Löschungen, Summe darüber → Löschungen nach geloescht.diff.
const geloeschtDatei = (name, n, extra = {}) => datei(name, '@@ -1,5 +0,0 @@\n' + 'z'.repeat(n), { status: 'removed', additions: 0, deletions: 5, ...extra })
const codeAlt = Array.from({ length: 6 }, (_, i) => datei(`pipeline/lib/k${i}.ts`, '@@\n' + mitGroesse(40000)))
const loeschungen = [geloeschtDatei('tools/alt-a.mjs', 150000), geloeschtDatei('tools/alt-b.mjs', 60000), geloeschtDatei('tools/alt-c.mjs', 30000)]
const lösch = bau([...codeAlt, ...loeschungen])
pruefe('4417-Form: Code + Löschungen über der Grenze → ok', lösch.zustand === 'ok' && Buffer.byteLength(lösch.diff) <= GRENZE_GESAMT)
pruefe('Hinweiszeile in pr.diff, Patch nicht', lösch.diff.includes('Gelöschte Datei tools/alt-a.mjs (-5 Zeilen): voller Inhalt in geloescht.diff') && !lösch.diff.includes('z'.repeat(150000)))
pruefe('voller Patch unverändert in geloescht.diff', lösch.geloescht.includes('deleted file mode 100644\n--- a/tools/alt-a.mjs\n+++ b/tools/alt-a.mjs\n@@ -1,5 +0,0 @@\n' + 'z'.repeat(150000)))
pruefe('nur so viele wie nötig: größte zuerst, kleinste bleibt', lösch.verschoben.join() === 'tools/alt-a.mjs' && lösch.diff.includes('z'.repeat(30000)))
const ohneNeu = bau([...codeAlt, ...loeschungen.slice(1)])
pruefe('(c) unter der Grenze wird nichts verschoben', ohneNeu.geloescht === '' && ohneNeu.verschoben.length === 0 && ohneNeu.diff.includes('z'.repeat(60000)))
const stubUndLoesch = bau([...erzeugnisse, ...codeAlt.slice(0, 3), ...loeschungen])
pruefe('erst Stub, dann Verschieben nur falls nötig', stubUndLoesch.gestubbt.length > 0 && stubUndLoesch.verschoben.length === 0)
const nurAdded = bau([...codeAlt, geloeschtDatei('tools/neu-a.mjs', 150000, { status: 'added' }), geloeschtDatei('tools/neu-b.mjs', 90000, { status: 'modified' })])
pruefe('nur status removed wird verschoben', nurAdded.verschoben.length === 0 && nurAdded.geloescht === '')
const steuerLoesch = bau([...codeAlt.slice(0, 4), geloeschtDatei('tools/a\nb.mjs', 150000), geloeschtDatei('tools/alt-b.mjs', 60000), geloeschtDatei('tools/alt-c.mjs', 30000)])
pruefe('(d) gelöschte Datei mit Steuerzeichen bleibt in pr.diff', steuerLoesch.diff.includes('z'.repeat(150000)) && steuerLoesch.verschoben.join() === 'tools/alt-b.mjs')
const nieLoesch = bau([...codeAlt, geloeschtDatei('data/dub-confirmed.yaml', 150000), geloeschtDatei('data/curated/x.yaml', 100000), geloeschtDatei('tools/alt-c.mjs', 60000)])
pruefe('(d) gelöschter Handbeleg und data/curated bleiben in pr.diff', nieLoesch.diff.includes('z'.repeat(150000)) && nieLoesch.diff.includes('z'.repeat(100000)) && nieLoesch.verschoben.join() === 'tools/alt-c.mjs')
const nieAllein = bau([...codeAlt, geloeschtDatei('data/dub-confirmed.yaml', 200000)])
pruefe('(d) nur NIE_STUB gelöscht, Summe zu groß → unvollstaendig, nichts verschoben', nieAllein.zustand === 'unvollstaendig' && nieAllein.geloescht === '')
const ohnePatchLoesch = bau([...codeAlt, geloeschtDatei('tools/alt-a.mjs', 150000, { patch: undefined }), geloeschtDatei('tools/alt-b.mjs', 200000)])
pruefe('gelöscht ohne lieferbaren Diff: nie verschoben, unvollstaendig', ohnePatchLoesch.zustand === 'unvollstaendig' && ohnePatchLoesch.verschoben.join() === 'tools/alt-b.mjs')
const riesig = bau([...codeAlt, geloeschtDatei('tools/alt-a.mjs', 300000), geloeschtDatei('tools/alt-b.mjs', 300000)])
pruefe('geloescht.diff über der Grenze → unvollstaendig, gekürzt', riesig.zustand === 'unvollstaendig' && Buffer.byteLength(riesig.geloescht) <= GRENZE_GESAMT && riesig.verschoben.length === 2)
pruefe('Löschungen genau am Rand: Hinweis ersetzt nur, wenn kürzer', bau([geloeschtDatei('a.txt', 10), ...Array.from({ length: 5 }, (_, i) => datei(`p/c${i}.ts`, '@@\n' + mitGroesse(80000)))]).verschoben.length === 0)

// Verschobene Doku (18.12.2026, PR 7072): reine Verschiebung zwischen Doku-Dateien wird nur über GRENZE_GESAMT gestubbt, der Rest bleibt sichtbar.
const zeile = (i) => `Zeile ${i}: ` + 'a'.repeat(90)
// Jede 50. Zeile ist leer (Absatzgrenze): Leerzeilen zählen nicht und fallen weg.
const zeilenVon = (a, b) => Array.from({ length: b - a }, (_, i) => ((a + i) % 50 === 49 ? '' : zeile(a + i)))
const hunk = (minus, plus) => `@@ -${minus.length ? 1 : 0},${minus.length} +${plus.length ? 1 : 0},${plus.length} @@\n` + [...minus.map((z) => '-' + z), ...plus.map((z) => '+' + z)].join('\n')
const quelleMd = (minus, plus = [], pfad = 'docs/wissen/gross.md', extra = {}) => ({ filename: pfad, status: 'modified', additions: plus.length, deletions: minus.length, patch: hunk(minus, plus), ...extra })
const teilMd = (pfad, plus, extra = {}) => ({ filename: pfad, status: 'added', additions: plus.length, deletions: 0, patch: hunk([], plus), ...extra })
const ALLE = 4400
const TEILE = 8
const teileVon = (alle, mutiere = (_k, z) => z, ordner = 'docs/wissen/gross', endung = '.md') => {
  const je = alle.length / TEILE
  return Array.from({ length: TEILE }, (_, k) => teilMd(`${ordner}/teil-${k}${endung}`, mutiere(k, alle.slice(k * je, (k + 1) * je))))
}
const alleZeilen = zeilenVon(0, ALLE)
// Alte Fassung ohne Feld `verschiebung`: die Tests sollen dort rot werden, nicht abstürzen.
const bauV = (dateien, ...rest) => { const r = baueDiff(dateien, quellen, ...rest); return { ...r, verschiebung: r.verschiebung ?? [] } }
const sichtbar = (r, text) => r.diff.split(text).length - 1
const rein = bauV([quelleMd(alleZeilen, ['Neuer Verweis auf docs/wissen/gross/']), ...teileVon(alleZeilen), codeDatei])
pruefe('Verschiebung: 8 Teile + Quelle über GRENZE_GESAMT → ok, 9 Dateien gestubbt', rein.zustand === 'ok' && rein.verschiebung.length === 9 && Buffer.byteLength(rein.diff) < GRENZE_GESAMT)
pruefe('Verschiebung: Inhalt verborgen, Code und neue Quellzeile sichtbar', !rein.diff.includes(zeile(1234)) && rein.diff.includes('+codezeile') && rein.diff.includes('+Neuer Verweis auf docs/wissen/gross/'))
pruefe('Verschiebung: Stub nennt Pfad, Herkunft und Zahl', rein.diff.includes('Verschobene Datei docs/wissen/gross/teil-0.md: +539 Zeilen aus docs/wissen/gross.md verschoben') && rein.diff.includes('Verschobene Zeilen docs/wissen/gross.md: -4400 Zeilen in 8 Zieldateien wiedergefunden'))
const kleineVerschiebung = bauV([quelleMd(zeilenVon(0, 20)), teilMd('docs/wissen/gross/teil-0.md', zeilenVon(0, 20))])
pruefe('unter GRENZE_GESAMT bleibt jede Zeile sichtbar (kein Stub)', kleineVerschiebung.verschiebung.length === 0 && kleineVerschiebung.diff.includes('+' + zeile(7)) && kleineVerschiebung.diff.includes('-' + zeile(7)))
const ausGit = (d) => (d.filename === 'docs/wissen/gross.md' ? 'diff --git a/docs/wissen/gross.md b/docs/wissen/gross.md\nindex 1..2 100644\n--- a/docs/wissen/gross.md\n+++ b/docs/wissen/gross.md\n' + hunk(alleZeilen, ['Neu']) : null)
const ohnePatch = baueDiff([quelleMd(alleZeilen, ['Neu'], undefined, { patch: undefined }), ...teileVon(alleZeilen)], quellen, ausGit)
pruefe('Quelle ohne API-Patch (Git-Diff) wird erkannt', ohnePatch.zustand === 'ok' && (ohnePatch.verschiebung ?? []).length === 9)

// (2) eine neue Zeile in einem Teil: genau diese Zeile bleibt sichtbar; zu viele oder zu lange neue Zeilen: ganze Datei sichtbar.
const eineNeue = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, 'EINGESCHLEUSTE-ZEILE'] : z))])
pruefe('(2) eine neue Zeile im Teil: sichtbar, Teil trotzdem gestubbt', eineNeue.zustand === 'ok' && sichtbar(eineNeue, '+EINGESCHLEUSTE-ZEILE') === 1 && !eineNeue.diff.includes(zeile(1700)) && eineNeue.verschiebung.includes('docs/wissen/gross/teil-3.md'))
const leerzeichen = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z.slice(0, 5), z[5] + ' ', ...z.slice(6)] : z))])
pruefe('(2) Zeile mit einem Leerzeichen mehr gilt als neu (kein Trim), alte Zeile bleibt entfernt-sichtbar', sichtbar(leerzeichen, '+' + zeile(1650 + 5) + ' \n') === 1 && sichtbar(leerzeichen, '-' + zeile(1650 + 5) + '\n') === 1)
const crlf = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z.slice(0, 5), z[5] + '\r', ...z.slice(6)] : z))])
pruefe('(2) Zeile mit \\r am Ende gilt als neu', sichtbar(crlf, '+' + zeile(1650 + 5) + '\r') === 1)
const vieleNeue = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, ...Array.from({ length: 5 }, (_, n) => `Neu ${n}`)] : z))])
pruefe('(2) mehr neue Zeilen als MAX_REST: Teil bleibt vollständig im Diff', !vieleNeue.verschiebung.includes('docs/wissen/gross/teil-3.md') && vieleNeue.diff.includes('+' + zeile(1700)) && vieleNeue.diff.includes('+Neu 4'))
const langeNeue = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, 'L'.repeat(MAX_REST_BYTE + 1)] : z))])
pruefe('(2) eine neue Zeile über MAX_REST_BYTE: Teil bleibt vollständig', !langeNeue.verschiebung.includes('docs/wissen/gross/teil-3.md') && langeNeue.diff.includes('+' + 'L'.repeat(MAX_REST_BYTE + 1)))
const nurNeu = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen), teilMd('docs/wissen/gross/neu.md', ['Eins', 'Zwei'])])
pruefe('(2) Datei ohne ein einziges Gegenstück wird nie gestubbt', !nurNeu.verschiebung.includes('docs/wissen/gross/neu.md') && nurNeu.diff.includes('+Eins\n+Zwei'))
const echtGeloescht = bauV([quelleMd([...alleZeilen, 'ENTFERNTE-REGEL']), ...teileVon(alleZeilen)])
pruefe('Quelle: eine Zeile, die nirgends wiederkehrt, bleibt als entfernt sichtbar', echtGeloescht.zustand === 'ok' && sichtbar(echtGeloescht, '-ENTFERNTE-REGEL') === 1 && !echtGeloescht.diff.includes('-' + zeile(100)))

// (3) Verschiebung in Code oder immer geladene Regeln wird nie gestubbt.
const mjs = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).map((d, k) => (k === 7 ? { ...d, filename: 'tools/teil-7.mjs' } : d))])
pruefe('(3) Ziel .mjs: nie gestubbt, Zeilen sichtbar', !mjs.verschiebung.includes('tools/teil-7.mjs') && mjs.diff.includes('+' + zeile(4000)) && mjs.diff.includes('-' + zeile(4000)) && !mjs.diff.includes('-' + zeile(100)))
for (const pfad of ['.claude/rules/00-wurzel.md', '.claude/agents/bauer.md', 'CLAUDE.md', 'README.md', '.github/workflows/x.md', 'data/x.md', 'docs/wissen/x.mdx', 'docs/wissen/a\nb.md', 'docs/../tools/x.md', 'docs/wissen/x.md.js']) {
  const ziel = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).map((d, k) => (k === 7 ? { ...d, filename: pfad } : d))])
  pruefe(`(3) Ziel ${JSON.stringify(pfad)} nie gestubbt`, ziel.verschiebung.every((p) => p === 'docs/wissen/gross.md' || p.startsWith('docs/wissen/gross/')) && ziel.diff.includes('+' + zeile(4000)))
  const quelle = bauV([quelleMd(alleZeilen, [], pfad), ...teileVon(alleZeilen)])
  pruefe(`(3) Quelle ${JSON.stringify(pfad)} liefert nichts zum Verbergen`, quelle.verschiebung.length === 0 && quelle.zustand === 'unvollstaendig')
}
pruefe('Positivliste: Blätter und Skills ja, rules/agents/commands nie', verschiebbar('.claude/baum/a/b.md') && verschiebbar('.claude/skills/x/y.md') && verschiebbar('docs/wissen/a.md') && !verschiebbar('.claude/rules/a.md') && !verschiebbar('.claude/agents/a.md') && !verschiebbar('.claude/commands/a.md'))
const umbenanntNachRegel = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).map((d, k) => (k === 7 ? { ...d, status: 'renamed', previous_filename: '.claude/rules/alt.md' } : d))])
pruefe('(3) Umbenennung aus .claude/rules/ nie gestubbt', !umbenanntNachRegel.verschiebung.includes('docs/wissen/gross/teil-7.md'))
const zaehlFalsch = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).map((d, k) => (k === 3 ? { ...d, additions: d.additions - 1 } : d))])
pruefe('API-Zahl passt nicht zum Diff-Text (abgeschnitten?) → nie gestubbt', !zaehlFalsch.verschiebung.includes('docs/wissen/gross/teil-3.md'))
pruefe('zeilenAusDiff: Zeile „-- x“ als entfernt, Kontext, \\ No newline', JSON.stringify(zeilenAusDiff('diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n ctx\n--- x\n+neu\n\\ No newline at end of file\n')) === JSON.stringify({ plus: ['neu'], minus: ['-- x'] }))
pruefe('zeilenAusDiff: zu kurzer Hunk und fremde Zeile → null', zeilenAusDiff('@@ -1,3 +1 @@\n-a\n') === null && zeilenAusDiff('@@ -1 +1 @@\n-a\n+b\nfremd\n') === null && zeilenAusDiff('@@ -1 +1 @@\n-a\n+b\n\n@@ -5 +5 @@\n-c\n+d') === null)

// (4) Eine Zeile, die zweimal hinzugefügt, aber nur einmal entfernt wurde, wird höchstens einmal verborgen.
const dopp = zeilenVon(0, ALLE)
const doppelt = bauV([quelleMd(dopp), ...teileVon(dopp, (k, z) => (k < 2 ? [...z.slice(0, 9), 'DOPPELT-HINZUGEFUEGT', ...z.slice(10)] : z))].map((d) => d))
const einmalEntfernt = bauV([quelleMd([...dopp.slice(0, 9), 'DOPPELT-HINZUGEFUEGT', ...dopp.slice(10)]), ...teileVon(dopp, (k, z) => (k < 2 ? [...z.slice(0, 9), 'DOPPELT-HINZUGEFUEGT', ...z.slice(10)] : z))])
pruefe('(4) Zeile zweimal hinzugefügt, einmal entfernt: genau eine Kopie bleibt sichtbar', sichtbar(einmalEntfernt, '+DOPPELT-HINZUGEFUEGT') === 1 && einmalEntfernt.zustand === 'ok')
pruefe('(4) Gegenfall: Zeile einmal hinzugefügt und einmal entfernt wird verborgen', sichtbar(bauV([quelleMd([...dopp.slice(0, 9), 'DOPPELT-HINZUGEFUEGT', ...dopp.slice(10)]), ...teileVon(dopp, (k, z) => (k === 0 ? [...z.slice(0, 9), 'DOPPELT-HINZUGEFUEGT', ...z.slice(10)] : z))]), 'DOPPELT-HINZUGEFUEGT') === 0)
const kopieAlles = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen), teilMd('docs/wissen/gross/kopie.md', alleZeilen.slice(0, 550))])
pruefe('(4) komplette zweite Kopie eines Teils: nicht gestubbt, voll sichtbar', !kopieAlles.verschiebung.includes('docs/wissen/gross/kopie.md') && kopieAlles.diff.includes('+' + zeile(500)) && sichtbar(kopieAlles, '+' + zeile(500) + '\n') === 1)
const eigeneQuelle = bauV([quelleMd(alleZeilen, alleZeilen.slice(0, 550)), ...teileVon(alleZeilen).slice(1)])
pruefe('Zeilen derselben Datei zählen nicht als Verschiebung (Umordnung bleibt sichtbar)', eigeneQuelle.diff.includes('+' + zeile(100)))
const mitZaun = alleZeilen.map((z, i) => (i === 10 || i === 20 ? '```' : z))
pruefe('Code-Block-Zeilen zählen wie jede andere: zwei Zäune entfernt und hinzugefügt → verborgen', sichtbar(bauV([quelleMd(mitZaun), ...teileVon(mitZaun)]), '```') === 0)
// Grenzen und Schutz der Ziel-/Quellregel.
const vier = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, 'Neu 1', 'Neu 2', 'Neu 3', 'Neu 4'] : z))])
pruefe('MAX_REST neue Zeilen (4): Teil gestubbt, alle 4 sichtbar', vier.verschiebung.includes('docs/wissen/gross/teil-3.md') && vier.diff.includes('+Neu 1\n+Neu 2\n+Neu 3\n+Neu 4'))
const genau = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, 'L'.repeat(MAX_REST_BYTE)] : z))])
pruefe('Restzeile genau MAX_REST_BYTE lang: Teil gestubbt, Zeile sichtbar', genau.verschiebung.includes('docs/wissen/gross/teil-3.md') && genau.diff.includes('+' + 'L'.repeat(MAX_REST_BYTE)))
const langerPfad = 'docs/wissen/gross/' + 'p'.repeat(175) + '.md'
const ohneGegenstueck = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen), teilMd(langerPfad, ['kurz'])])
pruefe('Datei ganz ohne Gegenstück nie gestubbt, auch wenn der Stub bei langem Pfad kürzer wäre', !ohneGegenstueck.verschiebung.includes(langerPfad) && ohneGegenstueck.diff.includes('+kurz'))
const mitEntfernt = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).slice(0, 7), quelleMd(['GESCHUETZT-ENTFERNT'], teileVon(alleZeilen)[7].patch.split('\n').slice(1).map((z) => z.slice(1)), 'docs/wissen/gross/teil-7.md')])
pruefe('Datei mit eigenen entfernten Zeilen wird nie Ziel (ihr Entfernt-Teil bliebe verborgen)', sichtbar(mitEntfernt, '-GESCHUETZT-ENTFERNT') === 1 && !mitEntfernt.verschiebung.includes('docs/wissen/gross/teil-7.md'))
const kleinesZiel = bauV([quelleMd([...alleZeilen, 'E1-ZEILE']), teilMd('docs/wissen/gross/klein.md', ['E1-ZEILE']), ...teileVon(alleZeilen)])
pruefe('Stub nur, wenn er spart: Einzeiler bleibt, seine Quellzeile bleibt entfernt-sichtbar', !kleinesZiel.verschiebung.includes('docs/wissen/gross/klein.md') && sichtbar(kleinesZiel, '+E1-ZEILE') === 1 && sichtbar(kleinesZiel, '-E1-ZEILE') === 1)
const extra = zeilenVon(5000, 5550)
const zurueck = bauV([quelleMd([...alleZeilen, 'E1-ZEILE', ...extra]), teilMd('docs/wissen/gross/klein.md', ['E1-ZEILE']), ...teileVon(alleZeilen), teilMd('docs/wissen/gross/spaeter.md', ['E1-ZEILE', ...extra])])
pruefe('Zurückgegebene Zeilen (Einzeiler zu klein) stehen einem späteren Ziel wieder zur Verfügung', sichtbar(zurueck, '+E1-ZEILE') === 1 && zurueck.verschiebung.includes('docs/wissen/gross/spaeter.md') && !zurueck.diff.includes(zeile(5100)))
const spaeterKopie = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen, (k, z) => (k === 3 ? [...z, ...Array.from({ length: 5 }, (_, n) => `Neu ${n}`)] : z)).slice(0, 4), teilMd('docs/wissen/gross/spaeter.md', alleZeilen.slice(1650, 1650 + 550))])
pruefe('Zeilen eines verworfenen Ziels (zu viele neue Zeilen) bleiben für eine spätere Datei frei', spaeterKopie.verschiebung.includes('docs/wissen/gross/spaeter.md') && !spaeterKopie.verschiebung.includes('docs/wissen/gross/teil-3.md'))
const quelleZahl = bauV([quelleMd(alleZeilen, [], undefined, { deletions: ALLE - 1 }), ...teileVon(alleZeilen)])
pruefe('API-Zahl der Quelle passt nicht → Quelle nie Vorrat, nichts gestubbt', quelleZahl.verschiebung.length === 0)
const steuerPfad = bauV([quelleMd(alleZeilen), ...teileVon(alleZeilen).map((d, k) => (k === 7 ? { ...d, filename: 'docs/wissen/gross/teil-\u00007.md' } : d))])
pruefe('Pfad mit Steuerzeichen: Teil nie gestubbt, Pfad maskiert', steuerPfad.verschiebung.every((p) => !p.includes('x00')) && steuerPfad.diff.includes('+' + zeile(4000)))
pruefe('verschiebbar: Steuerzeichen und .. in Pfaden nie', !verschiebbar('docs/wissen/a\nb.md') && !verschiebbar('docs/wissen/a\u0001b.md') && !verschiebbar('docs/../tools/x.md') && !verschiebbar('docs/wissen/x.md\n') && !verschiebbar(undefined) && !verschiebbar('.claude/baum/../rules/a.md'))
const zweimalEntfernt = bauV([quelleMd([...alleZeilen, 'ZWEIMAL-ENTFERNT', 'ZWEIMAL-ENTFERNT']), ...teileVon(alleZeilen, (k, z) => (k === 0 ? [...z, 'ZWEIMAL-ENTFERNT'] : z))])
pruefe('Quelle: zweimal entfernt, einmal wiedergefunden → genau ein „-“ bleibt sichtbar', sichtbar(zweimalEntfernt, '-ZWEIMAL-ENTFERNT') === 1 && zweimalEntfernt.zustand === 'ok')
pruefe('Quelle: entfernte Leerzeilen sind verborgen, hinzugefügte Zeile sichtbar', rein.diff.includes('Rest (0 entfernt, 1 hinzugefügt):\n+Neuer Verweis'))
const fuenfQuellen = bauV([datei('pipeline/lib/fuell.ts', '@@ -1 +1 @@\n-a\n+' + 'x'.repeat(380000)), ...[0, 1, 2, 3, 4].map((k) => quelleMd(zeilenVon(k * 150, k * 150 + 150), [], `docs/wissen/q${k}.md`)), teilMd('docs/wissen/sammel.md', zeilenVon(0, 750))])
pruefe('Herkunft: mehr als drei Quellen → „und N weitere“', fuenfQuellen.diff.includes('aus docs/wissen/q0.md, docs/wissen/q1.md, docs/wissen/q2.md und 2 weitere verschoben'))
pruefe('zeilenAusDiff: „\\ No newline“ mitten im Hunk zählt nicht', JSON.stringify(zeilenAusDiff('@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+b\n')) === JSON.stringify({ plus: ['b'], minus: ['a'] }))
pruefe('zeilenAusDiff: fremde Zeile mitten im Hunk → null', zeilenAusDiff('@@ -1,2 +1,2 @@\n-a\nfremd\n+b\n c\n') === null)
pruefe('zeilenAusDiff: Hunk ohne Zahl bedeutet eine Zeile', JSON.stringify(zeilenAusDiff('@@ -1 +1 @@\n-a\n+b\n')) === JSON.stringify({ plus: ['b'], minus: ['a'] }))
pruefe('Code-Block-Zeilen: ein dritter, nie entfernter Zaun bleibt sichtbar', sichtbar(bauV([quelleMd(mitZaun), ...teileVon(mitZaun, (k, z) => (k === 0 ? [...z, '```'] : z))]), '+```') === 1)

// Test-Vorlagen (20.12.2026, PR 7560): große .fixture.json ohne API-Patch sprengte die Gesamtgrenze, weil sie nicht stubbar war.
const vorlagenCode = datei('pipeline/lib/roh-folge.js', '@@ -1 +1 @@\n-a\n+b')
const gitGross = 'diff --git a/x b/x\n+' + 'v'.repeat(GRENZE_STUB + 10)
const vorlagePfad = 'extension/amazon-meldung-koerper.fixture.json'
const vorlageGross = bau([datei(vorlagePfad, groß), vorlagenCode])
pruefe('Vorlage .fixture.json mit großem Patch → Stub, Code vollständig, ok', vorlageGross.zustand === 'ok' && vorlageGross.gestubbt.join() === vorlagePfad && vorlageGross.diff.includes('+b') && !vorlageGross.diff.includes('xxxxx'))
pruefe('Vorlagen-Stub nennt Pfad, Byte und Zeilen', vorlageGross.diff.includes(`Test-Vorlage ${vorlagePfad}: ${GRENZE_STUB + 11} Byte Diff, +3/−1 Zeilen — nicht gelesen;`))
pruefe('kleine Vorlage bleibt vollständig sichtbar', bau([datei(vorlagePfad, '+klein')]).gestubbt.length === 0 && bau([datei(vorlagePfad, '+klein')]).diff.includes('+klein'))
pruefe('Vorlage genau auf der Grenze bleibt sichtbar', bau([datei(vorlagePfad, 'x'.repeat(GRENZE_STUB))]).gestubbt.length === 0)
pruefe('Vorlage .fixture.html und fixtures/-Daten gestubbt', ['tools/x.fixture.html', 'pipeline/fixtures/a/b.json', 'tools/fixtures/a.txt', 'pipeline/fixtures/x.ndjson', 'tools/fixtures/s.html', 'extension/y.fixture.json'].every((p) => bau([datei(p, groß)]).gestubbt.length === 1))
const gitVorlage = baueDiff([datei(vorlagePfad, undefined, { additions: 33, deletions: 0 }), vorlagenCode], quellen, (d) => (d.filename === vorlagePfad ? gitGross : null))
pruefe('Vorlage ohne API-Patch, Git-Diff groß → Stub mit Git-Bytes, ok', gitVorlage.zustand === 'ok' && gitVorlage.gestubbt.length === 1 && gitVorlage.diff.includes(`${Buffer.byteLength(gitGross)} Byte Diff, +33/−0 Zeilen`))
const gitKlein = baueDiff([datei(vorlagePfad, undefined, { additions: 1, deletions: 0 })], quellen, () => 'diff --git a/x b/x\n+klein')
pruefe('Vorlage ohne API-Patch, Git-Diff klein → sichtbar', gitKlein.zustand === 'ok' && gitKlein.gestubbt.length === 0 && gitKlein.diff.includes('+klein'))
pruefe('Vorlage ohne API-Patch, Git leer → unvollstaendig (fail closed)', baueDiff([datei(vorlagePfad, undefined)], quellen, () => null).zustand === 'unvollstaendig')
// Prüfer-Befund PR 7592: ausgelieferte Pfade (läuft im Besucher-Browser) nie stubben; extension/ nur .fixture.json (extension-version.mjs:27).
for (const pfad of ['public/x.fixture.html', 'web/public/x.fixture.html', 'web/x.fixture.json', 'public/fixtures/x.json', 'public/data/fixtures/x.html', 'dist/x.fixture.json', 'fixtures/x.json', 'extension/x.fixture.html', 'extension/fixtures/x.json', 'web/src/fixtures/x.html', 'x.fixture.json']) {
  pruefe(`ausgelieferter Pfad ${pfad} nie Vorlage und nie gestubbt`, !vorlage(pfad) && bau([datei(pfad, groß)]).gestubbt.length === 0)
}
for (const pfad of ['tools/mutationen/x.json', 'pipeline/lib/x.json', 'tools/x.json', 'tools/fixtures/x.js', 'tools/fixtures/x.mjs', 'tools/fixtures/x.ts', 'tools/fixtures.json', 'tools/fixtures-alt/x.json', 'tools/x.fixture.js', 'tools/x.fixture.json.ts', '.github/workflows/fixtures/x.yaml', 'docs/wissen/fixtures/x.md', 'data/' + 'cache/fixtures/x.json', 'data/curated/fixtures/x.json', 'tools/fixtures/../x.json', 'tools/fixtures/a\nb.json', 'tools/x\n.fixture.json']) {
  pruefe(`Pfad ${JSON.stringify(pfad)} keine Vorlage und nie gestubbt`, !vorlage(pfad) && bau([datei(pfad, groß)]).gestubbt.length === 0)
}
pruefe('Umbenennung Code → Vorlage nicht gestubbt', bau([datei(vorlagePfad, groß, { status: 'renamed', previous_filename: 'tools/x.ts' })]).gestubbt.length === 0)
pruefe('Umbenennung Vorlage → Vorlage gestubbt', bau([datei(vorlagePfad, groß, { status: 'renamed', previous_filename: 'tools/fixtures/a.json' })]).gestubbt.length === 1)
pruefe('Vorlage mit Steuerzeichen im Pfad: Git nie gefragt, unvollstaendig', baueDiff([datei('tools/x\n.fixture.json', undefined)], quellen, () => { throw new Error('nicht fragen') }).zustand === 'unvollstaendig')
// Nachstellung PR 7560: 362 KB Git-Diff einer Vorlage plus Code, kein Patch bei der Vorlage.
const pr7560 = baueDiff([datei(vorlagePfad, undefined, { additions: 33, deletions: 0 }), datei('extension/roh-folge.js', 'x'.repeat(60000))], quellen, (d) => (d.filename === vorlagePfad ? 'diff --git a/x b/x\n+' + 'v'.repeat(362255) : null))
pruefe('PR-7560-Muster: ok, unter 400000 Byte, Code vollständig', pr7560.zustand === 'ok' && Buffer.byteLength(pr7560.diff) < GRENZE_GESAMT && pr7560.diff.includes('x'.repeat(60000)))

// Aufruf wie im Workflow: geloescht.diff liegt neben pr.diff, ein alter Stand verschwindet, wenn nichts verschoben wird.
const ordner = mkdtempSync(join(tmpdir(), 'pr-diff-'))
const lauf = (dateien) => {
  writeFileSync(join(ordner, 'd.ndjson'), dateien.map((d) => JSON.stringify(d)).join('\n') + '\n')
  return spawnSync(process.execPath, [fileURLToPath(new URL('./pr-diff-bauen.mjs', import.meta.url)), join(ordner, 'd.ndjson'), join(ordner, 'pr.diff')], { encoding: 'utf8', timeout: 60000 })
}
const cli = lauf([...codeAlt, ...loeschungen])
pruefe('Aufruf: ok, geloescht.diff neben pr.diff', cli.stdout.trim() === 'ok' && readFileSync(join(ordner, 'geloescht.diff'), 'utf8').includes('z'.repeat(150000)))
const cliKlein = lauf([codeDatei])
pruefe('Aufruf ohne Verschieben: alte geloescht.diff entfernt', cliKlein.stdout.trim() === 'ok' && !existsSync(join(ordner, 'geloescht.diff')))
rmSync(ordner, { recursive: true, force: true })

if (fehler.length > 0) {
  console.error(`pr-diff-bauen.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('pr-diff-bauen.test: grün')
