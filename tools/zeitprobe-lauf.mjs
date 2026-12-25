/**
 * Ein Zeitpunkt der Zeitprobe (`tools/zeitprobe.mjs`): Bau, Arbeitslisten und Prüfungen im Klon mit gestellter Uhr, wie im Bestandsbau
 * (`.github/workflows/bestand-bauen.yml`). Kein Schritt bricht den Lauf ab. Ergebnis: je Prüfung ihr Schritt, Exit-Code und Befundzeilen.
 */
import { spawn } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ohneBauVariablen, ohneCiToken, ohneGeheimnisse } from './bau-umgebung.mjs'
import { roteAusListe, restSkripte } from './pr-bestand-vergleich.mjs'
import { teileListenAusgabe } from './pr-bestand-zaehlen.mjs'

/** Diese zwei schreiben den Bestand; danach lesen ihn nur noch Prüfungen. */
const BAUSCHRITTE = [
  { name: 'data:build', befehl: ['node', '--import', 'tsx', 'pipeline/build.ts'], bau: true, schreibt: true },
  { name: 'data:arbeitslisten', befehl: ['npm', 'run', 'data:arbeitslisten'], schreibt: true },
]
const EINZELN = ['data:validate', 'check:qualitaet', 'check:cr-termine', 'check:wiedervorlage']
const GLEICHZEITIG = 4

const npm = (skript) => ({ name: skript, befehl: ['npm', 'run', skript] })
const liste = (datei, name) => ({ name, befehl: ['node', 'tools/check-logic-alle.mjs', datei, name, '--alle'], liste: true })

/**
 * Alle Schritte eines Zeitpunkts in ihrer Reihenfolge; `alles` nimmt die ganze Prüfliste `check:logic` dazu. Ohne `check:extension`: Diese Tests führen die
 * Skripte in einem eigenen `vm`-Kontext aus, dessen Uhr der Vorlader nicht stellt; Test und Prüfling sähen verschiedene Tage.
 */
export function schritte(pkg, alles) {
  return [
    ...BAUSCHRITTE,
    ...[...EINZELN, ...restSkripte(pkg)].map(npm),
    liste('tools/check-bestand-liste.txt', 'check:bestand-liste'),
    ...(alles ? [liste('tools/check-logic-liste.txt', 'check:logic')] : []),
  ]
}

/** Zeilen, die einen Befund tragen. Grüne Prüfungen drucken auch erwartete Fehler ihrer Testfälle; gelesen wird darum nur bei Rot und im Bau. */
const BEFUND = /✖|^QUARANTAENE |^FEHLER|Widerspruch \(Vergleichsmodus\)|^::error|^FEHLT|Error: |ABBRUCH|abgelaufen/

export function befundzeilen(text) {
  return text.split(/\r?\n/).map((z) => z.trim()).filter((z) => BEFUND.test(z))
}

/** Die letzten Zeilen, falls eine rote Prüfung keine Befundzeile druckt (Absturz ohne Meldung). */
const ende = (text) => text.split(/\r?\n/).map((z) => z.trim()).filter(Boolean).slice(-3)

function befund(status, text, immer) {
  if (status === 0 && !immer) return { status, zeilen: [] }
  const zeilen = befundzeilen(text)
  return { status, zeilen: status === 0 || zeilen.length ? zeilen : ende(text) }
}

/**
 * Ergebnis eines Schritts als `{ [name]: { schritt, status, zeilen } }`. Eine Liste liefert jede rote Prüfung einzeln unter ihrem Dateinamen; ihr eigener
 * Eintrag ist dann grün und sagt nur, dass sie lief.
 */
export function auswerten(schritt, status, text) {
  const rote = schritt.liste && status !== 0 ? roteAusListe(text) : []
  // Rot ohne rote Prüfung: Die Liste selbst ist gescheitert (Dublette, abgelaufene Ausnahme).
  if (!rote.length) return { [schritt.name]: { schritt: schritt.name, ...befund(status, text, schritt.bau) } }
  const teile = teileListenAusgabe(text)
  const einzeln = rote.map(({ datei }) => [datei, { schritt: schritt.name, ...befund(1, teile.get(datei) ?? '') }])
  return { [schritt.name]: { schritt: schritt.name, status: 0, zeilen: [] }, ...Object.fromEntries(einzeln) }
}

