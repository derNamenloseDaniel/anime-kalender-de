#!/usr/bin/env node
/**
 * Anker-Wächter für Mutationslisten (tools/mutationen/*.json): findet der Läufer (tools/mutationslaeufer.mjs)
 * jeden `suche`-Anker noch in seiner `datei`? Sonst wäre der Mutant beim Prüfer „nicht gefunden“.
 * Dieselbe Suche wie der Läufer (planeMutant), keine zweite Fassung.
 * Steht ein Suchtext auf mehreren Zeilen, reicht „auffindbar“ nicht: --alle, --diff und der Aufruf mit Listen melden zusätzlich (Exit 1) jeden Anker, der eine andere
 * Fundstelle trifft als die von der PR-Basis abgebildete, --ankern setzt ihn dorthin (tools/mutationsanker-basis.mjs; Basis: ANKER_BASIS, sonst Merge-Basis mit origin/zug bzw. origin/main).
 *
 * Aufruf: node tools/mutationsanker.mjs <liste.json>…   prüft genau diese Listen
 *         node tools/mutationsanker.mjs --alle          prüft alle Listen, Exit 1 bei totem Anker
 *         --diff                                prüft wie die PR-Vorprüfung (ankerRot) die Listen des Diffs gegen origin/main und jede Liste mit Ziel im Diff;
 *                                                       Exit 1 bei totem Anker (Wächter vor dem Push: .claude/hooks/anker-wache.js)
 *         --umhaengen (zusätzlich)                      totem Anker: enthält genau eine Quelldatei (ohne Tests) die `suche`, wird sie eingetragen;
 *                                                       mehrere Fundstellen (auch in einer Datei) oder keine: nur gemeldet, mehrdeutige mit Datei:Zeile (tools/mutationsanker-umhaengen.mjs)
 *         --schieben <datei> <ab> <n>                   seit 28.12.2026 nicht mehr nötig (--ankern fasst nur an, was sonst falsch träfe); nach einer Einfügung/Löschung in <datei>: `zeile` aller Anker dieser Datei mit Zeile >= ab um n
 *                                                       (auch negativ) in allen Listen verschieben, dann jeden verschobenen Anker auf der neuen Zeile prüfen (Exit 1 bei Abweichung);
 *                                                       Listen, die der Zweig neu anlegt (nicht im Baum von origin/zug bzw. origin/main), bleiben unberührt: sie tragen schon den Endstand; bei 0 verschobenen Ankern nennt es die Anker der Datei mit ihren Zeilen (ab ist die erste Zeile, die rutscht, in alter Zählung, nicht die Zeile nach der Einfügung; Anlass N-304)
 *         --ankern [<datei>]                            Anker, bei denen die Nummer mitentscheidet (Suchtext auf mehreren Zeilen, kein passender `zeilentext`), auf ihre Stelle setzen; sie bekommen dabei
 *                                                       einen `zeilentext` und überstehen die nächste Verschiebung. Alle anderen bleiben samt Namen unberührt: dort ist `zeile` nur ein Hinweis (tools/mutationsanker-ankern.mjs);
 *                                                       beide Listenformate (Anker oben im Mutanten oder in `aenderungen`), alle Listen auch die neuen des Zweigs, ohne Zusatzoption (N-485);
 *                                                       für verschiedene Abstände je Anker, wo --schieben nicht passt; nicht gefundene, mehrdeutige (auch ohne `zeile`) und Gleichstände zwischen gleich nahen Treffern bleiben, je eine Meldung, Exit 1; bei mehreren Fundstellen gilt nur der einzige Treffer im Nachbarbereich (30 Zeilen) der alten `zeile`, sonst Abbruch mit „mehrdeutig: <liste>#<name> Kandidaten Zeile a, b“ (N-766)
 *                                                       Steht der Suchtext auf mehreren Zeilen, folgt der Anker der Zeile von damals, auch wenn die alte Nummer zufällig noch passt (git, tools/mutationsanker-bezug.mjs, N73)
 *         --umschreiben (zusätzlich zu --ankern)        auch alle anderen Anker: Nummern samt Namen nachziehen, jedem mehrdeutigen einen `zeilentext` geben. Ändert über tausend Listen, nur als eigener PR ohne offene Nachbarn.
 *         --mit-neuen (zusätzlich zu --schieben; bei --ankern ohne Wirkung, nur angenommen)  bearbeitet auch die Listen, die der Zweig neu anlegt (N-310), statt sie auszulassen: wer nach der eigenen Einfügung
 *                                                       Anker seiner NEUEN Listen nachziehen muss, braucht sie nicht mehr von Hand zu schieben. Ohne Schalter bleibt das Auslassen (oben),
 *                                                       die Ergebniszeile nennt dann den Schalter. Nur nutzen, wenn die neue Liste vor der Einfügung geschrieben wurde; stand sie schon im Endstand, verrückt --schieben sie.
 * Anker, die nach einer Änderung der Quelle eine andere Stelle treffen als auf der Basis, zählt die Ratsche tools/mutationsanker-zeilen.mjs (Test mutationsanker-zeilen.test.mjs, Stand tools/mutationsanker-verrutscht-bekannt.json).
 * tests-alle fährt dasselbe über tools/mutationsanker-alle.test.mjs für jeden PR (Merge-Ref = Stand von main):
 * so fallen Rennen paralleler PRs auf, die der Diff-Filter unten nicht sieht.
 * Mutanten ohne `tests`-Eintrag meldet der Aufruf mit Listen als Warnung (⚠, Exit unverändert); die Ratsche steht in
 * tools/mutationsanker-ohne-tests.test.mjs (Zahl je Liste darf nur unter den Stand von origin/main sinken, neue Listen tragen `tests`; tools/ratsche-basis.mjs).
 * Im PR prüft tools/pr-vorpruefung.mjs die Listen, die der Diff neu anlegt oder ändert, und jede Liste, deren
 * Mutanten eine Datei des Diffs nennen (der Code kann dorthin gewandert sein); übrige Listen bleiben unberührt.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { flagWache } from './flags-pruefen.mjs'
import { ankerVorschlaege, mehrdeutige, umhaengenText, vorschlagZeilen } from './mutationsanker-umhaengen.mjs'
import { ankereAlle, mehrfachAnker } from './mutationsanker-ankern.mjs'
import { bezugAusGit } from './mutationsanker-bezug.mjs'
import { abweichungText, basisVergleich, setzeAbweichungen } from './mutationsanker-basis.mjs'
import { ankerDerDatei, auszulassende, neueListen, neueListenNachsatz, nullHinweis, schiebeAlle } from './mutationsanker-schieben.mjs'
import { normalisiereListe, normalisierePfad, parseListeText, planeMutant } from './mutationslaeufer.mjs'

const LISTEN_ORDNER = 'tools/mutationen/'

export const istMutationsliste = (pfad) => pfad.startsWith(LISTEN_ORDNER) && pfad.endsWith('.json') && !pfad.slice(LISTEN_ORDNER.length).includes('/')

/** Fehlerzeilen einer Liste: kaputtes JSON, fehlende Datei, Anker weg/mehrdeutig/wirkungslos. `lies(pfad)` liefert Text oder null. */
export function ankerFehler(listeName, listeText, lies, cwd = process.cwd()) {
  let liste
  try {
    const roh = parseListeText(listeText)
    // Paare [suche, ersetze] ohne Datei gehören zu mutationsprobe.mjs, nicht zum Läufer: hier nichts zu prüfen.
    if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return []
    liste = normalisiereListe(roh)
  } catch (e) {
    return [`${listeName}: ${e.message}`]
  }
  const fehler = []
  const originale = new Map()
  for (const m of liste) {
    for (const a of m.aenderungen) {
      const pfad = normalisierePfad(a.datei, cwd)
      if (originale.has(pfad)) continue
      const text = lies(a.datei)
      if (text !== null) originale.set(pfad, text) // Text statt Bytes: planeMutant wandelt sonst je Mutant die ganze Datei um
    }
  }
  for (const m of liste) {
    const fehlt = m.aenderungen.find((a) => !originale.has(normalisierePfad(a.datei, cwd)))
    if (fehlt) {
      fehler.push(`${listeName}: „${m.name}“: Datei ${fehlt.datei} fehlt`)
      continue
    }
    const plan = planeMutant(m, originale, cwd)
    if (plan.urteil) fehler.push(`${listeName}: „${m.name}“: ${plan.urteil} (${plan.detail})`)
  }
  return fehler
}

