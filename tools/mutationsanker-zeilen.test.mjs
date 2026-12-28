/**
 * Tests für tools/mutationsanker-zeilen.mjs (Ratsche „verrutschte Anker“, 10.12.2026): Eine nur verschobene Zeile ist kein Befund, ein Mutant auf einer anderen
 * Stelle als am Stand davor schon. Die Zahl solcher Anker je Liste darf nur sinken (tools/mutationsanker-verrutscht-bekannt.json, Basis origin/main bzw. erster
 * Elternteil des Merge-Commits).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisRefWaehlen, basisZeile, git } from './ratsche-basis.mjs'
import { VERRUTSCHT_PFAD, angehaengteZeilenRot, stelleText, verrutschteStellen, verrutschtBestand, verrutschtJeListe, zeilenRatscheRot } from './mutationsanker-zeilen.mjs'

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

/** Stellen, die `anker` in `neu` anders trifft als in `alt`, als „Name soll>ist“; `davor` = Liste am Stand davor (Standard: dieselbe). */
const stellen = (alt, neu, anker, davor = anker) =>
  verrutschteStellen(text(anker), (p) => (p === 'a.ts' ? neu : null), { liste: davor === null ? null : text(davor), lies: (p) => (p === 'a.ts' ? alt : null) }).map((v) => `${v.name} ${v.soll}>${v.ist}`).join(' ')
const zehn = '\n'.repeat(10)

