// Erhalt-Prüfung für Umbau-Scheiben des Wissensbaums (Entwurf 02.12.2026, Abschnitt 7): jeder Satz der Vorher-Datei
// steht wörtlich in Kern oder einem Blatt (oder in der Ausnahmeliste mit Grund), jedes Blatt ist vom Kern aus verwiesen
// (Zeile „Blätter: B name (Auslöser), …“), jeder Verweis trifft eine Datei. Dazu die Inventur aus K-Nummern,
// Lehre-Nummern und Backtick-Pfaden, die auch Kurzsätze unter der Satzgrenze abdeckt.
// Aufruf: node tools/wissensbaum-erhalt.mjs --vorher <datei> [--vorher <datei> …] --kern <datei> [--baum <ordner>] [--ausnahmen <json>]
// Mehrere --vorher (Regeldateien, CLAUDE.md) werden zusammengelegt; ohne --baum entfällt die Prüfung der Blätter.
// Kürzel-Ordner im Kern („`.claude/baum/bauen/` (B)“) gelten relativ zum Arbeitsordner.
// Eine `INDEX.md` unter dem Baum ist ein Index (Regel von `wissensbaum-pruefen.mjs`): kein Blatt, ihre Zeilen verweisen.
// Exit 0 = alles erhalten und erreichbar, 1 = Fund (je Fund eine Zeile) oder Vorher-Datei ohne Sätze, 2 = Aufruffehler.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const { findePfade } = createRequire(import.meta.url)('../.claude/hooks/anleitungs-pfade.js')

