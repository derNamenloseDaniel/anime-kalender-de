/**
 * Tests für tools/mutationsanker-zeilen.mjs (Ratsche „verrutschte Anker“, 10.12.2026): Ein eindeutiger Anker gilt auch auf anderer `zeile`
 * (tools/mutationslaeufer.mjs `findeStelle`, nur Hinweis). Die Zahl solcher Anker je Liste darf nur sinken
 * (tools/mutationsanker-verrutscht-bekannt.json, Basis origin/main bzw. erster Elternteil des Merge-Commits).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisZeile, git } from './ratsche-basis.mjs'
import { VERRUTSCHT_PFAD, verrutschteAnker, verrutschtBestand, verrutschtJeListe, zeilenRatscheRot } from './mutationsanker-zeilen.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const text = (l) => JSON.stringify(l)

// Quelle: Zeile 1 eins, 2 zwei, 3 drei, 4 zwei. „eins“ und „drei“ sind eindeutig, „zwei“ steht zweimal.
const QUELLE = 'eins\nzwei\ndrei\nzwei\n'
const lies = (p) => ({ 'a.ts': QUELLE, 'b.ts': 'x\ny\n' })[p] ?? null
const a = (name, suche, zeile, datei = 'a.ts') => ({ name, datei, suche, ersetze: 'Q', ...(zeile === undefined ? {} : { zeile }) })

pruefe('eindeutig, zeile passt (zwei Anker): nicht gezählt', verrutschteAnker(text([a('e1', 'eins', 1), a('d3', 'drei', 3)]), lies).length === 0)
pruefe('eindeutig, zeile falsch (zwei Anker): beide gezählt', verrutschteAnker(text([a('e4', 'eins', 4), a('d2', 'drei', 2)]), lies).length === 2)
pruefe('Zeile nennt Mutant, Datei, Soll und Ist', verrutschteAnker(text([a('d2', 'drei', 2)]), lies)[0] === '„d2“: a.ts: zeile 2, Anker steht auf 3')
pruefe('eindeutig ohne zeile: nicht gezählt', verrutschteAnker(text([a('o1', 'eins'), a('o2', 'drei')]), lies).length === 0)
pruefe('mehrdeutig mit passender zeile (zwei Anker): nicht gezählt', verrutschteAnker(text([a('z2', 'zwei', 2), a('z4', 'zwei', 4)]), lies).length === 0)
pruefe('mehrdeutig mit falscher zeile: toter Anker, den ankerFehler meldet, nicht diese Zählung', verrutschteAnker(text([a('z9', 'zwei', 9)]), lies).length === 0)
pruefe('Datei fehlt oder Anker nicht gefunden (zwei Fälle): nicht gezählt', verrutschteAnker(text([a('weg', 'eins', 4, 'c.ts'), a('nix', 'gibtsnicht', 1)]), lies).length === 0)
pruefe('mehrere Änderungen in einem Mutanten: nur die verrutschte zählt', verrutschteAnker(text([{ name: 'm', aenderungen: [{ datei: 'a.ts', suche: 'drei', ersetze: 'Q', zeile: 3 }, { datei: 'a.ts', suche: 'eins', ersetze: 'Q', zeile: 2 }, { datei: 'b.ts', suche: 'y', ersetze: 'Q', zeile: 1 }] }]), lies).length === 2)
const wirft = (f) => {
  try {
    f()
    return false
  } catch {
    return true
  }
}
pruefe('Paar-Listen (zwei Fälle): 0, ohne Wurf', verrutschteAnker(text([['a', 'b']]), lies).length === 0 && verrutschteAnker(text([['a', 'b'], ['c', 'd']]), lies).length === 0)
pruefe('kaputtes JSON und Mutant ohne suche (zwei Fälle): wirft statt still 0', wirft(() => verrutschteAnker('{ kaputt', lies)) && wirft(() => verrutschteAnker(text([{ name: 'x', datei: 'a.ts' }]), lies)))
pruefe('Kontrollmutant ohne Änderungen: 0', verrutschteAnker(text([{ name: 'Kontrolle', aenderungen: [] }]), lies).length === 0)

const listen = { 'tools/mutationen/gut.json': text([a('e1', 'eins', 1), a('d3', 'drei', 3)]), 'tools/mutationen/schief.json': text([a('e4', 'eins', 4), a('d2', 'drei', 2), a('d3', 'drei', 3)]), 'tools/mutationen/auch.json': text([a('b2', 'x', 2, 'b.ts')]) }
const je = verrutschtJeListe(Object.keys(listen), (p) => listen[p] ?? lies(p))
pruefe('Zahl je Liste: jede Liste mit Zahl (auch 0), Schlüssel ist der Dateiname', JSON.stringify(je) === '{"gut.json":0,"schief.json":2,"auch.json":1}')

// Ratsche gegen die Grenze.
const rot = (ist, eigen, basis) => zeilenRatscheRot(ist, eigen, basis)
pruefe('Ratsche: gleich = grün', rot({ 'a.json': 3 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: sinkend = grün', rot({ 'a.json': 2 }, { 'a.json': 2 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: genau +1 gegen main = rot (nur Ist)', rot({ 'a.json': 4 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: Datei angehoben, Ist gleich = rot', rot({ 'a.json': 3 }, { 'a.json': 4 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: neue Liste mit verrutschtem Anker = rot, erlaubt 0', rot({ 'neu.json': 1 }, {}, { 'a.json': 3 })[0]?.includes('erlaubt 0') === true)
pruefe('Ratsche: neue Liste ohne verrutschten Anker = grün', rot({ 'neu.json': 0 }, {}, { 'a.json': 3 }).length === 0)
pruefe('ohne Basis: Vergleich mit der eigenen Datei', rot({ 'a.json': 5 }, { 'a.json': 4 }, null).length === 1 && rot({ 'a.json': 4 }, { 'a.json': 4 }, null).length === 0)

// Prozess-nah: Wegwerf-Repo mit echtem git. Auf main passt der Anker (Ist 0), der PR fügt eine Zeile in die Quelle ein: der Anker verrutscht.
const wurzelOrdner = mkdtempSync(join(tmpdir(), 'zeilen-ratsche-'))
const gitT = (args, cwd) => git(['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], cwd)
const schreibe = (w, quelle, grenze, zeilen) => {
  mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(w, 'q.ts'), quelle)
  writeFileSync(join(w, 'tools', 'mutationen', 'l.json'), text([{ name: 'e', datei: 'q.ts', suche: 'drei', ersetze: 'X', zeile: zeilen[0] }, { name: 'f', datei: 'q.ts', suche: 'eins', ersetze: 'X', zeile: zeilen[1] }]))
  writeFileSync(join(w, VERRUTSCHT_PFAD), text(grenze))
  // Zwei Listen auf eine fehlende Quelldatei: kein Wurf, kein Treffer (die tote Datei meldet ankerFehler).
  writeFileSync(join(w, 'tools', 'mutationen', 'weg1.json'), text([{ name: 'w', datei: 'fehlt.ts', suche: 'eins', ersetze: 'X', zeile: 5 }]))
  writeFileSync(join(w, 'tools', 'mutationen', 'weg2.json'), text([{ name: 'w', datei: 'fehlt2.ts', suche: 'eins', ersetze: 'X', zeile: 7 }]))
}
try {
  const quelle = join(wurzelOrdner, 'quelle')
  const klon = join(wurzelOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibe(quelle, 'eins\nzwei\ndrei\n', {}, [3, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'x'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], wurzelOrdner)
  const sauber = verrutschtBestand(klon, {})
  pruefe('Wegwerf-Repo: Anker passen, Ist 0, Basis main = grün', sauber.rot.length === 0 && sauber.ist['l.json'] === 0 && sauber.ist['weg1.json'] === 0 && sauber.ist['weg2.json'] === 0 && sauber.basis !== null)
  schreibe(klon, 'neu\neins\nzwei\ndrei\n', {}, [3, 1])
  const schief = verrutschtBestand(klon, {})
  pruefe('Wegwerf-Repo: Zeile in die Quelle eingefügt, Liste nicht nachgezogen = rot (beide Anker verrutscht)', schief.ist['l.json'] === 2 && schief.rot.length === 1)
  schreibe(klon, 'neu\neins\nzwei\ndrei\n', { 'l.json': 2 }, [3, 1])
  pruefe('Wegwerf-Repo: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', verrutschtBestand(klon, {}).rot.length === 2)
  schreibe(klon, 'neu\neins\nzwei\ndrei\n', {}, [4, 2])
  pruefe('Wegwerf-Repo: Liste nachgezogen = grün', verrutschtBestand(klon, {}).rot.length === 0)
} finally {
  rmSync(wurzelOrdner, { recursive: true, force: true })
}

// Bestand: keine echte Liste über dem Stand von origin/main (ohne erreichbares main: über der eigenen Datei).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const bestand = verrutschtBestand(wurzelRepo)
console.log(basisZeile(bestand.basis))
const summe = Object.values(bestand.ist).reduce((x, y) => x + y, 0)
pruefe(`Bestand: verrutschte Anker nur sinkend (${bestand.rot.join('; ') || 'ok'})`, bestand.rot.length === 0)
pruefe('Bestand: bekannte Liste enthält nur Listen, die es noch mit Treffern gibt', Object.keys(bestand.eigen).every((n) => n in bestand.ist))
console.log(`Mutationsanker Zeilen: ${Object.values(bestand.ist).filter(Boolean).length} Listen mit verrutschten Ankern, ${summe} Anker`)

if (fehler.length) {
  console.error(`✗ mutationsanker-zeilen: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-zeilen: alle Fälle grün')
