/**
 * Ratsche „verrutschte Anker“ (10.12.2026, seit 28.12.2026 gegen die Basis): Trifft ein Mutant nach der Änderung einer Quelldatei eine andere Stelle als vorher?
 * Die Nummer `zeile` allein ist kein Befund mehr: Steht der Suchtext auf einer einzigen Zeile, ist sie nur ein Hinweis (`findeStelle`, tools/mutationslaeufer.mjs).
 * Gefährlich sind Suchtexte auf mehreren Zeilen. Nach einer Verschiebung kann die alte Nummer zufällig auf einen Nachbarn zeigen, oder die gemeinte Zeile
 * verschwindet und der Nachbar ist die einzige Fundstelle. Beides sieht man dem Eintrag nicht an, nur dem Vergleich mit der Basis: Die Zeile von dort wird auf die
 * neue Quelle abgebildet (`zielZeile`, tools/mutationsanker-bezug.mjs) und muss die Fundzeile sein. Einträge mit `zeilentext` sagen selbst, welche Stelle gemeint
 * ist; neue oder geänderte Einträge hat ihr Autor gesetzt. Beide werden nicht verglichen. Tote Anker meldet der Anker-Wächter (tools/mutationsanker.mjs).
 * Zahl je Liste in tools/mutationsanker-verrutscht-bekannt.json, darf nur sinken (Basis: erster Elternteil des Merge-Commits; sonst origin/zug bei aktivem
 * Sammelzug und Kopf von zug, sonst origin/main, ein Argument des Tests gewinnt; `basisRefWaehlen`, tools/ratsche-basis.mjs). Ohne lesbare Basis rot.
 * Beheben: node tools/mutationsanker.mjs --ankern <datei>; hilft das nicht, die Stelle von Hand setzen (`zeile` und `zeilentext`) oder den Mutanten streichen.
 * Test: tools/mutationsanker-zeilen.test.mjs.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { gemerkt } from './mutationsanker.mjs'
import { fundzeile, hunksZwischen, zielZeile } from './mutationsanker-bezug.mjs'
import { angehobeneListen, basisImOrdner, basisLeser, basisRefImOrdner } from './ratsche-basis.mjs'
import { findeStelle, normalisiereListe, parseListeText, trefferZeilen } from './mutationslaeufer.mjs'

export const VERRUTSCHT_PFAD = 'tools/mutationsanker-verrutscht-bekannt.json'

/** Mutanten einer Liste; kaputtes JSON oder ungültiger Mutant wirft: laut statt still. Paar-Listen gehören zu mutationsprobe.mjs, nicht zum Läufer. */
function mutantenVon(listeText) {
  const roh = parseListeText(listeText)
  return Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray) ? [] : normalisiereListe(roh)
}

const ohneCr = (text) => text.replaceAll('\r\n', '\n')
/** Was die Stelle eines Ankers bestimmt; `ersetze` gehört nicht dazu. */
const ortVon = (a) => JSON.stringify([a.datei, a.suche, a.nr ?? null, a.zeile ?? null, a.zeilentext ?? null])

/** Trifft der Anker in `neu` eine andere Zeile als die, zu der seine Zeile aus `alt` geworden ist? { soll, ist } (`soll` null: nicht eindeutig) oder null. `hunks()` = Unterschied beider Texte. */
export function andereStelle(alt, neu, a, hunks) {
  if (trefferZeilen(alt, a).length < 2 && trefferZeilen(neu, a).length < 2) return null
  const [vorher, ist] = [fundzeile(alt, a), fundzeile(neu, a)]
  if (vorher === null || ist === null) return null // hier oder dort tot: Sache des Anker-Wächters
  const ziel = zielZeile(ohneCr(alt), ohneCr(neu), hunks(), { ...a, zeile: vorher })
  return ziel.zeile === ist ? null : { soll: ziel.zeile ?? null, ist }
}

/**
 * Je Anker der Liste, der eine andere Stelle trifft als am Stand davor: `{ name, datei, soll, ist }`. `lies(datei)` und `vorher.lies(datei)` liefern Text oder
 * null, `vorher.liste` ist der Listentext von dort (null = neue Liste: nichts zu vergleichen), `vorher.hunks(datei, alt, neu)` (optional) merkt sich Unterschiede.
 */
