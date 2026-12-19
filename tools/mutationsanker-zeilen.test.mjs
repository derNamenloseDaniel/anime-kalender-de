/**
 * Tests für tools/mutationsanker-zeilen.mjs (Ratsche „verrutschte Anker“, 10.12.2026): Ein eindeutiger Anker gilt auch auf anderer `zeile`
 * (tools/mutationslaeufer.mjs `findeStelle`, nur Hinweis). Die Zahl solcher Anker je Liste darf nur sinken
 * (tools/mutationsanker-verrutscht-bekannt.json, Basis origin/main bzw. erster Elternteil des Merge-Commits).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisRefWaehlen, basisZeile, git } from './ratsche-basis.mjs'
import { KURZ_PFAD, VERRUTSCHT_PFAD, kurzBestand, kurzeAnker, kurzJeListe, kurzRatscheRot, verrutschteAnker, verrutschtBestand, verrutschtJeListe, zeilenRatscheRot } from './mutationsanker-zeilen.mjs'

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

// Basiswahl (reine Funktion, feste Werte): Merge-Basen als Kennungen. zug-Kopf: Merge-Basis mit zug (z1) liegt hinter der mit main nicht, main (m1) ist Vorfahr von z1.
const kulisse = (tabelle) => (args) => tabelle[args.join(' ')] ?? null
const vonZug = kulisse({ 'merge-base origin/zug K': 'z1', 'merge-base origin/main K': 'm1', 'merge-base --is-ancestor m1 z1': '' })
const vonMain = kulisse({ 'merge-base origin/zug K': 'm1', 'merge-base origin/main K': 'm1', 'merge-base --is-ancestor m1 m1': '' }) // Kopf genau auf dem Abzweig: beide Merge-Basen gleich, m1 ist Vorfahr von sich
const vonMainWeiter = kulisse({ 'merge-base origin/zug K': 'm1', 'merge-base origin/main K': 'm2' })
const waehle = (arg, aktiv, g) => basisRefWaehlen(arg, 'K', aktiv, g)
pruefe('Basiswahl: Argument gewinnt (Kopf von zug und Kopf von main)', waehle('origin/main', true, vonZug).ref === 'origin/main' && waehle('abc123', true, vonMain).ref === 'abc123')
pruefe('Basiswahl: zug aktiv, Kopf von zug = origin/zug (auch wenn main weiterzog)', waehle(undefined, true, vonZug).ref === 'origin/zug' && waehle(undefined, true, kulisse({ 'merge-base origin/zug K': 'z1', 'merge-base origin/main K': 'm1', 'merge-base --is-ancestor m1 z1': '' })).ref === 'origin/zug')
pruefe('Basiswahl: zug aktiv, Kopf von main = origin/main (zwei Stände von main)', waehle(undefined, true, vonMain).ref === 'origin/main' && waehle(undefined, true, vonMainWeiter).ref === 'origin/main')
pruefe('Basiswahl: zug inaktiv = origin/main, auch bei Kopf von zug', waehle(undefined, false, vonZug).ref === 'origin/main' && waehle(undefined, false, vonMain).ref === 'origin/main')
pruefe('Basiswahl: Git-Fehler (null) = origin/main', waehle(undefined, true, () => null).ref === 'origin/main')

// Prozess-nah mit echtem git: main ohne Grenze, zug mit fremdem Commit (Quelle verschoben, Grenze 2). Die Arbeitskopie ist der Kopf des PR (Ist 2, Grenze 2).
const zugOrdner = mkdtempSync(join(tmpdir(), 'zeilen-zug-'))
try {
  const quelle = join(zugOrdner, 'quelle')
  const klon = join(zugOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibe(quelle, 'eins\nzwei\ndrei\n', {}, [3, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'main 1'], quelle)
  git(['switch', '-q', '-c', 'zug'], quelle)
  schreibe(quelle, 'neu\neins\nzwei\ndrei\n', { 'l.json': 2 }, [3, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'zug fremd'], quelle)
  git(['switch', '-q', 'main'], quelle)
  gitT(['commit', '-q', '--allow-empty', '-m', 'main 2'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], zugOrdner)
  gitT(['branch', 'von-zug', 'origin/zug'], klon)
  gitT(['branch', 'von-main', 'origin/main'], klon)
  schreibe(klon, 'neu\neins\nzwei\ndrei\n', { 'l.json': 2 }, [3, 1])
  const mitSchalter = (aktiv) => writeFileSync(join(klon, 'tools', 'zug-aktiv.json'), JSON.stringify({ aktiv }))
  mitSchalter(true)
  const zugKopf = verrutschtBestand(klon, {}, { kopf: 'von-zug' })
  pruefe('Wegwerf-Repo: zug aktiv, Kopf von zug = Basis zug, grün (der fremde zug-Commit zählt nicht)', zugKopf.ref === 'origin/zug' && zugKopf.basis?.['l.json'] === 2 && zugKopf.rot.length === 0)
  const zugKopf2 = verrutschtBestand(klon, {}, { kopf: 'origin/zug' })
  pruefe('Wegwerf-Repo: zug aktiv, zweiter Kopf von zug (origin/zug selbst) = Basis zug', zugKopf2.ref === 'origin/zug' && zugKopf2.rot.length === 0)
  const mainKopf = verrutschtBestand(klon, {}, { kopf: 'von-main' })
  pruefe('Wegwerf-Repo: zug aktiv, Kopf von main = Basis main, rot (Ist 2, Grenze main 0)', mainKopf.ref === 'origin/main' && mainKopf.rot.length === 2)
  const mainKopf2 = verrutschtBestand(klon, {}, { kopf: 'origin/main' })
  pruefe('Wegwerf-Repo: zug aktiv, zweiter Kopf von main (origin/main selbst) = Basis main', mainKopf2.ref === 'origin/main' && mainKopf2.rot.length === 2)
  const abzweig = verrutschtBestand(klon, {}, { kopf: 'origin/main~1' })
  pruefe('Wegwerf-Repo: zug aktiv, Kopf genau auf dem Abzweig von main (beide Merge-Basen gleich) = Basis main', abzweig.ref === 'origin/main' && abzweig.rot.length === 2)
  mitSchalter(false)
  const aus = verrutschtBestand(klon, {}, { kopf: 'von-zug' })
  pruefe('Wegwerf-Repo: zug inaktiv, Kopf von zug = Basis main, rot', aus.ref === 'origin/main' && aus.rot.length === 2)
  mitSchalter(true)
  const argZug = verrutschtBestand(klon, {}, { kopf: 'von-main', argument: 'origin/zug' })
  pruefe('Wegwerf-Repo: Argument origin/zug gewinnt gegen Kopf von main, grün', argZug.ref === 'origin/zug' && argZug.grund === 'Argument' && argZug.rot.length === 0)
  const argMain = verrutschtBestand(klon, {}, { kopf: 'von-zug', argument: 'origin/main' })
  pruefe('Wegwerf-Repo: Argument origin/main gewinnt gegen Kopf von zug, rot', argMain.ref === 'origin/main' && argMain.rot.length === 2)
} finally {
  rmSync(zugOrdner, { recursive: true, force: true })
}

// Kurze Suchtexte (N-694): `suche` unter 3 Zeichen braucht `kontext` auf genau der Zeile `zeile`.
const k = (name, suche, zeile, kontext) => ({ ...a(name, suche, zeile), ...(kontext === undefined ? {} : { kontext }) })
const urteile = (l) => kurzeAnker(text(l), lies).map((f) => `${f.name}:${f.urteil}`).join(',')
pruefe('kurz ohne kontext (zwei Anker): beide „ohne“', urteile([k('k1', 'ei', 1), k('k2', 'ei', 3)]) === 'k1:ohne,k2:ohne')
pruefe('kurz mit passendem kontext (zwei Anker): kein Fund', urteile([k('k1', 'ei', 1, 'eins'), k('k2', 'ei', 3, 'drei')]) === '')
pruefe('kontext auf falscher Zeile (zwei Anker, Nachbarzeile und andere): „falsch“', urteile([k('k1', 'ei', 2, 'eins'), k('k2', 'ei', 1, 'drei')]) === 'k1:falsch,k2:falsch')
pruefe('kontext ohne den Suchtext, ohne zeile, mit Zeilenumbruch (drei Fälle): „falsch“', urteile([k('k1', 'x', 1, 'eins'), k('k2', 'ei', undefined, 'eins'), k('k3', 'ei', 1, 'eins\nzwei')]) === 'k1:falsch,k2:falsch,k3:falsch')
pruefe('kontext zu kurz (zwei Zeichen, gleich dem Suchtext): „falsch“', urteile([k('k1', 'ei', 1, 'ei'), k('k2', 'ei', 3, 'e')]) === 'k1:falsch,k2:falsch')
pruefe('suche ab drei Zeichen und @ENDE brauchen keinen kontext (zwei Fälle)', urteile([k('l1', 'eins', 1), k('l2', 'drei', 3), k('e', '@ENDE', undefined)]) === '')
pruefe('Quelldatei fehlt bei kontext: kein Fund (ankerFehler meldet die tote Datei)', kurzeAnker(text([{ ...k('w', 'ei', 1, 'eins'), datei: 'c.ts' }]), lies).length === 0)
pruefe('Paar-Listen und Kontrollmutant: kein Fund (zwei Fälle)', kurzeAnker(text([['a', 'b']]), lies).length === 0 && kurzeAnker(text([{ name: 'Kontrolle', aenderungen: [] }]), lies).length === 0)
const kl = { 'tools/mutationen/k.json': text([k('k1', 'ei', 1), k('k2', 'ei', 3, 'drei'), k('k3', 'ei', 1, 'drei')]), 'tools/mutationen/g.json': text([k('g1', 'ei', 1, 'eins')]) }
const kj = kurzJeListe(Object.keys(kl), (p) => kl[p] ?? lies(p))
pruefe('Zahl je Liste: nur „ohne“ zählt, „falsch“ steht getrennt', JSON.stringify(kj.ist) === '{"k.json":1,"g.json":0}' && kj.falsch.length === 1 && kj.falsch[0].includes('k.json') && kj.falsch[0].includes('a.ts: zeile 1'))
const kRot = (ist, eigen, basis) => kurzRatscheRot(ist, eigen, basis)
pruefe('Kurz-Ratsche: gleich und sinkend = grün (zwei Fälle)', kRot({ 'a.json': 3 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 0 && kRot({ 'a.json': 2 }, { 'a.json': 2 }, { 'a.json': 3 }).length === 0)
pruefe('Kurz-Ratsche: +1 gegen Basis = rot, Datei angehoben = rot (zwei Fälle)', kRot({ 'a.json': 4 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 1 && kRot({ 'a.json': 3 }, { 'a.json': 4 }, { 'a.json': 3 }).length === 1)
pruefe('Kurz-Ratsche: neue Liste mit kurzem Anker = rot (erlaubt 0), ohne = grün', kRot({ 'neu.json': 1 }, {}, { 'a.json': 3 })[0]?.includes('erlaubt 0') === true && kRot({ 'neu.json': 0 }, {}, { 'a.json': 3 }).length === 0)
const kurzOrdner = mkdtempSync(join(tmpdir(), 'zeilen-kurz-'))
const schreibeKurz = (w, anker, grenze) => {
  mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(w, 'a.ts'), QUELLE)
  writeFileSync(join(w, 'tools', 'mutationen', 'l.json'), text(anker))
  writeFileSync(join(w, KURZ_PFAD), text(grenze))
}
try {
  const quelle = join(kurzOrdner, 'quelle')
  const klon = join(kurzOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibeKurz(quelle, [k('k1', 'ei', 1, 'eins')], {})
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'x'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], kurzOrdner)
  pruefe('Wegwerf-Repo kurz: Anker mit kontext = grün', kurzBestand(klon, {}).rot.length === 0)
  schreibeKurz(klon, [k('k1', 'ei', 1, 'eins'), k('k2', 'ei', 3)], {})
  pruefe('Wegwerf-Repo kurz: zweiter kurzer Anker ohne kontext = rot', kurzBestand(klon, {}).rot.length === 1)
  schreibeKurz(klon, [k('k1', 'ei', 1, 'eins'), k('k2', 'ei', 3)], { 'l.json': 1 })
  pruefe('Wegwerf-Repo kurz: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', kurzBestand(klon, {}).rot.length === 2)
  schreibeKurz(klon, [k('k1', 'ei', 1, 'eins'), k('k2', 'ei', 3, 'drei')], {})
  pruefe('Wegwerf-Repo kurz: kontext nachgetragen = grün', kurzBestand(klon, {}).rot.length === 0)
  schreibeKurz(klon, [k('k1', 'ei', 2, 'eins')], {})
  pruefe('Wegwerf-Repo kurz: kontext auf falscher Zeile = rot', kurzBestand(klon, {}).rot.length === 1)
} finally {
  rmSync(kurzOrdner, { recursive: true, force: true })
}

// Bestand: keine echte Liste über dem Stand der Basis (ohne erreichbare Basis: über der eigenen Datei). Optionales Argument: Basis-Ref (`node tools/mutationsanker-zeilen.test.mjs origin/main`).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const bestand = verrutschtBestand(wurzelRepo, process.env, { argument: process.argv[2] })
console.log(`Ratsche-Basis-Ref: ${bestand.ref} (${bestand.grund})`)
console.log(basisZeile(bestand.basis))
const summe = Object.values(bestand.ist).reduce((x, y) => x + y, 0)
pruefe(`Bestand: verrutschte Anker nur sinkend (${bestand.rot.join('; ') || 'ok'})`, bestand.rot.length === 0)
pruefe('Bestand: bekannte Liste enthält nur Listen, die es noch mit Treffern gibt', Object.keys(bestand.eigen).every((n) => n in bestand.ist))
const kurz = kurzBestand(wurzelRepo, process.env, { argument: process.argv[2] })
pruefe(`Bestand: kurze Anker ohne kontext nur sinkend, kein falscher kontext (${kurz.rot.join('; ') || 'ok'})`, kurz.rot.length === 0)
pruefe('Bestand: Kurz-Grenze enthält nur Listen, die es noch mit Treffern gibt', Object.keys(kurz.eigen).every((n) => (kurz.ist[n] ?? 0) > 0))
console.log(`Kurze Anker ohne kontext: ${Object.values(kurz.ist).reduce((x, y) => x + y, 0)} in ${Object.values(kurz.ist).filter(Boolean).length} Listen (Grenze ${Object.values(kurz.eigen).reduce((x, y) => x + y, 0)})`)
console.log(`Mutationsanker Zeilen: ${Object.values(bestand.ist).filter(Boolean).length} Listen mit verrutschten Ankern, ${summe} Anker`)

if (fehler.length) {
  console.error(`✗ mutationsanker-zeilen: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-zeilen: alle Fälle grün')