const leseDatei = (pfad) => (existsSync(pfad) ? readFileSync(pfad, 'utf8') : null)

/** Lesefunktion, die jede Datei nur einmal liest: viele Listen zeigen auf dieselbe Quelle. */
export function gemerkt(lies) {
  const texte = new Map()
  return (pfad) => {
    if (!texte.has(pfad)) texte.set(pfad, lies(pfad))
    return texte.get(pfad)
  }
}

/** Prüft die genannten Listen auf der Platte; Rückgabe { fehler, anzahl } (anzahl = geprüfte Mutanten). */
export function pruefeListen(listen, lies = leseDatei) {
  const fehler = []
  let anzahl = 0
  for (const name of listen) {
    const text = lies(name)
    if (text === null) continue
    fehler.push(...ankerFehler(name, text, lies))
    try {
      anzahl += parseListeText(text).length
    } catch {
      // schon als Fehler gemeldet
    }
  }
  return { fehler, anzahl }
}

/** Namen der Mutanten einer Liste ohne eigenen `tests`-Eintrag (dann braucht der Läufer `--test`); Kontrollen, Paar-Listen und kaputte Listen zählen nicht. */
export function ohneTestsEintrag(listeText) {
  try {
    const roh = parseListeText(listeText)
    if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return []
    return normalisiereListe(roh).filter((m) => m.aenderungen.length > 0 && !(Array.isArray(m.tests) && m.tests.length > 0)).map((m) => m.name)
  } catch {
    return []
  }
}

