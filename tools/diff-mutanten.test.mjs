/** Tests für tools/diff-mutanten.mjs: Mutanten aus dem Diff, Läuferformat, Überlebende. */
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalisierePfad, planeMutant } from './mutationslaeufer.mjs'
import { SONDE, basisAus, bestandHinweis, blinde, sondenFuer, geaenderteZeilen, istCodeDatei, listeAusDiff, mutantenListe, testFuer, testsFuer, testsMitHinweis, ueberlebende, unbrauchbare } from './diff-mutanten.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

/** Ordner ist leer: `rmdirSync` ohne `recursive` scheitert an Inhalt (kein Verzeichnis-Lesen, das die Nachrechnen-Leserregel als Ordnerleser wertet). */
const leer = (ordnerPfad) => {
  try {
    rmdirSync(ordnerPfad)
    return true
  } catch {
    return false
  }
}
const alle = (q) => mutantenListe('a.mjs', q, new Set([1]), ['t'])
/** Mutanten einer Zeile als `suche → ersetze`. */
const paare = (q) => alle(q).map((m) => `${m.aenderungen[0].suche} → ${m.aenderungen[0].ersetze}`)
const hat = (q, suche, ersetze) => paare(q).includes(`${suche} → ${ersetze}`)

// Je Mutantenart ein Fall
pruefe('=== wird !==', hat('x = a === b', 'a === b', 'a !== b'))
pruefe('!== wird ===', hat('x = a !== b', 'a !== b', 'a === b'))
pruefe('== wird !=', hat('x = a == b', 'a == b', 'a != b'))
pruefe('!= wird ==', hat('x = a != b', 'a != b', 'a == b'))
pruefe('> wird >= (Grenze) und <=', hat('x = a > b', 'a > b', 'a >= b') && hat('x = a > b', 'a > b', 'a <= b'))
pruefe('>= wird > und <', hat('x = a >= b', 'a >= b', 'a > b') && hat('x = a >= b', 'a >= b', 'a < b'))
pruefe('< wird <= und >=', hat('x = a < b', 'a < b', 'a <= b') && hat('x = a < b', 'a < b', 'a >= b'))
pruefe('<= wird < und >', hat('x = a <= b', 'a <= b', 'a < b') && hat('x = a <= b', 'a <= b', 'a > b'))
pruefe('&& wird ||', hat('x = a && b', 'a && b', 'a || b'))
pruefe('|| wird &&', hat('x = a || b', 'a || b', 'a && b'))
pruefe('?:-Zweige vertauscht', hat('x = c ? 5 : 7', 'c ? 5 : 7', 'c ? 7 : 5'))
pruefe('Zahl ungleich 0 wird 0', hat('f(7)', '7', '0'))
pruefe('Zahl 0 wird 1', hat('f(0)', '0', '1'))
pruefe('Zahl 1 wird 0', hat('f(1)', '1', '0'))
pruefe('Aufruf als Anweisung entfernt', hat('weg(x)', 'weg(x)', 'void 0'))
pruefe('Aufruf mit await entfernt', hat('await weg(x)', 'await weg(x)', 'void 0'))
pruefe('Aufruf im Ausdruck (Rückgabewert genutzt) wird nicht entfernt', !paare('const r = f(x)').some((p) => p.endsWith('void 0')))
pruefe('Argumente getauscht', hat('x = f(a, b)', 'a, b', 'b, a') || hat('x = f(a, b)', 'f(a, b)', 'f(b, a)'))
pruefe('ein Argument: kein Tausch', !alle('x = f(a)').some((m) => m.name.includes('Argumente')))

// Namen je Art (Anzeige in „Überlebt: …“)
const namen = (q, datei = 'a.mjs') => mutantenListe(datei, q, new Set([1])).map((m) => m.name)
pruefe('Name ?:', namen('x = c ? 5 : 7').includes('a.mjs:1 ?: Zweige vertauscht'))
pruefe('Name Zahl', namen('f(7)').includes('a.mjs:1 Zahl 7 → 0') && namen('f(0)').includes('a.mjs:1 Zahl 0 → 1'))
pruefe('Name Aufruf entfernt', namen('weg(x)').includes('a.mjs:1 Aufruf entfernt'))
pruefe('Name Argumente trägt den Aufruf', namen('x = foo(a, b)').includes('a.mjs:1 Argumente getauscht foo'))
pruefe('Gleichstand ?: erzeugt genau einen Mutanten (Zahlen 5 und 7 dazu)', mutantenListe('a.mjs', 'x = c ? y : z', new Set([1])).length === 1)
pruefe('.tsx-Datei mit JSX wird gelesen', mutantenListe('a.tsx', 'const x = <div>{a && b}</div>', new Set([1])).length === 1)
// Q9d: der Läufer verlangt bei mehreren Fundstellen die Zeile; die Sonde (Dateianfang) und die erzeugten Mutanten lösen damit auf.
const wiederholt = `${'x'.repeat(20)}\n${'x'.repeat(20)}\n`
for (const [datei, text] of [['a.mjs', wiederholt], ['b.mjs', `${'y'.repeat(25)}\n${'y'.repeat(25)}\n`]]) {
  const sonde = sondenFuer([{ aenderungen: [{ datei }] }], () => text)[0]
  const geplant = planeMutant({ aenderungen: sonde.aenderungen }, new Map([[normalisierePfad(datei, '/w'), Buffer.from(text)]]), '/w')
  pruefe(`Sonde ${datei}: Anfang doppelt in der Datei, Läufer trifft Zeile 1`, geplant.urteil === undefined && [...geplant.texte.values()][0].startsWith("throw new Error('diff-mutanten-sonde')\n"))
}
const ohneZeile = mutantenListe('a.mjs', 'f(a && b)\nf(a && b)', new Set([2])).filter((m) => m.name.includes('&&'))[0].aenderungen
pruefe('erzeugter Mutant trägt zeile und löst gegen den Läufer auf', ohneZeile[0].zeile === 2 && planeMutant({ aenderungen: ohneZeile }, new Map([[normalisierePfad('a.mjs', '/w'), Buffer.from('f(a && b)\nf(a && b)')]]), '/w').urteil === undefined)
pruefe('gleicher Text auf früherer Zeile zählt nicht mit', mutantenListe('a.mjs', 'f(a && b)\nf(a && b)', new Set([2]))[0].aenderungen[0].nr === undefined)
const drei = mutantenListe('a.mjs', 'x = (a && b) + (a && b) + (a && b)', new Set([1])).filter((m) => m.name.includes('&&'))
pruefe('drei gleiche Ausdrücke: nr 1, 2, 3', drei.length === 3 && drei[0].aenderungen[0].nr === 1 && drei[2].aenderungen[0].nr === 3)

