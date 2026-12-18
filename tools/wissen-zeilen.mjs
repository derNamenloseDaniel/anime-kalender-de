/**
 * Wächter „veraltete Zeilenbelege in der Doku“: `docs/wissen/*.md` nennt Stellen als `<pfad>:<zeile>`, `<pfad>:<von>-<bis>` oder
 * `<pfad>:<a>,<b>` (in Backticks, Pfad mit Repo-Ordner am Anfang). `tools/wissen-pfade.mjs` prüft nur, ob die Datei existiert;
 * wandert Code, veralten die Zeilen still. Dieser Wächter zählt drei Klassen:
 *
 *   tot         die Datei gibt es, die genannte Zeile liegt aber hinter ihrem Ende (sicher falsch)
 *   verrutscht  direkt neben dem Beleg steht ein Bezeichner in Backticks, der in der genannten Zeile (±2) nicht vorkommt
 *   zitat       im selben Satz steht ein in Backticks zitierter Wortlaut (mit Leer- oder Sonderzeichen, kein Bezeichner, Pfad,
 *               `datei:zeile` oder Befehl), der in der genannten Zeile bzw. dem Bereich (±0) nicht vorkommt. Das Zitat gehört zu den
 *               Belegen, die unmittelbar davor oder danach stehen (Span an Span); steht auf beiden Seiten ein Beleg: kein Urteil.
 *
 * Der Bezeichner gilt nur in zwei eindeutigen Mustern: davor `name` (`pfad:zeile`…) oder `name` in `pfad:zeile`, danach
 * `pfad:zeile` `name` (jeweils ein reiner Bezeichner, kein Punkt, keine Klammer). Steht davor und danach einer, ist es nicht
 * eindeutig: kein Urteil. Fehlt die Datei, meldet das `wissen-pfade`, hier nur als eigene Zählzeile `Datei fehlt`.
 *
 *   node tools/wissen-zeilen.mjs                  Gate: Exit 1, wenn tot, verrutscht oder zitat über tools/wissen-zeilen-grenze.json liegt (fehlt die Datei: 0/0)
 *   node tools/wissen-zeilen.mjs --bericht        nur melden, Exit 0
 *   node tools/wissen-zeilen.mjs --festschreiben  Grenzen auf den gesunkenen Stand setzen (erhöht nie)
 *
 * Ratsche wie `wissen-pfade`: Grenze sinkt nur durch --festschreiben; im PR-Ereignis ist eine höhere Grenze als auf der Basis rot.
 * Ein verrutschter Beleg wird auf die heutige Zeile gesetzt oder auf den Bezeichner allein gekürzt.
 *
 * Reine Logik: `wissenZeilen(text, zeilenVon)`; `zeilenVon(pfad)` liefert die Zeilen der Datei oder null (Datei fehlt).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBasis } from './pr-basis.mjs'
import { ANFAENGE } from './wissen-pfade.mjs'

export const GRENZE_PFAD = 'tools/wissen-zeilen-grenze.json'
const HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 09.12.2026; kurzform (Belege name.ext:zeile ohne Ordner) Grundstand 17.12.2026.'
const SPANNE = '\\d+(?:[-–]\\d+)?'
const BELEG = new RegExp(`^([^\\s:]+):(${SPANNE}(?:,\\s*${SPANNE})*)(?=$|[\\s,;)])`)
const BEZEICHNER = /^[A-Za-z_$][\w$]*(?:\(\))?$/
const SPIELRAUM = 2
/** Gezählte Klassen der Ratsche (Reihenfolge = Ausgabe). */
export const KLASSEN = ['tot', 'verrutscht', 'zitat', 'kurzform']
/** Kurzform eines Belegs: `name.ext` ohne Ordner (N-483). */
const KURZNAME = /^[^\s:/]+\.[A-Za-z]{1,5}$/

/** Zeilenbereiche (`[von, bis]`) aus `12`, `12-15`, `260,362`. */
export function bereiche(spec) {
  return spec.split(',').map((t) => {
    const [von, bis] = t.trim().split(/[-–]/).map(Number)
    return [von, bis ?? von]
  })
}