/** Warnzeilen „Liste: Mutant ohne tests-Eintrag“ für die genannten Listen. */
export function testsLueckenZeilen(listen, lies = leseDatei) {
  return listen.flatMap((name) => ohneTestsEintrag(lies(name) ?? '[]').map((m) => `${name}: „${m}“ ohne tests-Eintrag`))
}

/** Ratsche: `ist` = Liste -> Zahl der Mutanten ohne tests-Eintrag, `bekannt` = erlaubte Zahl je Liste (fehlt sie, gilt 0). Rückgabe: Zeilen für Listen über ihrer Grenze. */
export function ratscheLuecken(ist, bekannt) {
  return Object.entries(ist).filter(([liste, n]) => n > (bekannt[liste] ?? 0)).map(([liste, n]) => `${liste}: ${n} Mutanten ohne tests-Eintrag, erlaubt ${bekannt[liste] ?? 0}`)
}

/** Die Mutationslisten, die der Diff (Pfade) neu anlegt oder ändert; gelöschte Dateien fehlen auf der Platte und fallen weg. */
export const listenImDiff = (dateien) => dateien.filter(istMutationsliste)

// Ohne Listenordner (Kulisse, Wegwerf-Repo) gibt es nichts zu prüfen.
export const listenAufPlatte = () => !existsSync(LISTEN_ORDNER) ? [] : readdirSync(LISTEN_ORDNER).filter((n) => n.endsWith('.json')).map((n) => LISTEN_ORDNER + n)

/** Listen, deren Mutanten eine Datei des Diffs ändern: wandert der Code dorthin, stirbt sonst der Anker unbemerkt. */
export function listenMitZiel(dateien, lies = leseDatei, alle = listenAufPlatte, cwd = process.cwd()) {
  const ziele = new Set(dateien.map((d) => normalisierePfad(d, cwd)))
  return alle().filter((name) => {
    const text = lies(name)
    if (text === null) return false
    try {
      return normalisiereListe(parseListeText(text)).some((m) => m.aenderungen.some((a) => ziele.has(normalisierePfad(a.datei, cwd))))
    } catch {
      return false // kaputte oder Paar-Listen meldet ankerFehler, sobald sie im Diff stehen
    }
  })
}

