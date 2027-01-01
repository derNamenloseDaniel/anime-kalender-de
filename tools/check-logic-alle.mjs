/**
 * `npm run check:logic`: führt die Prüfungen aus tools/check-logic-liste.txt mit tsx aus, bis zu 6 gleichzeitig (tools/arbeiterpool.mjs; Ausgabe je Prüfung gepuffert, in Listenreihenfolge).
 * Eine Datei je Zeile (Pfad ab Repo-Wurzel), `#` beginnt einen Kommentar. Nach dem ersten Fehler startet keine weitere Prüfung;
 * dessen Exit-Code ist der des Laufs. Mit `--alle` — und in CI (`CI=true`, 17.10.2026: sonst blieben die Prüfungen hinter der ersten roten in fremden PRs ungeprüft) — laufen alle durch, am Ende steht die Liste der roten
 * (Exit 1). Eigene Datei statt einer Kette in package.json, damit zwei PRs,
 * die je einen Check ergänzen, nicht in derselben Zeile kollidieren; die Liste führt `merge=union`
 * (.gitattributes) zusammen; die Reihenfolge ist egal, nur Dubletten sind ein Fehler (tools/liste-pruefen.mjs).
 *
 * Dieselbe Mechanik fährt `npm run check:bestand-liste` (tools/check-bestand-liste.txt): `node tools/check-logic-alle.mjs <liste> <name>`.
 *
 * **Lesespur (01.01.2027, tools/logik-spur.mjs):** `--spur <datei>` fährt jede Prüfung unter `strace`, schreibt, was sie anfasst, und endet mit Exit 0; `--ohne <datei>`
 * lässt die dort genannten Prüfungen aus (der Bestandsbau, wenn sich nur Daten bewegt haben, die sie nicht lesen).
 *
 * **Wächter (12.10.2026):** In `check:logic` darf keine Prüfung `public/data` lesen (`tools/bestand-sperre.cjs`, Zugriff auf die Sperre
 * gibt dieser Lauf per `NODE_OPTIONS` an jede Prüfung und deren Unterprozesse weiter). Der Bestand liegt oft hinter neueren Rohdaten
 * zurück; eine Prüfung, die ihn liest, macht PRs rot, die nichts dafür können. Altlasten stehen in
 * `tools/check-logic-bestand-ausnahmen.json`: mit Frist, nur die genannten Pfade, und nur, solange sie wirklich gelesen werden.
 * Die Zahl der Ausnahmen (`hoechstens`) wird nur gesenkt, nie erhöht.
 *
 * **Vollständigkeit (12.10.2026):** `check:logic` wird rot, wenn eine Prüfdatei in pipeline/ oder tools/ in keiner Prüfliste steht
 * (`tools/check-logic-vollstaendig.mjs`, bewusste Ausnahmen in `tools/check-logic-liste-ausnahmen.txt`).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dauerZeilen, laufePool, NETZ_EXIT, NETZ_PAUSE_S, POOLGROESSE } from './arbeiterpool.mjs'
import { mitCiAnmeldung, ohneBauVariablen, ohneCiToken, ohneGeheimnisse } from './bau-umgebung.mjs'
import { historieErgebnis } from './check-logic-historie.mjs'
import { NODE_SCHALTER, tempoUmgebung, waermeVor } from './lauf-tempo.mjs'
import { pruefeVollstaendig } from './check-logic-vollstaendig.mjs'
import { listenEintraege, listenFehler } from './liste-pruefen.mjs'
import { vorladeBasis } from './pr-basis.mjs'
import { vorladeMain } from './ratsche-main.mjs'
import { beruehrteDateien, leseModus, leseOrt, nachOrt } from './pruefung-ort.mjs'
import { sperreUmgebung } from './sperre-umgebung.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { dauernZeile, langsteZuerst, leseDauern, leseTeil, waehleTeil } from './tests-teil.mjs'

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Aufruf: node tools/check-logic-alle.mjs [liste] [name] [--alle] [--spur <datei>] [--ohne <datei>]\n  liste: Prüfliste (Standard tools/check-logic-liste.txt), name: Anzeigename (Standard check:logic), --alle: auch nach einem Fehler weiterlaufen.')
  process.exit(0)
}

const tools = dirname(fileURLToPath(import.meta.url))
const wurzel = join(tools, '..')
// Der Lader direkt statt `tsx/cli`: Das CLI startet je Prüfung einen zweiten Node-Prozess (gemessen 22.12.2026: rund 60 ms je Prüfung, bei 1210 Prüfungen gut 70 s).
const tsx = pathToFileURL(createRequire(join(wurzel, 'package.json')).resolve('tsx')).href
const teil = leseTeil(process.argv)
const wert = (schalter) => (process.argv.includes(schalter) ? process.argv[process.argv.indexOf(schalter) + 1] : null)
const spurZiel = wert('--spur')
const ohneDatei = wert('--ohne')
const [listeArg = 'tools/check-logic-liste.txt', name = 'check:logic'] = process.argv.slice(2).filter((a, i, alle) => !a.startsWith('--') && !['--teil', '--spur', '--ohne'].includes(alle[i - 1]))
const mitSperre = name === 'check:logic'
const ausnahmenDatei = process.env.BESTAND_AUSNAHMEN ?? join(tools, 'check-logic-bestand-ausnahmen.json')

function abbruch(text) {
  console.error(`${name}: ${text}`)
  process.exit(1)
}

/** Ausnahmen laden und gegen ihre Regeln prüfen: Höchstzahl, Frist, Datei steht in der Liste. */
function ladeAusnahmen(dateien) {
  if (!mitSperre || !existsSync(ausnahmenDatei)) return new Map()
  const roh = JSON.parse(readFileSync(ausnahmenDatei, 'utf8'))
  // UTC bleibt: Der Lauf wird ohne shared/ kopiert (wache-verdrahtung.test.mjs); die Frist endet so höchstens 2 h nach Mitternacht Berlin.
  const heute = new Date().toISOString().slice(0, 10)
  if (roh.ausnahmen.length > roh.hoechstens) abbruch(`${roh.ausnahmen.length} Ausnahmen, erlaubt höchstens ${roh.hoechstens} (${ausnahmenDatei}).`)
  for (const a of roh.ausnahmen) {
    if (!dateien.includes(a.datei)) abbruch(`Ausnahme für ${a.datei}, die nicht in der Liste steht: streichen.`)
    if (a.bis < heute) abbruch(`Die Frist der Ausnahme für ${a.datei} ist am ${a.bis} abgelaufen: Prüfung nach check:bestand verschieben.`)
  }
  return new Map(roh.ausnahmen.map((a) => [a.datei, a]))
}

