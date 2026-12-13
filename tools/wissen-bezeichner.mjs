/**
 * Wächter „Bezeichner in der Doku, die es im Code nicht mehr gibt“: `docs/wissen/*.md` nennt Funktionen und Konstanten in Backticks.
 * Wird eine umbenannt, bleibt der alte Name in der Doku stehen (Beleg 10.12.2026: eine Funktion hieß seit langem anders, die Doku nannte den alten Namen).
 * `tools/wissen-namen.mjs` urteilt nur, wenn im selben Satz genau ein Name UND genau ein Pfad stehen; dieser Wächter braucht keinen Pfad.
 *
 * Regel: Ein Backtick-Inhalt, der eindeutig ein Code-Name ist (`bezeichnerVon`: ein Name mit mindestens einem Großbuchstaben nach einem
 * Kleinbuchstaben, z. B. `fooBar`, `DetailPanel`, oder mit Klammern `foo()` ab drei Zeichen vor den Klammern) und als ganzes Wort in
 * KEINER versionierten Datei außerhalb von `docs/` vorkommt, ist `veraltet`. Gesucht wird einmal für alle Namen (Wortmenge wie bei `git grep -w`).
 * Die Dateien dieses Wächters (Test, Mutationsliste) zählen nicht als Fundort: sie nennen Beispielnamen.
 *
 * Kein Urteil (der Satz zählt nirgends): Codezaun, Überschrift, Satz mit Vermerkwort der Vergangenheit („früher“, „nicht mehr“,
 * „umbenannt“ … `VERGANGEN` aus `wissen-namen.mjs`) NUR MIT Beleg-Commit im Satz (Kurz-SHA 7–40 Hex oder `#NNN`); ohne Beleg bleibt der
 * Name Kandidat (Fall 6617: „nie gebaut“ an Fremdnamen schaltete den Wächter ab). Abschnitte mit Datum in der Überschrift (ab `##`, geerbt) zählen mit, werden aber
 * getrennt ausgewiesen (`datiert`).
 *
 *   node tools/wissen-bezeichner.mjs                  Gate: Exit 1, wenn `veraltet` über tools/wissen-bezeichner-grenze.json liegt (fehlt sie: 0)
 *   node tools/wissen-bezeichner.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-bezeichner.mjs --festschreiben  Grenze auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Ratsche wie `wissen-namen`: Grenze sinkt nur durch --festschreiben; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 * Ein veralteter Name wird auf den heutigen gesetzt oder der Satz gekürzt.
 *
 * Reine Logik: `bezeichnerVon(s)`, `kandidaten(text)`, `veraltet(text, vorhanden)`; `vorhanden` ist die Wortmenge des Codes (`woerter`).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'
import { DATUM, VERGANGEN, pruefDateien, saetze } from './wissen-namen.mjs'

export const GRENZE_PFAD = 'tools/wissen-bezeichner-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 10.12.2026.'
/** Nie Fundort: Doku, Beispielnamen dieses Wächters, Daten (460 MB, kein Code). */
export const AUSGENOMMEN = ['docs', 'data', 'public/data', 'tools/wissen-bezeichner.test.mjs', 'tools/mutationen/wissen-bezeichner.json']

/** Der Name hinter einem Backtick-Inhalt, wenn er eindeutig ein Code-Name ist (camelCase/PascalCase oder `name()`), sonst null. */
export function bezeichnerVon(s) {
  const t = s.trim()
  const m = /^([A-Za-z_$][\w$]*)(\(\))?$/.exec(t)
  if (!m) return null
  if (m[2]) return m[1].length >= 3 ? m[1] : null
  return /[a-z][A-Z]/.test(m[1]) ? m[1] : null
}

