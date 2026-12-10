/**
 * Wächter „tote npm-Skripte in der Doku“: jedes `npm run <name>` in den Wissens- und Regeldateien muss in den `scripts`
 * der `package.json` stehen (Ursache: `check:herkunftsland` und `check:invarianten` standen in docs/wissen/datensatz.md, gab es nie).
 * `tools/wissen-pfade.mjs` prüft nur Pfade, nicht Skriptnamen.
 *
 *   node tools/wissen-npm-skripte.mjs                  Gate: Exit 1, wenn mehr Namen fehlen als tools/wissen-npm-skripte-grenze.json erlaubt (fehlt die Datei: 0)
 *   node tools/wissen-npm-skripte.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-npm-skripte.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Geprüft (versionierte Dateien, `git ls-files`): `docs/wissen/*.md`, `CLAUDE.md`, `.claude/agents/*.md`, `.claude/baum/**.md`,
 * `.claude/skills/<ordner>/SKILL.md`. Erkannt: `npm run <name>`, `npm run -s <name>` (jede Option mit `-` vor dem Namen),
 * `npm run <name> -- …`; auch in Codezäunen (dort stehen die Befehle). Namen mit `<`, `>`, `…`, `...`, `*`, `{`, `}`, `$` sind
 * Platzhalter (auch ein einzelner Großbuchstabe wie `npm run X`) und zählen nur in der Zählzeile `Platzhalter`. Eine Zeile mit „überholt“, „entfernt“, „gelöscht“ oder „noch nicht angelegt“
 * (dasselbe Muster wie wissen-pfade, `UEBERHOLT`) meldet den fehlenden Namen als `überholt vermerkt`, nicht als fehlend.
 * Zeilen mit `--prefix` oder `-w`/`--workspace` meinen eine andere package.json und werden nicht gegen die Wurzel geprüft (Zählzeile `fremdes Paket`).
 * Die Grenze ist eine Ratsche wie bei wissen-pfade: nur durch --festschreiben gesenkt; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 *
 * Reine Logik: `npmSkripte(text, skripte)` → { fehlend, platzhalter, ueberholt, fremd, ok } (je Liste von { zeile, name }).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'
import { UEBERHOLT } from './wissen-pfade.mjs'

export const GRENZE_PFAD = 'tools/wissen-npm-skripte-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 09.12.2026 (Befund PR 6407: npm run check:herkunftsland und check:invarianten gab es nie).'
const PLATZHALTER = /^[A-Z]$|[<>*…{}$]|\.\.\./
const FREMD = /(?:^|\s)(?:--prefix|--workspace|-w)(?:\s|=)/
const NPM_RUN = /\bnpm run((?:\s+-{1,2}[\w-]+)*)\s+([^\s`'")„“”‚‘’»«]+)/g

/** Ist die Datei eine, die der Wächter liest? (Pfad aus `git ls-files`.) */
export const istPruefDatei = (p) =>
  /^docs\/wissen\/[^/]+\.md$/.test(p) || p === 'CLAUDE.md' || /^\.claude\/agents\/[^/]+\.md$/.test(p) || /^\.claude\/baum\/.+\.md$/.test(p) || /^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(p)

/** Skriptname aus dem Rohstück hinter `npm run`: Satzzeichen am Ende ab (`name.`, `name,`, `name:`), sonst unverändert. */
export const namenBereinigt = (roh) => roh.replace(/[.,;:!?]+$/, '')

/** Eingabe: Text einer Datei, Menge der Skriptnamen aus package.json. */
export function npmSkripte(text, skripte) {
  const aus = { fehlend: [], platzhalter: [], ueberholt: [], fremd: [], ok: [] }
  text.split('\n').forEach((zeile, i) => {
    for (const m of zeile.matchAll(NPM_RUN)) {
      const name = namenBereinigt(m[2])
      if (!name) continue
      const eintrag = { zeile: i + 1, name }
      if (PLATZHALTER.test(name)) aus.platzhalter.push(eintrag)
      else if (FREMD.test(zeile)) aus.fremd.push(eintrag)
      else if (skripte.has(name)) aus.ok.push(eintrag)
      else if (UEBERHOLT.test(zeile)) aus.ueberholt.push(eintrag)
      else aus.fehlend.push(eintrag)
    }
  })
  return aus
}

