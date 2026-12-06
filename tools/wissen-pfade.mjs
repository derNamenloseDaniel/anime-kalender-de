/**
 * Lesewerkzeug: Backtick-Pfade in `docs/wissen/*.md` gegen `git ls-files` abgleichen.
 * Aufruf: `node tools/wissen-pfade.mjs [--streng]` (nur melden, kein Gate, in keinem Workflow).
 *
 * Gemeldet wird je Datei `fehlend N` mit Datei:Zeile und Pfad. Nicht verschwiegen, sondern je in
 * einer eigenen Zählzeile ausgewiesen: `ausgenommen (ignoriert)` (gitignoriert), `ausgenommen (lokal)`
 * (`.git/info/exclude`, fest `daniel-zum-abarbeiten/`, siehe docs/wissen/projektregeln-im-detail.md
 * „Vor dem Commit“), `Platzhalter` (`<…>`, `*`, `…`, `{`) und `überholt vermerkt` (fehlender Pfad in einer Zeile,
 * die das Wort „überholt“, „entfernt“, „gelöscht“ oder „noch nicht angelegt“ (geplante, nie angelegte Datei, gleiche Rolle) trägt, klein oder mit großem Anfang, ganzes Wort; nur dieselbe Zeile,
 * ein Absatzvermerk zählt nicht, weil Aufzählungspunkte hier je eine Zeile sind). Exit 0 immer, mit `--streng` Exit 1 bei fehlend > 0.
 *
 * Reine Logik: `wissenPfade(text, repoPfade, ausnahme)`. `ausnahme(pfad)` liefert 'lokal', 'ignoriert' oder null.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ANFAENGE = ['shared/', 'pipeline/', 'tools/', 'web/', 'worker/', 'data/', 'extension/', 'docs/', '.claude/']
export const LOKAL_FEST = ['daniel-zum-abarbeiten/']
const PLATZHALTER = /[<>*…{}]|\.\.\./
// Vermerkwort in derselben Zeile: ganzes Wort bzw. ganze Wortfolge „noch nicht angelegt“, klein oder mit großem Anfang (nicht „überholte“, nicht „ÜBERHOLT?“).
const UEBERHOLT = /(?<!\p{L})(?:[üÜ]berholt|[eE]ntfernt|[gG]elöscht|[nN]och nicht angelegt)(?!\p{L})/u

/** Pfad aus dem Inhalt eines Backtick-Stücks: erstes Wort, ohne `:Zeile`, Satzzeichen und Schrägstrich am Ende. */
export function pfadAusStueck(stueck) {
  const wort = stueck.trim().split(/\s+/)[0] ?? ''
  if (![...ANFAENGE, ...LOKAL_FEST].some((a) => wort.startsWith(a))) return null
  return wort.replace(/:[\w\-–,]*$/, '').replace(/#.*$/, '').replace(/[,.;)]+$/, '').replace(/\/+$/, '')
}

/** Eingabe: Text einer Datei, Menge der Repo-Pfade (git ls-files), Ausnahme-Prüfer. */
export function wissenPfade(text, repoPfade, ausnahme = () => null) {
  const ordner = new Set()
  for (const p of repoPfade) for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) ordner.add(p.slice(0, i))
  const aus = { fehlend: [], ignoriert: [], lokal: [], platzhalter: [], ueberholt: [] }
  const ordne = (zeile, i, pfad, platzhalter) => {
    const eintrag = { zeile: i + 1, pfad }
    if (platzhalter) return aus.platzhalter.push(eintrag)
    if (repoPfade.has(pfad) || ordner.has(pfad)) return
    const art = ausnahme(pfad)
    if (art === 'lokal') aus.lokal.push(eintrag)
    else if (art === 'ignoriert') aus.ignoriert.push(eintrag)
    else if (UEBERHOLT.test(zeile)) aus.ueberholt.push(eintrag)
    else aus.fehlend.push(eintrag)
  }
  let imZaun = false
  text.split('\n').forEach((zeile, i) => {
    if (/^\s*(```|~~~)/.test(zeile)) { imZaun = !imZaun; return }
    if (imZaun) return
    for (const m of zeile.matchAll(/`([^`]+)`/g)) {
      const pfad = pfadAusStueck(m[1])
      if (pfad) ordne(zeile, i, pfad, PLATZHALTER.test(m[1].trim().split(/\s+/)[0]))
    }
  })
  return aus
}

// Lokale Ausnahmen: feste Liste plus einfache Ordner-/Dateizeilen aus `.git/info/exclude` (ein führendes Doppelstern-Segment entfällt, übrige Muster mit Stern bleiben ungelesen).
export function lokaleAusnahmen(excludeText) {
  const aus = [...LOKAL_FEST]
  for (const roh of (excludeText ?? '').split('\n')) {
    const z = roh.trim().replace(/^\*\*\//, '')
    if (!z || z.startsWith('#') || z.includes('*')) continue
    aus.push(z.replace(/^\/+/, ''))
  }
  return aus
}

export function istLokal(pfad, ausnahmen) {
  return ausnahmen.some((a) => (a.endsWith('/') ? pfad.startsWith(a) || `${pfad}/` === a : pfad === a || pfad.startsWith(`${a}/`)))
}

const git = (wurzel, args, input) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', input, maxBuffer: 1 << 28, windowsHide: true })

function dateien(ordner) {
  return readdirSync(ordner).filter((d) => d.endsWith('.md')).sort()
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const streng = process.argv.includes('--streng')
  const repoPfade = new Set(git(wurzel, ['ls-files']).stdout.split('\n').filter(Boolean))
  const excl = git(wurzel, ['rev-parse', '--git-path', 'info/exclude']).stdout.trim()
  const exclPfad = excl.startsWith('/') || /^[A-Za-z]:/.test(excl) ? excl : join(wurzel, excl)
  const lokal = lokaleAusnahmen(existsSync(exclPfad) ? readFileSync(exclPfad, 'utf8') : null)
  const zwischen = new Map()
  const ausnahme = (pfad) => {
    if (istLokal(pfad, lokal)) return 'lokal'
    // Ein ignorierter Ordner ohne Schrägstrich trifft das Muster `ordner/` nur mit angehängtem `/`.
    if (!zwischen.has(pfad)) zwischen.set(pfad, [pfad, `${pfad}/`].some((p) => git(wurzel, ['check-ignore', '-q', '--', p]).status === 0))
    return zwischen.get(pfad) ? 'ignoriert' : null
  }
  const summe = { fehlend: 0, ignoriert: 0, lokal: 0, platzhalter: 0, ueberholt: 0 }
  const ordner = join(wurzel, 'docs', 'wissen')
  for (const name of dateien(ordner)) {
    const r = wissenPfade(readFileSync(join(ordner, name), 'utf8'), repoPfade, ausnahme)
    for (const k of Object.keys(summe)) summe[k] += r[k].length
    console.log(`docs/wissen/${name}: fehlend ${r.fehlend.length}, ausgenommen (ignoriert) ${r.ignoriert.length}, ausgenommen (lokal) ${r.lokal.length}, Platzhalter ${r.platzhalter.length}, überholt vermerkt ${r.ueberholt.length}`)
    for (const e of r.fehlend) console.log(`  docs/wissen/${name}:${e.zeile} ${e.pfad}`)
  }
  console.log(`Summe: fehlend ${summe.fehlend}`)
  console.log(`ausgenommen (ignoriert) ${summe.ignoriert}`)
  console.log(`ausgenommen (lokal) ${summe.lokal}`)
  console.log(`Platzhalter ${summe.platzhalter}`)
  console.log(`überholt vermerkt ${summe.ueberholt}`)
  return streng && summe.fehlend > 0 ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
