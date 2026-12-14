// Wächter für den Wissensbaum (Entwurf 02.12.2026, Abschnitt 6.5): hält Kern, Blätter und Indizes klein und erreichbar.
// Rot (je Fund eine Zeile): Knoten über seiner Grenze, toter Pfad oder Link, Blatt ohne Verweis (Waise), Verweis oder
// Indexzeile ohne Auslöser („wann lesen“). Verweise des Kerns liest `verweise()` aus `wissensbaum-erhalt.mjs`, Pfade
// `pruefeDatei()` aus `.claude/hooks/anleitungs-pfade.js`; Grenzen stehen in `tools/wissensbaum/grenzen.json`.
// Knoten: Kerne = Schlüssel von `kerne`; unter `.claude/baum/` ist jede `INDEX.md` ein Index (Wurzel der Erreichbarkeit,
// die lädt später die Wurzel), jede andere `.md` ein Blatt; `archiv/` ist ausgenommen (keine Grenze, nie geladen).
// Eigene `erreichbar()` und `mdDateien()` statt `erreichbarkeit()` aus `wissensbaum-erhalt.mjs`: die kennt nur einen Kern, keine Indizes und kein `archiv/`.
// Aufruf: node tools/wissensbaum-pruefen.mjs   (Arbeitsordner = Repo-Wurzel)
// Exit 0 = grün, 1 = Fund, 2 = Aufruffehler (Grenzen unlesbar, Kern fehlt).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { BAUM, indexZiele, verweise } from './wissensbaum-erhalt.mjs'

// Die Indexregel (`indexZiele`) liegt in `wissensbaum-erhalt.mjs`: eine Regel, ein Ort; hier unter dem alten Namen weiter ausgeführt.
export { BAUM, indexZiele }

const { pruefeDatei } = createRequire(import.meta.url)('../.claude/hooks/anleitungs-pfade.js')

const HANDGRIFFE = '.claude/handgriffe'
const MD_LINK = /\]\(([^)\s#]+)(?:#[^)\s]*)?\)/g

const posix = (p) => p.split(sep).join('/')

function mdDateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    const p = join(ordner, e.name)
    if (e.isDirectory()) return e.name === 'archiv' ? [] : mdDateien(p)
    return e.name.endsWith('.md') ? [p] : []
  })
}

/** Zeichenzahl gegen Grenze; `name` erscheint im Fund. */
export function groesse(name, text, grenze) {
  return text.length > grenze ? [`${name}: ${text.length} Zeichen über Grenze ${grenze}`] : []
}

/** Markdown-Links `[x](pfad.md)` (relativ zur Datei) ohne Ziel; Web- und Ankerlinks zählen nicht. */
export function toteLinks(wurzel, datei, text) {
  const fehler = []
  for (const m of text.matchAll(MD_LINK)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(m[1])) continue
    if (!existsSync(resolve(wurzel, dirname(datei), m[1]))) fehler.push(`${datei}: Link ${m[1]} existiert nicht`)
  }
  return fehler
}

/** Waisen und fehlende Auslöser: Blatt erreichbar über „Blätter:“-Zeile eines Kerns oder Indexzeile. */
export function erreichbar(wurzel, kerne, indizes, blaetter) {
  const rel = (p) => posix(relative(wurzel, p))
  const fehler = []
  const ziele = new Set()
  for (const [datei, text] of kerne) {
    const v = verweise(text)
    fehler.push(...v.fehler.map((f) => `${datei}: ${f}`))
    for (const z of v.ziele) ziele.add(resolve(wurzel, z))
  }
  for (const [datei, text] of indizes) {
    const v = indexZiele(wurzel, datei, text)
    fehler.push(...v.fehler)
    for (const z of v.ziele) ziele.add(z)
  }
  const da = new Set(blaetter.map((b) => resolve(b)))
  for (const z of ziele) if (!da.has(z)) fehler.push(`Verweis ohne Blatt: ${rel(z)}`)
  for (const b of da) if (!ziele.has(b)) fehler.push(`Blatt ohne Verweis: ${rel(b)}`)
  return { fehler, verwiesen: [...da].filter((b) => ziele.has(b)).length, gesamt: da.size }
}

/** Markdown-Linkziele einer Datei, absolut aufgelöst; Web-Links zählen nicht. */
function linkZiele(wurzel, datei, text) {
  return [...text.matchAll(MD_LINK)].map((m) => m[1]).filter((z) => !/^[a-z][a-z0-9+.-]*:/i.test(z)).map((z) => resolve(wurzel, dirname(datei), z))
}

