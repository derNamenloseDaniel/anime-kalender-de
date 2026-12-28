/**
 * Die Rohdatei der westlichen Animationsfilme (`data/animationsfilme.json`): Form, Umformung der TMDB-Antwort, Wiedervorlage.
 * Reine Funktionen, keine Abrufe; der Sammler ist `fetch-animationsfilme.ts`.
 */
import { bestesBild, type Bild } from './cartoons.ts'
import { kinostartsDe, type ReleaseDatesAntwort } from './tmdb-kino-zuletzt.ts'
import type { FilmAngebot } from './jw-filmkatalog.ts'
import { filmKennung } from '../../shared/film-kennung.ts'

export const FILM_DATEI = 'data/animationsfilme.json'

export interface FilmRoh {
  id: number
  tmdbId: number
  titleDe?: string
  titleOrig: string
  /** Originalsprache laut TMDB; `de` zählt als deutsche Fassung. */
  sprache?: string
  jahr?: number
  /** Weltpremiere laut TMDB, kein deutscher Termin. */
  start?: string
  /** Minuten; fehlt, wenn TMDB keine Laufzeit kennt. */
  laufzeit?: number
  genres: string[]
  cover?: string
  banner?: string
  anbieterDe: string[]
  /** Deutsche Kinostarts laut TMDB, nur Typ 3 (regulär). */
  kinoDe?: string[]
  beschreibungDe?: string
  land: string[]
  studios?: string[]
  bewertung?: number
  stimmen?: number
  beliebtheit?: number
  /** TMDB-Kennzeichen „Video“: kein Kinofilm, etwa Konzert, Mitschnitt oder Beigabe. */
  video?: true
  erwachsene?: true
  imdb?: string
  /** TMDB-Filmreihe. */
  reihe?: { id: number; name: string }
  /** Angebote laut JustWatch mit Adresse und Tonspur. */
  jw?: FilmAngebot[]
  /** TMDB führt den Film nicht unter „Animation“ (nur JustWatch); Stummel gegen täglichen Neuabruf. */
  keineAnimation?: true
  /** Nur im Bau, nie in der Rohdatei: der Tag, den der Kalender zuletzt als Kinotermin führte. */
  gefuehrterStart?: string
  /** Tag, an dem TMDB die Kennung mit 404 beantwortete. */
  tmdbTot?: string
  geholtAm: string
}

export interface FilmAntwort {
  id?: number
  title?: string
  original_title?: string
  original_language?: string
  release_date?: string
  runtime?: number
  genres?: { id?: number; name?: string }[]
  poster_path?: string
  backdrop_path?: string
  overview?: string
  production_countries?: { iso_3166_1?: string }[]
  production_companies?: { name?: string }[]
  vote_average?: number
  vote_count?: number
  popularity?: number
  video?: boolean
  adult?: boolean
  softcore?: boolean
  imdb_id?: string | null
  belongs_to_collection?: { id: number; name: string } | null
  images?: { posters?: Bild[]; backdrops?: Bild[] }
  release_dates?: ReleaseDatesAntwort
  'watch/providers'?: { results?: Record<string, Record<string, unknown>> }
}

const ANGEBOTSARTEN = ['flatrate', 'free', 'ads', 'buy', 'rent']

const namen = (liste: { name?: string }[] | undefined): string[] => (liste ?? []).map((x) => x.name).filter((n): n is string => Boolean(n))

function anbieterAus(antwort: FilmAntwort): string[] {
  const de = antwort['watch/providers']?.results?.DE
  const alle = ANGEBOTSARTEN.flatMap((art) => (de?.[art] as { provider_name?: string }[] | undefined) ?? [])
  return [...new Set(alle.map((p) => p.provider_name).filter((n): n is string => Boolean(n)))]
}

/** Nur Typ 3: ein begrenzter Start oder eine Premiere ist kein deutscher Kinostart. */
function regulaereKinostarts(antwort: ReleaseDatesAntwort | undefined): string[] {
  const nurRegulaer = (antwort?.results ?? []).map((r) => ({ ...r, release_dates: (r.release_dates ?? []).filter((d) => d.type === 3) }))
  return kinostartsDe({ results: nurRegulaer })
}

const ohneLeeres = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))) as T

/** TMDB-Texte tragen vereinzelt unsichtbare Steuerzeichen (U+0085 am Ende einer Handlung, 25.12.2026); `gh` verweigert damit den ganzen PR-Diff. Tab und Umbruch bleiben. */
// eslint-disable-next-line no-control-regex -- Steuerzeichen sind genau der Gegenstand
const STEUERZEICHEN = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]+/g
const ohneSteuerzeichen = <T>(daten: T): T => JSON.parse(JSON.stringify(daten), (_, wert: unknown) => (typeof wert === 'string' ? wert.replace(STEUERZEICHEN, ' ').trim() : wert)) as T