/** Bezeichner (ohne `()`) vor dem Beleg: `name` (`…`  oder `name` in `…`; sonst null. */
function davor(zeile, start) {
  const m = /`([^`]+)`(?: \(| in )$/.exec(zeile.slice(0, start))
  return m && BEZEICHNER.test(m[1]) ? m[1].replace(/\(\)$/, '') : null
}

/** Bezeichner nach dem Beleg: `pfad:zeile` `name`; sonst null. */
function danach(zeile, ende) {
  const m = /^ `([^`]+)`/.exec(zeile.slice(ende))
  return m && BEZEICHNER.test(m[1]) ? m[1].replace(/\(\)$/, '') : null
}

/** Eindeutiger Bezeichner neben dem Beleg; null bei keinem oder bei zweien. */
export function nachbar(zeile, start, ende) {
  const a = davor(zeile, start)
  const b = danach(zeile, ende)
  return a && b ? null : (a ?? b)
}

const kommtVor = (zeilen, name, von, bis) => {
  const wort = new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`)
  return zeilen.slice(Math.max(0, von - 1 - SPIELRAUM), bis + SPIELRAUM).some((z) => wort.test(z))
}

const BEFEHL = /^(?:npm|npx|node|git|gh|jq|tick|bash|tsx|sh|grep|rg|curl|wrangler)$/

/** Zitat im Sinn der Klasse `zitat`: ein Wortlaut mit Leer- oder Sonderzeichen. Kein Bezeichner (das prüft `verrutscht`), kein Pfad, kein `datei:zeile`, kein Befehl. */
export function istZitat(text) {
  const t = text.trim()
  if (!t || /^[\w$.\[\]()?-]+$/.test(t)) return false
  const erstes = t.split(/\s+/)[0]
  return !(BEFEHL.test(erstes) || erstes.includes('/') || /\.[a-z]{1,5}$/i.test(erstes) || /^[^\s:]*:\d/.test(erstes))
}

/** Satznummer je Zeichenposition: Satzende `. ` `! ` `? ` vor Großbuchstabe oder `; ` außerhalb von Backticks. */
function satzNummer(zeile) {
  const maske = zeile.replace(/`[^`]*`/g, (s) => '#'.repeat(s.length))
  const enden = [...maske.matchAll(/[.!?](?=\s+[A-ZÄÖÜ(„])|;(?=\s)/g)].map((g) => g.index)
  return (pos) => enden.filter((e) => e < pos).length
}

/** Zitate je Beleg einer Zeile: Map Startposition des Beleg-Spans → Zitate. Ein Zitat gehört zu den Belegen, die unmittelbar (Span an Span, im selben Satz) davor oder danach stehen; steht auf beiden Seiten ein Beleg, kein Urteil. */
export function zitateJeBeleg(zeile, kurzVon = null) {
  const spans = [...zeile.matchAll(/`([^`]+)`/g)].map((m) => ({ start: m.index, text: m[1] }))
  const satz = satzNummer(zeile)
  const istBeleg = (s) => { const b = BELEG.exec(s.text.trim()); return Boolean(b) && (ANFAENGE.some((a) => b[1].startsWith(a)) || kurzPfad(b[1], kurzVon).pfad !== null) }
  const lauf = (k, schritt) => {
    const aus = []
    for (let j = k + schritt; spans[j] && istBeleg(spans[j]) && satz(spans[j].start) === satz(spans[k].start); j += schritt) aus.push(spans[j])
    return aus
  }
  const je = new Map()
  spans.forEach((s, k) => {
    if (!istZitat(s.text)) return
    const [davor, danach] = [lauf(k, -1), lauf(k, 1)]
    if (Boolean(davor.length) === Boolean(danach.length)) return
    for (const b of davor.length ? davor : danach) je.set(b.start, [...(je.get(b.start) ?? []), s.text.trim()])
  })
  return je
}

/**
 * Pfad zu einem Kurzform-Namen (`name.ext`, ohne Ordner): `kurzVon(name)` liefert alle Repo-Pfade mit diesem Dateinamen.
 * `pfad` nur bei genau einem Treffer; sonst `null` und `kandidaten` (0 = unbekannt, ab 2 = mehrdeutig, nie geraten).
 */
export function kurzPfad(name, kurzVon) {
  if (!kurzVon || !KURZNAME.test(name)) return { pfad: null, kandidaten: -1 }
  const treffer = kurzVon(name)
  return { pfad: treffer.length === 1 ? treffer[0] : null, kandidaten: treffer.length }
}

/**
 * Befund je Beleg: tot, verrutscht, zitat, fehlt (Datei) oder in Ordnung (kein Eintrag); `zitiert` = Belege mit eindeutig zugeordnetem Zitat.
 * Mit `kurzVon` (siehe `kurzPfad`) werden auch Kurzform-Belege `name.ext:zeile` mit eindeutigem Dateinamen geprüft wie volle Pfade; ihre
 * Funde stehen in `kurzform` (mit `art` tot, verrutscht oder zitat). `kurzMehrdeutig` (ab 2 Dateien) und `kurzUnbekannt` (keine Datei)
 * werden nicht beurteilt, nur gezählt. Ohne `kurzVon` bleibt die Kurzform unbeachtet.
 */
export function wissenZeilen(text, zeilenVon, kurzVon = null) {
  const aus = { tot: [], verrutscht: [], zitat: [], kurzform: [], zitiert: [], fehlt: [], kurzMehrdeutig: [], kurzUnbekannt: [] }
  let imZaun = false
  text.split('\n').forEach((zeile, i) => {
    if (/^\s*(```|~~~)/.test(zeile)) { imZaun = !imZaun; return }
    if (imZaun) return
    const zitate = zitateJeBeleg(zeile, kurzVon)
    for (const m of zeile.matchAll(/`([^`]+)`/g)) {
      const b = BELEG.exec(m[1].trim())
      if (!b) continue
      const voll = ANFAENGE.some((a) => b[1].startsWith(a))
      const kurz = voll ? { pfad: b[1], kandidaten: 1 } : kurzPfad(b[1], kurzVon)
      const eintrag = { zeile: i + 1, beleg: `${b[1]}:${b[2]}` }
      if (!voll && kurz.kandidaten > 1) { aus.kurzMehrdeutig.push({ ...eintrag, kandidaten: kurz.kandidaten }); continue }
      if (!voll && kurz.kandidaten === 0) { aus.kurzUnbekannt.push(eintrag); continue }
      if (!kurz.pfad) continue
      const melde = (art, extra) => (voll ? aus[art].push({ ...eintrag, ...extra }) : aus.kurzform.push({ ...eintrag, ...extra, art, pfad: kurz.pfad }))
      const zeilen = zeilenVon(kurz.pfad)
      if (!zeilen) { aus.fehlt.push(eintrag); continue }
      const br = bereiche(b[2])
      if (br.some(([von, bis]) => von < 1 || bis < von || bis > zeilen.length)) { melde('tot'); continue }
      const name = nachbar(zeile, m.index, m.index + m[0].length)
      if (name && !br.every(([von, bis]) => kommtVor(zeilen, name, von, bis))) melde('verrutscht', { name })
      const gesucht = zitate.get(m.index) ?? []
      if (!gesucht.length) continue
      aus.zitiert.push(eintrag)
      const belegt = br.flatMap(([von, bis]) => zeilen.slice(von - 1, bis)).join('\n')
      const fehlend = gesucht.filter((t) => !belegt.includes(t))
      if (fehlend.length) melde('zitat', { fehlend })
    }
  })
  return aus
}

/** Urteil der Ratsche: rot, wenn eine Klasse über ihrer Grenze liegt; `senkbar`, wenn eine darunter liegt. */
export function urteil(stand, grenze) {
  const k = KLASSEN
  return { rot: k.some((n) => stand[n] > grenze[n]), senkbar: !k.some((n) => stand[n] > grenze[n]) && k.some((n) => stand[n] < grenze[n]) }
}

/** Neue Grenze nach --festschreiben: je Klasse das kleinere. */
export const neueGrenze = (stand, grenze) => Object.fromEntries(KLASSEN.map((n) => [n, Math.min(stand[n], grenze[n])]))

/** Fehlertext, wenn eine Grenze höher steht als auf der Basis; sonst null. */
export function basisFehler(grenze, basis) {
  if (!basis) return null
  const h = KLASSEN.filter((n) => Number.isInteger(basis[n]) && grenze[n] > basis[n])
  return h.length ? `${GRENZE_PFAD}: ${h.map((n) => `${n} ${grenze[n]} > Basis ${basis[n]}`).join(', ')}, die Grenze darf nur sinken.` : null
}

/** Welche Dateien geprüft werden: `docs/wissen/*.md`, auch in Unterordnern aufgeteilter Dateien, sortiert. */
export const pruefDateien = (repoPfade) => [...repoPfade].filter((p) => /^docs\/wissen\/.+\.md$/.test(p)).sort()

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })

