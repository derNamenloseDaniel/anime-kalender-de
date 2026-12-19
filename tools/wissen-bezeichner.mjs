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
 * „umbenannt“ … `VERGANGEN` aus `wissen-namen.mjs`) NUR MIT Beleg-Commit im Satz (Kurz-SHA 7–40 Hex oder `#NNN`); der Kurz-SHA muss stimmen: der Commit
 * existiert (`git cat-file -e`) und berührt den Namen (`git log -S<name> <sha>^!` oder gleichwertig aus dem Diff des Commits, `gitPruefer`); ein erfundener oder fremder Commit ist kein Beleg.
 * Fehlt der Commit in einem flachen Klon (CI mit `fetch-depth`), ist das kein Fehler, sondern eine `⚠ WARNUNG … nicht prüfbar` (der Vermerk gilt vorläufig;
 * die PR-Läufe klonen flach, voll geprüft wird in einem vollen Klon). `#NNN`/`PR NNN` gelten der Form nach. Ohne stimmenden Beleg bleibt der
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
export const FREMD_PFAD = 'tools/wissen-bezeichner-fremd.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 10.12.2026.'
/** Nie Fundort: Doku, Berichte der Wache (daniel-zum-abarbeiten), Beispielnamen dieses Wächters, Daten (460 MB, kein Code). */
export const AUSGENOMMEN = ['docs', 'daniel-zum-abarbeiten', 'data', 'public/data', 'tools/wissen-bezeichner.test.mjs', 'tools/wissen-bezeichner-fremd.json', 'tools/mutationen/wissen-bezeichner.json']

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

/** Hat der Satz ein Vermerkwort der Vergangenheit UND einen Beleg der Form nach? Ohne Beleg bleibt der Bezeichner Kandidat (Fall 6617); ob der Beleg stimmt, urteilt `ausnahmeUrteil`. */
export const vermerkAusnahme = (satz) => VERGANGEN.test(satz.replace(/`[^`]*`/g, '')) && hatBeleg(satz)

/**
 * Nimmt der Satz den Namen aus dem Urteil aus? `'ok'`: Vermerkwort und ein Beleg, der stimmt; `'unbekannt'`: der Beleg-Commit ist in diesem (flachen) Klon
 * nicht prüfbar, der Satz gilt, es folgt eine Warnung; `null`: kein Vermerk oder kein stimmender Beleg, der Name bleibt Kandidat.
 * `pruefer(sha, name)` urteilt über einen Kurz-SHA (`'ok'` | `'nein'` | `'unbekannt'`); ohne `pruefer` zählt nur die Form. Eine PR-Nummer ist nur der Form nach
 * prüfbar (ein Squash-Commit trägt sie im Text, nicht als Hash) und genügt wie bisher.
 */
export function ausnahmeUrteil(satz, name, pruefer = null) {
  if (!vermerkAusnahme(satz)) return null
  if (!pruefer) return 'ok'
  let urteil = null
  for (const m of satz.matchAll(new RegExp(BELEG.source, 'g'))) {
    if (/^(?:#|PR )/.test(m[0])) return 'ok'
    const u = pruefer(m[0], name)
    if (u === 'ok') return 'ok'
    if (u === 'unbekannt') urteil = 'unbekannt'
  }
  return urteil
}

/** Alle Kandidaten je Satz: `{ zeile, name, datiert }`; Zaun, Überschrift und Namen in Sätzen mit Vermerkwort der Vergangenheit UND stimmendem Beleg-Commit bleiben außen vor. `warn({ zeile, name })` hört auf nicht prüfbare Belege. */
export function kandidaten(text, pruefer = null, warn = null) {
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
      for (const m of satz.matchAll(/`([^`]+)`/g)) {
        const name = bezeichnerVon(m[1])
        if (!name) continue
        const ausnahme = ausnahmeUrteil(satz, name, pruefer)
        if (ausnahme === 'unbekannt') warn?.({ zeile: i + 1, name })
        if (ausnahme === null) aus.push({ zeile: i + 1, name, datiert })
      }
    }
  })
  return aus
}

