/**
 * **Westliche Animationsfilme auf die Seite** (Daniel, 25.12.2026): aus `data/animationsfilme.json` wird `public/data/animationsfilme.json`
 * und je angekündigtem deutschen Kinostart ein Termin. Die Beschreibung legt `cartoon-handlungen.ts` wie bei den Serien in die Synopsen-Gruppen.
 * Die Regel, was als Titel zählt, steht in `lib/animationsfilm.ts`.
 */
import { hinweisDeutsch, verworfenWeil } from '../lib/animationsfilm.ts'
import { animeFilmIndex, type AnimeFilme } from '../lib/animationsfilm-zwilling.ts'
import { mitGezeigterLaufzeit } from '../lib/anisearch-felder.ts'
import { FILM_DATEI, type FilmRoh } from '../lib/animationsfilm-roh.ts'
import { plattformVon } from '../lib/cartoons.ts'
import { loadDubChecks, type DubCheck } from '../lib/dub-confirmed.ts'
import { gesperrteStaffelseiten } from '../lib/staffelseite-gesperrt.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import { ladeTitelDe, type TitelDe } from '../lib/titel-de.ts'
import { log, readJson, slugify, warn, writeJson } from '../lib/util.ts'
import { cartoonMitSynchroBeleg } from '../../shared/teilen.ts'
import { synchroBelegt } from '../../shared/titles.ts'
import { istSuchadresse } from '../../shared/pillen-ziel.ts'
import { todayIso } from '../../shared/time.ts'
import type { PlatformId, Release, StreamLink, Title } from '../../shared/types.ts'
import { hinweisMitArten } from './film-arten.ts'
import { erstausgabenVonHand, setzeCartoonErstausgabe, wendeCartoonBelegeAn } from './cartoon-belege.ts'
import { ergaenzeCartoonJwWege } from './cartoon-jw-wege.ts'
import { OUT } from './grundlagen.ts'
import { adresseBeim, kanalStattAnbieter } from './westlich-adressen.ts'
import { filmUmzuege, mitUmgezogenenFilmen } from './film-umzug.ts'
import { ladeUmzug, merkeAbgaenge } from './umzug.ts'
import { ladeVorstand } from '../lib/vorstand.ts'

export const FILME_AUSGABE = 'animationsfilme.json'

/** Ab diesem Tag angekündigte Kinostarts werden Termine; ältere führt der Kalender nicht rückwirkend ein. */
export const KINOTERMINE_AB = '2026-12-25'

/** TMDB trägt für „irgendwann in dem Jahr“ den ersten oder letzten Tag ein; steht der Film im Kinoprogramm oder führte der Kalender den Tag schon, ist er echt (Das Neinhorn, 01.01.2027). */
const istPlatzhalter = (f: FilmRoh, tag: string): boolean => /-(01-01|12-31)$/.test(tag) && f.gefuehrterStart !== tag && !f.jw?.some((a) => a.art === 'CINEMA')

export const kinostartVon = (f: FilmRoh): string | undefined => [...(f.kinoDe ?? [])].sort().find((d) => d >= KINOTERMINE_AB && !istPlatzhalter(f, d))

const originalDeutsch = (f: FilmRoh): boolean => f.sprache === 'de'

/** Anbieter laut TMDB; die Adresse nur, wenn JustWatch eine Titelseite nennt, nie eine Suche. */
function streamsVon(f: FilmRoh): StreamLink[] {
  const je = new Map<PlatformId, StreamLink>()
  const angebote = (f.jw ?? []).filter((a) => a.url && !istSuchadresse(a.url))
  for (const name of f.anbieterDe) {
    const platform = plattformVon(name)
    if (!platform || je.has(platform)) continue
    je.set(platform, { platform, url: adresseBeim(platform, angebote) ?? '', ...(originalDeutsch(f) ? { dub: true } : {}) })
  }
  return [...je.values()]
}

