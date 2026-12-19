/**
 * Tests für tools/fester-exit-pruefen.mjs (Ratsche „fester Exit-Zeitgeber“, N-631, 19.12.2026). Basisbeleg gegen zug: das Werkzeug gibt es dort nicht, der Test ist dort rot (Modul fehlt).
 * Kulisse mit mindestens zwei Fällen je Rolle: fester Exit-Zeitgeber direkt, über Hilfsfunktion (Name, verschachtelt, Hülle), harmloser Zeitgeber ohne Ende, Ende ohne Zeitgeber,
 * dazu Wachhund (Exit mit Zahl ≥ 1) und dynamische Wartezeit. Dann die Ratsche in einem Wegwerf-Repo (neu = rot, mehr = rot, weniger = grün mit Hinweis) und gegen den echten Bestand.
 * Optionales Argument: Basis-Ref (`node tools/fester-exit-pruefen.test.mjs origin/zug`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisZeile, git } from './ratsche-basis.mjs'
import { GRENZE_PFAD, bestand, findeFesteExits, fundeJeDatei, gesenkteGrenze, main, nachziehHinweise, pruefDateien, ratscheRot, stummJeDatei } from './fester-exit-pruefen.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const suche = (text, datei = 'k.cjs') => findeFesteExits(text, datei)
const stumm = (text, datei) => suche(text, datei).filter((f) => f.art === 'stumm')
const kurz = (funde) => funde.map((f) => `${f.zeile}:${f.art}:${f.warte}:${f.weg}`).join(' ')

// Rolle 1: fester Exit-Zeitgeber direkt (vier Fälle).
const eins = suche("setTimeout(() => {\n  if (fehler.length) process.exit(1)\n  process.exit(0)\n}, 2600)\n")
pruefe('direkt: setTimeout mit Exit 1 und Exit 0 (der Fall von PR 7356) = stumm, 2600 ms, Zeile 1', kurz(eins) === '1:stumm:2600:direkt')
pruefe('direkt: process.exit() ohne Zahl in function-Rückruf = stumm', kurz(suche('setTimeout(function () { process.exit() }, 1500)')) === '1:stumm:1500:direkt')
pruefe('direkt: setInterval mit Exit 0 = stumm', kurz(suche('setInterval(() => { process.exit(0) }, 500)')) === '1:stumm:500:direkt')
pruefe('direkt: Wartezeit aus Konstante und Rechnung (zwei Schreibweisen) wird gelesen', kurz(suche('const ENDE = 2 * 1_000\nsetTimeout(() => process.exit(0), ENDE)\nsetTimeout(() => process.exit(0), (3 + 1) * 500)')) === '2:stumm:2000:direkt 3:stumm:2000:direkt')
pruefe('direkt: globalThis.setTimeout und process.kill(process.pid) zählen (zwei Fälle)', kurz(suche("globalThis.setTimeout(() => process.exit(0), 900)\nsetTimeout(() => { process.kill(process.pid, 'SIGTERM') }, 700)")) === '1:stumm:900:direkt 2:stumm:700:direkt')

// Rolle 2: über Hilfsfunktion (vier Fälle).
pruefe('Hilfsfunktion: setTimeout(ende, 3000) mit function ende = stumm, Weg hilfe', kurz(suche('function ende() { process.exit(0) }\nsetTimeout(ende, 3000)')) === '2:stumm:3000:hilfe')
pruefe('Hilfsfunktion: Pfeil in setTimeout ruft verschachtelt (fertig → ende) = stumm', kurz(suche('const ende = () => process.exit(0)\nconst fertig = () => ende()\nsetTimeout(() => fertig(), 1200)')) === '3:stumm:1200:hilfe')
pruefe('Hilfsfunktion: Hülle mit Parameter als Wartezeit zählt am Aufruf, nicht im Zeitgeber der Hülle (zwei Aufrufe)', kurz(suche('function beendeNach(ms) { setTimeout(() => process.exit(0), ms) }\nbeendeNach(2000)\nbeendeNach(4000)')) === '2:stumm:2000:huelle 3:stumm:4000:huelle')
pruefe('Hilfsfunktion: Kreis (a ruft b ruft a) bricht ab und findet das Ende trotzdem', kurz(suche('function a() { b() }\nfunction b() { a(); process.exit(0) }\nsetTimeout(a, 800)')) === '3:stumm:800:hilfe')

// Rolle 3: harmloser Zeitgeber ohne Ende (vier Fälle).
pruefe('harmlos: leerer Rückruf', suche('setTimeout(() => {}, 500)').length === 0)
pruefe('harmlos: Rückruf mit Ausgabe', suche("setTimeout(() => console.log('x'), 100)").length === 0)
pruefe('harmlos: Hilfsfunktion ohne Ende', suche('function fertig() { ergebnis = 1 }\nsetTimeout(fertig, 10)').length === 0)
pruefe('harmlos: Warten auf Promise, danach Ende außerhalb des Zeitgebers', suche('await new Promise((r) => setTimeout(r, 2600))\nprocess.exit(0)').length === 0)

// Rolle 4: Ende ohne Zeitgeber (vier Fälle).
pruefe('Ende ohne Zeitgeber: process.exit am Schluss', suche('if (fehler.length) process.exit(1)\nprocess.exit(0)').length === 0)
pruefe('Ende ohne Zeitgeber: Funktion mit Exit, nie vom Zeitgeber gerufen', suche('function ende() { process.exit(0) }\nende()\nsetTimeout(() => {}, 5)').length === 0)
pruefe('Ende ohne Zeitgeber: Exit in einem Ereignis (kein Zeitgeber)', suche("kind.on('exit', () => process.exit(0))").length === 0)
pruefe('Ende ohne Zeitgeber: Zeitgeber im Text einer Zeichenkette (Kindskript) zählt nicht', suche("const s = 'setTimeout(() => process.exit(0), 100)'\nconsole.log(s)").length === 0)

// Wachhund und dynamische Wartezeit: kein stummer Fund.
pruefe('Wachhund: Exit mit fester Zahl ≥ 1 = nur Information, nicht stumm (zwei Fälle)', kurz(suche('setTimeout(() => process.exit(1), 60000)\nsetTimeout(() => { console.error("zu lang"); process.exit(3) }, 9000)')) === '1:wachhund:60000:direkt 2:wachhund:9000:direkt')
pruefe('dynamisch: Wartezeit aus Argument oder Umgebung = nicht fest, nicht stumm (zwei Fälle)', kurz(suche('setTimeout(() => process.exit(0), Number(process.argv[2]))\nsetTimeout(() => process.exit(0), haltMs)')) === '1:dynamisch:null:direkt 2:dynamisch:null:direkt')
pruefe('gemischt: Exit 1 neben Exit 0 im selben Rückruf bleibt stumm (der stärkere gewinnt)', stumm('setTimeout(() => { if (x) { process.exit(2) } process.exit(0) }, 100)').length === 1)

// Prüfgegenstand (N-716): Marke mit Grund in derselben oder der Vorzeile = kein stummer Fund; ohne Grund oder woanders bleibt er stumm.
const PG = '// fester-exit: Prüfgegenstand – der Wrapper endet absichtlich'
pruefe('Prüfgegenstand: Marke mit Grund in derselben Zeile = pruefgegenstand, nicht stumm', kurz(suche(`setTimeout(() => process.exit(0), 3000) ${PG}`)) === '1:pruefgegenstand:3000:direkt')
pruefe('Prüfgegenstand: Marke mit Grund in der Kommentarzeile davor (Bindestrich statt Gedankenstrich) = nicht stumm', kurz(suche(`${PG.replace('–', '-')}\nsetTimeout(() => process.exit(0), 3000)`)) === '2:pruefgegenstand:3000:direkt')
pruefe('Prüfgegenstand: Marke ohne Grund = weiter stumm (zwei Fälle)', kurz(suche('setTimeout(() => process.exit(0), 3000) // fester-exit: Prüfgegenstand –\n// fester-exit: Prüfgegenstand – kurz\nsetTimeout(() => process.exit(0), 3000)')) === '1:stumm:3000:direkt 3:stumm:3000:direkt')
pruefe('Prüfgegenstand: Marke an anderer Zeile (zwei Zeilen davor, dahinter) = weiter stumm', kurz(suche(`${PG}\n\nsetTimeout(() => process.exit(0), 3000)\n${PG}`)) === '3:stumm:3000:direkt')
pruefe('Prüfgegenstand: Marke in Zeile mit Code davor (Vorzeile ist kein reiner Kommentar) = weiter stumm', kurz(suche(`const a = 1 ${PG}\nsetTimeout(() => process.exit(0), 3000)`)) === '2:stumm:3000:direkt')
pruefe('Prüfgegenstand: Marke ohne „fester-exit:“-Schlüssel oder mit anderem Wort = weiter stumm', kurz(suche('// Prüfgegenstand – der Wrapper endet absichtlich\nsetTimeout(() => process.exit(0), 3000) // fester-exit: Ausnahme – der Wrapper endet absichtlich')) === '2:stumm:3000:direkt')
pruefe('Prüfgegenstand: zählt nicht in stummJeDatei, der Nachbar ohne Marke schon', JSON.stringify(stummJeDatei({ 'k.cjs': suche(`setTimeout(() => process.exit(0), 3000) ${PG}\nsetTimeout(() => process.exit(0), 900)`) })) === '{"k.cjs":1}')

// Sprachen: TypeScript und ESM.
pruefe('TypeScript: Typannotation stört nicht, Fund mit Zeile', kurz(suche('const t: number = 5\nsetTimeout((): void => { process.exit(0) }, 2500)', 'p.ts')) === '2:stumm:2500:direkt')
pruefe('ESM: import und Top-Level-await stören nicht', kurz(suche("import { a } from './a.mjs'\nawait a()\nsetTimeout(() => process.exit(0), 100)", 'k.mjs')) === '3:stumm:100:direkt')

// Zuschnitt und Ratsche in einem Wegwerf-Repo.
const wurzelOrdner = mkdtempSync(join(tmpdir(), 'fester-exit-'))
const gitT = (args, cwd) => git(['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], cwd)
const schreibe = (wurzel, pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), inhalt)
}
const FEST = 'setTimeout(() => process.exit(0), 2600)\n'
const lauf = (wurzel, argv = []) => {
  const aus = []
  const fehl = []
  const [log, err] = [console.log, console.error]
  console.log = (z) => aus.push(String(z))
  console.error = (z) => fehl.push(String(z))
  try {
    return { code: main(argv, wurzel), aus, fehl }
  } finally {
    console.log = log
    console.error = err
  }
}
try {
  const quelle = join(wurzelOrdner, 'quelle')
  const klon = join(wurzelOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibe(quelle, 'extension/a.test.cjs', FEST)
  schreibe(quelle, 'extension/unter/b.test.cjs', FEST)
  schreibe(quelle, 'extension/a.js', FEST) // kein Test: nicht gelesen
  schreibe(quelle, 'tools/c.test.mjs', "setTimeout(() => {}, 10)\nprocess.exit(0)\n")
  schreibe(quelle, 'tools/d.mjs', FEST) // kein Test: nicht gelesen
  schreibe(quelle, 'pipeline/check-e.ts', FEST)
  schreibe(quelle, 'pipeline/e.ts', FEST) // kein check-*.ts: nicht gelesen
  schreibe(quelle, 'extension/node_modules/x.test.cjs', FEST) // wird übersprungen
  schreibe(quelle, GRENZE_PFAD, JSON.stringify({ 'extension/a.test.cjs': 1, 'extension/unter/b.test.cjs': 1, 'pipeline/check-e.ts': 1 }))
  gitT(['add', '-A'], quelle)
  gitT(['commit', '-q', '-m', 'x'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], wurzelOrdner)
  pruefe('Zuschnitt: extension (rekursiv), tools/*.test.*, pipeline/check-*.ts; kein node_modules, keine Nicht-Tests', pruefDateien(klon).join() === 'extension/a.test.cjs,extension/unter/b.test.cjs,pipeline/check-e.ts,tools/c.test.mjs')
  pruefe('Funde je Datei: drei Dateien mit Fund, tools/c.test.mjs ohne', Object.keys(fundeJeDatei(klon)).join() === 'extension/a.test.cjs,extension/unter/b.test.cjs,pipeline/check-e.ts')
  pruefe('stumm je Datei: je 1', JSON.stringify(stummJeDatei(fundeJeDatei(klon))) === '{"extension/a.test.cjs":1,"extension/unter/b.test.cjs":1,"pipeline/check-e.ts":1}')
  pruefe('Wegwerf-Repo: Stand = Grenze = grün, Basis ist main', bestand(klon, {}).rot.length === 0 && bestand(klon, {}).basis !== null)
  schreibe(klon, 'tools/neu.test.mjs', FEST)
  const neu = bestand(klon, {})
  pruefe('Wegwerf-Repo: neue Datei mit Fund = rot, nennt die Datei und die Grenze 0', neu.rot.length === 1 && neu.rot[0].startsWith('tools/neu.test.mjs: 1 feste Exit-Zeitgeber') && neu.rot[0].includes('erlaubt 0'))
  schreibe(klon, 'tools/neu.test.mjs', "setTimeout(() => {}, 5)\n")
  schreibe(klon, 'extension/a.test.cjs', FEST + FEST)
  const mehr = bestand(klon, {})
  pruefe('Wegwerf-Repo: zweiter Fund in bekannter Datei = rot (2 statt 1)', mehr.rot.length === 1 && mehr.rot[0].startsWith('extension/a.test.cjs: 2 ') && mehr.rot[0].includes('erlaubt 1'))
  schreibe(klon, GRENZE_PFAD, JSON.stringify({ 'extension/a.test.cjs': 2, 'extension/unter/b.test.cjs': 1, 'pipeline/check-e.ts': 1 }))
  pruefe('Wegwerf-Repo: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', bestand(klon, {}).rot.some((z) => z.includes('Datei hebt auf 2, main erlaubt 1')))
  schreibe(klon, GRENZE_PFAD, JSON.stringify({ 'extension/a.test.cjs': 1, 'extension/unter/b.test.cjs': 1, 'pipeline/check-e.ts': 1 }))
  schreibe(klon, 'extension/a.test.cjs', "setTimeout(() => {}, 5)\n")
  schreibe(klon, 'pipeline/check-e.ts', "// Ende ohne Zeitgeber\nprocess.exit(0)\n")
  const weniger = lauf(klon)
  pruefe('Wegwerf-Repo: weniger Funde (zwei Dateien) = grün, Exit 0, Hinweis zum Nachziehen je Datei', weniger.code === 0 && weniger.fehl.length === 0 && weniger.aus.filter((z) => z.startsWith('Nachziehen: ')).length === 2 && weniger.aus.some((z) => z.includes('extension/a.test.cjs: nur noch 0 statt 1')))
  pruefe('Werkzeug: Zahlzeile ist als „nur Info“ gekennzeichnet', weniger.aus[0].startsWith('Bestand (nur Info): '))
  const rot = lauf(klon, ['--liste'])
  pruefe('Werkzeug --liste: nennt Datei:Zeile, Art und Wartezeit', rot.aus.includes('extension/unter/b.test.cjs:1 stumm 2600 ms (direkt)'))
  schreibe(klon, 'tools/neu.test.mjs', FEST)
  const rotLauf = lauf(klon)
  pruefe('Werkzeug: neue Datei mit Fund = Exit 1, Meldung auf stderr', rotLauf.code === 1 && rotLauf.fehl.length === 1 && rotLauf.fehl[0].startsWith('✗ tools/neu.test.mjs: 1 '))
  schreibe(klon, 'tools/neu.test.mjs', "setTimeout(() => {}, 5)\n")
  lauf(klon, ['--festschreiben'])
  pruefe('Werkzeug --festschreiben: senkt auf den Ist-Stand (nur b.test), entfernt a.test und check-e, erhöht nie', readFileSync(join(klon, GRENZE_PFAD), 'utf8').replace(/\s/g, '') === '{"extension/unter/b.test.cjs":1}')
} finally {
  rmSync(wurzelOrdner, { recursive: true, force: true })
}

// Reine Rechenfunktionen.
pruefe('ratscheRot ohne Basis: zählt gegen die eigene Datei (neue Datei 0, mehr, gleich)', ratscheRot({ a: 2, b: 1, c: 1 }, { a: 1, b: 1 }, null).length === 2)
pruefe('ratscheRot mit Basis: Ist über der Basis und angehobene Datei sind rot, gleich ist grün', ratscheRot({ a: 1, b: 2 }, { a: 1, b: 2 }, { a: 1, b: 1 }).length === 2)
pruefe('nachziehHinweise: nur Dateien unter der Grenze, sortiert, auch Ist 0', nachziehHinweise({ b: 1 }, { b: 2, a: 1, c: 1 }).join() === 'a: nur noch 0 statt 1,b: nur noch 1 statt 2,c: nur noch 0 statt 1')
pruefe('gesenkteGrenze: erhöht nie, lässt 0 weg, sortiert', JSON.stringify(gesenkteGrenze({ b: 3, a: 1, c: 0 }, { a: 2, b: 2, c: 1 })) === '{"a":1}')

// Bestand: keine Datei über dem Stand der Basis (ohne erreichbare Basis: über der eigenen Datei).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const ist = bestand(wurzelRepo, process.env, { argument: process.argv[2] })
console.log(`Ratsche-Basis-Ref: ${ist.ref} (${ist.grund})`)
console.log(basisZeile(ist.basis))
pruefe(`Bestand: feste Exit-Zeitgeber nur sinkend (${ist.rot.join('; ') || 'ok'})`, ist.rot.length === 0)
for (const h of ist.hinweise) console.log(`Hinweis: ${h} – Grenze nachziehen (\`node tools/fester-exit-pruefen.mjs --festschreiben\`)`)
console.log(`Feste Exit-Zeitgeber: ${Object.values(ist.ist).reduce((x, y) => x + y, 0)} in ${Object.keys(ist.ist).length} Dateien`)

if (fehler.length) {
  console.error(`✗ fester-exit-pruefen: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ fester-exit-pruefen: alle Fälle grün')
