/**
 * Das Tor `zug-tests.mjs` im Nacht-Merger: letztes teures Tor vor dem Merge nach zug. Beide Sperren ('rot' und 'nachziehen') gehen als `hinterZug` zurück:
 * der Merger holt zug nach der Merge-Runde in den Zweig, eine rote Prüfung steht dann in der Kette am PR statt nur in diesem Protokoll.
 */
import { HOECHSTENS_MS } from './zug-tests.mjs'

/** Der Job endet nach 20 min (nacht-merger.yml); eine Minute bleibt für Merge und Protokoll. */
export const JOB_MS = 19 * 60_000

/**
 * null = frei, sonst { grund, hinterZug } oder { grund, unentschieden }; `z.start` = Laufbeginn. Enthielt der Kopf beim Lesen (Sekunden zuvor, nach einem Merge
 * dieses Laufs neu) die zug-Spitze, ist nichts zu prüfen, ohne weiteren Abruf. Fehler werfen (der Läufer überspringt dann den PR).
 */
export function zugTestsFall(welt, pr, z) {
  if (pr.hinterZug === 0) return null
  if (welt.jetzt() - z.start + HOECHSTENS_MS > JOB_MS) return { grund: `Zeit bis zum Job-Ende reicht nicht für die Prüfungen auf ${pr.basis} + PR, kommt im nächsten Lauf dran`, unentschieden: true }
  const u = welt.zugTests(pr)
  for (const zeile of u.zeilen) welt.zeile(`ZUG-TESTS #${pr.nummer}: ${zeile}`)
  if (u.art === 'frei') return null
  const grund = u.art === 'rot' ? `ZUG-TESTS ROT: ${u.grund}` : `ZUG-TESTS: ${u.grund}, ${pr.basis} nachziehen`
  // Der Nachzug nennt den Grund nicht in jedem Fall (`zugNachzug`), darum hier eine eigene Zeile
  welt.zeile(`NICHT GEMERGT #${pr.nummer}: ${grund}`)
  return { grund, hinterZug: true }
}
