/**
 * Fester Merge-Weg des Dirigenten (E142, 04.12.2026): Kopf merken, `pr-nachrechnen.mjs` (Prüfer-ok, Zug-Tor, Mergebarkeit), dann
 * Squash-Merge mit „<Titel> (#<PR>)“ nur auf genau diesem Kopf. Ein eigener Aufruf, damit eine enge Freigabe im Auto-Modus greift;
 * vorher sperrte der Filter dieselbe Befehlskette mal und mal nicht (18:45 gesperrt, 19:57 durchgelaufen).
 * Aufruf: node tools/pr-mergen.mjs <PR>   Exit 2: Aufruf falsch; sonst der Exit des gescheiterten Schritts.
 * Exit 7 (15.12.2026, Lehre 294): der PR war ein Entwurf (Hook `pruefer-entwurf.js`). Das Werkzeug setzt `gh pr ready` und mergt nicht:
 * `ready_for_review` startet die Prüfkette neu, und ein Push während des Entwurfs hatte nur übersprungene Jobs. Nach grüner Kette erneut aufrufen.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const FRIST_GH_MS = 60000
const FRIST_NACHRECHNEN_MS = 300000
export const EXIT_ENTWURF = 7

/** PR-Nummer aus den Argumenten oder null. */
export function prNummer(argv) {
  return argv.length === 1 && /^[1-9]\d{0,6}$/.test(argv[0]) ? argv[0] : null
}

/** Die Argumente für den Squash-Merge; ohne Kopf-SHA (40 hex) gibt es keinen Merge. Trägt der Titel schon „(#N)“, kommt es nicht doppelt. */
export function mergeArgumente(nr, titel, kopf) {
  if (!/^[0-9a-f]{40}$/.test(kopf)) throw new Error(`Kopf ${kopf} ist kein voller SHA`)
  const betreff = titel.endsWith(`(#${nr})`) ? titel : `${titel} (#${nr})`
  return ['pr', 'merge', nr, '--squash', '--subject', betreff, '--match-head-commit', kopf]
}

/**
 * Ablauf ohne Prozesse: `lies(feld)` liefert ein PR-Feld, `bereit()`, `rechneNach()` und `merge(args)` den Exit-Code.
 * Ein Entwurf wird nur auf bereit gesetzt (Exit 7, oder der Exit von `bereit`). Der Kopf wird vor dem Nachrechnen gelesen;
 * ist das Nachrechnen nicht 0, wird nicht gemergt.
 */
export function ablauf(nr, { lies, bereit, rechneNach, merge }) {
  if (lies('isDraft') === 'true') {
    const b = bereit()
    console.error(b === 0 ? `PR ${nr} war ein Entwurf: auf bereit gesetzt, Kette läuft neu. Nach grüner Kette erneut aufrufen.` : `PR ${nr} ist ein Entwurf, gh pr ready scheiterte (Exit ${b}).`)
    return b === 0 ? EXIT_ENTWURF : b
  }
  const kopf = lies('headRefOid')
  const nach = rechneNach()
  if (nach !== 0) return nach
  return merge(mergeArgumente(nr, lies('title'), kopf))
}

function main() {
  const nr = prNummer(process.argv.slice(2))
  if (!nr) { console.error('Aufruf: node tools/pr-mergen.mjs <PR>'); process.exit(2) }
  const exit = ablauf(nr, {
    lies: (feld) => execFileSync('gh', ['pr', 'view', nr, '--json', feld, '-q', `.${feld}`], { encoding: 'utf8', timeout: FRIST_GH_MS }).trim(),
    bereit: () => spawnSync('gh', ['pr', 'ready', nr], { stdio: 'inherit', timeout: FRIST_GH_MS }).status ?? 1,
    rechneNach: () => spawnSync(process.execPath, ['tools/pr-nachrechnen.mjs', nr], { stdio: 'inherit', timeout: FRIST_NACHRECHNEN_MS }).status ?? 1,
    merge: (args) => spawnSync('gh', args, { stdio: 'inherit', timeout: FRIST_GH_MS }).status ?? 1,
  })
  process.exit(exit)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
