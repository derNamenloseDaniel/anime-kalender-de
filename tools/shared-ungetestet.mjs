#!/usr/bin/env node
/**
 * Ratsche „ungetestete Exporte in shared/“ (04.12.2026): Zählt exportierte Funktionen in `shared/*.ts`, deren Name in keiner
 * Testdatei (`pipeline/check-*.ts|mjs`, `*.test.*` unter tools/, web/src/, pipeline/, shared/) außerhalb von Kommentaren steht.
 * Anlass: drei Bauer zählten die Zahl von Hand mit grep (51 → 48 → 46) und fanden zwei Schwächen: ein Name in einem Testkommentar
 * zählte als getestet, und „Modul kommt im Test vor, Funktion nicht“ galt gleich wie „Modul völlig unberührt“.
 * Ausgewiesen wird getrennt: `modulGetestet` (ein Test nennt das Modul als Importpfad, die Funktion aber nicht) und `unberuehrt`
 * (kein Test nennt das Modul). Die Summe (`gesamt`) und `unberuehrt` stehen in `tools/shared-ungetestet-grenzen.json` und dürfen nur sinken.
 * Zweiter Bereich seit 05.12.2026 (Q7r): `pipeline/lib/*.ts` mit derselben Zählweise; Grenzen `libGesamt` und `libUnberuehrt` in derselben Datei,
 * eigene Ausgabezeile „lib-ungetestet“. `--liste` und `--woher` zeigen beide Bereiche (Modulpfad zeigt den Bereich).
 * Bewusste Grenze: „Name kommt als Wort im Test-Code vor“ (auch in einem String) heißt getestet; ob der Test die Funktion wirklich prüft, sieht nur der Prüfer.
 *
 * Aufruf (in check:logic):
 *   node tools/shared-ungetestet.mjs [wurzel]        prüfen (Exit 1 bei Wachstum gegen die Grenzdatei oder gegen die Basis im PR-Ereignis)
 *   node tools/shared-ungetestet.mjs --liste         die ungetesteten Funktionen je Modul zeigen
 *   node tools/shared-ungetestet.mjs --woher [Modul|Funktion]  je Funktion Modul, Name, Zustand (getestet | modulGetestet | unberuehrt) und
 *                                                    bei getestet die Testdateien (höchstens drei, dazu die Gesamtzahl); Filter z. B. shared/time.ts oder addMonths
 *   node tools/shared-ungetestet.mjs --festschreiben gesunkene Werte übernehmen (erhöht nie); nur der Bestandsbau, nie ein PR
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'
import { ladeBasis } from './pr-basis.mjs'
import { NEU_ZEILE, holeMain, mitMainFehlern, netzZeile, ratscheFehlerExit, wirksameGrenzen } from './ratsche-main.mjs'
import { liesAusCommit } from './umfang-basis.mjs'
import { nenntSkript, ohneKommentar } from './skript-aufrufer-wache.mjs'

export const GRENZEN = 'tools/shared-ungetestet-grenzen.json'
const ARTEN = ['gesamt', 'unberuehrt']
/** Zweiter Bereich (Q7r): `pipeline/lib/*.ts`, gleiche Zählweise, eigene Grenzen in derselben Datei. */
export const LIB_ARTEN = ['libGesamt', 'libUnberuehrt']
const SHARED = /^shared\/[^/]+\.ts$/
const LIB = /^pipeline\/lib\/[^/]+\.ts$/
const TESTDATEI = /^(?:pipeline\/check-[^/]+\.(?:ts|mjs)|(?:tools|web\/src|pipeline|shared)\/(?:.+\/)?[^/]+\.test\.[^/]+)$/
const QUELLEN = /\.(mjs|cjs|js|mts|ts|tsx)$/
export const istSharedModul = (pfad) => SHARED.test(pfad) && !pfad.endsWith('.d.ts') && !/\.test\./.test(pfad)
export const istLibModul = (pfad) => LIB.test(pfad) && !pfad.endsWith('.d.ts') && !/\.test\./.test(pfad)
export const istTestdatei = (pfad) => TESTDATEI.test(pfad)

const exportiert = (n) => n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false
const istFunktionswert = (i) => !!i && (ts.isArrowFunction(i) || ts.isFunctionExpression(i))

