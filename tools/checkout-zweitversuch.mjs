/**
 * Zweiter Versuch für hängende Checkouts (27.12.2026): 11 von 1.584 Checkouts eines Tages hingen über 2 min, 8 davon über 10 min (Median 14 s).
 * `git fetch` wartet dabei, bevor Daten kommen; die Frist aus tools/git-frist.mjs greift dann nicht. Darum bricht der erste Checkout nach
 * `ERSTE_FRIST` Minuten ab (GitHub: `outcome` ist dann `failure`, `continue-on-error` lässt den Job weiterlaufen), ein Schritt räumt die Reste weg,
 * und derselbe Checkout läuft noch einmal, ohne `continue-on-error`. Gelingt der erste Versuch, entfallen beide Folgeschritte.
 *
 * Die Form steht nur hier. `ohneZweitversuch` fasst genau diese drei Schritte wieder zu dem einen Checkout zusammen, den die strengen Wächter
 * (tools/pr-kette-*.mjs, tools/app-token-sperre.mjs, tools/coe-meldung-wache.mjs) kennen. Weicht irgendetwas ab (anderes `with`, andere Bedingung,
 * Schritt dazwischen), bleibt die Folge stehen, und die Wächter sehen einen zweiten Checkout: rot.
 */
import { isDeepStrictEqual } from 'node:util'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

const CHECKOUT = 'actions/checkout@v4'
const ERSTE_FRIST = 2
const ZWEITE_FRIST = 5
const NACH_FEHLSCHLAG = "steps.checkout.outcome == 'failure'"
/** `.git` geht ganz weg: Darin lägen halbe Packs, index.lock, shallow.lock und die Zugangsdaten des abgebrochenen Versuchs. */
const RAEUMEN = [
  'echo "::warning::Der erste Checkout scheiterte oder hing, zweiter Versuch (tools/checkout-zweitversuch.mjs)"',
  "if pkill -KILL '^git'; then echo 'Hängende git-Prozesse beendet'; fi",
  'rm -rf .git',
  '',
].join('\n')

/** Workflows der Lieferkette: Hier hat jeder Checkout den zweiten Versuch. */
export const LIEFERKETTE = ['bestand-bauen.yml', 'deploy.yml', 'nacht-merger.yml', 'pr-pruefer.yml', 'pr-pruefung.yml', 'zug-fahrt.yml']

const istCheckout = (s) => String(s?.uses ?? '').startsWith('actions/checkout@')

/** Die drei Schritte zu einem Checkout; `werte` sind `with` und `env`, soweit vorhanden. */
export function mitZweitversuch(werte = {}) {
  return [
    { uses: CHECKOUT, id: 'checkout', 'timeout-minutes': ERSTE_FRIST, 'continue-on-error': true, ...werte },
    { name: 'Reste des ersten Checkouts räumen', if: NACH_FEHLSCHLAG, 'timeout-minutes': 1, run: RAEUMEN },
    { uses: CHECKOUT, if: NACH_FEHLSCHLAG, 'timeout-minutes': ZWEITE_FRIST, ...werte },
  ]
}

/** Schrittliste, in der jede genau passende Dreierfolge wieder ein einzelner Checkout ist; alles andere bleibt unverändert. */
export function ohneZweitversuch(schritte) {
  const aus = []
  for (let i = 0; i < schritte.length; i++) {
    const werte = Object.fromEntries(['with', 'env'].filter((k) => schritte[i]?.[k] !== undefined).map((k) => [k, schritte[i][k]]))
    if (isDeepStrictEqual(schritte.slice(i, i + 3), mitZweitversuch(werte))) {
      aus.push({ uses: CHECKOUT, ...werte })
      i += 2
    } else aus.push(schritte[i])
  }
  return aus
}

/** Dasselbe für jeden Job eines geparsten Workflows (Kopie, das Original bleibt). */
export function workflowOhneZweitversuch(doc) {
  if (!doc?.jobs) return doc
  const jobs = Object.entries(doc.jobs).map(([id, job]) => [id, Array.isArray(job?.steps) ? { ...job, steps: ohneZweitversuch(job.steps) } : job])
  return { ...doc, jobs: Object.fromEntries(jobs) }
}

/** Verstöße eines Workflows: ein Checkout der Lieferkette ohne zweiten Versuch, überall ein halber oder abweichender. */
export function zweitversuchFehler(datei, doc) {
  const fehler = []
  for (const [job, { steps = [] }] of Object.entries(doc?.jobs ?? {})) {
    const einfach = ohneZweitversuch(steps)
    const ganze = (steps.length - einfach.length) / 2
    const checkouts = steps.filter(istCheckout)
    const halbe = checkouts.length - 2 * ganze
    if (LIEFERKETTE.includes(datei) && halbe > 0) fehler.push(`✗ ${datei}: Job ${job} hat ${halbe} Checkout-Schritt(e) ohne den zweiten Versuch in genau der Form aus tools/checkout-zweitversuch.mjs (gleiches \`with\`, nur nach Fehlschlag)`)
    else if (halbe > 0 && einfach.some((s) => istCheckout(s) && s['continue-on-error'] !== undefined)) fehler.push(`✗ ${datei}: Job ${job}: ein Checkout darf nur mit dem zweiten Versuch aus tools/checkout-zweitversuch.mjs scheitern`)
  }
  return fehler
}

/** Prüft alle Workflows unter `wurzel`; `ganze` zählt die Checkouts mit zweitem Versuch. */
export function pruefeZweitversuch(wurzel) {
  const ordner = join(wurzel, '.github/workflows')
  const dateien = readdirSync(ordner).filter((f) => /\.ya?ml$/.test(f)).sort()
  const meldungen = LIEFERKETTE.filter((f) => !dateien.includes(f)).map((f) => `✗ ${f}: fehlt, steht aber in LIEFERKETTE (tools/checkout-zweitversuch.mjs)`)
  let ganze = 0
  for (const datei of dateien) {
    let doc
    try {
      doc = parse(readFileSync(join(ordner, datei), 'utf8'))
    } catch {
      continue // ungültiges YAML meldet der Hauptlauf von check-workflows.mjs schon
    }
    meldungen.push(...zweitversuchFehler(datei, doc))
    for (const { steps = [] } of Object.values(doc?.jobs ?? {})) ganze += (steps.length - ohneZweitversuch(steps).length) / 2
  }
  return { meldungen, ganze }
}
