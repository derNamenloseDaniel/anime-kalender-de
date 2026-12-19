/**
 * Reine Logik für `tools/handy-tempo.mjs` (kein Browser, keine Dateizugriffe): Argumente lesen und die Messwerte je Aktion
 * zu Ausgabezeilen bzw. JSON zusammenfassen (Median, Spanne min–max, Einzelwerte).
 */
import { median } from './tempo-kern.mjs'

/** Wert hinter `--name` in `argv` (Vorgabe, wenn der Schalter fehlt oder nichts folgt). */
const argWert = (argv, name, vorgabe) => argv[argv.indexOf(`--${name}`) + 1] ?? vorgabe

/**
 * `argv` (ohne Node und Skript) → `{ dist, n, drossel, speicher, json }`; `dist` und `speicher` sind `undefined`, wenn der Schalter fehlt.
 * `--speicher` ohne Dateinamen (nichts oder ein weiterer Schalter folgt) liefert `{ fehler }`.
 */
export function argsLesen(argv) {
  const hat = (name) => argv.includes(`--${name}`)
  const speicher = hat('speicher') ? argWert(argv, 'speicher') : undefined
  const erg = {
    dist: hat('dist') ? argWert(argv, 'dist') : undefined,
    n: Number(hat('n') ? argWert(argv, 'n') : 5),
    drossel: Number(hat('drossel') ? argWert(argv, 'drossel') : 4),
    speicher,
    json: hat('json'),
  }
  if (hat('speicher') && (speicher === undefined || speicher.startsWith('--'))) return { ...erg, fehler: '--speicher braucht eine Datei (<datei.json>)' }
  return erg
}

/** Kopfzeile der Ausgabe; `ziel` ist der Build-Ordner oder die Live-Adresse, `speicherName` der Dateiname der Vorlage (oder `undefined`). */
export function kopfZeile(ziel, drossel, wiederholungen, speicherName) {
  const mit = speicherName ? ` · Speicher ${speicherName}` : ''
  return `${ziel} · Pixel 7 · ${drossel}× CPU${mit} · ${wiederholungen} Wiederholungen · Median (Streuung min–max der Stabil-Zeit)`
}

/** `{ median, min, max, werte }` einer Zahlenliste (Einzelwerte in Messreihenfolge). */
export function spanne(werte) {
  return { median: median(werte), min: Math.min(...werte), max: Math.max(...werte), werte: [...werte] }
}

/** Messwerte aller Wiederholungen einer Aktion (`ergebnis` aus tempo-kern.mjs) → Zusammenfassung mit Spanne je Größe. */
export function zusammenfassen(rs) {
  const z = {}
  for (const k of ['reaktion', 'stabil', 'lange', 'langeSumme', 'langeMax', 'knoten']) z[k] = spanne(rs.map((r) => r[k]))
  return z
}

/** Eine Ausgabezeile je Aktion: `name` und die Messwerte aller Wiederholungen; Reaktion und größter Task zeigen die Spanne in Klammern. */
export function aktionsZeile(name, rs) {
  const z = zusammenfassen(rs)
  const sp = (g) => `(${g.min}–${g.max})`
  return `${name.padEnd(14)} Reaktion ${String(z.reaktion.median).padStart(4)} ms ${sp(z.reaktion)} · stabil ${String(z.stabil.median).padStart(5)} ms ${sp(z.stabil)} · lange Tasks ${z.lange.median} (Σ ${z.langeSumme.median}, max ${z.langeMax.median} ms ${sp(z.langeMax)}) · Knoten ${z.knoten.median}`
}

/** Ausgabe für `--json`: Kopfangaben und je Aktion die Zusammenfassung (`proAktion`: Map Name → Liste der Messwerte). */
export function jsonAusgabe(kopf, proAktion) {
  return { ...kopf, aktionen: [...proAktion].map(([name, rs]) => ({ name, ...zusammenfassen(rs) })) }
}
