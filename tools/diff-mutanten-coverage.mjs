/**
 * Coverage-Vorfilter für tools/diff-mutanten.mjs (29.11.2026): fährt jeden zugeordneten Test einmal mit NODE_V8_COVERAGE
 * (Bordmittel, kein c8) und bestimmt je Zieldatei die Zeilen, die ein Test ausführt. Mutanten auf Zeilen, die kein Test
 * ausführt, kann kein Test fangen: sie laufen nicht, sondern erscheinen als „Ungetestet: Datei:Zeile“.
 * .ts läuft über tsx; dessen Source-Map steht im `source-map-cache` der Coverage-Datei (eigener VLQ-Leser unten).
 * Tests kopieren Werkzeuge gern in ein Wegwerf-Repo: eine Kopie gleichen Namens und gleicher Länge zählt für die Zieldatei.
 * Im Zweifel läuft der Mutant: Zeile ohne Zuordnung, Datei ohne Coverage-Eintrag (Sonde meldet dann ABBRUCH), Kopie anderer Länge
 * oder mit Source-Map, roter oder abgelaufener Coverage-Lauf. Grenze: eine Zeile, die auch nur ein ausgeführtes Stück enthält (Einzeiler-Funktion
 * neben ihrer Deklaration), gilt als ausgeführt. Läuft ein Test die Datei nur in einem Kindprozess mit gelöschtem
 * NODE_V8_COVERAGE, fehlen deren Zeilen (dann `--ohne-coverage`).
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Ganzzahlen eines Source-Map-Segments (Base64-VLQ). */
function vlqZahlen(segment) {
  const zahlen = []
  let wert = 0
  let schieb = 0
  for (const c of segment) {
    const d = BASE64.indexOf(c)
    wert += (d & 31) << schieb
    if (d & 32) {
      schieb += 5
      continue
    }
    zahlen.push(wert & 1 ? -(wert >> 1) : wert >> 1)
    wert = 0
    schieb = 0
  }
  return zahlen
}

/** Source-Map-Punkte { zeile (Original, ab 1), erzeugtZeile, erzeugtSpalte } aus dem `mappings`-String. */
export function dekodiereKarte(mappings) {
  const punkte = []
  let origZeile = 0
  mappings.split(';').forEach((zeilenText, erzeugtZeile) => {
    let spalte = 0
    for (const segment of zeilenText.split(',')) {
      if (!segment) continue
      const [dSpalte, , dZeile] = vlqZahlen(segment)
      spalte += dSpalte
      if (dZeile === undefined) continue
      origZeile += dZeile
      punkte.push({ zeile: origZeile + 1, erzeugtZeile, erzeugtSpalte: spalte })
    }
  })
  return punkte
}

/** Zähler je Zeichen: die Bereiche aller Funktionen, äußere zuerst; ein innerer Bereich überschreibt den äußeren (V8-Blockabdeckung). */
export function zaehlerAusBereichen(funktionen, laenge) {
  const bereiche = funktionen.flatMap((f) => f.ranges)
  bereiche.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset)
  const zaehler = new Int32Array(laenge)
  for (const b of bereiche) zaehler.fill(b.count, b.startOffset, b.endOffset)
  return zaehler
}

/** Auswertung der Punkte { zeile, offset } gegen den Zähler: bekannte Zeilen und die davon ausgeführten. */
export function zeilenAuswertung(punkte, zaehler) {
  const ausgefuehrt = new Set()
  const bekannt = new Set()
  for (const p of punkte) {
    if (p.offset >= zaehler.length) continue
    bekannt.add(p.zeile)
    if (zaehler[p.offset] > 0) ausgefuehrt.add(p.zeile)
  }
  return { ausgefuehrt, bekannt }
}

/** Zeilenanfänge im erzeugten Text; Zeilenlängen ohne Umbruch, wie `lineLengths` im Source-Map-Cache. */
function zeilenStarts(laengen) {
  const starts = [0]
  for (const l of laengen) starts.push(starts[starts.length - 1] + l + 1)
  return starts
}

/** Zeilen eines Quelltexts ohne Source-Map: jedes Nicht-Leerzeichen ist ein Punkt. */
function punkteAusText(text) {
  const punkte = []
  let zeile = 1
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') zeile++
    else if (!/\s/.test(text[i])) punkte.push({ zeile, offset: i })
  }
  return punkte
}

/** { ausgefuehrt, bekannt } einer Datei aus einem Coverage-Eintrag; null, wenn sich die Zeilen nicht zuordnen lassen (.ts ohne Source-Map). */
export function zeilenAusEintrag(eintrag, karteneintrag, text) {
  if (karteneintrag?.data?.mappings) {
    const starts = zeilenStarts(karteneintrag.lineLengths)
    const punkte = dekodiereKarte(karteneintrag.data.mappings).map((p) => ({ zeile: p.zeile, offset: starts[p.erzeugtZeile] + p.erzeugtSpalte }))
    return zeilenAuswertung(punkte, zaehlerAusBereichen(eintrag.functions, starts[starts.length - 1]))
  }
  if (/\.tsx?$/.test(eintrag.url)) return null
  return zeilenAuswertung(punkteAusText(text), zaehlerAusBereichen(eintrag.functions, text.length))
}

