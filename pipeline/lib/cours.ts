/** Lädt `data/curated/cours.yaml` (Adapter, siehe `shared/cours.ts`). Fehlt die Datei, gibt es keine Tatsachen; eine kaputte wirft. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { CoursFakt } from '../../shared/cours.ts'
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
