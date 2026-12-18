/**
 * `node tools/mutantenname-zeile.mjs --korrigieren [<liste>…]` (N-563, 18.12.2026): setzt die Zahl in `datei:zeile` eines Mutantennamens auf die Ankerzeile, damit der Rest-Bestand der Ratsche
 * (tools/mutantenname-zeile.mjs) und künftige Abweichungen mit einem Befehl statt von Hand behoben sind. `--ankern` (ziehNamenNach, tools/mutationsanker-ankern.mjs) deckt nur Verschiebungen ab, nicht schon falsche Namen.
 * Das Listenargument braucht `.json` (`node tools/mutantenname-zeile.mjs --korrigieren dd25-synopsis.json`); ohne Endung kennt `listenPfade` die Liste nicht. Seit N-574 auch Namen der Form `Regel:zeile` („DD-15:88 …“):
 * es gilt die kleinste Zeile der Anker in tools/daten-detektiv/regeln-*.ts (REGEL_DATEI und REGEL_MUSTER aus tools/mutantenname-regelzeile.mjs), Bereiche `von-bis` werden die Spanne dieser Anker.
 * Geändert wird nur die Zahl: je Nennung `datei:zeile` im Namen, deren Datei Anker im Mutanten hat und die keinen davon trifft (dieselbe Regel wie `abweichendeNamen`), gilt die kleinste Ankerzeile dieser Datei;
 * ein Bereich `von-bis` wird die Spanne der Anker (bei einer Zeile nur diese). Rest des Namens, Schreibweise von `"name":` und der übrige Listentext bleiben byte-gleich (Ort wie in ziehNamenNach: `nameOrt`).
 * Vor dem Schreiben sucht ein einziger `git grep -F` im Repo nach allen alten Namen: steht ein Name in einer anderen Datei (Doku, andere Liste, Test), wird er NICHT geändert, sondern mit den Fundorten gemeldet.
 * Ohne Listenargument alle Listen in tools/mutationen, mit Argument nur diese (Dateiname oder Pfad). Die Grenzdatei wird nie gesenkt; das bleibt `--festschreiben` (nur der Bestandsbau, nie ein PR).
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { nameOrt, namensTraeger } from './mutationsanker-ankern.mjs'
import { objektSpannen } from './mutationsanker-schieben.mjs'
import { REGEL_DATEI, REGEL_MUSTER } from './mutantenname-regelzeile.mjs'

const MUSTER = /([\w./-]+\.[A-Za-z0-9]+):(\d+)(?:([-–])(\d+))?/g
const LISTEN_ORDNER = 'tools/mutationen'

/** Nennung `datei:zeile` im Rohtext eines Namens: trifft keiner der Anker dieser Datei die Nennung, kommt die Zahl (Bereich: Spanne) der Anker; sonst unverändert. */
const ersetzeNennung = (ankerListe) => (voll, datei, von, strich, bis) => {
  const zeilen = ankerListe.filter((a) => basename(a.datei) === basename(datei)).map((a) => a.zeile)
  const v = Number(von)
  const b = bis === undefined ? v : Number(bis)
  if (zeilen.length === 0 || zeilen.some((z) => z >= v && z <= b)) return voll
  const [klein, gross] = [Math.min(...zeilen), Math.max(...zeilen)]
  return `${datei}:${bis === undefined || klein === gross ? klein : `${klein}${strich}${gross}`}`
}

/** Wie ersetzeNennung für `Regel:zeile` (N-574, z. B. „DD-15:88“): Anker zählen nur, wenn ihre Datei eine Regel-Datei unter tools/daten-detektiv/ ist (REGEL_DATEI); die Kennung bleibt. */
const ersetzeRegelNennung = (ankerListe) => (voll, regel, von, bis) => {
  const zeilen = ankerListe.filter((a) => REGEL_DATEI.test(a.datei.replaceAll('\\', '/'))).map((a) => a.zeile)
  const v = Number(von)
  const b = bis === undefined ? v : Number(bis)
  if (zeilen.length === 0 || zeilen.some((z) => z >= v && z <= b)) return voll
  const [klein, gross] = [Math.min(...zeilen), Math.max(...zeilen)]
  return `${regel}:${bis === undefined || klein === gross ? klein : `${klein}${voll.slice(regel.length + 1).match(/[-–]/)[0]}${gross}`}`
}

/** Rohtext eines Namens mit korrigierten Nennungen `datei:zeile` und `Regel:zeile`. */
const korrigiereRoh = (roh, ankerListe) => roh.replace(MUSTER, ersetzeNennung(ankerListe)).replace(REGEL_MUSTER, ersetzeRegelNennung(ankerListe))

