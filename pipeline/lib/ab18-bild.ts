import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'

/**
 * **Bilder von Titeln ab 18 gehen nur nach Ansehen raus** (Daniel, 25.12.2026, F194: keine Bilder mit Nacktheit). Kein Merkmal der Quellen trennt
 * das: aniSearchs `nsfw` 16 steht an züchtigen wie an freizügigen Covern. Ein Titel, den AniList als `isAdult` oder aniSearch als „Keine
 * Jugendfreigabe" führt, hat deshalb weder Cover noch Banner, bis seine Kennung in `data/cover-ab18-geprueft.yaml` steht (`nurCover`: das
 * Banner bleibt weg). Der Titel selbst erscheint sofort und zeigt bis dahin den Platzhalter.
 * Angesehen ist das AniList-Bild: Ein TMDB-Plakat oder -Banner, das die Regel sonst vorzöge, gilt nur mit `tmdb: true` (auch angesehen).
 */
export const GEPRUEFT = 'data/cover-ab18-geprueft.yaml'

export type Geprueft = ReadonlyMap<number, { nurCover?: boolean; tmdb?: boolean }>

export function ladeGeprueft(wurzel: string = ROOT): Geprueft {
  const datei = resolve(wurzel, GEPRUEFT)
  const zeilen = existsSync(datei) ? ((yaml.load(readFileSync(datei, 'utf8')) as { id: number; nurCover?: boolean; tmdb?: boolean }[] | null) ?? []) : []
  return new Map(zeilen.map((z) => [z.id, z]))
}

/** Angesehen, aber nur das eigene Bild (kein `tmdb: true`): ein TMDB-Bild tritt nicht an seine Stelle. */
export const nurEigenesGeprueft = (id: number, geprueft: Geprueft): boolean => geprueft.has(id) && !geprueft.get(id)!.tmdb

/**
 * MAL-Kennungen, deren Anime ab 18 schon als aniSearch-Zeile mit deutscher Fassung dasteht (ohne Vermerk `a18`: vor F194 gesammelt, `isAdult` kannte nur
 * AniList). Sie behalten ihre Zeile; ein AniList-Titel daneben wäre dasselbe Werk unter zweiter Kennung und Adresse.
 */
export const malAlsZeile = (eintraege: Record<string, { mal?: number; dub?: string; a18?: 1 }>): Set<number> =>
  new Set(Object.values(eintraege).flatMap((e) => (e.mal && !e.a18 && e.dub && e.dub !== '-' ? [e.mal] : [])))

let ohneCover = new Set<number>()
let ohneBanner = new Set<number>()
let ohneTmdb = new Set<number>()

/** Einmal je Bau (`bau/ab18.ts`): alle Titelkennungen ab 18; die geprüften fallen heraus. Gibt die Zahl der Titel ohne Cover zurück. */
export function setzeAb18Sperre(ab18: Iterable<number>, geprueft: Geprueft = ladeGeprueft()): number {
  const alle = [...new Set(ab18)]
  ohneCover = new Set(alle.filter((id) => !geprueft.has(id)))
  ohneBanner = new Set(alle.filter((id) => !geprueft.has(id) || geprueft.get(id)!.nurCover))
  ohneTmdb = new Set(alle.filter((id) => nurEigenesGeprueft(id, geprueft)))
  return ohneCover.size
}

export const bildGesperrt = (titelId: number): boolean => ohneCover.has(titelId)
export const bannerGesperrt = (titelId: number): boolean => ohneBanner.has(titelId)
/** Geprüft, aber nur das eigene Bild: kein TMDB-Plakat oder -Banner an seiner Stelle. */
export const nurEigenesBild = (titelId: number): boolean => ohneTmdb.has(titelId)
