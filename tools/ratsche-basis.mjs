/**
 * Basis der Ratsche tools/mutationen-ohne-tests-bekannt.json: der Stand auf origin/main, nicht die Datei des PR
 * (ein PR hob sonst zehn Listen selbst an, 3140). Die Kette checkt flach aus (nur der Merge-Commit), deshalb holt `basisImOrdner`
 * main bei Bedarf einmal nach; gelingt das nicht, bleibt die Basis null und es gilt der Vergleich mit der eigenen Datei.
 * Außerhalb des PR-Ereignisses wählt `basisRefWaehlen` den Ref (N-235, wie die Zeilen-Ratsche): Argument, sonst origin/zug bei aktivem Sammelzug und Kopf von zug, sonst origin/main.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ohneTestsEintrag, ratscheLuecken } from './mutationsanker.mjs'
import { ladeBasis } from './pr-basis.mjs'
import { leseZugAktiv } from './zug-aktiv.mjs'

export const BEKANNT_PFAD = 'tools/mutationen-ohne-tests-bekannt.json'
const FRIST_MS = 60000

export const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', timeout: FRIST_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })

/** Die Datei auf main als Objekt; null, wenn sie dort fehlt oder kein JSON-Objekt ist. */
export function leseVonMain(zeigen) {
  try {
    const stand = JSON.parse(zeigen())
    return stand && typeof stand === 'object' && !Array.isArray(stand) ? stand : null
  } catch {
    return null
  }
}

/** Erst lesen, sonst main holen und noch einmal lesen; jeder Fehler beim Holen endet in null. */
export function basisBekannt(lesen, holen) {
  const direkt = lesen()
  if (direkt) return direkt
  try {
    holen()
  } catch {
    return null
  }
  return lesen()
}

/** Basis im PR-Ereignis: die Datei im ersten Elternteil des Merge-Commits (nie das heutige origin/main); null, wenn er nicht lesbar ist. */
function basisImMergeCommit(cwd, pfad) {
  const g = (...args) => git(args, cwd)
  try {
    const sha = ladeBasis(g)
    return leseVonMain(() => git(['show', `${sha}:${pfad}`], cwd))
  } catch {
    return null
  }
}

/**
 * Basis im Git-Ordner `cwd`: im PR-Ereignis der erste Elternteil des Merge-Commits (läuft die Kette, während main weiterzieht,
 * stammen Grenze und Baum sonst aus zwei Ständen), sonst origin/main, bei flachem Checkout flach nachgeholt.
 */
export const basisImOrdner = (cwd, env = process.env, pfad = BEKANNT_PFAD, ref = 'origin/main') =>
  env.GITHUB_EVENT_NAME === 'pull_request'
    ? basisImMergeCommit(cwd, pfad)
    : basisBekannt(
        () => leseVonMain(() => git(['show', `${ref}:${pfad}`], cwd)),
        () => holeZweig(cwd, ref),
      )

/** Zeichenketten einer NUL-getrennten git-Ausgabe; eigene Grenze, weil Pfadlisten und Quelltexte über 1 MB groß werden. */
const gitGross = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', timeout: FRIST_MS, windowsHide: true, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
const getrennt = (text) => text.split('\0').filter(Boolean)

/**
 * Lesefunktion für den Baum der Basis (dieselbe wie `basisImOrdner`; `ref` muss schon geholt sein): Text oder null, wenn es die Datei dort nicht gibt. Unveränderte
 * Dateien kommen aus `lies` (Arbeitsbaum), nur geänderte aus git. null statt einer Funktion, wenn die Basis nicht lesbar ist; ein Lesefehler danach wirft.
 */
export function basisLeser(cwd, env, ref, lies) {
  const vorher = new Map()
  let stand
  try {
    stand = env.GITHUB_EVENT_NAME !== 'pull_request' ? ref : ladeBasis((...args) => git(args, cwd))
    const felder = getrennt(gitGross(['diff', '--name-status', '--no-renames', '-z', stand, '--'], cwd))
    for (let i = 0; i < felder.length; i += 2) vorher.set(felder[i + 1], felder[i] === 'A' ? null : undefined)
    for (const pfad of getrennt(gitGross(['ls-files', '--others', '--exclude-standard', '-z'], cwd))) vorher.set(pfad, null)
  } catch (e) {
    console.warn(`ratsche-basis: Baum der Basis ${stand ?? ref} nicht lesbar (${e.message.split('\n')[0]})`)
    return null
  }
  return (pfad) => {
    if (!vorher.has(pfad)) return lies(pfad)
    if (vorher.get(pfad) === undefined) vorher.set(pfad, gitGross(['show', `${stand}:${pfad}`], cwd))
    return vorher.get(pfad)
  }
}

