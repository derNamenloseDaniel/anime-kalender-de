/**
 * Läufe-Tabelle für den TBT-Drift-Wächter aus Job-Protokollen (Q7f, 04.12.2026). Die Lighthouse-Läufe der PR-Kette und des Nachlaufs
 * schreiben keine Artefakte, nur die Zusammenfassung ins Protokoll (Überschrift „### Lighthouse mobil (<Profil>, …“ und eine Markdown-Tabelle
 * mit „tbt“, „performance“, „benchmark“ je Seite, siehe `tabelle()` in `tools/lighthouse-urteil.mjs`). Diese Datei macht daraus Zeilen
 * im Format von `docs/wissen/lighthouse-laeufe-2026-11-21.tsv`, das `leseLaeufe()` in `tbt-drift.ts` liest. Reine Logik, kein Netz.
 */

export interface LogLauf {
  lauf: string
  /** „JJJJ-MM-TT HH:MM“ (UTC), Zeitstempel der Überschrift im Protokoll. */
  zeit: string
  art: string
  /** Median der benchmark-Werte der Seiten dieses Laufs (ein Runner, eine Zahl). */
  benchmark: number
  seiten: Record<string, { tbt: number; perf: number }>
}

const UEBERSCHRIFT = /^(?:﻿)?(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):\d{2}(?:\.\d+)?Z ### Lighthouse mobil \(/
const ZEILE = /^(?:﻿)?\d{4}-\d{2}-\d{2}T[\d:.]+Z (\|.*\|)\s*$/

const zahl = (zelle: string): number => parseFloat(zelle)
const zellen = (z: string): string[] => z.slice(1, -1).split('|').map((s) => s.trim())

function mitte(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2)
}

/** Der Lauf aus einem Job-Protokoll, oder `null`, wenn es keine vollständige Lighthouse-Tabelle trägt (Lauf abgebrochen, Messung rot vor der Tabelle). */
export function leseLog(log: string, lauf: string, art: string): LogLauf | null {
  const zeilen = log.split('\n')
  const start = zeilen.findIndex((z) => UEBERSCHRIFT.test(z))
  if (start < 0) return null
  const [, tag, uhr] = UEBERSCHRIFT.exec(zeilen[start]) as RegExpExecArray
  const tabelle: string[][] = []
  for (const z of zeilen.slice(start + 1)) {
    const t = ZEILE.exec(z)
    if (t) tabelle.push(zellen(t[1]))
    else if (tabelle.length) break
  }
  const [kopf, , ...daten] = tabelle
  const iTbt = kopf?.indexOf('tbt') ?? -1
  const iPerf = kopf?.indexOf('performance') ?? -1
  const iBench = kopf?.indexOf('benchmark') ?? -1
  if (iPerf < 0 || !daten.length) return null // fehlt tbt oder benchmark, ist der Wert NaN und der Lauf fällt unten heraus
  const seiten: LogLauf['seiten'] = {}
  const bench: number[] = []
  for (const d of daten) {
    const [t, p, b] = [zahl(d[iTbt]), zahl(d[iPerf]), zahl(d[iBench])]
    if (!(t >= 0) || !(b > 0)) return null // fehlender Messwert: lieber kein Lauf als ein verfälschter
    seiten[d[0]] = { tbt: t, perf: p }
    bench.push(b)
  }
  return { lauf, zeit: `${tag} ${uhr}`, art, benchmark: mitte(bench), seiten }
}

/** Die Tabelle im Format der Läufe-Datei: nach Zeit sortiert, Seiten in der Reihenfolge ihres ersten Auftretens, fehlende Seite „–“. */
export function zuTsv(laeufe: LogLauf[]): string {
  const seiten = [...new Set(laeufe.flatMap((l) => Object.keys(l.seiten)))]
  const kopf = ['Lauf', 'Zeit (UTC)', 'Art', 'benchmark', ...seiten.map((s) => `${s} TBT/Perf`)]
  const sortiert = [...laeufe].sort((a, b) => a.zeit.localeCompare(b.zeit) || a.lauf.localeCompare(b.lauf))
  const zeilen = sortiert.map((l) => [l.lauf, l.zeit, l.art, String(l.benchmark), ...seiten.map((s) => (l.seiten[s] ? `${l.seiten[s].tbt}/${l.seiten[s].perf}` : '–'))])
  return [kopf, ...zeilen].map((z) => z.join('\t')).join('\n') + '\n'
}