const amAnfang = mutantenListe('a.mjs', 'a && b', new Set([1])).filter((m) => m.name.includes('&&'))
pruefe('Einzelner Ausdruck am Dateianfang (Index 0): kein nr nötig', amAnfang.length === 1 && amAnfang[0].aenderungen[0].nr === undefined)
const zeile2 = mutantenListe('a.mjs', 'x\nf(a && b) + f(a && b)', new Set([2])).filter((m) => m.name.includes('&&'))
const ab0 = mutantenListe('a.mjs', 'a && b, a && b', new Set([1])).filter((m) => m.name.includes('&&'))
pruefe('erster gleicher Ausdruck bei Index 0 zählt: zweiter trägt nr 2', ab0.length === 2 && ab0[1].aenderungen[0].nr === 2)
pruefe('zwei gleiche Ausdrücke auf Zeile 2: nr 2 am zweiten', zeile2.length === 2 && zeile2[1].aenderungen[0].nr === 2)

// Genauigkeit: nichts in Zeichenketten, Kommentaren, Regex; Typ-Literale bleiben
pruefe('Operator in Zeichenkette erzeugt nichts', alle("x = 'a && b'").length === 0)
pruefe('Operator im Kommentar erzeugt nichts', alle('x = 1 // a && b').every((m) => !m.name.includes('&&')))
pruefe('Zahl im Regex erzeugt nichts', alle('x = /a{2}/').length === 0)
pruefe('Zahl im Typ-Literal erzeugt nichts', mutantenListe('a.ts', 'type T = 1 | 2', new Set([1])).length === 0)

// Zeilenauswahl und Listenformat
pruefe('nur geänderte Zeilen', mutantenListe('a.mjs', 'x = a && b\ny = c && d', new Set([2]), ['t']).length === 1)
const m0 = alle('x = a && b')[0]
pruefe('Name trägt Datei:Zeile und Art', m0.name === 'a.mjs:1 && → ||')
pruefe('Läuferformat: datei, suche, ersetze, zeile, tests', m0.aenderungen[0].datei === 'a.mjs' && m0.aenderungen[0].zeile === 1 && m0.tests[0] === 't')
const zwei = mutantenListe('a.mjs', 'x = f(a, b) && f(a, b)', new Set([1]), ['t']).filter((m) => m.name.includes('Argumente'))
pruefe('gleicher Text zweimal auf der Zeile: erstes nr 1, zweites nr 2', zwei.length === 2 && zwei[0].aenderungen[0].nr === 1 && zwei[1].aenderungen[0].nr === 2)
// feste Klassen laufen über mutantenListe mit (Verdrahtung; die Klassen selbst prüft diff-mutanten-klassen.test.mjs)
const klassen = mutantenListe('a.mjs', 'x = { a: 1 }\ny = f(b, c)\nthrow y\nfunction g() { s = 1 }', new Set([1, 2, 3, 4])).map((m) => m.name)
pruefe('feste Klassen: Anweisung → if (false) kommt mit', klassen.includes('a.mjs:4 Anweisung → if (false)'))
pruefe('feste Klassen: Objekt-Eigenschaft und Aufrufort-Parameter kommen mit den Standardmutanten', klassen.includes('a.mjs:1 Objekt-Eigenschaft entfernt a') && klassen.includes('a.mjs:2 Parameter am Aufrufort entfernt f (1. von 2)') && klassen.includes('a.mjs:2 Argumente getauscht f') && klassen.includes('a.mjs:3 throw → if (false)'))
pruefe('feste Klassen: Argument → Nachbar kommt mit, Nachbar anderen Typs nicht', klassen.includes('a.mjs:2 Argument → Nachbar f (1. durch 2.)') && !mutantenListe('a.mjs', "y = f('b', 1)", new Set([1])).some((m) => m.name.includes('Argument → Nachbar')))
pruefe('ohne tests: Feld fehlt', !('tests' in mutantenListe('a.mjs', 'x = a && b', new Set([1]))[0]))

// Diff lesen
const DIFF = [
  'diff --git a/pipeline/x.ts b/pipeline/x.ts',
  '--- a/pipeline/x.ts',
  '+++ b/pipeline/x.ts',
  '@@ -3,0 +4,2 @@',
  '+a',
  '+b',
  '@@ -9 +12 @@',
  '+c',
  'diff --git a/pipeline/x.test.ts b/pipeline/x.test.ts',
  '+++ b/pipeline/x.test.ts',
  '@@ -1 +1 @@',
  '+t',
  'diff --git a/README.md b/README.md',
  '+++ b/README.md',
  '@@ -1 +1 @@',
  '+m',
].join('\n')
const z = geaenderteZeilen(DIFF)
pruefe('Diff: Bereich und Einzelzeile, Tests und Markdown fehlen', z.size === 1 && [...z.get('pipeline/x.ts')].join() === '4,5,12')
pruefe('Diff ohne Code-Zeilen: leere Liste', listeAusDiff('+++ b/README.md\n@@ -1 +1 @@\n+m\n', () => '', [], () => false).liste.length === 0)
pruefe('gelöschte Datei (+++ /dev/null) zählt nicht', geaenderteZeilen('+++ /dev/null\n@@ -1,2 +0,0 @@\n').size === 0)
pruefe('Code-Dateien: .ts/.mjs ja, Test, check-, d.ts, Markdown nein', istCodeDatei('a/b.ts') && istCodeDatei('tools/x.mjs') && !istCodeDatei('tools/x.test.mjs') && !istCodeDatei('pipeline/check-x.ts') && !istCodeDatei('a.d.ts') && !istCodeDatei('a.md'))

