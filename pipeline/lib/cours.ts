/** Lädt `data/curated/cours.yaml` (Adapter, siehe `shared/cours.ts`). Fehlt die Datei, gibt es keine Tatsachen; eine kaputte wirft. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { coursGesamt, type CoursFakt } from '../../shared/cours.ts'
import type { Schedule } from '../../shared/types.ts'
import { ROOT } from './util.ts'

export const COURS_DATEI = resolve(ROOT, 'data/curated/cours.yaml')

type Zeile = CoursFakt & { anilistId: number }

export function ladeCours(datei = COURS_DATEI): Map<number, CoursFakt> {
  if (!existsSync(datei)) return new Map()
  const zeilen = ((yaml.load(readFileSync(datei, 'utf8')) as { titel?: Zeile[] } | null)?.titel ?? []).filter((z) => z.teile >= 2 && z.je >= 1 && z.belege?.length)
  return new Map(zeilen.map(({ anilistId, art, teile, je, belege, tv }): [number, CoursFakt] => [anilistId, { art, teile, je, belege, ...(tv ? { tv } : {}) }]))
}

let zwischen: Map<number, CoursFakt> | undefined
/** Die Standarddatei, einmal je Lauf gelesen (der Bau fragt je Release). */
export function coursTatsachen(): Map<number, CoursFakt> {
  return (zwischen ??= ladeCours())
}

/**
 * Ohne belegte Folgenzahl zählt die Cours-Aussage (zwei Cours = 2 × je, geschätzt) statt der Pauschale 12 oder aniSearchs vorläufiger Schätzung.
 * Eine vorhandene Zahl (AniList, Beleg) bleibt unberührt.
 */
export function mitCoursZahl(schedule: Schedule, titleId: number | undefined, fakten: Map<number, CoursFakt> = coursTatsachen()): void {
  const gesamt = titleId === undefined ? 0 : coursGesamt(fakten.get(titleId))
  if (schedule.episodeCount || !gesamt) return
  schedule.episodeCount = gesamt
  schedule.episodeCountSource = 'cours'
  schedule.episodeCountAssumed = true
}

/** Das Feld `c` der Detaildatei: nur für Titel mit Cours-Tatsache und ohne eigene Staffelgrenzen (`s` geht vor). */
export function coursFeld(fakten: Map<number, CoursFakt>, staffeln: { has(id: number): boolean }, id: number): { c?: CoursFakt } {
  const fakt = fakten.get(id)
  return fakt && !staffeln.has(id) ? { c: fakt } : {}
}