/** Urteil der Ratsche: rot, wenn mehr fehlen als erlaubt; `senkbar`, wenn weniger fehlen. */
export const urteil = (fehlend, grenze) => ({ rot: fehlend > grenze, senkbar: fehlend < grenze })

/** Neue Grenze nach --festschreiben: sinkt auf den Stand, steigt nie. */
export const neueGrenze = (fehlend, grenze) => Math.min(fehlend, grenze)

/** Fehlertext, wenn die Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  return Number.isInteger(basis) && grenze > basis ? `${GRENZE_PFAD}: Grenze ${grenze} ist höher als auf der Basis (${basis}), sie darf nur sinken.` : null
}

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

function leseGrenze(datei) {
  if (!existsSync(datei)) return 0
  const wert = JSON.parse(readFileSync(datei, 'utf8')).fehlend
  if (!Number.isInteger(wert) || wert < 0) throw new Error(`${GRENZE_PFAD}: „fehlend“ ist keine ganze Zahl ≥ 0`)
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
  return JSON.parse(g('show', `${sha}:${GRENZE_PFAD}`)).fehlend
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const bericht = process.argv.includes('--bericht')
  const festschreiben = process.argv.includes('--festschreiben')
  const skripte = new Set(Object.keys(JSON.parse(readFileSync(join(wurzel, 'package.json'), 'utf8')).scripts ?? {}))
  const dateien = git(wurzel, ['ls-files']).stdout.split('\n').filter(istPruefDatei).sort()
  const summe = { fehlend: 0, platzhalter: 0, ueberholt: 0, fremd: 0, ok: 0 }
  for (const datei of dateien) {
    if (!existsSync(join(wurzel, datei))) continue
    const r = npmSkripte(readFileSync(join(wurzel, datei), 'utf8'), skripte)
    for (const k of Object.keys(summe)) summe[k] += r[k].length
    if (r.fehlend.length) console.log(`${datei}: fehlend ${r.fehlend.length}`)
    for (const e of r.fehlend) console.log(`  ${datei}:${e.zeile} npm run ${e.name}`)
  }
  console.log(`Summe: fehlend ${summe.fehlend}`)
  console.log(`vorhanden ${summe.ok}`)
  console.log(`Platzhalter ${summe.platzhalter}`)
  console.log(`überholt vermerkt ${summe.ueberholt}`)
  console.log(`fremdes Paket ${summe.fremd}`)
  if (bericht) return 0
  const grenzDatei = join(wurzel, GRENZE_PFAD)
  const grenze = leseGrenze(grenzDatei)
  if (festschreiben) {
    const neu = neueGrenze(summe.fehlend, grenze)
    if (neu < grenze) writeFileSync(grenzDatei, `${JSON.stringify({ _hinweis: HINWEIS, fehlend: neu }, null, 2)}\n`)
    console.log(`Grenze ${grenze} → ${neu}.`)
    return 0
  }
  let basis
  try {
    basis = basisGrenze(wurzel)
  } catch (e) {
    console.error(`wissen-npm-skripte: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe.fehlend, grenze)
  if (u.rot) {
    console.error(`Unbekannte npm-Skripte in der Doku: ${summe.fehlend} fehlend, höchstens ${grenze} erlaubt. Auf ein Skript aus package.json umschreiben oder in derselben Zeile vermerken („entfernt“, „gelöscht“, „überholt“, „noch nicht angelegt“).`)
    return 1
  }
  console.log(`npm-Skripte in der Doku in Ordnung: ${summe.fehlend} fehlend, höchstens ${grenze} erlaubt.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-npm-skripte.mjs --festschreiben' : ''}`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
