#!/usr/bin/env node
/**
 * Wächter gegen stumme Fehlerpfade (Projektziel 1, 13.11.2026); Ratsche wie tools/design-klassen.mjs:
 *  - Code: leerer catch / catch mit nur Leerwert-return (eslint.stumm.config.js) je Datei in pipeline, tools, worker, shared
 *  - Workflows und Composite-Actions (.github/workflows, .github/actions): `|| true` / `|| echo` / `|| :` / `|| exit 0` braucht
 *    `# stumm: <Grund>` in derselben oder der Vorzeile
 * Die Zahl je Datei darf nur sinken, eine Datei ohne Eintrag erlaubt 0 (Grenzen: tools/stumme-pfade-grenzen.json).
 * Die Grenzdatei selbst wird gegen ihren Stand auf origin/main (Merge-Basis) verglichen: ein höherer oder neuer Eintrag ist rot.
 *
 *   node tools/stumme-pfade.mjs                  prüfen (Exit 1 bei Überschreitung)
 *   node tools/stumme-pfade.mjs --liste          Fundstellen
 *   node tools/stumme-pfade.mjs --festschreiben  gesunkene Werte übernehmen (erhöht nie; nur der Bestandsbau)
 *   --wurzel <ordner> --grenzen <datei> --konfig <datei> --git <ordner>   andere Wurzel, Grenzen, ESLint-Konfig, Git-Repo (Test)
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { NODE_SCHALTER } from './lauf-tempo.mjs'
import { ratscheExit, wirksamOderNull } from './ratsche-main.mjs'

const REPO = resolve(import.meta.dirname, '..')
const HINWEIS =
  'Wird nur von tools/stumme-pfade.mjs --festschreiben gesenkt (Bestandsbau, tools/commit-data.sh), nie von Hand erhöht. Ausgangswerte 13.11.2026.'
const STUMM = /\|\|\s*(true\b|echo\b|:(?=\s|$)|exit\s+0\b)/
const GRENZDATEI = 'tools/stumme-pfade-grenzen.json'
const BEGRUENDET = /#\s*stumm:\s*\S/

function existiert(wurzel, ordner) {
  try {
    return readdirSync(join(wurzel, ordner)).length > 0
  } catch {
    return false
  }
}

const CODE = /\.(ts|tsx|mts|cts|mjs|cjs|js)$/
const VORFILTER_AB = 200
const LEERER_BLOCK = /\{\s*\}/g
// Hinter diesen Zeichen und Wörtern steht ein Objekt (`= {}`, `({})`, `?? {}`, `return {}`) oder ein Funktionsrumpf (`=> {}`), kein leerer Block.
const KEIN_BLOCK_DAVOR = /[=(,?|&[>]$|\breturn$/

/**
 * Kann eine der Regeln in `text` anschlagen? Jede braucht das Wort `catch` oder einen leeren Block. Im Zweifel ja (auch bei einem Zeilenkommentar davor,
 * dessen letztes Zeichen täuschen könnte); entscheiden muss immer ESLint. Gemessen 22.12.2026: 1512 von 4268 Dateien bleiben übrig.
 */
export function kannAnschlagen(text) {
  if (/\bcatch\b/.test(text)) return true
  for (const m of text.matchAll(LEERER_BLOCK)) {
    const davor = text.slice(Math.max(0, m.index - 300), m.index).trimEnd()
    if (!KEIN_BLOCK_DAVOR.test(davor) || davor.slice(davor.lastIndexOf('\n') + 1).includes('//')) return true
  }
  return false
}

/** Codedateien unter `ordner` (relativ zur Wurzel), ohne `node_modules` wie bei ESLint. */
function codeDateien(wurzel, ordner) {
  return readdirSync(join(wurzel, ordner), { withFileTypes: true }).flatMap((e) => {
    const pfad = `${ordner}/${e.name}`
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : codeDateien(wurzel, pfad)
    return CODE.test(e.name) ? [pfad] : []
  })
}

/**
 * Die Dateien, die ESLint sehen muss: Regel möglich, oder TypeScript liest sie nicht fehlerfrei (dann urteilt ESLint; ein Parsefehler zählt nie als 0).
 * Unter `VORFILTER_AB` Dateien gehen alle an ESLint: Der Vorfilter spart erst im ganzen Repo mehr, als das Laden von TypeScript kostet.
 */
async function fuerEslint(texte) {
  if (texte.length < VORFILTER_AB) return texte.map(([pfad]) => pfad)
  const { default: ts } = await import('typescript')
  const lesbar = (pfad, text) => ts.createSourceFile(pfad, text, ts.ScriptTarget.Latest, false).parseDiagnostics.length === 0
  return texte.filter(([pfad, text]) => kannAnschlagen(text) || !lesbar(pfad, text)).map(([pfad]) => pfad)
}

