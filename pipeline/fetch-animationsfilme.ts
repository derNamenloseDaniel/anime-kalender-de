/**
 * **Westliche Animationsfilme** (Daniel, 25.12.2026: „finde weitere titel die bei uns fehlen und füg alle hinzu“).
 *
 * Eigener Bestand neben den Serien (`fetch-cartoons.ts`): eigene Kennungen (`shared/film-kennung.ts`), eigene Rohdatei. Die Rohdatei
 * behält alles; was als Titel zählt, entscheidet `lib/animationsfilm.ts`. Entwurf und Messwerte:
 * `docs/wissen/datensatz/animationsfilme-entwurf-25-12-2026.md`.
 *
 * Kandidaten aus vier Quellen: in Deutschland verfügbar (TMDB), angekündigt (TMDB), deutscher Kinostart im letzten Jahr (TMDB) und der
 * Animationsfilm-Katalog von JustWatch. Japanische Originale bleiben beim Anime-Bestand.
 *
 * Aufruf: `tsx pipeline/fetch-animationsfilme.ts [--limit N]` (N = höchstens so viele Einzelabrufe, neue zuerst)
 */
import { fetchJson, log, readJson, sleep, warn, writeJson } from './lib/util.ts'
import { recordSource } from './lib/health.ts'
import { eintragAus, faelligeFilme, FILM_DATEI, mitAngeboten, type FilmAntwort, type FilmRoh } from './lib/animationsfilm-roh.ts'
import { holeFilmkatalog, type FilmAngebot } from './lib/jw-filmkatalog.ts'
import { filmKennung } from '../shared/film-kennung.ts'
import { todayIso } from '../shared/time.ts'

const TMDB = 'https://api.themoviedb.org/3'
const ANIMATION = 16
const GRENZE = Number(/--limit[= ](\d+)/.exec(process.argv.join(' '))?.[1] ?? 800)
/** Gleichzeitige TMDB-Abrufe; das Limit von TMDB liegt bei rund 50 je Sekunde. */
const GLEICHZEITIG = 6

async function hole<T>(pfad: string, parameter: string, schluessel: string): Promise<T> {
  return fetchJson<T>(`${TMDB}/${pfad}?api_key=${schluessel}&language=de-DE&${parameter}`, { signal: AbortSignal.timeout(30_000) })
}

/** Alle Kennungen einer Suche; TMDB gibt höchstens 500 Seiten heraus. */
async function entdecke(basis: string, schluessel: string): Promise<number[]> {
  const ids: number[] = []
  for (let seite = 1; seite <= 500; seite++) {
    const d = await hole<{ results?: { id?: number; original_language?: string }[]; total_pages?: number }>('discover/movie', `with_genres=${ANIMATION}&sort_by=popularity.desc&page=${seite}&${basis}`, schluessel)
    for (const e of d.results ?? []) if (e.id && e.original_language !== 'ja') ids.push(e.id)
    if (seite >= (d.total_pages ?? 0)) break
    await sleep(40)
  }
  return ids
}

async function kandidaten(schluessel: string): Promise<number[]> {
  const heute = todayIso()
  const vorEinemJahr = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)
  const laeufe = {
    'in Deutschland verfügbar': 'watch_region=DE&with_watch_monetization_types=flatrate|free|ads|buy|rent',
    angekündigt: `primary_release_date.gte=${heute}`,
    'im deutschen Kino seit einem Jahr': `region=DE&with_release_type=3&release_date.gte=${vorEinemJahr}`,
  }
  const alle = new Set<number>()
  for (const [was, basis] of Object.entries(laeufe)) {
    const ids = await entdecke(basis, schluessel)
    log(`  ${was}: ${ids.length}`)
    for (const id of ids) alle.add(id)
  }
  return [...alle]
}

/** Ein Film; `null` = TMDB kennt die Kennung nicht (404), `undefined` = keine Auskunft. */
async function einzeln(tmdbId: number, schluessel: string): Promise<FilmAntwort | null | undefined> {
  try {
    return await hole<FilmAntwort>(`movie/${tmdbId}`, 'append_to_response=watch/providers,release_dates,images&include_image_language=de,en,null', schluessel)
  } catch (e) {
    return String(e).includes('404 ') ? null : undefined
  }
}

async function holeFilme(ids: number[], bestand: Record<string, FilmRoh>, schluessel: string): Promise<{ neu: number; ohneAuskunft: number }> {
  let neu = 0
  let ohneAuskunft = 0
  for (let i = 0; i < ids.length; i += GLEICHZEITIG) {
    const paket = ids.slice(i, i + GLEICHZEITIG)
    const antworten = await Promise.all(paket.map((id) => einzeln(id, schluessel)))
    for (const [n, antwort] of antworten.entries()) {
      const schluesselId = String(filmKennung(paket[n]!))
      const alt = bestand[schluesselId]
      if (antwort === undefined) ohneAuskunft++
      else if (antwort === null) {
        if (alt) bestand[schluesselId] = { ...alt, tmdbTot: alt.tmdbTot ?? todayIso(), geholtAm: todayIso() }
      } else {
        const e = eintragAus(antwort, todayIso())
        if (!e) continue
        if (!alt) neu++
        bestand[schluesselId] = { ...e, ...(alt?.jw ? { jw: alt.jw } : {}) }
      }
    }
    if (i % 600 === 0 && i) log(`  … ${i} von ${ids.length}`)
  }
  return { neu, ohneAuskunft }
}

async function jwKatalog(): Promise<Map<number, FilmAngebot[]> | undefined> {
  try {
    return await holeFilmkatalog()
  } catch (e) {
    warn(`JustWatch-Filmkatalog nicht geholt, alter Stand bleibt: ${String(e).slice(0, 200)}`)
    return undefined
  }
}

async function main(): Promise<void> {
  const schluessel = process.env.TMDB_API_KEY
  if (!schluessel) {
    warn('Kein TMDB_API_KEY — der Lauf kann nichts holen.')
    recordSource('animationsfilme', 0, 'kein TMDB_API_KEY')
    return
  }
  const bestand = readJson<Record<string, FilmRoh>>(FILM_DATEI, {})
  log(`Bestand: ${Object.keys(bestand).length} Filme`)
  const jw = await jwKatalog()
  const ids = [...new Set([...(await kandidaten(schluessel)), ...(jw?.keys() ?? [])])]
  const faellig = faelligeFilme(ids, bestand, todayIso())
  const dran = faellig.slice(0, GRENZE)
  log(`${ids.length} Kandidaten, ${faellig.length} fällig, ${dran.length} jetzt`)

  const { neu, ohneAuskunft } = await holeFilme(dran, bestand, schluessel)
  if (jw) mitAngeboten(bestand, jw)

  writeJson(FILM_DATEI, bestand)
  recordSource('animationsfilme', dran.length - ohneAuskunft, undefined, dran.length, true)
  log(`${neu} neu, ${ohneAuskunft} ohne Auskunft · ${Object.keys(bestand).length} Filme im Rohbestand`)
}

await main()