function leseGrenze(datei) {
  if (!existsSync(datei)) return Object.fromEntries(KLASSEN.map((n) => [n, 0]))
  const j = JSON.parse(readFileSync(datei, 'utf8'))
  for (const n of KLASSEN) if (!Number.isInteger(j[n]) || j[n] < 0) throw new Error(`${GRENZE_PFAD}: „${n}“ ist keine ganze Zahl ≥ 0`)
  return Object.fromEntries(KLASSEN.map((n) => [n, j[n]]))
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
  const zeilenVon = (pfad) => {
    if (!cache.has(pfad)) {
      const voll = join(wurzel, pfad)
      const t = repoPfade.has(pfad) && existsSync(voll) ? readFileSync(voll, 'utf8') : null
      cache.set(pfad, t === null ? null : t.replace(/\r?\n$/, '').split(/\r?\n/))
    }
    return cache.get(pfad)
  }
  const jeName = new Map()
  for (const p of repoPfade) jeName.set(p.split('/').pop(), [...(jeName.get(p.split('/').pop()) ?? []), p])
  const kurzVon = (name) => jeName.get(name) ?? []
  const summe = { tot: 0, verrutscht: 0, zitat: 0, kurzform: 0, fehlt: 0, zitiert: 0, kurzMehrdeutig: 0, kurzUnbekannt: 0 }
  for (const datei of pruefDateien(repoPfade)) {
    const r = wissenZeilen(readFileSync(join(wurzel, datei), 'utf8'), zeilenVon, kurzVon)
    for (const k of Object.keys(summe)) summe[k] += r[k].length
    if (KLASSEN.some((k) => r[k].length)) console.log(`${datei}: ${KLASSEN.map((k) => `${k} ${r[k].length}`).join(', ')}`)
    for (const e of r.tot) console.log(`  ${datei}:${e.zeile} tot ${e.beleg}`)
    for (const e of r.verrutscht) console.log(`  ${datei}:${e.zeile} verrutscht ${e.beleg} (${e.name})`)
    for (const e of r.zitat) console.log(`  ${datei}:${e.zeile} zitat ${e.beleg} (${e.fehlend.join(' | ')})`)
    for (const e of r.kurzform) console.log(`  ${datei}:${e.zeile} kurzform ${e.art} ${e.beleg} (${e.pfad})${e.name ? ` (${e.name})` : ''}${e.fehlend ? ` (${e.fehlend.join(' | ')})` : ''}`)
    for (const e of r.kurzMehrdeutig) console.log(`  Hinweis ${datei}:${e.zeile} mehrdeutig ${e.beleg} (${e.kandidaten} Dateien, nicht geprüft)`)
    for (const e of r.kurzUnbekannt) console.log(`  Hinweis ${datei}:${e.zeile} ohne Datei im Repo ${e.beleg} (nicht geprüft)`)
  }
  return summe
}

