/**
 * Coverage-Vorfilter für tools/diff-mutanten.mjs (29.11.2026): fährt jeden zugeordneten Test einmal mit NODE_V8_COVERAGE
 * (Bordmittel, kein c8) und bestimmt je Zieldatei die Zeilen, die ein Test ausführt. Mutanten auf Zeilen, die kein Test
 * ausführt, kann kein Test fangen: sie laufen nicht, sondern erscheinen als „Ungetestet: Datei:Zeile“.
 * .ts läuft über tsx; dessen Source-Map steht im `source-map-cache` der Coverage-Datei (eigener VLQ-Leser unten).
 * Tests kopieren Werkzeuge gern in ein Wegwerf-Repo: eine Kopie gleicher Länge (ohne Source-Map) zählt für die Zieldatei, auch
 * umbenannt; ein Modul, das tsx per `tsImport` unter `?tsx-namespace=…` lädt, zählt als dieselbe Datei.
 * Im Zweifel läuft der Mutant: Zeile ohne Zuordnung, Datei ohne Coverage-Eintrag (Sonde meldet dann ABBRUCH), gleichnamige Kopie
 * anderer Länge oder mit Source-Map, Source-Map mit mehreren Quellen, roter oder abgelaufener Coverage-Lauf, nie gerufene namenlose
 * Funktion (Rückruf; kann als Text anderswo laufen, z. B. Playwright `evaluate`), `case`-/`default`-Zeilen (V8 rechnet das Label zur
 * nie genommenen Klausel).
 * Ein Prozess ohne Coverage-Datei (per Frist oder `kill` beendetes Kind) macht den ganzen Testlauf unsicher: der Vorlauf
 * diff-mutanten-start.cjs (NODE_OPTIONS) trägt jede Prozess-ID ein, jede muss eine `coverage-<pid>-…json` hinterlassen.
 * Grenzen (dann `--ohne-coverage`): Eine Zeile mit auch nur einem ausgeführten Stück (Einzeiler-Funktion neben ihrer Deklaration) gilt als
 * ausgeführt. Ein Kind ohne NODE_OPTIONS und NODE_V8_COVERAGE bleibt unsichtbar. Eine
 * umbenannte Kopie anderer Länge und ein Test, der nur den Quelltext liest (Textmuster), erzeugen „Ungetestet“, obwohl der alte Weg den
 * Mutanten fangen könnte.
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { laufTest } from './mutationslaeufer.mjs'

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
  // Nie gerufene namenlose Funktion (Rückruf): kann als Text anderswo laufen (Playwright `evaluate`) und gilt als ausgeführt,
  // außer sie liegt in einer nie gerufenen benannten Funktion. Nie gerufene benannte Funktionen bleiben 0.
  const rumpf = funktionen.map((f) => ({ ...f.ranges[0], name: f.functionName }))
  const totBenannt = rumpf.filter((f) => f.name && f.count === 0)
  for (const f of rumpf) {
    if (f.count !== 0) continue
    if (!totBenannt.some((g) => g.startOffset <= f.startOffset && g.endOffset >= f.endOffset)) zaehler.fill(1, f.startOffset, f.endOffset)
  }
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
  const z = rohZeilen(eintrag, karteneintrag, text)
  if (!z) return null
  // V8 schlägt das Label einer nie genommenen `case`-Klausel dem Bereich ohne Aufruf zu, obwohl es ausgewertet wurde.
  text.split('\n').forEach((zeile, i) => {
    if (z.bekannt.has(i + 1) && /^\s*(case\b|default\s*:)/.test(zeile)) z.ausgefuehrt.add(i + 1)
  })
  return z
}

function rohZeilen(eintrag, karteneintrag, text) {
  if (karteneintrag?.data?.mappings) {
    // Der Quellenindex der Segmente wird nicht gelesen: nur Karten mit genau einer Quelle sind eindeutig.
    if (karteneintrag.data.sources?.length !== 1) return null
    const starts = zeilenStarts(karteneintrag.lineLengths)
    const punkte = dekodiereKarte(karteneintrag.data.mappings).map((p) => ({ zeile: p.zeile, offset: starts[p.erzeugtZeile] + p.erzeugtSpalte }))
    return zeilenAuswertung(punkte, zaehlerAusBereichen(eintrag.functions, starts[starts.length - 1]))
  }
  if (/\.tsx?$/.test(ohneAnhang(eintrag.url))) return null
  return zeilenAuswertung(punkteAusText(text), zaehlerAusBereichen(eintrag.functions, text.length))
}

/** Vereinigung zweier Auswertungen derselben Datei (mehrere Prozesse oder Tests). */
export function vereine(a, b) {
  if (!a || !b) return a ?? b
  return { ausgefuehrt: new Set([...a.ausgefuehrt, ...b.ausgefuehrt]), bekannt: new Set([...a.bekannt, ...b.bekannt]) }
}