pruefe('eindeutig, zehn Zeilen darüber eingefügt (zwei Anker): kein Befund, auch wenn die Nummer nicht mehr stimmt', stellen(QUELLE, zehn + QUELLE, [a('e1', 'eins', 1), a('d3', 'drei', 3)]) === '')
pruefe('eindeutig, die Nummer war schon davor überholt: kein Befund', stellen(QUELLE, zehn + QUELLE, [a('e9', 'eins', 9), a('d7', 'drei', 7)]) === '')
pruefe('eindeutig, Zeile in der Datei umgezogen: der Anker folgt dem Text, kein Befund', stellen('eins\nzwei\ndrei\n', 'zwei\ndrei\neins\n', [a('e1', 'eins', 1)]) === '')
pruefe('eindeutig, Zeile umgezogen und dabei bearbeitet: die Suche findet sie, kein Befund', stellen('eins\nzwei\ndrei\n', 'zwei\ndrei\nx eins y\n', [a('e1', 'eins', 1)]) === '')
// Zwei Zeilen darüber eingefügt: „zwei“ von Zeile 2 steht auf 4, auf der alten Nummer 4 steht jetzt der falsche Nachbar.
pruefe('mehrdeutig, die alte Nummer trifft nach dem Verschieben zufällig den Nachbarn: gemeldet mit Soll und Ist', stellen(QUELLE, 'neu\nneu\n' + QUELLE, [a('z4', 'zwei', 4), a('z2', 'zwei', 2)]) === 'z4 6>4')
pruefe('mehrdeutig, unterhalb eingefügt, Nummern stimmen weiter: kein Befund', stellen(QUELLE, QUELLE + 'zwei\n', [a('z2', 'zwei', 2), a('z4', 'zwei', 4)]) === '')
pruefe('mehrdeutig, die gemeinte Zeile ist gelöscht, der Nachbar jetzt die einzige Fundstelle: gemeldet, nicht still getroffen', stellen(QUELLE, 'eins\nzwei\ndrei\n', [a('z4', 'zwei', 4)]) === 'z4 null>2')
pruefe('mehrdeutig, eine andere Zeile rückt auf die alte Nummer: gemeldet mit der Zeile, die ihren Wortlaut trägt', stellen('a zwei\nb\nc zwei\n', 'c zwei\na zwei\nb\n', [a('z1', 'zwei', 1)]) === 'z1 2>1')
pruefe('mehrdeutig, der Nachbar ist gelöscht, die gemeinte Zeile die einzige Fundstelle: kein Befund', stellen(QUELLE, 'eins\ndrei\nzwei\n', [a('z4', 'zwei', 4)]) === '')
pruefe('eindeutig mit überholter Nummer, neue Kopie genau auf dieser Nummer: gemeldet', stellen('x\ny\nzwei\n', 'x\nzwei\ny\nzwei\n', [a('z2', 'zwei', 2)]) === 'z2 4>2')
pruefe('mehrdeutig, gemeinte Zeile nur bearbeitet, Suchtext noch darauf: kein Befund', stellen('a zwei\nb\nc zwei\n', 'a zwei\nb\nd zwei neu\n', [a('z3', 'zwei', 3)]) === '')
pruefe('mehrdeutig und auf der Nummer kein Treffer mehr: toter Anker, den ankerFehler meldet, nicht diese Zählung', stellen(QUELLE, zehn + QUELLE, [a('z2', 'zwei', 2)]) === '')
pruefe('davor tot, jetzt getroffen: nichts zu vergleichen', stellen('zwei\nx\nzwei\n', QUELLE, [a('z2', 'zwei', 2)]) === '')
const schieb = 'neu\nneu\n' + QUELLE
pruefe('neue Liste, neuer Eintrag und von Hand neu gesetzte Nummer: der Autor hat die Stelle gewählt, kein Vergleich', stellen(QUELLE, schieb, [a('z4', 'zwei', 4)], null) === '' && stellen(QUELLE, schieb, [a('z4', 'zwei', 4)], []) === '' && stellen(QUELLE, schieb, [a('z4', 'zwei', 4)], [a('z4', 'zwei', 2)]) === '')
pruefe('nur ersetze, Name oder ein anderer Mutant der Liste geändert: der alte Eintrag wird weiter verglichen', stellen(QUELLE, schieb, [{ ...a('neu', 'zwei', 4), ersetze: 'R' }, a('d', 'drei', 3)], [a('z4', 'zwei', 4)]) === 'neu 6>4')
pruefe('Eintrag mit passendem zeilentext sagt selbst, wohin er gehört: kein Vergleich', stellen(QUELLE, schieb, [{ ...a('z4', 'zwei', 4), zeilentext: 'drei\nzwei' }]) === '' && stellen('drei\nzwei\nm1\nm2\nm3\nzwei\n', 'm1\nm2\nm3\nzwei\ndrei\nzwei\n', [{ ...a('z2', 'zwei', 2), zeilentext: 'drei\nzwei' }]) === '')
pruefe('CRLF nur auf einer Seite ist kein Unterschied in der Zeile', stellen(QUELLE, QUELLE.replaceAll('\n', '\r\n'), [a('z4', 'zwei', 4)]) === '')
pruefe('Quelle gelöscht: nicht gezählt, ohne Wurf', stellen(QUELLE, null, [a('z2', 'zwei', 2)]) === '')
pruefe('Quelle unverändert, Datei fehlt oder @ENDE: nicht gezählt', stellen(QUELLE, QUELLE, [a('z2', 'zwei', 2)]) === '' && stellen(QUELLE, schieb, [a('w', 'zwei', 4, 'c.ts')]) === '' && stellen(QUELLE, schieb, [a('ende', '@ENDE', 4)]) === '')
pruefe('mehrere Änderungen in einem Mutanten: nur die auf der falschen Stelle zählt', stellen(QUELLE, schieb, [{ name: 'm', aenderungen: [{ datei: 'a.ts', suche: 'drei', ersetze: 'Q', zeile: 3 }, { datei: 'a.ts', suche: 'zwei', ersetze: 'Q', zeile: 4 }] }]) === 'm 6>4')
pruefe('Text einer Stelle nennt Mutant, Datei, gemeinte und getroffene Zeile', stelleText({ name: 'd2', datei: 'a.ts', soll: 6, ist: 4 }) === '„d2“: a.ts: gemeint ist Zeile 6, getroffen wird Zeile 4' && stelleText({ name: 'd2', datei: 'a.ts', soll: null, ist: 4 }) === '„d2“: a.ts: gemeint ist eine geänderte oder gelöschte Zeile, getroffen wird Zeile 4')
const wirft = (f) => {
  try {
    f()
    return false
  } catch {
    return true
  }
}
const pur = (roh) => verrutschteStellen(roh, lies, { liste: roh, lies })
pruefe('jede Stelle nennt Mutant, Datei, gemeinte und getroffene Zeile', JSON.stringify(verrutschteStellen(text([a('z4', 'zwei', 4)]), () => schieb, { liste: text([a('z4', 'zwei', 4)]), lies: () => QUELLE })) === '[{"name":"z4","datei":"a.ts","soll":6,"ist":4}]')
pruefe('Paar-Listen (zwei Fälle) und Kontrollmutant: 0, ohne Wurf', pur(text([['a', 'b']])).length === 0 && pur(text([['a', 'b'], ['c', 'd']])).length === 0 && pur(text([{ name: 'Kontrolle', aenderungen: [] }])).length === 0)
pruefe('kaputtes JSON und Mutant ohne suche (zwei Fälle): wirft statt still 0', wirft(() => pur('{ kaputt')) && wirft(() => pur(text([{ name: 'x', datei: 'a.ts' }]))))

