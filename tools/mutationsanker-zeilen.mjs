/**
 * Ratsche „verrutschte Anker“ (10.12.2026): `findeStelle` (tools/mutationslaeufer.mjs) lässt einen eindeutigen Anker auch dann gelten, wenn er nicht
 * auf seiner `zeile` steht, und meldet nur einen Hinweis. Wächter und Läufer bleiben grün, bis die Quelle so weit wandert, dass der Suchtext
 * mehrdeutig wird; Mutanten treffen dann still die falsche Stelle (6381: acht Anker in shared-bereiche-tmdb-part.json). Diese Zählung nutzt dieselbe Suche
 * (`findeStelle`, keine zweite Fassung): Zahl je Liste in tools/mutationsanker-verrutscht-bekannt.json, darf nur sinken (Basis: erster Elternteil des
 * Merge-Commits; sonst origin/zug bei aktivem Sammelzug und Kopf von zug, sonst origin/main, ein Argument des Tests gewinnt; `basisRefWaehlen`, tools/ratsche-basis.mjs). Nachziehen: node tools/mutationsanker.mjs --schieben <datei> <ab> <n> (ein Abstand) bzw. --ankern [<datei>] (je Anker die Ist-Zeile).
 * Kurze Suchtexte (N-694, 19.12.2026): Ein Anker mit `suche` unter 3 Zeichen steht oft mehrfach in Nachbarzeilen; trifft er die falsche Zeile, bleiben Ratsche und mutantenname-zeile grün (N-690: `"2"` auf 234 statt 237).
 * Er braucht deshalb `kontext` (längerer Text, der den Suchtext enthält und genau auf der Zeile `zeile` stehen muss; der Läufer ignoriert das Feld). Ein falscher `kontext` ist sofort rot; kurze Anker ohne `kontext` zählt die Ratsche
 * tools/mutationsanker-kurz-bekannt.json (Zahl je Liste, darf nur sinken, gleiche Basis).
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
  return { eigen, ist, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: zeilenRatscheRot(ist, eigen, basis) }
}

export const KURZ_PFAD = 'tools/mutationsanker-kurz-bekannt.json'
/** Suchtexte unter dieser Länge gelten als kurz (mehrdeutig auf Nachbarzeilen). */
export const KURZ_LAENGE = 3

/** Ein kurzer Anker (`suche` unter 3 Zeichen) ohne gültigen `kontext` (Text mit `suche`, mindestens so lang wie die Länge-Grenze, steht auf `zeile`): `{ name, datei, suche, zeile, urteil }`, urteil `ohne` (kein kontext) oder `falsch` (kontext passt nicht zur Zeile). */
export function kurzeAnker(listeText, lies) {
  const roh = parseListeText(listeText)
  if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return []
  const funde = []
  const normal = normalisiereListe(roh) // prüft die Form; `kontext` geht dort bei der flachen Form verloren, deshalb die Roh-Anker lesen
  for (const [i, m] of normal.entries()) {
    for (const a of roh[i].aenderungen ?? [roh[i]]) {
      if (a.suche === '@ENDE' || a.suche.length >= KURZ_LAENGE) continue
      const fund = { name: m.name, datei: a.datei, suche: a.suche, zeile: a.zeile }
      if (a.kontext === undefined) {
        funde.push({ ...fund, urteil: 'ohne' })
        continue
      }
      const quelle = lies(a.datei)
      if (quelle === null) continue
      const zeileText = typeof a.zeile === 'number' ? quelle.split('\n')[a.zeile - 1] : undefined
      const ok = typeof a.kontext === 'string' && a.kontext.length >= KURZ_LAENGE && a.kontext.includes(a.suche) && zeileText?.includes(a.kontext)
      if (!ok) funde.push({ ...fund, urteil: 'falsch' })
    }
  }
  return funde
}

/** Zahl kurzer Anker ohne kontext je Liste (Schlüssel: Dateiname) und rote Zeilen zu falschem kontext (immer rot, keine Ratsche). */
export function kurzJeListe(listen, lies) {
  const ist = {}
  const falsch = []
  for (const pfad of listen) {
    const funde = kurzeAnker(lies(pfad) ?? '[]', lies)
    ist[basename(pfad)] = funde.filter((f) => f.urteil === 'ohne').length
    for (const f of funde.filter((x) => x.urteil === 'falsch')) falsch.push(`${basename(pfad)}: „${f.name}“: kontext steht nicht auf ${f.datei}: zeile ${f.zeile} (oder enthält „${f.suche}“ nicht)`)
  }
  return { ist, falsch }
}

/** Rote Zeilen der Kurz-Ratsche: Zahl je Liste darf nicht über der Basis (ohne Basis: eigene Datei) liegen, die Datei nicht über der Basis; neue Listen starten bei 0. */
export function kurzRatscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([liste, n]) => n > (grenze[liste] ?? 0)).map(([liste, n]) => `${liste}: ${n} kurze Anker (suche unter ${KURZ_LAENGE} Zeichen) ohne kontext, erlaubt ${grenze[liste] ?? 0} (Feld kontext: längerer Text der Zielzeile)`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
}

/** Bestand eines Repo-Ordners für die Kurz-Ratsche: Ist je Liste, eigene Datei, Basis, Ref und rote Zeilen (falscher kontext und Ratsche). `optionen` wie `verrutschtBestand`. */
export function kurzBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, KURZ_PFAD), 'utf8'))
  const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  const namen = readdirSync(join(wurzel, 'tools', 'mutationen')).filter((n) => n.endsWith('.json')).sort()
  const { ist, falsch } = kurzJeListe(namen.map((n) => `tools/mutationen/${n}`), lies)
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, KURZ_PFAD, gewaehlt.ref)
  return { eigen, ist, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: [...falsch, ...kurzRatscheRot(ist, eigen, basis)] }
}