/** Befund: Kandidaten, deren Name nicht in `vorhanden` steht (je Vorkommen ein Eintrag). */
export const veraltet = (text, vorhanden, pruefer = null, warn = null) => ({ veraltet: kandidaten(text, pruefer, warn).filter((k) => !vorhanden.has(k.name)) })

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

/**
 * Fremde Namen (Felder fremder APIs und Seiten, die Doku beim Auswerten nennt): Name → Quelle. Sie stehen nie im eigenen Code und sind darum kein Fund;
 * die Liste gilt nur für diese Namen, jeder Eintrag nennt seine Quelle. `fremdFehler` prüft die Liste: ohne Quelle oder mit einem Namen, der im Code steht
 * (dann ist er eigen und gehört nicht in die Liste), ist sie rot; ein Name, den keine Doku mehr nennt, ist eine Warnung (Eintrag streichen).
 * `vorhanden`: Wortmenge des Codes; `genannt`: Namen, die die Doku als Kandidat nennt.
 */
export function fremdFehler(fremd, vorhanden, genannt) {
  const fehler = []
  const warnungen = []
  for (const [name, quelle] of Object.entries(fremd)) {
    if (typeof quelle !== 'string' || quelle.trim().length < 3) fehler.push(`${name}: Quelle fehlt`)
    else if (vorhanden.has(name)) fehler.push(`${name}: steht im Code, ist also kein fremder Name (aus der Liste streichen)`)
    else if (!genannt.has(name)) warnungen.push(`${name}: keine Doku nennt ihn mehr (aus der Liste streichen)`)
  }
  return { fehler, warnungen }
}

/** Die Liste fremder Namen aus `tools/wissen-bezeichner-fremd.json` (`namen`); ohne Datei leer. */
export function leseFremd(wurzel) {
  const datei = join(wurzel, FREMD_PFAD)
  if (!existsSync(datei)) return {}
  const j = JSON.parse(readFileSync(datei, 'utf8'))
  if (!j.namen || typeof j.namen !== 'object' || Array.isArray(j.namen)) throw new Error(`${FREMD_PFAD}: „namen“ ist kein Objekt Name → Quelle`)
  return j.namen
}

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

/**
 * Geänderte Zeilen eines Commits je Datei aus `diff-tree -p -U0` (ohne Umbenennung, Binärdateien als Text, Merge-Commits ohne Diff wie bei `log -S`):
 * `[{ plus, minus }]` mit den hinzugefügten und entfernten Zeilen. Ein Prozess je Commit statt je (Commit, Name).
 * Die Kopfzeilen (`+++ b/<pfad>`) zählen nicht: gelesen wird erst ab dem ersten `@@` einer Datei.
 */
export function aenderungenVon(patch) {
  const dateien = []
  let aktuell = null
  for (const zeile of patch.split('\n')) {
    if (zeile.startsWith('diff --git ')) { aktuell = null; continue }
    if (zeile.startsWith('@@')) { if (!aktuell) dateien.push((aktuell = { plus: [], minus: [] })); continue }
    if (!aktuell) continue
    if (zeile.startsWith('+')) aktuell.plus.push(zeile.slice(1))
    else if (zeile.startsWith('-')) aktuell.minus.push(zeile.slice(1))
  }
  return dateien
}

/** Wie oft steht `name` (nicht überlappend, wie bei `log -S`) in den Zeilen? */
const vorkommen = (zeilen, name) => zeilen.reduce((n, z) => n + z.split(name).length - 1, 0)

/** `log -S<name>` auf einem Commit: ändert er die Zahl der Vorkommen in mindestens einer Datei? */
export const beruehrtName = (dateien, name) => dateien.some((d) => vorkommen(d.plus, name) !== vorkommen(d.minus, name))