/** Mutanten mit falscher Zahl im Namen: `{ name, neu, pos, roh, neuRoh }` (Ort des Stringliterals im Text, alter und neuer Rohtext samt Anführungszeichen). Paar-Listen und Namen ohne Muster liefern nichts. */
export function korrigierbareNamen(listeText) {
  const spannen = objektSpannen(listeText)
  const objekte = spannen.map(([von, bis]) => JSON.parse(listeText.slice(von, bis)))
  const traeger = new Map()
  objekte.forEach((a, i) => {
    if (typeof a.datei !== 'string' || !Number.isInteger(a.zeile)) return
    const t = namensTraeger(spannen, objekte, i)
    if (t >= 0) traeger.set(t, [...(traeger.get(t) ?? []), a])
  })
  const funde = []
  for (const [t, ankerListe] of traeger) {
    const ort = nameOrt(listeText, spannen[t][0], spannen[t][1], objekte[t].name)
    const neuRoh = ort && korrigiereRoh(ort.roh, ankerListe)
    if (ort && neuRoh !== ort.roh) funde.push({ name: objekte[t].name, neu: JSON.parse(neuRoh), pos: ort.pos, roh: ort.roh, neuRoh })
  }
  return funde
}

/** Schreibt die Namen `funde` (aus korrigierbareNamen, in Textreihenfolge) in den Listentext; sonst bleibt er byte-gleich. */
export function schreibeNamen(listeText, funde) {
  let ergebnis = ''
  let ende = 0
  for (const f of funde) {
    ergebnis += listeText.slice(ende, f.pos) + f.neuRoh
    ende = f.pos + f.roh.length
  }
  return ergebnis + listeText.slice(ende)
}

/** Suchtexte zu einem Namen für `git grep -F`: der Name selbst und sein Rohtext mit JSON-Escapes (so steht er in einer anderen Liste); nie mit Zeilenumbruch (er trennt die Muster). */
export const suchmuster = (name) => [...new Set([name, JSON.stringify(name).slice(1, -1)])].filter((p) => !p.includes('\n'))

/** Dateien (Pfad ab Wurzel) je Name, in denen ein Name aus `namen` wörtlich steht (auch als Rohtext mit Escapes): ein `git grep -F` für alle Namen. Leere Karte ohne Treffer. */
export function fundorteJeName(wurzel, namen) {
  const muster = new Map(namen.map((n) => [n, suchmuster(n)]))
  const alle = [...new Set([...muster.values()].flat())]
  const orte = new Map(namen.map((n) => [n, new Set()]))
  if (alle.length === 0) return orte
  const r = spawnMitLimit('git', ['grep', '-I', '-F', '-f', '-'], { cwd: wurzel, input: alle.join('\n') + '\n', maxBuffer: Infinity })
  if (r.status !== 0 && r.status !== 1) throw new Error(`FEHLER: git grep fehlgeschlagen (${r.status}): ${String(r.stderr).trim()}`)
  for (const zeile of String(r.stdout).split('\n')) {
    const i = zeile.indexOf(':')
    const inhalt = zeile.slice(i + 1)
    for (const [n, ps] of muster) if (ps.some((p) => inhalt.includes(p))) orte.get(n).add(zeile.slice(0, i))
  }
  return orte
}

/** Pfade der Listen: ohne Argument alle in tools/mutationen, sonst die genannten (Dateiname oder Pfad); `unbekannt` = Argumente ohne Liste. */
export function listenPfade(wurzel, args) {
  const alle = readdirSync(join(wurzel, LISTEN_ORDNER)).filter((n) => n.endsWith('.json')).sort()
  if (args.length === 0) return { pfade: alle.map((n) => `${LISTEN_ORDNER}/${n}`), unbekannt: [] }
  const gewaehlt = args.map((a) => basename(a))
  return { pfade: gewaehlt.filter((n) => alle.includes(n)).map((n) => `${LISTEN_ORDNER}/${n}`), unbekannt: args.filter((a) => !alle.includes(basename(a))) }
}

/**
 * Korrigiert die Namen der Listen `pfade` (Pfade ab Wurzel) und schreibt sie. Namen, die außerhalb ihrer Liste vorkommen, bleiben und kommen mit den Fundorten zurück.
 * Rückgabe je Liste: `{ liste, geaendert, uebersprungen: [{ name, neu, orte }] }`. `schreibe(pfad, text)` ist einspeisbar (Standard: Datei schreiben) und wird nur für Listen mit Änderung gerufen.
 */
export function korrigiereListen(wurzel, pfade, schreibe = (pfad, text) => writeFileSync(join(wurzel, pfad), text)) {
  const texte = pfade.map((p) => readFileSync(join(wurzel, p), 'utf8'))
  const funde = texte.map((t) => korrigierbareNamen(t))
  const orte = fundorteJeName(wurzel, [...new Set(funde.flat().map((f) => f.name))])
  return pfade.map((pfad, i) => {
    const frei = []
    const uebersprungen = []
    for (const f of funde[i]) {
      const fremd = [...orte.get(f.name)].filter((o) => o !== pfad).sort()
      if (fremd.length === 0) frei.push(f)
      else uebersprungen.push({ name: f.name, neu: f.neu, orte: fremd })
    }
    if (frei.length > 0) schreibe(pfad, schreibeNamen(texte[i], frei))
    return { liste: basename(pfad), geaendert: frei.length, uebersprungen }
  })
}
