/**
 * Tests für tools/mutantenname-regelzeile.mjs (Ratsche „Mutantenname Regel:Zeile mit falscher Zeilennummer“, N-567, 18.12.2026): Ein Name wie „DD-15:88 …“ nennt statt einer Datei
 * eine Detektiv-Regel und eine Zeile; die Zeile muss zur `zeile` einer Änderung in tools/daten-detektiv/regeln-*.ts desselben Mutanten passen.
 * Namen ohne Muster oder ohne solche Änderung zählen nie. Die Zahl je Liste darf nur sinken (tools/mutantenname-regelzeile-grenze.json).
 * Optionales Argument: Basis-Ref (`node tools/mutantenname-regelzeile.test.mjs origin/zug`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisZeile, git } from './ratsche-basis.mjs'
import { REGEL_GRENZE_PFAD, abweichendeRegelNamen, main, regelAbweichungenJeListe, regelBestand, regelnImNamen } from './mutantenname-regelzeile.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const text = (l) => JSON.stringify(l)
const REGEL_DATEI = 'tools/daten-detektiv/regeln-titel.ts'
const m = (name, zeile, datei = REGEL_DATEI) => ({ name, datei, suche: 'x', ersetze: 'Q', ...(zeile === undefined ? {} : { zeile }) })
const n = (liste) => abweichendeRegelNamen(text(liste)).length

// Name passt (zwei Fälle): nicht gezählt.
pruefe('Regel:Zeile passt zur zeile (zwei Mutanten): 0', n([m('DD-15:88 Grenze gedreht', 88), m('DD-08:27 Aufruf entfernt', 27)]) === 0)
// Name weicht ab (zwei Fälle): beide gezählt.
pruefe('Regel:Zeile weicht von der zeile ab (zwei Mutanten): 2', n([m('DD-15:88 Grenze gedreht', 81), m('DD-08:27 Aufruf entfernt', 28)]) === 2)
const fund = abweichendeRegelNamen(text([m('DD-15:88 Grenze gedreht', 81)]))[0]
pruefe('Fund nennt Name, Regel, Zahl im Namen und zeile der Änderung', fund.name === 'DD-15:88 Grenze gedreht' && fund.regel === 'DD-15' && fund.imName === '88' && fund.zeilen.join() === '81')
// Ohne passende Änderung (zwei Fälle): nie gezählt.
pruefe('Mutant ohne Änderung in einer regeln-Datei (zwei Mutanten): 0', n([m('DD-15:88 a', 81, 'tools/anderes.mjs'), m('DD-08:27 b', 5, 'tools/daten-detektiv/wache.ts')]) === 0)
pruefe('Kontrollmutant ohne Änderungen: 0', n([{ name: 'Kontrolle DD-15:88', aenderungen: [] }, { name: 'DD-08:27 leer', aenderungen: [] }]) === 0)
pruefe('Änderung ohne zeile (zwei Mutanten): nicht prüfbar, 0', n([m('DD-15:88 a', undefined), m('DD-08:27 b', undefined)]) === 0)
pruefe('regeln-Datei in einem anderen Ordner (zwei Mutanten): keine Detektiv-Regel, 0', n([m('DD-15:88 a', 81, 'tools/regeln-titel.ts'), m('DD-08:27 b', 5, 'pipeline/regeln-quellen.ts')]) === 0)
// Namen ohne Muster (zwei Fälle): kein Fund.
pruefe('Name ohne Regel:Zeile (zwei Mutanten): 0', n([m('Grenze gedreht', 81), m('Regel DD-15 ohne Zeile', 81)]) === 0)
pruefe('Doppelpunkt ohne Zahl, Kleinschreibung oder einstellige Kennung (drei Namen): kein Muster', n([m('DD-15: Grenze', 81), m('dd-15:88 klein', 81), m('D-15:88 kurz', 81)]) === 0)
pruefe('Zerlegung des Namens: Regel, von, bis (Einzelzahl und Bereich)', JSON.stringify(regelnImNamen('DD-15:88 und DD-08:3-9 x')) === '[{"regel":"DD-15","von":88,"bis":88},{"regel":"DD-08","von":3,"bis":9}]')
pruefe('Kennung mitten im Wort oder nach Bindestrich ist keine Regel (zwei Namen)', regelnImNamen('xDD-15:88').length === 0 && regelnImNamen('a-DD-15:88').length === 0)
pruefe('Datei:Zeile-Namen sind nicht Sache dieser Ratsche (zwei Namen)', n([m('q.mjs:25 Bedingung', 31), m('tools/q.mjs:7 Aufruf', 8)]) === 0)

// Bereiche und mehrere Änderungen.
pruefe('Bereich DD-15:80-90: zeile 85 passt, zeile 91 nicht', n([m('DD-15:80-90 Block', 85)]) === 0 && n([m('DD-15:80-90 Block', 91)]) === 1)
pruefe('Fund bei Bereich nennt von-bis, bei Einzelzahl nur die Zahl (zwei Fälle)', abweichendeRegelNamen(text([m('DD-15:80-90 Block', 91)]))[0].imName === '80-90' && abweichendeRegelNamen(text([m('DD-15:80 Block', 91)]))[0].imName === '80')
pruefe('Pfad mit Rückstrich (Windows) gilt als regeln-Datei (zwei Mutanten)', n([m('DD-15:88 a', 81, 'tools\\daten-detektiv\\regeln-titel.ts'), m('DD-08:27 b', 28, 'tools\\daten-detektiv\\regeln-quellen.ts')]) === 2)
pruefe('Bereichsgrenzen gehören dazu (80 und 90 passen)', n([m('DD-15:80-90 a', 80), m('DD-15:80-90 b', 90)]) === 0)
const zwei = { name: 'DD-15:81 und DD-08:5', aenderungen: [{ datei: REGEL_DATEI, suche: 'x', ersetze: 'Q', zeile: 81 }, { datei: 'tools/daten-detektiv/regeln-quellen.ts', suche: 'y', ersetze: 'Q', zeile: 9 }] }
pruefe('zwei Nennungen, die zweite falsch: ein Fund, Regel DD-08', abweichendeRegelNamen(text([zwei])).length === 1 && abweichendeRegelNamen(text([zwei]))[0].regel === 'DD-08')
const beide = { name: 'DD-15:1 und DD-08:2', aenderungen: [{ datei: REGEL_DATEI, suche: 'x', ersetze: 'Q', zeile: 10 }, { datei: 'tools/daten-detektiv/regeln-quellen.ts', suche: 'y', ersetze: 'Q', zeile: 22 }] }
pruefe('zwei falsche Nennungen im Namen: der Mutant zählt einmal (zwei Mutanten = 2)', n([beide, { ...beide, name: 'DD-15:3 und DD-08:4' }]) === 2)
const eine = { name: 'DD-15:10 Aufruf', aenderungen: [{ datei: REGEL_DATEI, suche: 'x', ersetze: 'Q', zeile: 3 }, { datei: REGEL_DATEI, suche: 'y', ersetze: 'Q', zeile: 10 }] }
pruefe('zwei Änderungen in regeln-Dateien, eine passt: nicht gezählt', abweichendeRegelNamen(text([eine])).length === 0)
const test = { name: 'DD-15:88 Grenze', aenderungen: [{ datei: 'tools/daten-detektiv-regeln-titel-b.test.mjs', suche: 'x', ersetze: 'Q', zeile: 5 }, { datei: REGEL_DATEI, suche: 'y', ersetze: 'Q', zeile: 88 }] }
pruefe('Änderung in einer Testdatei zählt nicht mit (zwei Fälle: passt über die Regel-Datei, falsch über die Testzeile)', n([test]) === 0 && n([{ ...test, aenderungen: [test.aenderungen[0], { ...test.aenderungen[1], zeile: 81 }] }]) === 1)
const wirft = (f) => {
  try {
    f()
    return false
  } catch {
    return true
  }
}
pruefe('Paar-Listen (zwei Fälle): 0, ohne Wurf', n([['a', 'b']]) === 0 && n([['a', 'b'], ['c', 'd']]) === 0)
pruefe('kaputtes JSON und Mutant ohne suche (zwei Fälle): wirft statt still 0', wirft(() => abweichendeRegelNamen('{ kaputt')) && wirft(() => abweichendeRegelNamen(text([{ name: 'DD-15:1', datei: REGEL_DATEI }]))))

const listen = { 'tools/mutationen/gut.json': text([m('DD-15:1 a', 1), m('DD-15:2 b', 2)]), 'tools/mutationen/schief.json': text([m('DD-15:1 a', 4), m('DD-15:2 b', 5), m('DD-15:3 c', 3)]) }
pruefe('Zahl je Liste: jede Liste mit Zahl (auch 0), Schlüssel ist der Dateiname', JSON.stringify(regelAbweichungenJeListe(Object.keys(listen), (p) => listen[p])) === '{"gut.json":0,"schief.json":2}')

/** Fährt `main` gegen eine Wurzel und fängt die Ausgabe: `{ code, aus, fehl }`. */
function lauf(wurzel, argv = []) {
  const [alt, altFehl, aus, fehl] = [console.log, console.error, [], []]
  console.log = (z) => aus.push(String(z))
  console.error = (z) => fehl.push(String(z))
  try {
    return { code: main(argv, wurzel), aus, fehl }
  } finally {
    console.log = alt
    console.error = altFehl
  }
}