// Test-Zuordnung
const gibt = (...pfade) => (p) => pfade.includes(p)
pruefe('Test daneben (.mjs): node', testFuer('tools/x.mjs', gibt('tools/x.test.mjs')) === 'node tools/x.test.mjs')
pruefe('Test daneben (.ts): tsx', testFuer('pipeline/lib/x.ts', gibt('pipeline/lib/x.test.ts')) === 'node node_modules/tsx/dist/cli.mjs pipeline/lib/x.test.ts')
pruefe('Test unter tools/ für Hook', testFuer('.claude/hooks/x.js', gibt('tools/x.test.mjs')) === 'node tools/x.test.mjs')
pruefe('Test als pipeline/check-<name>.ts', testFuer('pipeline/lib/x.ts', gibt('pipeline/check-x.ts')) === 'node node_modules/tsx/dist/cli.mjs pipeline/check-x.ts')
pruefe('Test daneben schlägt Test unter tools/ und check-', testFuer('pipeline/lib/x.ts', gibt('pipeline/lib/x.test.ts', 'tools/x.test.mjs', 'pipeline/check-x.ts')).endsWith('pipeline/lib/x.test.ts'))
pruefe('tools/ schlägt check-', testFuer('pipeline/lib/x.ts', gibt('tools/x.test.mjs', 'pipeline/check-x.ts')) === 'node tools/x.test.mjs')
pruefe('kein Test: null', testFuer('pipeline/lib/x.ts', gibt()) === null)
// Erweiterung nutzt .test.cjs (PR 3923: extension/netflix-liste-ansicht.js blieb ohne Test).
pruefe('Test daneben (.cjs): node', testFuer('extension/netflix-liste-ansicht.js', gibt('extension/netflix-liste-ansicht.test.cjs')) === 'node --require ./extension/test-kontext.cjs extension/netflix-liste-ansicht.test.cjs')
pruefe('.mjs daneben schlägt .cjs daneben', testFuer('extension/x.js', gibt('extension/x.test.cjs', 'extension/x.test.mjs')) === 'node extension/x.test.mjs')
pruefe('.cjs daneben schlägt Test unter tools/', testFuer('extension/x.js', gibt('extension/x.test.cjs', 'tools/x.test.mjs')) === 'node --require ./extension/test-kontext.cjs extension/x.test.cjs')
pruefe('Test außerhalb der Erweiterung: ohne Testgerüst', testFuer('tools/x.js', gibt('tools/x.test.cjs')) === 'node tools/x.test.cjs')
// Echter Grundlauf (25.12.2026): 28 von 167 Tests der Erweiterung sind ohne das Gerüst rot. Dieser liest keine Bot-Datei (Bestandssperre in tests-alle).
const grundlauf = testFuer('extension/amazon-tageslimit.js', gibt('extension/amazon-tageslimit.test.cjs'))
pruefe('der erzeugte Befehl fährt den Grundlauf grün', spawnSync(grundlauf, { shell: true, cwd: fileURLToPath(new URL('..', import.meta.url)), timeout: 60000, windowsHide: true }).status === 0)
const ohne = listeAusDiff('+++ b/pipeline/x.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', [], () => false)
pruefe('Datei ohne Test: Mutanten ohne tests, Datei gemeldet', ohne.liste.length === 1 && !ohne.liste[0].tests && ohne.ohneTest[0] === 'pipeline/x.ts')
const global = listeAusDiff('+++ b/pipeline/x.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', ['mein test'], () => false)
pruefe('--test überschreibt die Zuordnung', global.liste[0].tests[0] === 'mein test' && global.ohneTest.length === 0)

