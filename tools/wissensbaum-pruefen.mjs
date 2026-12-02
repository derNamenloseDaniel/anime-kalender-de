// Wächter für den Wissensbaum (Entwurf 02.12.2026, Abschnitt 6.5): hält Kern, Blätter und Indizes klein und erreichbar.
// Rot (je Fund eine Zeile): Knoten über seiner Grenze, toter Pfad oder Link, Blatt ohne Verweis (Waise), Verweis oder
// Indexzeile ohne Auslöser („wann lesen“). Verweise des Kerns liest `verweise()` aus `wissensbaum-erhalt.mjs`, Pfade
// `pruefeDatei()` aus `.claude/hooks/anleitungs-pfade.js`; Grenzen stehen in `tools/wissensbaum/grenzen.json`.
// Knoten: Kerne = Schlüssel von `kerne`; unter `.claude/baum/` ist jede `INDEX.md` ein Index (Wurzel der Erreichbarkeit,
// die lädt später die Wurzel), jede andere `.md` ein Blatt; `archiv/` ist ausgenommen (keine Grenze, nie geladen).
// Aufruf: node tools/wissensbaum-pruefen.mjs [--grenzen <json>]   (Arbeitsordner = Repo-Wurzel)
// Exit 0 = grün, 1 = Fund, 2 = Aufruffehler (Grenzen unlesbar, Kern fehlt).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { verweise } from './wissensbaum-erhalt.mjs'

const { pruefeDatei } = createRequire(import.meta.url)('../.claude/hooks/anleitungs-pfade.js')

export const BAUM = '.claude/baum'
const MD_LINK = /\]\(([^)\s#]+)(?:#[^)\s]*)?\)/g
const INDEX_PFAD = /`([^`\n]+\.md)`|\]\(([^)\s#]+\.md)(?:#[^)\s]*)?\)/g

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

/** Blätter, die ein Index nennt (Backtick-Pfad ab Wurzel oder Markdown-Link relativ) unter `.claude/baum/`; Fachnachschlag außerhalb zählt nicht als Ziel. */
export function indexZiele(wurzel, indexDatei, text) {
  const ziele = []
  const fehler = []
  const baum = resolve(wurzel, BAUM) + sep
  for (const zeile of text.split('\n')) {
    for (const m of zeile.matchAll(INDEX_PFAD)) {
      const ziel = m[1] ? resolve(wurzel, m[1]) : resolve(wurzel, dirname(indexDatei), m[2])
      const rest = zeile.replace(INDEX_PFAD, '').replace(/^[\s\-*:–—|]+|[\s\-*:–—|]+$/g, '')
      if (!rest) fehler.push(`${indexDatei}: Indexzeile ohne Auslöser: ${m[1] ?? m[2]}`)
      if (ziel.startsWith(baum)) ziele.push(ziel)
    }
  }
  return { ziele, fehler }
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

/** Alle Prüfungen am Baum unter `wurzel`; liefert Funde und Zähler für die Schlusszeile. */
export function pruefeBaum(wurzel, grenzen) {
  const kerne = Object.entries(grenzen.kerne).map(([datei, grenze]) => [datei, readFileSync(join(wurzel, datei), 'utf8'), grenze])
  const dateien = existsSync(join(wurzel, BAUM)) ? mdDateien(join(wurzel, BAUM)) : []
  const istIndex = (p) => p.endsWith(`${sep}INDEX.md`)
  const indizes = dateien.filter(istIndex).map((p) => [posix(relative(wurzel, p)), readFileSync(p, 'utf8')])
  const blattPfade = dateien.filter((p) => !istIndex(p))
  const blaetter = blattPfade.map((p) => [posix(relative(wurzel, p)), readFileSync(p, 'utf8')])
  const fehler = []
  for (const [datei, text, grenze] of kerne) fehler.push(...groesse(`Kern ${datei}`, text, grenze))
  for (const [datei, text] of blaetter) fehler.push(...groesse(`Blatt ${datei}`, text, grenzen.blatt))
  for (const [datei, text] of indizes) fehler.push(...groesse(`Index ${datei}`, text, grenzen.index))
  for (const [datei, text] of [...kerne, ...blaetter, ...indizes]) fehler.push(...pruefeDatei(wurzel, datei), ...toteLinks(wurzel, datei, text))
  const weg = erreichbar(wurzel, kerne, indizes, blattPfade)
  fehler.push(...weg.fehler)
  const laengstes = blaetter.reduce((m, [, t]) => Math.max(m, t.length), 0)
  const zaehler = `Kerne ${kerne.map(([d, t, g]) => `${d.split('/').pop()} ${t.length}/${g}`).join(', ')}; Blätter ${blaetter.length} (längstes ${laengstes}/${grenzen.blatt}); Indizes ${indizes.length}; verwiesen ${weg.verwiesen}/${weg.gesamt}`
  return { fehler, zaehler }
}

export function main(argv, wurzel = process.cwd()) {
  const i = argv.indexOf('--grenzen')
  const datei = i >= 0 ? argv[i + 1] : join(wurzel, 'tools/wissensbaum/grenzen.json')
  let ergebnis
  try {
    ergebnis = pruefeBaum(wurzel, JSON.parse(readFileSync(datei, 'utf8')))
  } catch (e) {
    console.error(`wissensbaum-pruefen: ${e.message}`)
    return 2
  }
  for (const f of ergebnis.fehler) console.log(f)
  console.log(`Wissensbaum: ${ergebnis.zaehler}; ${ergebnis.fehler.length} Funde`)
  return ergebnis.fehler.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2))