/** Ein Film als `Title`; `slug` (und damit eine Teilen-Seite) setzt erst `vergibSeiten`. */
export function filmTitel(f: FilmRoh, heute: string): Title {
  const bild = (groesse: string, pfad: string | undefined) => (pfad ? `https://image.tmdb.org/t/p/${groesse}${pfad}` : undefined)
  const platzhalter = Boolean(f.start && f.start >= heute && istPlatzhalter(f, f.start))
  const streams = streamsVon(f)
  return {
    id: f.id,
    slug: '',
    titleDe: f.titleDe,
    titleEn: f.titleOrig,
    format: 'MOVIE',
    jpYear: f.jahr,
    jpStart: platzhalter ? undefined : f.start,
    ...(platzhalter || (!f.start && !streams.length) ? { jpStatus: 'NOT_YET_RELEASED' as const } : {}),
    runtimeMin: f.laufzeit,
    genres: f.genres,
    coverImage: bild('w342', f.cover),
    bannerImage: bild('w1280', f.banner),
    keywords: ['Cartoon'],
    land: f.land[0],
    ...(f.bewertung && (f.stimmen ?? 0) >= 10 ? { score: Math.round(f.bewertung * 10), scoreQuelle: 'tmdb' as const } : {}),
    streams,
    dubConfidence: 'low',
    westlich: true,
    ...(originalDeutsch(f) ? { originalDeutsch: true as const } : {}),
    tmdbId: f.tmdbId,
    studios: f.studios?.length ? f.studios : undefined,
    synopsis: f.beschreibungDe,
  }
}

/** „laut JustWatch“ am Titel, nie `dub` am Verweis. Disc-Händler zählen nicht; ein Handbeleg „dort nicht deutsch“ nimmt den Anbieter heraus. */
function tonHinweis(t: Title, f: FilmRoh, nein: ReadonlySet<string>): void {
  if (originalDeutsch(f) || !hinweisDeutsch(f)) return
  const hinweis = hinweisMitArten(f.jw ?? [], (a) => nein.has(`${t.id}|${plattformVon(a.anbieter)}`))
  if (hinweis) t.dubHinweis = hinweis
}

/**
 * Die JustWatch-Angebote in der Form, die die Bezugswege-Runden lesen. `plattform`: nur Dienste mit eigener Plattform (sie stehen am Titel) oder
 * nur die übrigen (Kauf, Leihe, kleine Abos). Die lädt erst das offene Panel (`film-wege.ts`), sonst wüchse die Filmliste jedes Besuchs.
 */
export function jwForm(filme: FilmRoh[], plattform = true): Record<string, unknown> {
  return Object.fromEntries(filme.map((f) => [String(f.id), {
    angebote: (f.jw ?? []).filter((a) => Boolean(plattformVon(a.anbieter)) === plattform).map((a) => ({ anbieter: a.anbieter, art: a.art, url: a.url, audio: a.de ? ['de'] : [] })),
  }]))
}

/** Die aufgenommenen Filme mit ihren Wegen. */
export function baueFilmTitel(roh: Record<string, FilmRoh>, anime: AnimeFilme, belege: DubCheck[], heute: string): { titel: Title[]; filme: FilmRoh[] } {
  const filme = Object.values(roh).filter((f) => !verworfenWeil(f, anime, heute))
  const titel = filme.map((f) => filmTitel(f, heute))
  const eigene = belege.filter((b) => b.anilistId < 0)
  ergaenzeCartoonJwWege(titel, jwForm(filme))
  const jeId = new Map(filme.map((f) => [f.id, f]))
  kanalStattAnbieter(titel, (t) => jeId.get(t.id)!.anbieterDe, (t) => jeId.get(t.id)!.jw ?? [])
  wendeCartoonBelegeAn(titel, eigene, gesperrteStaffelseiten(belege))
  const nein = new Set(eigene.filter((b) => b.available === false || b.dub === false).map((b) => `${b.anilistId}|${b.platform}`))
  for (const [i, t] of titel.entries()) tonHinweis(t, filme[i]!, nein)
  return { titel, filme }
}

/**
 * Eine Teilen-Seite bekommt, wer eine belegte deutsche Fassung, den JustWatch-Tonhinweis oder einen Kinotermin hat: Seiten für alle 2417
 * verbrauchten mehr als die Hälfte des freien Dateibudgets (`tools/web-hosting.ts`). Ohne Seite führt der Teilen-Knopf auf die Panel-Adresse.
 */
export function vergibSeiten(titel: Title[], mitTermin: ReadonlySet<number>): void {
  for (const t of titel) {
    if (!cartoonMitSynchroBeleg(t) && !t.dubHinweis && !mitTermin.has(t.id)) continue
    const kern = slugify(t.titleDe ?? t.titleEn ?? '').slice(0, 60).replace(/-$/, '')
    t.slug = kern ? `${kern}-${Math.abs(t.id)}` : String(Math.abs(t.id))
  }
}

