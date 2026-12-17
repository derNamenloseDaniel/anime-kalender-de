/**
 * Wächter „Kopf der großen Wissensdateien“ (N-378, 14.12.2026): Eine Datei in `docs/wissen/`, die Agenten als Ganzes lesen und die über
 * 400 Zeilen oder 30 000 Zeichen liegt, soll sich mit wenigen Zeichen erschließen. Deshalb trägt sie in den ersten 10 Zeilen eine
 * handgeschriebene Kurzlage (`**Kurzlage:**`) und danach ein erzeugtes Inhaltsverzeichnis (Zeile → `## `-Abschnitt) zwischen zwei Marken.
 *
 *   node tools/wissen-kopf.mjs             Gate: Exit 1, wenn Kurzlage jenseits Zeile 10 steht/fehlt, die Marken fehlen oder ein Eintrag auf einen
 *                                          Abschnitt zeigt, den es nicht gibt. Neue Abschnitte und verrutschte Nummern sind nur ⚠ WARNUNG
 *                                          (sonst würde jeder PR rot, der in diesen Dateien Text anfügt; Anlass PR 6814). Treffen zwei PRs im
 *                                          Verzeichnis zusammen (Konflikt): beliebige Seite nehmen, dann --schreiben.
 *   node tools/wissen-kopf.mjs --schreiben Verzeichnis neu erzeugen (Kurzlage muss schon stehen)
 *   ... --nur <datei>                      zusätzlich zu Gate oder --schreiben: nur diese eine Datei aus DATEIEN (voller Pfad oder Kurzname wie
 *                                          `betrieb.md`); eine fremde Datei oder ein fehlender Wert ist Exit 1, nie „alle“ (N-483)
 *   node tools/wissen-kopf.mjs --liste     Dateien in docs/wissen über der Grenze, denen der Kopf noch fehlt (nur melden, Exit 0)
 *
 * Reine Logik: `verzeichnisNeu(text)` und `kopfFehler(text)`. Titel im Verzeichnis ohne Backticks, damit Wächter, die Code-Namen und
 * Pfade in Backticks zählen (`wissen-pfade`, `wissen-bezeichner`, `wissen-zeilen`), keine Doppelfunde bekommen.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const DATEIEN = ['docs/wissen/betrieb.md', 'docs/wissen/quellen.md', 'docs/wissen/erweiterung.md', 'docs/wissen/datensatz.md', 'docs/wissen/maengel.md']
export const ANFANG = '<!-- inhalt-anfang (erzeugt mit `node tools/wissen-kopf.mjs --schreiben`, nicht von Hand ändern) -->'
export const ENDE = '<!-- inhalt-ende -->'
export const KURZLAGE = '**Kurzlage:**'
export const KURZLAGE_BIS = 10
export const GRENZE_ZEILEN = 400
export const GRENZE_ZEICHEN = 30000
const TITEL_MAX = 110

/** Zeilenindizes der `## `-Überschriften außerhalb von Codezäunen. */
function ueberschriften(zeilen) {
  const aus = []
  let imZaun = false
  zeilen.forEach((z, i) => {
    if (/^\s*```/.test(z)) imZaun = !imZaun
    else if (!imZaun && /^## /.test(z)) aus.push(i)
  })
  return aus
}

function titelKurz(z) {
  const t = z.replace(/^## /, '').replace(/`/g, '').trim()
  return t.length > TITEL_MAX ? `${t.slice(0, TITEL_MAX - 1)}…` : t
}

/** Stehen beide Marken (Anfang, danach Ende) im Text? */
function markenDa(text) {
  const z = text.split('\n')
  const a = z.findIndex((s) => s.startsWith('<!-- inhalt-anfang'))
  return a >= 0 && z.some((s, i) => i > a && s === ENDE)
}

/** Text mit frisch erzeugtem Verzeichnis, oder null, wenn die Kurzlage fehlt. */
export function verzeichnisNeu(text) {
  let zeilen = text.split('\n')
  const a = zeilen.findIndex((z) => z.startsWith('<!-- inhalt-anfang'))
  let stelle
  if (a >= 0) {
    const e = zeilen.findIndex((z, i) => i > a && z === ENDE)
    if (e < 0) return null
    zeilen = [...zeilen.slice(0, a), ...zeilen.slice(e + 2)]
    stelle = a
  } else {
    const k = zeilen.findIndex((z) => z.startsWith(KURZLAGE))
    if (k < 0) return null
    const leer = zeilen.findIndex((z, i) => i > k && z.trim() === '')
    stelle = leer < 0 ? zeilen.length : leer + 1
  }
  const koepfe = ueberschriften(zeilen)
  const laenge = koepfe.length + 3
  const eintraege = koepfe.map((i) => `- ${i + 1 + (i >= stelle ? laenge : 0)} ${titelKurz(zeilen[i])}`)
  zeilen.splice(stelle, 0, ANFANG, ...eintraege, ENDE, '')
  return zeilen.join('\n')
}

/** Titel der Verzeichniseinträge ohne Zeilennummer (Zeilen zwischen den Marken). */
function eintragTitel(text) {
  const z = text.split('\n')
  const a = z.findIndex((s) => s.startsWith('<!-- inhalt-anfang'))
  const e = z.findIndex((s, i) => i > a && s === ENDE)
  return z.slice(a + 1, e).map((s) => s.replace(/^- \d+ /, ''))
}

/** `a` ohne die Einträge von `b` (Mehrfachmenge, Reihenfolge von `a`). */
function ohne(a, b) {
  const rest = [...b]
  return a.filter((t) => { const i = rest.indexOf(t); if (i < 0) return true; rest.splice(i, 1); return false })
}

/**
 * Urteil: `fehler` = rot (Kurzlage fehlt, Marken fehlen, Eintrag ohne Abschnitt: Verweis ins Leere); `warnungen` = nur melden
 * (neuer Abschnitt noch nicht im Verzeichnis, Zeilennummern verrutscht). Grund: Jeder PR, der in diesen Dateien einen Abschnitt
 * anfügt oder Text ändert, verschiebt Nummern; rot dafür machte jeden solchen PR rot und zwei parallele PRs konfliktträchtig.
 * Die Warnung bleibt sichtbar, `--schreiben` heilt sie (Anlass: PR 6814, Kette rot nach Merge von zug).
 */
export function kopfBefund(text) {
  const fehler = []
  const warnungen = []
  const k = text.split('\n').findIndex((z) => z.startsWith(KURZLAGE))
  if (k < 0 || k >= KURZLAGE_BIS) fehler.push(`Kurzlage fehlt in den ersten ${KURZLAGE_BIS} Zeilen`)
  if (!markenDa(text)) return { fehler: [...fehler, 'Inhaltsverzeichnis fehlt (Marken): node tools/wissen-kopf.mjs --schreiben'], warnungen }
  const neu = verzeichnisNeu(text)
  if (neu === text) return { fehler, warnungen }
  const ist = eintragTitel(text)
  const soll = eintragTitel(neu)
  const zuViel = ohne(ist, soll)
  const fehlend = ohne(soll, ist)
  if (zuViel.length) fehler.push(`Inhaltsverzeichnis nennt ${zuViel.length} Abschnitt(e), die es nicht gibt (z. B. „${zuViel[0]}“): node tools/wissen-kopf.mjs --schreiben`)
  if (fehlend.length) warnungen.push(`Inhaltsverzeichnis ohne ${fehlend.length} Abschnitt(e) (z. B. „${fehlend[0]}“): node tools/wissen-kopf.mjs --schreiben`)
  if (!zuViel.length && !fehlend.length) warnungen.push('Inhaltsverzeichnis: Zeilennummern verrutscht: node tools/wissen-kopf.mjs --schreiben')
  return { fehler, warnungen }
}

/** Fehlermeldungen (leer = in Ordnung). */
export function kopfFehler(text) {
  return kopfBefund(text).fehler
}

function ohneKopfListe(wurzel) {
  const ordner = join(wurzel, 'docs/wissen')
  return readdirSync(ordner).filter((n) => n.endsWith('.md')).map((n) => `docs/wissen/${n}`).filter((p) => {
    const t = readFileSync(join(wurzel, p), 'utf8')
    const gross = t.split('\n').length > GRENZE_ZEILEN || t.length > GRENZE_ZEICHEN
    return gross && kopfFehler(t).length > 0
  })
}

/** Dateien, auf die `--nur <datei>` zielt: genau die eine aus DATEIEN (voller Pfad oder Kurzname), sonst `null`. */
export function nurDateien(args) {
  const i = args.indexOf('--nur')
  if (i < 0) return DATEIEN
  const wert = args[i + 1]
  const treffer = wert && !wert.startsWith('--') ? DATEIEN.filter((p) => p === wert || p.endsWith(`/${wert}`)) : []
  return treffer.length === 1 ? treffer : null
}

function main() {
  const wurzel = process.cwd()
  const args = process.argv.slice(2)
  const arg = args.includes('--liste') ? '--liste' : args.includes('--schreiben') ? '--schreiben' : undefined
  if (arg === '--liste') {
    for (const p of ohneKopfListe(wurzel)) console.log(p)
    return 0
  }
  const dateien = nurDateien(args)
  if (!dateien) {
    console.log(`✖ --nur: Datei fehlt oder nicht in der Liste (${DATEIEN.join(', ')})`)
    return 1
  }
  let rot = 0
  for (const p of dateien) {
    const pfad = join(wurzel, p)
    if (!existsSync(pfad)) { console.log(`✖ ${p}: Datei fehlt`); rot++; continue }
    const text = readFileSync(pfad, 'utf8')
    if (arg === '--schreiben') {
      const neu = verzeichnisNeu(text)
      if (neu === null) { console.log(`✖ ${p}: Kurzlage fehlt`); rot++; continue }
      if (neu !== text) writeFileSync(pfad, neu)
      continue
    }
    const b = kopfBefund(text)
    for (const f of b.fehler) { console.log(`✖ ${p}: ${f}`); rot++ }
    for (const w of b.warnungen) console.log(`⚠ WARNUNG ${p}: ${w} (Leser: Agenten beim Nachschlagen)`)
  }
  if (!rot) console.log(`wissen-kopf: ${dateien.length} Dateien in Ordnung`)
  return rot ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main())
