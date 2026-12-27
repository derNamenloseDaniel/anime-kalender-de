/**
 * Links aus Berichten und Listen auf die Seite. `public/data/` trägt die AniList-Kennung, die Seite kennt nur die eigene
 * (`data/kennungen.json`); ein Link mit der AniList-Kennung öffnet ein leeres Panel oder einen fremden Anime (25.12.2026).
 * Lieber kein Link als ein falscher: Ohne Zeile in den Kennungen gibt es keine Adresse.
 */
import { titelZiel } from '../../shared/teilen.ts'
import { readJson } from './util.ts'
import type { KennungsZeile } from './ausgabe-kennung.ts'

export const SEITE = 'https://anime-kalender.de'

/** AniList-Kennung → eigene Kennung (nach einer Zusammenführung die des Nachfolgers). */
export type AkKarte = ReadonlyMap<number, number>

let gelesen: AkKarte | undefined

export function leseAkKarte(): AkKarte {
  return new Map(readJson<{ titel: KennungsZeile[] }>('data/kennungen.json', { titel: [] }).titel.map((z) => [z[1], z[3] ?? z[0]]))
}

/** Wie `leseAkKarte`, je Prozess einmal gelesen (26.000 Zeilen). */
export function akKarte(): AkKarte {
  gelesen ??= leseAkKarte()
  return gelesen
}

let seiten: ReadonlySet<number> | undefined

/** AniList-Kennungen mit eigener Titelseite: der Hauptbestand (`titles.json`). Titel ohne Synchro und Cartoons fehlen. Je Prozess einmal gelesen. */
export function mitTitelseite(): ReadonlySet<number> {
  seiten ??= new Set(animeSlugs().values())
  return seiten
}

/** Adresse, die den Titel zu einer AniList-Kennung öffnet: seine Seite, sonst sein Panel in `ansicht`; Cartoons (negativ) behalten ihre Kennung. */
export function panelAdresse(anilist: number, karte: AkKarte, ansicht: 'datenbank' | 'woche' = 'datenbank', mitSeite = mitTitelseite()): string | undefined {
  const ak = anilist < 0 ? anilist : karte.get(anilist)
  return ak === undefined ? undefined : `${SEITE}/${titelZiel(ak, mitSeite.has(anilist), ansicht)}`
}

/** Markdown-Verweis auf den Titel; ohne eigene Kennung steht nur der Name da. */
export function titelVerweis(name: string, anilist: number, karte: AkKarte, ansicht: 'datenbank' | 'woche' = 'datenbank', mitSeite = mitTitelseite()): string {
  const adresse = panelAdresse(anilist, karte, ansicht, mitSeite)
  return adresse ? `[${name}](${adresse})` : name
}

/**
 * Ein Ort eines Funds (`/t/<Name>-<AniList>/`, `/r/<Termin>/`, volle Adresse) als Adresse, die es auf der Seite gibt. Titelseiten heißen
 * `/t/<eigene Kennung>/` und gibt es nur für den Hauptbestand (`anime`: dessen Slugs); Cartoons behalten ihren Slug.
 */
export function seitenOrt(ort: string, anime: ReadonlyMap<string, number>, karte: AkKarte): string {
  const slug = /^\/t\/([^/]+)\/$/.exec(ort)?.[1]
  if (slug === undefined) return ort.startsWith('/') ? `${SEITE}${ort}` : ort
  const imHauptbestand = anime.get(slug)
  if (imHauptbestand !== undefined) {
    const ak = karte.get(imHauptbestand)
    return ak === undefined ? `${SEITE}${ort}` : `${SEITE}/t/${ak}/`
  }
  /* Ohne Slug steht die nackte AniList-Kennung da (Katalog ohne Synchro): keine Titelseite, nur das Panel. */
  return (/^\d+$/.test(slug) ? panelAdresse(Number(slug), karte) : undefined) ?? `${SEITE}${ort}`
}

/** Slug → AniList-Kennung des Hauptbestands (`titles.json`). */
export function animeSlugs(): Map<string, number> {
  return new Map(readJson<{ id: number; slug?: string }[]>('public/data/titles.json', []).flatMap((t): [string, number][] => (t.slug ? [[t.slug, t.id]] : [])))
}