/**
 * Ein Kinostart je Film. Er belegt keine Synchronfassung: `sprache: 'offen'`, außer der Film ist im Original deutsch oder seine deutsche Fassung
 * ist belegt (`belegt`; Asterix 1967 bis 1976, Wiederaufführung am 14.01.2027).
 */
export function filmKinoReleases(filme: FilmRoh[], belegt: ReadonlySet<number> = new Set()): Release[] {
  return filme.flatMap((f): Release[] => {
    const tag = kinostartVon(f)
    if (!tag) return []
    return [{
      slug: `kino-film-${f.tmdbId}`,
      titleId: f.id,
      name: f.titleDe ?? f.titleOrig,
      platform: 'kino',
      releaseType: 'movie',
      schedule: { firstEpisodeDate: tag },
      year: Number(tag.slice(0, 4)),
      sources: [`https://www.themoviedb.org/movie/${f.tmdbId}`],
      ...(originalDeutsch(f) || belegt.has(f.id) ? {} : { sprache: 'offen' as const }),
    }]
  })
}

/** Ein von Hand geprüfter deutscher Name (`data/titel-de.yaml`) schlägt den von TMDB, wie bei den Anime. */
export function mitHandTitel(roh: Record<string, FilmRoh>, hand: TitelDe[]): Record<string, FilmRoh> {
  const name = new Map(hand.map((e) => [e.id, e.titleDe]))
  return Object.fromEntries(Object.entries(roh).map(([k, f]) => [k, name.has(f.id) ? { ...f, titleDe: name.get(f.id) } : f]))
}

/** Das Gedächtnis ist `releases.json` des letzten Baus: Das Kinoangebot bei JustWatch endet, ein gezeigter Tag bleibt. */
export function mitGefuehrtemStart(roh: Record<string, FilmRoh>, bisher: Release[]): Record<string, FilmRoh> {
  const tage = new Map(bisher.map((r) => [r.slug, r.schedule.firstEpisodeDate]))
  return Object.fromEntries(Object.entries(roh).map(([k, f]) => [k, { ...f, gefuehrterStart: tage.get(`kino-film-${f.tmdbId}`) }]))
}

/** Schreibt die Ausgabedateien und gibt die Kinotermine zurück. Ohne Rohdatei bleibt der letzte Stand stehen. */
export function schreibeAnimationsfilme(anime: Title[]): Release[] {
  const roh = mitHandTitel(readJson<Record<string, FilmRoh>>(FILM_DATEI, {}), ladeTitelDe())
  if (!Object.keys(roh).length) {
    warn(`Keine ${FILM_DATEI} — ${FILME_AUSGABE} bleibt auf dem letzten Stand.`)
    return []
  }
  const ohneSynchro = readJson<Title[]>(`${OUT}/ohne-synchro.json`, [])
  const alleAnime = [...anime, ...ohneSynchro]
  const tmdbTitel = mitHandvorrang(readJson('data/tmdb-titles.json', {}))
  const index = mitUmgezogenenFilmen(animeFilmIndex(alleAnime.map(mitGezeigterLaufzeit), tmdbTitel), ladeUmzug(), alleAnime)
  const gemerkt = mitGefuehrtemStart(roh, readJson<Release[]>(`${OUT}/releases.json`, []))
  const { titel, filme } = baueFilmTitel(gemerkt, index, loadDubChecks(), todayIso())
  const erst = setzeCartoonErstausgabe(titel, erstausgabenVonHand(true))
  if (erst.uebersprungen.length) warn(`${erst.uebersprungen.length} Film-Erstausgaben nicht gesetzt (Film fehlt in ${FILME_AUSGABE}, Quelle oder Datum fehlt): ${erst.uebersprungen.join(', ')}`)
  const releases = filmKinoReleases(filme, new Set(titel.filter(synchroBelegt).map((t) => t.id)))
  vergibSeiten(titel, new Set(releases.map((r) => r.titleId)))
  const vorher = ladeVorstand<Title[]>(`${OUT}/${FILME_AUSGABE}`)
  writeJson(`${OUT}/${FILME_AUSGABE}`, [...titel].sort((a, b) => (b.jpYear ?? 0) - (a.jpYear ?? 0) || b.id - a.id))
  merkeAbgaenge(vorher, titel, filmUmzuege(Object.values(roh), index, alleAnime, tmdbTitel))
  log(`${titel.length} westliche Animationsfilme geschrieben, ${releases.length} Kinotermine`)
  return releases
}
