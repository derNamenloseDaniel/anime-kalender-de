/**
 * Wächter „veraltete Namensbelege in der Doku“: `docs/wissen/*.md` sagt Sätze wie „`nameX` steht in `pfad/datei.ts`“. Zerlegt ein
 * Umbau die Datei, bleibt der Satz stehen. `tools/wissen-pfade.mjs` prüft nur, ob der Pfad existiert; `tools/wissen-zeilen.mjs`
 * nur Belege mit Zeilennummer. Dieser Wächter prüft den Namen gegen die Datei:
 *
 *   Im selben Satz (Tabellenzeile: in derselben Zelle) steht genau ein Bezeichner in Backticks (Code-Name: camelCase, snake_case/
 *   KONSTANTE oder mit `()`; kein Pfad, kein Wort) und genau ein Backtick-Pfad einer Code-Datei (ts, tsx, js, mjs, cjs, sh) ohne
 *   Zeilennummer, die es im Repo gibt (oder ein reiner Dateiname wie `amazon.js`, den genau eine versionierte Datei trägt),
 *   und beide stehen in einer der Formen `name` in `pfad`, `name` (`pfad`), `pfad` (`name`), `pfad`: `name`, `pfad` `name`. Kommt der Bezeichner (als ganzes Wort) in dieser Datei nicht vor, ist der Satz `veraltet`.
 *
 * Kein Urteil (der Satz zählt nirgends): zwei Pfade, zwei Bezeichner, ein Pfad mit Zeilennummer, ein Pfad, den es nicht gibt (das
 * meldet `wissen-pfade`), Codezaun, eine andere Verbindung von Name und Pfad (Komma, „aus … in …“: dort steht der Name oft in einer
 * dritten Datei oder ist ein Name der Plattform wie `tmpdir`), Satz mit Vermerkwort der Vergangenheit („früher“, „zuvor“, „nicht mehr“ …).
 * Abschnitte mit Datum in der Überschrift (oder der einer übergeordneten Ebene ab `##`) zählen mit, werden aber getrennt ausgewiesen
 * (`datiert`): gemessen am 10.12.2026 sind beide Treffer dort Aussagen im Präsens über Namen, die es nirgends mehr gibt.
 *
 *   node tools/wissen-namen.mjs                  Gate: Exit 1, wenn `veraltet` über tools/wissen-namen-grenze.json liegt (fehlt die Datei: 0)
 *   node tools/wissen-namen.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-namen.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Ratsche wie `wissen-zeilen`: Grenze sinkt nur durch --festschreiben; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 * Ein veralteter Satz wird auf den heutigen Ort des Namens gesetzt oder gekürzt.
 *
 * Reine Logik: `wissenNamen(text, inhaltVon)`; `inhaltVon(pfad)` liefert den Text der Datei oder null (Datei fehlt).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'
import { ANFAENGE } from './wissen-pfade.mjs'

export const GRENZE_PFAD = 'tools/wissen-namen-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 10.12.2026.'
const CODE_PFAD = /^[\w./-]+\.(?:ts|tsx|js|mjs|cjs|sh)$/
const DATUM = /\d{1,2}\.\d{1,2}\.(?:\d{2}|\d{4})?(?!\d)|\d{4}-\d{2}-\d{2}/
const VERGANGEN = /(?<!\p{L})(?:früher|zuvor|vormals|ehemals|bisher|vorher|nicht mehr|ersetzt|entfernt|gelöscht|überholt|umbenannt|verschoben|ausgelagert|entfällt|entfallen|alt(?:e[mnrs]?)?)(?!\p{L})/iu
// Zwischentext, der Name und Pfad zu einer Aussage „der Name steht in der Datei“ verbindet: `name` in `pfad`, `name` (`pfad`);
// `pfad` (`name`), `pfad`: `name`, `pfad` `name`. Alles andere (Komma, „aus … in …“, Nebensatz) ist kein eindeutiger Beleg.
const NAME_VOR_PFAD = /^(?: \(|(?: \p{L}+)? (?:in|aus) (?:der Datei )?)$/u
const PFAD_VOR_NAME = /^(?: \(|: | )$/
const SATZENDE = /(?<!\b[a-zA-Z])(?<!\b(?:bzw|ggf|vgl|ca|Nr|usw|inkl|evtl|bspw|Abb))([.!?])\s+(?=[A-ZÄÖÜ`])/g

/** Ist der Backtick-Inhalt ein Code-Name? camelCase, snake_case, KONSTANTE (≥ 5 Zeichen) oder mit `()`; kein Pfad, kein Wort. */
export function istCodeName(s) {
  if (!/^[A-Za-z_$][\w$]*(?:\(\))?$/.test(s)) return false
  if (s.endsWith('()')) return s.length > 5
  if (s.length < 4) return false
  return /[a-z][A-Z]/.test(s) || /\w_\w/.test(s) || /^[A-Z][A-Z0-9]{4,}$/.test(s)
}