const listen = { 'tools/mutationen/gut.json': text([a('e1', 'eins', 1)]), 'tools/mutationen/schief.json': text([a('z4', 'zwei', 4), a('z4b', 'zwei', 4), a('d3', 'drei', 3)]), 'tools/mutationen/auch.json': text([a('b2', 'x', 2, 'b.ts')]) }
const je = verrutschtJeListe(Object.keys(listen), (p) => listen[p] ?? (p === 'a.ts' ? schieb : lies(p)), (p) => listen[p] ?? lies(p))
pruefe('Zahl je Liste: jede Liste mit Zahl (auch 0), Schlüssel ist der Dateiname', JSON.stringify(je) === '{"gut.json":0,"schief.json":2,"auch.json":0}')

// Angehängte Prüflisten: sie wachsen mit fast jedem PR, ein Anker dort darf kein Feld `zeile` tragen und muss ohne eindeutig sein.
const LOGIK = 'tools/check-logic-liste.txt'
const BESTAND = 'tools/check-bestand-liste.txt'
const liste2 = (p) => ({ [LOGIK]: 'x.mjs\ny.mjs\ny.mjs\n', [BESTAND]: 'p.ts\nq.ts\n', 'a.ts': QUELLE })[p] ?? null
const an = (name, anker) => angehaengteZeilenRot(name, text(anker), liste2)
pruefe('Prüfliste: `zeile` ist rot, in beiden Listen, auch wenn sie stimmt', an('l.json', [a('l1', 'x.mjs', 1, LOGIK), a('b2', 'q.ts', 2, BESTAND)]).length === 2)
pruefe('Prüfliste: Zeile nennt Liste, Mutant und Datei', an('l.json', [a('l1', 'x.mjs', 1, LOGIK)])[0] === `l.json: „l1“: ${LOGIK}: Feld \`zeile\` entfernen, die Liste wächst`)
pruefe('Prüfliste: ohne `zeile` und eindeutig (beide Listen) ist grün', an('l.json', [a('l1', 'x.mjs', undefined, LOGIK), a('b1', 'p.ts', undefined, BESTAND)]).length === 0)
pruefe('Prüfliste: mehrdeutiger Suchtext ohne `zeile` ist rot', an('l.json', [a('l2', 'y.mjs', undefined, LOGIK)])[0] === `l.json: „l2“: ${LOGIK}: Suchtext mehrdeutig, länger fassen`)
pruefe('Prüfliste: mehrdeutig zählt auch dann, wenn `zeile` eine Stelle wählt (zwei Fundzeilen)', an('l.json', [a('l3', 'y.mjs', 2, LOGIK)]).length === 2 && an('l.json', [a('l4', 'y.mjs', 3, LOGIK)]).length === 2)
pruefe('Prüfliste: andere Dateien dürfen `zeile` tragen; Paar-Liste und fehlende Datei zählen nicht', an('l.json', [a('e1', 'eins', 1), a('d3', 'drei', 3)]).length === 0 && an('p.json', [['a', 'b']]).length === 0 && angehaengteZeilenRot('l.json', text([a('l1', 'x.mjs', undefined, LOGIK)]), () => null).length === 0)