/** Namen der exportierten Funktionen (`export function`, `export const f = () =>`/`function`), ohne Typen und sonstige Werte. */
export function exportierteFunktionen(pfad, text) {
  const quelle = ts.createSourceFile(pfad, text, ts.ScriptTarget.Latest, false)
  const namen = []
  for (const n of quelle.statements) {
    if (ts.isFunctionDeclaration(n) && n.name && exportiert(n)) namen.push(n.name.text)
    if (ts.isVariableStatement(n) && exportiert(n)) {
      for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name) && istFunktionswert(d.initializer)) namen.push(d.name.text)
    }
  }
  return namen
}

/** Je Testdatei: Pfad, Code ohne Kommentare und die Menge seiner Wörter. */
function testCode(dateien) {
  const liste = []
  for (const [pfad, text] of dateien) {
    if (!istTestdatei(pfad)) continue
    const code = ohneKommentar(pfad, text)
    liste.push({ pfad, code, woerter: new Set(code.match(/[\w$]+/g) ?? []) })
  }
  return liste
}

/** Eine Zeile je exportierter Funktion in shared/ (bereich 'lib': in pipeline/lib/): { modul, name, art, tests } mit art getestet | modulGetestet | unberuehrt; `tests` = Testdateien, deren Code den Namen enthält. */
export function bewerte(dateien, bereich = 'shared') {
  const istModul = bereich === 'lib' ? istLibModul : istSharedModul
  const tests = testCode(dateien)
  const zeilen = []
  for (const [pfad, text] of dateien) {
    if (!istModul(pfad)) continue
    const modulGenannt = tests.some((t) => nenntSkript(t.code, pfad))
    for (const name of exportierteFunktionen(pfad, text)) {
      const treffer = tests.filter((t) => t.woerter.has(name)).map((t) => t.pfad)
      const art = treffer.length ? 'getestet' : modulGenannt ? 'modulGetestet' : 'unberuehrt'
      zeilen.push({ modul: pfad, name, art, tests: treffer })
    }
  }
  return zeilen
}

/** Stand: { unberuehrt, modulGetestet, gesamt, funktionen, ungetestet: [{ modul, name, art }] } aus `Map Pfad → Text`. */
export function messe(dateien, bereich = 'shared') {
  const zeilen = bewerte(dateien, bereich)
  const stand = { unberuehrt: 0, modulGetestet: 0, funktionen: zeilen.length, ungetestet: [] }
  for (const { modul, name, art } of zeilen) {
    if (art === 'getestet') continue
    stand.ungetestet.push({ modul, name, art })
    stand[art]++
  }
  return { ...stand, gesamt: stand.unberuehrt + stand.modulGetestet }
}

/** Beide Bereiche in einem Stand: shared-Felder wie bisher, dazu libGesamt, libUnberuehrt, libModulGetestet, libFunktionen, libUngetestet. */
export function messeAlle(dateien) {
  const lib = messe(dateien, 'lib')
  return { ...messe(dateien), libGesamt: lib.gesamt, libUnberuehrt: lib.unberuehrt, libModulGetestet: lib.modulGetestet, libFunktionen: lib.funktionen, libUngetestet: lib.ungetestet }
}

const WOHER_MAX = 3

/** `--woher`-Zeilen: „Modul Funktion Zustand“, bei getestet „N Testdateien: …“ (höchstens drei genannt); Filter = Modulpfad oder Funktionsname, leer = alle. */
export function woherZeilen(zeilen, filter = null) {
  return zeilen
    .filter((z) => !filter || z.modul === filter || z.name === filter)
    .map((z) => {
      const kopf = `${z.modul} ${z.name} ${z.art}`
      if (z.art !== 'getestet') return kopf
      const mehr = z.tests.length > WOHER_MAX ? `, … (+${z.tests.length - WOHER_MAX})` : ''
      return `${kopf} ${z.tests.length} Testdateien: ${z.tests.slice(0, WOHER_MAX).join(', ')}${mehr}`
    })
}

/** Filter hinter `--woher` (null = alle); ein Wert mit `--` davor ist kein Filter. */
export function woherFilter(args) {
  const i = args.indexOf('--woher')
  if (i < 0) return undefined
  const wert = args[i + 1]
  return wert && !wert.startsWith('--') ? wert : null
}

