/**
 * Wächter „Bezeichner ohne Code“: `docs/wissen/*.md` nennt Funktionen, Konstanten und Komponenten in Backticks. Zerlegt oder
 * benennt ein Umbau sie um, bleibt der Name in der Doku stehen. `tools/wissen-pfade.mjs` prüft Pfade, `tools/wissen-namen.mjs`
 * nur Name-in-Datei-Sätze, `tools/wissen-zeilen.mjs` Zeilenbelege. Dieser Wächter prüft den Namen allein:
 *
 *   Ein Backtick-Ausdruck, der ein Code-Bezeichner ist (camelCase wie `fooBarBaz` oder PascalCase wie `FooBarBaz`, mindestens
 *   6 Zeichen, nur Buchstaben und Ziffern, höchstens ein angehängtes `()`; kein Pfad, kein Leerzeichen, kein Punkt), und der
 *   als ganzes Wort in keiner versionierten Code-Datei (ts, tsx, js, mjs, cjs, sh unter pipeline/, shared/, web/src/, worker/src/,
 *   tools/, extension/) vorkommt, ist ein Fund.
 *
 * Kein Fund: Zeilen mit Vermerkwort („entfernt“, „nicht mehr“, „gestrichen“, „früher“, „geplant“, „nie gebaut“, „noch nicht“, „im Code nicht gefunden“, „fremde Schnittstelle“ (Namen aus AniList, Claude-Werkzeugen, anderen Diensten), „entfallen“;
 * die Wörter zählen nur außerhalb von Backticks), Codezäune, Wörter mit nur einem Großbuchstaben am Anfang (`Daten`), Pfade.
 * Je Zeile und Name zählt ein Fund.
 *
 *   node tools/wissen-bezeichner.mjs                  Gate: Exit 1, wenn `funde` über tools/wissen-bezeichner-grenze.json liegt (fehlt die Datei: 0)
 *   node tools/wissen-bezeichner.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-bezeichner.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Ratsche wie `wissen-namen`: Grenze sinkt nur durch --festschreiben; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 * Ein Fund wird behoben, indem der Name in der Doku auf den heutigen Namen gesetzt oder der Satz gekürzt wird.
 *
 * Reine Logik: `wissenBezeichner(text, kennt)`; `kennt(name)` sagt, ob der Name im Code steht.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'
import { neueGrenze, pruefDateien, urteil } from './wissen-namen.mjs'

export const GRENZE_PFAD = 'tools/wissen-bezeichner-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 12.12.2026.'
const CODE_ORDNER = /^(?:pipeline|shared|web\/src|worker\/src|tools|extension)\//
const CODE_ENDUNG = /\.(?:ts|tsx|js|mjs|cjs|sh)$/
const VERMERK = /(?<!\p{L})(?:entfernt|nicht mehr|gestrichen|früher|geplant\p{L}*|nie gebaut|noch nicht|im Code nicht gefunden|fremde Schnittstelle|entfallen)(?!\p{L})/iu
const MIN_LAENGE = 6

/** Ist der Backtick-Inhalt ein Code-Bezeichner (camelCase oder PascalCase, ≥ 6 Zeichen, ohne Pfad, Leerzeichen, Punkt)? Ein `()` am Ende gehört dazu. */
export function istBezeichner(s) {
  const name = s.replace(/\(\)$/, '')
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name) || name.length < MIN_LAENGE) return false
  return /^[a-z][A-Za-z0-9]*[A-Z]/.test(name) || /^[A-Z][A-Z0-9]*[a-z][a-z0-9]*[A-Z]/.test(name)
}

/** Alle ganzen Wörter (Bezeichner) eines Quelltexts. */
export const woerter = (inhalt) => new Set(inhalt.match(/[\w$]+/g) ?? [])

/** Welche versionierten Dateien zählen als Code. */
export const codeDateien = (repoPfade) => [...repoPfade].filter((p) => CODE_ORDNER.test(p) && CODE_ENDUNG.test(p)).sort()

/** Funde eines Textes: `{ zeile, name }` je Zeile und Name, in Reihenfolge; `kennt(name)` sagt, ob der Code den Namen enthält. */
export function wissenBezeichner(text, kennt) {
  const funde = []
  let imZaun = false
  text.split('\n').forEach((zeile, i) => {
    if (/^\s*(```|~~~)/.test(zeile)) { imZaun = !imZaun; return }
    if (imZaun || VERMERK.test(zeile.replace(/`[^`]*`/g, ''))) return
    const gesehen = new Set()
    for (const m of zeile.matchAll(/`([^`]+)`/g)) {
      const roh = m[1].trim()
      if (!istBezeichner(roh)) continue
      const name = roh.replace(/\(\)$/, '')
      if (gesehen.has(name)) continue
      gesehen.add(name)
      if (!kennt(name)) funde.push({ zeile: i + 1, name })
    }
  })
  return funde
}

/** Fehlertext, wenn die Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  if (!basis || !Number.isInteger(basis.funde) || grenze <= basis.funde) return null
  return `${GRENZE_PFAD}: funde ${grenze} > Basis ${basis.funde}, die Grenze darf nur sinken.`
}

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

function leseGrenze(datei) {
  if (!existsSync(datei)) return 0
  const j = JSON.parse(readFileSync(datei, 'utf8'))
  if (!Number.isInteger(j.funde) || j.funde < 0) throw new Error(`${GRENZE_PFAD}: „funde“ ist keine ganze Zahl ≥ 0`)
  return j.funde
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
  return JSON.parse(g('show', `${sha}:${GRENZE_PFAD}`))
}

function messen(wurzel) {
  const repoPfade = new Set(git(wurzel, ['ls-files']).stdout.split('\n').filter(Boolean))
  const bekannt = new Set()
  for (const p of codeDateien(repoPfade)) {
    const voll = join(wurzel, p)
    if (existsSync(voll)) for (const w of woerter(readFileSync(voll, 'utf8'))) bekannt.add(w)
  }
  let summe = 0
  for (const datei of pruefDateien(repoPfade)) {
    const funde = wissenBezeichner(readFileSync(join(wurzel, datei), 'utf8'), (n) => bekannt.has(n))
    summe += funde.length
    for (const f of funde) console.log(`${datei}:${f.zeile} ${f.name}`)
  }
  return summe
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const summe = messen(wurzel)
  console.log(`Summe: funde ${summe}`)
  if (process.argv.includes('--bericht')) return 0
  const grenzDatei = join(wurzel, GRENZE_PFAD)
  const grenze = leseGrenze(grenzDatei)
  if (process.argv.includes('--festschreiben')) {
    const neu = neueGrenze(summe, grenze)
    if (neu < grenze) writeFileSync(grenzDatei, `${JSON.stringify({ _hinweis: HINWEIS, funde: neu }, null, 2)}\n`)
    console.log(`Grenze funde ${grenze} → ${neu}.`)
    return 0
  }
  let basis
  try {
    basis = basisGrenze(wurzel)
  } catch (e) {
    console.error(`wissen-bezeichner: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe, grenze)
  if (u.rot) {
    console.error(`Bezeichner ohne Code: ${summe} (erlaubt ${grenze}). Der Name steht in keiner Code-Datei mehr: auf den heutigen Namen setzen oder den Satz kürzen.`)
    return 1
  }
  console.log(`Bezeichner in Ordnung: funde ${summe}/${grenze}.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-bezeichner.mjs --festschreiben' : ''}`)
  return 0
}

if (fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