export function verrutschteStellen(listeText, lies, vorher) {
  const liste = mutantenVon(listeText)
  if (vorher.liste === null) return []
  const hunks = vorher.hunks ?? ((_, alt, neu) => hunksZwischen(ohneCr(alt), ohneCr(neu)))
  const bekannt = gemerkt(() => new Set(mutantenVon(vorher.liste).flatMap((m) => m.aenderungen.map(ortVon))))
  const gleich = (a) => vorher.liste === listeText || bekannt('orte').has(ortVon(a))
  return liste.flatMap((m) => m.aenderungen.flatMap((a) => {
    if (a.zeilentext !== undefined || a.suche === '@ENDE') return []
    const [alt, neu] = [vorher.lies(a.datei), lies(a.datei)]
    if (alt === null || neu === null || alt === neu || !gleich(a)) return []
    const s = andereStelle(alt, neu, a, () => hunks(a.datei, alt, neu))
    return s ? [{ name: m.name, datei: a.datei, ...s }] : []
  }))
}

/** Eine Fundstelle als Text. */
export const stelleText = (v) => `„${v.name}“: ${v.datei}: gemeint ist ${v.soll === null ? 'eine geänderte oder gelöschte Zeile' : `Zeile ${v.soll}`}, getroffen wird Zeile ${v.ist}`

/** Fundstellen aller Listen als { Dateiname: [Stelle] }, auch leer. `lies(pfad)` und `liesVorher(pfad)` liefern Listen- und Quelltext beider Stände oder null. */
export function verrutschtStellenJeListe(listen, lies, liesVorher) {
  const speicher = new Map()
  const hunks = (datei, alt, neu) => {
    if (!speicher.has(datei)) speicher.set(datei, hunksZwischen(ohneCr(alt), ohneCr(neu)))
    return speicher.get(datei)
  }
  return Object.fromEntries(listen.map((pfad) => [basename(pfad), verrutschteStellen(lies(pfad) ?? '[]', lies, { liste: liesVorher(pfad), lies: liesVorher, hunks })]))
}

/** Zahl verrutschter Anker je Liste (Schlüssel: Dateiname ohne Ordner), auch 0. */
export const verrutschtJeListe = (listen, lies, liesVorher) => Object.fromEntries(Object.entries(verrutschtStellenJeListe(listen, lies, liesVorher)).map(([name, stellen]) => [name, stellen.length]))

/** Prüflisten, an die fast jeder PR anhängt: eine `zeile` darauf verrutscht zwischen zwei PRs und hält den Zug an (26.12.2026, #8213, #8229). */
export const ANGEHAENGTE_LISTEN = ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt']

/** Rote Zeilen je Anker auf eine solche Liste: `zeile` ist verboten, der Suchtext muss ohne sie eindeutig sein. `lies(datei)` liefert Text oder null. */
export function angehaengteZeilenRot(listenName, listeText, lies) {
  const rot = []
  for (const m of mutantenVon(listeText)) {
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

/**
 * Bestand eines Repo-Ordners: Ist je Liste, Fundstellen (mit `liste`), eigene Datei, Basis (samt gewähltem Ref und Grund) und die roten Zeilen.
 * `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD).
 */
export function verrutschtBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, VERRUTSCHT_PFAD), 'utf8'))
  const lies = gemerkt((pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null))
  const namen = readdirSync(join(wurzel, 'tools', 'mutationen')).filter((n) => n.endsWith('.json'))
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, VERRUTSCHT_PFAD, gewaehlt.ref)
  const liesBasis = basisLeser(wurzel, env, gewaehlt.ref, lies)
  const je = verrutschtStellenJeListe(namen.map((n) => `tools/mutationen/${n}`), lies, liesBasis ?? (() => null))
  const ist = Object.fromEntries(Object.entries(je).map(([n, stellen]) => [n, stellen.length]))
  const rot = [
    ...(liesBasis ? [] : [`Basis ${gewaehlt.ref} nicht lesbar: ob ein Mutant jetzt eine andere Stelle trifft, ist offen`]),
    ...zeilenRatscheRot(ist, eigen, basis),
    ...namen.flatMap((n) => angehaengteZeilenRot(n, lies(`tools/mutationen/${n}`), lies)),
  ]
  return { eigen, ist, stellen: Object.entries(je).flatMap(([liste, stellen]) => stellen.map((v) => ({ liste, ...v }))), basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot }
}
