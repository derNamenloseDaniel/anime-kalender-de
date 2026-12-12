/**
 * Ankerprobe für `node tools/modul-umzug.mjs namen …` (N-195, 12.12.2026): Das Umschreiben der Importeure fügt Zeilen in fremden Dateien ein
 * oder nimmt sie weg; Mutationsanker (`zeile` in tools/mutationen/*.json) auf diese Dateien rutschen dann, und es fiel erst in der Kette
 * auf (Test mutationsanker-zeilen). Der Umzug zählt deshalb vor und nach dem Lauf die verrutschten Anker (dieselbe Zählung wie die Ratsche,
 * tools/mutationsanker-zeilen.mjs `verrutschteStellen`), meldet die neuen mit Liste, Mutant, Datei und dem passenden Befehl und endet mit
 * Exit 1. Umgeschrieben wird nichts: das Nachziehen bleibt dem Aufrufer (tools/mutationsanker.mjs `--schieben` bzw. `--ankern`).
 * Schon vorher verrutschte Anker bleiben still (Bestand der Ratsche). Ohne Ordner tools/mutationen unter dem Arbeitsordner: nichts zu prüfen.
 * Test: tools/modul-umzug-anker.test.mjs.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { verrutschteStellen } from './mutationsanker-zeilen.mjs'

const LISTEN_ORDNER = 'tools/mutationen'

/** Alle verrutschten Anker unter `wurzel`: `stellen` mit Liste, `unlesbar` mit den Listen, deren JSON oder Mutant nicht lesbar ist (die meldet der Anker-Wächter). */
export function ankerStand(wurzel) {
  const stand = { stellen: [], unlesbar: [] }
  if (!existsSync(join(wurzel, LISTEN_ORDNER))) return stand
  const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  for (const name of readdirSync(join(wurzel, LISTEN_ORDNER)).filter((n) => n.endsWith('.json')).sort()) {
    try {
      for (const v of verrutschteStellen(lies(`${LISTEN_ORDNER}/${name}`) ?? '[]', lies)) stand.stellen.push({ liste: name, ...v })
    } catch (e) {
      stand.unlesbar.push(`${name}: ${e.message}`)
    }
  }
  return stand
}

const schluessel = (v) => `${v.liste}\u0000${v.name}\u0000${v.datei}\u0000${v.soll}\u0000${v.ist}`

/** Verrutschte Anker, die `vorher` noch nicht hatte. */
export function neueStellen(vorher, nachher) {
  const alt = new Set(vorher.stellen.map(schluessel))
  return nachher.stellen.filter((v) => !alt.has(schluessel(v)))
}

/** Je betroffener Quelldatei ein Befehl: ein gemeinsamer Abstand → `--schieben <datei> <erste Zeile> <n>`, sonst `--ankern <datei>`. */
export function nachziehBefehle(neue) {
  const jeDatei = new Map()
  for (const v of neue) jeDatei.set(v.datei, [...(jeDatei.get(v.datei) ?? []), v])
  return [...jeDatei].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([datei, stellen]) => {
    const abstaende = new Set(stellen.map((v) => v.ist - v.soll))
    if (abstaende.size !== 1) return `node tools/mutationsanker.mjs --ankern ${datei}`
    return `node tools/mutationsanker.mjs --schieben ${datei} ${Math.min(...stellen.map((v) => v.soll))} ${[...abstaende][0]}`
  })
}

/** Meldezeilen für die neuen verrutschten Anker; leer, wenn es keine gibt. */
export function ankerMeldung(neue) {
  if (!neue.length) return []
  const zeilen = [`✖ ${neue.length} Mutationsanker durch den Umzug verrutscht (nichts umgeschrieben):`]
  for (const v of neue) zeilen.push(`  ${v.liste}: „${v.name}“: ${v.datei}: zeile ${v.soll}, Anker steht auf ${v.ist}`)
  zeilen.push('  Nachziehen mit:', ...nachziehBefehle(neue).map((b) => `    ${b}`))
  return zeilen
}

/**
 * Führt `aufgabe` (den Umzug) aus und prüft danach die Anker unter `wurzel`. Gibt den Exit-Code zurück: 0 ohne neue verrutschte Anker, sonst 1.
 * Wirft die Aufgabe, bricht die Probe mit ab (der Umzug hat dann nichts geschrieben oder meldet es selbst).
 */
export function mitAnkerPruefung(wurzel, aufgabe, ausgabe = console.error) {
  const vorher = ankerStand(wurzel)
  aufgabe()
  const nachher = ankerStand(wurzel)
  const neu = new Set(vorher.unlesbar)
  for (const u of nachher.unlesbar.filter((x) => !neu.has(x))) ausgabe(`⚠ Anker-Liste nach dem Umzug nicht lesbar – ${u}`)
  const zeilen = ankerMeldung(neueStellen(vorher, nachher))
  for (const z of zeilen) ausgabe(z)
  return zeilen.length ? 1 : 0
}