/** Rote Befunde für die Listen des Diffs und die Listen, die eine Datei des Diffs zum Ziel haben (für tools/pr-vorpruefung.mjs). */
export function ankerRot(dateien, lies = leseDatei, alle = listenAufPlatte) {
  const listen = [...new Set([...listenImDiff(dateien), ...listenMitZiel(dateien, lies, alle)])]
  return pruefeListen(listen, lies).fehler.map((f) => `Mutationsanker: ${f}${/zeilentext passt|auf Zeile \d+\)$/.test(f) ? '; nachziehen: node tools/mutationsanker.mjs --ankern <datei>' : ''}`)
}

/** Meldet zu toten Ankern die Dateivorschläge; mit `umhaengen` schreibt es die eindeutigen in die Listen. Rückgabe: { geaendert, mehrdeutig } (mehrdeutig = Anker mit mehreren Fundstellen, nie umgehängt). */
function schlageVor(listen, umhaengen) {
  const dateiListe = () => {
    try {
      return execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean)
    } catch (fehler) {
      console.warn(`mutationsanker: git ls-files fehlgeschlagen (${fehler.message}), keine Vorschläge; der Befund bleibt rot`)
      return []
    }
  }
  let geaendert = 0
  let mehrdeutig = 0
  for (const name of listen) {
    const text = leseDatei(name)
    if (text === null) continue
    const vorschlaege = ankerVorschlaege(text, leseDatei, dateiListe)
    for (const z of vorschlagZeilen(name, vorschlaege)) console.error(`  → ${z}`)
    mehrdeutig += mehrdeutige(vorschlaege).length
    if (!umhaengen) continue
    const neu = umhaengenText(text, vorschlaege)
    if (neu.geaendert) writeFileSync(name, neu.text)
    geaendert += neu.geaendert
  }
  return { geaendert, mehrdeutig }
}

const BASIS_REZEPT = '  → setzen: node tools/mutationsanker.mjs --ankern <datei>; mit Absicht umgesetzt: dem Mutanten einen neuen Namen geben'

/** Meldet die mehrdeutigen Anker der Listen, die eine andere Fundstelle treffen als an der PR-Basis; Rückgabe: ihre Zahl (tote Anker meldet schon die Suche). */
function basisRot(listen, lies = gemerkt(leseDatei)) {
  const vergleich = basisVergleich(lies)
  if (!vergleich) {
    console.log('Mutationsanker (Basis): weder origin/zug noch origin/main lesbar, Fundstellen nicht verglichen')
    return 0
  }
  const zeilen = listen.flatMap((l) => vergleich.von(l).filter((e) => e.ist !== null).map((e) => abweichungText(l, e)))
  for (const z of zeilen) console.error(`  ✖ ${z}`)
  if (zeilen.length) console.error(BASIS_REZEPT)
  console.log(`Mutationsanker (Basis ${vergleich.ref}): ${zeilen.length} mehrdeutige Anker auf anderer Fundstelle`)
  return zeilen.length
}

/** --ankern, letzter Schritt (die Basis gilt vor dem Verlauf): Anker auf die abgebildete Fundstelle setzen. Rückgabe: Zahl der ohne eindeutiges Ziel gebliebenen. */
function ankereNachBasis(listen, ziel) {
  const vergleich = basisVergleich(gemerkt(leseDatei))
  if (!vergleich) return 0
  let geaendert = 0
  let offen = 0
  for (const name of listen) {
    const funde = vergleich.von(name, ziel)
    if (!funde.length) continue
    const r = setzeAbweichungen(leseDatei(name), funde, leseDatei)
    if (r.geaendert) writeFileSync(name, r.text)
    geaendert += r.geaendert
    for (const e of funde) console.log(`  ${e.soll === null ? '✖' : '→'} ${abweichungText(name, e)}`)
    offen += funde.filter((e) => e.soll === null).length
  }
  console.log(`Mutationsanker (ankern, Basis ${vergleich.ref}): ${geaendert} Anker auf die Fundstelle der Basis gesetzt, ${offen} ohne eindeutiges Ziel`)
  return offen
}

