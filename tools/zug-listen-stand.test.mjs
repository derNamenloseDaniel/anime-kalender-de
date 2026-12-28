/**
 * Test zu `zug-listen-stand.mjs` mit echtem git: Wann belegt der gemergte Stand, dass eine Überschneidung nur in Mutantenlisten keinen Nachzug braucht? Je
 * Bedingung ein Fall, in dem jede Seite für sich in Ordnung ist und erst beide zusammen nicht. Der Weg durch den Merger: `nacht-merger-listen.test.mjs`.
 */
import { ANZEIGE, FILME, GRENZEN, LISTE, STAND, anzeigeMutanten, filmListe, filmMutanten, liste, mutant, neueKulisse, quelltext, sh } from './zug-listen-kulisse.mjs'
import { listenBeleg, neuDoppelte, nurListen } from './zug-listen-stand.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ist, soll) {
  anzahl++
  if (soll instanceof RegExp ? soll.test(ist) : JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`✗ ${name}: ${JSON.stringify(ist)} statt ${soll instanceof RegExp ? soll : JSON.stringify(soll)}`)
}

const k = neueKulisse()
const basis = k.commit(null, STAND)
/** zug hat eine Zeile über die Anzeige gesetzt und seine Anker nachgezogen: der Alltag hinter den Fällen 8480 und 8485. */
const zugAnzeige = { [ANZEIGE]: quelltext('anzeige', ['neu']), [LISTE]: filmListe({ anzeige: 1 }), 'tools/mutationen/andere.json': liste([mutant(ANZEIGE, 'anzeige-9', 10), mutant(ANZEIGE, 'anzeige-1', 2)]) }
/** Der PR hat dasselbe mit den Filmen getan. */
const prFilme = { [FILME]: quelltext('film', ['neu']), [LISTE]: filmListe({ filme: 1 }) }

/** Urteil über `zug` + `kopf`, beide auf `von`. */
function urteil(zug, kopf, { von = basis, gemeinsam = [LISTE], git = (g) => g } = {}) {
  const [z, p] = [k.commit(von, zug), k.commit(von, kopf)]
  return listenBeleg({ git: git(k.klone(z)) })({ basis: von, kopf: p, gemeinsam })
}
/** Beide Seiten müssen für sich in Ordnung sein, sonst belegt der Fall nichts über den Merge. */
function nurZusammen(name, zug, kopf, soll, o = {}) {
  const von = o.von ?? basis
  for (const [seite, dateien] of [['zug', zug], ['PR', kopf]]) pruefe(`${name}: ${seite} allein ist in Ordnung`, urteil({ 'docs/x.md': 'x\n' }, dateien, { von }).frei, true)
  const u = urteil(zug, kopf, { von })
  pruefe(`${name}: zusammen nicht`, u.frei, false)
  pruefe(`${name}: Grund`, u.text, soll)
}

pruefe('verschiedene Anker derselben Liste nachgezogen: frei, geprüft ist jede Liste mit Bezug zum PR', urteil(zugAnzeige, prFilme), { frei: true, text: '1 Listen am gemergten Stand in Ordnung' })
{
  const u = urteil(zugAnzeige, { ...prFilme, [ANZEIGE]: `${quelltext('anzeige')}unten\n` }, { gemeinsam: [LISTE] })
  pruefe('ändert der PR auch die Quelle einer fremden Liste, wird die mitgeprüft', u, { frei: true, text: '2 Listen am gemergten Stand in Ordnung' })
}

// --- Überschneidung nur in Listen ---------------------------------------------------------------------------------------------------
pruefe('Listen und eine Quelldatei: nein', urteil(zugAnzeige, prFilme, { gemeinsam: [LISTE, ANZEIGE] }), { frei: false, text: 'nicht nur Mutantenlisten' })
pruefe('nurListen: eine oder mehrere Listen', nurListen([LISTE]) && nurListen([LISTE, 'tools/mutationen/andere.json']), true)
pruefe('nurListen: leer, unlesbar, Unterordner, andere Datei, gemischt', [[], null, ['tools/mutationen/a/b.json'], ['tools/mutationen/x.md'], [LISTE, 'vite.config.ts']].map(nurListen), [false, false, false, false, false])

// --- Bedingung 1: konfliktfrei ------------------------------------------------------------------------------------------------------
nurZusammen('dieselbe Listenzeile auf beiden Seiten geändert', zugAnzeige, { [LISTE]: filmListe().replace('"suche":"anzeige-5","ersetze":"x"', '"suche":"anzeige-5","ersetze":"y"') }, `1 Befunde am gemergten Stand: Konflikt in ${LISTE}`)

