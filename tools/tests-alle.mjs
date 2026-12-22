/**
 * Führt jede `tools/*.test.mjs` und `.claude/hooks/*-test.mjs` aus: bis zu 6 gleichzeitig (`tools/arbeiterpool.mjs`), Ausgabe je Test gepuffert und alphabetisch.
 * Die langsamsten Tests starten zuerst (sonst läuft am Ende einer allein, Messung 15.10.2026: zusammen 110 s); maßgeblich sind die Messdauern aus `tools/pruef-dauern.json`
 * (17.12.2026), ohne sie die Liste `LANGSAM`.
 * Ohne `--alle` startet nach dem ersten roten Test keiner mehr, und die Zeile „Nicht gestartet (N): …“ nennt alle, die nie liefen (lief nicht ≠ fehlt); mit `--alle` laufen alle durch, am Ende steht die Liste der roten (Exit 1).
 * Alle Tests laufen unter der Bestandssperre (`tools/bestand-sperre.cjs`, wie `check:logic`); sie dürfen `public/data` nicht lesen.
 * Mit `--teil k/n` nur Teil k von n (`tools/tests-teil.mjs`, nach Messdauer ausgeglichen; die PR-Kette fährt zwei Teile in zwei Jobs, der Deploy zwei Matrix-Teile).
 * Ohne `--nachts` fehlen die Tests, die `tools/pruefung-ort.json` für die Nacht nennt; `--nachts` fährt nur sie (`npm run check:nachts`).
 * Im PR-Ereignis laufen davon die mit, deren `liest`-Datei der PR ändert (`beruehrteDateien`).
 * Läuft in `npm run check:workflows`. Eine neue Test-Datei ist damit ohne Eintrag in `package.json` dabei:
 * die lange `&&`-Kette dort war die Stelle, an der jeder PR mit neuem Test mit den anderen kollidierte.
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { laufePool, NETZ_EXIT, NETZ_PAUSE_S, nichtGestartetZeilen } from './arbeiterpool.mjs'
import { ohneCiToken } from './bau-umgebung.mjs'
import { beruehrteDateien, leseModus, leseOrt, nachOrt } from './pruefung-ort.mjs'
import { gitIn, vorladeMain } from './ratsche-main.mjs'
import { OHNE_LESER_WORKFLOWS, sperreUmgebung } from './sperre-umgebung.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { findeTests } from './tests-liste.mjs'
import { langsteZuerst, leseDauern, leseTeil, waehleTeil } from './tests-teil.mjs'

const tools = dirname(fileURLToPath(import.meta.url))
const wurzel = join(tools, '..')
// Ort jeder Prüfung (tools/pruefung-ort.mjs): ohne --nachts laufen die Nacht-Einträge nicht mit (außer der PR ändert eine ihrer Lesedateien), mit --nachts nur sie.
const modus = leseModus(process.argv)
const beruehrt = modus === 'pr' ? beruehrteDateien(wurzel) : []
const alleTests = nachOrt(findeTests(tools, wurzel), leseOrt(wurzel), 'tests', modus, (t) => `tools/${t}`, beruehrt)
const nachtsMit = alleTests.filter((t) => leseOrt(wurzel).tests?.[`tools/${t}`]?.ort === 'nachts')
if (modus === 'pr' && nachtsMit.length > 0) console.log(`tests-alle: Nacht-Tests mit berührter Lesedatei laufen im PR mit: ${nachtsMit.join(', ')}`)
const alle = process.argv.includes('--alle')
const LANGSAM = ['quellen-pr.test.mjs', 'quellen-pr-pruefung.test.mjs', 'bash-an-angehaengtes-log.test.mjs', 'commit-data.test.mjs', 'akroot-schreibziel.test.mjs', 'akroot-schreibziel-2.test.mjs', 'kopf-pruefen.test.mjs', 'ladezeiten-messen.test.mjs', 'ladezeiten-lauf.test.mjs', 'lauf-status-pillen-bild.test.mjs']
const teil = leseTeil(process.argv)
const dauer = leseDauern(wurzel, 'tests')
const tests = teil ? waehleTeil(alleTests, teil, LANGSAM, dauer) : alleTests
if (teil) console.log(`tests-alle: Teil ${teil.k}/${teil.n}, ${tests.length} von ${alleTests.length} Tests.`)

// PR nach zug: 20 Tests rufen Ratschen-Werkzeuge, die je `git fetch --depth=1 … main:refs/ratsche/main` fahren; gleichzeitig streiten sie im flachen Checkout um `shallow.lock`
// (19.12.2026: fünf rote Ketten „origin/main ließ sich nicht holen“). Einmal vorab laden, dann finden alle den Ref (tools/ratsche-main.mjs, wie check-logic-alle).
if (vorladeMain((args) => gitIn(wurzel)(args), process.env)) console.log('tests-alle: main für die Ratschen-Grenzen geladen (origin/main oder refs/ratsche/main).')

// Eigener Temp-Ordner je Lauf (N-767): alle Tests legen ihre Wegwerf-Ordner darin an, am Ende (auch bei rotem Lauf) ist er weg.
const temp = tempLauf()
const auftraege = tests.map((test) => ({ befehl: process.execPath, args: [join(tools, test)], cwd: wurzel, env: temp.umgebung(ohneCiToken(sperreUmgebung('', '', OHNE_LESER_WORKFLOWS))) }))
const { rote, gelaufen, ungestartet, veraendert } = await laufePool(auftraege, {
  wurzel,
  alle,
  // Exit 3 = „nicht prüfbar (Netz)“ (tools/netz-exit.mjs): ein Test, der das Netz braucht, läuft einmal erneut (NETZ_WIEDERHOLEN_PAUSE_S nur für Tests).
  wiederholeExit: NETZ_EXIT,
  pauseS: Number(process.env.NETZ_WIEDERHOLEN_PAUSE_S ?? NETZ_PAUSE_S),
  anfang: dauer ? langsteZuerst(tests, dauer) : LANGSAM.map((t) => tests.indexOf(t)).filter((i) => i >= 0),
  meldung: (i, sekunden) => console.log(`[tests-alle] tools/${tests[i]} (${sekunden.toFixed(1)} s)`),
})
if (rote.length > 0 && !alle) {
  console.error(`tests-alle: tools/${tests[rote[0].index]} ist ${rote[0].netz ? 'nicht prüfbar (Netz), auch nach einer Wiederholung (Exit 3), und damit rot' : 'rot'}.`)
  console.error('Weitere Fehler dahinter bleiben verdeckt. Alle roten Tests auf einmal: `node tools/tests-alle.mjs --alle`.')
  for (const z of nichtGestartetZeilen(ungestartet.map((i) => `tools/${tests[i]}`))) console.error(z)
  process.exit(rote[0].status)
}
if (rote.length > 0) {
  console.error(`tests-alle: ${rote.length} von ${tests.length} Tests rot:`)
  for (const r of rote) console.error(`  - tools/${tests[r.index]}${r.netz ? ' (nicht prüfbar (Netz))' : ''}`)
  process.exit(1)
}
if (veraendert.length > 0) process.exit(1)
console.log(`tests-alle: ${gelaufen} von ${tests.length} Tests grün.`)
