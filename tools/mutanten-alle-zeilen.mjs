#!/usr/bin/env node
/**
 * Mutanten über ALLE Zeilen einer Datei (N-630, 19.12.2026). Anlass: drei Bauer (N-605, N-609, N-619) bauten sich in einer Nacht je einen
 * eigenen Generator, der über `mutantenListe` (tools/diff-mutanten.mjs) eine Liste für jede Zeile einer Datei erzeugt, mit dem Läufer fährt
 * und die Überlebenden ausgibt; das kostete je 10–20 Minuten. diff-mutanten.mjs arbeitet nur auf den geänderten Zeilen eines Diffs.
 *
 *   node tools/mutanten-alle-zeilen.mjs <datei>                      Liste erzeugen, Zahl, Tests und Mutanten (Datei:Zeile Art, Anker) nennen
 *   node tools/mutanten-alle-zeilen.mjs <datei> --tests <a,b,…>      Tests vorgeben (Pfad `*.mjs|cjs` → node, `*.ts` → tsx, sonst Shell-Befehl)
 *   node tools/mutanten-alle-zeilen.mjs <datei> --fahren             nacheinander mit tools/mutationslaeufer.mjs fahren (--timeout 20, nie parallel)
 *   node tools/mutanten-alle-zeilen.mjs <datei> --fahren --frist <s> Gesamtfrist (Standard 1800 s); danach „ungeprüft“, Exit 2
 *   node tools/mutanten-alle-zeilen.mjs <datei> --aus <liste.json>   Läuferliste (mit Kontrolle und tests) dorthin schreiben
 *   node tools/mutanten-alle-zeilen.mjs <datei> --json               maschinenlesbar: ohne --fahren die Liste, mit --fahren die Zusammenfassung
 * Ohne --tests: Namenstest und Gruppentests wie diff-mutanten (testsMitHinweis), sonst alle Tests unter tools/ und pipeline/, die die Datei importieren.
 * Mit --fahren: „Überlebende: n von m“ und je Überlebendem „Datei:Zeile Mutation“. Überlebende sind ein Hinweis (Exit 0), kein Rot; Exit 2: kein Test,
 * Läufer ohne Ergebnis, Frist abgelaufen oder die Sonde am Dateianfang blieb grün (der Test lädt die Datei nicht).
 * Das Werkzeug schreibt nie in Quelltext, nur in die --aus-Datei; die Arbeitsbaum-Wache und das Rückspiel gehören dem Läufer (nur gelesen).
 * Nie hinter einer Pipe fahren (`| head`): SIGPIPE ließe die Quelle mutiert zurück (N-273).
 */
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { blinde, mutantenListe, SONDE, sondenFuer, testsMitHinweis } from './diff-mutanten.mjs'
import { flagWache } from './flags-pruefen.mjs'

const CODE = /\.(ts|tsx|mjs|js)$/
export const STANDARD_FRIST_S = 1800
export const MUTANT_TIMEOUT_S = 20

const FLAGS = {
  name: 'mutanten-alle-zeilen.mjs',
  nutzung: 'mutanten-alle-zeilen.mjs <datei> [--tests <test,…>] [--fahren] [--frist <s>] [--json] [--aus <liste.json>]',
  bekannt: { '--tests': 1, '--fahren': 0, '--frist': 1, '--json': 0, '--aus': 1 },
}

/** Testbefehl aus einem Eintrag von --tests: Pfad auf .mjs/.cjs → node, .ts/.tsx → tsx, alles andere gilt als fertiger Befehl. */
export function testBefehl(eintrag) {
  const e = eintrag.trim()
  if (/^\S+\.[cm]js$/.test(e)) return `node ${e}`
  if (/^\S+\.tsx?$/.test(e)) return `node node_modules/tsx/dist/cli.mjs ${e}`
  return e
}

/** Tests, deren Quelltext die Datei `name` (ohne Endung) importiert; `dateien` = [{ pfad, text }] der Testkandidaten, Rückgabe sortiert (Byte-Reihenfolge). */
export function importeure(name, dateien) {
  const muster = new RegExp(`/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.[cm]?[jt]sx?)?['"]`)
  return dateien.filter((d) => muster.test(d.text)).map((d) => d.pfad).sort()
}

export const istTestDatei = (n) => /(^check-.*\.ts$|\.test\.(mjs|cjs|ts|tsx)$)/.test(n) && !/-bestand(-lauf)?\.ts$/.test(n)

/** Testkandidaten im Dateisystem (pipeline/ und tools/ unter `wurzel`) mit Text; Pfade relativ zur Wurzel. */
export function kandidaten(wurzel = '.') {
  return ['pipeline', 'tools']
    .filter((o) => existsSync(join(wurzel, o)))
    .flatMap((o) => readdirSync(join(wurzel, o)).filter(istTestDatei).map((n) => ({ pfad: `${o}/${n}`, text: readFileSync(join(wurzel, o, n), 'utf8') })))
}

