/** Lädt `data/curated/cours.yaml` (siehe `shared/cours.ts`). Fehlt die Datei, gibt es keine Tatsachen; ein unvollständiger oder doppelter Eintrag wirft. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { coursHinweis, coursPlanbar, type CoursFakt } from '../../shared/cours.ts'
import type { Release, Schedule } from '../../shared/types.ts'
import { ROOT } from './util.ts'

export const COURS_DATEI = resolve(ROOT, 'data/curated/cours.yaml')

type Zeile = CoursFakt & { anilistId: number }

/** Was an einem Eintrag fehlt, sonst `undefined`: Ein still übergangener Eintrag stünde als „≈12“ im Kalender, ohne dass es auffällt. */
function mangel(z: Zeile): string | undefined {
  if (!Number.isInteger(z.anilistId)) return 'anilistId fehlt'
  if (z.art !== 'fortlaufend' && z.art !== 'geteilt') return 'art ist weder fortlaufend noch geteilt'
  if (!Number.isInteger(z.teile) || z.teile < 2) return 'teile muss mindestens 2 sein'
  if (!Number.isInteger(z.je) || z.je < 1) return 'je muss mindestens 1 sein'
  if (!z.belege?.length || !z.belege.every((b) => b.name && b.datum && b.was && b.url?.startsWith('https://'))) return 'Beleg ohne name, datum, was oder https-Adresse'
  return undefined
}

export function ladeCours(datei = COURS_DATEI): Map<number, CoursFakt> {
  if (!existsSync(datei)) return new Map()
  const zeilen = (yaml.load(readFileSync(datei, 'utf8')) as { titel?: Zeile[] } | null)?.titel ?? []
  const fakten = new Map<number, CoursFakt>()
  for (const z of zeilen) {
    const fehler = mangel(z) ?? (fakten.has(z.anilistId) ? 'steht doppelt' : undefined)
    if (fehler) throw new Error(`${datei}, Titel ${z.anilistId ?? '?'}: ${fehler}`)
    fakten.set(z.anilistId, { art: z.art, teile: z.teile, je: z.je, belege: z.belege, ...(z.tv ? { tv: z.tv } : {}) })
  }
  return fakten
}

let zwischen: Map<number, CoursFakt> | undefined
/** Die Standarddatei, einmal je Lauf gelesen (der Bau fragt je Release). */
export function coursTatsachen(): Map<number, CoursFakt> {
  return (zwischen ??= ladeCours())
}

const hoechsteFolge = (s: Partial<Schedule>): number => Math.max(0, ...Object.keys(s.observed ?? {}).map(Number))

/**
 * Ohne belegte Folgenzahl zählt die Cours-Aussage (zwei Cours = 2 × je, geschätzt) statt der Pauschale 12 oder aniSearchs vorläufiger Schätzung.
 * Eine vorhandene Zahl (AniList, Beleg) bleibt unberührt. `gesehen` ist die höchste beobachtete Folge (Split-Cour: welcher Teil läuft).
 */
export function mitCoursZahl(schedule: Partial<Schedule>, titleId: number | undefined, fakten: Map<number, CoursFakt> = coursTatsachen(), gesehen = hoechsteFolge(schedule)): void {
  const gesamt = titleId === undefined ? 0 : coursPlanbar(fakten.get(titleId), gesehen)
  if (schedule.episodeCount || !gesamt) return
  schedule.episodeCount = gesamt
  schedule.episodeCountSource = 'cours'
  schedule.episodeCountAssumed = true
}

/**
 * Wo die Folgenzahl am Ende noch aus der Cours-Aussage stammt: Hinweis an den Termin, Adresse der Aussage in `sources`. Läuft erst vor dem Auffalten
 * der Termine, wenn Belege und AniList ihre Zahlen gesetzt haben; so steht nie ein Hinweis an einer Zahl aus anderer Quelle. Liefert die Kennungen.
 */
export function schreibeCoursHinweise(releases: Release[], fakten: Map<number, CoursFakt> = coursTatsachen()): string[] {
  const betroffen: string[] = []
  for (const r of releases) {
    const fakt = fakten.get(r.titleId)
    if (!fakt || !r.schedule.episodeCountAssumed || r.schedule.episodeCountSource !== 'cours') continue
    r.schedule.zahlHinweis = coursHinweis(fakt)
    r.sources = [...new Set([...r.sources, fakt.belege[0]!.url])]
    betroffen.push(r.slug)
  }
  return betroffen
}

/** Das Feld `c` der Detaildatei: nur für Titel mit Cours-Tatsache und ohne eigene Staffelgrenzen (`s` geht vor). */
export function coursFeld(fakten: Map<number, CoursFakt>, staffeln: { has(id: number): boolean }, id: number): { c?: CoursFakt } {
  const fakt = fakten.get(id)
  return fakt && !staffeln.has(id) ? { c: fakt } : {}
}