{
  const zweite = 'tools/mutationen/andere.json'
  const anders = (wort) => ({ [LISTE]: filmListe().replace('"ersetze":"x"', `"ersetze":"${wort}"`), [zweite]: STAND[zweite].replace('"ersetze":"x"', `"ersetze":"${wort}"`) })
  pruefe('Konflikt in zwei Listen: beide stehen im Grund', urteil(anders('zug'), anders('pr'), { gemeinsam: [LISTE, zweite] }).text, `1 Befunde am gemergten Stand: Konflikt in ${zweite}, ${LISTE}`)
}

// --- Bedingung 2: gültiges JSON, Namen, Anker ---------------------------------------------------------------------------------------
{
  const einer = JSON.stringify(mutant(FILME, 'film-1', 1))
  const von = k.commit(basis, { [LISTE]: `[\n\n\n\n${einer}\n\n\n\n]\n` })
  nurZusammen('PR setzt einen Mutanten davor, zug löscht den letzten: das Komma bleibt übrig', { [LISTE]: '[\n\n\n\n\n\n\n]\n' }, { [LISTE]: `[\n${JSON.stringify(mutant(FILME, 'film-2', 2))},\n\n\n${einer}\n\n\n\n]\n` }, /^1 Befunde am gemergten Stand: tools\/mutationen\/animationsfilme-anzeige\.json: [\s\S]*JSON/, { von })
}
{
  const neu = mutant(FILME, 'film-9', 9)
  nurZusammen('beide Seiten nehmen denselben Mutanten auf, an zwei Stellen', { [LISTE]: filmListe({ oben: [neu] }) }, { [LISTE]: filmListe({ unten: [neu] }) }, '1 Befunde am gemergten Stand: animationsfilme-anzeige.json: Name „film-9 weg“ doppelt')
}
{
  const zwilling = { ...mutant(FILME, 'film-9', 9), name: 'film-1 weg' }
  const von = k.commit(basis, { [LISTE]: filmListe({ oben: [zwilling] }) })
  const u = urteil({ ...zugAnzeige, [LISTE]: filmListe({ oben: [zwilling], anzeige: 1 }) }, { ...prFilme, [LISTE]: filmListe({ oben: [{ ...zwilling, zeile: 10 }], filme: 1 }) }, { von })
  pruefe('ein Name, der auf beiden Seiten schon doppelt ist, hält nichts auf', u.frei, true)
}
{
  // Der zweite „film-1 weg“ kommt nur von einer Seite: Das ist dort schon durch die Kette, nicht erst durch den Merge entstanden
  const zwilling = { ...mutant(FILME, 'film-9', 9), name: 'film-1 weg' }
  pruefe('Name nur im PR doppelt: hält nichts auf', urteil(zugAnzeige, { [LISTE]: filmListe({ oben: [zwilling] }) }).frei, true)
  pruefe('Name nur auf zug doppelt: hält nichts auf', urteil({ [LISTE]: filmListe({ oben: [zwilling] }) }, { [ANZEIGE]: quelltext('anzeige', ['neu']), [LISTE]: filmListe({ anzeige: 1 }), 'tools/mutationen/andere.json': '[]\n' }).frei, true)
}
{
  const namen = (...n) => JSON.stringify(n.map((name) => ({ name })))
  pruefe('neuDoppelte: zweimal, wo jede Seite einen hat', neuDoppelte(namen('a', 'b', 'a'), namen('a', 'b'), namen('a')), ['a'])
  pruefe('neuDoppelte: zweimal wie auf zug, zweimal wie am Kopf', [neuDoppelte(namen('a', 'a'), namen('a', 'a'), namen('a')), neuDoppelte(namen('a', 'a'), namen('a'), namen('a', 'a'))], [[], []])
  pruefe('neuDoppelte: dreimal, wo beide zwei haben', neuDoppelte(namen('a', 'a', 'a'), namen('a', 'a'), namen('a', 'a')), ['a'])
  pruefe('neuDoppelte: Liste auf einer Seite neu, Mutanten ohne Namen', neuDoppelte(JSON.stringify([{}, {}, { name: 'a' }]), null, JSON.stringify([{}, { name: 'a' }])), [])
}
nurZusammen('zug entfernt die Stelle, auf die ein neuer Mutant des PR zeigt', { [ANZEIGE]: quelltext('anzeige').replace('anzeige-3\n', 'anders\n'), [LISTE]: filmListe({ unten: [mutant(FILME, 'film-9', 9)] }) }, { [LISTE]: filmListe({ oben: [mutant(ANZEIGE, 'anzeige-3', 3)] }) }, `1 Befunde am gemergten Stand: ${LISTE}: „anzeige-3 weg“: nicht gefunden (${ANZEIGE}: nicht gefunden)`)

