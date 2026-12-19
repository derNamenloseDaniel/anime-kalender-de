/**
 * Ratschen-Grenzen gegen main bei PRs nach `zug` (08.12.2026, Fahrt-PR 6293): Der Bestandsbau senkt die Grenzdateien nur auf main
 * (`grenzen_festschreiben` in tools/commit-data.sh, 02 UTC). Ein PR nach zug sah noch die alte Zahl der Zug-Datei (libGesamt 281) und war grün,
 * obwohl main schon 139 erlaubte; rot wurde erst die Fahrt. Darum gilt bei Basis zug je Zahl das Minimum aus eigener Datei und origin/main.
 * Fehlt origin/main im Checkout (flacher Klon der Kette), wird main nachgeholt; gelingt das nicht, wirft der Helfer (fail closed, nie still grün).
 * Scheitert dabei der Abruf selbst (Netz), trägt der Fehler `netz: true`: die Wächter melden „Netz: …“ und enden mit NETZ_EXIT (3, nicht prüfbar) statt mit Exit 1.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { NETZ_EXIT } from './netz-exit.mjs'

export { NETZ_EXIT }

const FRIST_MS = 60000
const MAIN = 'origin/main'

export const gitIn = (cwd) => (args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: FRIST_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })

/** Ist der geprüfte PR einer nach `zug`? Nur im PR-Ereignis (GitHub setzt GITHUB_BASE_REF); Bestandsbau und lokale Läufe: nein. */
export const basisIstZug = (env = process.env) => env.GITHUB_EVENT_NAME === 'pull_request' && env.GITHUB_BASE_REF === 'zug'

/** Je Zahl das Minimum aus `eigen` und `main`, auch verschachtelt; Schlüssel nur in einer Seite und Nicht-Zahlen bleiben wie in `eigen`. */
export function minimumGrenzen(eigen, main) {
  if (!main || typeof main !== 'object' || Array.isArray(main)) return eigen
  const neu = Array.isArray(eigen) ? [...eigen] : { ...eigen }
  for (const [k, wert] of Object.entries(eigen)) {
    const gegen = main[k]
    if (typeof wert === 'number' && typeof gegen === 'number') neu[k] = Math.min(wert, gegen)
    else if (wert && typeof wert === 'object') neu[k] = minimumGrenzen(wert, gegen)
  }
  return neu
}

/**
 * Eigener Ref für das nachgeholte main. Nicht `refs/remotes/origin/main`: Andere Wächter der Kette (z. B. tools/stumme-pfade.mjs) prüfen anders,
 * sobald origin/main im Checkout steht; das Nachholen hier darf ihr Verhalten nicht ändern.
 */
export const EIGENER_REF = 'refs/ratsche/main'

const VERSUCHE = 3

/** Zufällige Pause 200–800 ms zwischen zwei Abrufen (Streit um `shallow.lock`: gleiche Pausen ließen alle wieder gleichzeitig starten). */
export const zufallsPause = () => (process.env.RATSCHE_PAUSE_MS === undefined ? 200 + Math.floor(Math.random() * 600) : Number(process.env.RATSCHE_PAUSE_MS))