// Prozess-nah: Wegwerf-Repo mit echtem git. Auf main passt der Name; der PR ändert die zeile der Änderung, der Name bleibt stehen.
const wurzelOrdner = mkdtempSync(join(tmpdir(), 'regelzeile-'))
const gitT = (args, cwd) => git(['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], cwd)
const schreibe = (w, grenze, zeilen) => {
  mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(w, 'tools', 'mutationen', 'l.json'), text([m('DD-15:3 a', zeilen[0]), m('DD-08:1 b', zeilen[1])]))
  writeFileSync(join(w, REGEL_GRENZE_PFAD), text(grenze))
}
try {
  const quelle = join(wurzelOrdner, 'quelle')
  const klon = join(wurzelOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibe(quelle, {}, [3, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'x'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], wurzelOrdner)
  const sauber = regelBestand(klon, {})
  pruefe('Wegwerf-Repo: Namen passen, Ist 0, Basis main = grün', sauber.rot.length === 0 && sauber.ist['l.json'] === 0 && sauber.basis !== null)
  schreibe(klon, {}, [4, 2])
  const schief = regelBestand(klon, {})
  pruefe('Wegwerf-Repo: zeile nachgezogen, Namen nicht = rot (beide Namen falsch)', schief.ist['l.json'] === 2 && schief.rot.length === 1 && schief.funde['l.json'].length === 2)
  schreibe(klon, { 'l.json': 2 }, [4, 2])
  pruefe('Wegwerf-Repo: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', regelBestand(klon, {}).rot.length === 2)
  schreibe(klon, {}, [3, 1])
  pruefe('Wegwerf-Repo: Namen und zeile stimmen wieder = grün', regelBestand(klon, {}).rot.length === 0)
  const gruen = lauf(klon)
  pruefe('Werkzeug grün: Exit 0, Zahlzeile als „Bestand (nur Info)“ gekennzeichnet (zwei Teile)', gruen.code === 0 && gruen.aus.length === 1 && gruen.aus[0].startsWith('Bestand (nur Info): '))
  schreibe(klon, { 'l.json': 2, 'weg.json': 1 }, [3, 1])
  const verwaist = lauf(klon)
  pruefe('Werkzeug: zwei verwaiste Einträge = Exit 1, je Listenname und Hinweis auf --festschreiben', verwaist.code === 1 && verwaist.fehl.some((z) => z.includes('l.json:') && z.includes('(`--festschreiben`)')) && verwaist.fehl.some((z) => z.includes('weg.json:') && z.includes('(`--festschreiben`)')))
  schreibe(klon, { 'l.json': 2 }, [4, 2])
  pruefe('Werkzeug: Liste mit Treffern in der Grenzdatei ist nicht verwaist (zwei Treffer in l.json)', !lauf(klon).fehl.some((z) => z.includes('--festschreiben')))
  const liste = lauf(klon, ['--liste'])
  pruefe('Werkzeug --liste: nennt je Fund Liste, Name, Regel, Zahl im Namen und zeile (zwei Funde)', liste.aus.length === 3 && liste.aus[0].includes('l.json') && liste.aus[0].includes('DD-15:3') && liste.aus[0].includes('4') && liste.aus[1].includes('DD-08:1'))
  schreibe(klon, { 'l.json': 2, 'weg.json': 1 }, [4, 2])
  lauf(klon, ['--festschreiben'])
  pruefe('Werkzeug --festschreiben: entfernt den verwaisten Eintrag, behält l.json, erhöht nie', readFileSync(join(klon, REGEL_GRENZE_PFAD), 'utf8').replace(/\s/g, '') === '{"l.json":2}')
  schreibe(klon, {}, [3, 1])
} finally {
  rmSync(wurzelOrdner, { recursive: true, force: true })
}

// Bestand: keine echte Liste über dem Stand der Basis (ohne erreichbare Basis: über der eigenen Datei).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const bestand = regelBestand(wurzelRepo, process.env, { argument: process.argv[2] })
console.log(`Ratsche-Basis-Ref: ${bestand.ref} (${bestand.grund})`)
console.log(basisZeile(bestand.basis))
const summe = Object.values(bestand.ist).reduce((x, y) => x + y, 0)
pruefe(`Bestand: Regel:Zeile-Namen mit falscher Zeilennummer nur sinkend (${bestand.rot.join('; ') || 'ok'})`, bestand.rot.length === 0)
pruefe('Bestand: Grenzdatei enthält nur Listen, die es noch mit Treffern gibt', Object.keys(bestand.eigen).every((l) => (bestand.ist[l] ?? 0) > 0))
console.log(`Regel:Zeile-Namen: ${Object.values(bestand.ist).filter(Boolean).length} Listen mit falscher Zeilennummer im Namen, ${summe} Namen`)

if (fehler.length) {
  console.error(`✗ mutantenname-regelzeile: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutantenname-regelzeile: alle Fälle grün')
