/**
 * `npm run check:worker` (N-453, 17.12.2026): fährt die Teilschritte der Kette aus dem Skript `check:worker-schritte` (package.json, getrennt an `&&`)
 * nacheinander, in der alten Reihenfolge, und lässt nach einem roten Schritt die übrigen weiterlaufen. Vorher war es eine npm-`&&`-Kette ohne Schlusszeile:
 * Beim Halt vom 13.12.2026 (E163) nannte das Kettenlog keinen roten Test (tools/pr-kettenlog-rot.mjs fand keine bekannte Form).
 * Jetzt steht je rotem Schritt `--- <Schritt> (Exit n), letzte Zeilen:` und am Ende die Form der anderen Sammelwächter
 * `check:worker: N von M Prüfungen rot:` mit `  - <Schritt>` je Zeile (Exit 1); sind alle grün, `check:worker: M von M Prüfungen grün.`
 * Aufruf: node tools/check-worker-alle.mjs [package.json] [skriptname]  (Standard: package.json der Wurzel, check:worker-schritte)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const NAME = 'check:worker'
/** Frist je Schritt: der längste Teilschritt (tsc über den Worker) läuft deutlich unter 2 min; 10 min fangen nur einen Hänger. */
export const SCHRITT_FRIST_MS = 600_000
const ENDE_ZEILEN = 12

/** Die Teilschritte einer `&&`-Kette in Reihenfolge (getrimmt, ohne leere Teile; auch `a &&b` ohne Leerzeichen). */
export function schritteAus(kette) {
  return String(kette).split('&&').map((s) => s.trim()).filter(Boolean)
}

/** Die letzten Zeilen einer Ausgabe (ohne Leerzeilen am Ende). */
export const endeZeilen = (text, n = ENDE_ZEILEN) => String(text).split(/\r?\n/).filter((z, i, a) => z.trim() !== '' || i < a.length - 1).slice(-n)

/**
 * Fährt die Schritte. `ausfuehren(schritt)` liefert `{ status, ausgabe }`; `melde(text)` druckt Zeilen (stdout), `meldeFehler` (stderr).
 * Rückgabe: `{ rote: [{ schritt, status, ende }], anzahl }`; die Schlusszeilen druckt `schlusszeilen`.
 */
export function fuehreAus(schritte, { ausfuehren, melde = () => {} }) {
  const rote = []
  schritte.forEach((schritt, i) => {
    melde(`[${NAME} ${i + 1}/${schritte.length}] ${schritt}`)
    const { status, ausgabe } = ausfuehren(schritt)
    if (ausgabe) melde(String(ausgabe).replace(/\n$/, ''))
    if (status !== 0) rote.push({ schritt, status: status ?? 1, ende: endeZeilen(ausgabe ?? '') })
  })
  return { rote, anzahl: schritte.length }
}

/** Zeilen am Ende des Laufs in der Form der anderen Sammelwächter (tools/check-logic-alle.mjs): rot → Zeilen für stderr, grün → eine Zeile für stdout. */
export function schlusszeilen({ rote, anzahl }) {
  if (rote.length === 0) return { gruen: true, zeilen: [`${NAME}: ${anzahl} von ${anzahl} Prüfungen grün.`] }
  const zeilen = [`${NAME}: ${rote.length} von ${anzahl} Prüfungen rot:`, ...rote.map((r) => `  - ${r.schritt}`)]
  for (const r of rote) zeilen.push(`--- ${r.schritt} (Exit ${r.status}), letzte Zeilen:`, ...r.ende.map((z) => `    ${z}`))
  return { gruen: false, zeilen }
}

/** Ein Schritt als Shell-Befehl in der Wurzel; die Programme aus node_modules/.bin stehen wie unter `npm run` im Pfad. */
function ausfuehrenInWurzel(wurzel) {
  const pfad = [join(wurzel, 'node_modules', '.bin'), process.env.PATH ?? ''].join(delimiter)
  return (schritt) => {
    const r = spawnSync(schritt, { cwd: wurzel, shell: true, encoding: 'utf8', timeout: SCHRITT_FRIST_MS, maxBuffer: 64 * 1024 * 1024, windowsHide: true, env: { ...process.env, PATH: pfad } })
    const ausgabe = `${r.stdout ?? ''}${r.stderr ?? ''}`
    if (r.error) return { status: 1, ausgabe: `${ausgabe}${r.error.message}\n` }
    return { status: r.status ?? 1, ausgabe }
  }
}

function hauptlauf(argv) {
  const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
  const [paketArg = join(wurzel, 'package.json'), skript = `${NAME}-schritte`] = argv
  const paketDatei = resolve(paketArg)
  const kette = existsSync(paketDatei) ? JSON.parse(readFileSync(paketDatei, 'utf8')).scripts?.[skript] : undefined
  const schritte = typeof kette === 'string' ? schritteAus(kette) : []
  if (schritte.length === 0) {
    console.error(`${NAME}: Skript ${skript} in ${paketDatei} fehlt oder ist leer.`)
    return 1
  }
  const ergebnis = fuehreAus(schritte, { ausfuehren: ausfuehrenInWurzel(dirname(paketDatei)), melde: (t) => console.log(t) })
  const { gruen, zeilen } = schlusszeilen(ergebnis)
  for (const z of zeilen) (gruen ? console.log : console.error)(z)
  return gruen ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(hauptlauf(process.argv.slice(2)))