/**
 * Prüfer für Beleg-Commits gegen das echte Git: der Commit muss existieren und den Namen berühren (`-S<name>` nur auf diesem Commit). Gelesen wird sein Diff
 * einmal je Commit (`aenderungenVon`). Scheitert das (Commit fehlt, Ausgabe zu groß), gilt der alte Weg: `cat-file -e <sha>^{commit}`, dann `log -S<name> <sha>^!`.
 * Fehlt der Commit in einem flachen Klon (CI mit `fetch-depth`), ist das kein Fehler, sondern `'unbekannt'` (Warnung „nicht prüfbar“); in einem vollen Klon ist er erfunden (`'nein'`).
 * Ergebnisse je (sha, name) gemerkt; `lauf` ist die Git-Funktion (Tests setzen eine Attrappe).
 */
export function gitPruefer(wurzel, lauf = git) {
  const gemerkt = new Map()
  const diffs = new Map()
  let flach = null
  const da = new Map()
  const diffVon = (sha) => {
    if (!diffs.has(sha)) {
      const r = lauf(wurzel, ['diff-tree', '-r', '-p', '-a', '-U0', '--no-renames', '--root', '--no-commit-id', `${sha}^{commit}`])
      diffs.set(sha, r.status === 0 && typeof r.stdout === 'string' ? aenderungenVon(r.stdout) : null)
      // Der Commit fehlt (flacher Klon): schon `diff-tree` sagt es („unknown revision“), der `cat-file` danach wäre ein zweiter Prozess für nichts.
      if (r.status === 128 && /unknown revision/.test(r.stderr ?? '')) da.set(sha, false)
    }
    return diffs.get(sha)
  }
  /** Alter Weg, einmal je Commit (nicht je Name): ein fehlender Commit (flacher Klon) kostet höchstens einen `cat-file`. */
  const gibtEs = (sha) => {
    if (!da.has(sha)) da.set(sha, lauf(wurzel, ['cat-file', '-e', `${sha}^{commit}`]).status === 0)
    return da.get(sha)
  }
  return (sha, name) => {
    const schluessel = `${sha}\0${name}`
    if (gemerkt.has(schluessel)) return gemerkt.get(schluessel)
    let u
    const dateien = diffVon(sha)
    if (dateien) u = beruehrtName(dateien, name) ? 'ok' : 'nein'
    else if (!gibtEs(sha)) {
      flach ??= lauf(wurzel, ['rev-parse', '--is-shallow-repository']).stdout.trim() === 'true'
      u = flach ? 'unbekannt' : 'nein'
    } else {
      const r = lauf(wurzel, ['log', `-S${name}`, '--format=%H', '-n1', `${sha}^!`])
      u = r.status === 0 && r.stdout.trim() ? 'ok' : 'nein'
    }
    gemerkt.set(schluessel, u)
    return u
  }
}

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
  const pruefer = gitPruefer(wurzel)
  const namen = [...new Set(dateien.flatMap(({ text }) => kandidaten(text, pruefer).map((k) => k.name)))].sort()
  const vorhanden = imCode(wurzel, repoPfade)
  const fremd = leseFremd(wurzel)
  const f = fremdFehler(fremd, vorhanden, new Set(namen))
  for (const t of f.fehler) console.log(`FEHLER ${FREMD_PFAD}: ${t}`)
  for (const t of f.warnungen) console.log(`⚠ WARNUNG ${FREMD_PFAD}: ${t}`)
  const summe = { veraltet: 0, datiert: 0, kandidaten: namen.length, fremd: Object.keys(fremd).length, fremdFehler: f.fehler.length }
  const bekannt = new Set([...vorhanden, ...Object.keys(fremd)])
  for (const { d, text } of dateien) {
    const r = veraltet(text, bekannt, pruefer, ({ zeile, name }) => console.log(`⚠ WARNUNG ${d}:${zeile} (${name}): Beleg-Commit nicht prüfbar (flacher Klon), der Vermerk gilt vorläufig`))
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
  console.log(`Summe: veraltet ${summe.veraltet}, davon in datierten Abschnitten ${summe.datiert} (${summe.kandidaten} verschiedene Namen geprüft, ${summe.fremd} fremde Namen mit Quelle in ${FREMD_PFAD})`)
  if (process.argv.includes('--bericht')) return 0
  if (summe.fremdFehler) {
    console.error(`${FREMD_PFAD}: ${summe.fremdFehler} Einträge falsch (siehe FEHLER oben).`)
    return 1
  }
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