/** Umgebung einer Prüfung: mit Sperre, bei einer Ausnahme mit den erlaubten Pfaden und einer Spur-Datei. */
function umgebung(datei, ausnahme, spurDatei) {
  if (!mitSperre) return ohneCiToken(ohneGeheimnisse(ohneBauVariablen()))
  return mitCiAnmeldung(sperreUmgebung(ausnahme?.erlaubt.join(','), spurDatei), datei)
}

/** Eine Ausnahme, deren Pfade nicht mehr gelesen werden, ist überflüssig: Der Wächter verlangt, sie zu streichen (Fehltext oder null). */
function pruefeAusnahmeGenutzt(ausnahme, spurDatei) {
  const gelesen = new Set(existsSync(spurDatei) ? readFileSync(spurDatei, 'utf8').split('\n').filter(Boolean) : [])
  const unnoetig = ausnahme.erlaubt.filter((p) => !gelesen.has(p))
  if (unnoetig.length) return `${name}: ${ausnahme.datei} liest ${unnoetig.join(', ')} nicht mehr: die Ausnahme (tools/check-logic-bestand-ausnahmen.json) streichen.`
  return null
}

const alleDateien = listenEintraege(readFileSync(resolve(wurzel, listeArg), 'utf8'))
// Ort jeder Prüfung (tools/pruefung-ort.mjs): ohne --nachts laufen die Nacht-Einträge nicht mit (außer der PR ändert eine ihrer Lesedateien), mit --nachts nur sie.
const modus = mitSperre ? leseModus(process.argv) : 'pr'
const beruehrt = mitSperre && modus === 'pr' ? beruehrteDateien(wurzel) : []
const dateienOrt = mitSperre ? nachOrt(alleDateien, leseOrt(wurzel), 'logik', modus, (e) => e, beruehrt) : alleDateien
// `--teil k/n` (tools/tests-teil.mjs): nach Messdauer ausgeglichen (tools/pruef-dauern.json, Art `logik`); die Teile sind disjunkt und ergeben zusammen alle (tools/check-logic-teil.test.mjs).
const dauer = mitSperre ? leseDauern(wurzel, 'logik') : null
const ohne = new Set(ohneDatei ? readFileSync(ohneDatei, 'utf8').split('\n').filter(Boolean) : [])
const dateienTeil = teil ? waehleTeil(dateienOrt, teil, [], dauer) : dateienOrt
const dateien = dateienTeil.filter((d) => !ohne.has(d))
if (mitSperre) console.log(`${name}: Ort ${modus}${teil ? `, Teil ${teil.k}/${teil.n}` : ''}, ${dateien.length} von ${alleDateien.length} Prüfungen der Liste.`)
if (mitSperre && modus === 'pr') {
  const nachtsMit = dateien.filter((d) => leseOrt(wurzel).logik?.[d]?.ort === 'nachts')
  if (nachtsMit.length > 0) console.log(`${name}: Nacht-Prüfungen mit berührter Lesedatei laufen im PR mit: ${nachtsMit.join(', ')}`)
}