// Ratsche gegen die Grenze.
const rot = (ist, eigen, basis) => zeilenRatscheRot(ist, eigen, basis)
pruefe('Ratsche: gleich = grün', rot({ 'a.json': 3 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: sinkend = grün', rot({ 'a.json': 2 }, { 'a.json': 2 }, { 'a.json': 3 }).length === 0)
pruefe('Ratsche: genau +1 gegen main = rot (nur Ist)', rot({ 'a.json': 4 }, { 'a.json': 3 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: Datei angehoben, Ist gleich = rot', rot({ 'a.json': 3 }, { 'a.json': 4 }, { 'a.json': 3 }).length === 1)
pruefe('Ratsche: neue Liste mit verrutschtem Anker = rot, erlaubt 0', rot({ 'neu.json': 1 }, {}, { 'a.json': 3 })[0]?.includes('erlaubt 0') === true)
pruefe('Ratsche: neue Liste ohne verrutschten Anker = grün', rot({ 'neu.json': 0 }, {}, { 'a.json': 3 }).length === 0)
pruefe('ohne Basis: Vergleich mit der eigenen Datei', rot({ 'a.json': 5 }, { 'a.json': 4 }, null).length === 1 && rot({ 'a.json': 4 }, { 'a.json': 4 }, null).length === 0)

// Prozess-nah: Wegwerf-Repo mit echtem git. Auf main passen die Anker. Der PR verschiebt nur Zeilen (grün) oder so, dass die alte Nummer von „drei“ den Nachbarn trifft (rot).
const VORHER = 'eins\ndrei\nx\ndrei\n'
const NUR_VERSCHOBEN = 'eins\ndrei\nx\ndrei\nneu\n'
const NACHBAR = 'neu\nneu\neins\ndrei\nx\ndrei\n'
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
  schreibe(quelle, VORHER, {}, [4, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'x'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], wurzelOrdner)
  const sauber = verrutschtBestand(klon, {})
  pruefe('Wegwerf-Repo: nichts geändert, Ist 0, Basis main = grün', sauber.rot.length === 0 && sauber.ist['l.json'] === 0 && sauber.ist['weg1.json'] === 0 && sauber.ist['weg2.json'] === 0 && sauber.basis !== null)
  schreibe(klon, NUR_VERSCHOBEN, {}, [4, 9])
  pruefe('Wegwerf-Repo: Zeilen eingefügt, die Nummer des eindeutigen Ankers stimmt nicht mehr = grün', verrutschtBestand(klon, {}).rot.length === 0)
  schreibe(klon, NACHBAR, {}, [4, 1])
  const schief = verrutschtBestand(klon, {})
  pruefe('Wegwerf-Repo: die alte Nummer trifft den Nachbarn = rot, mit Fundstelle', schief.ist['l.json'] === 1 && schief.rot.length === 1 && schief.stellen.length === 1 && schief.stellen[0].liste === 'l.json' && schief.stellen[0].soll === 6 && schief.stellen[0].ist === 4)
  const ohne = verrutschtBestand(klon, {}, { argument: 'gibt-es-nicht' })
  pruefe('Wegwerf-Repo: ohne lesbare Basis ist offen, was getroffen wird = rot', ohne.basis === null && ohne.rot.length === 1 && ohne.rot[0].startsWith('Basis gibt-es-nicht nicht lesbar'))
  schreibe(klon, NACHBAR, { 'l.json': 1 }, [4, 1])
  pruefe('Wegwerf-Repo: PR hebt die Grenze selbst an = weiter rot (Basis ist main)', verrutschtBestand(klon, {}).rot.length === 2)
  schreibe(klon, NACHBAR, {}, [6, 1])
  pruefe('Wegwerf-Repo: Anker neu gesetzt = grün', verrutschtBestand(klon, {}).rot.length === 0)
  schreibe(klon, NACHBAR, {}, [6, 1])
  writeFileSync(join(klon, 'tools', 'mutationen', 'neu.json'), text([{ name: 'n', datei: 'q.ts', suche: 'drei', ersetze: 'X', zeile: 4 }]))
  pruefe('Wegwerf-Repo: neue, noch nicht versionierte Liste wird nicht verglichen', verrutschtBestand(klon, {}).rot.length === 0)
  rmSync(join(klon, 'tools', 'mutationen', 'neu.json'))
  writeFileSync(join(klon, LOGIK), 'x.mjs\n')
  writeFileSync(join(klon, 'tools', 'mutationen', 'p.json'), text([a('l1', 'x.mjs', 1, LOGIK)]))
  const fest = verrutschtBestand(klon, {}).rot
  pruefe('Wegwerf-Repo: `zeile` auf eine Prüfliste macht den Bestand rot, obwohl sie stimmt', fest.length === 1 && fest[0].startsWith('p.json: „l1“'))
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

// Prozess-nah mit echtem git: main ohne Grenze, zug mit fremdem Commit (alte Nummer trifft den Nachbarn, Grenze 1). Die Arbeitskopie ist der Kopf des PR (Grenze 1).
const zugOrdner = mkdtempSync(join(tmpdir(), 'zeilen-zug-'))
try {
  const quelle = join(zugOrdner, 'quelle')
  const klon = join(zugOrdner, 'klon')
  mkdirSync(quelle)
  git(['init', '-q', '-b', 'main'], quelle)
  schreibe(quelle, VORHER, {}, [4, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'main 1'], quelle)
  git(['switch', '-q', '-c', 'zug'], quelle)
  schreibe(quelle, NACHBAR, { 'l.json': 1 }, [4, 1])
  gitT(['add', '.'], quelle)
  gitT(['commit', '-q', '-m', 'zug fremd'], quelle)
  git(['switch', '-q', 'main'], quelle)
  gitT(['commit', '-q', '--allow-empty', '-m', 'main 2'], quelle)
  git(['clone', '-q', pathToFileURL(quelle).href, klon], zugOrdner)
  gitT(['branch', 'von-zug', 'origin/zug'], klon)
  gitT(['branch', 'von-main', 'origin/main'], klon)
  schreibe(klon, NACHBAR, { 'l.json': 1 }, [4, 1])
  const mitSchalter = (aktiv) => writeFileSync(join(klon, 'tools', 'zug-aktiv.json'), JSON.stringify({ aktiv }))
  mitSchalter(true)
  const zugKopf = verrutschtBestand(klon, {}, { kopf: 'von-zug' })
  pruefe('Wegwerf-Repo: zug aktiv, Kopf von zug = Basis zug, grün (der fremde zug-Commit zählt nicht)', zugKopf.ref === 'origin/zug' && zugKopf.basis?.['l.json'] === 1 && zugKopf.ist['l.json'] === 0 && zugKopf.rot.length === 0)
  const zugKopf2 = verrutschtBestand(klon, {}, { kopf: 'origin/zug' })
  pruefe('Wegwerf-Repo: zug aktiv, zweiter Kopf von zug (origin/zug selbst) = Basis zug', zugKopf2.ref === 'origin/zug' && zugKopf2.rot.length === 0)
  const mainKopf = verrutschtBestand(klon, {}, { kopf: 'von-main' })
  pruefe('Wegwerf-Repo: zug aktiv, Kopf von main = Basis main, rot (Ist 1, Grenze main 0)', mainKopf.ref === 'origin/main' && mainKopf.rot.length === 2)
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

// Bestand: keine echte Liste über dem Stand der Basis (ohne erreichbare Basis: über der eigenen Datei). Optionales Argument: Basis-Ref (`node tools/mutationsanker-zeilen.test.mjs origin/main`).
const wurzelRepo = fileURLToPath(new URL('../', import.meta.url))
const bestand = verrutschtBestand(wurzelRepo, process.env, { argument: process.argv[2] })
console.log(`Ratsche-Basis-Ref: ${bestand.ref} (${bestand.grund})`)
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
