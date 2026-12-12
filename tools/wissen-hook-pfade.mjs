/**
 * Wächter „veraltete Hook-Pfade in der Doku“: Hooks lagen früher unter `C:/Users/<jemand>/.claude/hooks/<datei>` auf einem Rechner
 * und liegen heute im Repo unter `.claude/hooks/<datei>`. Steht in der Doku noch der Rechner-Pfad, obwohl es die Datei im Repo gibt,
 * ist die Stelle `veraltet` (gemeldet mit Datei:Zeile und dem richtigen Pfad). `tools/wissen-pfade.mjs` sieht solche Pfade nicht:
 * es prüft nur Pfade, die mit einem Repo-Ordner beginnen, und überspringt Codezäune.
 *
 * Geprüft werden alle versionierten Dateien unter `docs/wissen/`, `.claude/baum/`, `.claude/rules/`, `.claude/skills/` und `CLAUDE.md`,
 * auch in Codezäunen (dort stehen Konfigurationsbeispiele). Nicht gemeldet: Hooks, die es im Repo nicht gibt (globale Hooks auf dem
 * Rechner des Inhabers, nicht veraltet). Beide Schrägstrichrichtungen und jeder Laufwerksbuchstabe zählen.
 *
 *   node tools/wissen-hook-pfade.mjs                  Gate: Exit 1, wenn `veraltet` über tools/wissen-hook-pfade-grenze.json liegt (fehlt die Datei: 0)
 *   node tools/wissen-hook-pfade.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-hook-pfade.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Ratsche wie `wissen-namen`: Grenze sinkt nur durch --festschreiben; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 *
 * Reine Logik: `veralteteHookPfade(text, repoPfade)` liefert `[{ zeile, alt, richtig }]`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'

export const GRENZE_PFAD = 'tools/wissen-hook-pfade-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 12.12.2026.'
const RECHNER_PFAD = /[A-Za-z]:[\\/]Users[\\/][^\\/\s"'`]+[\\/]\.claude[\\/]hooks[\\/]([\w-]+(?:\.[\w-]+)*)/g
const ORTE = [/^docs\/wissen\//, /^\.claude\/baum\//, /^\.claude\/rules\//, /^\.claude\/skills\//, /^CLAUDE\.md$/]

/** Welche versionierten Dateien geprüft werden (sortiert, C-Reihenfolge). */
export function pruefDateien(repoPfade) {
  return [...repoPfade].filter((p) => ORTE.some((o) => o.test(p))).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/** Rechner-Hook-Pfade im Text, deren Datei es als `.claude/hooks/<datei>` im Repo gibt; eine Fundstelle je Vorkommen. */
export function veralteteHookPfade(text, repoPfade) {
  const aus = []
  text.split('\n').forEach((zeile, i) => {
    for (const m of zeile.matchAll(RECHNER_PFAD)) {
      const richtig = `.claude/hooks/${m[1]}`
      if (repoPfade.has(richtig)) aus.push({ zeile: i + 1, alt: m[0], richtig })
    }
  })
  return aus
}

/** Urteil der Ratsche: rot, wenn mehr veraltet sind als erlaubt; `senkbar`, wenn weniger. */
export const urteil = (veraltet, grenze) => ({ rot: veraltet > grenze, senkbar: veraltet < grenze })

/** Neue Grenze nach --festschreiben: sinkt auf den Stand, steigt nie. */
export const neueGrenze = (veraltet, grenze) => Math.min(veraltet, grenze)

/** Fehlertext, wenn die Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  return Number.isInteger(basis) && grenze > basis ? `${GRENZE_PFAD}: Grenze ${grenze} ist höher als auf der Basis (${basis}), sie darf nur sinken.` : null
}

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, timeout: 60000 })

function leseGrenze(datei) {
  if (!existsSync(datei)) return 0
  const wert = JSON.parse(readFileSync(datei, 'utf8')).veraltet
  if (!Number.isInteger(wert) || wert < 0) throw new Error(`${GRENZE_PFAD}: „veraltet“ ist keine ganze Zahl ≥ 0`)
  return wert
}

/** Grenze auf der Basis (PR-Ereignis: erster Elternteil des Merge-Commits); sonst null, ebenso ohne Datei dort. */
export function basisGrenze(wurzel, env = process.env) {
  if (env.GITHUB_EVENT_NAME !== 'pull_request') return null
  const g = (...args) => {
    const r = git(wurzel, args)
    if (r.status !== 0) throw new Error(r.stderr || `git ${args[0]} Exit ${r.status}`)
    return r.stdout
  }
  const sha = ladeBasis(g)
  if (!g('ls-tree', '--name-only', sha, GRENZE_PFAD).trim()) return null
  return JSON.parse(g('show', `${sha}:${GRENZE_PFAD}`)).veraltet
}

function messen(wurzel) {
  const repoPfade = new Set(git(wurzel, ['ls-files']).stdout.split('\n').filter(Boolean))
  let summe = 0
  for (const datei of pruefDateien(repoPfade)) {
    if (!existsSync(join(wurzel, datei))) continue
    const funde = veralteteHookPfade(readFileSync(join(wurzel, datei), 'utf8'), repoPfade)
    summe += funde.length
    for (const e of funde) console.log(`${datei}:${e.zeile} veraltet ${e.alt} → ${e.richtig}`)
  }
  return summe
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const summe = messen(wurzel)
  console.log(`Summe: veraltet ${summe}`)
  if (process.argv.includes('--bericht')) return 0
  const grenzDatei = join(wurzel, GRENZE_PFAD)
  const grenze = leseGrenze(grenzDatei)
  if (process.argv.includes('--festschreiben')) {
    const neu = neueGrenze(summe, grenze)
    if (neu < grenze) writeFileSync(grenzDatei, `${JSON.stringify({ _hinweis: HINWEIS, veraltet: neu }, null, 2)}\n`)
    console.log(`Grenze veraltet ${grenze} → ${neu}.`)
    return 0
  }
  let basis
  try {
    basis = basisGrenze(wurzel)
  } catch (e) {
    console.error(`wissen-hook-pfade: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe, grenze)
  if (u.rot) {
    console.error(`Veraltete Hook-Pfade: ${summe} (erlaubt ${grenze}). Die Datei liegt im Repo: auf den richtigen Pfad unter .claude/hooks/ setzen.`)
    return 1
  }
  console.log(`Hook-Pfade in Ordnung: veraltet ${summe}/${grenze}.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-hook-pfade.mjs --festschreiben' : ''}`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