// Dateigruppe (Q9e): Namenstest zuerst, dann <name>-*.test.* im Ordner der Datei und unter tools/ (je zwei Dateien mit Gruppe, zwei ohne)
const ordner = (inhalt) => (o) => inhalt[o] ?? []
const alleDa = () => true
const welt = ordner({
  tools: ['a.mjs', 'a.test.mjs', 'a-lauf.test.mjs', 'a-zeit.test.cjs', 'ab-lauf.test.mjs', 'a-lauf.mjs', 'b.mjs', 'b.test.mjs', 'b-lauf.test.mjs', 'c.mjs', 'c.test.mjs', 'd-lauf.test.mjs'],
  pipeline: ['e.ts', 'e-fix.test.ts'],
})
pruefe('Gruppe: Namenstest zuerst, danach -lauf und -zeit sortiert (a)', testsFuer('tools/a.mjs', alleDa, welt).join() === 'node tools/a.test.mjs,node tools/a-lauf.test.mjs,node tools/a-zeit.test.cjs')
pruefe('Gruppe: Namenstest und -lauf (b)', testsFuer('tools/b.mjs', alleDa, welt).join() === 'node tools/b.test.mjs,node tools/b-lauf.test.mjs')
pruefe('Gruppe: nur Namenstest, kein Treffer anderer Namen (c): ab-lauf und d-lauf gehören nicht dazu', testsFuer('tools/c.mjs', alleDa, welt).join() === 'node tools/c.test.mjs')
pruefe('Gruppe: .ts-Gruppe läuft über tsx, Ordner der Datei zählt (e)', testsFuer('pipeline/e.ts', (p) => p === 'pipeline/e.test.ts', welt).join() === 'node node_modules/tsx/dist/cli.mjs pipeline/e.test.ts,node node_modules/tsx/dist/cli.mjs pipeline/e-fix.test.ts')
pruefe('Gruppe: ohne Namenstest kann die Gruppe allein zuordnen (d)', testsFuer('tools/d.mjs', () => false, welt).join() === 'node tools/d-lauf.test.mjs')
pruefe('Gruppe: weder Namenstest noch Gruppe: null', testsFuer('tools/z.mjs', () => false, welt) === null)
const gruppenDiff = (datei) => listeAusDiff(`+++ b/${datei}\n@@ -1 +1 @@\n+x = a && b\n`, () => 'x = a && b', [], (p) => p === `${datei.replace('.mjs', '')}.test.mjs`, welt)
pruefe('listeAusDiff trägt die ganze Gruppe als tests ein (a und b)', gruppenDiff('tools/a.mjs').liste.every((m) => m.tests.length === 3) && gruppenDiff('tools/b.mjs').liste.every((m) => m.tests.length === 2))
const nurGruppe = listeAusDiff('+++ b/tools/d.mjs\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', [], () => false, welt)
pruefe('listeAusDiff: Datei nur mit Gruppentest gilt nicht als „ohne Test“ (d)', nurGruppe.ohneTest.length === 0 && nurGruppe.liste[0].tests.join() === 'node tools/d-lauf.test.mjs')
pruefe('listeAusDiff: --test überschreibt auch die Gruppe', listeAusDiff('+++ b/tools/a.mjs\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', ['mein test'], alleDa, welt).liste[0].tests.join() === 'mein test')
// Bestandslauf als Namenstest (N-24, 10.12.2026): er fängt keine Mutanten, der Fixture-Test tritt an seine Stelle
const TSX = 'node node_modules/tsx/dist/cli.mjs'
const nur = (...da) => (p) => da.includes(p)
const keinImporteur = () => {
  throw new Error('Importeursuche darf hier nicht laufen')
}
const mitStamm = testsMitHinweis('pipeline/lib/x-bestand.ts', nur('pipeline/check-x-bestand.ts', 'pipeline/check-x.ts'), welt, keinImporteur)
pruefe('Bestandslauf + Fixture gleichen Stamms: nur der Fixture-Test, kein Hinweis', mitStamm.tests.join() === `${TSX} pipeline/check-x.ts` && mitStamm.nurBestand === false)
const mitImporteur = testsMitHinweis('pipeline/lib/z-bestand.ts', nur('pipeline/check-z-bestand.ts'), welt, (n) => (n === 'z-bestand' ? ['pipeline/check-a-fixture.ts', 'tools/z.test.mjs'] : []))
pruefe('Bestandslauf ohne Stamm-Fixture: der Test, der das Modul importiert, ersetzt ihn', mitImporteur.tests.join() === `${TSX} pipeline/check-a-fixture.ts,node tools/z.test.mjs` && mitImporteur.nurBestand === false)
const ueberDiff = listeAusDiff('+++ b/pipeline/lib/z-bestand.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', [], nur('pipeline/check-z-bestand.ts'), welt, (n) => (n === 'z-bestand' ? ['pipeline/check-a-fixture.ts'] : []))
pruefe('listeAusDiff reicht die Importeursuche durch: Importeur-Test als tests, kein Hinweis', ueberDiff.nurBestand.length === 0 && ueberDiff.liste.length > 0 && ueberDiff.liste.every((m) => m.tests.join() === `${TSX} pipeline/check-a-fixture.ts`))
const nurLauf = testsMitHinweis('pipeline/lib/w-bestand.ts', nur('pipeline/check-w-bestand.ts'), welt, () => [])
pruefe('nur Bestandslauf: nie als Test vorgeschlagen, Hinweis gesetzt', nurLauf.tests === null && nurLauf.nurBestand === true)
const lauf1 = listeAusDiff('+++ b/pipeline/lib/w-bestand.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', [], nur('pipeline/check-w-bestand.ts'), welt, () => [])
pruefe('listeAusDiff: nur Bestandslauf → Datei in nurBestand und ohneTest, Mutanten ohne tests', lauf1.nurBestand.join() === 'pipeline/lib/w-bestand.ts' && lauf1.ohneTest.join() === 'pipeline/lib/w-bestand.ts' && lauf1.liste.length > 0 && lauf1.liste.every((m) => !m.tests))
pruefe('Hinweiszeile nennt Datei und Wortlaut', bestandHinweis('pipeline/lib/w-bestand.ts').includes('pipeline/lib/w-bestand.ts') && bestandHinweis('a').includes('Bestandslauf fängt keine Mutanten – Fixture-Test nötig'))
const lauf2 = listeAusDiff('+++ b/pipeline/lib/x-bestand.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', [], nur('pipeline/check-x-bestand.ts', 'pipeline/check-x.ts'), welt, keinImporteur)
pruefe('listeAusDiff: mit Fixture kein Hinweis, Mutanten tragen den Fixture-Test', lauf2.nurBestand.length === 0 && lauf2.ohneTest.length === 0 && lauf2.liste.every((m) => m.tests.join() === `${TSX} pipeline/check-x.ts`))
const lauf3 = listeAusDiff('+++ b/pipeline/lib/x-bestand.ts\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b', ['mein test'], nur('pipeline/check-x-bestand.ts'), welt, keinImporteur)
pruefe('--test schlägt auch hier, kein Hinweis', lauf3.nurBestand.length === 0 && lauf3.liste[0].tests.join() === 'mein test')
const gruppeBestand = testsMitHinweis('tools/g-bestand.mjs', nur('pipeline/check-g-bestand.ts'), ordner({ tools: ['g-bestand-lauf.test.mjs'] }), () => [])
pruefe('nur Bestandslauf, aber Gruppentest da: Gruppentest bleibt, Hinweis trotzdem', gruppeBestand.tests.join() === 'node tools/g-bestand-lauf.test.mjs' && gruppeBestand.nurBestand === true)
const gewoehnlich = testsMitHinweis('pipeline/lib/x.ts', nur('pipeline/check-x.ts'), welt, keinImporteur)
pruefe('gewöhnliche Datei: Namenstest unverändert, kein Hinweis', gewoehnlich.tests.join() === `${TSX} pipeline/check-x.ts` && gewoehnlich.nurBestand === false)
const nachbar = testsMitHinweis('pipeline/lib/v.ts', nur('pipeline/lib/v.test.ts'), welt, keinImporteur)
pruefe('gewöhnliche Datei mit Test daneben (.test.ts): bleibt Namenstest, kein Hinweis', nachbar.tests.join() === `${TSX} pipeline/lib/v.test.ts` && nachbar.nurBestand === false)
pruefe('gewöhnliche Datei ohne Test: null ohne Hinweis', testsMitHinweis('pipeline/lib/q.ts', () => false, welt, keinImporteur).tests === null && testsMitHinweis('pipeline/lib/q.ts', () => false, welt, keinImporteur).nurBestand === false)
pruefe('Test mit „bestand“ im Namen, aber kein check-…-bestand.ts: bleibt Namenstest', testsMitHinweis('tools/pr-bestand-vergleich.mjs', nur('tools/pr-bestand-vergleich.test.mjs'), welt, keinImporteur).tests.join() === 'node tools/pr-bestand-vergleich.test.mjs')