/** Fehlertexte: Stand gegen die Grenzdatei und (falls vorhanden) gegen die Grenzen der Basis; `neu` = gesunkene Grenzen. */
export function gegenGrenzen(stand, erlaubt, basis = null, arten = ARTEN) {
  const fehler = []
  const neu = { ...erlaubt }
  for (const art of arten) {
    const grenze = erlaubt[art]
    if (!Number.isInteger(grenze)) fehler.push(`${GRENZEN}: „${art}“ fehlt oder ist keine Zahl.`)
    else if (stand[art] > grenze) fehler.push(`${art.startsWith('lib') ? 'pipeline/lib/' : 'shared/'}: Zähler „${art}“ steht bei ${stand[art]} statt höchstens ${grenze}: Test für die neue oder berührte Funktion schreiben (Name im Code eines Tests, nicht im Kommentar).`)
    else if (stand[art] < grenze) neu[art] = stand[art]
    if (basis && Number.isInteger(basis[art]) && grenze > basis[art]) fehler.push(`${GRENZEN}: „${art}“ ${grenze} ist höher als auf der Basis (${basis[art]}), die Grenze darf nur sinken.`)
  }
  return { fehler, neu }
}

const FRIST_MS = 60000
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: FRIST_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })

/** Grenzen auf der Basis (PR-Ereignis: `HEAD^1`, Fehler wirft); sonst null. Fehlt die Datei dort, null (neue Datei). */
export function basisGrenzen(cwd, env = process.env) {
  if (env.GITHUB_EVENT_NAME !== 'pull_request') return null
  const sha = ladeBasis((...a) => git(a, cwd))
  if (!git(['ls-tree', '--name-only', sha, GRENZEN], cwd).trim()) return null
  return JSON.parse(git(['show', `${sha}:${GRENZEN}`], cwd))
}

/** Quelldateien im Commit `ref` als Map Pfad → Text, aus dem Objektspeicher (ein `cat-file`-Prozess, kein Arbeitsbaum). */
export function dateienAm(wurzel, ref) {
  const pfade = git(['ls-tree', '-r', '-z', '--name-only', ref], wurzel).split('\0').filter((p) => p && istQuelle(p))
  const lies = liesAusCommit(wurzel, ref, pfade)
  return new Map(pfade.map((p) => [p, lies(p)]))
}

/** Ungetestete Funktionen in `jetzt`, die in `vorher` noch nicht ungetestet waren (Schlüssel Modul und Name). */
export function neueUngetestete(jetzt, vorher) {
  const alt = new Set(vorher.map((u) => `${u.modul} ${u.name}`))
  return jetzt.filter((u) => !alt.has(`${u.modul} ${u.name}`))
}

const alleUngetestet = (stand) => [...stand.ungetestet, ...stand.libUngetestet]

/**
 * Roter Zähler im PR-Ereignis: die neuen Einträge der `--liste` gegenüber origin/main ins Log, eine Zeile je Funktion (`NEU_ZEILE modul name`).
 * In der Fahrt (PR zug-fahrt → main) ordnet die Schuldsuche damit das Modul einem Zug-PR zu. Scheitert es, steht eine Warnung da (kein stilles Weglassen).
 */
export function meldeNeueGegenMain(wurzel, stand, melde = (t) => console.error(t)) {
  try {
    const main = holeMain((a) => git(a, wurzel))
    const neu = neueUngetestete(alleUngetestet(stand), alleUngetestet(messeAlle(dateienAm(wurzel, main))))
    for (const u of neu) melde(`${NEU_ZEILE} ${u.modul} ${u.name}`)
    if (!neu.length) melde(`${NEU_ZEILE} keine (der Stand von main selbst liegt über der Grenze)`)
  } catch (e) {
    melde(`⚠ WARNUNG shared-ungetestet: neue Einträge gegenüber main nicht ermittelt (${String(e?.message ?? e).split('\n')[0]}); die Schuldsuche des Zugs fällt auf Job und Dateien zurück.`)
  }
}

/** Gehört der Pfad zu den gelesenen Quelldateien (Module und Tests der Zählung)? */
export const istQuelle = (pfad) => /^(tools|pipeline|web|worker|extension|shared)\//.test(pfad) && QUELLEN.test(pfad)

