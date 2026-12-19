/**
 * Reine Logik für `tools/handy-tempo.mjs` (kein Browser, keine Dateizugriffe): Argumente lesen und die Messwerte je Aktion
 * zu Ausgabezeilen zusammenfassen.
 */
import { median } from './tempo-kern.mjs'

/** Wert hinter `--name` in `argv` (Vorgabe, wenn der Schalter fehlt oder nichts folgt). */
const argWert = (argv, name, vorgabe) => argv[argv.indexOf(`--${name}`) + 1] ?? vorgabe

/** `argv` (ohne Node und Skript) → `{ dist, n, drossel }`; `dist` ist `undefined`, wenn `--dist` fehlt. */
export function argsLesen(argv) {
  const hat = (name) => argv.includes(`--${name}`)
  return {
    dist: hat('dist') ? argWert(argv, 'dist') : undefined,
    n: Number(hat('n') ? argWert(argv, 'n') : 5),
    drossel: Number(hat('drossel') ? argWert(argv, 'drossel') : 4),
  }
}

/** Kopfzeile der Ausgabe; `ziel` ist der Build-Ordner oder die Live-Adresse. */
export function kopfZeile(ziel, drossel, wiederholungen) {
  return `${ziel} · Pixel 7 · ${drossel}× CPU · ${wiederholungen} Wiederholungen · Median (Streuung min–max der Stabil-Zeit)`
}

/** Eine Ausgabezeile je Aktion: `name` und die Messwerte (`ergebnis` aus tempo-kern.mjs) aller Wiederholungen. */
export function aktionsZeile(name, rs) {
  const f = (k) => median(rs.map((r) => r[k]))
  const st = rs.map((r) => r.stabil)
  return `${name.padEnd(14)} Reaktion ${String(f('reaktion')).padStart(4)} ms · stabil ${String(f('stabil')).padStart(5)} ms (${Math.min(...st)}–${Math.max(...st)}) · lange Tasks ${f('lange')} (Σ ${f('langeSumme')}, max ${f('langeMax')} ms) · Knoten ${f('knoten')}`
}