function main() {
  const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
  const summe = messen(wurzel)
  console.log(`Summe: tot ${summe.tot}, verrutscht ${summe.verrutscht}, zitat ${summe.zitat} (von ${summe.zitiert} Belegen mit Zitat), kurzform ${summe.kurzform} (Kurzform name.ext:zeile bei eindeutigem Dateinamen; ${summe.kurzMehrdeutig} mehrdeutige und ${summe.kurzUnbekannt} Belege ohne Datei nicht geprüft), Datei fehlt ${summe.fehlt} (nicht gezählt, das meldet wissen-pfade)`)
  if (process.argv.includes('--bericht')) return 0
  const grenzDatei = join(wurzel, GRENZE_PFAD)
  const grenze = leseGrenze(grenzDatei)
  if (process.argv.includes('--festschreiben')) {
    const neu = neueGrenze(summe, grenze)
    if (KLASSEN.some((n) => neu[n] < grenze[n])) writeFileSync(grenzDatei, `${JSON.stringify({ _hinweis: HINWEIS, ...neu }, null, 2)}\n`)
    console.log(`Grenze ${KLASSEN.map((n) => `${n} ${grenze[n]} → ${neu[n]}`).join(', ')}.`)
    return 0
  }
  let basis
  try {
    basis = basisGrenze(wurzel)
  } catch (e) {
    console.error(`wissen-zeilen: Basis nicht lesbar (${String(e.message).split('\n')[0]}): kein Urteil möglich.`)
    return 1
  }
  const gestiegen = basisFehler(grenze, basis)
  if (gestiegen) {
    console.error(gestiegen)
    return 1
  }
  const u = urteil(summe, grenze)
  if (u.rot) {
    console.error(`Veraltete Zeilenbelege: ${KLASSEN.map((n) => `${n} ${summe[n]} (erlaubt ${grenze[n]})`).join(', ')}. Die Zeile auf den heutigen Stand setzen oder den Beleg auf den Bezeichner bzw. das Zitat kürzen.`)
    return 1
  }
  console.log(`Zeilenbelege in Ordnung: ${KLASSEN.map((n) => `${n} ${summe[n]}/${grenze[n]}`).join(', ')}.${u.senkbar ? ' Die Grenze kann sinken: node tools/wissen-zeilen.mjs --festschreiben' : ''}`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main()