/**
 * Tests der Datei: `vorgabe` (--tests) gewinnt; sonst Namens- und Gruppentests, sonst die Importeure. `gefunden` ist testsMitHinweis(datei),
 * `importeurBefehle` liefert die Importeure (beides einspeisbar). Rückgabe { tests: [Befehl] | null, herkunft }.
 */
export function testsWaehlen(vorgabe, gefunden, importeurBefehle) {
  if (vorgabe.length) return { tests: vorgabe.map(testBefehl), herkunft: '--tests' }
  if (gefunden.tests) return { tests: gefunden.tests, herkunft: 'Namens- und Gruppentest' }
  const ersatz = importeurBefehle().map(testBefehl)
  return ersatz.length ? { tests: ersatz, herkunft: 'Importeure' } : { tests: null, herkunft: 'keine' }
}

/** Läuferliste für alle Zeilen: Kontrolle (unmutiert) vorn, dann je Mutant mit `tests`. Der Anker ist `aenderungen[0].suche`. */
export function listeAllerZeilen(datei, quelle, tests) {
  const zeilen = new Set(Array.from({ length: quelle.split('\n').length }, (_, i) => i + 1))
  return [{ name: 'Kontrolle (unmutiert)', aenderungen: [], tests }, ...mutantenListe(datei, quelle, zeilen, tests)]
}

/** Eine Zeile je Mutant: `Datei:Zeile Art` und der gekürzte Anker. */
export function mutantenZeile(m) {
  const anker = m.aenderungen[0]?.suche ?? ''
  return `  ${m.name}  [Anker: ${anker.replace(/\s+/g, ' ').slice(0, 60)}]`
}

/** Zusammenfassung aus der Läufer-JSON (Einträge { name, zeile, ergebnis }): Kontrollen und Sonden zählen nicht als Mutanten. */
export function zusammenfassen(eintraege) {
  const mutanten = eintraege.filter((e) => e.zeile && !e.kontrolle && !e.name.endsWith(` ${SONDE}`))
  const lebend = mutanten.filter((e) => e.ergebnis === 'GRÜN' && !e.gleichwertig)
  const zaehle = (urteil) => mutanten.filter((e) => e.ergebnis === urteil).length
  const sondenLebend = eintraege.filter((e) => e.name.endsWith(` ${SONDE}`) && e.ergebnis === 'GRÜN').map((e) => e.name)
  return {
    gesamt: mutanten.length,
    ueberlebende: lebend.map((e) => ({ name: e.name, zeile: e.zeile })),
    gleichwertig: mutanten.filter((e) => e.ergebnis === 'GRÜN' && e.gleichwertig).length,
    ungeprueft: zaehle('ungeprüft'),
    unbrauchbar: ['nicht gefunden', 'mehrdeutig', 'wirkungslos', 'unbrauchbar'].reduce((s, u) => s + zaehle(u), 0),
    blind: blinde(sondenLebend),
  }
}

/** Ausgabezeilen der Zusammenfassung: „Überlebende: n von m“, dann je Überlebendem eine Zeile `Datei:Zeile Mutation`. */
export function ausgabeZeilen(z) {
  const zeilen = [`Überlebende: ${z.ueberlebende.length} von ${z.gesamt}`]
  for (const e of z.ueberlebende) zeilen.push(`  ${e.name}`)
  if (z.gleichwertig) zeilen.push(`gleichwertig überlebt: ${z.gleichwertig}`)
  if (z.unbrauchbar) zeilen.push(`unbrauchbar (nie getestet): ${z.unbrauchbar}`)
  if (z.ungeprueft) zeilen.push(`ungeprüft (Frist oder Abbruch): ${z.ungeprueft}`)
  for (const d of z.blind) zeilen.push(`ABBRUCH ${d}: der Test lädt die Datei nicht oder prüft Exit und Ausgabe nicht (Sonde blieb grün), keine Aussage`)
  return zeilen
}

/** Mutanten nach Testsatz gruppieren (Reihenfolge des ersten Auftretens): die Gruppen laufen nacheinander. */
export function nachTestsatz(liste) {
  const gruppen = new Map()
  for (const m of liste) {
    const schluessel = JSON.stringify(m.tests ?? [])
    if (!gruppen.has(schluessel)) gruppen.set(schluessel, [])
    gruppen.get(schluessel).push(m)
  }
  return [...gruppen.values()]
}