/** Vereinigung zweier Auswertungen derselben Datei (mehrere Prozesse oder Tests). */
export function vereine(a, b) {
  if (!a || !b) return a ?? b
  return { ausgefuehrt: new Set([...a.ausgefuehrt, ...b.ausgefuehrt]), bekannt: new Set([...a.bekannt, ...b.bekannt]) }
}

const dateiname = (url) => url.slice(url.lastIndexOf('/'))

/**
 * Zieldatei eines Coverage-Eintrags: die URL selbst, sonst eine Kopie gleichen Namens außerhalb von node_modules (Tests kopieren
 * Werkzeuge in ein Wegwerf-Repo und fahren die Kopie, PR 5358: 15 von 26 Mutanten dort gefangen). Eine Kopie zählt nur bei gleicher
 * Länge und ohne Source-Map; jede andere Kopie macht die Datei unsicher (null), ihre Mutanten laufen.
 */
function zieleDesEintrags(eintrag, urls, lies, hatKarte) {
  if (urls.has(eintrag.url)) return [{ url: eintrag.url }]
  if (eintrag.url.includes('/node_modules/') || !eintrag.url.startsWith('file:')) return []
  const gleichNamige = [...urls].filter((u) => dateiname(u) === dateiname(eintrag.url))
  const eindeutig = gleichNamige.length === 1 && !hatKarte && eintrag.functions[0]?.ranges[0].endOffset === lies(gleichNamige[0]).length
  return gleichNamige.map((url) => (eindeutig ? { url } : { url, unsicher: true }))
}

/** Auswertung aller Coverage-Dateien in `ordner` für die Dateien `urls`: Map url → { ausgefuehrt, bekannt } oder null (unsicher). */
export function auswertungAusOrdner(ordner, urls, lies = (url) => readFileSync(new URL(url), 'utf8')) {
  const erg = new Map()
  for (const name of readdirSync(ordner).filter((n) => n.endsWith('.json')).sort()) {
    const roh = JSON.parse(readFileSync(join(ordner, name), 'utf8'))
    for (const eintrag of roh.result) {
      const karte = roh['source-map-cache']?.[eintrag.url]
      for (const ziel of zieleDesEintrags(eintrag, urls, lies, Boolean(karte?.data?.mappings))) {
        const z = ziel.unsicher ? null : zeilenAusEintrag(eintrag, karte, lies(ziel.url))
        if (z && erg.get(ziel.url) !== null) erg.set(ziel.url, vereine(erg.get(ziel.url), z))
        else erg.set(ziel.url, null)
      }
    }
  }
  return erg
}

export const TIMEOUT_SEK = 300

/** Fährt `befehl` einmal mit NODE_V8_COVERAGE; null bei rotem oder abgelaufenem Lauf (dann kein Filter). */
export function fahreMitCoverage(befehl, cwd, urls, timeoutSek) {
  const ordner = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-'))
  try {
    const lauf = spawnSync(befehl, { cwd, shell: true, stdio: 'ignore', timeout: timeoutSek * 1000, env: { ...process.env, NODE_V8_COVERAGE: ordner } })
    return lauf.status === 0 ? auswertungAusOrdner(ordner, urls) : null
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

const urlVon = (cwd, datei) => pathToFileURL(realpathSync(resolve(cwd, datei))).href

/**
 * Teilt die fahrbaren Mutanten: { fahren, ungetestet (sortierte Einträge „Datei:Zeile“) }.
 * `abdeckung(befehl, urls)` liefert Map url → Auswertung oder null; ein Mutant entfällt nur, wenn die Zeile in der Vereinigung seiner Tests
 * bekannt, aber nirgends ausgeführt ist.
 */
export function coverageVorfilter(fahrbar, cwd, abdeckung = (befehl, urls) => fahreMitCoverage(befehl, cwd, urls, TIMEOUT_SEK)) {
  const urls = new Set(fahrbar.map((m) => urlVon(cwd, m.aenderungen[0].datei)))
  const jeTest = new Map()
  for (const m of fahrbar) for (const t of m.tests) if (!jeTest.has(t)) jeTest.set(t, abdeckung(t, urls))
  const ungetestet = new Set()
  const fahren = fahrbar.filter((m) => {
    const { datei, zeile } = m.aenderungen[0]
    const karten = m.tests.map((t) => jeTest.get(t))
    const proDatei = karten.map((k) => k?.get(urlVon(cwd, datei)))
    if (karten.includes(null) || proDatei.includes(null)) return true
    const z = proDatei.reduce(vereine)
    if (!z || !z.bekannt.has(zeile) || z.ausgefuehrt.has(zeile)) return true
    ungetestet.add(`${datei}:${zeile}`)
    return false
  })
  const nachZeile = (a, b) => a.slice(0, a.lastIndexOf(':')).localeCompare(b.slice(0, b.lastIndexOf(':'))) || Number(a.split(':').pop()) - Number(b.split(':').pop())
  return { fahren, ungetestet: [...ungetestet].sort(nachZeile) }
}