/**
 * Basis-Ref der Ratsche außerhalb des PR-Ereignisses (dort gilt der erste Elternteil des Merge-Commits). Ein Argument gewinnt; sonst origin/zug,
 * wenn der Sammelzug aktiv ist und der Kopf von zug abstammt (Merge-Basis mit zug liegt hinter der mit main), sonst origin/main.
 * `git(args)` liefert die getrimmte Ausgabe oder null bei Fehler (gleiche Regel wie `basisWaehlen` in tools/merge-verlust-probe.mjs).
 */
export function basisRefWaehlen(argument, kopf, zugAktiv, git) {
  if (argument) return { ref: argument, grund: 'Argument' }
  if (!zugAktiv) return { ref: 'origin/main', grund: 'Standard, Sammelzug aus' }
  const mbZug = git(['merge-base', 'origin/zug', kopf])
  const mbMain = git(['merge-base', 'origin/main', kopf])
  if (mbZug && mbMain && mbZug !== mbMain && git(['merge-base', '--is-ancestor', mbMain, mbZug]) !== null) return { ref: 'origin/zug', grund: 'Kopf stammt von zug' }
  return { ref: 'origin/main', grund: 'Standard, Kopf stammt nicht von zug' }
}

/** `basisRefWaehlen` im Git-Ordner `wurzel`: liest den Schalter tools/zug-aktiv.json und fragt git (Fehler = null). `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD). */
export function basisRefImOrdner(wurzel, optionen) {
  const gitAus = (args) => {
    const r = spawnSync('git', args, { cwd: wurzel, encoding: 'utf8', timeout: FRIST_MS, windowsHide: true })
    return r.error || r.status !== 0 ? null : r.stdout.trim()
  }
  return basisRefWaehlen(optionen.argument, optionen.kopf ?? 'HEAD', leseZugAktiv(join(wurzel, 'tools', 'zug-aktiv.json')), gitAus)
}

/** Holt `origin/<zweig>` flach nach; andere Refs (Hash, HEAD~3) gibt es lokal oder nie. */
function holeZweig(cwd, ref) {
  const zweig = /^origin\/(.+)$/.exec(ref)?.[1]
  if (!zweig) throw new Error(`Basis ${ref} nicht lesbar`)
  git(['fetch', '--no-tags', '--depth=1', 'origin', `${zweig}:refs/remotes/${ref}`], cwd)
}

/** Listen, deren Wert in der eigenen Datei über dem Stand von main liegt (Anheben); neue Listen zählen ab 0. */
export const angehobeneListen = (eigen, basis) =>
  Object.entries(eigen).filter(([liste, n]) => n > (basis[liste] ?? 0)).map(([liste, n]) => `${liste}: Datei hebt auf ${n}, main erlaubt ${basis[liste] ?? 0}`)

/** Rote Zeilen der Ratsche: mit Basis gegen main (Ist und Datei dürfen nicht darüber), ohne Basis gegen die eigene Datei. */
export const ratscheRot = (ist, eigen, basis) => (basis ? [...ratscheLuecken(ist, basis), ...angehobeneListen(eigen, basis)] : ratscheLuecken(ist, eigen))

/** Logzeile zur Basis; der Rückfall auf die eigene Datei ist eine Warnung, damit ein gescheitertes Nachholen von main sichtbar bleibt. */
export const basisZeile = (basis) =>
  basis ? 'Ratsche-Basis: main (erster Elternteil des Merge-Commits bzw. origin/main)' : '⚠ WARNUNG Ratsche-Basis: eigene Datei (Basis nicht erreichbar, die Datei im PR gilt als Erlaubnis)'

/** Bestand eines Repo-Ordners: Ist je Liste, eigene Datei, Basis (samt gewähltem Ref und Grund, `basisRefImOrdner`) und die roten Zeilen. `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD). */
export function bestandPruefen(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, BEKANNT_PFAD), 'utf8'))
  const ordner = join(wurzel, 'tools', 'mutationen')
  const ist = Object.fromEntries(readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => [n, ohneTestsEintrag(readFileSync(join(ordner, n), 'utf8')).length]))
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, BEKANNT_PFAD, gewaehlt.ref)
  return { eigen, ist, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: ratscheRot(ist, eigen, basis) }
}