/** Wächter vor dem Push: Befunde von ankerRot für den Diff gegen origin/main (ohne origin/main: nichts zu prüfen); ANKER_BASIS ersetzt die Basis (Test im flachen CI-Checkout ohne origin/main). */
function diffRot() {
  let basis = process.env.ANKER_BASIS
  try {
    basis ||= execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    console.log('Mutationsanker (Diff): kein origin/main, nichts geprüft')
    return { rot: [], listen: [] }
  }
  const dateien = execFileSync('git', ['diff', '--name-only', '--no-renames', `${basis}..HEAD`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean)
  return { rot: ankerRot(dateien), listen: [...new Set([...listenImDiff(dateien), ...listenMitZiel(dateien)])] }
}

/** Pfade der Mutationslisten im Baum der Basis des Zweigs (erster lesbarer Ref: origin/zug, origin/main); null, wenn keiner lesbar ist. */
function basisListen() {
  for (const ref of ['origin/zug', 'origin/main']) {
    try {
      const dateien = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', LISTEN_ORDNER], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean)
      if (dateien.length) return dateien // ein Baum ohne Listen sagt nichts über „neu“
    } catch {
      // Ref fehlt: nächster
    }
  }
  return null
}

/** --ankern [<datei>]: jeden Anker, der ohne seine Nummer nicht oder falsch träfe, auf seine Stelle setzen (mit --umschreiben alle), auch in den neuen Listen des Zweigs (N-485; nicht verankerbare Anker bleiben, je eine Meldung, Exit 1). `--mit-neuen` ist hier ohne Wirkung (gilt nur für --schieben). */
function ankernMain(rest) {
  const [ziel] = rest.filter((a) => a !== MIT_NEUEN && a !== UMSCHREIBEN)
  const alles = process.argv.includes(UMSCHREIBEN)
  const listen = listenAufPlatte()
  const bezug = bezugAusGit(mehrfachAnker(listen, leseDatei, ziel ?? null))
  const r = ankereAlle(listen, leseDatei, (name, text) => writeFileSync(name, text), new Set(), ziel ?? null, bezug, alles)
  if (bezug.ohne.size) console.log(`Mutationsanker (ankern): ${bezug.ohne.size} mehrfach vorkommende Anker ohne Bezugsstand im Verlauf (dafür gilt nur die Zeilennummer)`)
  for (const f of r.fehler) console.error(`  ✖ ${f}`)
  const offen = ankereNachBasis(listen, ziel ?? null)
  console.log(`Mutationsanker (ankern): ${r.geaendert} Anker neu verankert, ${r.fehler.length} nicht verankerbar\nMutationsanker (ankern): ${r.namenMit} Namen mit datei:zeile mitgezogen, ${r.namenOhne} Mutanten mit verschobenem Anker, deren Name unberührt blieb`)
  return r.fehler.length || offen ? 1 : 0
}

/** --schieben <datei> <ab> <n>: `zeile` aller Anker der Datei ab Zeile `ab` um n verschieben, dann jeden verschobenen Anker prüfen. */
function schiebeMain(rest, mitNeuen) {
  const [ziel, ab, um] = rest.filter((a) => a !== MIT_NEUEN)
  if (!ziel || !/^\d+$/.test(ab ?? '') || !/^-?\d+$/.test(um ?? '')) {
    console.error('Aufruf: node tools/mutationsanker.mjs --schieben <datei> <ab-zeile> <n> [--mit-neuen]')
    return 2
  }
  const listen = listenAufPlatte()
  const basis = basisListen()
  const neu = auszulassende(listen, basis, mitNeuen)
  if (!basis) console.warn('mutationsanker: weder origin/zug noch origin/main lesbar, neue Listen des Zweigs werden nicht ausgelassen')
  const r = schiebeAlle(listen, ziel, Number(ab), Number(um), leseDatei, (name, text) => writeFileSync(name, text), neu)
  for (const f of r.fehler) console.error(`  ✖ ${f}`)
  if (r.geschoben === 0) for (const z of nullHinweis(ziel, ab, ankerDerDatei(listen, ziel, leseDatei))) console.error(z)
  const ausgelassen = neueListenNachsatz(neu.size, mitNeuen && basis ? neueListen(listen, basis).size : 0)
  console.log(`Mutationsanker (schieben): ${r.geschoben} Anker in ${ziel} ab Zeile ${ab} um ${um} verschoben, ${r.fehler.length} treffen nicht${ausgelassen}`)
  return r.fehler.length ? 1 : 0
}

const MIT_NEUEN = '--mit-neuen'
const UMSCHREIBEN = '--umschreiben'

/** Flags dieses Werkzeugs (N-175): alles andere lehnt flagWache ab, bevor eine Liste angefasst wird. */
const FLAGS = {
  name: 'mutationsanker.mjs',
  nutzung: 'mutationsanker.mjs [<liste.json>…] [--umhaengen] | --alle [--umhaengen] | --diff | --ankern [<datei>] [--umschreiben] [--mit-neuen] | --schieben <datei> <ab-zeile> <n> [--mit-neuen]',
  bekannt: { '--diff': 0, '--ankern': 0, '--schieben': 3, '--umhaengen': 0, '--alle': 0, [MIT_NEUEN]: 0, [UMSCHREIBEN]: 0 },
  zwischen: [MIT_NEUEN],
}

function main() {
  const ende = flagWache(process.argv.slice(2), FLAGS)
  if (ende !== null) return ende
  if (process.argv.includes('--diff')) {
    const { rot, listen } = diffRot()
    for (const f of rot) console.error(`  ✖ ${f}`)
    if (rot.length) console.error('  → Anker nachziehen: Datei, Mutant und `suche` stehen oben; Vorschläge: node tools/mutationsanker.mjs <liste.json> --umhaengen')
    const versetzt = listen.length ? basisRot(listen) : 0
    console.log(`Mutationsanker (Diff): ${rot.length} Anker nicht auffindbar`)
    return rot.length || versetzt ? 1 : 0
  }
  const ai = process.argv.indexOf('--ankern')
  if (ai !== -1) return ankernMain(process.argv.slice(ai + 1))
  const si = process.argv.indexOf('--schieben')
  if (si !== -1) return schiebeMain(process.argv.slice(si + 1), process.argv.includes(MIT_NEUEN))
  const umhaengen = process.argv.includes('--umhaengen')
  const args = process.argv.slice(2).filter((a) => a !== '--umhaengen')
  if (args.includes('--alle')) {
    const alle = listenAufPlatte()
    const lies = gemerkt(leseDatei)
    const gesamt = { fehler: [], anzahl: 0 }
    for (const name of alle) {
      const { fehler, anzahl } = pruefeListen([name], lies)
      console.log(`${name}: ${anzahl} Mutanten, ${fehler.length} ohne Anker`)
      gesamt.fehler.push(...fehler)
      gesamt.anzahl += anzahl
    }
    for (const f of gesamt.fehler) console.error(`  ✖ ${f}`)
    if (gesamt.fehler.length) {
      const { geaendert: n, mehrdeutig } = schlageVor(alle, umhaengen)
      if (n) console.log(`${n} Anker umgehängt`)
      if (mehrdeutig) console.log(`${mehrdeutig} Anker mehrdeutig, von Hand`)
    }
    const versetzt = basisRot(alle, lies)
    console.log(`Mutationsanker (alle): ${alle.length} Listen, ${gesamt.anzahl} Mutanten, ${gesamt.fehler.length} Anker nicht auffindbar`)
    return gesamt.fehler.length || versetzt ? 1 : 0
  }
  if (!args.length) {
    const basis = execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], { encoding: 'utf8' }).trim()
    const diff = execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=AM', `${basis}..HEAD`], { encoding: 'utf8' })
    args.push(...listenImDiff(diff.split('\n').filter(Boolean)))
  }
  const { fehler, anzahl } = pruefeListen(args)
  for (const f of fehler) console.error(`  ✖ ${f}`)
  if (fehler.length) {
    const { geaendert: n, mehrdeutig } = schlageVor(args, umhaengen)
    if (n) console.log(`${n} Anker umgehängt`)
    if (mehrdeutig) console.log(`${mehrdeutig} Anker mehrdeutig, von Hand`)
  }
  for (const z of testsLueckenZeilen(args)) console.error(`  ⚠ ${z}`)
  const versetzt = basisRot(args)
  console.log(`Mutationsanker: ${args.length} Listen, ${anzahl} Mutanten, ${fehler.length} Anker nicht auffindbar`)
  return fehler.length || versetzt ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main())
