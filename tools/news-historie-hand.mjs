/**
 * Vorprüfung und Kette (26.12.2026, Fahrt-Lauf 51867757561): Ein PR ändert `data/news-historie.json` nicht von Hand. Die Datei ist eine Zeile und jeder
 * Bestandsbau auf main schreibt sie neu, eine Handänderung kollidiert darum beim Holen von main in den Zug. Altbestand von Hand (ein Weg war schon da, keine
 * „Jetzt auch bei“-Meldung) gehört in `data/news-altbestand-hand.json`, die kein Lauf beschreibt. Geht es dort nicht, nennt der PR-Text den Grund in einer
 * eigenen Zeile „News-Historie von Hand: <Grund>“. Ausgenommen sind Zweige, deren Fassung von einem Lauf stammt (`daten/…`) oder von der Fahrt.
 *
 *   node tools/news-historie-hand.mjs
 *
 * In der Kette über tools/check-logic-liste.txt, echte Prüfung nur im Ereignis `pull_request` (Basis `HEAD^1`, Text aus der Ereignisdatei); lokal und auf main ein
 * Nullbefehl. Beim Einreichen ruft tools/pr-vorpruefung.mjs dieselbe Regel.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'

const HISTORIE = 'data/news-historie.json'
const LAUF_ZWEIG = /^(daten\/|zug-fahrt$|zug-probe$)/
const GRUND_ZEILE = /^[ \t>*-]*News-Historie von Hand:[ \t]*\S.{9,}$/m

/** Rote Befunde (leer oder einer): `dateien` des Diffs, `zweig` des PR, `text` seiner Beschreibung. */
export function newsHistorieRot({ dateien, zweig, text }) {
  if (!dateien.includes(HISTORIE) || LAUF_ZWEIG.test(zweig) || GRUND_ZEILE.test(text)) return []
  return [
    `${HISTORIE} von Hand geändert: Jeder Bestandsbau schreibt die Datei neu, die Fahrt des Zugs kollidiert damit. Altbestand gehört nach data/news-altbestand-hand.json ` +
      `(je Zeile id, anbieter, beleg), die Historie zurück auf die Basis (git checkout <Basis> -- ${HISTORIE}). Geht das nicht, Zeile „News-Historie von Hand: <Grund>“ in den PR-Text.`,
  ]
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 })

function main() {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    console.log('  – News-Historie von Hand: nur im PR-Ereignis geprüft (hier nicht).')
    return 0
  }
  const pr = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request
  const dateien = git('diff', '--name-only', '--no-renames', ladeBasis(git), 'HEAD').split('\n').filter(Boolean)
  const rot = newsHistorieRot({ dateien, zweig: pr.head.ref, text: pr.body ?? '' })
  for (const r of rot) console.error(`  ✖ ${r}`)
  if (rot.length === 0) console.log(`  ✓ News-Historie von Hand: nicht geändert, Lauf-Zweig oder begründet (${dateien.length} Dateien im Diff).`)
  return rot.length
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main()
