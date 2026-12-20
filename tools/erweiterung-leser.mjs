#!/usr/bin/env node
/**
 * Leser einer Datei unter extension/ (N-834, 20.12.2026): Wer ein Modul aus `melder.js` oder `amazon.js` herauslöst, musste bisher über zwölf
 * Test- und Ladedateien erst durch rote Tests finden (PR 7527, 7535, Bericht N-821). Für TypeScript gibt es `modul-umzug-anker.mjs`, für
 * extension/*.js nichts. Dies hier listet VOR dem Umzug alle Stellen mit Datei:Zeile, die die Datei kennen:
 *
 *   node tools/erweiterung-leser.mjs extension/melder.js [--json] [--wurzel <ordner>]
 *
 * Arten: Manifest (content_scripts), tsconfig (steht die Datei nicht darin, die Liste `include` als Ort für ein neues Modul), eslint (Einträge
 * je Datei), Ladeliste (`nur`-Liste, `skripteBis(…)`, Dateiliste in Tests), Quelltext gelesen (readFileSync, lies(…), kopiere(…) auf die Datei),
 * Mutationsliste (`datei` mit den Ankerzeilen), Workflow, Verweis (sonstige Nennung als Zeichenkette). Gesucht wird in extension/, tools/,
 * pipeline/, .github/workflows/ und package.json: die Datei als ganze Zeichenkette (`'melder.js'`, `'extension/melder.js'`, Glob mit Ordnervorsatz),
 * als Muster `melder\.js` und der Name ohne Endung in einer Liste (`'melder', 'amazon'`, Art „Stamm“). Nichts wird geändert; Exit 0, 2 bei
 * falschem Aufruf. Gesucht wird nur der Name: ein Leser, der die Datei über Manifest-Reihenfolge lädt (`skripteBis` ohne Nennung), steht über
 * die Manifest-Zeile da. Test: tools/erweiterung-leser.test.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SUCH_ORDNER = ['extension', 'tools', 'pipeline', '.github/workflows']
const SUCH_DATEIEN = ['package.json']
const ENDUNGEN = /\.(?:c?m?js|ts|mts|json|ya?ml)$/
const AUSLASSEN = new Set(['node_modules', '.git', 'dist'])
const ART_REIHE = ['Manifest', 'tsconfig', 'eslint', 'Ladeliste', 'Quelltext gelesen', 'Mutationsliste', 'Workflow', 'Verweis', 'Stamm']

/** Alle durchsuchbaren Dateien unter `wurzel` (relative Pfade mit `/`, sortiert). */
export function sucheDateien(wurzel) {
  const aus = []
  const geh = (rel) => {
    const abs = join(wurzel, rel)
    if (!existsSync(abs)) return
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (AUSLASSEN.has(e.name)) continue
      const r = `${rel}/${e.name}`
      if (e.isDirectory()) geh(r)
      else if (ENDUNGEN.test(e.name) && statSync(join(wurzel, r)).size < 2_000_000) aus.push(r)
    }
  }
  for (const o of SUCH_ORDNER) geh(o)
  for (const d of SUCH_DATEIEN) if (existsSync(join(wurzel, d))) aus.push(d)
  return aus.sort()
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Die Such-Muster zu `extension/<name>.js`: ganze Zeichenkette, Regex-Schreibweise, Name ohne Endung. */
export function muster(rel) {
  const name = basename(rel)
  const stamm = name.replace(/\.[^.]+$/, '')
  return {
    name,
    stamm,
    ganz: new RegExp(`(['"\`])(?:[^'"\`\\n]*/)?${escRe(name)}\\1`),
    regex: new RegExp(escRe(name).replace(/\\\./g, '\\\\\\.')),
    bloss: new RegExp(`(?:^|[\\s=:'"])extension/${escRe(name)}(?![\\w.-])`), // Workflow-Dateien nennen den Pfad ohne Anführungszeichen
    stammListe: new RegExp(`(['"\`])${escRe(stamm)}\\1`),
  }
}