/** Umgebung der Schritte: keine Geheimnisse, kein Netz, UTC wie in Actions und die Uhr um `versatz` ms vor; `vorlader` ist der Ordner der zwei Vorlader. */
export function umgebung(versatz, vorlader, basis = process.env) {
  const laden = ['uhr-versatz.cjs', 'netz-aus.cjs'].map((d) => `--require "${join(vorlader, d).replaceAll('\\', '/')}"`).join(' ')
  const sauber = ohneCiToken(ohneGeheimnisse(ohneBauVariablen(basis)))
  return { ...sauber, NODE_OPTIONS: `${basis.NODE_OPTIONS ?? ''} ${laden}`.trim(), UHR_VERSATZ_MS: String(versatz), NETZ_WIEDERHOLEN_PAUSE_S: '0', TZ: 'UTC' }
}

/** Beide Kanäle gehen in dieselbe Datei: Nur so stehen die Zeilen einer Listenprüfung unter ihrer Kopfzeile. */
async function starte([programm, ...args], cwd, env, log) {
  const ziel = openSync(log, 'w')
  const status = await new Promise((fertig) => {
    const shell = programm === 'npm' && process.platform === 'win32'
    spawn(programm === 'node' ? process.execPath : programm, args, { cwd, env, shell, windowsHide: true, stdio: ['ignore', ziel, ziel] }).on('close', fertig)
  })
  closeSync(ziel)
  return { status: status ?? 1, text: readFileSync(log, 'utf8') }
}

/**
 * Fährt jede Prüfung, die rot ist und es mit der Uhr von heute nicht war, noch einmal allein: Unter Last reißt manche Prüfung ihre Frist, und das wäre
 * kein Befund der Uhr. Es gilt der zweite Lauf. Beim ersten Durchgang (`heute` leer) trifft das jede rote: Ein Ausrutscher dort verdeckte den Befund später.
 */
async function wiederholeNeuRote(ergebnis, alle, heute, fahre) {
  for (const [name, e] of Object.entries(ergebnis)) {
    if (e.status === 0 || heute[name]?.status > 0) continue
    const schritt = alle.find((s) => s.name === name) ?? { name, befehl: ['node', '--import', 'tsx', name] }
    if (schritt.schreibt || schritt.liste) continue
    delete ergebnis[name]
    await fahre(schritt)
    ergebnis[name].schritt = e.schritt
  }
}

/**
 * Fährt alle Schritte im Klon `ort` mit der Umgebung `env` (`umgebung`) und legt die vollen Ausgaben unter `ablage` ab. `heute` ist das Ergebnis mit der
 * Uhr von heute, beim ersten Lauf leer.
 */
export async function fahrePunkt(ort, { env, alles, ablage, melde, heute = {} }) {
  const alle = schritte(JSON.parse(readFileSync(join(ort, 'package.json'), 'utf8')), alles)
  const ergebnis = {}
  mkdirSync(ablage, { recursive: true })
  const fahre = async (schritt) => {
    const beginn = performance.now()
    const log = join(ablage, `${schritt.name.replaceAll(/[:/]/g, '-')}.log`)
    const { status, text } = await starte(schritt.befehl, ort, schritt.bau ? { ...env, BAU_VERGLEICH: '1' } : env, log)
    Object.assign(ergebnis, auswerten(schritt, status, text))
    melde(`  ${schritt.name}: Exit ${status}, ${((performance.now() - beginn) / 1000).toFixed(0)} s`)
  }
  // Einer nach dem anderen: Bau und Arbeitslisten schreiben, die Listen haben ihren eigenen Pool. Die einzelnen Prüfungen lesen nur.
  for (const schritt of alle.filter((s) => s.schreibt)) await fahre(schritt)
  // Ohne Bau läse jede Prüfung den Bestand von heute.
  if (ergebnis['data:build'].status !== 0) return ergebnis
  const einzeln = alle.filter((s) => !s.schreibt && !s.liste)
  await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => {
    while (einzeln.length) await fahre(einzeln.shift())
  }))
  for (const schritt of alle.filter((s) => s.liste)) await fahre(schritt)
  await wiederholeNeuRote(ergebnis, alle, heute, fahre)
  return ergebnis
}