/** Backtick-Stücke eines Satzes. */
const stuecke = (satz) => [...satz.matchAll(/`([^`]+)`/g)].map((m) => ({ text: m[1].trim(), start: m.index, ende: m.index + m[0].length }))

/** Sätze einer Zeile; Backtick-Inhalte enthalten Punkte und bleiben unzerteilt. Eine Tabellenzeile zerfällt in ihre Zellen (andere Spalte, anderer Satz). */
export function saetze(zeile) {
  if (/^\s*\|/.test(zeile)) return zeile.split(/\|(?=(?:[^`]*`[^`]*`)*[^`]*$)/).map((z) => z.trim()).filter(Boolean)
  const maske = zeile.replace(/`[^`]*`/g, (m) => `\`${'x'.repeat(m.length - 2)}\``)
  const grenzen = [0]
  for (const m of maske.matchAll(SATZENDE)) grenzen.push(m.index + 1)
  grenzen.push(zeile.length)
  return grenzen.slice(0, -1).map((g, i) => zeile.slice(g, grenzen[i + 1]).trim()).filter(Boolean)
}

/** Urteil zu einem Satz: `{ name, pfad }` oder null, wenn der Satz nicht eindeutig genug ist. */
export function satzBelegt(satz) {
  const teile = stuecke(satz)
  const pfade = teile.filter((t) => (ANFAENGE.some((a) => t.text.startsWith(a)) && /\.\w+(?::|$)/.test(t.text)) || (!t.text.includes('/') && CODE_PFAD.test(t.text)))
  const namen = teile.filter((t) => istCodeName(t.text))
  if (pfade.length !== 1 || namen.length !== 1) return null
  const [pfad, name] = [pfade[0], namen[0]]
  if (!CODE_PFAD.test(pfad.text) || VERGANGEN.test(satz.replace(/`[^`]*`/g, ''))) return null
  const [von, bis, muster] = name.start < pfad.start ? [name.ende, pfad.start, NAME_VOR_PFAD] : [pfad.ende, name.start, PFAD_VOR_NAME]
  if (!muster.test(satz.slice(von, bis))) return null
  return { name: name.text.replace(/\(\)$/, ''), pfad: pfad.text }
}

const kommtVor = (inhalt, name) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`).test(inhalt)

/** Befund je Satz: `veraltet` (mit `datiert`, wenn der Abschnitt ein Datum in der Überschrift trägt) oder in Ordnung (kein Eintrag). */
export function wissenNamen(text, inhaltVon) {
  const aus = { veraltet: [] }
  let imZaun = false
  let ueberschriften = []
  text.split('\n').forEach((zeile, i) => {
    if (/^\s*(```|~~~)/.test(zeile)) { imZaun = !imZaun; return }
    if (imZaun) return
    const h = /^(#{1,6})\s+(.*)$/.exec(zeile)
    if (h) {
      ueberschriften = [...ueberschriften.filter((u) => u.stufe < h[1].length), { stufe: h[1].length, datum: DATUM.test(h[2]) }]
      return
    }
    const datiert = ueberschriften.some((u) => u.datum && u.stufe >= 2)
    for (const satz of saetze(zeile)) {
      const b = satzBelegt(satz)
      if (!b) continue
      const inhalt = inhaltVon(b.pfad)
      if (inhalt === null || kommtVor(inhalt, b.name)) continue
      aus.veraltet.push({ zeile: i + 1, name: b.name, pfad: b.pfad, datiert })
    }
  })
  return aus
}

/** Urteil der Ratsche: rot über der Grenze; `senkbar` darunter. */
export const urteil = (stand, grenze) => ({ rot: stand > grenze, senkbar: stand < grenze })

/** Neue Grenze nach --festschreiben: das kleinere. */
export const neueGrenze = (stand, grenze) => Math.min(stand, grenze)

/** Fehlertext, wenn die Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  if (!basis || !Number.isInteger(basis.veraltet) || grenze <= basis.veraltet) return null
  return `${GRENZE_PFAD}: veraltet ${grenze} > Basis ${basis.veraltet}, die Grenze darf nur sinken.`
}

/** Welche Dateien geprüft werden: `docs/wissen/*.md`, flach, sortiert. */
export const pruefDateien = (repoPfade) => [...repoPfade].filter((p) => /^docs\/wissen\/[^/]+\.md$/.test(p)).sort()

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

function leseGrenze(datei) {
  if (!existsSync(datei)) return 0
  const j = JSON.parse(readFileSync(datei, 'utf8'))
  if (!Number.isInteger(j.veraltet) || j.veraltet < 0) throw new Error(`${GRENZE_PFAD}: „veraltet“ ist keine ganze Zahl ≥ 0`)
  return j.veraltet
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
  const cache = new Map()
  const inhaltVon = (pfad) => {
    if (!cache.has(pfad)) {
      // Ein reiner Dateiname (`amazon.js`) gilt nur, wenn genau eine versionierte Datei so endet.
      const treffer = repoPfade.has(pfad) ? [pfad] : pfad.includes('/') ? [] : [...repoPfade].filter((p) => p.endsWith(`/${pfad}`))
      const voll = treffer.length === 1 ? join(wurzel, treffer[0]) : null
      cache.set(pfad, voll && existsSync(voll) ? readFileSync(voll, 'utf8') : null)
    }
    return cache.get(pfad)
  }
  const summe = { veraltet: 0, datiert: 0 }
  for (const datei of pruefDateien(repoPfade)) {
    const r = wissenNamen(readFileSync(join(wurzel, datei), 'utf8'), inhaltVon)
    summe.veraltet += r.veraltet.length
    summe.datiert += r.veraltet.filter((e) => e.datiert).length
    if (r.veraltet.length) console.log(`${datei}: veraltet ${r.veraltet.length}`)
    for (const e of r.veraltet) console.log(`  ${datei}:${e.zeile} veraltet ${e.pfad} (${e.name})${e.datiert ? ' [datierter Abschnitt]' : ''}`)
  }
  return summe
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const summe = messen(wurzel)
  console.log(`Summe: veraltet ${summe.veraltet}, davon in datierten Abschnitten ${summe.datiert}`)
  if (process.argv.includes('--bericht')) return 0
  const grenzDatei = join(wurzel, GRENZE_PFAD)
  const grenze = leseGrenze(grenzDatei)
  if (process.argv.includes('--festschreiben')) {
    const neu = neueGrenze(summe.veraltet, grenze)
    if (neu < grenze) writeFileSync(grenzDatei, `${JSON.stringify({ _hinweis: HINWEIS, veraltet: neu }, null, 2)}\n`)
    console.log(`Grenze veraltet ${grenze} → ${neu}.`)
    return 0
  }
  let basis
  try {
    basis = basisGrenze(wurzel)
  } catch (e) {
    console.error(`wissen-namen: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe.veraltet, grenze)
  if (u.rot) {
    console.error(`Veraltete Namensbelege: ${summe.veraltet} (erlaubt ${grenze}). Der Name steht nicht mehr in der genannten Datei: auf den heutigen Ort setzen oder den Satz kürzen.`)
    return 1
  }
  console.log(`Namensbelege in Ordnung: veraltet ${summe.veraltet}/${grenze}.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-namen.mjs --festschreiben' : ''}`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