// --- Bedingung 3: getroffene Stellen, Mutantennamen, `tests` --------------------------------------------------------------------------------
// „anzeige-“ und „film-“ stehen auf jeder Zeile: Nach dem Schieben trifft die alte Nummer den Nachbarn
pruefe('zug schiebt die Datei, der Suchtext des neuen Mutanten ist eindeutig: die alte Nummer hält nichts auf', urteil(zugAnzeige, { [LISTE]: filmListe({ oben: [mutant(ANZEIGE, 'anzeige-3', 3)] }) }).frei, true)
pruefe('… ebenso mit zeilentext', urteil(zugAnzeige, { [LISTE]: filmListe({ oben: [mutant(ANZEIGE, 'anzeige-', 3, { zeilentext: 'anzeige-3' })] }) }).frei, true)
pruefe('der PR schiebt eine Datei, die neue Liste von zug nennt eindeutige Suchtexte: frei', urteil({ ...zugAnzeige, 'tools/mutationen/neu.json': liste([mutant(FILME, 'film-7', 7)]) }, prFilme).frei, true)
nurZusammen('zug schiebt die Datei, der neue mehrdeutige Mutant des PR trifft danach den Nachbarn', zugAnzeige, { [LISTE]: filmListe({ oben: [mutant(ANZEIGE, 'anzeige-', 3)] }) }, '1 Befunde am gemergten Stand: animationsfilme-anzeige.json: 1 verrutschte Anker, erlaubt 0')
nurZusammen(
  'der PR schiebt eine Datei, auf die eine neue Liste von zug mehrdeutig zeigt',
  { ...zugAnzeige, 'tools/mutationen/neu.json': liste([mutant(FILME, 'film-', 7), mutant(FILME, 'film-', 8)]) },
  prFilme,
  '1 Befunde am gemergten Stand: neu.json: 2 verrutschte Anker, erlaubt 0',
)
for (const [art, datei, name, grund] of [
  ['datei:zeile', ANZEIGE, 'anzeige.ts:3', /^1 Befunde am gemergten Stand: animationsfilme-anzeige\.json: 1 Mutantennamen mit falscher Zeilennummer/],
  ['Regel:Zeile', 'tools/daten-detektiv/regeln-probe.ts', 'DD-15:3', /^1 Befunde am gemergten Stand: animationsfilme-anzeige\.json: 1 Mutantennamen mit falscher Zeilennummer/],
]) {
  // Mehrzeilig wie manche Liste im Repo: Name und `zeile` liegen so weit auseinander, dass git beide Änderungen nimmt
  const einzeln = (n, zeile) => `[\n${JSON.stringify(mutant(FILME, 'film-1', 1))},\n{\n"name": "${n}",\n"datei": "${datei}",\n"suche": "anzeige-3",\n"ersetze": "x",\n"tests": ["t"],\n"zeile": ${zeile}\n}\n]\n`
  const von = k.commit(basis, { [datei]: quelltext('anzeige'), 'tools/mutationen/andere.json': '[]\n', [LISTE]: einzeln('Grenze', 3) })
  nurZusammen(`der PR nennt die Zeile im Namen (${art}), zug schiebt sie`, { [datei]: quelltext('anzeige', ['neu']), [LISTE]: einzeln('Grenze', 4) }, { [LISTE]: einzeln(`${name} Grenze`, 3) }, grund, { von })
}
{
  const ohne = mutant(FILME, 'film-1', 1, { tests: undefined })
  const rest = [...filmMutanten().slice(1), ...anzeigeMutanten()]
  const von = k.commit(basis, { [LISTE]: liste([ohne, ...rest]), [GRENZEN[3]]: '{"animationsfilme-anzeige.json": 1}\n' })
  const mit = mutant(FILME, 'film-1', 1)
  nurZusammen('zug senkt die Grenze für Mutanten ohne `tests`, der PR bringt noch einen', { [LISTE]: liste([mit, ...rest]), [GRENZEN[3]]: '{}\n' }, { [LISTE]: liste([mit, ...rest, mutant(FILME, 'film-9', 9, { tests: undefined })]) }, '1 Befunde am gemergten Stand: animationsfilme-anzeige.json: 1 Mutanten ohne tests-Eintrag, erlaubt 0', { von })
}
{
  const u = urteil(zugAnzeige, { [LISTE]: filmListe({ oben: [mutant(FILME, 'film-9', 9, { tests: undefined })] }), [GRENZEN[3]]: '{"animationsfilme-anzeige.json": 1}\n' })
  pruefe('hebt der PR die Grenze selbst an, zählt die von zug', u, { frei: false, text: '2 Befunde am gemergten Stand: animationsfilme-anzeige.json: 1 Mutanten ohne tests-Eintrag, erlaubt 0; animationsfilme-anzeige.json: Datei hebt auf 1, main erlaubt 0' })
}
{
  const falsche = Array.from({ length: 4 }, (_, i) => mutant(ANZEIGE, `anzeige-${i + 1}`, i + 1))
  const u = urteil({ ...zugAnzeige, [ANZEIGE]: quelltext('anderes') }, { [LISTE]: filmListe({ oben: falsche }) })
  pruefe('der Text nennt höchstens drei Befunde und die Zahl aller', [/^8 Befunde/.test(u.text), u.text.split('; ').length], [true, 3])
}

