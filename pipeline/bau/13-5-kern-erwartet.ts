import type { Title } from '../../shared/types.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'

/**
 * Der Kern entsteht in `13-2-auslieferung.ts`, `ankuendigung.erwartet` erst beim Schreiben von `titles.json` (`13-3-listen.ts`). Im Browser gehen
 * die Felder des Kerns vor (`loadAllTitles`), deshalb verlor der volle Bestand seine Erwartung: Im Panel fehlte „Vorstaffel bei Netflix auf
 * Deutsch“ (24.12.2026: 2 von 2 Titeln, 204650 und 220622). Hier bekommt jede Kernzeile die Ankündigung mit Erwartung aus der Auslieferung.
 */
export function gleicheKernErwartetAn(ausgeliefert: Title[]): number {
  const erwartet = new Map(ausgeliefert.filter((t) => t.ankuendigung?.erwartet).map((t) => [t.id, t.ankuendigung]))
  let geaendert = 0
  const kern = readJson<Title[]>(`${OUT}/titles-core.json`, []).map((t) => {
    const ankuendigung = erwartet.get(t.id)
    if (!ankuendigung) return t
    geaendert++
    return { ...t, ankuendigung }
  })
  if (!geaendert) return 0
  writeJson(`${OUT}/titles-core.json`, kern)
  log(`${geaendert} Kernzeile(n) mit erwarteter Synchro aus der Auslieferung ergänzt`)
  return geaendert
}