if (dateien.length === 0) {
  console.error(`${name}: ${listeArg} enthält keine Prüfung.`)
  process.exit(1)
}

if (mitSperre) {
  const unverdrahtet = pruefeVollstaendig(wurzel)
  for (const f of unverdrahtet) console.error(`${name}: ${f}`)
  if (unverdrahtet.length) process.exit(1)
}

const historie = historieErgebnis(wurzel)
if (historie.warnung) console.warn(`${name}: ${historie.warnung}`)
else console.log(`${name}: ${historie.zeile}`)

const listenProbleme = listenFehler(alleDateien, listeArg)
if (listenProbleme.length) {
  for (const p of listenProbleme) console.error(`${name}: ${p}`)
  process.exit(1)
}

const alle = process.argv.includes('--alle') || process.env.CI === 'true'
const ausnahmen = ladeAusnahmen(alleDateien)
// Eigener Temp-Ordner je Lauf (N-767): alle Prüfungen legen ihre Wegwerf-Ordner darin an, am Ende (auch bei rotem Lauf) ist er weg.
const temp = tempLauf()
const spurOrdner = mkdtempSync(join(tmpdir(), 'bestand-spur-'))

// Nur check:logic: check:bestand läuft nach dem Bau und liest den echten Bestand.
// Unter der Spur kein geteilter Auszug (AK_LAUF_SPEICHER): Sonst läse nur die erste Prüfung die Rohdaten selbst.
const tempo = mitSperre && !spurZiel ? tempoUmgebung(temp.ordner) : {}
const spur = spurZiel ? await import('./logik-spur.mjs') : null
const spurVon = (i) => join(spurOrdner, `strace-${i}.txt`)

/** Ein Auftrag je Prüfung; die Spur-Datei ist je Prüfung eigen, weil Prüfungen gleichzeitig laufen. */
const auftraege = dateien.map((datei, i) => {
  const spurDatei = join(spurOrdner, `spur-${i}.txt`)
  const auftrag = {
    befehl: process.execPath,
    args: [...NODE_SCHALTER, '--import', tsx, datei],
    cwd: wurzel,
    env: { ...temp.umgebung(umgebung(datei, ausnahmen.get(datei), spurDatei)), ...tempo },
    nachher: () => (ausnahmen.has(datei) ? pruefeAusnahmeGenutzt(ausnahmen.get(datei), spurDatei) : null),
  }
  return spur ? spur.unterSpur(auftrag, spurVon(i)) : auftrag
})

