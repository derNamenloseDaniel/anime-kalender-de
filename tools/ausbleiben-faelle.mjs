/**
 * **Fall-Protokoll des Messers auswerten** (`ausbleiben/protokoll.jsonl`, geschrieben von `worker/src/ausbleiben-protokoll.ts`).
 * Zahl der Fälle, Verteilung sofort / verspätet / ausgeblieben (und offen / unbekannt), Verzug-Median und -Höchstwert.
 * Nur lesend, ohne Netz: die Datei vorher holen, Befehl im Betriebsabschnitt „Ausbleiben-Fälle fortlaufend protokolliert“
 * (`docs/wissen/betrieb.md`).
 *
 * Aufruf: `node tools/ausbleiben-faelle.mjs <protokoll.jsonl>`   Exit 0 = ausgewertet, 2 = Datei fehlt oder ohne einen Fall.
 *
 * - **sofort**: erschienen, Verzug höchstens `SOFORT_S` (10 min, zwei Takte); **verspätet**: erschienen, später.
 * - Verzug ist eine Obergrenze: die erste Lesung kann die deutsche Fassung schon vorgefunden haben (Spalte `erste Lesung`).
 */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const SOFORT_S = 600

/** Die Fälle einer Protokolltext; beschädigte Zeilen werden gezählt, nicht still übergangen. */
export function liesFaelle(text) {
  const faelle = []
  let beschaedigt = 0
  for (const zeile of text.split('\n')) {
    if (!zeile.trim()) continue
    try {
      const f = JSON.parse(zeile)
      if (f && typeof f === 'object' && typeof f.zustand === 'string') faelle.push(f)
      else beschaedigt++
    } catch {
      beschaedigt++
    }
  }
  return { faelle, beschaedigt }
}

const median = (zahlen) => {
  if (zahlen.length === 0) return null
  const s = [...zahlen].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Zahl, Verteilung und Verzug-Kennzahlen. */
export function werteAus(text) {
  const { faelle, beschaedigt } = liesFaelle(text)
  const erschienen = faelle.filter((f) => f.zustand === 'erschienen' && typeof f.verzugS === 'number')
  const verzug = erschienen.map((f) => f.verzugS)
  const erste = erschienen.map((f) => f.ersteLesungS).filter((x) => typeof x === 'number')
  return {
    anzahl: faelle.length,
    beschaedigt,
    sofort: erschienen.filter((f) => f.verzugS <= SOFORT_S).length,
    verspaetet: erschienen.filter((f) => f.verzugS > SOFORT_S).length,
    ausgeblieben: faelle.filter((f) => f.zustand === 'ausgeblieben').length,
    offen: faelle.filter((f) => f.zustand === 'offen').length,
    unbekannt: faelle.filter((f) => f.zustand === 'unbekannt').length,
    verzugMedianS: median(verzug),
    verzugMaxS: verzug.length ? Math.max(...verzug) : null,
    ersteLesungMedianS: median(erste),
    von: faelle.length ? faelle[0].slot : null,
    bis: faelle.length ? faelle[faelle.length - 1].slot : null,
  }
}

/** Die Auswertung als Text für den Terminal. */
export function alsText(e) {
  const s = (x) => (x === null ? '–' : `${x} s`)
  return [
    `Fälle: ${e.anzahl}${e.beschaedigt ? ` (${e.beschaedigt} beschädigte Zeilen übergangen)` : ''}${e.von ? `, Slots ${e.von} bis ${e.bis}` : ''}`,
    `sofort (≤ ${SOFORT_S} s): ${e.sofort} · verspätet: ${e.verspaetet} · ausgeblieben: ${e.ausgeblieben} · offen: ${e.offen} · unbekannt: ${e.unbekannt}`,
    `Verzug der erschienenen: Median ${s(e.verzugMedianS)}, Höchstwert ${s(e.verzugMaxS)}; erste Lesung Median ${s(e.ersteLesungMedianS)}`,
  ].join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let text = ''
  try {
    text = readFileSync(process.argv[2] ?? '', 'utf8')
  } catch {
    console.error('Aufruf: node tools/ausbleiben-faelle.mjs <protokoll.jsonl> (Datei fehlt oder nicht lesbar)')
    process.exit(2)
  }
  const e = werteAus(text)
  console.log(alsText(e))
  process.exit(e.anzahl === 0 ? 2 : 0)
}
