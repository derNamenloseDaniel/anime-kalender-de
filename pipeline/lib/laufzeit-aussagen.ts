/**
 * Cours-Aussagen aus `data/laufzeit-aussagen.yaml` — je Titel, geprüft beim Laden (Belegleiter der Folgenzahl, `shared/folgenzahl-cours.ts`).
 *
 * Ein Eintrag ist eine Tatsache („zwei aufeinanderfolgende Cours“, Quelle, Zitat, Tag), keine Folgenzahl. Ein Fehler in der Datei bricht den Bau ab,
 * statt still einen halben Eintrag zu übernehmen.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { CoursAussage } from '../../shared/cours-typ.ts'

export interface LaufzeitAussage extends CoursAussage {
  /** Adresse der Quelle; landet in `sources` des Termins. */
  url: string
}

interface Roh {
  eintraege?: { anilistId?: number; cours?: number; geteilt?: boolean; quelle?: string; url?: string; zitat?: string; datum?: string }[]
}

/** Prüft und wandelt die Einträge; `wo` benennt die Datei in Fehlern (Tests geben eigene Rohdaten hinein). */
export function parseLaufzeitAussagen(roh: Roh | undefined, wo = 'data/laufzeit-aussagen.yaml'): Map<number, LaufzeitAussage> {
  const raus = new Map<number, LaufzeitAussage>()
  for (const [i, e] of (roh?.eintraege ?? []).entries()) {
    const stelle = `${wo}, Eintrag ${i + 1} (${e?.anilistId ?? '?'})`
    if (!Number.isInteger(e?.anilistId)) throw new Error(`${stelle}: anilistId fehlt`)
    if (![1, 2, 3, 4].includes(e.cours as number)) throw new Error(`${stelle}: cours muss 1 bis 4 sein`)
    if (!e.quelle?.trim()) throw new Error(`${stelle}: quelle (Kurzname) fehlt`)
    if (!/^https:\/\//.test(e.url ?? '')) throw new Error(`${stelle}: url ist keine Adresse`)
    if (!e.zitat?.trim()) throw new Error(`${stelle}: zitat fehlt — ohne Wortlaut keine Aussage`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.datum ?? ''))) throw new Error(`${stelle}: datum ist kein JJJJ-MM-TT`)
    if (raus.has(e.anilistId!)) throw new Error(`${stelle}: Titel steht doppelt`)
    raus.set(e.anilistId!, {
      anzahl: e.cours as CoursAussage['anzahl'],
      ...(e.geteilt ? { geteilt: true as const } : {}),
      quelle: e.quelle.trim(),
      datum: String(e.datum),
      url: e.url!,
    })
  }
  return raus
}

let zwischenspeicher: Map<number, LaufzeitAussage> | undefined

/** Die Aussage zu einem AniList-Titel (einmal geladen je Lauf). */
export function laufzeitAussage(titleId: number | undefined, wurzel = process.cwd()): LaufzeitAussage | undefined {
  if (!titleId) return undefined
  zwischenspeicher ??= parseLaufzeitAussagen(yaml.load(readFileSync(resolve(wurzel, 'data/laufzeit-aussagen.yaml'), 'utf8')) as Roh)
  return zwischenspeicher.get(titleId)
}

/** Die Aussage ohne die Adresse — so steht sie am Termin. */
export function alsCoursAussage({ url: _url, ...rest }: LaufzeitAussage): CoursAussage {
  return rest
}
