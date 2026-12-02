// Erhalt-Inventur für Umbau-Scheiben des Wissensbaums (Entwurf 02.12.2026, Abschnitt 7): jede K-Nummer, jede
// Lehre-Nummer und jeder Backtick-Pfad aus der Vorher-Datei steht nachher in Kern, Blatt oder Archiv.
// Aufruf: node tools/wissensbaum-erhalt.mjs --vorher <datei> <nachher-datei-oder-ordner>...
// Exit 0 = alles erhalten, 1 = etwas fehlt (je Fund eine Zeile „fehlt: …“) oder Vorher-Inventur leer, 2 = Aufruffehler.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const { findePfade } = createRequire(import.meta.url)('../.claude/hooks/anleitungs-pfade.js')

// „K47–K49“ steht für drei Nummern; ein Buchstabe hängt direkt an („K16b“).
const K_NUMMER = /(?<![\p{L}\d])K(\d+)([a-z]?)(?:[–-]K?(\d+))?(?![\p{L}\d])/gu
// „Lehre 29.11.2026“ ist ein Datum, keine Nummer.
const LEHRE = /(?<!\p{L})Lehre (\d+)(?!\d|\.\d)/gu
const BACKTICK = /`([^`\n]+)`/g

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

function mdDateien(ziel) {
  if (!statSync(ziel).isDirectory()) return [ziel]
  return readdirSync(ziel, { withFileTypes: true }).flatMap((e) => {
    const p = join(ziel, e.name)
    if (e.isDirectory()) return mdDateien(p)
    return e.name.endsWith('.md') ? [p] : []
  })
}

/** Was aus `vorher` in keinem Nachher-Text steht, als Zeilen „fehlt: …“, dazu die Zähler je Art. */
export function vergleiche(vorher, nachherTexte) {
  const alt = inventur(vorher)
  // Je Text einzeln: ein offener Backtick am Dateiende paart sich nicht mit dem der nächsten Datei.
  const neu = nachherTexte.map(inventur)
  const fehlt = []
  const zaehler = {}
  for (const art of ['k', 'lehre', 'pfade']) {
    const verloren = [...alt[art]].filter((x) => !neu.some((n) => n[art].has(x)))
    fehlt.push(...verloren.map((x) => `fehlt: ${x}`))
    zaehler[art] = `${alt[art].size - verloren.length}/${alt[art].size}`
  }
  return { fehlt, zaehler, gesamt: alt.k.size + alt.lehre.size + alt.pfade.size }
}

export function main(argv) {
  const i = argv.indexOf('--vorher')
  const vorherDatei = i >= 0 ? argv[i + 1] : undefined
  const ziele = argv.filter((_, j) => j !== i && j !== i + 1)
  if (!vorherDatei || ziele.length === 0) {
    console.error('Aufruf: node tools/wissensbaum-erhalt.mjs --vorher <datei> <nachher-datei-oder-ordner>...')
    return 2
  }
  const dateien = ziele.flatMap(mdDateien)
  const { fehlt, zaehler, gesamt } = vergleiche(readFileSync(vorherDatei, 'utf8'), dateien.map((d) => readFileSync(d, 'utf8')))
  for (const z of fehlt) console.log(z)
  console.log(`Erhalt: K ${zaehler.k}, Lehre ${zaehler.lehre}, Pfade ${zaehler.pfade} (${dateien.length} Nachher-Dateien)`)
  if (gesamt === 0) {
    console.error('Vorher-Inventur leer: falsche Datei?')
    return 1
  }
  return fehlt.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2))