/** Alle versionierten Quelldateien unter `wurzel` als Map Pfad → Text. */
export function liesDateien(wurzel) {
  const ls = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], wurzel)
  const dateien = new Map()
  for (const pfad of ls.split('\0')) {
    if (!istQuelle(pfad)) continue
    // Datei im Index, aber nicht im Arbeitsbaum (gelöscht): zählt nicht.
    if (existsSync(join(wurzel, pfad))) dateien.set(pfad, readFileSync(join(wurzel, pfad), 'utf8'))
  }
  return dateien
}

function main(wurzel) {
  const dateien = liesDateien(wurzel)
  const stand = messeAlle(dateien)
  if (stand.funktionen === 0 || stand.libFunktionen === 0) {
    console.error(`check:logic: 0 exportierte Funktionen in ${stand.funktionen === 0 ? 'shared/' : 'pipeline/lib/'} gefunden, der Wächter wäre blind.`)
    return 1
  }
  const filter = woherFilter(process.argv)
  if (filter !== undefined) {
    const zeilen = woherZeilen([...bewerte(dateien), ...bewerte(dateien, 'lib')], filter)
    if (!zeilen.length) {
      console.error(`shared-ungetestet --woher: keine exportierte Funktion zu „${filter}“ (Modulpfad wie shared/time.ts, pipeline/lib/abbruch.ts oder Funktionsname).`)
      return 1
    }
    for (const z of zeilen) console.log(z)
    return 0
  }
  if (process.argv.includes('--liste')) {
    for (const u of [...stand.ungetestet, ...stand.libUngetestet]) console.log(`${u.art.padEnd(13)} ${u.modul} ${u.name}`)
    return 0
  }
  const pfad = join(wurzel, GRENZEN)
  const erlaubt = JSON.parse(readFileSync(pfad, 'utf8'))
  const festschreiben = process.argv.includes('--festschreiben')
  let basis = null
  let wirksam = erlaubt
  try {
    basis = festschreiben ? null : basisGrenzen(wurzel)
    wirksam = festschreiben ? erlaubt : wirksameGrenzen(erlaubt, GRENZEN, { cwd: wurzel })
  } catch (e) {
    console.error(e.netz ? netzZeile(e) : `check:logic: Basis nicht lesbar (${e.message.split('\n')[0]}): kein Urteil möglich.`)
    return ratscheFehlerExit(e)
  }
  const arten = [...ARTEN, ...LIB_ARTEN]
  const { fehler: eigene, neu } = gegenGrenzen(stand, erlaubt, basis, arten)
  // Der Stand zusätzlich gegen die wirksame Grenze (bei Basis zug das Minimum mit main); „Datei angehoben“ prüft weiter die eigene Datei.
  const fehler = mitMainFehlern(eigene, gegenGrenzen(stand, wirksam, null, arten).fehler)
  for (const f of fehler) console.error(`check:logic: ${f}`)
  if (fehler.length && process.env.GITHUB_EVENT_NAME === 'pull_request' && fehler.some((f) => f.includes('Zähler'))) meldeNeueGegenMain(wurzel, stand)
  if (fehler.length) return 1
  if (festschreiben) {
    writeFileSync(pfad, JSON.stringify(neu, null, 2) + '\n')
    console.log('Gesunkene Werte übernommen.')
    return 0
  }
  const gesunken = (arten) => (arten.some((art) => neu[art] !== erlaubt[art]) ? ' Gesunken: der nächste Bestandsbau übernimmt es, im PR nicht festschreiben.' : '')
  console.log(`shared-ungetestet: ${stand.gesamt} von ${stand.funktionen} exportierten Funktionen in shared/ ohne Test (${stand.modulGetestet} im getesteten Modul, ${stand.unberuehrt} im unberührten), nur sinkend.${gesunken(ARTEN)}`)
  console.log(`lib-ungetestet: ${stand.libGesamt} von ${stand.libFunktionen} exportierten Funktionen in pipeline/lib/ ohne Test (${stand.libModulGetestet} im getesteten Modul, ${stand.libUnberuehrt} im unberührten), nur sinkend.${gesunken(LIB_ARTEN)}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const wurzel = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--woher')
  process.exit(main(wurzel ?? join(dirname(fileURLToPath(import.meta.url)), '..')))
}