/** `null`, wenn TMDB den Eintrag nicht als Animation führt. */
export function eintragAus(antwort: FilmAntwort, heute: string): FilmRoh | null {
  const j = ohneSteuerzeichen(antwort)
  if (!j.id || !(j.genres ?? []).some((g) => g.id === 16)) return null
  /* Japanische Originale gehören dem Anime-Bestand: nur ein Stummel, damit der Lauf sie nicht täglich neu holt. */
  if (j.original_language === 'ja') return { id: filmKennung(j.id), tmdbId: j.id, titleOrig: j.original_title ?? `#${j.id}`, sprache: 'ja', genres: [], anbieterDe: [], land: [], geholtAm: heute }
  const eintrag = ohneLeeres({
    id: filmKennung(j.id),
    tmdbId: j.id,
    titleDe: j.title && j.title !== j.original_title ? j.title : undefined,
    titleOrig: j.original_title ?? j.title ?? `#${j.id}`,
    sprache: j.original_language,
    jahr: j.release_date ? Number(j.release_date.slice(0, 4)) : undefined,
    start: j.release_date || undefined,
    laufzeit: j.runtime || undefined,
    cover: bestesBild(j.images?.posters, j.poster_path),
    banner: bestesBild(j.images?.backdrops, j.backdrop_path),
    kinoDe: regulaereKinostarts(j.release_dates),
    beschreibungDe: j.overview || undefined,
    studios: namen(j.production_companies),
    bewertung: j.vote_average || undefined,
    stimmen: j.vote_count || undefined,
    beliebtheit: j.popularity ? Math.round(j.popularity * 10) / 10 : undefined,
    video: j.video ? (true as const) : undefined,
    erwachsene: j.adult || j.softcore ? (true as const) : undefined,
    imdb: j.imdb_id || undefined,
    reihe: j.belongs_to_collection ? { id: j.belongs_to_collection.id, name: j.belongs_to_collection.name } : undefined,
    geholtAm: heute,
  })
  return {
    ...eintrag,
    genres: namen(j.genres),
    anbieterDe: anbieterAus(j),
    land: (j.production_countries ?? []).map((l) => l.iso_3166_1).filter((l): l is string => Boolean(l)),
  }
}

/** Abstand, nach dem ein Eintrag neu geholt wird: Anbieter und Termine wechseln. */
const TAGE = 21

/** Rund um den deutschen Kinostart verschieben sich Termine: in diesem Fenster kommt der Stand jeden dritten Tag (28.12.2026: 18 Filme). */
const NAH = { vorher: 90, nachher: 14, tage: 2 }

/** Nahe Kinostarts zuerst (sonst verdrängt sie die Obergrenze je Lauf), dann Neue, danach die ältesten Stände. */
export function faelligeFilme(ids: number[], bestand: Record<string, FilmRoh>, heute: string): number[] {
  const tag = (abstand: number): string => new Date(Date.parse(heute) + abstand * 864e5).toISOString().slice(0, 10)
  const [von, bis] = [tag(-NAH.nachher), tag(NAH.vorher)]
  const nah = (e: FilmRoh): boolean => Boolean(e.kinoDe?.some((d) => d >= von && d <= bis))
  const neu = ids.filter((id) => !bestand[String(filmKennung(id))])
  const alt = Object.values(bestand)
    .filter((e) => e.geholtAm < tag(nah(e) ? -NAH.tage : -TAGE))
    .sort((a, b) => a.geholtAm.localeCompare(b.geholtAm) || a.tmdbId - b.tmdbId)
  const kennungen = (dran: boolean): number[] => alt.filter((e) => nah(e) === dran).map((e) => e.tmdbId)
  return [...kennungen(true), ...neu, ...kennungen(false)]
}

const stummel = (tmdbId: number, heute: string): FilmRoh => ({ id: filmKennung(tmdbId), tmdbId, titleOrig: `#${tmdbId}`, genres: [], anbieterDe: [], land: [], geholtAm: heute })

/**
 * Eine Einzelantwort in den Bestand: `undefined` = keine Auskunft (nichts ändern), `null` = 404. Auch was kein Titel wird, hinterlässt
 * einen Eintrag, sonst gilt es täglich wieder als neu.
 */
export function uebernimm(bestand: Record<string, FilmRoh>, tmdbId: number, antwort: FilmAntwort | null | undefined, heute: string): 'neu' | 'bekannt' | 'ohne-auskunft' {
  if (antwort === undefined) return 'ohne-auskunft'
  const schluessel = String(filmKennung(tmdbId))
  const alt = bestand[schluessel]
  if (antwort === null) bestand[schluessel] = { ...(alt ?? stummel(tmdbId, heute)), tmdbTot: alt?.tmdbTot ?? heute, geholtAm: heute }
  else {
    const e = eintragAus(antwort, heute)
    bestand[schluessel] = e ? { ...e, ...(alt?.jw ? { jw: alt.jw } : {}) } : { ...stummel(tmdbId, heute), keineAnimation: true }
  }
  return alt ? 'bekannt' : 'neu'
}

/** Die Angebote des JustWatch-Katalogs ersetzen den alten Stand je Film. */
export function mitAngeboten(bestand: Record<string, FilmRoh>, jw: Map<number, FilmAngebot[]>): void {
  for (const e of Object.values(bestand)) {
    const angebote = jw.get(e.tmdbId)
    if (angebote?.length) e.jw = angebote
    else delete e.jw
  }
}
