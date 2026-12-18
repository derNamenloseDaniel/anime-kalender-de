/**
 * Aufteilung von `tools/tests-alle.mjs` und `tools/check-logic-alle.mjs` auf mehrere CI-Jobs (`--teil k/n`, package.json `check:tests-1`/`-2`, `check:logic-1`/`-2`).
 * Ohne Dauertabelle: die langsamen Tests zuerst abwechselnd, dann der Rest der Reihe nach; Teil k nimmt jeden n-ten.
 * Mit Dauertabelle (`tools/pruef-dauern.json`, 17.12.2026): längste zuerst auf den Teil mit der bisher kleinsten Summe (LPT). Vorher hing der längste Teiljob
 * der PR-Kette (Workflows 2, Median 337 s gegen 263 s im anderen Teil) an `uhr-in-tests.test.mjs` (95–147 s), das alphabetisch spät startete.
 * In beiden Fällen sind die Teile disjunkt und ergeben zusammen alle; eine veraltete oder fehlende Tabelle verschiebt nur die Gewichte, nie die Vollständigkeit.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Annahme für Namen ohne Messwert (neue oder sehr kurze Prüfungen). */
export const STANDARD_DAUER = 1
/** Ab dieser Dauer startet eine Prüfung vor den übrigen (Reihenfolge im Arbeiterpool). */
export const VORN_AB = 5

/** `--teil k/n` aus den Argumenten: { k, n } (1 <= k <= n), null ohne die Option; sonst Fehler. */
export function leseTeil(argv) {
  const i = argv.indexOf('--teil')
  if (i < 0) return null
  const m = /^(\d+)\/(\d+)$/.exec(argv[i + 1] ?? '')
  const k = Number(m?.[1])
  const n = Number(m?.[2])
  if (!m || k < 1 || k > n) throw new Error(`--teil verlangt k/n mit 1 <= k <= n, gefunden: ${argv[i + 1] ?? '(nichts)'}`)
  return { k, n }
}

/** Messdauer eines Namens in Sekunden; fehlt sie oder ist sie kein endlicher Wert ≥ 0, gilt STANDARD_DAUER. */
export function dauerVon(dauer, name) {
  const s = dauer?.[name]
  return typeof s === 'number' && Number.isFinite(s) && s >= 0 ? s : STANDARD_DAUER
}

/** Teil k von n nach Dauer: längste zuerst (bei Gleichstand Eingabereihenfolge) auf den Teil mit der kleinsten Summe (bei Gleichstand der vordere). */
function teilNachDauer(tests, { k, n }, dauer) {
  const summen = Array(n).fill(0)
  const meine = new Set()
  const folge = tests.map((t, i) => ({ t, i, s: dauerVon(dauer, t) })).sort((a, b) => b.s - a.s || a.i - b.i)
  for (const { t, s } of folge) {
    let ziel = 0
    for (let p = 1; p < n; p += 1) if (summen[p] < summen[ziel]) ziel = p
    summen[ziel] += s
    if (ziel === k - 1) meine.add(t)
  }
  return tests.filter((t) => meine.has(t))
}

/** Die Tests von Teil k (Reihenfolge wie in `tests`); `langsam` = Namen, die gleichmäßig verteilt werden; `dauer` = Messwerte (Name → s), dann nach Dauer. */
export function waehleTeil(tests, { k, n }, langsam = [], dauer = null) {
  if (dauer) return teilNachDauer(tests, { k, n }, dauer)
  const vorn = langsam.filter((t) => tests.includes(t))
  const folge = [...vorn, ...tests.filter((t) => !vorn.includes(t))]
  const meine = new Set(folge.filter((_, p) => p % n === k - 1))
  return tests.filter((t) => meine.has(t))
}

/** Indizes der Namen mit Messdauer ≥ VORN_AB, längste zuerst: `anfang` für `laufePool`, damit kein langer Lauf am Ende allein läuft. */
export function langsteZuerst(namen, dauer) {
  return namen
    .map((t, i) => ({ i, s: dauerVon(dauer, t) }))
    .filter((e) => typeof dauer?.[namen[e.i]] === 'number' && e.s >= VORN_AB)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((e) => e.i)
}

/** Die Zeile für die CI: alle Dauern einer Teilmenge als ein JSON (`check-logic-alle.mjs`; gelesen von `tools/pruef-dauern.mjs`), nur gelaufene, auf 0,1 s gerundet. */
export function dauernZeile(name, namen, sekunden) {
  const werte = Object.fromEntries(namen.map((n, i) => [n, sekunden[i]]).filter(([, s]) => typeof s === 'number').map(([n, s]) => [n, Math.round(s * 10) / 10]))
  return `${name} Dauern: ${JSON.stringify(werte)}`
}

/** Messdauern einer Art (`tests` oder `logik`) aus `tools/pruef-dauern.json`; fehlt die Datei oder ist sie kaputt, null (dann gilt die alte Teilung). */
export function leseDauern(wurzel, art) {
  const datei = join(wurzel, 'tools', 'pruef-dauern.json')
  if (!existsSync(datei)) return null
  try {
    const werte = JSON.parse(readFileSync(datei, 'utf8'))[art]
    return werte && typeof werte === 'object' && !Array.isArray(werte) ? werte : null
  } catch {
    console.warn(`⚠ tools/pruef-dauern.json nicht lesbar: Teilung ohne Messdauern`)
    return null
  }
}