// „K47–K49“ steht für drei Nummern; ein Buchstabe hängt direkt an („K16b“).
const K_NUMMER = /(?<![\p{L}\d])K(\d+)([a-z]?)(?:[–-]K?(\d+))?(?![\p{L}\d])/gu
// „Lehre 29.11.2026“ ist ein Datum, keine Nummer.
const LEHRE = /(?<!\p{L})Lehre (\d+)(?!\d|\.\d)/gu
const BACKTICK = /`([^`\n]+)`/g
// Kürzere Satzstücke (Überschriften, „- Aufgabe …“) deckt nur die Inventur; Grenze wie im Abgleich des Prüfers (PR 5721).
export const SATZ_MINDEST = 30

/** Inventur eines Texts: K-Nummern (Spannen aufgelöst), Lehre-Nummern, Repo-Pfade in Backticks. */
export function inventur(text) {
  const k = new Set()
  for (const m of text.matchAll(K_NUMMER)) {
    const bis = m[3] ? Number(m[3]) : Number(m[1])
    for (let n = Number(m[1]); n <= bis; n++) k.add(`K${n}${n === Number(m[1]) ? m[2] : ''}`)
  }
  const lehre = new Set([...text.matchAll(LEHRE)].map((m) => `Lehre ${m[1]}`))
  const pfade = new Set([...text.matchAll(BACKTICK)].flatMap((m) => findePfade(m[1])))
  return { k, lehre, pfade }
}

/** Fett-Marken und Leerraum vereinheitlichen, damit Zeilenumbruch und Hervorhebung den Abgleich nicht stören. */
export function normalisiere(text) {
  return text.split('\n').join(' ').split('**').join('').split(/ +/).join(' ')
}

/** Sätze der Vorher-Datei (Zeilen, getrennt nach „. “, „; “, „: “), dazu die Zahl der zu kurzen Stücke. */
export function saetze(text) {
  const liste = []
  let kurz = 0
  for (const zeile of text.split('\n')) {
    for (const stueck of zeile.split(/(?<=[.;:]) /)) {
      const satz = normalisiere(stueck).trim()
      if (satz.length >= SATZ_MINDEST) liste.push(satz)
      else if (satz) kurz++
    }
  }
  return { liste, kurz }
}

function satzAbgleich(vorher, nachherTexte, ausnahmen) {
  // Je Datei einzeln: ein Satz, dessen Hälften in zwei Dateien stehen, gilt nicht als erhalten.
  const neu = nachherTexte.map(normalisiere)
  const { liste, kurz } = saetze(vorher)
  const erlaubt = new Map(ausnahmen.map((a) => [normalisiere(a.satz).trim(), a.grund]))
  const fehlt = []
  let erhalten = 0
  for (const satz of liste) {
    if (neu.some((n) => n.includes(satz))) erhalten++
    else if (!erlaubt.get(satz)?.trim()) fehlt.push(`fehlt Satz: ${satz}`)
  }
  for (const [satz, grund] of erlaubt) {
    if (!grund?.trim()) fehlt.push(`Ausnahme ohne Grund: ${satz}`)
    if (!liste.includes(satz) || neu.some((n) => n.includes(satz))) fehlt.push(`Ausnahme greift nicht: ${satz}`)
  }
  return { fehlt, zaehler: `${erhalten}/${liste.length}`, kurz, gesamt: liste.length }
}

/** Was aus `vorher` in keinem Nachher-Text steht, als Zeilen „fehlt …“, dazu die Zähler je Art. */
export function vergleiche(vorher, nachherTexte, ausnahmen = []) {
  const alt = inventur(vorher)
  // Je Text einzeln: ein offener Backtick am Dateiende paart sich nicht mit dem der nächsten Datei.
  const neu = nachherTexte.map(inventur)
  const satz = satzAbgleich(vorher, nachherTexte, ausnahmen)
  const fehlt = [...satz.fehlt]
  const zaehler = { saetze: satz.zaehler, kurz: satz.kurz }
  for (const art of ['k', 'lehre', 'pfade']) {
    const verloren = [...alt[art]].filter((x) => !neu.some((n) => n[art].has(x)))
    fehlt.push(...verloren.map((x) => `fehlt: ${x}`))
    zaehler[art] = `${alt[art].size - verloren.length}/${alt[art].size}`
  }
  return { fehlt, zaehler, gesamt: satz.gesamt }
}

export const BAUM = '.claude/baum'
const INDEX_PFAD = /`([^`\n]+\.md)`|\]\(([^)\s#]+\.md)(?:#[^)\s]*)?\)/g

/** Blätter, die ein Index nennt (Backtick-Pfad ab Wurzel oder Markdown-Link relativ) unter `.claude/baum/`; Fachnachschlag außerhalb zählt nicht als Ziel. Gleiche Regel für `wissensbaum-pruefen.mjs`. */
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

const VERWEIS = /([A-Z]) ([a-z0-9-]+)(?: \(([^()]*)\))?(, |\.$)/y

/** Blattverweise des Kerns: Zeilen „Blätter:“/„Blatt: B name (Auslöser), T name (Auslöser).“, Kürzel aus „`ordner/` (B)“. */
export function verweise(kern) {
  const kuerzel = new Map([...kern.matchAll(/`([^`\n]+\/)` \(([A-Z])\)/g)].map((m) => [m[2], m[1]]))
  const ziele = []
  const fehler = []
  for (const zeile of kern.split('\n')) {
    const kopf = /^(?:Blätter|Blatt): /.exec(zeile)
    if (!kopf) continue
    VERWEIS.lastIndex = kopf[0].length
    let m
    while (VERWEIS.lastIndex < zeile.length && (m = VERWEIS.exec(zeile))) {
      if (!kuerzel.has(m[1])) fehler.push(`Verweis mit unbekanntem Kürzel: ${m[1]} ${m[2]}`)
      else ziele.push(`${kuerzel.get(m[1])}${m[2]}.md`)
      if (!m[3]?.trim()) fehler.push(`Verweis ohne Auslöser: ${m[1]} ${m[2]}`)
    }
    if (!m) fehler.push(`Verweiszeile nicht lesbar: ${zeile}`)
  }
  return { ziele, fehler }
}

/**
 * Jedes Blatt verwiesen, jeder Verweis trifft ein Blatt; Pfade absolut, Verweise relativ zu `wurzel`.
 * `indizes` = [[Pfad relativ zu `wurzel`, Text]]: wie in `wissensbaum-pruefen.mjs` ist ein Index eine eigene Wurzel der
 * Erreichbarkeit (kein Blatt, keine Kette zum Kern nötig); was er nennt, gilt als verwiesen.
 */
export function erreichbarkeit(kern, blaetter, wurzel, indizes = []) {
  const { ziele, fehler } = verweise(kern)
  const verwiesen = new Set(ziele.map((z) => resolve(wurzel, z)))
  for (const [datei, text] of indizes) {
    const v = indexZiele(wurzel, datei, text)
    fehler.push(...v.fehler)
    for (const z of v.ziele) verwiesen.add(z)
  }
  const da = new Set(blaetter.map((b) => resolve(b)))
  const rel = (p) => relative(wurzel, p).split(sep).join('/')
  for (const z of verwiesen) if (!da.has(z)) fehler.push(`Verweis ohne Blatt: ${rel(z)}`)
  for (const b of da) if (!verwiesen.has(b)) fehler.push(`Blatt ohne Verweis: ${rel(b)}`)
  return { fehler, zaehler: `${[...da].filter((b) => verwiesen.has(b)).length}/${da.size}` }
}

function mdDateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    const p = join(ordner, e.name)
    if (e.isDirectory()) return mdDateien(p)
    return e.name.endsWith('.md') ? [p] : []
  })
}

/** Alle Werte einer Option, die mehrfach stehen darf (`--vorher a --vorher b`). */
function argumente(argv, name) {
  return argv.flatMap((a, i) => (a === name && argv[i + 1] !== undefined ? [argv[i + 1]] : []))
}

function argument(argv, name) {
  return argumente(argv, name)[0]
}

export function main(argv, wurzel = process.cwd()) {
  const vorherDateien = argumente(argv, '--vorher')
  const [kernDatei, baum] = ['--kern', '--baum'].map((n) => argument(argv, n))
  if (!vorherDateien.length || !kernDatei) {
    console.error(
      'Aufruf: node tools/wissensbaum-erhalt.mjs --vorher <datei> [--vorher <datei> …] --kern <datei> [--baum <ordner>] [--ausnahmen <json>]',
    )
    return 2
  }
  const ausnahmenDatei = argument(argv, '--ausnahmen')
  const ausnahmen = ausnahmenDatei ? JSON.parse(readFileSync(ausnahmenDatei, 'utf8')) : []
  // Ohne --baum (Wurzel-Scheibe: Regeldateien und CLAUDE.md → eine Datei) gibt es keine Blätter und nichts zu verweisen.
  const dateien = baum ? mdDateien(baum) : []
  const istIndex = (p) => p.endsWith(`${sep}INDEX.md`)
  const blaetter = dateien.filter((p) => !istIndex(p))
  const indizes = dateien.filter(istIndex).map((p) => [relative(wurzel, p).split(sep).join('/'), readFileSync(p, 'utf8')])
  const kern = readFileSync(kernDatei, 'utf8')
  const texte = [kern, ...blaetter.map((d) => readFileSync(d, 'utf8'))]
  const vorher = vorherDateien.map((d) => readFileSync(d, 'utf8')).join('\n')
  const { fehlt, zaehler, gesamt } = vergleiche(vorher, texte, ausnahmen)
  const weg = baum ? erreichbarkeit(kern, blaetter, wurzel, indizes) : { fehler: [], zaehler: '0/0' }
  for (const z of [...fehlt, ...weg.fehler]) console.log(z)
  console.log(
    `Erhalt: Sätze ${zaehler.saetze} (${ausnahmen.length} Ausnahmen, ${zaehler.kurz} kurz), K ${zaehler.k}, Lehre ${zaehler.lehre}, ` +
      `Pfade ${zaehler.pfade}; Blätter ${weg.zaehler} verwiesen; Kern ${kern.length} Zeichen`,
  )
  if (gesamt === 0) {
    console.error('Vorher-Datei ohne Sätze: falsche Datei?')
    return 1
  }
  return fehlt.length || weg.fehler.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2))