/** Dateilisten, die auf eine Befehlszeile passen (Windows: 32.767 Zeichen). */
function stapel(dateien, hoechstens = 24_000) {
  const alle = []
  let laenge = Infinity
  for (const d of dateien) {
    if (laenge + d.length + 1 > hoechstens) {
      alle.push([])
      laenge = 0
    }
    alle.at(-1).push(d)
    laenge += d.length + 1
  }
  return alle
}

function eslintLauf(wurzel, konfig, dateien) {
  const eslint = join(REPO, 'node_modules/eslint/bin/eslint.js')
  const lauf = spawnSync(process.execPath, [...NODE_SCHALTER, eslint, '-c', konfig, '-f', 'json', ...dateien], {
    cwd: wurzel,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    timeout: 300_000,
  })
  if (lauf.status > 1 || !lauf.stdout) throw new Error(`eslint lief nicht durch: ${lauf.stderr || lauf.status}`)
  return JSON.parse(lauf.stdout)
}

/** Fundstellen im Code je Datei: `{ 'pfad': ['zeile regel', …] }`. Ein Parsefehler bricht den Lauf ab, er zählt nicht als 0. */
export async function codeFunde(wurzel, konfig = join(REPO, 'eslint.stumm.config.js')) {
  const ordner = ['pipeline', 'tools', 'worker', 'shared'].filter((o) => existiert(wurzel, o))
  const texte = ordner.flatMap((o) => codeDateien(wurzel, o)).map((p) => [p, readFileSync(join(wurzel, p), 'utf8')])
  const verdacht = await fuerEslint(texte)
  const funde = {}
  for (const datei of stapel(verdacht).flatMap((s) => eslintLauf(wurzel, konfig, s))) {
    const pfad = relative(wurzel, datei.filePath).replaceAll('\\', '/')
    for (const m of datei.messages) {
      if (m.fatal) throw new Error(`${pfad}:${m.line} nicht lesbar: ${m.message}`)
      if (m.ruleId) (funde[pfad] ??= []).push(`${m.line} ${m.ruleId}`)
    }
  }
  return funde
}

/** Zeilen mit `|| true`/`|| echo`/`|| :`/`|| exit 0` ohne `# stumm: Grund` in derselben oder der Vorzeile, je Workflow-Datei. */
export function workflowFunde(wurzel) {
  const funde = {}
  for (const pfad of workflowDateien(wurzel)) {
    const zeilen = readFileSync(join(wurzel, pfad), 'utf8').split('\n')
    zeilen.forEach((z, i) => {
      if (STUMM.test(z) && !BEGRUENDET.test(z) && !BEGRUENDET.test(zeilen[i - 1] ?? '')) funde[pfad] = [...(funde[pfad] ?? []), `${i + 1}`]
    })
  }
  return funde
}

/** Workflow-Dateien und Composite-Actions relativ zur Wurzel; fehlende Ordner (Test-Wurzeln) zählen nicht. */
function workflowDateien(wurzel) {
  const liste = (ordner) => {
    try {
      return readdirSync(join(wurzel, ordner)).map((n) => `${ordner}/${n}`)
    } catch {
      return []
    }
  }
  const aktionen = liste('.github/actions').flatMap((a) => liste(a))
  return [...liste('.github/workflows'), ...aktionen].filter((p) => /\.ya?ml$/.test(p))
}

const zahlen = (funde) => Object.fromEntries(Object.entries(funde).map(([p, l]) => [p, l.length]))
const summe = (z) => Object.values(z).reduce((a, b) => a + b, 0)

/** Dateien über ihrer Grenze (fehlender Eintrag erlaubt 0). */
export function zuViel(ist, erlaubt) {
  return Object.entries(ist)
    .filter(([pfad, n]) => n > (erlaubt[pfad] ?? 0))
    .map(([pfad, n]) => `${pfad}: ${n} statt höchstens ${erlaubt[pfad] ?? 0}`)
}

/** Neue Grenzen: nur gesunkene Werte, erledigte Dateien fallen heraus, nie ein höherer. */
export function gesenkt(ist, erlaubt) {
  const neu = {}
  for (const [pfad, grenze] of Object.entries(erlaubt)) {
    const n = ist[pfad] ?? 0
    if (n > 0) neu[pfad] = Math.min(n, grenze)
  }
  return neu
}

function git(ordner, ...args) {
  return spawnSync('git', ['-C', ordner, ...args], { encoding: 'utf8', timeout: 60_000 })
}

/** Grenzdatei am Stand der Merge-Basis mit origin/main (sonst origin/main selbst); `entfaellt` nennt den Grund. */
export function basisGrenzen(gitOrdner) {
  if (git(gitOrdner, 'rev-parse', '--verify', '-q', 'origin/main').status !== 0) return { entfaellt: 'origin/main fehlt' }
  const basis = git(gitOrdner, 'merge-base', 'origin/main', 'HEAD')
  const ref = basis.status === 0 ? basis.stdout.trim() : 'origin/main'
  const datei = git(gitOrdner, 'show', `${ref}:${GRENZDATEI}`)
  if (datei.status !== 0) return { entfaellt: 'Grenzdatei steht noch nicht auf origin/main' }
  return { grenzen: JSON.parse(datei.stdout) }
}

