/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`), 24.12.2026: der Lint der Kette und `test-netz-wache.mjs`, nur für die Dateien des Diffs.
 * Anlass: PR 7960 verlor zwei Kettenläufe an `'DOMMatrix' is not defined` in einem neuen Test und an einem Browser-Test ohne Netzsperre.
 * Die Lint-Aufrufe stehen allein in package.json (`check:hooks`, `check:extension`): hier werden sie gelesen, nicht abgeschrieben.
 * Beide laufen immer, ohne Zeitgrenze und ohne Basisvergleich; was nicht laufen kann, ist rot.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { listenEintraege } from './liste-pruefen.mjs'

const ESLINT = 'node_modules/eslint/bin/eslint.js'
const NETZ = 'tools/test-netz-wache.mjs'
const NETZ_SELBST = /^tools\/test-netz-(?:wache\.mjs|ausnahmen\.json)$/
const KETTE = 'tools/check-logic-liste.txt'
const CODE = /\.(?:[cm]?[jt]s|[jt]sx)$/
const MIT_WERT = new Set(['-c', '--config'])

/** Ziel eines eslint-Aufrufs (Ordner, Datei oder Muster mit `*`) als Ausdruck über Repo-Pfade. */
function zielMuster(ziel) {
  const roh = ziel.replace(/\/$/, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${roh.replaceAll('*', '[^/]*')}(?:/|$)`)
}

/** Die eslint-Aufrufe aus den Skripten von package.json: `{ optionen, ziele }` je Aufruf. */
export function lintBefehle(scripts) {
  const teile = Object.values(scripts).flatMap((s) => s.split(/&&|;/)).map((t) => t.trim().split(/\s+/))
  return teile.filter(([befehl]) => befehl === 'eslint').map(([, ...args]) => {
    const optionen = []
    const ziele = []
    for (let i = 0; i < args.length; i++) {
      if (MIT_WERT.has(args[i])) optionen.push(args[i], args[++i])
      else if (args[i].startsWith('-')) optionen.push(args[i])
      else ziele.push(args[i])
    }
    return { optionen, ziele }
  })
}

/** Je Lint-Aufruf der Kette ein Lauf über die Dateien, die er träfe; ohne Datei keiner (eslint läse sonst alles). */
export function lintLaeufe(befehle, vorhanden) {
  return befehle.flatMap(({ optionen, ziele }) => {
    const muster = ziele.map(zielMuster)
    const meine = vorhanden.filter((d) => CODE.test(d) && muster.some((m) => m.test(d)))
    if (!meine.length) return []
    return [{ skript: ESLINT, name: `eslint ${[...optionen, ...ziele].join(' ')}`, args: [...optionen, '--no-warn-ignored', ...meine] }]
  })
}

/** Der Netz-Wächter über die geänderten Code-Dateien (er urteilt nur über die, die einen Browser starten); ändert sich er selbst, über alles. */
export function netzLaeufe(geaendert, vorhanden) {
  const lauf = (args) => [{ skript: NETZ, name: 'Tests gehen nicht ins Netz (test-netz-wache)', args }]
  if (geaendert.some((d) => NETZ_SELBST.test(d))) return lauf([])
  const code = vorhanden.filter((d) => CODE.test(d))
  return code.length ? lauf(['--dateien', ...code]) : []
}

/**
 * Rote Befunde. `geaendert` = Dateien des Diffs (auch gelöschte), `fahre(skript, name, args)` startet einen Lauf und liefert dessen Befunde.
 * Was die Kette nicht fährt (kein eslint in package.json, Wächter nicht in der Prüfliste), läuft auch hier nicht.
 */
export function lintNetzRot(geaendert, wurzel, fahre) {
  const da = (p) => existsSync(join(wurzel, p))
  const lies = (p) => (da(p) ? readFileSync(join(wurzel, p), 'utf8') : null)
  const vorhanden = geaendert.filter(da)
  const paket = lies('package.json')
  const liste = lies(KETTE)
  const netz = liste !== null && listenEintraege(liste).includes(NETZ)
  const laeufe = [...lintLaeufe(lintBefehle(paket ? (JSON.parse(paket).scripts ?? {}) : {}), vorhanden), ...(netz ? netzLaeufe(geaendert, vorhanden) : [])]
  return laeufe.flatMap(({ skript, name, args }) => (da(skript) ? fahre(skript, name, args) : [`${name} nicht gelaufen: ${skript} fehlt (npm ci --ignore-scripts?). Ohne Lauf gibt es kein Grün.`]))
}