/** Läufer einmal fahren: liefert { eintraege, exit, ausgabe }. `spawn` ist einspeisbar (Test mit Attrappe). */
export function laeuferFahren(listePfad, jsonPfad, fristS, spawn = spawnSync) {
  const laeufer = join(dirname(fileURLToPath(import.meta.url)), 'mutationslaeufer.mjs')
  const r = spawn(process.execPath, [laeufer, listePfad, '--timeout', String(MUTANT_TIMEOUT_S), '--json', jsonPfad], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    timeout: Math.max(1, Math.floor(fristS * 1000)),
    killSignal: 'SIGTERM',
  })
  const eintraege = existsSync(jsonPfad) ? JSON.parse(readFileSync(jsonPfad, 'utf8')) : []
  return { eintraege, exit: r.status ?? (r.signal ? 130 : 2), ausgabe: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

/** Alle Gruppen nacheinander fahren; die Restfrist teilen sich die Läufe. Rückgabe { eintraege, fehler }. `jetzt` und `fahre` sind einspeisbar. */
export function alleFahren(liste, frist, jetzt = Date.now, fahre = laeuferFahren) {
  const ordner = mkdtempSync(join(tmpdir(), 'mutanten-alle-'))
  const ende = jetzt() + frist * 1000
  const eintraege = []
  try {
    let n = 0
    for (const gruppe of nachTestsatz(liste)) {
      n++
      const rest = (ende - jetzt()) / 1000
      if (rest <= 0) return { eintraege, fehler: 'Frist abgelaufen vor Lauf ' + n }
      const pfad = join(ordner, `liste-${n}.json`)
      writeFileSync(pfad, JSON.stringify(gruppe))
      const r = fahre(pfad, join(ordner, `ergebnis-${n}.json`), rest)
      eintraege.push(...r.eintraege)
      if (r.exit > 1) return { eintraege, fehler: `Läufer ohne Ergebnis (Exit ${r.exit}), nichts bewertet.\n${r.ausgabe.slice(-1500)}` }
    }
    return { eintraege, fehler: null }
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

/** Wert hinter einem Flag; null ohne das Flag. */
export function argWert(argv, flag) {
  const i = argv.indexOf(flag)
  return i < 0 ? null : argv[i + 1]
}

async function main(argv) {
  const ende = flagWache(argv, FLAGS)
  if (ende !== null) return void (process.exitCode = ende)
  const wert = Object.keys(FLAGS.bekannt).filter((f) => FLAGS.bekannt[f]).map((f) => argv.indexOf(f)).filter((i) => i >= 0).map((i) => i + 1)
  const datei = argv.find((a, i) => !a.startsWith('--') && !wert.includes(i))
  if (!datei || !CODE.test(datei) || !existsSync(datei)) return void (console.error(`Aufruf: ${FLAGS.nutzung}\nDatei fehlt oder ist kein Code (.ts/.tsx/.mjs/.js): ${datei ?? ''}`), (process.exitCode = 2))
  const name = basename(datei).replace(CODE, '')
  const vorgabe = (argWert(argv, '--tests') ?? '').split(',').filter((t) => t.trim())
  const { tests, herkunft } = testsWaehlen(vorgabe, testsMitHinweis(datei), () => importeure(name, kandidaten()))
  if (!tests) return void (console.error(`mutanten-alle-zeilen: kein Test für ${datei} gefunden (--tests angeben).`), (process.exitCode = 2))
  const quelle = readFileSync(datei, 'utf8')
  const liste = listeAllerZeilen(datei, quelle, tests)
  const aus = argWert(argv, '--aus')
  const fahrbar = liste.filter((m) => m.aenderungen.length)
  const mitSonden = [...liste, ...sondenFuer(fahrbar, (d) => readFileSync(d, 'utf8'))]
  if (aus) writeFileSync(aus, JSON.stringify(mitSonden, null, 1))
  const json = argv.includes('--json')
  if (!argv.includes('--fahren')) {
    if (json) return console.log(JSON.stringify(liste, null, 1))
    console.log(`mutanten-alle-zeilen: ${datei}: ${fahrbar.length} Mutanten über ${quelle.split('\n').length} Zeilen; Tests (${herkunft}): ${tests.join(' | ')}`)
    return fahrbar.forEach((m) => console.log(mutantenZeile(m)))
  }
  const frist = Number(argWert(argv, '--frist') ?? STANDARD_FRIST_S)
  const r = alleFahren(mitSonden, frist)
  if (r.fehler) console.error(`mutanten-alle-zeilen: ${r.fehler}`)
  const z = zusammenfassen(r.eintraege)
  const rest = fahrbar.length - z.gesamt
  if (rest > 0 && r.fehler) z.ungeprueft += rest
  if (json) console.log(JSON.stringify(z, null, 1))
  else ausgabeZeilen(z).forEach((zeile) => console.log(zeile))
  if (r.fehler || z.blind.length || z.ungeprueft) process.exitCode = 2
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
