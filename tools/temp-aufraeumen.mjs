/**
 * Räumt das System-Temp auf (N-767, 19.12.2026): löscht nur Ordner, die älter als 24 h sind UND deren Name mit einem Präfix beginnt, das ein mkdtemp-Aufruf dieses Repos nutzt
 * (Präfixe aus tools/temp-muster.mjs; fremde Ordner bleiben, ebenso Dateien und Ordner ohne Repo-Präfix). Standard ist der Trockenlauf; `--loeschen` löscht wirklich.
 * Ausgabe: Zählung je Präfix (Treffer, davon alt genug). Anlass: 27.420 Einträge im Temp von Daniels Rechner.
 * Aufruf: node tools/temp-aufraeumen.mjs [--loeschen] [--temp <ordner>] [--stunden <n>]. Test: tools/temp-aufraeumen.test.mjs.
 */
import { lstatSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { LAUF_PRAEFIX } from './temp-lauf.mjs'
import { repoPraefixe } from './temp-muster.mjs'

export const MIN_STUNDEN = 24

/** Längstes passendes Präfix zu einem Ordnernamen oder null (Namen wie `kennung-AbC123`; längstes gewinnt, damit `a2y-` und `a2y-abruf-` getrennt zählen). */
export function praefixZu(name, praefixe) {
  let beste = null
  for (const p of praefixe) if (name.startsWith(p) && (beste === null || p.length > beste.length)) beste = p
  return beste
}

/**
 * Plan: je Präfix `{ treffer, alt }` und die Liste der zu löschenden Ordner. `jetzt` in ms; nur echte Ordner (keine Links, keine Dateien) mit mtime vor `jetzt - stunden`.
 * Der Rest des Namens hinter dem Präfix muss genau sechs Zeichen lang sein (so benennt mkdtemp), damit „kennung-fremd-x“ eines anderen Programms nicht mitgeht.
 */
export function plane(tempOrdner, praefixe, jetzt = Date.now(), stunden = MIN_STUNDEN) {
  const grenze = jetzt - stunden * 3600_000
  const je = new Map()
  const loeschen = []
  for (const name of readdirSync(tempOrdner)) {
    const p = praefixZu(name, praefixe)
    if (p === null || name.length !== p.length + 6) continue
    let st
    try {
      st = lstatSync(join(tempOrdner, name))
    } catch {
      continue
    }
    if (!st.isDirectory()) continue
    const z = je.get(p) ?? { treffer: 0, alt: 0 }
    z.treffer++
    if (st.mtimeMs < grenze) {
      z.alt++
      loeschen.push(name)
    }
    je.set(p, z)
  }
  return { je, loeschen }
}

/** Werkzeug-Lauf; liefert den Exit-Code. `optionen`: `temp`, `wurzel`, `jetzt`, `ausgabe`. */
export function main(argv, optionen = {}) {
  const wert = (flag) => argv[argv.indexOf(flag) + 1]
  const temp = optionen.temp ?? (argv.includes('--temp') ? wert('--temp') : tmpdir())
  const wurzel = optionen.wurzel ?? fileURLToPath(new URL('../', import.meta.url))
  const stunden = argv.includes('--stunden') ? Number(wert('--stunden')) : MIN_STUNDEN
  const ausgabe = optionen.ausgabe ?? console.log
  const scharf = argv.includes('--loeschen')
  if (!Number.isFinite(stunden) || stunden < 0) {
    console.error('temp-aufraeumen: --stunden braucht eine Zahl ab 0.')
    return 1
  }
  const { je, loeschen } = plane(temp, [...repoPraefixe(wurzel), LAUF_PRAEFIX], optionen.jetzt ?? Date.now(), stunden)
  for (const [p, z] of [...je].sort(([a], [b]) => (a < b ? -1 : 1))) ausgabe(`${p.padEnd(40)} ${String(z.treffer).padStart(6)} Treffer, ${String(z.alt).padStart(6)} älter als ${stunden} h`)
  let weg = 0
  if (scharf) for (const name of loeschen) {
    try {
      rmSync(join(temp, name), { recursive: true, force: true })
      weg++
    } catch {
      // Gesperrt oder verschwunden: beim nächsten Lauf wieder.
    }
  }
  ausgabe(scharf ? `temp-aufraeumen: ${weg} von ${loeschen.length} Ordnern gelöscht (${temp}).` : `temp-aufraeumen (Trockenlauf): ${loeschen.length} Ordner würden gelöscht (${temp}); mit --loeschen wirklich.`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