// --- Bedingung 4: nicht feststellbar heißt nein ---------------------------------------------------------------------------------------
{
  const ohne = (befehl) => (git) => (args) => {
    if (args[0] === befehl) throw new Error(`${befehl} geht nicht\nzweite Zeile`)
    return git(args)
  }
  const still = console.error
  console.error = () => {}
  pruefe('Kopf nicht zu holen', urteil(zugAnzeige, prFilme, { git: ohne('fetch') }), { frei: false, text: 'nicht feststellbar (Kopf des PR nicht lesbar)' })
  console.error = still
  pruefe('zug-Spitze nicht lesbar: nur die erste Zeile des Fehlers', urteil(zugAnzeige, prFilme, { git: ohne('rev-parse') }), { frei: false, text: 'nicht feststellbar (rev-parse geht nicht)' })
  const fehlt = urteil({ ...zugAnzeige, [GRENZEN[1]]: null }, prFilme)
  pruefe('Grenzdatei fehlt: nein, mit Grund', [fehlt.frei, /^nicht feststellbar \(/.test(fehlt.text)], [false, true])
}
{
  const kopf = k.commit(basis, prFilme)
  const [gut, schlecht] = [k.commit(basis, zugAnzeige), k.commit(basis, { ...zugAnzeige, 'tools/mutationen/neu.json': liste([mutant(FILME, 'film-', 7)]) })]
  const klon = k.klone(gut)
  const geholt = []
  let gerechnet = 0
  const beleg = listenBeleg({ git: (args) => {
    if (args[0] === 'diff') gerechnet += 1
    if (args[0] === 'fetch') geholt.push(args.slice(args.indexOf('origin') + 1))
    return klon(args)
  } })
  const lage = { basis, kopf, gemeinsam: [LISTE] }
  klon(['fetch', '-q', '--depth=1', 'origin', basis])
  pruefe('zweimal gefragt, einmal gerechnet; geholt wird nur der Kopf, die Basis liegt schon vor', [beleg(lage).frei, beleg(lage).frei, gerechnet, geholt], [true, true, 1, [[kopf]]])
  const zweiter = k.commit(basis, { [LISTE]: filmListe({ oben: [mutant(ANZEIGE, 'anzeige-', 3)] }) })
  pruefe('ein anderer Kopf an derselben Spitze wird eigens gerechnet', beleg({ ...lage, kopf: zweiter }).frei, false)
  pruefe('genannte Spitze, die nicht geholt ist: nicht feststellbar', beleg({ ...lage, spitze: schlecht }).text, /^nicht feststellbar \(git /)
  k.zugAuf(schlecht)
  sh(k.quelle, ['rev-parse', 'zug'])
  klon(['fetch', '-q', '--depth=1', 'origin', '+refs/heads/zug:refs/remotes/origin/zug'])
  pruefe('zug ist weitergerückt: neu gerechnet, das alte „frei“ gilt nicht mehr', beleg(lage), { frei: false, text: '1 Befunde am gemergten Stand: neu.json: 1 verrutschte Anker, erlaubt 0' })
  pruefe('dafür wird nichts noch einmal geholt', geholt, [[kopf], [zweiter]])
  pruefe('ein gescheiterter Versuch wird nicht gemerkt', beleg({ ...lage, spitze: schlecht }).text, /^1 Befunde/)
}

k.ende()
console.log(`zug-listen-stand.test: ${anzahl - fehler} von ${anzahl} Fällen grün`)
process.exit(fehler > 0 ? 1 : 0)
