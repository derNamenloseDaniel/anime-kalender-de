#!/usr/bin/env node
/**
 * Start-Budget (Leitziel Mobile Performance, ZIELE.md): Was ein Erstbesuch der Startseite lädt, gzip-Summe, darf die Grenze nicht
 * überschreiten. Gemessen nach dem Web-Bau an `dist/`: index.html, jedes Skript und jedes `modulepreload`/`stylesheet`/`preload` daraus
 * (Einstieg plus statisch vorgeladene Chunks), die Dateien, die das Vorlade-Skript der Wochenansicht (`teil = [...]`,
 * tools/vite-vorladen.ts) anfordert, und das Paket des Kalenders, das es dort neben dem Bündel lädt. Webschriften gibt es seit Schrift E (25.10.2026) nicht mehr; eine woff2 im Start-CSS ergibt Exit 1, damit keine ungezählte Schrift hineinwächst.
 * Nicht gezählt: dynamisch geladene Chunks, Bilder, die vollen Dateien der Nicht-Wochen-Ansichten, das Nachladen nach dem Start.
 * **Zwei feste Teile** (27.12.2026): Code (samt `meta.json`) höchstens 180 KB, Startdatei der Woche höchstens 10 KB, zusammen 190 KB. Die Startdatei hält ihre Grenze durch Bauart
 * (`pipeline/lib/wochen-teilen.ts`); eine volle Woche macht den Bau also nicht mehr rot, nur eigener Code.
 * Das Skript kennt zwei Wochen (`NAECHSTE_WOCHE`, `teil` steht dann zweimal darin); der Besuch lädt eine davon, gezählt wird die größere.
 * Jedes `<script src>` und `<link>` der HTML wird gelesen; ein `link rel` außerhalb der Ausnahmeliste ergibt Exit 1 statt still zu fehlen.
 *
 * Aufruf: `node tools/start-budget.mjs [dist-ordner]` (Vorgabe `dist`). Exit 1 über der Grenze oder bei fehlender Datei.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { WOCHE_START_GRENZE } from '../shared/wochen-teil.ts'

const KB = 1024
// Grenze 190 KB (05.11.2026: Ist 184,4 KB lokal nach lazy() für Detailpanel, Monat, Filterfeld und Einstellungen, vorher 247,8 KB; CI misst ca. 1,5 KB mehr; Ist + 5,6 KB). Davor 250 KB (25.10.2026, Schrift E: Ist 236,0 KB lokal, 237,5 KB in der Kette ohne Webschriften; Ist + 10 KB, abgerundet auf 250 wegen Luft über der Warnschwelle). Davor 280 KB (25.10.2026: Ist 274,8 KB, 18,2 KB weniger, seit die Wochenansicht aus `woche-kacheln.json` startet; Ist-Zahl + 10 KB, auf volle 10 KB abgerundet).
// Davor 300 KB (23.10.2026: Ist 293,8 KB nach verzögertem Laden der Seitenansichten); davor 310 KB inkl. Schriften (18.10.2026: 330 KB bei Ist 327 KB; 20.10.2026: Ist 305,2 KB nach Unbounded-Teilmenge, 5 KB Reserve; Ziel bleibt 300 KB).
// Die Grenze steigt nie; sie sinkt von Hand, wenn der Ist-Wert dauerhaft darunter liegt.
export const GRENZE = 190 * KB
/** Der Anteil des Codes: alles, was nicht die Startdatei der Woche ist. */
export const GRENZE_CODE = GRENZE - WOCHE_START_GRENZE
/** Frühwarnung: bleibt dem Code weniger Luft, druckt der Lauf eine `::warning::`-Zeile. 1 KB statt 3, seit die Wochendatei ihren eigenen Teil hat: Der Code wächst nur noch mit einem PR. */
export const WARNLUFT = KB

const GEZAEHLT = ['stylesheet', 'modulepreload', 'preload']
const AUSNAHMEN = ['icon', 'shortcut', 'apple-touch-icon', 'manifest', 'alternate', 'canonical']

