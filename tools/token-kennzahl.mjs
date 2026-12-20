// Messwerkzeug Ziel 0 Token-Effizienz (Daniel 20.12.2026): was jede Sitzung und jede Wachphase an Text einliest. Gibt JSON aus.
// (a) immer geladen: Bytes von CLAUDE.md und .claude/rules/*.md im Repo.
// (b) Lesestapel je Wachphase: .claude/dirigent/lage.md ganz + die ersten N Zeilen von .claude/dirigent/protokoll.md
//     + daniel-zum-abarbeiten/stand.md bis vor „## Als Nächstes“. Fehlende Dateien zählen 0 (die privaten liegen in der Cloud nicht vor).
// (c) per Git verwaltete .md über 5120 Byte, ohne Pfade mit „archiv“, „berichte/JJJJ-MM/“ und „listen/“: Zahl und Summe.
// Aufruf: node tools/token-kennzahl.mjs [--liste] [--zeilen N] [--wurzel <Ordner>]; --liste fügt die 25 größten aus (c) hinzu.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const GRENZE = 5120
export const PROTOKOLL_ZEILEN = 10
const AUSGENOMMEN = [/archiv/, /(^|\/)berichte\/\d{4}-\d{2}\//, /(^|\/)listen\//]

const bytesVon = (text) => Buffer.byteLength(text, 'utf8')
const lies = (pfad) => (existsSync(pfad) ? readFileSync(pfad, 'utf8') : '')

/** Bytes der immer geladenen Dateien: CLAUDE.md und .claude/rules/*.md (nur Ebene 1). */
export function immerGeladen(wurzel) {
  const dateien = []
  if (existsSync(join(wurzel, 'CLAUDE.md'))) dateien.push('CLAUDE.md')
  const regeln = join(wurzel, '.claude', 'rules')
  if (existsSync(regeln)) {
    for (const n of readdirSync(regeln).sort()) if (n.endsWith('.md')) dateien.push(`.claude/rules/${n}`)
  }
  const je = dateien.map((pfad) => ({ pfad, bytes: statSync(join(wurzel, pfad)).size }))
  return { bytes: je.reduce((s, d) => s + d.bytes, 0), dateien: je }
}

/** stand.md bis vor „## Als Nächstes“ (fehlt die Überschrift, die ganze Datei). */
export function standBisNaechstes(text) {
  const m = /^## Als Nächstes/mu.exec(text)
  return m ? text.slice(0, m.index) : text
}

/** Lesestapel je Wachphase in Bytes; `zeilen` = Zahl der gelesenen Protokollzeilen. */
export function lesestapel(wurzel, zeilen = PROTOKOLL_ZEILEN) {
  const lage = bytesVon(lies(join(wurzel, '.claude', 'dirigent', 'lage.md')))
  const protokoll = bytesVon(lies(join(wurzel, '.claude', 'dirigent', 'protokoll.md')).split('\n').slice(0, zeilen).join('\n'))
  const stand = bytesVon(standBisNaechstes(lies(join(wurzel, 'daniel-zum-abarbeiten', 'stand.md'))))
  return { zeilen, lage, protokoll, stand, summe: lage + protokoll + stand }
}

/** Große .md (> 5120 Byte) unter Git-Verwaltung, größte zuerst; Pfade mit archiv, berichte/JJJJ-MM/, listen/ zählen nicht. */
export function grosseMd(wurzel) {
  const roh = execFileSync('git', ['-C', wurzel, 'ls-files', '-z', '--', '*.md'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const gross = []
  for (const pfad of roh.split('\0')) {
    if (!pfad || AUSGENOMMEN.some((re) => re.test(pfad))) continue
    const voll = join(wurzel, pfad)
    if (!existsSync(voll)) continue
    const bytes = statSync(voll).size
    if (bytes > GRENZE) gross.push({ pfad, bytes })
  }
  return gross.sort((a, b) => b.bytes - a.bytes || (a.pfad < b.pfad ? -1 : 1))
}

export function kennzahl(wurzel, { liste = false, zeilen = PROTOKOLL_ZEILEN } = {}) {
  const gross = grosseMd(wurzel)
  const aus = { immerGeladen: immerGeladen(wurzel), lesestapel: lesestapel(wurzel, zeilen), grosseMd: { grenze: GRENZE, anzahl: gross.length, bytes: gross.reduce((s, d) => s + d.bytes, 0) } }
  if (liste) aus.grosseMd.groesste = gross.slice(0, 25)
  return aus
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv.slice(2)
  const wert = (name) => (arg.includes(name) ? arg[arg.indexOf(name) + 1] : undefined)
  const zeilen = wert('--zeilen') === undefined ? PROTOKOLL_ZEILEN : Number(wert('--zeilen'))
  if (!Number.isInteger(zeilen) || zeilen < 0) {
    console.error('✖ --zeilen braucht eine ganze Zahl ≥ 0.')
    process.exit(1)
  }
  const wurzel = wert('--wurzel') ?? join(dirname(fileURLToPath(import.meta.url)), '..')
  console.log(JSON.stringify(kennzahl(wurzel, { liste: arg.includes('--liste'), zeilen }), null, 2))
}