/**
 * Handgriff-Baum `.claude/handgriffe/` (14.12.2026): je Tätigkeit ein Ordner mit `INDEX.md`, Rezepte ≤ `grenzen.blatt`,
 * Indizes ≤ `grenzen.index`. Erreichbar heißt: der Haupt-Index verlinkt jeden Ordner-Index, der Ordner-Index jedes Rezept
 * seines Ordners. Fehlt der Ordner, gibt es nichts zu prüfen (Wegwerf-Wurzeln der Tests).
 */
export function pruefeHandgriffe(wurzel, grenzen) {
  const basis = join(wurzel, HANDGRIFFE)
  if (!existsSync(basis)) return { fehler: [], dateien: [], rezepte: 0 }
  const dateien = mdDateien(basis).map((p) => [posix(relative(wurzel, p)), readFileSync(p, 'utf8'), p])
  const fehler = []
  const ziele = new Map()
  for (const [datei, text, p] of dateien) {
    const istIndex = p.endsWith(`${sep}INDEX.md`)
    fehler.push(...groesse(`${istIndex ? 'Handgriff-Index' : 'Handgriff'} ${datei}`, text, istIndex ? grenzen.index : grenzen.blatt))
    if (istIndex) ziele.set(dirname(p), new Set(linkZiele(wurzel, datei, text)))
  }
  for (const [datei, , p] of dateien) {
    if (p === join(basis, 'INDEX.md')) continue
    const istIndex = p.endsWith(`${sep}INDEX.md`)
    const ordner = istIndex ? dirname(dirname(p)) : dirname(p)
    const index = ziele.get(ordner)
    if (!index) fehler.push(`${datei}: Ordner ohne INDEX.md`)
    else if (!index.has(resolve(p))) fehler.push(`${datei}: nicht im INDEX.md ${istIndex ? 'darüber' : 'des Ordners'} verlinkt`)
  }
  return { fehler, dateien: dateien.map(([d, t]) => [d, t]), rezepte: dateien.filter(([, , p]) => !p.endsWith(`${sep}INDEX.md`)).length }
}

/** Alle Prüfungen am Baum unter `wurzel`; liefert Funde und Zähler für die Schlusszeile. */
export function pruefeBaum(wurzel, grenzen) {
  const kerne = Object.entries(grenzen.kerne).map(([datei, grenze]) => [datei, readFileSync(join(wurzel, datei), 'utf8'), grenze])
  const dateien = mdDateien(join(wurzel, BAUM))
  const istIndex = (p) => p.endsWith(`${sep}INDEX.md`)
  const indizes = dateien.filter(istIndex).map((p) => [posix(relative(wurzel, p)), readFileSync(p, 'utf8')])
  const blattPfade = dateien.filter((p) => !istIndex(p))
  const blaetter = blattPfade.map((p) => [posix(relative(wurzel, p)), readFileSync(p, 'utf8')])
  const fehler = []
  for (const [datei, text, grenze] of kerne) fehler.push(...groesse(`Kern ${datei}`, text, grenze))
  for (const [datei, text] of blaetter) fehler.push(...groesse(`Blatt ${datei}`, text, grenzen.blatt))
  for (const [datei, text] of indizes) fehler.push(...groesse(`Index ${datei}`, text, grenzen.index))
  const griffe = pruefeHandgriffe(wurzel, grenzen)
  fehler.push(...griffe.fehler)
  for (const [datei, text] of [...kerne, ...blaetter, ...indizes, ...griffe.dateien]) fehler.push(...pruefeDatei(wurzel, datei), ...toteLinks(wurzel, datei, text))
  const weg = erreichbar(wurzel, kerne, indizes, blattPfade)
  fehler.push(...weg.fehler)
  const laengstes = blaetter.reduce((m, [, t]) => Math.max(m, t.length), 0)
  const handgriffe = griffe.dateien.length ? `; Handgriffe ${griffe.rezepte}` : ''
  const zaehler = `Kerne ${kerne.map(([d, t, g]) => `${d.split('/').pop()} ${t.length}/${g}`).join(', ')}; Blätter ${blaetter.length} (längstes ${laengstes}/${grenzen.blatt}); Indizes ${indizes.length}; verwiesen ${weg.verwiesen}/${weg.gesamt}${handgriffe}`
  return { fehler, zaehler }
}

export function main(wurzel = process.cwd()) {
  let ergebnis
  try {
    ergebnis = pruefeBaum(wurzel, JSON.parse(readFileSync(join(wurzel, 'tools/wissensbaum/grenzen.json'), 'utf8')))
  } catch (e) {
    console.error(`wissensbaum-pruefen: ${e.message}`)
    return 2
  }
  for (const f of ergebnis.fehler) console.log(f)
  console.log(`Wissensbaum: ${ergebnis.zaehler}; ${ergebnis.fehler.length} Funde`)
  return ergebnis.fehler.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main()