const gitInWurzel = (...args) => execFileSync('git', args, { cwd: wurzel, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
const geladeneBasis = vorladeBasis(gitInWurzel, process.env)
if (geladeneBasis) console.log(`${name}: PR-Basis ${geladeneBasis.slice(0, 7)} vor den parallelen Prüfungen geladen.`)
// PR nach zug: die Ratschen messen zusätzlich gegen die Grenzdateien auf origin/main (tools/ratsche-main.mjs); einmal laden statt sechsmal parallel.
if (vorladeMain((args) => gitInWurzel(...args), process.env)) console.log(`${name}: main für die Ratschen-Grenzen geladen (origin/main oder refs/ratsche/main).`)

// Neben den ersten (langen) Prüfungen her, der Lauf wartet nicht darauf.
const warm = mitSperre && !spur ? waermeVor(dateien, { wurzel, ordner: join(temp.ordner, 'vorwaermen'), lader: tsx, env: { ...temp.umgebung(umgebung('')), ...tempo } }) : null

const { rote, gelaufen, veraendert, sekunden } = await laufePool(auftraege, {
  wurzel,
  alle,
  // Eine mehr als Kerne: Einige Prüfungen warten nur (die Wartezeit ist ihr Prüfgegenstand), ihr Kern stünde sonst still.
  n: Math.min(6, POOLGROESSE + 1),
  // Exit 3 = „nicht prüfbar (Netz)“ (tools/tmdb-bilddatum-bestand.mjs): einmal wiederholen; bleibt er, rot mit eigener Zeile (NETZ_WIEDERHOLEN_PAUSE_S nur für Tests).
  wiederholeExit: NETZ_EXIT,
  pauseS: Number(process.env.NETZ_WIEDERHOLEN_PAUSE_S ?? NETZ_PAUSE_S),
  // Längste zuerst nach Messdauer, sonst liefe eine lange Prüfung am Ende allein.
  anfang: langsteZuerst(dateien, dauer),
  meldung: (i) => console.log(`[${name} ${i + 1}/${dateien.length}] ${dateien[i]}`),
  // N-207: Eine grüne Prüfung ohne eigene Ergebniszeile bekäme im Kettenlog-Auszug (tools/pr-kettenlog.mjs) gar keine Zeile.
  stummZeile: (i) => `[${name} ${i + 1}/${dateien.length}] ${dateien[i]}: ok (Prüfung druckte keine eigene Ergebniszeile)`,
})
await warm
if (spur) {
  // Messung, kein Urteil: Rote Prüfungen stehen in der Spur (dort „läuft immer“) und werden vom eigentlichen Lauf gemeldet.
  await schreibeSpur()
  process.exit(0)
}
// Nur in der CI: Spitzenreiter der Laufzeit (Sammler-PRs brechen bei zu langer Prüfung ab, tools/quellen-pruefen.sh).
if (process.env.CI === 'true') for (const z of dauerZeilen(dateien, sekunden)) console.log(`${name} Dauer: ${z}`)
// Alle Dauern in einer Zeile: Quelle für tools/pruef-dauern.mjs (Teilung nach Messdauer).
if (process.env.CI === 'true' && mitSperre) console.log(dauernZeile(name, dateien, sekunden))
/** Spur aller gelaufenen Prüfungen; ein Rot zählt mit seinem Exit-Code, so läuft die Prüfung im Bau immer mit. */
async function schreibeSpur() {
  const { dateiStaende } = await import('./logik-beleg.mjs')
  const status = new Map(rote.map((r) => [r.index, r.status]))
  const ergebnisse = dateien.map((datei, i) => ({ datei, i })).filter(({ i }) => existsSync(spurVon(i))).map(({ datei, i }) => ({ datei, status: status.get(i) ?? 0, text: readFileSync(spurVon(i), 'utf8') }))
  writeFileSync(spurZiel, JSON.stringify(spur.spurBauen(ergebnisse, realpathSync(wurzel), dateiStaende(wurzel), Date.now())))
  console.log(`${name}: Lesespur für ${ergebnisse.length} von ${dateien.length} Prüfungen nach ${spurZiel} geschrieben.`)
}

/** Die roten Prüfungen mit ihren letzten Ausgabezeilen: Erwartete Fehler anderer Prüfungen drucken ✖ wie echte, die Liste am Ende ist die verlässliche Stelle. */
function meldeRote() {
  for (const r of rote) {
    if (r.netz) console.error(`${name}: ${dateien[r.index]}: nicht prüfbar (Netz), auch nach einer Wiederholung (Exit ${r.status}); kein Urteil, kein Verstoß, ROT.`)
    console.error(`--- ${dateien[r.index]} (Exit ${r.status}), letzte Zeilen:`)
    for (const z of r.ende) console.error(`    ${z}`)
  }
}

rmSync(spurOrdner, { recursive: true, force: true })
if (rote.length > 0 && !alle) {
  meldeRote()
  console.error(`${name}: ${dateien[rote[0].index]} ist ${rote[0].netz ? 'nicht prüfbar (Netz) und damit rot' : 'rot'} (${gelaufen - rote.length} von ${dateien.length} Prüfungen grün gelaufen).`)
  console.error(`Weitere Fehler dahinter bleiben verdeckt. Alle roten Prüfungen auf einmal: \`npm run ${mitSperre ? 'check:logic' : 'check:bestand-liste'} -- --alle\`.`)
  process.exit(rote[0].status)
}
if (rote.length > 0) {
  console.error(`${name}: ${rote.length} von ${dateien.length} Prüfungen rot:`)
  for (const r of rote) console.error(`  - ${dateien[r.index]}${r.netz ? ' (nicht prüfbar (Netz))' : ''}`)
  meldeRote()
  process.exit(1)
}
if (veraendert.length > 0) process.exit(1)
console.log(`${name}: ${dateien.length} von ${dateien.length} Prüfungen grün.`)