const istTest = (pfad) => /(?:\.test\.|\/test-|test-lader|test-.*welt)/.test(pfad)
const LIEST = /readFileSync|readFile\(|\blies\(|\bkopiere\(|\bleseDatei\(|\bholeText\(/
const LISTE = /\bnur\s*:|skripteBis\(|\bBASIS\b|\bDATEIEN\b|\bSKRIPTE\b|\bLADE/

/** Die Art einer Fundzeile; `pfad` ist relativ zur Wurzel. */
export function artDerZeile(pfad, zeile, stammTreffer) {
  if (pfad === 'extension/manifest.json') return 'Manifest'
  if (/(?:^|\/)tsconfig[^/]*\.json$/.test(pfad)) return 'tsconfig'
  if (/(?:^|\/)eslint\.config\.[cm]?js$/.test(pfad)) return 'eslint'
  if (pfad.startsWith('tools/mutationen/') && pfad.endsWith('.json')) return 'Mutationsliste'
  if (pfad.startsWith('.github/workflows/')) return 'Workflow'
  if (stammTreffer) return 'Stamm'
  if (LISTE.test(zeile)) return 'Ladeliste'
  if (LIEST.test(zeile)) return 'Quelltext gelesen'
  if (istTest(pfad) && /['"`],\s*['"`]/.test(zeile)) return 'Ladeliste'
  return 'Verweis'
}

/** Die Ankerzeilen (`"zeile": n`) der Mutanten, deren `datei` in Zeile `i` steht (gleiche Zeile oder die nächsten bis zum nächsten `datei`). */
function ankerNach(zeilen, i) {
  const zahlen = []
  for (let k = i; k < Math.min(zeilen.length, i + 8); k++) {
    if (k > i && /"datei"\s*:/.test(zeilen[k])) break
    const m = zeilen[k].match(/"zeile"\s*:\s*(\d+)/)
    if (m) zahlen.push(Number(m[1]))
  }
  return zahlen
}

/** Fund einer Zeile oder null. */
function fund(m, pfad, zeilen, i) {
  const z = zeilen[i]
  // Kommentarzeile: nennt die Datei, liest sie nicht; nur in eslint.config gilt sie (dort steht über jedem `with (welt)`-Eintrag „Die Namen aus `<datei>`“)
  if (/^\s*(?:\*|\/\/|\/\*)/.test(z) && !pfad.endsWith('.json') && !/eslint\.config\./.test(pfad)) return null
  const ganz = m.ganz.test(z) || m.regex.test(z) || (pfad.startsWith('.github/') && m.bloss.test(z))
  const stamm = !ganz && m.stammListe.test(z) && /['"`],\s*['"`]/.test(z)
  if (!ganz && !stamm) return null
  const art = artDerZeile(pfad, z, stamm)
  const f = { art, datei: pfad, zeile: i + 1, text: z.trim().slice(0, 140) }
  if (art === 'Mutationsliste') f.anker = ankerNach(zeilen, i)
  return f
}

/** Steht die Datei nicht in extension/tsconfig.json, der Ort für ein neues Modul: die `include`-Liste. */
function tsconfigHinweis(wurzel, funde) {
  const pfad = 'extension/tsconfig.json'
  if (funde.some((f) => f.datei === pfad) || !existsSync(join(wurzel, pfad))) return []
  const zeilen = readFileSync(join(wurzel, pfad), 'utf8').split('\n')
  const i = zeilen.findIndex((z) => /"include"\s*:/.test(z))
  if (i < 0) return []
  return [{ art: 'tsconfig', datei: pfad, zeile: i + 1, text: 'Datei steht nicht darin; ein neues Modul gehört nach eigener Messung (0 Fehler) in diese Liste', hinweis: true }]
}

/** Alle Leser von `extension/<datei>` unter `wurzel`, sortiert nach Art, Datei, Zeile. */
export function findeLeser(wurzel, rel) {
  const m = muster(rel)
  const selbst = rel.replace(/\\/g, '/')
  const funde = []
  for (const pfad of sucheDateien(wurzel)) {
    if (pfad === selbst) continue
    const text = readFileSync(join(wurzel, pfad), 'utf8')
    if (!text.includes(m.name) && !text.includes(m.stamm)) continue
    const zeilen = text.split('\n')
    for (let i = 0; i < zeilen.length; i++) {
      const f = fund(m, pfad, zeilen, i)
      if (f) funde.push(f)
    }
  }
  funde.push(...tsconfigHinweis(wurzel, funde))
  const rang = (a) => ART_REIHE.indexOf(a)
  return funde.sort((a, b) => rang(a.art) - rang(b.art) || (a.datei < b.datei ? -1 : a.datei > b.datei ? 1 : 0) || a.zeile - b.zeile)
}

/** Die Funde je Art und Datei zusammengefasst (Zeilen aufsteigend, Text der ersten Zeile, alle Ankerzeilen); die Reihenfolge bleibt die der Funde. */
export function jeDatei(funde) {
  const karte = new Map()
  for (const f of funde) {
    const k = `${f.art}\u0000${f.datei}`
    const g = karte.get(k) ?? { art: f.art, datei: f.datei, zeilen: [], text: f.text, anker: [] }
    g.zeilen.push(f.zeile)
    g.anker.push(...(f.anker ?? []))
    karte.set(k, g)
  }
  return [...karte.values()]
}

/** Text für die Ausgabe: je Art ein Block, je Fund `Datei:Zeile  Text`. */
export function ausgabe(rel, funde) {
  const dateien = new Set(funde.map((f) => f.datei))
  const aus = [`Leser von ${rel}: ${funde.length} Stellen in ${dateien.size} Dateien`]
  let art = ''
  for (const g of jeDatei(funde)) {
    if (g.art !== art) aus.push('', `[${g.art}]`)
    art = g.art
    const zeilen = g.zeilen.length > 6 ? `${g.zeilen.slice(0, 6).join(',')},… (${g.zeilen.length})` : g.zeilen.join(',')
    const anker = g.anker.length ? `  (Anker ${g.anker.join(', ')})` : ''
    aus.push(`  ${g.datei}:${zeilen}  ${g.text}${anker}`)
  }
  aus.push('', 'Nach dem Umzug jede genannte Datei prüfen: neues Modul in Manifest, tsconfig und eslint eintragen, Ladelisten und Quelltext-Leser um das Modul ergänzen, Mutationsanker nachziehen (node tools/mutationsanker.mjs --ankern <datei>).')
  return aus.join('\n')
}

function main(argv) {
  const args = argv.slice(2)
  const json = args.includes('--json')
  const wi = args.indexOf('--wurzel')
  const wurzel = wi >= 0 ? resolve(args[wi + 1] ?? '.') : resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const ziel = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--wurzel')[0]
  if (!ziel || !/^extension\/[^/]+\.[cm]?js$/.test(relative(wurzel, resolve(wurzel, ziel)).replace(/\\/g, '/'))) {
    console.error('Aufruf: node tools/erweiterung-leser.mjs extension/<datei>.js [--json] [--wurzel <ordner>]')
    return 2
  }
  const rel = relative(wurzel, resolve(wurzel, ziel)).replace(/\\/g, '/')
  if (!existsSync(join(wurzel, rel))) {
    console.error(`${rel}: Datei fehlt unter ${wurzel}`)
    return 2
  }
  const funde = findeLeser(wurzel, rel)
  console.log(json ? JSON.stringify({ datei: rel, funde }, null, 2) : ausgabe(rel, funde))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv)