const schlafe = (ms) => {
  if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/** Erste `fatal:`-Zeile aus der Fehlerausgabe von git, sonst die erste Zeile der Meldung. */
function fehlerZeile(e) {
  const text = `${e?.stderr ?? ''}\n${e?.message ?? e}`
  const fatal = text.split('\n').find((z) => z.startsWith('fatal:'))
  return (fatal ?? String(e?.message ?? e).split('\n')[0]).trim()
}

/**
 * Ref von main: origin/main, sonst der eigene Ref; fehlen beide, flach in den eigenen Ref holen. Wirft, wenn main danach noch fehlt.
 * Scheitert der Abruf, hat vielleicht ein gleichzeitiger Prozess main schon geholt (Rennen um `shallow.lock` im flachen Checkout): erst nachsehen,
 * dann bis zu VERSUCHE Abrufe mit zufälliger Pause (`optionen.pauseMs`; `RATSCHE_PAUSE_MS` nur für Tests).
 */
export function holeMain(git, { pauseMs = zufallsPause, versuche = VERSUCHE, schlaf = schlafe } = {}) {
  const da = (ref) => {
    try {
      git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
      return true
    } catch {
      return false
    }
  }
  for (const ref of [`refs/remotes/${MAIN}`, EIGENER_REF]) if (da(ref)) return ref
  for (let versuch = 1; ; versuch++) {
    try {
      // --refmap= (leer): sonst legt git beim Holen eines benannten Zweigs nebenbei refs/remotes/origin/main an.
      git(['fetch', '--no-tags', '--depth=1', '--refmap=', 'origin', `main:${EIGENER_REF}`])
      break
    } catch (e) {
      if (da(EIGENER_REF)) return EIGENER_REF
      if (versuch >= versuche) throw Object.assign(new Error(`${MAIN} fehlt und ließ sich nicht holen (${fehlerZeile(e)})`), { netz: true })
      schlaf(pauseMs())
    }
  }
  if (!da(EIGENER_REF)) throw new Error(`${MAIN} fehlt auch nach dem Holen`)
  return EIGENER_REF
}

/** Grenzdatei `pfad` auf main (geholt, falls nötig); null nur, wenn die Datei dort fehlt (neue Ratsche). Jeder andere Fehler wirft. */
export function grenzenAufMain(git, pfad) {
  const ref = holeMain(git)
  if (!git(['ls-tree', '--name-only', ref, '--', pfad]).trim()) return null
  return JSON.parse(git(['show', `${ref}:${pfad}`]))
}

/**
 * Grenzen, gegen die ein Stand gemessen wird: bei Basis zug das Minimum aus `eigen` und der Datei auf origin/main, sonst `eigen`.
 * `pfad` ist relativ zur Repo-Wurzel `cwd`. Wirft (fail closed), wenn main gebraucht wird und nicht lesbar ist.
 */
export function wirksameGrenzen(eigen, pfad, { cwd, env = process.env, git } = {}) {
  if (!basisIstZug(env)) return eigen
  const datei = isAbsolute(pfad) ? pfad : join(cwd, pfad)
  // Das Repo der Grenzdatei, nicht das des Werkzeugs: so prüft ein Test mit `--grenzen` in einem Wegwerf-Repo denselben Weg wie die CI.
  // Liegt die Datei in keinem Repo (Testkulisse im Temp-Ordner), gibt es keine Fassung auf main. Die CI ruft die Wächter ohne `--grenzen`.
  const wurzel = gitWurzel(dirname(datei))
  if (!wurzel) return eigen
  return minimumGrenzen(eigen, grenzenAufMain(git ?? gitIn(wurzel), relative(wurzel, datei).split(sep).join('/')))
}

/** Nächster Ordner ab `start` aufwärts mit `.git` (Ordner oder Datei bei Worktrees); null ohne Repo. */
export function gitWurzel(start) {
  for (let d = resolve(start); ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d
    if (dirname(d) === d) return null
  }
}

/** Zeile „Netz: …“ für einen gescheiterten Abruf von main: nicht prüfbar, weder Verstoß noch grün. */
export const netzZeile = (e) => `Netz: ${String(e?.message ?? e).split('\n')[0]}: nicht prüfbar, kein Urteil möglich (Exit ${NETZ_EXIT}, PR nach zug, tools/ratsche-main.mjs).`

/** Exit-Code für einen Fehler beim Lesen von main: NETZ_EXIT, wenn der Abruf selbst scheiterte (`netz`), sonst 1 (Urteil nicht möglich = rot). */
export const ratscheFehlerExit = (e) => (e?.netz === true ? NETZ_EXIT : 1)

// Ob das letzte `null` von wirksamOderNull ein Netzfehler war; die Wächter lesen es über ratscheExit() für ihren Exit-Code.
let letzterWarNetz = false

/** Exit-Code nach einem `null` von wirksamOderNull: NETZ_EXIT bei Netzfehler, sonst 1. */
export const ratscheExit = () => (letzterWarNetz ? NETZ_EXIT : 1)

/** Wie wirksameGrenzen, aber für Wächter mit Exit-Code: null und eine rote Zeile statt Wurf (fail closed); ein Netzfehler meldet „Netz: …“ (Exit über ratscheExit). */
export function wirksamOderNull(eigen, pfad, optionen, melde = (t) => console.error(t)) {
  letzterWarNetz = false
  try {
    return wirksameGrenzen(eigen, pfad, optionen)
  } catch (e) {
    letzterWarNetz = e?.netz === true
    melde(letzterWarNetz ? netzZeile(e) : `✖ Grenze auf origin/main nicht lesbar (${String(e?.message ?? e).split('\n')[0]}): kein Urteil möglich (PR nach zug, tools/ratsche-main.mjs).`)
    return null
  }
}

/** Lädt main einmal, bevor Wächter parallel laufen (sonst streiten gleichzeitige `fetch --depth=1` um `shallow.lock`); Fehler meldet später jeder Wächter selbst. */
export function vorladeMain(git, env) {
  if (!basisIstZug(env)) return false
  try {
    holeMain(git)
    return true
  } catch {
    return false
  }
}

/**
 * Präfix der Logzeilen „neue ungetestete Funktion gegenüber main“ (tools/shared-ungetestet.mjs schreibt, tools/zug.mjs liest in der Schuldsuche).
 * Steht hier, weil zug.mjs ohne `npm ci` läuft und shared-ungetestet.mjs typescript lädt.
 */
export const NEU_ZEILE = 'shared-ungetestet neu gegenüber main:'

export const MAIN_HINWEIS = 'PR nach zug: die Grenze ist das Minimum aus eigener Grenzdatei und origin/main (der Bestandsbau senkt nur dort, tools/ratsche-main.mjs).'

/** Fehler der eigenen Prüfung plus die, die erst die Grenze von main zeigt (ohne Doppel); dann mit Hinweiszeile, woher die Grenze stammt. */
export function mitMainFehlern(eigene, gegenWirksam) {
  const zusaetzlich = gegenWirksam.filter((f) => !eigene.includes(f))
  return zusaetzlich.length ? [...eigene, ...zusaetzlich, MAIN_HINWEIS] : eigene
}
