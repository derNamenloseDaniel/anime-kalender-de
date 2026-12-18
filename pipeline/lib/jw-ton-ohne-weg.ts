import type { Release, Title } from '../../shared/types.ts'

/** Ein Titel ohne Weg und Termin, bei dem JustWatch einen Anbieter mit deutschem Ton nennt. */
export interface JwTonOhneWeg {
  id: number
  slug: string
  name: string
  /** Die Anbieter mit deutschem Ton laut JustWatch, einmal je Anbieter. */
  anbieter: string[]
}

/** Das, was die Regel vom JustWatch-Abruf liest: Angebote je Kennung (`data/justwatch-audio.json`). */
export type JwAngebote = Record<string, { angebote?: Array<{ anbieter: string; audio?: string[] }> }>

export interface JwTonMessung {
  /** Titel ohne Stream, Verweis, Termin und Angebotsstart: auf sie trifft die Regel zu. */
  geprueft: number
  treffer: JwTonOhneWeg[]
}

/**
 * DD-08 des Daten-Detektivs: ein Titel im Hauptbestand ohne `streams`, ohne `watchLinks`, ohne Termin (`releases`) und ohne `angebotSeit`,
 * bei dem JustWatch einen Anbieter mit deutschem Ton nennt. JustWatch ist kein Beleg der deutschen Tonspur; ein Fund heißt nur „prüfen“.
 */
export function jwTonOhneWeg(titles: readonly Title[], releases: readonly Pick<Release, 'titleId'>[], justwatch: JwAngebote): JwTonMessung {
  const mitRelease = new Set(releases.map((r) => r.titleId))
  const kandidaten = titles.filter((t) => !t.streams.length && !t.watchLinks?.length && !mitRelease.has(t.id) && !t.angebotSeit)
  const treffer: JwTonOhneWeg[] = []
  for (const t of kandidaten) {
    const de = (justwatch[String(t.id)]?.angebote ?? []).filter((a) => a.audio?.includes('de'))
    if (de.length) treffer.push({ id: t.id, slug: t.slug, name: t.titleDe ?? t.titleRomaji ?? t.titleEn ?? String(t.id), anbieter: [...new Set(de.map((a) => a.anbieter))] })
  }
  return { geprueft: kandidaten.length, treffer }
}

export interface JwTonUrteil {
  /** Funde, die der Detektiv (`bekannt`, Schlüssel = Kennung) nicht führt: rot. */
  neu: JwTonOhneWeg[]
  /** Funde, die der Detektiv schon führt. */
  vomDetektiv: number
}

/** Urteil zu `jwTonOhneWeg`: bekannt ist nur, was die Wochenwache des Detektivs unter DD-08 führt; jeder weitere Fund ist neu. */
export function jwTonNeuGegenBekannt(treffer: readonly JwTonOhneWeg[], bekannt: ReadonlySet<string>): JwTonUrteil {
  return { neu: treffer.filter((t) => !bekannt.has(String(t.id))), vomDetektiv: treffer.filter((t) => bekannt.has(String(t.id))).length }
}
