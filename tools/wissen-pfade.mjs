/**
 * Wächter „tote Pfade in der Doku“: Backtick-Pfade und relative Markdown-Links gegen `git ls-files` abgleichen.
 * Geprüft werden die versionierten `docs/wissen/*.md`, `docs/konzept/**.md` und die `.md` der Wurzel (`status.md`, `PLAN.md`, …);
 * `docs/archiv/` und andere Ordner nicht (ein Archiv darf von Entferntem erzählen). Seit 06.12.2026 ein Gate in `check:logic`.
 *
 *   node tools/wissen-pfade.mjs                  Gate: Exit 1, wenn mehr Pfade fehlen als tools/wissen-pfade-grenze.json erlaubt (fehlt die Datei: 0)
 *   node tools/wissen-pfade.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-pfade.mjs --streng         Exit 1 bei fehlend > 0
 *   node tools/wissen-pfade.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Die Grenze ist eine Ratsche: sie sinkt nur durch --festschreiben, nie von Hand nach oben; im PR-Ereignis ist eine höhere Grenze als
 * auf der Basis (erster Elternteil des Merge-Commits) rot. Ein neuer toter Verweis wird
 * auf den heutigen Ort umgeschrieben oder in derselben Zeile vermerkt.
 *
 * Gemeldet wird je Datei `fehlend N` mit Datei:Zeile und Pfad. Nicht verschwiegen, sondern je in
 * einer eigenen Zählzeile ausgewiesen: `ausgenommen (ignoriert)` (gitignoriert), `ausgenommen (lokal)`
 * (`.git/info/exclude`, fest `daniel-zum-abarbeiten/`, siehe docs/wissen/projektregeln-im-detail/vor-dem-commit.md
 * „Vor dem Commit“), `Platzhalter` (`<…>`, `*`, `…`, `{`) und `überholt vermerkt` (fehlender Pfad in einer Zeile,
 * die das Wort „überholt“, „entfernt“, „gelöscht“ oder „noch nicht angelegt“ (geplante, nie angelegte Datei, gleiche Rolle) trägt, klein oder mit großem Anfang, ganzes Wort; nur dieselbe Zeile,
 * ein Absatzvermerk zählt nicht, weil Aufzählungspunkte hier je eine Zeile sind).
 * Links: `[Text](ziel)` und `![Bild](ziel)` außerhalb von Codezaun und Inline-Code, relativ zur Datei aufgelöst; Adressen mit Schema
 * (`https:`, `file:`, `mailto:`), reine Anker, absolute Pfade und Ziele oberhalb der Repo-Wurzel zählen nicht.
 *
 * Reine Logik: `wissenPfade(text, repoPfade, ausnahme, datei)`. `ausnahme(pfad)` liefert 'lokal', 'ignoriert' oder null;
 * ohne `datei` werden Links nicht geprüft.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'

export const ANFAENGE = ['shared/', 'pipeline/', 'tools/', 'web/', 'worker/', 'data/', 'extension/', 'docs/', '.claude/']
export const LOKAL_FEST = ['daniel-zum-abarbeiten/']
export const GRENZE_PFAD = 'tools/wissen-pfade-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 06.12.2026 (nach dem Doku-PR „tote Pfade und Links“).'
const PLATZHALTER = /[<>*…{}]|\.\.\./
// Vermerkwort in derselben Zeile: ganzes Wort bzw. ganze Wortfolge „noch nicht angelegt“, klein oder mit großem Anfang (nicht „überholte“, nicht „ÜBERHOLT?“).
export const UEBERHOLT = /(?<!\p{L})(?:[üÜ]berholt|[eE]ntfernt|[gG]elöscht|[nN]och nicht angelegt)(?!\p{L})/u
const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const SCHEMA = /^[a-z][\w+.-]*:/i

/** Pfad aus dem Inhalt eines Backtick-Stücks: erstes Wort, ohne `:Zeile`, Satzzeichen und Schrägstrich am Ende. */
export function pfadAusStueck(stueck) {
  const wort = stueck.trim().split(/\s+/)[0] ?? ''
  if (![...ANFAENGE, ...LOKAL_FEST].some((a) => wort.startsWith(a))) return null
  return wort.replace(/:[\w\-–,]*$/, '').replace(/#.*$/, '').replace(/[,.;)]+$/, '').replace(/\/+$/, '')
}

/**
 * Repo-Pfad eines Link-Ziels relativ zu `datei`; null, wenn es keine Datei im Repo meinen kann (Schema, Anker, absolut,
 * oberhalb der Wurzel). Platzhalter kommen unverändert zurück (der Aufrufer zählt sie).
 */
export function linkZiel(roh, datei) {
  const ohneAnker = roh.replace(/#.*$/, '')
  if (!ohneAnker || SCHEMA.test(ohneAnker) || ohneAnker.startsWith('/')) return null
  let ziel = ohneAnker
  try {
    ziel = decodeURIComponent(ohneAnker)
  } catch {
    // kaputte %-Folge: wörtlich nehmen
  }
  if (PLATZHALTER.test(ziel)) return ziel
  const pfad = posix.normalize(posix.join(posix.dirname(datei), ziel)).replace(/\/+$/, '')
  return pfad === '..' || pfad.startsWith('../') ? null : pfad
}

const ORDNER = new WeakMap()

/** Alle Ordner der Repo-Pfade, je Menge einmal gebaut (der Lauf fragt sie für jede Wissensdatei ab). */
function ordnerVon(repoPfade) {
  let ordner = ORDNER.get(repoPfade)
  if (!ordner) {
    ordner = new Set()
    for (const p of repoPfade) for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) ordner.add(p.slice(0, i))
    ORDNER.set(repoPfade, ordner)
  }
  return ordner
}

/** Eingabe: Text einer Datei, Menge der Repo-Pfade (git ls-files), Ausnahme-Prüfer, Repo-Pfad der Datei (für Links). */
export function wissenPfade(text, repoPfade, ausnahme = () => null, datei = null) {
  const ordner = ordnerVon(repoPfade)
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
    if (!datei) return
    for (const m of zeile.replace(/`[^`]*`/g, '').matchAll(LINK)) {
      const pfad = linkZiel(m[1], datei)
      if (pfad) ordne(zeile, i, pfad, PLATZHALTER.test(pfad))
    }
  })
  return aus
}

/** Welche versionierten Dateien der Wächter prüft (sortiert). */
export function pruefDateien(repoPfade) {
  return [...repoPfade].filter((p) => /^docs\/wissen\/.+\.md$/.test(p) || /^docs\/konzept\/.+\.md$/.test(p) || /^[^/]+\.md$/.test(p)).sort()
}

/** Urteil der Ratsche: rot, wenn mehr fehlen als erlaubt; `senkbar`, wenn weniger fehlen (dann --festschreiben). */
export function urteil(fehlend, grenze) {
  return { rot: fehlend > grenze, senkbar: fehlend < grenze }
}

/** Neue Grenze nach --festschreiben: sinkt auf den Stand, steigt nie. */
export const neueGrenze = (fehlend, grenze) => Math.min(fehlend, grenze)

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

function leseGrenze(datei) {
  if (!existsSync(datei)) return 0
  const wert = JSON.parse(readFileSync(datei, 'utf8')).fehlend
  if (!Number.isInteger(wert) || wert < 0) throw new Error(`${GRENZE_PFAD}: „fehlend“ ist keine ganze Zahl ≥ 0`)
  return wert
}

/** Grenze auf der Basis (PR-Ereignis: erster Elternteil des Merge-Commits, wie tools/shared-ungetestet.mjs); sonst null, ebenso ohne Datei dort. */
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

/** Fehlertext, wenn die Grenze höher steht als auf der Basis (die Ratsche darf nur sinken); sonst null. */
export function basisFehler(grenze, basis) {
  return Number.isInteger(basis) && grenze > basis ? `${GRENZE_PFAD}: Grenze ${grenze} ist höher als auf der Basis (${basis}), sie darf nur sinken.` : null
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const streng = process.argv.includes('--streng')
  const bericht = process.argv.includes('--bericht')
  const festschreiben = process.argv.includes('--festschreiben')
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
  for (const datei of pruefDateien(repoPfade)) {
    if (!existsSync(join(wurzel, datei))) continue
    const r = wissenPfade(readFileSync(join(wurzel, datei), 'utf8'), repoPfade, ausnahme, datei)
    for (const k of Object.keys(summe)) summe[k] += r[k].length
    console.log(`${datei}: fehlend ${r.fehlend.length}, ausgenommen (ignoriert) ${r.ignoriert.length}, ausgenommen (lokal) ${r.lokal.length}, Platzhalter ${r.platzhalter.length}, überholt vermerkt ${r.ueberholt.length}`)
    for (const e of r.fehlend) console.log(`  ${datei}:${e.zeile} ${e.pfad}`)
  }
  console.log(`Summe: fehlend ${summe.fehlend}`)
  console.log(`ausgenommen (ignoriert) ${summe.ignoriert}`)
  console.log(`ausgenommen (lokal) ${summe.lokal}`)
  console.log(`Platzhalter ${summe.platzhalter}`)
  console.log(`überholt vermerkt ${summe.ueberholt}`)
  if (bericht) return 0
  if (streng) return summe.fehlend > 0 ? 1 : 0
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
    console.error(`wissen-pfade: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe.fehlend, grenze)
  if (u.rot) {
    console.error(`Tote Verweise: ${summe.fehlend} fehlend, höchstens ${grenze} erlaubt. Auf den heutigen Ort umschreiben oder in derselben Zeile vermerken („entfernt“, „gelöscht“, „überholt“, „noch nicht angelegt“).`)
    return 1
  }
  console.log(`Tote Verweise in Ordnung: ${summe.fehlend} fehlend, höchstens ${grenze} erlaubt.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-pfade.mjs --festschreiben' : ''}`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
