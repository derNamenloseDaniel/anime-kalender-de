/**
 * Ratschen-Grenzen gegen main bei PRs nach `zug` (08.12.2026, Fahrt-PR 6293): Der Bestandsbau senkt die Grenzdateien nur auf main
 * (`grenzen_festschreiben` in tools/commit-data.sh, 02 UTC). Ein PR nach zug sah noch die alte Zahl der Zug-Datei (libGesamt 281) und war grün,
 * obwohl main schon 139 erlaubte; rot wurde erst die Fahrt. Darum gilt bei Basis zug je Zahl das Minimum aus eigener Datei und origin/main.
 * Fehlt origin/main im Checkout (flacher Klon der Kette), wird main nachgeholt; gelingt das nicht, wirft der Helfer (fail closed, nie still grün).
 */
import { execFileSync } from 'node:child_process'
import { isAbsolute, relative, sep } from 'node:path'

const FRIST_MS = 60000
const MAIN = 'origin/main'

export const gitIn = (cwd) => (args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: FRIST_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })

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

/** origin/main als Commit; fehlt er, einmal flach nachholen. Wirft, wenn main danach noch fehlt. */
export function holeMain(git) {
  const da = () => {
    try {
      git(['rev-parse', '--verify', '--quiet', `${MAIN}^{commit}`])
      return true
    } catch {
      return false
    }
  }
  if (da()) return
  try {
    git(['fetch', '--no-tags', '--depth=1', 'origin', `main:refs/remotes/${MAIN}`])
  } catch (e) {
    throw new Error(`${MAIN} fehlt und ließ sich nicht holen (${String(e?.message ?? e).split('\n')[0]})`)
  }
  if (!da()) throw new Error(`${MAIN} fehlt auch nach dem Holen`)
}

/** Grenzdatei `pfad` auf origin/main (geholt, falls nötig); null nur, wenn die Datei dort fehlt (neue Ratsche). Jeder andere Fehler wirft. */
export function grenzenAufMain(git, pfad) {
  holeMain(git)
  if (!git(['ls-tree', '--name-only', MAIN, '--', pfad]).trim()) return null
  return JSON.parse(git(['show', `${MAIN}:${pfad}`]))
}

/**
 * Grenzen, gegen die ein Stand gemessen wird: bei Basis zug das Minimum aus `eigen` und der Datei auf origin/main, sonst `eigen`.
 * `pfad` ist relativ zur Repo-Wurzel `cwd`. Wirft (fail closed), wenn main gebraucht wird und nicht lesbar ist.
 */
export function wirksameGrenzen(eigen, pfad, { cwd, env = process.env, git = gitIn(cwd) } = {}) {
  if (!basisIstZug(env)) return eigen
  const imRepo = isAbsolute(pfad) ? relative(cwd, pfad).split(sep).join('/') : pfad
  // Grenzdatei außerhalb des Repos (Testkulisse über `--grenzen`): es gibt keine Fassung auf main. Die CI ruft die Wächter ohne `--grenzen`.
  if (imRepo.startsWith('../') || isAbsolute(imRepo)) return eigen
  return minimumGrenzen(eigen, grenzenAufMain(git, imRepo))
}

/** Wie wirksameGrenzen, aber für Wächter mit Exit-Code: null und eine rote Zeile statt Wurf (fail closed). */
export function wirksamOderNull(eigen, pfad, optionen, melde = (t) => console.error(t)) {
  try {
    return wirksameGrenzen(eigen, pfad, optionen)
  } catch (e) {
    melde(`✖ Grenze auf origin/main nicht lesbar (${String(e?.message ?? e).split('\n')[0]}): kein Urteil möglich (PR nach zug, tools/ratsche-main.mjs).`)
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

export const MAIN_HINWEIS = 'PR nach zug: die Grenze ist das Minimum aus eigener Grenzdatei und origin/main (der Bestandsbau senkt nur dort, tools/ratsche-main.mjs).'

/** Fehler der eigenen Prüfung plus die, die erst die Grenze von main zeigt (ohne Doppel); dann mit Hinweiszeile, woher die Grenze stammt. */
export function mitMainFehlern(eigene, gegenWirksam) {
  const zusaetzlich = gegenWirksam.filter((f) => !eigene.includes(f))
  return zusaetzlich.length ? [...eigene, ...zusaetzlich, MAIN_HINWEIS] : eigene
}