/** Beleg-Commit im Satz: Kurz-SHA (7–40 Hex-Zeichen mit mindestens einer Ziffer und einem Buchstaben a–f, sonst wäre „defaced“ oder eine Zahl einer) oder PR-Nummer `#NNN` bzw. `PR NNN` (ab drei Ziffern, so schreibt die Doku sie). */
export const BELEG = /(?<![\w#])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![\w])|(?<![\w&])(?:#|PR )\d{3,}(?!\w)/
export const hatBeleg = (satz) => BELEG.test(satz)

/** Ist der Satz vom Urteil ausgenommen? Nur mit Vermerkwort der Vergangenheit UND Beleg-Commit; ohne Beleg bleibt der Bezeichner Kandidat (Fall 6617). */
export const vermerkAusnahme = (satz) => VERGANGEN.test(satz.replace(/`[^`]*`/g, '')) && hatBeleg(satz)

/** Alle Kandidaten je Satz: `{ zeile, name, datiert }`; Zaun, Überschrift und Sätze mit Vermerkwort der Vergangenheit UND Beleg-Commit bleiben außen vor. */
export function kandidaten(text) {
  const aus = []
  let imZaun = false
  let ueberschriften = []
  text.split('\n').forEach((zeile, i) => {
    if (/^\s*(```|~~~)/.test(zeile)) { imZaun = !imZaun; return }
    if (imZaun) return
    const h = /^(#{1,6})\s+(.*)$/.exec(zeile)
    if (h) {
      ueberschriften = [...ueberschriften.filter((u) => u.stufe < h[1].length), { stufe: h[1].length, datum: DATUM.test(zeile) }]
      return
    }
    const datiert = ueberschriften.some((u) => u.datum && u.stufe >= 2)
    for (const satz of saetze(zeile)) {
      if (vermerkAusnahme(satz)) continue
      for (const m of satz.matchAll(/`([^`]+)`/g)) {
        const name = bezeichnerVon(m[1])
        if (name) aus.push({ zeile: i + 1, name, datiert })
      }
    }
  })
  return aus
}

/** Befund: Kandidaten, deren Name nicht in `vorhanden` steht (je Vorkommen ein Eintrag). */
export const veraltet = (text, vorhanden) => ({ veraltet: kandidaten(text).filter((k) => !vorhanden.has(k.name)) })

/** Alle ganzen Wörter eines Textes (Buchstaben, Ziffern, `_`, `$`), je Wort einmal; so sucht `git grep -w`, nur für alle Namen auf einmal. */
export const woerter = (text) => new Set(text.match(/[\w$]+/g) ?? [])

/** Ist die Datei kein Fundort? `AUSGENOMMEN` gilt als Ordner (Präfix mit `/`) oder als ganzer Pfad. */
export const ausgenommen = (pfad) => AUSGENOMMEN.some((a) => pfad === a || pfad.startsWith(`${a}/`))

/** Urteil der Ratsche: rot über der Grenze; `senkbar` darunter. */
export const urteil = (stand, grenze) => ({ rot: stand > grenze, senkbar: stand < grenze })

/** Neue Grenze nach --festschreiben: das kleinere. */
export const neueGrenze = (stand, grenze) => Math.min(stand, grenze)

/** Fehlertext, wenn die Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  if (!basis || !Number.isInteger(basis.veraltet) || grenze <= basis.veraltet) return null
  return `${GRENZE_PFAD}: veraltet ${grenze} > Basis ${basis.veraltet}, die Grenze darf nur sinken.`
}

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

/** Text einer Datei; null bei Binärdatei (NUL im Anfang) oder wenn sie fehlt. */
function lesen(voll) {
  if (!existsSync(voll)) return null
  const roh = readFileSync(voll)
  return roh.subarray(0, 8000).includes(0) ? null : roh.toString('utf8')
}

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

/** Alle Wörter aller versionierten Textdateien außerhalb von `AUSGENOMMEN`: ein Durchlauf, einmal je Datei (nicht je Name ein `git grep`). */
function imCode(wurzel, repoPfade) {
  const aus = new Set()
  for (const pfad of repoPfade) {
    const inhalt = ausgenommen(pfad) ? null : lesen(join(wurzel, pfad))
    if (inhalt !== null) for (const w of woerter(inhalt)) aus.add(w)
  }
  return aus
}

function messen(wurzel) {
  const repoPfade = new Set(git(wurzel, ['ls-files']).stdout.split('\n').filter(Boolean))
  const dateien = pruefDateien(repoPfade).map((d) => ({ d, text: readFileSync(join(wurzel, d), 'utf8') }))
  const namen = [...new Set(dateien.flatMap(({ text }) => kandidaten(text).map((k) => k.name)))].sort()
  const vorhanden = imCode(wurzel, repoPfade)
  const summe = { veraltet: 0, datiert: 0, kandidaten: namen.length }
  for (const { d, text } of dateien) {
    const r = veraltet(text, vorhanden)
    summe.veraltet += r.veraltet.length
    summe.datiert += r.veraltet.filter((e) => e.datiert).length
    if (r.veraltet.length) console.log(`${d}: veraltet ${r.veraltet.length}`)
    for (const e of r.veraltet) console.log(`  ${d}:${e.zeile} veraltet (${e.name})${e.datiert ? ' [datierter Abschnitt]' : ''}`)
  }
  return summe
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const summe = messen(wurzel)
  console.log(`Summe: veraltet ${summe.veraltet}, davon in datierten Abschnitten ${summe.datiert} (${summe.kandidaten} verschiedene Namen geprüft)`)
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
    console.error(`wissen-bezeichner: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe.veraltet, grenze)
  if (u.rot) {
    console.error(`Veraltete Bezeichner in der Doku: ${summe.veraltet} (erlaubt ${grenze}). Der Name steht nirgends mehr im Code: auf den heutigen Namen setzen oder den Satz kürzen.`)
    return 1
  }
  console.log(`Bezeichner in Ordnung: veraltet ${summe.veraltet}/${grenze}.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-bezeichner.mjs --festschreiben' : ''}`)
  return 0
}

if (fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