// Vorgaben (echtes Dateisystem, Wegwerf-Ordner als Arbeitsordner): Namenstest, Gruppe und fehlender Ordner
const vorgabe = mkdtempSync(join(tmpdir(), 'diff-mutanten-vorgabe-'))
const vorher = process.cwd()
try {
  mkdirSync(join(vorgabe, 'tools'))
  for (const n of ['k.test.mjs', 'k-lauf.test.mjs', 'k-zeit.test.mjs', 'k.mjs', 'q.mjs', 'q.test.mjs']) writeFileSync(join(vorgabe, 'tools', n), '\n')
  process.chdir(vorgabe)
  pruefe('Vorgaben: echte Ordner, Namenstest zuerst, Gruppe sortiert, fremde Namen und Nicht-Tests fehlen', testsFuer('tools/k.mjs').join() === 'node tools/k.test.mjs,node tools/k-lauf.test.mjs,node tools/k-zeit.test.mjs' && testsFuer('tools/q.mjs').join() === 'node tools/q.test.mjs')
  pruefe('Vorgaben: Ordner der Datei fehlt (pipeline/), tools/ liefert trotzdem die Gruppe', testsFuer('pipeline/k.ts').join() === 'node tools/k.test.mjs,node tools/k-lauf.test.mjs,node tools/k-zeit.test.mjs' && testsFuer('pipeline/nix.ts') === null)
  // Importeursuche im echten Dateisystem: der Fixture-Test, der das Modul importiert, nicht der Bestandslauf (er importiert es auch)
  mkdirSync(join(vorgabe, 'pipeline'))
  writeFileSync(join(vorgabe, 'pipeline/check-n-bestand.ts'), "import { f } from './lib/n-bestand.ts'\n")
  writeFileSync(join(vorgabe, 'pipeline/check-n-lauf.ts'), "import { f } from './lib/n-bestand'\n")
  writeFileSync(join(vorgabe, 'pipeline/check-fremd.ts'), "import { f } from './lib/n-bestand-anders.ts'\n")
  const ausFs = testsMitHinweis('pipeline/lib/n-bestand.ts')
  pruefe('Vorgaben: Importeursuche im Dateisystem findet nur den Fixture-Test, der das Modul importiert', ausFs.tests.join() === `${TSX} pipeline/check-n-lauf.ts` && ausFs.nurBestand === false)
  const echt = listeAusDiff('+++ b/tools/k.mjs\n@@ -1 +1 @@\n+x = a && b\n', () => 'x = a && b')
  pruefe('Vorgaben: listeAusDiff ohne Hilfsfunktionen nutzt das Dateisystem, Mutanten tragen die Gruppe', echt.ohneTest.length === 0 && echt.liste.length > 0 && echt.liste.every((m) => m.tests.length === 3))
} finally {
  process.chdir(vorher)
  rmSync(vorgabe, { recursive: true, force: true })
}

// Läuferausgabe
const LAEUFER = 'rot            a (Exit 1)\nmehrdeutig     b:1 && → || (b: mehrdeutig (2-mal))\nwirkungslos    c:2 Zahl (x)\nnicht gefunden d:3 ?: (y)\nGRÜN           e:4 (alle Tests grün)\n'
pruefe('Unbrauchbare aus der Läuferausgabe: alle drei Urteile, sonst nichts', unbrauchbare(LAEUFER).length === 3 && unbrauchbare(LAEUFER)[0].startsWith('mehrdeutig b:1') && unbrauchbare(LAEUFER)[2].startsWith('nicht gefunden d:3'))
pruefe('Überlebende aus der Läuferausgabe', ueberlebende('rot   a\nGRÜN           b:1 && → || (alle Tests grün)\nGRÜN           Kontrolle\n').join('|') === 'b:1 && → |||Kontrolle')

pruefe('basisAus: Standard origin/main, --basis <ref> gewinnt, fehlender Wert fällt zurück', basisAus([]) === 'origin/main' && basisAus(['--basis', 'x/y']) === 'x/y' && basisAus(['--basis']) === 'origin/main')

