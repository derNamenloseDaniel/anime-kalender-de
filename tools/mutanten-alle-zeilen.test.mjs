/** Tests für tools/mutanten-alle-zeilen.mjs: Testsuche, Läuferliste über alle Zeilen, Zusammenfassung, Läuferaufruf (Attrappe) und ein Prozesstest. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { alleFahren, argWert, ausgabeZeilen, importeure, istTestDatei, kandidaten, laeuferFahren, listeAllerZeilen, mutantenZeile, nachTestsatz, testBefehl, testsWaehlen, zusammenfassen } from './mutanten-alle-zeilen.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

// testBefehl: je Endung ein Fall, fertige Befehle bleiben unverändert.
pruefe('testBefehl: .mjs → node', testBefehl('tools/a.test.mjs') === 'node tools/a.test.mjs')
pruefe('testBefehl: .cjs → node', testBefehl(' tools/a.test.cjs ') === 'node tools/a.test.cjs')
pruefe('testBefehl: .ts → tsx', testBefehl('pipeline/check-a.ts') === 'node node_modules/tsx/dist/cli.mjs pipeline/check-a.ts')
pruefe('testBefehl: Befehl mit Leerzeichen bleibt', testBefehl('npx tsx pipeline/check-a.ts') === 'npx tsx pipeline/check-a.ts')
pruefe('testBefehl: node-Befehl mit Argument bleibt', testBefehl('node tools/a.test.mjs --x') === 'node tools/a.test.mjs --x')

// importeure: nur Tests, die genau diese Datei laden; sortiert in Byte-Reihenfolge.
const testKandidaten = [
  { pfad: 'tools/z.test.mjs', text: "import { f } from './foo.ts'" },
  { pfad: 'tools/b.test.mjs', text: "import { f } from './foo'" },
  { pfad: 'tools/c.test.mjs', text: "import { f } from './foo-bar.ts'" },
  { pfad: 'tools/d.test.mjs', text: "import { f } from './xfoo.ts'" },
  { pfad: 'tools/a.test.mjs', text: 'import { f } from "./foo.mjs"' },
]
const imp = importeure('foo', testKandidaten)
pruefe('importeure: Treffer ohne und mit Endung, sortiert', JSON.stringify(imp) === JSON.stringify(['tools/a.test.mjs', 'tools/b.test.mjs', 'tools/z.test.mjs']))
pruefe('importeure: foo-bar und xfoo zählen nicht', !imp.includes('tools/c.test.mjs') && !imp.includes('tools/d.test.mjs'))
pruefe('importeure: Punkt im Namen ist kein Platzhalter', importeure('f.o', [{ pfad: 'x', text: "from './fxo'" }]).length === 0)
pruefe('importeure: Punkt im Namen trifft den Punkt, Klammer und Stern ebenso', importeure('f.o', [{ pfad: 'x', text: "from './f.o'" }]).length === 1 && importeure('a(b)*', [{ pfad: 'y', text: "from './a(b)*.ts'" }]).length === 1)
pruefe('importeure: ohne Kandidaten leer', importeure('foo', []).length === 0)

// istTestDatei: Tests und Fixture-Prüfungen ja, Bestandsläufe und Quelltext nein.
pruefe('istTestDatei: *.test.mjs/cjs/ts/tsx und check-*.ts', ['a.test.mjs', 'a.test.cjs', 'a.test.ts', 'a.test.tsx', 'check-a.ts'].every(istTestDatei))
pruefe('istTestDatei: Bestandsläufe, Quelltext und check-*.mjs nicht', !['check-a-bestand.ts', 'check-a-bestand-lauf.ts', 'a.mjs', 'a.ts', 'check-a.mjs', 'xcheck-a.ts.bak'].some(istTestDatei) && !istTestDatei('a.test.mjs.bak'))

// argWert: Wert hinter dem Flag, sonst null.
pruefe('argWert: Wert hinter dem Flag, am Ende undefined, ohne Flag null', argWert(['a', '--x', '5'], '--x') === '5' && argWert(['a', '--x'], '--x') === undefined && argWert(['a'], '--x') === null && argWert(['--x', '1', '--y', '2'], '--y') === '2')
pruefe('importeure: ohne Treffer leer', importeure('nix', testKandidaten).length === 0)

// testsWaehlen: Reihenfolge Vorgabe → Namenstest → Importeure → keine.
const nie = () => {
  throw new Error('Importeure dürfen hier nicht gesucht werden')
}
const w1 = testsWaehlen(['tools/v.test.mjs', 'x --y'], { tests: ['node n'] }, nie)
pruefe('testsWaehlen: Vorgabe gewinnt, Pfad wird Befehl', w1.herkunft === '--tests' && w1.tests[0] === 'node tools/v.test.mjs' && w1.tests[1] === 'x --y')
const w2 = testsWaehlen([], { tests: ['node n1', 'node n2'] }, nie)
pruefe('testsWaehlen: Namens- und Gruppentest vor Importeuren', w2.herkunft === 'Namens- und Gruppentest' && w2.tests.length === 2)
const w3 = testsWaehlen([], { tests: null }, () => ['tools/i1.test.mjs', 'pipeline/check-i2.ts'])
pruefe('testsWaehlen: Importeure als Ersatz, in Befehle gewandelt', w3.herkunft === 'Importeure' && w3.tests[0] === 'node tools/i1.test.mjs' && w3.tests[1].endsWith('pipeline/check-i2.ts'))
const w4 = testsWaehlen([], { tests: null }, () => [])
pruefe('testsWaehlen: nichts gefunden → null', w4.tests === null && w4.herkunft === 'keine')
pruefe('testsWaehlen: leere Vorgabe zählt nicht', testsWaehlen([], { tests: ['n'] }, nie).tests[0] === 'n')

// listeAllerZeilen: jede Zeile bekommt Mutanten, nicht nur eine.
const quelle = 'export const a = (x) => x > 1 ? 1 : 2\nconst leer = 0\nexport const b = (x, y) => x === y\n'
const liste = listeAllerZeilen('q.mjs', quelle, ['node q.test.mjs'])
pruefe('listeAllerZeilen: Kontrolle zuerst, unmutiert, mit tests', liste[0].aenderungen.length === 0 && liste[0].tests[0] === 'node q.test.mjs' && liste[0].name.startsWith('Kontrolle'))
const zeilenNr = new Set(liste.slice(1).map((m) => m.aenderungen[0].zeile))
pruefe('listeAllerZeilen: Mutanten auf Zeile 1 und Zeile 3', zeilenNr.has(1) && zeilenNr.has(3))
pruefe('listeAllerZeilen: jeder Mutant trägt tests und Datei:Zeile im Namen', liste.slice(1).every((m) => m.tests[0] === 'node q.test.mjs' && m.name.startsWith(`q.mjs:${m.aenderungen[0].zeile} `)))
pruefe('listeAllerZeilen: mehrere Mutanten (Vergleich und ?:)', liste.some((m) => m.name.includes('> →') || m.name.includes('Grenze')) && liste.some((m) => m.name.includes('?:')))
pruefe('listeAllerZeilen: Datei ohne Mutanten liefert nur die Kontrolle', listeAllerZeilen('q.mjs', 'const a = 1', ['t']).length >= 1 && listeAllerZeilen('q.mjs', '// nur Text\n', ['t']).length === 1)
const ohneNl = listeAllerZeilen('q.mjs', 'const a = 1\nexport const b = (x, y) => x === y', ['t'])
pruefe('listeAllerZeilen: auch die letzte Zeile ohne Zeilenumbruch bekommt Mutanten', ohneNl.some((m) => m.aenderungen[0]?.zeile === 2) && !ohneNl.some((m) => m.aenderungen[0]?.zeile === 3))
pruefe('mutantenZeile: Name und Anker', mutantenZeile(liste[1]).includes(liste[1].name) && mutantenZeile(liste[1]).includes(`[Anker: ${liste[1].aenderungen[0].suche.slice(0, 10)}`))
pruefe('mutantenZeile: langer Anker auf 60 Zeichen gekürzt', mutantenZeile({ name: 'n', aenderungen: [{ suche: 'x'.repeat(100) }] }).length < 100)

// zusammenfassen: Kontrolle und Sonde zählen nicht als Mutant.
const eintraege = [
  { name: 'Kontrolle (unmutiert)', zeile: null, kontrolle: true, ergebnis: 'GRÜN' },
  { name: 'a.mjs:1 x', zeile: 1, ergebnis: 'rot' },
  { name: 'a.mjs:2 y', zeile: 2, ergebnis: 'rot' },
  { name: 'a.mjs:3 z', zeile: 3, ergebnis: 'GRÜN' },
  { name: 'a.mjs:4 w', zeile: 4, ergebnis: 'GRÜN' },
  { name: 'a.mjs:5 g', zeile: 5, ergebnis: 'GRÜN', gleichwertig: 'gleichwertig, weil nur Text' },
  { name: 'a.mjs:6 u', zeile: 6, ergebnis: 'ungeprüft' },
  { name: 'a.mjs:7 n', zeile: 7, ergebnis: 'nicht gefunden' },
  { name: 'a.mjs:8 m', zeile: 8, ergebnis: 'mehrdeutig' },
  { name: 'a.mjs Sonde (Test lädt Datei)', zeile: 1, ergebnis: 'rot' },
]
const z = zusammenfassen(eintraege)
pruefe('zusammenfassen: Gesamtzahl ohne Kontrolle und Sonde', z.gesamt === 8)
pruefe('zusammenfassen: Überlebende ohne gleichwertige, mit Name und Zeile', z.ueberlebende.length === 2 && z.ueberlebende[0].name === 'a.mjs:3 z' && z.ueberlebende[1].zeile === 4)
pruefe('zusammenfassen: gleichwertig, ungeprüft, unbrauchbar getrennt', z.gleichwertig === 1 && z.ungeprueft === 1 && z.unbrauchbar === 2)
pruefe('zusammenfassen: grüne Sonde macht die Datei blind', zusammenfassen([...eintraege, { name: 'b.mjs Sonde (Test lädt Datei)', zeile: 1, ergebnis: 'GRÜN' }]).blind[0] === 'b.mjs')
pruefe('zusammenfassen: rote Sonde: nicht blind', z.blind.length === 0)
pruefe('zusammenfassen: leere Läuferausgabe', zusammenfassen([]).gesamt === 0 && zusammenfassen([]).ueberlebende.length === 0)
const zeilen = ausgabeZeilen(z)
pruefe('ausgabeZeilen: erste Zeile „Überlebende: n von m“', zeilen[0] === 'Überlebende: 2 von 8')
pruefe('ausgabeZeilen: je Überlebendem eine Zeile mit Datei:Zeile und Mutation', zeilen[1] === '  a.mjs:3 z' && zeilen[2] === '  a.mjs:4 w')
pruefe('ausgabeZeilen: Zusatzzeilen für gleichwertig, unbrauchbar, ungeprüft', zeilen.some((s) => s.startsWith('gleichwertig')) && zeilen.some((s) => s.startsWith('unbrauchbar')) && zeilen.some((s) => s.startsWith('ungeprüft')))
pruefe('ausgabeZeilen: ohne Überlebende nur die Zählzeile', ausgabeZeilen(zusammenfassen([{ name: 'a:1 x', zeile: 1, ergebnis: 'rot' }])).join('|') === 'Überlebende: 0 von 1')
pruefe('ausgabeZeilen: blinde Datei meldet ABBRUCH', ausgabeZeilen({ ...z, blind: ['c.mjs'] }).some((s) => s.startsWith('ABBRUCH c.mjs')))

// nachTestsatz: gleiche tests zusammen, Reihenfolge des ersten Auftretens.
const gr = nachTestsatz([{ tests: ['a'] }, { tests: ['b'] }, { tests: ['a'] }, { tests: ['a', 'b'] }])
pruefe('nachTestsatz: drei Gruppen, a-Gruppe hat zwei Mutanten', gr.length === 3 && gr[0].length === 2 && gr[1].length === 1 && gr[2].length === 1)
pruefe('nachTestsatz: leere Liste → keine Gruppe', nachTestsatz([]).length === 0)

// laeuferFahren mit Attrappe: Aufruf, Frist, Exit-Abbildung.
const ordner = mkdtempSync(join(tmpdir(), 'mutanten-alle-test-'))
try {
  const jsonPfad = join(ordner, 'e.json')
  let gesehen = null
  const attrappe = (cmd, args, opt) => {
    gesehen = { args, opt }
    writeFileSync(jsonPfad, JSON.stringify([{ name: 'a.mjs:1 x', zeile: 1, ergebnis: 'GRÜN' }]))
    return { status: 1, stdout: 'aus', stderr: '' }
  }
  const r = laeuferFahren('liste.json', jsonPfad, 12.5, attrappe)
  const i = gesehen.args.indexOf('--timeout')
  pruefe('laeuferFahren: ruft den Läufer mit Liste, --timeout 20 und --json', gesehen.args[0].endsWith('mutationslaeufer.mjs') && gesehen.args[1] === 'liste.json' && gesehen.args[i + 1] === '20' && gesehen.args[gesehen.args.indexOf('--json') + 1] === jsonPfad)
  pruefe('laeuferFahren: Frist in Millisekunden, SIGTERM (Läufer spielt zurück)', gesehen.opt.timeout === 12500 && gesehen.opt.killSignal === 'SIGTERM')
  pruefe('laeuferFahren: liest Einträge, Exit 1 bleibt 1', r.eintraege.length === 1 && r.exit === 1 && r.ausgabe === 'aus')
  const abbruch = laeuferFahren('l', join(ordner, 'gibt-es-nicht.json'), 0.2, () => ({ status: null, signal: 'SIGTERM', stdout: null, stderr: null }))
  let kleinste = null
  laeuferFahren('l', join(ordner, 'x.json'), 0.0001, (c, a, o) => ((kleinste = o.timeout), { status: 0 }))
  let abgerundet = null
  laeuferFahren('l', join(ordner, 'x.json'), 1.0019, (c, a, o) => ((abgerundet = o.timeout), { status: 0 }))
  pruefe('laeuferFahren: 0,0001 s → 1 ms; 1,0019 s → 1001 ms', kleinste === 1 && abgerundet === 1001)
  pruefe('laeuferFahren: Signal ohne Datei → Exit 130, keine Einträge, Mindestfrist 1 ms', abbruch.exit === 130 && abbruch.eintraege.length === 0)
  pruefe('laeuferFahren: Start gescheitert → Exit 2', laeuferFahren('l', join(ordner, 'x.json'), 5, () => ({ status: null, error: new Error('e') })).exit === 2)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

// alleFahren mit Attrappe: Gruppen nacheinander, Restfrist geteilt, Frist- und Läuferfehler, Aufräumen.
const gA = (n) => ({ name: `a.mjs:${n} x`, aenderungen: [{ datei: 'a.mjs', zeile: n }], tests: ['A'] })
const gB = { name: 'a.mjs:9 y', aenderungen: [{ datei: 'a.mjs', zeile: 9 }], tests: ['B'] }
const zwei = [gA(1), gB, gA(2)]
{
  let zeit = 0
  const aufrufe = []
  const fahre = (pfad, json, rest) => {
    aufrufe.push({ pfad, json, rest, inhalt: JSON.parse(readFileSync(pfad, 'utf8')).length })
    zeit += 40_000
    return { eintraege: [{ name: `e${aufrufe.length}` }], exit: 1, ausgabe: '' }
  }
  const r = alleFahren(zwei, 100, () => zeit, fahre)
  pruefe('alleFahren: zwei Testsätze nacheinander, Einträge in Reihenfolge, kein Fehler', aufrufe.length === 2 && r.fehler === null && r.eintraege.map((e) => e.name).join() === 'e1,e2')
  pruefe('alleFahren: Gruppen mit zwei und einem Mutanten, Dateinamen nummeriert', aufrufe[0].inhalt === 2 && aufrufe[1].inhalt === 1 && aufrufe[0].pfad.endsWith('liste-1.json') && aufrufe[1].pfad.endsWith('liste-2.json') && aufrufe[1].json.endsWith('ergebnis-2.json'))
  pruefe('alleFahren: die Restfrist schrumpft (100 s, dann 60 s)', aufrufe[0].rest === 100 && aufrufe[1].rest === 60)
  pruefe('alleFahren: Arbeitsordner danach gelöscht', !existsSync(join(aufrufe[0].pfad, '..')))
}
{
  let zeit = 0
  let n = 0
  const r = alleFahren(zwei, 50, () => zeit, () => ((zeit += 60_000), { eintraege: [{ name: 'e' }], exit: 0, ausgabe: ((n += 1), '') }))
  pruefe('alleFahren: Frist vor Lauf 2 abgelaufen → Fehler, Lauf 1 bleibt', r.fehler === 'Frist abgelaufen vor Lauf 2' && n === 1 && r.eintraege.length === 1)
}
{
  let n = 0
  const r = alleFahren(zwei, 0, () => 5, () => ((n += 1), { eintraege: [], exit: 0, ausgabe: '' }))
  pruefe('alleFahren: Frist 0 (Rest genau 0) → vor Lauf 1 abgebrochen, nichts gefahren', r.fehler === 'Frist abgelaufen vor Lauf 1' && n === 0 && r.eintraege.length === 0)
}
{
  let n = 0
  alleFahren(zwei, 0.5, () => 0, () => ((n += 1), { eintraege: [], exit: 0, ausgabe: '' }))
  pruefe('alleFahren: Rest von 0,5 s reicht noch für beide Läufe', n === 2)
}
{
  let n = 0
  const lang = `${'a'.repeat(2000)}ENDE`
  const r = alleFahren(zwei, 100, () => 0, () => ((n += 1), { eintraege: [{ name: 'x' }], exit: 130, ausgabe: lang }))
  pruefe('alleFahren: Exit über 1 → Fehler mit Ausgabeende, Einträge bleiben, kein zweiter Lauf', n === 1 && r.fehler.startsWith('Läufer ohne Ergebnis (Exit 130)') && r.fehler.includes('ENDE') && r.fehler.length < 1700 && r.eintraege.length === 1)
  let m = 0
  const ok = alleFahren(zwei, 100, () => 0, () => ((m += 1), { eintraege: [], exit: 1, ausgabe: '' }))
  pruefe('alleFahren: Exit 1 (Überlebende) ist kein Fehler, beide Läufe', m === 2 && ok.fehler === null)
  pruefe('alleFahren: leere Liste → kein Lauf, kein Fehler', alleFahren([], 10, () => 0, () => { throw new Error('nie') }).fehler === null)
}

// kandidaten: Tests unter pipeline/ und tools/ einer Wurzel, ohne Bestandsläufe und Quelltext.
const kw = mkdtempSync(join(tmpdir(), 'mutanten-alle-kand-'))
try {
  mkdirSync(join(kw, 'tools'))
  writeFileSync(join(kw, 'tools', 'a.test.mjs'), 'TEXT-A')
  writeFileSync(join(kw, 'tools', 'b.mjs'), 'TEXT-B')
  const nurTools = kandidaten(kw)
  pruefe('kandidaten: nur tools/ vorhanden → ein Test mit Pfad und Text', nurTools.length === 1 && nurTools[0].pfad === 'tools/a.test.mjs' && nurTools[0].text === 'TEXT-A')
  mkdirSync(join(kw, 'pipeline'))
  writeFileSync(join(kw, 'pipeline', 'check-c.ts'), 'TEXT-C')
  writeFileSync(join(kw, 'pipeline', 'check-c-bestand.ts'), 'TEXT-D')
  const beide = kandidaten(kw)
  pruefe('kandidaten: pipeline/ zuerst, Bestandslauf und Quelltext fehlen', beide.map((k) => k.pfad).join() === 'pipeline/check-c.ts,tools/a.test.mjs' && beide[0].text === 'TEXT-C')
  pruefe('kandidaten: Wurzel ohne beide Ordner → leer', kandidaten(join(kw, 'tools')).length === 0)
} finally {
  rmSync(kw, { recursive: true, force: true })
}

// Prozesstest: echtes Werkzeug mit echtem Läufer in einem Wegwerf-Ordner (kein git, kein node_modules nötig).
const werkzeug = fileURLToPath(new URL('./mutanten-alle-zeilen.mjs', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'mutanten-alle-prozess-'))
const lauf = (...args) => spawnMitLimit(process.execPath, [werkzeug, 'q.mjs', ...args], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
try {
  writeFileSync(join(wurzel, 'q.mjs'), "export const wahl = (x) => (x > 1 ? 'gross' : 'klein')\n")
  writeFileSync(join(wurzel, 'stark.mjs'), "import { wahl } from './q.mjs'\nif (wahl(2) !== 'gross' || wahl(1) !== 'klein' || wahl(0) !== 'klein') process.exit(1)\n")
  writeFileSync(join(wurzel, 'schwach.mjs'), "import { wahl } from './q.mjs'\nwahl(2)\n")
  writeFileSync(join(wurzel, 'blind.mjs'), 'process.exit(0)\n')
  const trocken = lauf('--tests', 'stark.mjs')
  pruefe('Prozess: ohne --fahren Liste mit Zahl, Test und Datei:Zeile, Exit 0', trocken.status === 0 && /: \d+ Mutanten über 2 Zeilen; Tests \(--tests\): node stark\.mjs/.test(trocken.stdout) && trocken.stdout.includes('q.mjs:1 '))
  const aus = join(wurzel, 'liste.json')
  const mitAus = lauf('--tests', 'stark.mjs', '--aus', aus)
  pruefe('Prozess: --aus ohne Fehlermeldung, Exit 0', mitAus.status === 0 && mitAus.stderr === '')
  const geschrieben = JSON.parse(readFileSync(aus, 'utf8'))
  pruefe('Prozess: --aus schreibt Kontrolle, Mutanten und Sonde mit tests', geschrieben[0].name.startsWith('Kontrolle') && geschrieben.some((m) => m.name.endsWith('Sonde (Test lädt Datei)')) && geschrieben.every((m) => Array.isArray(m.tests)))
  const jsonAus = JSON.parse(lauf('--tests', 'stark.mjs', '--json').stdout)
  pruefe('Prozess: --json druckt die Liste', Array.isArray(jsonAus) && jsonAus[0].aenderungen.length === 0 && jsonAus.length > 3)
  const stark = lauf('--tests', 'stark.mjs', '--fahren')
  pruefe('Prozess: starker Test → „Überlebende: 0 von n“, Exit 0', stark.status === 0 && /^Überlebende: 0 von \d+\n$/.test(stark.stdout))
  const schwach = lauf('--tests', 'schwach.mjs', '--fahren')
  pruefe('Prozess: schwacher Test → Überlebende mit q.mjs:1 und Mutation, Exit 0', schwach.status === 0 && /^Überlebende: [1-9]\d* von \d+\n {2}q\.mjs:1 /.test(schwach.stdout))
  const blind = lauf('--tests', 'blind.mjs', '--fahren')
  pruefe('Prozess: Test lädt die Datei nicht → ABBRUCH, Exit 2', blind.status === 2 && blind.stdout.includes('ABBRUCH q.mjs'))
  const ohneTest = lauf()
  pruefe('Prozess: ohne Test → Hinweis auf --tests, Exit 2', ohneTest.status === 2 && ohneTest.stderr.includes('--tests angeben'))
  pruefe('Prozess: Quelltext bleibt unverändert', readFileSync(join(wurzel, 'q.mjs'), 'utf8') === "export const wahl = (x) => (x > 1 ? 'gross' : 'klein')\n")
  const frist = lauf('--tests', 'stark.mjs', '--fahren', '--frist', '0', '--json')
  const fristZ = JSON.parse(frist.stdout)
  pruefe('Prozess: Frist 0 → Meldung, nichts gefahren, alle Mutanten ungeprüft, Exit 2', frist.status === 2 && frist.stderr.includes('Frist abgelaufen vor Lauf 1') && fristZ.gesamt === 0 && fristZ.ungeprueft === jsonAus.length - 1)
  const fahrJson = JSON.parse(lauf('--tests', 'stark.mjs', '--fahren', '--frist', '600', '--json').stdout)
  pruefe('Prozess: --fahren --json druckt die Zusammenfassung', fahrJson.gesamt === jsonAus.length - 1 && fahrJson.ueberlebende.length === 0 && fahrJson.ungeprueft === 0 && Array.isArray(fahrJson.blind))
  const reihenfolge = spawnMitLimit(process.execPath, [werkzeug, '--tests', 'schwach.mjs,stark.mjs', 'q.mjs'], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
  pruefe('Prozess: Datei hinter den Flags, zwei Tests mit „ | “ verbunden', reihenfolge.status === 0 && reihenfolge.stdout.includes('node schwach.mjs | node stark.mjs'))
  const nurFlag = spawnMitLimit(process.execPath, [werkzeug, '--fahren', '--tests', 'stark.mjs', 'q.mjs', '--frist', '600'], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
  pruefe('Prozess: Flags vor und nach der Datei, Wert von --frist ist nicht die Datei', nurFlag.status === 0 && nurFlag.stdout.startsWith('Überlebende: 0 von'))
  const fehlt = spawnMitLimit(process.execPath, [werkzeug, 'gibt-es-nicht.mjs'], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
  pruefe('Prozess: fehlende Datei → Aufruf und Name auf stderr, Exit 2', fehlt.status === 2 && fehlt.stderr.includes('Aufruf: mutanten-alle-zeilen.mjs <datei>') && fehlt.stderr.includes('gibt-es-nicht.mjs') && fehlt.stdout === '')
  writeFileSync(join(wurzel, 'text.txt'), 'x')
  const keinCode = spawnMitLimit(process.execPath, [werkzeug, 'text.txt', '--tests', 'stark.mjs'], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
  pruefe('Prozess: Datei ohne Code-Endung → Exit 2', keinCode.status === 2 && keinCode.stderr.includes('kein Code'))
  const falsch = spawnMitLimit(process.execPath, [werkzeug, 'q.mjs', '--unbekannt'], { cwd: wurzel, encoding: 'utf8' }, { limitMs: 120_000 })
  pruefe('Prozess: unbekanntes Flag lehnt flagWache ab (nichts gefahren)', falsch.status !== 0 && !falsch.stdout.includes('Mutanten über') && `${falsch.stdout}${falsch.stderr}`.includes('mutanten-alle-zeilen.mjs [--tests'.slice(0, 22)))
  // Ohne --tests: Importeure als Ersatz, Namenstest hätte Vorrang.
  mkdirSync(join(wurzel, 'tools'))
  writeFileSync(join(wurzel, 'tools', 'zz.test.mjs'), "import { wahl } from '../q.mjs'\nif (wahl(2) !== 'gross' || wahl(1) !== 'klein') process.exit(1)\n")
  const importiert = lauf()
  pruefe('Prozess: ohne --tests Importeure als Ersatz, Befehl benannt', importiert.status === 0 && importiert.stdout.includes('Tests (Importeure): node tools/zz.test.mjs'))
  writeFileSync(join(wurzel, 'tools', 'q.test.mjs'), "import { wahl } from '../q.mjs'\nwahl(1)\n")
  const namens = lauf()
  pruefe('Prozess: Namenstest geht den Importeuren vor', namens.stdout.includes('Tests (Namens- und Gruppentest): node tools/q.test.mjs') && !namens.stdout.includes('zz.test'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`\n${fehler.length} Fehler`)
  process.exit(1)
}
console.log('mutanten-alle-zeilen.test: alle Fälle grün')
