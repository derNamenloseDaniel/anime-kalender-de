/**
 * Ankerprobe für `node tools/modul-umzug.mjs namen …` (N-195, 12.12.2026): Das Umschreiben der Importeure fügt Zeilen in fremden Dateien ein
 * oder nimmt sie weg, Mutationsanker (tools/mutationen/*.json) auf diese Dateien können danach tot sein oder einen Nachbarn treffen; das fiel erst in der
 * Kette auf. Der Umzug merkt sich deshalb Listen und angekerte Quellen und meldet danach, was neu ist: tote Anker (`ankerFehler`, tools/mutationsanker.mjs) und
 * Anker auf einer anderen Stelle als vorher (`verrutschteStellen`, tools/mutationsanker-zeilen.mjs), mit dem passenden Befehl und Exit 1. Eine nur verschobene
 * Zeile ist seit 28.12.2026 kein Befund. Umgeschrieben wird nichts: das Nachziehen bleibt dem Aufrufer. Schon vorher tote Anker bleiben still. Ohne Ordner
 * tools/mutationen unter dem Arbeitsordner: nichts zu prüfen. Test: tools/modul-umzug-anker.test.mjs.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ankerFehler, gemerkt } from './mutationsanker.mjs'
import { stelleText, verrutschteStellen } from './mutationsanker-zeilen.mjs'
import { normalisiereListe, parseListeText } from './mutationslaeufer.mjs'

const LISTEN_ORDNER = 'tools/mutationen'

/** Quelldateien der Anker einer Liste; leer bei Paar-Listen, wirft bei einer unlesbaren. */
function quellenVon(text) {
  const roh = parseListeText(text)
  return Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray) ? [] : normalisiereListe(roh).flatMap((m) => m.aenderungen.map((a) => a.datei))
}

/** Stand der Anker unter `wurzel`: `texte` (Pfad -> Text aller Listen und angekerten Quellen, null = fehlt), `listen` (lesbare) und `unlesbar` (die meldet der Anker-Wächter). */
export function ankerStand(wurzel) {
  const stand = { texte: new Map(), listen: [], unlesbar: [] }
  if (!existsSync(join(wurzel, LISTEN_ORDNER))) return stand
  const lies = gemerkt((pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null))
  for (const name of readdirSync(join(wurzel, LISTEN_ORDNER)).filter((n) => n.endsWith('.json')).sort()) {
    const pfad = `${LISTEN_ORDNER}/${name}`
    try {
      for (const p of [pfad, ...quellenVon(lies(pfad))]) stand.texte.set(p, lies(p))
      stand.listen.push(pfad)
    } catch (e) {
      stand.unlesbar.push(`${name}: ${e.message}`)
    }
  }
  return stand
}

/** Was erst der Umzug angerichtet hat: { tot: [Meldung], stellen: [{ liste, name, datei, soll, ist }], dateien } (`dateien` = betroffene Quellen, sortiert). */
export function neueBefunde(vorher, nachher) {
  const [alt, neu] = [vorher, nachher].map((s) => (pfad) => s.texte.get(pfad) ?? null)
  const je = nachher.listen.map((pfad) => {
    const schon = new Set(vorher.texte.has(pfad) ? ankerFehler(pfad, alt(pfad), alt) : [])
    const tot = ankerFehler(pfad, neu(pfad), neu).filter((f) => !schon.has(f))
    const stellen = verrutschteStellen(neu(pfad), neu, { liste: alt(pfad), lies: alt }).map((v) => ({ liste: pfad, ...v }))
    return { tot, stellen, dateien: [...stellen.map((v) => v.datei), ...(tot.length ? quellenVon(neu(pfad)).filter((d) => tot.some((f) => f.includes(d))) : [])] }
  })
  return { tot: je.flatMap((x) => x.tot), stellen: je.flatMap((x) => x.stellen), dateien: [...new Set(je.flatMap((x) => x.dateien))].sort() }
}

/** Meldezeilen für die neuen Befunde; leer, wenn es keine gibt. */
export function ankerMeldung({ tot, stellen, dateien }) {
  if (tot.length + stellen.length === 0) return []
  return [
    `✖ ${tot.length + stellen.length} Mutationsanker durch den Umzug tot oder auf einer anderen Stelle (nichts umgeschrieben):`,
    ...tot.map((f) => `  ${f}`),
    ...stellen.map((v) => `  ${v.liste}: ${stelleText(v)}`),
    '  Nachziehen mit:',
    ...dateien.map((d) => `    node tools/mutationsanker.mjs --ankern ${d}`),
  ]
}

/**
 * Führt `aufgabe` (den Umzug) aus und prüft danach die Anker unter `wurzel`. Gibt den Exit-Code zurück: 0 ohne neuen Befund, sonst 1.
 * Wirft die Aufgabe, bricht die Probe mit ab (der Umzug hat dann nichts geschrieben oder meldet es selbst).
 */
export function mitAnkerPruefung(wurzel, aufgabe, ausgabe = console.error) {
  const vorher = ankerStand(wurzel)
  aufgabe()
  const nachher = ankerStand(wurzel)
  const schon = new Set(vorher.unlesbar)
  for (const u of nachher.unlesbar.filter((x) => !schon.has(x))) ausgabe(`⚠ Anker-Liste nach dem Umzug nicht lesbar – ${u}`)
  const zeilen = ankerMeldung(neueBefunde(vorher, nachher))
  for (const z of zeilen) ausgabe(z)
  return zeilen.length ? 1 : 0
}