/** Attribute eines Tags, unabhängig von Reihenfolge und Anführungszeichen; Namen klein. */
function attribute(text) {
  const attr = {}
  for (const m of text.matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attr[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''
  return attr
}

/** Das Paket des Kalenders aus der Liste des Vorlade-Skripts (`pakete`, tools/vite-vorladen-pakete.ts). Ohne Eintrag steckt er im Bündel und ist mit ihm gezählt. */
function kalenderPaket(html) {
  const gruppen = JSON.parse(/ pakete = (\[.*?\]), nimm = /.exec(html)?.[1] ?? '[]')
  return gruppen.filter(([ansichten]) => ansichten.includes('')).flatMap(([, dateien]) => dateien.map((d) => d.replace(/^\//, '')))
}

/** Dateien, die der Erstbesuch lädt, als Pfade relativ zu `dist/`; `fehler` mit Grund, wenn die HTML nicht eindeutig lesbar ist. */
export function startDateien(html) {
  const bundel = []
  const vorab = []
  const css = []
  const fehler = []
  const pfad = (adresse, was) => {
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(adresse)) fehler.push(`${was} lädt von außen (${adresse}), nicht messbar`)
    return adresse.replace(/^\//, '').split(/[?#]/)[0]
  }
  for (const [, tag, text] of html.matchAll(/<(script|link)\b([^>]*)>/gi)) {
    const a = attribute(text)
    if (tag.toLowerCase() === 'script') {
      if (a.src) bundel.push(pfad(a.src, 'script'))
      continue
    }
    const rels = (a.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean)
    if (rels.some((r) => GEZAEHLT.includes(r))) {
      if (!a.href) fehler.push(`link rel="${a.rel}" ohne href`)
      else if (rels.includes('stylesheet')) css.push(pfad(a.href, 'stylesheet'))
      else vorab.push(pfad(a.href, 'link'))
    } else if (!rels.some((r) => AUSNAHMEN.includes(r))) fehler.push(`link rel="${a.rel ?? ''}" ist weder gezählt noch ausgenommen`)
  }
  const wochen = [...html.matchAll(/teil = (\[[^\]]*\])/g)].map((m) => JSON.parse(m[1]).map((n) => `data/${n}.json`))
  if (fehler.length) return { fehler: fehler.join('; ') }
  if (!bundel.length) return { fehler: 'kein Einstiegsskript in index.html' }
  if (!css.length) return { fehler: 'kein Stylesheet in index.html' }
  if (!wochen.length) return { fehler: 'Vorlade-Skript (teil = [...]) fehlt in index.html' }
  const [daten, naechste = []] = wochen
  const ohneMeta = (liste) => liste.filter((d) => d !== 'data/meta.json')
  /* Was neben `meta.json` steht, ist die Woche, auch unter ihrem alten Namen (Basis eines PR). */
  return { dateien: ['index.html', ...bundel, ...vorab, ...kalenderPaket(html), ...css, ...daten], css, woche: ohneMeta(daten), naechste: ohneMeta(naechste) }
}

/** gzip-Größe je Datei; fehlt eine Datei, steht sie in `fehlt`. */
export function messe(dist, pfade) {
  const zeilen = []
  const fehlt = []
  for (const pfad of [...new Set(pfade)]) {
    const voll = join(dist, pfad)
    if (!existsSync(voll)) fehlt.push(pfad)
    else zeilen.push({ pfad, bytes: gzipSync(readFileSync(voll), { level: 9 }).length })
  }
  return { zeilen, fehlt }
}

/** woff2-Dateien, die die Start-Stylesheets anfordern (Soll: keine, Text und Überschriften nehmen Geräteschriften). */
export function startSchriften(dist, cssPfade) {
  return cssPfade.flatMap((p) => [...readFileSync(join(dist, p), 'utf8').matchAll(/url\(\s*(["']?)([^)"']+?\.woff2)\1\s*\)/g)].map((m) => m[2].replace(/^\//, '')))
}

/** Zusatzzeile, wenn die Luft unter `WARNLUFT` liegt. */
function warnZeile(luft, kb) {
  if (luft >= WARNLUFT) return ''
  return `\n::warning::start-budget: nur noch ${kb(luft)} KB Luft (Warnung unter ${kb(WARNLUFT)} KB) – Code im Start verkleinern, bevor der nächste PR die Grenze reißt`
}

/** Ergebnis als `{ code, text }`; reißt ein Teil seine Grenze, mit Aufschlüsselung je Datei. */
export function bewerte(dist, grenzeCode = GRENZE_CODE, grenzeWoche = WOCHE_START_GRENZE) {
  const indexPfad = join(dist, 'index.html')
  if (!existsSync(indexPfad)) return { code: 1, text: `start-budget: ${indexPfad} fehlt (erst bauen)` }
  const start = startDateien(readFileSync(indexPfad, 'utf8'))
  if (start.fehler) return { code: 1, text: `start-budget: ${start.fehler}` }
  const { zeilen, fehlt } = messe(dist, [...start.dateien, ...start.naechste])
  if (fehlt.length) return { code: 1, text: `start-budget: Datei fehlt in ${dist}: ${fehlt.join(', ')}` }
  const schriften = startSchriften(dist, start.css)
  if (schriften.length) return { code: 1, text: `start-budget: Webschrift im Start-CSS (nicht gezählt, nicht vorgesehen): ${schriften.join(', ')}` }
  const summeVon = (liste) => liste.reduce((s, z) => s + z.bytes, 0)
  const [laufende, naechste] = [start.woche, start.naechste].map((liste) => summeVon(zeilen.filter((z) => liste.includes(z.pfad))))
  const woche = Math.max(laufende, naechste)
  const code = summeVon(zeilen) - laufende - naechste
  const kb = (b) => (b / KB).toFixed(1)
  const teile = `Code ${kb(code)} von ${kb(grenzeCode)} KB, Woche ${kb(woche)} von ${kb(grenzeWoche)} KB`
  if (code <= grenzeCode && woche <= grenzeWoche) return { code: 0, text: `start-budget: ${kb(code + woche)} KB gzip, ${kb(grenzeCode - code)} KB Luft für Code (${teile})${warnZeile(grenzeCode - code, kb)}` }
  const liste = zeilen.map((z) => `  ${kb(z.bytes).padStart(7)} KB  ${z.pfad}`).join('\n')
  const zuviel = [['Code', code - grenzeCode], ['Woche', woche - grenzeWoche]].filter(([, b]) => b > 0).map(([was, b]) => `${was} ${kb(b)} KB über seinem Teil`)
  return { code: 1, text: `start-budget: ${zuviel.join(', ')} (${teile})\n${liste}` }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { code, text } = bewerte(resolve(process.argv[2] ?? 'dist'))
  if (code) console.error(text)
  else console.log(text)
  process.exit(code)
}