const dateiname = (url) => url.slice(url.lastIndexOf('/'))
/** tsx lädt Module per `tsImport` unter `<datei>?tsx-namespace=…`: dieselbe Datei. */
const ohneAnhang = (url) => url.replace(/[?#].*$/, '')

/**
 * Zieldateien eines Coverage-Eintrags: die URL selbst; sonst jede Zieldatei, deren Text so lang ist wie der Eintrag (Tests kopieren
 * Werkzeuge in ein Wegwerf-Repo und fahren die Kopie, auch unter anderem Namen; zusätzliche Treffer vergrößern nur die ausgeführte
 * Menge). Eine gleichnamige Kopie anderer Länge oder mit Source-Map macht die Datei unsicher (null), ihre Mutanten laufen.
 * `laengen`: Map Textlänge → Zieldateien.
 */
function zieleDesEintrags(eintrag, urls, laengen, hatKarte) {
  const url = ohneAnhang(eintrag.url)
  if (urls.has(url)) return [{ url }]
  if (url.includes('/node_modules/') || !url.startsWith('file:')) return []
  const gleichlang = hatKarte ? [] : laengen.get(eintrag.functions[0]?.ranges[0].endOffset) ?? []
  const namensvetter = [...urls].filter((u) => dateiname(u) === dateiname(url))
  const unsicher = namensvetter.filter((u) => namensvetter.length > 1 || !gleichlang.includes(u))
  const sicher = gleichlang.filter((u) => !unsicher.includes(u))
  return [...sicher.map((u) => ({ url: u })), ...unsicher.map((u) => ({ url: u, unsicher: true }))]
}

/** Auswertung aller Coverage-Dateien in `ordner` für die Dateien `urls`: Map url → { ausgefuehrt, bekannt } oder null (unsicher). */
export function auswertungAusOrdner(ordner, urls, lies = (url) => readFileSync(new URL(url), 'utf8')) {
  const erg = new Map()
  const laengen = new Map()
  for (const u of urls) laengen.set(lies(u).length, [...(laengen.get(lies(u).length) ?? []), u])
  for (const name of readdirSync(ordner).filter((n) => n.endsWith('.json'))) {
    const roh = JSON.parse(readFileSync(join(ordner, name), 'utf8'))
    for (const eintrag of roh.result) {
      const karte = roh['source-map-cache']?.[eintrag.url]
      for (const ziel of zieleDesEintrags(eintrag, urls, laengen, Boolean(karte?.data?.mappings))) {
        const z = ziel.unsicher ? null : zeilenAusEintrag(eintrag, karte, lies(ziel.url))
        if (z && erg.get(ziel.url) !== null) erg.set(ziel.url, vereine(erg.get(ziel.url), z))
        else erg.set(ziel.url, null)
      }
    }
  }
  return erg
}

export const TIMEOUT_SEK = 300

const VORLAUF = fileURLToPath(new URL('./diff-mutanten-start.cjs', import.meta.url)).replaceAll('\\', '/')

/** Jeder im Vorlauf eingetragene Prozess hat eine Coverage-Datei `coverage-<pid>-…json` geschrieben (ein per Frist oder kill beendeter nicht). */
export function alleProzesseGeschrieben(ordner) {
  const liste = join(ordner, 'gestartet.txt')
  if (!existsSync(liste)) return true
  const geschrieben = new Set(readdirSync(ordner).map((n) => /^coverage-(\d+)-/.exec(n)?.[1]))
  return readFileSync(liste, 'utf8').split('\n').filter(Boolean).every((pid) => geschrieben.has(pid))
}

/** Fährt `befehl` einmal mit NODE_V8_COVERAGE; null bei rotem, abgelaufenem oder unvollständigem Lauf (dann kein Filter). Die Frist beendet den Prozessbaum. */
export async function fahreMitCoverage(befehl, cwd, urls, timeoutSek) {
  const ordner = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-'))
  const vorher = { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE, NODE_OPTIONS: process.env.NODE_OPTIONS }
  process.env.NODE_V8_COVERAGE = ordner
  process.env.NODE_OPTIONS = `${vorher.NODE_OPTIONS ?? ''} --require "${VORLAUF}"`.trim()
  try {
    const lauf = await laufTest(befehl, cwd, timeoutSek)
    return lauf.gruen && alleProzesseGeschrieben(ordner) ? auswertungAusOrdner(ordner, urls) : null
  } finally {
    for (const [name, wert] of Object.entries(vorher)) {
      if (wert === undefined) delete process.env[name]
      else process.env[name] = wert
    }
    rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

/** Mutantenliste ohne die Mutanten auf nie ausgeführten Zeilen: { liste, ungetestet }; Mutanten ohne `tests` bleiben unberührt. */
export async function ohneUngetestete(liste, cwd, abdeckung) {
  const { fahren, ungetestet, gedecktVon } = await coverageVorfilter(liste.filter((m) => m.tests), cwd, abdeckung)
  const bleibt = new Set(fahren)
  return { liste: liste.filter((m) => !m.tests || bleibt.has(m)), ungetestet, gedecktVon }
}

const urlVon = (cwd, datei) => pathToFileURL(realpathSync(resolve(cwd, datei))).href

/**
 * Teilt die fahrbaren Mutanten: { fahren, ungetestet (sortierte Einträge „Datei:Zeile“), gedecktVon (Einträge „Datei:Zeile <- Test“) }.
 * `gedecktVon` (Q9e): Zeilen, die der erste Test (Namenstest) nicht ausführt, ein späterer der Dateigruppe aber doch; der Eintrag nennt ihn.
 * `abdeckung(befehl, urls)` liefert Map url → Auswertung oder null; ein Mutant entfällt nur, wenn die Zeile in der Vereinigung seiner Tests
 * bekannt, aber nirgends ausgeführt ist.
 */
export async function coverageVorfilter(fahrbar, cwd, abdeckung = (befehl, urls) => fahreMitCoverage(befehl, cwd, urls, TIMEOUT_SEK)) {
  const urls = new Set(fahrbar.map((m) => urlVon(cwd, m.aenderungen[0].datei)))
  const jeTest = new Map()
  for (const m of fahrbar) for (const t of m.tests) if (!jeTest.has(t)) jeTest.set(t, await abdeckung(t, urls))

  const ungetestet = new Set()
  const gedecktVon = new Set()
  const fahren = fahrbar.filter((m) => {
    const { datei, zeile } = m.aenderungen[0]
    const karten = m.tests.map((t) => jeTest.get(t))
    const proDatei = karten.map((k) => k?.get(urlVon(cwd, datei)))
    if (karten.includes(null) || proDatei.includes(null)) return true
    const z = proDatei.reduce(vereine)
    if (!z || !z.bekannt.has(zeile) || z.ausgefuehrt.has(zeile)) {
      const deckt = z?.ausgefuehrt.has(zeile) ? m.tests.find((t) => jeTest.get(t).get(urlVon(cwd, datei))?.ausgefuehrt.has(zeile)) : null
      if (deckt && deckt !== m.tests[0]) gedecktVon.add(`${datei}:${zeile} <- ${deckt}`)
      return true
    }
    ungetestet.add(`${datei}:${zeile}`)
    return false
  })
  const nachZeile = (a, b) => a.slice(0, a.lastIndexOf(':')).localeCompare(b.slice(0, b.lastIndexOf(':'))) || Number(a.split(':').pop()) - Number(b.split(':').pop())
  return { fahren, ungetestet: [...ungetestet].sort(nachZeile), gedecktVon: [...gedecktVon].sort() }
}
