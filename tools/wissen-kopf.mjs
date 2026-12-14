/**
 * Wächter „Kopf der großen Wissensdateien“ (N-378, 14.12.2026): Eine Datei in `docs/wissen/`, die Agenten als Ganzes lesen und die über
 * 400 Zeilen oder 30 000 Zeichen liegt, soll sich mit wenigen Zeichen erschließen. Deshalb trägt sie in den ersten 10 Zeilen eine
 * handgeschriebene Kurzlage (`**Kurzlage:**`) und danach ein erzeugtes Inhaltsverzeichnis (Zeile → `## `-Abschnitt) zwischen zwei Marken.
 *
 *   node tools/wissen-kopf.mjs             Gate: Exit 1, wenn Kurzlage jenseits Zeile 10 steht/fehlt oder das Verzeichnis nicht zur Datei passt
 *   node tools/wissen-kopf.mjs --schreiben Verzeichnis neu erzeugen (Kurzlage muss schon stehen)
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

/** Fehlermeldungen (leer = in Ordnung). */
export function kopfFehler(text) {
  const fehler = []
  const k = text.split('\n').findIndex((z) => z.startsWith(KURZLAGE))
  if (k < 0 || k >= KURZLAGE_BIS) fehler.push(`Kurzlage fehlt in den ersten ${KURZLAGE_BIS} Zeilen`)
  const neu = verzeichnisNeu(text)
  if (neu === null) fehler.push('Inhaltsverzeichnis fehlt (Marken)')
  else if (neu !== text) fehler.push('Inhaltsverzeichnis veraltet: node tools/wissen-kopf.mjs --schreiben')
  return fehler
}

function ohneKopfListe(wurzel) {
  const ordner = join(wurzel, 'docs/wissen')
  return readdirSync(ordner).filter((n) => n.endsWith('.md')).map((n) => `docs/wissen/${n}`).filter((p) => {
    const t = readFileSync(join(wurzel, p), 'utf8')
    const gross = t.split('\n').length > GRENZE_ZEILEN || t.length > GRENZE_ZEICHEN
    return gross && kopfFehler(t).length > 0
  })
}

function main() {
  const wurzel = process.cwd()
  const arg = process.argv[2]
  if (arg === '--liste') {
    for (const p of ohneKopfListe(wurzel)) console.log(p)
    return 0
  }
  let rot = 0
  for (const p of DATEIEN) {
    const pfad = join(wurzel, p)
    if (!existsSync(pfad)) { console.log(`✖ ${p}: Datei fehlt`); rot++; continue }
    const text = readFileSync(pfad, 'utf8')
    if (arg === '--schreiben') {
      const neu = verzeichnisNeu(text)
      if (neu === null) { console.log(`✖ ${p}: Kurzlage fehlt`); rot++; continue }
      if (neu !== text) writeFileSync(pfad, neu)
      continue
    }
    for (const f of kopfFehler(text)) { console.log(`✖ ${p}: ${f}`); rot++ }
  }
  if (!rot) console.log(`wissen-kopf: ${DATEIEN.length} Dateien in Ordnung`)
  return rot ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main())
