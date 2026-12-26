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
import { angehobeneListen, basisImOrdner, basisRefImOrdner } from './ratsche-basis.mjs'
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

/** Prüflisten, an die fast jeder PR anhängt: eine `zeile` darauf verrutscht zwischen zwei PRs und hält den Zug an (26.12.2026, #8213, #8229). */
export const ANGEHAENGTE_LISTEN = ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt']

/** Rote Zeilen je Anker auf eine solche Liste: `zeile` ist verboten, der Suchtext muss ohne sie eindeutig sein. `lies(datei)` liefert Text oder null. */
export function angehaengteZeilenRot(listenName, listeText, lies) {
  const roh = parseListeText(listeText)
  if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return []
  const rot = []
  for (const m of normalisiereListe(roh)) {
    for (const a of m.aenderungen.filter((x) => ANGEHAENGTE_LISTEN.includes(x.datei))) {
      const wo = `${listenName}: „${m.name}“: ${a.datei}`
      if (a.zeile !== undefined) rot.push(`${wo}: Feld \`zeile\` entfernen, die Liste wächst`)
      const quelle = lies(a.datei)
      if (quelle !== null && findeStelle(quelle, { ...a, zeile: undefined }).fehler?.startsWith('mehrdeutig')) rot.push(`${wo}: Suchtext mehrdeutig, länger fassen`)
    }
  }
  return rot
}

/** Rote Zeilen: ohne Basis zählt die eigene Datei, mit Basis darf weder das Ist noch die Datei über main liegen; neue Listen starten bei 0. */
export function zeilenRatscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([liste, n]) => n > (grenze[liste] ?? 0)).map(([liste, n]) => `${liste}: ${n} verrutschte Anker, erlaubt ${grenze[liste] ?? 0}`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
}

/** Bestand eines Repo-Ordners: Ist je Liste, eigene Datei, Basis (samt gewähltem Ref und Grund) und die roten Zeilen. `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD). */
export function verrutschtBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, VERRUTSCHT_PFAD), 'utf8'))
  const ordner = join(wurzel, 'tools', 'mutationen')
  const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  const namen = readdirSync(ordner).filter((n) => n.endsWith('.json'))
  const ist = verrutschtJeListe(namen.map((n) => `tools/mutationen/${n}`), lies)
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, VERRUTSCHT_PFAD, gewaehlt.ref)
  const fest = namen.flatMap((n) => angehaengteZeilenRot(n, lies(`tools/mutationen/${n}`), lies))
  return { eigen, ist, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: [...zeilenRatscheRot(ist, eigen, basis), ...fest] }
}
