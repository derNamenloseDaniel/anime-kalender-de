/**
 * Tests für tools/mutantenname-zeile.mjs (Ratsche „Mutantenname mit falscher Zeilennummer“, N-489, 17.12.2026): Ein Name wie „q.ts:3 …“ muss zur `zeile` des Ankers passen;
 * Namen ohne Zeile oder ohne Anker in der genannten Datei zählen nie. Die Zahl je Liste darf nur sinken (tools/mutantenname-zeile-grenze.json).
 * Optionales Argument: Basis-Ref (`node tools/mutantenname-zeile.test.mjs origin/zug`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisZeile, git } from './ratsche-basis.mjs'
import { GRENZE_PFAD, abweichendeNamen, abweichungenJeListe, gesenkteGrenze, main, namenBestand, namenRatscheRot, verwaisteGrenzen, verwaisteMeldung, zeilenImNamen } from './mutantenname-zeile.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const text = (l) => JSON.stringify(l)
const m = (name, zeile, datei = 'tools/q.mjs') => ({ name, datei, suche: 'x', ersetze: 'Q', ...(zeile === undefined ? {} : { zeile }) })
const n = (liste) => abweichendeNamen(text(liste)).length

// Name passt (zwei Fälle): nicht gezählt.
pruefe('Name passt zur zeile (zwei Mutanten): 0', n([m('q.mjs:25 Bedingung gedreht', 25), m('q.mjs:7 Aufruf entfernt', 7)]) === 0)
// Name weicht ab (zwei Fälle): beide gezählt.
pruefe('Name weicht von der zeile ab (zwei Mutanten): 2', n([m('q.mjs:25 Bedingung gedreht', 31), m('q.mjs:7 Aufruf entfernt', 6)]) === 2)
const fund = abweichendeNamen(text([m('q.mjs:25 Bedingung gedreht', 31)]))[0]
pruefe('Fund nennt Name, Datei, Zahl im Namen und zeile des Ankers', fund.name === 'q.mjs:25 Bedingung gedreht' && fund.datei === 'q.mjs' && fund.imName === '25' && fund.zeilen.join() === '31')
// Name ohne Zeile (zwei Fälle): nie gezählt, auch ohne passenden Anker.
pruefe('Name ohne datei:zeile (zwei Mutanten): 0', n([m('Bedingung gedreht', 31), m('Aufruf entfernt in q.mjs', 6)]) === 0)
pruefe('Anker ohne zeile (zwei Mutanten): nicht prüfbar, 0', n([m('q.mjs:25 a', undefined), m('q.mjs:7 b', undefined)]) === 0)
pruefe('Datei im Namen ohne Anker in dieser Datei (zwei Mutanten): 0', n([m('anders.ts:25 a', 31), m('test.mjs:7 b', 6)]) === 0)
pruefe('Doppelpunkt ohne Zahl oder ohne Dateiendung (zwei Namen): kein Muster', n([m('q.mjs: Aufruf', 31), m('Schritt:3 Aufruf', 31)]) === 0)

// Mehrere Änderungen und Bereiche.
const zwei = { name: 'q.mjs:10 und r.mjs:20', aenderungen: [{ datei: 'tools/q.mjs', suche: 'x', ersetze: 'Q', zeile: 10 }, { datei: 'tools/r.mjs', suche: 'y', ersetze: 'Q', zeile: 22 }] }
pruefe('zwei Nennungen, die zweite falsch: gezählt, aber nur einmal', abweichendeNamen(text([zwei])).length === 1 && abweichendeNamen(text([zwei]))[0].datei === 'r.mjs')
const beide = { name: 'q.mjs:1 und r.mjs:2', aenderungen: [{ datei: 'tools/q.mjs', suche: 'x', ersetze: 'Q', zeile: 10 }, { datei: 'tools/r.mjs', suche: 'y', ersetze: 'Q', zeile: 22 }] }
pruefe('zwei falsche Nennungen im Namen: der Mutant zählt einmal', n([beide, { ...beide, name: 'q.mjs:3 und r.mjs:4' }]) === 2)
const eine = { name: 'q.mjs:10 Aufruf', aenderungen: [{ datei: 'tools/q.mjs', suche: 'x', ersetze: 'Q', zeile: 3 }, { datei: 'tools/q.mjs', suche: 'y', ersetze: 'Q', zeile: 10 }] }
pruefe('zwei Anker in derselben Datei, einer passt: nicht gezählt', abweichendeNamen(text([eine])).length === 0)
pruefe('Bereich q.mjs:10-20: zeile 15 passt, zeile 21 nicht', n([m('q.mjs:10-20 Block', 15)]) === 0 && n([m('q.mjs:10-20 Block', 21)]) === 1)
pruefe('Ordner im Namen ist egal (tools/q.mjs:7)', n([m('tools/q.mjs:7 a', 7), m('tools/q.mjs:7 b', 8)]) === 1)
pruefe('Zerlegung des Namens: Datei ohne Ordner, von, bis', JSON.stringify(zeilenImNamen('pipeline/bau/a.ts:3-9 x b.ts:4')) === '[{"datei":"a.ts","von":3,"bis":9},{"datei":"b.ts","von":4,"bis":4}]')
const wirft = (f) => {
  try {
    f()
    return false
  } catch {
    return true
  }
}
pruefe('Paar-Listen (zwei Fälle): 0, ohne Wurf', n([['a', 'b']]) === 0 && n([['a', 'b'], ['c', 'd']]) === 0)
pruefe('kaputtes JSON und Mutant ohne suche (zwei Fälle): wirft statt still 0', wirft(() => abweichendeNamen('{ kaputt')) && wirft(() => abweichendeNamen(text([{ name: 'x', datei: 'a.ts' }]))))
pruefe('Kontrollmutant ohne Änderungen: 0', n([{ name: 'Kontrolle q.mjs:3', aenderungen: [] }]) === 0)

const listen = { 'tools/mutationen/gut.json': text([m('q.mjs:1 a', 1), m('q.mjs:2 b', 2)]), 'tools/mutationen/schief.json': text([m('q.mjs:1 a', 4), m('q.mjs:2 b', 5), m('q.mjs:3 c', 3)]) }
pruefe('Zahl je Liste: jede Liste mit Zahl (auch 0), Schlüssel ist der Dateiname', JSON.stringify(abweichungenJeListe(Object.keys(listen), (p) => listen[p])) === '{"gut.json":0,"schief.json":2}')

// Ratsche gegen die Grenze.
const rot = (ist, eigen, basis) => namenRatscheRot(ist, eigen, basis)
pruefe('Ratsche: gleich = grün', rot({ 'a.json': 3 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: sinkend = grün', rot({ 'a.json': 2 }, { 'a.json': 2 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: genau +1 gegen die Basis = rot (nur Ist)', rot({ 'a.json': 4 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: Datei angehoben, Ist gleich = rot', rot({ 'a.json': 3 }, { 'a.json': 4 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: neue Liste mit falschem Namen = rot, erlaubt 0', rot({ 'neu.json': 1 }, {}, { 'a.json': 3 })[0]?.includes('erlaubt 0') === true)
pruefe('Ratsche: neue Liste ohne falschen Namen = grün', rot({ 'neu.json': 0 }, {}, { 'a.json': 3 }).length === 0)
pruefe('ohne Basis: Vergleich mit der eigenen Datei', rot({ 'a.json': 5 }, { 'a.json': 4 }, null).length === 1 && rot({ 'a.json': 4 }, { 'a.json': 4 }, null).length === 0)
pruefe('festschreiben: senkt, lässt 0 weg, erhöht nie', JSON.stringify(gesenkteGrenze({ 'a.json': 2, 'b.json': 0, 'c.json': 5 }, { 'a.json': 3, 'b.json': 1, 'c.json': 4 })) === '{"a.json":2}')

// Verwaiste Grenzeinträge (N-554, 18.12.2026): Eine Liste in der Grenzdatei ohne Treffer ist ein Fehler des Werkzeugs selbst, nicht erst des Bestandstests.
pruefe('verwaist: Liste ohne Treffer (zwei Fälle: 0 und fehlende Liste) wird genannt, sortiert', JSON.stringify(verwaisteGrenzen({ 'a.json': 0, 'b.json': 2 }, { 'z.json': 4, 'a.json': 3, 'b.json': 2 })) === '["a.json","z.json"]')
pruefe('verwaist: Listen mit Treffern (zwei Fälle) und leere Grenzdatei (zwei Fälle): nichts', verwaisteGrenzen({ 'a.json': 1, 'b.json': 5 }, { 'a.json': 1, 'b.json': 9 }).length === 0 && verwaisteGrenzen({ 'a.json': 0, 'b.json': 3 }, {}).length === 0 && verwaisteGrenzen({}, {}).length === 0)
pruefe('verwaist: Meldung nennt Listenname und Hinweis auf --festschreiben', verwaisteMeldung('a.json').includes('a.json') && verwaisteMeldung('a.json').includes('Eintrag aus der Grenzdatei entfernen (`--festschreiben`)') && verwaisteMeldung('b.json').startsWith('b.json'))
pruefe('festschreiben entfernt verwaiste Einträge (zwei Listen), erhöht nie', JSON.stringify(gesenkteGrenze({ 'a.json': 0, 'b.json': 2 }, { 'a.json': 3, 'z.json': 1, 'b.json': 2 })) === '{"b.json":2}')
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

// Prozess-nah: Wegwerf-Repo mit echtem git. Auf main passt der Name; der PR ändert die zeile des Ankers, der Name bleibt stehen.
const wurzelOrdner = mkdtempSync(join(tmpdir(), 'namen-zeile-'))
const gitT = (args, cwd) => git(['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], cwd)
const schreibe = (w, grenze, zeilen) => {
  mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(w, 'tools', 'mutationen', 'l.json'), text([m('q.mjs:3 a', zeilen[0]), m('q.mjs:1 b', zeilen[1])]))
  writeFileSync(join(w, GRENZE_PFAD), text(grenze))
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
  const sauber = namenBestand(klon, {})
  pruefe('Wegwerf-Repo: Namen passen, Ist 0, Basis main = grün', sauber.rot.length === 0 && sauber.ist['l.json'] === 0 && sauber.basis !== null)
  schreibe(klon, {}, [4, 2])
  const schief = namenBestand(klon, {})
  pruefe('Wegwerf-Repo: zeile nachgezogen, Namen nicht = rot (beide Namen falsch)', schief.ist['l.json'] === 2 && schief.rot.length === 1 && schief.funde['l.json'].length === 2)
  schreibe(klon, { 'l.json': 2 }, [4, 2])
  pruefe('Wegwerf-Repo: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', namenBestand(klon, {}).rot.length === 2)
  schreibe(klon, {}, [3, 1])
  pruefe('Wegwerf-Repo: Namen und zeile stimmen wieder = grün', namenBestand(klon, {}).rot.length === 0)
  const gruen = lauf(klon)
  pruefe('Werkzeug grün: Exit 0, Zahlzeile als „Bestand (nur Info)“ gekennzeichnet (zwei Teile)', gruen.code === 0 && gruen.aus.length === 1 && gruen.aus[0].startsWith('Bestand (nur Info): '))
  schreibe(klon, { 'l.json': 2, 'weg.json': 1 }, [3, 1])
  const verwaist = lauf(klon)
  pruefe('Werkzeug: zwei verwaiste Einträge = Exit 1, je Listenname und Hinweis auf --festschreiben', verwaist.code === 1 && verwaist.fehl.some((z) => z.includes('l.json:') && z.includes('(`--festschreiben`)')) && verwaist.fehl.some((z) => z.includes('weg.json:') && z.includes('(`--festschreiben`)')))
  pruefe('Werkzeug: verwaiste Einträge, Zahlzeile trägt nicht „nur Info“ als Fund (Fehler stehen auf stderr)', verwaist.aus.every((z) => !z.includes('entfernen')))
  schreibe(klon, { 'l.json': 2 }, [4, 2])
  pruefe('Werkzeug: Liste mit Treffern in der Grenzdatei ist nicht verwaist (zwei Listen: l.json mit 2 Treffern)', !lauf(klon).fehl.some((z) => z.includes('--festschreiben')))
  schreibe(klon, { 'l.json': 2, 'weg.json': 1 }, [4, 2])
  lauf(klon, ['--festschreiben'])
  pruefe('Werkzeug --festschreiben: entfernt den verwaisten Eintrag, behält l.json, erhöht nie', readFileSync(join(klon, GRENZE_PFAD), 'utf8').replace(/\s/g, '') === '{"l.json":2}')
  schreibe(klon, {}, [3, 1])
} finally {
  rmSync(wurzelOrdner, { recursive: true, force: true })
}

// Bestand: keine echte Liste über dem Stand der Basis (ohne erreichbare Basis: über der eigenen Datei).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const bestand = namenBestand(wurzelRepo, process.env, { argument: process.argv[2] })
console.log(`Ratsche-Basis-Ref: ${bestand.ref} (${bestand.grund})`)
console.log(basisZeile(bestand.basis))
const summe = Object.values(bestand.ist).reduce((x, y) => x + y, 0)
pruefe(`Bestand: Mutantennamen mit falscher Zeilennummer nur sinkend (${bestand.rot.join('; ') || 'ok'})`, bestand.rot.length === 0)
pruefe('Bestand: Grenzdatei enthält nur Listen, die es noch mit Treffern gibt', Object.keys(bestand.eigen).every((l) => (bestand.ist[l] ?? 0) > 0))
console.log(`Mutantennamen: ${Object.values(bestand.ist).filter(Boolean).length} Listen mit falscher Zeilennummer im Namen, ${summe} Namen`)

if (fehler.length) {
  console.error(`✗ mutantenname-zeile: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutantenname-zeile: alle Fälle grün')
