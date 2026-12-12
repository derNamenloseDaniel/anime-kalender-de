/**
 * Ratsche „verrutschte Anker“ (10.12.2026): `findeStelle` (tools/mutationslaeufer.mjs) lässt einen eindeutigen Anker auch dann gelten, wenn er nicht
 * auf seiner `zeile` steht, und meldet nur einen Hinweis. Wächter und Läufer bleiben grün, bis die Quelle so weit wandert, dass der Suchtext
 * mehrdeutig wird; Mutanten treffen dann still die falsche Stelle (6381: acht Anker in shared-bereiche-tmdb-part.json). Diese Zählung nutzt dieselbe Suche
 * (`findeStelle`, keine zweite Fassung): Zahl je Liste in tools/mutationsanker-verrutscht-bekannt.json, darf nur sinken (Basis: erster Elternteil des
 * Merge-Commits; sonst origin/zug bei aktivem Sammelzug und Kopf von zug, sonst origin/main, ein Argument des Tests gewinnt; `basisRefWaehlen`, tools/ratsche-basis.mjs). Nachziehen: node tools/mutationsanker.mjs --schieben <datei> <ab> <n> (ein Abstand) bzw. --ankern [<datei>] (je Anker die Ist-Zeile).
 * Test: tools/mutationsanker-zeilen.test.mjs.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { angehobeneListen, basisImOrdner } from './ratsche-basis.mjs'
import { leseZugAktiv } from './zug-aktiv.mjs'
import { findeStelle, normalisiereListe, parseListeText } from './mutationslaeufer.mjs'

export const VERRUTSCHT_PFAD = 'tools/mutationsanker-verrutscht-bekannt.json'

/** Je Anker der Liste, dessen Suchtext eindeutig gefunden wird, aber nicht auf `zeile` steht: `{ name, datei, soll, ist }`. `lies(datei)` liefert Text oder null. */
export function verrutschteStellen(listeText, lies) {
  const roh = parseListeText(listeText) // kaputtes JSON oder ungültiger Mutant wirft: laut statt still (ankerFehler meldet es ebenfalls)
  if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return [] // Paar-Listen gehören zu mutationsprobe.mjs, nicht zum Läufer
  const liste = normalisiereListe(roh)
  const zeilen = []
  for (const m of liste) {
    for (const a of m.aenderungen) {
      const quelle = lies(a.datei)
      if (quelle === null) continue
      const stelle = findeStelle(quelle, a)
      if (stelle.verrutscht) zeilen.push({ name: m.name, datei: a.datei, soll: stelle.verrutscht.soll, ist: stelle.verrutscht.ist })
    }
  }
  return zeilen
}

/** Zeilen „Mutant: Datei: zeile N, Anker steht auf M“ je verrutschtem Anker (Stellen: `verrutschteStellen`). */
export const verrutschteAnker = (listeText, lies) => verrutschteStellen(listeText, lies).map((v) => `„${v.name}“: ${v.datei}: zeile ${v.soll}, Anker steht auf ${v.ist}`)

/** Zahl verrutschter Anker je Liste (Schlüssel: Dateiname ohne Ordner), auch 0. `lies(pfad)` liefert Listen- und Quelltext. */
export const verrutschtJeListe = (listen, lies) => Object.fromEntries(listen.map((name) => [basename(name), verrutschteAnker(lies(name) ?? '[]', lies).length]))

/** Rote Zeilen: ohne Basis zählt die eigene Datei, mit Basis darf weder das Ist noch die Datei über main liegen; neue Listen starten bei 0. */
export function zeilenRatscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([liste, n]) => n > (grenze[liste] ?? 0)).map(([liste, n]) => `${liste}: ${n} verrutschte Anker, erlaubt ${grenze[liste] ?? 0}`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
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

/** Bestand eines Repo-Ordners: Ist je Liste, eigene Datei, Basis (samt gewähltem Ref und Grund) und die roten Zeilen. `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD). */
export function verrutschtBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, VERRUTSCHT_PFAD), 'utf8'))
  const ordner = join(wurzel, 'tools', 'mutationen')
  const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  const namen = readdirSync(ordner).filter((n) => n.endsWith('.json'))
  const ist = verrutschtJeListe(namen.map((n) => `tools/mutationen/${n}`), lies)
  const gitAus = (args) => {
    const r = spawnSync('git', args, { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
    return r.error || r.status !== 0 ? null : r.stdout.trim()
  }
  const zugAktiv = leseZugAktiv(join(wurzel, 'tools', 'zug-aktiv.json'))
  const gewaehlt = basisRefWaehlen(optionen.argument, optionen.kopf ?? 'HEAD', zugAktiv, gitAus)
  const basis = basisImOrdner(wurzel, env, VERRUTSCHT_PFAD, gewaehlt.ref)
  return { eigen, ist, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: zeilenRatscheRot(ist, eigen, basis) }
}