// Ganzer Lauf in einem Wegwerf-Repo: der Test fängt nur den ersten Mutanten, der zweite überlebt
const wurzel = mkdtempSync(join(tmpdir(), 'diff-mutanten-'))
try {
  const git = (...a) => execFileSync('git', a, { cwd: wurzel, stdio: 'pipe', encoding: 'utf8', timeout: 120_000 })
  mkdirSync(join(wurzel, 'tools'))
  for (const d of ['diff-mutanten.mjs', 'diff-mutanten-klassen.mjs', 'diff-mutanten-coverage.mjs', 'diff-mutanten-start.cjs', 'mutationslaeufer.mjs', 'mutationslaeufer-rest.mjs', 'flags-pruefen.mjs']) copyFileSync(join(fileURLToPath(new URL('.', import.meta.url)), d), join(wurzel, 'tools', d))
  symlinkSync(join(fileURLToPath(new URL('..', import.meta.url)), 'node_modules'), join(wurzel, 'node_modules'), 'junction')
  writeFileSync(join(wurzel, '.gitignore'), 'node_modules\n') // Git folgt einer Windows-Verknüpfung und nähme sonst alles auf
  writeFileSync(join(wurzel, 'tools/lib.mjs'), 'export const f = (a, b) => a\n')
  writeFileSync(join(wurzel, 'tools/lib.test.mjs'), "import { f } from './lib.mjs'\nif (f(1, 2) !== 1) process.exit(1)\n")
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 't@t')
  git('config', 'user.name', 't')
  git('add', '-A')
  git('commit', '-q', '-m', 'basis')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('checkout', '-q', '-b', 'pr')
  writeFileSync(join(wurzel, 'tools/lib.mjs'), 'export const f = (a, b) => (a > 0 && b > 0 ? a : 0)\n')
  git('commit', '-q', '-am', 'aenderung')
  const lauf = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  const aus = lauf.stdout
  pruefe('Lauf: Exit 0 (Überlebende sind gelb, nicht rot)', lauf.status === 0)
  pruefe('Lauf: Überlebender erscheint als „Überlebt: Datei:Zeile Mutant“', aus.includes('! Überlebt: tools/lib.mjs:1 && → ||'))
  pruefe('Lauf: vom Test gefangener Mutant erscheint nicht', !aus.includes('Überlebt: tools/lib.mjs:1 ?: Zweige vertauscht'))
  pruefe('Lauf: Schlusszeile zählt', /diff-mutanten: \d+ Mutanten, [1-9]\d* überlebt, 0 unbrauchbar\./.test(aus))
  const nur = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--liste'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('--liste: JSON im Läuferformat, nichts gefahren', Array.isArray(JSON.parse(nur.stdout)) && !nur.stdout.includes('mutationslaeufer'))
  const basisHead = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--liste', '--basis', 'HEAD'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('--basis HEAD: Diff leer, Liste leer (Standardbasis liefert Mutanten)', basisHead.status === 0 && JSON.parse(basisHead.stdout).length === 0 && JSON.parse(nur.stdout).length > 0)
  const tmp = join(wurzel, 'tmp')
  mkdirSync(tmp)
  const lauf2 = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp } })
  pruefe('Lauf räumt sein Wegwerfverzeichnis auf', leer(tmp) && lauf2.status === 0)
  pruefe('Schlusszeile nennt genau die Mutantenzahl der Liste', aus.includes(`diff-mutanten: ${JSON.parse(nur.stdout).length} Mutanten,`))
  // Datei ohne eigenen Test: Hinweis, nichts gefahren; mit --test gefahren
  writeFileSync(join(wurzel, 'tools/solo.mjs'), 'export const g = (a, b) => (a && b)\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'solo')
  const ohneT = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Datei ohne Test: Hinweis mit Dateiname', ohneT.stdout.includes('! Kein Test gefunden für tools/solo.mjs'))
  const mitT = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--test', 'node tools/lib.test.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  // Der „12 von 12 überlebt“-Fall (19.11.2026): lib.test.mjs lädt solo.mjs nie, also bliebe jeder Mutant grün.
  pruefe('--test, der die Datei nicht lädt: ABBRUCH statt „Überlebt“, Exit 2', !mitT.stdout.includes('Kein Test gefunden') && mitT.stdout.includes('! ABBRUCH tools/solo.mjs') && !mitT.stdout.includes('Überlebt: tools/solo.mjs') && mitT.status === 2)
  pruefe('Abbruch: Schlusszeile zählt die blinde Datei nicht mit', mitT.stdout.includes("diff-mutanten: 9 Mutanten, 5 überlebt") && !mitT.stdout.includes(SONDE))
  pruefe('sondenFuer: eine Sonde je Datei', sondenFuer([{ aenderungen: [{ datei: 'a' }] }, { aenderungen: [{ datei: 'a' }] }, { aenderungen: [{ datei: 'b' }] }], () => 'export const x = 1\n').length === 2)
  // Prüfer-Befund 1 (PR 4270): Sonde steht am Dateianfang, ein process.exit am Ende der Datei überspringt sie nicht.
  writeFileSync(join(wurzel, 'tools/ende.mjs'), 'export const h = (a, b) => (a && b)\nprocess.exit(0)\n')
  writeFileSync(join(wurzel, 'tools/ende.test.mjs'), "import { h } from './ende.mjs'\nif (h(1, 0) !== 0) process.exit(1)\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'ende')
  const hart = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--test', 'node tools/ende.test.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Datei mit process.exit am Ende, vom Test geladen: nicht blind', !hart.stdout.includes('! ABBRUCH tools/ende.mjs'))
  // Bekannte Grenze: ein Test, der die Datei nur als Kindprozess startet und weder Exit noch Ausgabe prüft, bleibt blind (Meldung nennt es).
  writeFileSync(join(wurzel, 'tools/kind.test.mjs'), "import { spawnSync } from 'node:child_process'\nspawnSync(process.execPath, ['tools/ende.mjs'])\n")
  const kind = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--test', 'node tools/kind.test.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Kindprozess-Test ohne Exit-Prüfung: ABBRUCH mit Hinweis auf Exit und Ausgabe', kind.stdout.includes('! ABBRUCH tools/ende.mjs') && kind.stdout.includes('prüft Exit und Ausgabe nicht'))
  git('add', '-A')
  git('commit', '-q', '-m', 'kind')
  pruefe('blinde: nur Sonden-Namen, Dateiname ohne Zusatz', blinde([`x.mjs ${SONDE}`, 'x.mjs:1 && → ||']).join() === 'x.mjs')
  // Coverage-Vorfilter (29.11.2026): Zeile, die der Test ausführt, bekommt Mutanten; Zeile, die kein Test ausführt, nur „Ungetestet“
  writeFileSync(join(wurzel, 'tools/halb.mjs'), 'export function benutzt(a) {\n  return a > 1 ? 1 : 2\n}\n\nexport function unbenutzt(a) {\n  return a && 3\n}\n')
  writeFileSync(join(wurzel, 'tools/halb.test.mjs'), "import { benutzt } from './halb.mjs'\nif (benutzt(2) !== 1) process.exit(1)\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'halb')
  const halb = (...extra) => spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', ...extra], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  const mitCov = halb()
  pruefe('Coverage: Mutant auf ausgeführter Zeile läuft („> → >=“ überlebt, a = 2)', mitCov.stdout.includes('! Überlebt: tools/halb.mjs:2 > → >='))
  pruefe('Coverage: nie ausgeführte Zeile meldet „Ungetestet: Datei:Zeile“ und bekommt keinen Mutanten', mitCov.stdout.includes('! Ungetestet: tools/halb.mjs:6\n') && !mitCov.stdout.includes('Überlebt: tools/halb.mjs:6') && !mitCov.stdout.includes('Ungetestet: tools/halb.mjs:2\n'))
  pruefe('Coverage: Exit 0, Schlusszeile zählt die ungetestete Zeile und die nicht gefahrenen Mutanten', mitCov.status === 0 && mitCov.stdout.includes('diff-mutanten: 7 Mutanten, 3 überlebt, 0 unbrauchbar, 1 ungetestet (3 Mutanten nicht gefahren).'))
  const ohneCov = halb('--ohne-coverage')
  pruefe('--ohne-coverage: alter Weg, Mutant auf der nie ausgeführten Zeile läuft und überlebt, keine „Ungetestet“-Zeile', ohneCov.stdout.includes('! Überlebt: tools/halb.mjs:6 && → ||') && !ohneCov.stdout.includes('Ungetestet') && ohneCov.status === 0)
  const nChar = (s) => Number(/diff-mutanten: (\d+) Mutanten,/.exec(s)[1])
  pruefe('Coverage: weniger Mutanten gefahren als im alten Weg, Überlebende der ausgeführten Zeile bleiben', nChar(mitCov.stdout) < nChar(ohneCov.stdout) && mitCov.stdout.includes('Überlebt: tools/halb.mjs:2 > → >=') && ohneCov.stdout.includes('Überlebt: tools/halb.mjs:2 > → >='))
  const listeCov = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', '--liste'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  const namenCov = JSON.parse(listeCov.stdout).map((m) => m.name)
  pruefe('--liste filtert mit: Mutanten der nie ausgeführten Zeile fehlen, die der ausgeführten Zeile bleiben, stdout bleibt reines JSON', !namenCov.some((n) => n.startsWith('tools/halb.mjs:6 ')) && namenCov.some((n) => n.startsWith('tools/halb.mjs:2 ')))
  pruefe('--liste meldet die ungetestete Zeile auf stderr und zählt die entfallenen Mutanten', listeCov.stderr.includes('  ! Ungetestet: tools/halb.mjs:6\n') && listeCov.stderr.includes('diff-mutanten: Liste ohne 3 Mutanten auf 1 ungetesteten Zeilen.') && listeCov.status === 0)
  const listeAlt = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', '--liste', '--ohne-coverage'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('--liste --ohne-coverage: ungefiltert, auf stderr nur die Basiszeile (N-189)', JSON.parse(listeAlt.stdout).some((m) => m.name.startsWith('tools/halb.mjs:6 ')) && listeAlt.stderr === 'diff-mutanten: Basis HEAD~1 (--basis)\n')
  // Dateigruppe (Q9e): Zeile 6 und 10 führt nur der Prozesstest halb2-lauf.test.mjs aus, Zeile 14 und 18 kein Test
  writeFileSync(join(wurzel, 'tools/halb2.mjs'), ['benutzt', 'gruppe', 'gruppe2', 'nie', 'nie2'].map((n, i) => `export function ${n}(a) {\n  return a > 5 ? 1 : 2\n}\n${i < 4 ? '\n' : ''}`).join(''))
  writeFileSync(join(wurzel, 'tools/halb2.test.mjs'), "import { benutzt } from './halb2.mjs'\nif (benutzt(9) !== 1) process.exit(1)\n")
  writeFileSync(join(wurzel, 'tools/halb2-lauf.test.mjs'), "import { gruppe, gruppe2 } from './halb2.mjs'\nif (gruppe(9) !== 1 || gruppe2(9) !== 1) process.exit(1)\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'gruppe')
  const gruppeAus = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  const deckt = (zeile) => `  . Gedeckt nur vom Gruppentest: tools/halb2.mjs:${zeile} <- node tools/halb2-lauf.test.mjs\n`
  pruefe('Gruppe: Zeile 6 und 10 gelten dank Prozesstest als getestet und nennen ihn', gruppeAus.stdout.includes(deckt(6)) && gruppeAus.stdout.includes(deckt(10)) && !gruppeAus.stdout.includes('Ungetestet: tools/halb2.mjs:6\n') && !gruppeAus.stdout.includes('Ungetestet: tools/halb2.mjs:10\n'))
  pruefe('Gruppe: Zeile 14 und 18 (kein Test) bleiben ungetestet, Zeile 2 (Namenstest) wird nicht als Gruppendeckung genannt', gruppeAus.stdout.includes('! Ungetestet: tools/halb2.mjs:14\n') && gruppeAus.stdout.includes('! Ungetestet: tools/halb2.mjs:18\n') && !gruppeAus.stdout.includes('Gedeckt nur vom Gruppentest: tools/halb2.mjs:2 ') && !gruppeAus.stdout.includes('halb2.mjs:14 <-'))
  const gruppeListe = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', '--liste'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Gruppe: --liste nennt die Deckung auf stderr, stdout bleibt JSON mit Mutanten auf Zeile 6 und 10, nicht 14', gruppeListe.stderr.includes(deckt(6)) && gruppeListe.stderr.includes(deckt(10)) && JSON.parse(gruppeListe.stdout).some((m) => m.name.startsWith('tools/halb2.mjs:10 ')) && !JSON.parse(gruppeListe.stdout).some((m) => m.name.startsWith('tools/halb2.mjs:14 ')))
  pruefe('Gruppe: der Mutant der Zeile 6 fährt gegen den Namenstest und den Prozesstest', JSON.parse(gruppeListe.stdout).find((m) => m.name.startsWith('tools/halb2.mjs:6 ')).tests.join() === 'node tools/halb2.test.mjs,node tools/halb2-lauf.test.mjs')
  // Die Fixture wieder entfernen: spätere Fälle zählen Mutanten und Ungetestete des Gesamtdiffs gegen origin/main.
  git('rm', '-q', 'tools/halb2.mjs', 'tools/halb2.test.mjs', 'tools/halb2-lauf.test.mjs')
  git('commit', '-q', '-m', 'gruppe weg')
  // Nur nie ausgeführte Zeilen: kein Läuferlauf, eigene Meldung; Diff ohne Code: die alte Meldung
  writeFileSync(join(wurzel, 'tools/tot.mjs'), 'export function tot(a) {\n  return a && 3\n}\n')
  writeFileSync(join(wurzel, 'tools/tot.test.mjs'), "import './tot.mjs'\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'tot')
  const tot2 = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Nur nie ausgeführte Zeilen: „Ungetestet“, Meldung „keine Mutanten auf ausgeführten Zeilen“, Exit 0, kein Läufer', tot2.stdout.includes('! Ungetestet: tools/tot.mjs:2\n') && /diff-mutanten: keine Mutanten auf ausgeführten Zeilen, 1 ungetestet \(\d+ Mutanten nicht gefahren\)\./.test(tot2.stdout) && !tot2.stdout.includes('überlebt') && tot2.status === 0)
  writeFileSync(join(wurzel, 'doku.md'), 'x\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'doku')
  const doku = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Diff ohne Code-Zeilen: „keine fahrbaren Mutanten“', doku.stdout.includes('diff-mutanten: keine fahrbaren Mutanten (Diff ohne Code-Zeilen oder ohne Test).') && doku.status === 0)
  // Bestandslauf als einziger Namenstest (N-24): Hinweiszeile im Lauf und auf stderr von --liste; mit Fixture-Test kein Hinweis, der Fixture-Test als tests
  mkdirSync(join(wurzel, 'pipeline/lib'), { recursive: true })
  writeFileSync(join(wurzel, 'pipeline/lib/bst-bestand.ts'), 'export const f = (a: number): number => (a > 1 ? 1 : 2)\n')
  writeFileSync(join(wurzel, 'pipeline/check-bst-bestand.ts'), "import { f } from './lib/bst-bestand.ts'\nif (f(0) !== 2) process.exit(1)\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'bestand')
  const hinweisZeile = '  ! Nur Bestandslauf für pipeline/lib/bst-bestand.ts: Bestandslauf fängt keine Mutanten – Fixture-Test nötig (--test angeben).\n'
  const bstLauf = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Nur Bestandslauf: Hinweiszeile im Lauf, kein Mutant gefahren', bstLauf.stdout.includes(hinweisZeile) && bstLauf.stdout.includes('keine fahrbaren Mutanten') && bstLauf.status === 0)
  const bstListe = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', '--liste'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Nur Bestandslauf: --liste meldet den Hinweis auf stderr, stdout bleibt JSON ohne Bestandslauf als tests', bstListe.stderr.includes(hinweisZeile) && Array.isArray(JSON.parse(bstListe.stdout)) && !bstListe.stdout.includes('check-bst-bestand'))
  writeFileSync(join(wurzel, 'pipeline/check-bst.ts'), "import { f } from './lib/bst-bestand.ts'\nif (f(0) !== 2 || f(5) !== 1) process.exit(1)\n")
  git('add', '-A')
  git('commit', '-q', '-m', 'fixture')
  writeFileSync(join(wurzel, 'pipeline/lib/bst-bestand.ts'), 'export const f = (a: number): number => (a > 2 ? 1 : 2)\n')
  git('commit', '-q', '-am', 'bestand geaendert')
  const bstFix = spawnSync(process.execPath, ['tools/diff-mutanten.mjs', '--basis', 'HEAD~1', '--liste'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  const bstTests = JSON.parse(bstFix.stdout).flatMap((m) => m.tests ?? [])
  pruefe('Bestandslauf + Fixture-Test: kein Hinweis, alle Mutanten tragen den Fixture-Test', !bstFix.stderr.includes('Nur Bestandslauf') && bstTests.length > 0 && bstTests.every((t) => t === `${TSX} pipeline/check-bst.ts`))
  git('rm', '-q', '-r', 'pipeline')
  git('commit', '-q', '-m', 'bestand weg')
  // Grundlauf rot: Läuferfehler wird ausgegeben
  writeFileSync(join(wurzel, 'tools/lib.test.mjs'), 'process.exit(1)\n')
  git('commit', '-q', '-am', 'rot')
  const rot = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Grundlauf rot: Läuferausgabe erscheint auf stderr', rot.stderr.includes('Grundlauf ohne Mutation ist rot'))
  pruefe('Grundlauf rot: Exit 2, Fehlzeile mit Exit-Status, keine Bilanzzeile', rot.status === 2 && rot.stderr.includes('Läufer ohne Ergebnis (Exit 2), nichts bewertet') && !rot.stdout.includes('überlebt'))
  // Läufer stirbt durch Signal (Zeitüberschreitung, Speicher): status null, ebenfalls keine Bilanz
  // Der Coverage-Vorfilter importiert `laufTest` aus dem Läufer: die Ersatz-Läufer behalten ihn über eine Kopie des echten.
  copyFileSync(join(fileURLToPath(new URL('.', import.meta.url)), 'mutationslaeufer.mjs'), join(wurzel, 'tools/mutationslaeufer-echt.mjs'))
  git('add', '-A')
  git('commit', '-q', '-m', 'laeufer-echt')
  const ERSATZ_KOPF = "export { laufTest } from './mutationslaeufer-echt.mjs'\nif (process.argv[1].endsWith('mutationslaeufer.mjs')) {\n"
  writeFileSync(join(wurzel, 'tools/mutationslaeufer.mjs'), `${ERSATZ_KOPF}process.kill(process.pid, 'SIGKILL')\n}\n`)
  const tot = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  // Windows kennt keine Signale: Der Prozess endet mit 1, nicht zu unterscheiden von „Mutant überlebt“. Die CI (Linux) prüft den Fall.
  if (process.platform === 'win32') console.log('  – Läufer durch Signal beendet: unter Windows nicht prüfbar')
  else pruefe('Läufer durch Signal beendet: Exit 2, Signal in der Fehlzeile, keine Bilanzzeile', tot.status === 2 && tot.stderr.includes('Läufer ohne Ergebnis (Exit SIGKILL)') && !tot.stdout.includes('überlebt'))
  git('checkout', '--', 'tools/mutationslaeufer.mjs')
  // Läufer meldet unbrauchbare Mutanten (Ersatz-Läufer): eigene Zeile und Zahl in der Schlusszeile, nie als „gefangen“ gezählt
  writeFileSync(join(wurzel, 'tools/mutationslaeufer.mjs'), `${ERSATZ_KOPF}console.log(${JSON.stringify(LAEUFER)})\n}\n`)
  const kaputt = spawnSync(process.execPath, ['tools/diff-mutanten.mjs'], { cwd: wurzel, encoding: 'utf8', timeout: 120_000 })
  pruefe('Unbrauchbare: eigene Zeile je Mutant', kaputt.stdout.includes('! Unbrauchbar (nie getestet): mehrdeutig b:1 && → ||') && kaputt.stdout.includes('! Unbrauchbar (nie getestet): nicht gefunden d:3'))
  pruefe('Unbrauchbare: Schlusszeile nennt Überlebende und Unbrauchbare', /1 überlebt, 3 unbrauchbar, 2 ungetestet \(\d+ Mutanten nicht gefahren\)\./.test(kaputt.stdout))
  git('checkout', '--', 'tools/mutationslaeufer.mjs')
  pruefe('Quelldatei nach dem Lauf unverändert (keine .mutlauf-orig)', git('status', '--short').trim() === '?? node_modules' || git('status', '--short').trim() === '')
} finally {
  unlinkSync(join(wurzel, 'node_modules')) // erst die Verknüpfung lösen, nie ins node_modules des Repos greifen
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`\n${fehler.length} Fehler`)
  process.exit(1)
}
console.log('diff-mutanten.test: alle Fälle grün')
