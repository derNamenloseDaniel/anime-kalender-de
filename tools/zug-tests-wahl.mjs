/**
 * Welche Prüfungen fahren vor dem Merge auf dem Stand „zug + PR“ (`zug-tests.mjs`)? Reine Funktionen, kein git, kein Prozess.
 * Gewählt wird, was an einer Datei des PR UND an einer Datei hängt, die zug seit der Merge-Basis geändert hat: Hängt eine Prüfung nur an der zug-Seite,
 * sieht sie dasselbe wie auf zug allein; nur an der PR-Seite, dasselbe wie in der Kette. Erst beides zusammen ist neu (PR 7788 und 7795, 22.12.2026).
 */
import { abhaengige } from './abhaengigkeits-graph.mjs'
import { listenEintraege } from './liste-pruefen.mjs'
import { nachOrt } from './pruefung-ort.mjs'

/** Annahme für eine Prüfung ohne Messwert: `pruef-dauern.json` führt nur Werte ab 1 s. */
export const OHNE_MESSWERT_S = 0.8
/** So viel der Rechenzeit (Frist mal Plätze) wird verplant; der Rest fängt Anlauf und langsamere Läufer auf. */
export const PLANBAR = 0.85

const WORKER_TEST = /\btsx (tools\/[\w./-]+\.test\.ts)\b/g

function lesbar(text) {
  return text === undefined ? {} : JSON.parse(text)
}

/**
 * Die Prüfungen der PR-Kette am Stand `texte` (Pfad -> Inhalt; dazu die drei Listen): Einträge von `check-logic-liste.txt`, `tools/*.test.mjs`, Hook-Tests und
 * die Worker-Tests aus `package.json`. Nacht-Einträge fehlen wie in der Kette. Je Prüfung { pfad, tsx, dauer (s) }.
 */
export function pruefungen(texte) {
  const ort = lesbar(texte.get('tools/pruefung-ort.json'))
  const dauern = lesbar(texte.get('tools/pruef-dauern.json'))
  const logik = nachOrt(listenEintraege(texte.get('tools/check-logic-liste.txt') ?? '').filter((p) => texte.has(p)), ort, 'logik', 'pr')
  const node = nachOrt([...texte.keys()].filter((p) => /^(?:tools\/[^/]+\.test|\.claude\/hooks\/[^/]+-test)\.mjs$/.test(p)), ort, 'tests', 'pr')
  const worker = [...(lesbar(texte.get('package.json')).scripts?.['check:worker-schritte'] ?? '').matchAll(WORKER_TEST)].map((m) => m[1]).filter((p) => texte.has(p))
  const alle = new Map()
  for (const pfad of new Set([...logik, ...worker])) alle.set(pfad, { pfad, tsx: true, dauer: dauern.logik?.[pfad] ?? OHNE_MESSWERT_S })
  for (const pfad of node) {
    const name = pfad.startsWith('tools/') ? pfad.slice(6) : `../${pfad}`
    alle.set(pfad, { pfad, tsx: false, dauer: dauern.tests?.[name] ?? OHNE_MESSWERT_S })
  }
  return [...alle.values()]
}

/** Die Prüfungen aus `liste`, die an beiden Seiten hängen, die nächsten zuerst (Summe der Schritte im Graphen, dann kürzere Dauer, dann Name). */
export function betroffene(liste, zurueck, prPfade, zugPfade) {
  const vomPr = abhaengige(zurueck, prPfade)
  const vomZug = abhaengige(zurueck, zugPfade)
  return liste
    .filter((p) => vomPr.has(p.pfad) && vomZug.has(p.pfad))
    .map((p) => ({ ...p, abstand: vomPr.get(p.pfad) + vomZug.get(p.pfad) }))
    .sort((a, b) => a.abstand - b.abstand || a.dauer - b.dauer || (a.pfad < b.pfad ? -1 : 1))
}

/**
 * Teilt `gewaehlt` nach der Frist: { plan, rest }. In den Plan kommt der Reihe nach, was in `fristS` mal `plaetze` noch passt und allein in die Frist passt;
 * eine zu lange Prüfung landet in `rest`, kürzere dahinter dürfen nachrücken.
 */
export function planen(gewaehlt, fristS, plaetze) {
  let frei = fristS * plaetze * PLANBAR
  const plan = []
  const rest = []
  for (const p of gewaehlt) {
    if (p.dauer > frei || p.dauer > fristS * PLANBAR) {
      rest.push(p)
      continue
    }
    frei -= p.dauer
    plan.push(p)
  }
  return { plan, rest }
}
