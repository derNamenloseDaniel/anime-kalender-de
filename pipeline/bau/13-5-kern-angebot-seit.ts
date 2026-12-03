import type { Title } from '../../shared/types.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'

/**
 * Der Kern entsteht in `13-2-auslieferung.ts`, bevor `13-3-angebot-seit.ts` „Im Angebot seit“ an `slim` setzt; Kernzeilen blieben
 * deshalb ohne `angebotSeit` (02.12.2026: 13 von 739 Kerntiteln, z. B. 30 und 338). Hier bekommt jede Kernzeile den Wert aus `slim`;
 * Zeilen ohne Gegenstück in `slim` (Cartoons, Nachträge aus 13-7) und alle übrigen Felder bleiben, wie sie sind.
 */
export function kernMitAngebotSeit(kern: Title[], slim: Title[]): Title[] {
  const seit = new Map(slim.filter((t) => t.angebotSeit).map((t) => [t.id, t.angebotSeit]))
  return kern.map((t) => {
    const neu = seit.get(t.id)
    return neu && JSON.stringify(neu) !== JSON.stringify(t.angebotSeit) ? { ...t, angebotSeit: neu } : t
  })
}

/** Liest den Kern, gleicht ihn ab und schreibt nur bei Änderung; gibt die Zahl geänderter Zeilen zurück. */
export function gleicheKernAngebotSeitAn(
  slim: Title[],
  /* Austauschbar nur für die Prüfung. */
  datei: { lies: () => Title[]; schreibe: (kern: Title[]) => void } = {
    lies: () => readJson<Title[]>(`${OUT}/titles-core.json`, []),
    schreibe: (k) => writeJson(`${OUT}/titles-core.json`, k),
  },
): number {
  const kern = datei.lies()
  const neu = kernMitAngebotSeit(kern, slim)
  const geaendert = neu.filter((t, i) => t !== kern[i]).length
  if (!geaendert) return 0
  datei.schreibe(neu)
  log(`${geaendert} Kernzeile(n) mit „Im Angebot seit“ aus der Auslieferung ergänzt`)
  return geaendert
}
