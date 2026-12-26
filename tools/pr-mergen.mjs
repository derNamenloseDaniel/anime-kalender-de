/**
 * Fester Merge-Weg des Dirigenten (E142, 04.12.2026): Kopf merken, `pr-nachrechnen.mjs` (Prüfer-ok, Zug-Tor, Mergebarkeit), dann
 * Squash-Merge mit „<Titel> (#<PR>)“ nur auf genau diesem Kopf. Ein eigener Aufruf, damit eine enge Freigabe im Auto-Modus greift;
 * vorher sperrte der Filter dieselbe Befehlskette mal und mal nicht (18:45 gesperrt, 19:57 durchgelaufen).
 * Aufruf: node tools/pr-mergen.mjs <PR>   Exit 2: Aufruf falsch; sonst der Exit des gescheiterten Schritts.
 * Exit 7 (15.12.2026, Lehre 294): der PR war ein Entwurf (Hook `pruefer-entwurf.js`). Das Werkzeug setzt `gh pr ready` und mergt nicht:
 * `ready_for_review` startet die Prüfkette neu, und ein Push während des Entwurfs hatte nur übersprungene Jobs. Nach grüner Kette erneut aufrufen.
 * Exit 8 (18.12.2026, PR 7246): für den Kopf läuft oder wartet noch ein Prüfer-Lauf (`pruefer-laeuft.mjs`); Exit 9: der Abruf scheiterte
 * (kein Lauf gilt nicht als Beleg). Nach Ende des Laufs erneut aufrufen.
 * Exit 10 (22.12.2026, aus `pr-nachrechnen.mjs`): eine Prüfung ist erst zusammen mit zug rot (`zug-tests.mjs`), die Meldung nennt sie; Exit 6 kann auch
 * heißen, dass diese Prüfungen nicht vollständig messbar waren. Der Aufruf dauert darum bis zu neuneinhalb Minuten.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { pruefLaeufeLesen, pruefLaufAmKopf, pruefLaufText } from './pruefer-laeuft.mjs'
import { HOECHSTENS_MS } from './zug-tests.mjs'

const FRIST_GH_MS = 60000
/** Tore wie bisher (unter 1 min) plus die Obergrenze der Prüfungen auf zug + PR (`HOECHSTENS_MS` in `zug-tests.mjs`). */
const FRIST_NACHRECHNEN_MS = 60000 + HOECHSTENS_MS
export const EXIT_ENTWURF = 7
export const EXIT_PRUEFER_LAEUFT = 8
export const EXIT_PRUEFER_ABRUF = 9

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
export function ablauf(nr, { lies, prueferLaeufe, bereit, rechneNach, merge }) {
  if (lies('isDraft') === 'true') {
    const b = bereit()
    console.error(b === 0 ? `PR ${nr} war ein Entwurf: auf bereit gesetzt, Kette läuft neu. Nach grüner Kette erneut aufrufen.` : `PR ${nr} ist ein Entwurf, gh pr ready scheiterte (Exit ${b}).`)
    return b === 0 ? EXIT_ENTWURF : b
  }
  const kopf = lies('headRefOid')
  let lauf
  try {
    lauf = pruefLaufAmKopf(prueferLaeufe(), nr, kopf)
  } catch (e) {
    console.error(`PR ${nr}: Prüfer-Läufe nicht abrufbar, kein Merge (${String(e.message).split('\n')[0]})`)
    return EXIT_PRUEFER_ABRUF
  }
  if (lauf !== null) {
    console.error(`PR ${nr}: ${pruefLaufText(lauf)}`)
    return EXIT_PRUEFER_LAEUFT
  }
  const nach = rechneNach()
  if (nach !== 0) return nach
  return merge(mergeArgumente(nr, lies('title'), kopf))
}

function main() {
  const nr = prNummer(process.argv.slice(2))
  if (!nr) { console.error('Aufruf: node tools/pr-mergen.mjs <PR>'); process.exit(2) }
  const exit = ablauf(nr, {
    lies: (feld) => execFileSync('gh', ['pr', 'view', nr, '--json', feld, '-q', `.${feld}`], { encoding: 'utf8', timeout: FRIST_GH_MS }).trim(),
    prueferLaeufe: () => pruefLaeufeLesen((args) => execFileSync('gh', args, { encoding: 'utf8', timeout: FRIST_GH_MS })),
    bereit: () => spawnSync('gh', ['pr', 'ready', nr], { stdio: 'inherit', timeout: FRIST_GH_MS }).status ?? 1,
    rechneNach: () => spawnSync(process.execPath, ['tools/pr-nachrechnen.mjs', nr], { stdio: 'inherit', timeout: FRIST_NACHRECHNEN_MS }).status ?? 1,
    merge: (args) => spawnSync('gh', args, { stdio: 'inherit', timeout: FRIST_GH_MS }).status ?? 1,
  })
  process.exit(exit)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