/** Einträge der Grenzdatei, die höher sind als in der Basis (neue Einträge zählen gegen 0). */
export function angehoben(erlaubt, basis) {
  const ergebnis = []
  for (const art of ['code', 'workflows'])
    for (const [pfad, n] of Object.entries(erlaubt[art] ?? {})) {
      const alt = basis[art]?.[pfad] ?? 0
      if (n > alt) ergebnis.push(`${art} ${pfad}: Grenze ${n} statt höchstens ${alt} auf origin/main`)
    }
  return ergebnis
}

/** Ausgangswerte für die erste Grenzdatei. */
export function ausgangswerte(ist) {
  return { _hinweis: HINWEIS, code: ist.code, workflows: ist.workflows }
}

function argument(name, vorgabe) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? resolve(process.argv[i + 1]) : vorgabe
}

function melden(zuhoch, hoch) {
  if (hoch.length) console.error(`✖ Grenzdatei von Hand angehoben:\n  ${hoch.join('\n  ')}`)
  if (zuhoch.code.length)
    console.error(`✖ Neue stumme catch-Blöcke (leer oder nur Leerwert-return):\n  ${zuhoch.code.join('\n  ')}\n  Loggen oder werfen. Ein Kommentar im Block genügt nur beim leeren catch; ein catch mit bloßem return {}/null/[] bleibt auch mit Kommentar stumm.`)
  if (zuhoch.workflows.length)
    console.error(`✖ Neues „|| true“/„|| echo“ ohne Begründung:\n  ${zuhoch.workflows.join('\n  ')}\n  „# stumm: <Grund>“ in dieselbe oder die Vorzeile.`)
  console.error('Fundstellen: node tools/stumme-pfade.mjs --liste. Die Grenzen werden nicht angehoben.')
}

/** Basisvergleich (Prüflauf und Festschreiben); das Log nennt, ob er lief. */
function angehobeneGrenzen(erlaubt) {
  const basis = basisGrenzen(argument('--git', REPO))
  if (basis.entfaellt) {
    console.log(`Basisvergleich entfällt: ${basis.entfaellt}`)
    return []
  }
  console.log('Basisvergleich ja')
  return angehoben(erlaubt, basis.grenzen)
}

async function main() {
  const wurzel = argument('--wurzel', REPO)
  const grenzDatei = argument('--grenzen', join(REPO, 'tools/stumme-pfade-grenzen.json'))
  const funde = { code: await codeFunde(wurzel, argument('--konfig', undefined)), workflows: workflowFunde(wurzel) }
  const ist = { code: zahlen(funde.code), workflows: zahlen(funde.workflows) }

  if (process.argv.includes('--liste')) {
    for (const art of Object.keys(funde)) for (const [p, l] of Object.entries(funde[art])) console.log(`${p}: ${l.join(', ')}`)
    return 0
  }
  if (process.argv.includes('--ausgangswerte')) {
    writeFileSync(grenzDatei, JSON.stringify(ausgangswerte(ist), null, 2) + '\n')
    return 0
  }

  const erlaubt = JSON.parse(readFileSync(grenzDatei, 'utf8'))
  // Bei Basis zug gilt je Pfad das Minimum mit der Datei auf origin/main (tools/ratsche-main.mjs); „angehoben“ prüft weiter die eigene Datei.
  const wirksam = wirksamOderNull(erlaubt, grenzDatei, { cwd: REPO })
  if (!wirksam) return ratscheExit()
  const zuhoch = { code: zuViel(ist.code, wirksam.code ?? {}), workflows: zuViel(ist.workflows, wirksam.workflows ?? {}) }
  const hoch = angehobeneGrenzen(erlaubt)
  const ueber = hoch.length || zuhoch.code.length || zuhoch.workflows.length

  if (process.argv.includes('--festschreiben')) {
    if (ueber) {
      melden(zuhoch, hoch)
      return 1
    }
    const neu = { _hinweis: HINWEIS, code: gesenkt(ist.code, erlaubt.code ?? {}), workflows: gesenkt(ist.workflows, erlaubt.workflows ?? {}) }
    writeFileSync(grenzDatei, JSON.stringify(neu, null, 2) + '\n')
    console.log('Gesunkene Werte übernommen.')
    return 0
  }
  if (ueber) {
    melden(zuhoch, hoch)
    return 1
  }
  console.log(`Stumme Fehlerpfade in Ordnung (Altfälle: Code ${summe(ist.code)}, Workflows ${summe(ist.workflows)}).`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main())
