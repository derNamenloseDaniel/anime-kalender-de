/**
 * Datenstand des Detektivs (N-576): vermerkt, wenn der gelesene Datensatz `public/data/*` älter ist als der jüngste Stand der
 * Handdaten (`data/*.yaml`, `data/curated/`), damit kein Fund bearbeitet wird, den die Handdaten schon behoben haben.
 * Bau-Zeit = `generatedAt` aus `public/data/meta.json`; Handdaten-Zeit = Commit-Zeit des jüngsten Commits an den Handdaten.
 * Nur ein Hinweis: kein Abbruch, kein Exit-Wechsel; ohne Git oder ohne Bau-Zeit lautet das Urteil „unbekannt“.
 */
import { spawnSync } from 'node:child_process'

export type Urteil = 'aktuell' | 'aelter' | 'unbekannt'
export interface Datenstand { bau: string; hand: string; handCommit: string; urteil: Urteil; zeile: string }
export interface HandStand { zeit: string; commit: string }

/** Handdaten: die yaml-Dateien oben in `data/` und `data/curated/`; `data/cache/` und Sammler-Ausgaben (json) zählen nicht. */
export const HANDDATEN_PFADE = [':(glob)data/*.yaml', 'data/curated']

/** Jüngster Commit an den Handdaten (Commit-Zeit ISO, Kurz-Hash) oder null, wenn Git fehlt, die Wurzel kein Repo ist oder nichts gefunden wird. */
export function juengsteHanddaten(wurzel: string): HandStand | null {
  const r = spawnSync('git', ['log', '-1', '--format=%cI %h', '--', ...HANDDATEN_PFADE], { cwd: wurzel, encoding: 'utf8', timeout: 15_000 })
  const [zeit, commit] = r.stdout.trim().split(' ')
  return zeit && commit ? { zeit, commit } : null
}

/** Urteil und Zeile aus Bau-Zeit (`generatedAt`) und Handdaten-Stand; Zeiten werden als Zeitpunkt verglichen, nie als Text (Zeitzonen). */
export function datenstand(bau: string, hand: HandStand | null): Datenstand {
  const t = (s: string): number => Date.parse(s)
  const gueltig = !!hand && Number.isFinite(t(bau)) && Number.isFinite(t(hand.zeit))
  const urteil: Urteil = !gueltig ? 'unbekannt' : t(bau) < t(hand!.zeit) ? 'aelter' : 'aktuell'
  const wort = { aktuell: 'aktuell', aelter: 'ÄLTER: Funde können schon behoben sein', unbekannt: 'unbekannt (Bau-Zeit oder Handdaten-Stand nicht lesbar)' }[urteil]
  const handText = hand ? `${hand.zeit} (${hand.commit})` : 'unbekannt'
  return { bau: bau || 'unbekannt', hand: hand?.zeit ?? '', handCommit: hand?.commit ?? '', urteil, zeile: `Datenstand: public/data von ${bau || 'unbekannt'}, jüngste Handdaten ${handText} — ${wort}` }
}
