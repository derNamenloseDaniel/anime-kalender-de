/**
 * Wächter zum JSON-LD-Block der Teilen-Seiten (`head()` in `pipeline/lib/termin-seite.ts`, Funktion `strukturierteDaten`):
 * Der Block wird aus dem Kopf der Seite ausgeschnitten und als JSON gelesen, nicht im Quelltext gesucht. Geprüft ist,
 * was die Seite Maschinenlesern zusagt: Typ nach dem Werk (Film = Movie, sonst TVSeries), Folgenzahl nur beim Nicht-Film,
 * Termin nur mit Termin, alternateName nur bei abweichenden Namen, höchstens fünf Genres, WatchAction nur für belegte
 * deutsche Fassungen (`dub: true` mit Adresse). Feste Daten, kein echter Titel. Läuft in `check:logic`.
 */
import type { Release, Title } from '../shared/types.ts'
import { head } from './lib/termin-seite.ts'
import type { Umfeld } from './lib/titel-umfeld.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const HEUTE = '2026-11-13'
const BROT = '    <script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>'
const umfeld = { aehnlichHtml: '', krumenJsonLd: BROT } as unknown as Umfeld

function release(erste: string | undefined, platform = 'joyn'): Release {
  const schedule = erste ? { firstEpisodeDate: erste, lastEpisodeDate: erste, episodeCount: 1, observed: { 1: erste } } : { episodeCount: 1 }
  return { slug: 'probe-joyn', titleId: 900001, name: 'Probe Titel', platform, releaseType: 'weekly', schedule, sources: [] } as unknown as Release
}

function titel(rest: Partial<Title>): Title {
  return { id: 900001, slug: 'probe', titleDe: 'Probe Titel', titleRomaji: 'Probe Titel', genres: [], streams: [], ...rest } as unknown as Title
}

/** Der JSON-LD-Block des Werks (nicht der Brotkrumen-Block) aus dem Kopf, geparst. */
function werk(r: Release, t: Title): Record<string, unknown> {
  const kopf = head(r, t, HEUTE, 900001, 'probe-900001', umfeld)
  const bloecke = [...kopf.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, unknown>)
  pruefe('Kopf trägt genau zwei JSON-LD-Blöcke (Werk, Brotkrumen)', bloecke.length === 2, String(bloecke.length))
  const w = bloecke.filter((b) => b['@type'] !== 'BreadcrumbList')
  pruefe('genau ein Werk-Block', w.length === 1, String(w.length))
  return w[0] ?? {}
}

const stream = (platform: string, dub: boolean | undefined, url?: string) => ({ platform, dub, ...(url ? { url } : {}) })

/* Typ nach dem Werk: Film = Movie ohne Folgenzahl, Serie = TVSeries mit Folgenzahl. */
const serie = werk(release('2026-11-20'), titel({ format: 'TV', episodes: 12 }))
pruefe('TV: @type TVSeries', serie['@type'] === 'TVSeries', String(serie['@type']))
pruefe('TV: numberOfEpisodes 12', serie.numberOfEpisodes === 12, String(serie.numberOfEpisodes))
pruefe('Kontext schema.org', serie['@context'] === 'https://schema.org')
pruefe('Name aus dem Release', serie.name === 'Probe Titel')
pruefe('Adresse der Teilen-Seite', typeof serie.url === 'string' && serie.url.endsWith('probe-900001/'), String(serie.url))
pruefe('Bild des Releases', typeof serie.image === 'string' && serie.image.includes('/og/probe-joyn.jpg?v='), String(serie.image))
const film = werk(release('2026-11-20'), titel({ format: 'MOVIE', episodes: 1 }))
pruefe('MOVIE: @type Movie', film['@type'] === 'Movie', String(film['@type']))
pruefe('MOVIE: keine numberOfEpisodes (auch bei episodes: 1)', !('numberOfEpisodes' in film), String(film.numberOfEpisodes))
pruefe('Ohne Folgenzahl keine numberOfEpisodes', !('numberOfEpisodes' in werk(release('2026-11-20'), titel({ format: 'TV' }))))
pruefe('Ohne format: TVSeries', werk(release('2026-11-20'), titel({})) ['@type'] === 'TVSeries')

/* Erscheinungsjahr: nur mit jpYear, als Text. */
pruefe('datePublished ist das Jahr als Text', werk(release('2026-11-20'), titel({ jpYear: 2019 })).datePublished === '2019')
pruefe('Ohne jpYear kein datePublished', !('datePublished' in serie))

/* Termin: releasedEvent nur mit Termin; Anbieter als Ort. */
pruefe('releasedEvent trägt den nächsten Termin', JSON.stringify(serie.releasedEvent) === JSON.stringify({ '@type': 'PublicationEvent', startDate: '2026-11-20', location: { '@type': 'VirtualLocation', name: 'Joyn' } }), JSON.stringify(serie.releasedEvent))
const tvR = werk(release('2026-11-20', 'tv'), titel({ format: 'TV' }))
const tvRelease = { ...release('2026-11-20', 'tv'), sender: 'ProSieben' } as Release
const mitSender = werk(tvRelease, titel({ format: 'TV' }))
pruefe('TV-Release nennt den Sender als Ort', (mitSender.releasedEvent as { location: { name: string } }).location.name === 'ProSieben', JSON.stringify(mitSender.releasedEvent))
pruefe('TV-Release ohne Sender nennt die Plattform', typeof (tvR.releasedEvent as { location: { name: string } }).location.name === 'string')
const ohneTermin = werk(release(undefined), titel({ format: 'TV' }))
pruefe('Ohne Termin kein releasedEvent', !('releasedEvent' in ohneTermin), JSON.stringify(ohneTermin.releasedEvent))
const vergangen = werk(release('2026-10-01'), titel({ format: 'TV' }))
pruefe('Termin vor heute: das einzige Ereignis bleibt (Rückfall auf das erste)', (vergangen.releasedEvent as { startDate: string } | undefined)?.startDate === '2026-10-01', JSON.stringify(vergangen.releasedEvent))

/* alternateName: nur abweichende Schreibweisen, ohne den gezeigten Namen und ohne Dopplung. */
const alle = werk(release('2026-11-20'), titel({ titleDe: 'Probe Titel', titleEn: 'Probe Title', titleRomaji: 'Purobu Taitoru', titleNative: 'プローブ' }))
pruefe('alternateName: die drei anderen Namen in fester Reihenfolge', JSON.stringify(alle.alternateName) === JSON.stringify(['Probe Title', 'Purobu Taitoru', 'プローブ']), JSON.stringify(alle.alternateName))
pruefe('alternateName fehlt, wenn alle Namen gleich sind', !('alternateName' in serie), JSON.stringify(serie.alternateName))
const gross = werk(release('2026-11-20'), titel({ titleEn: ' PROBE TITEL ', titleRomaji: 'Probe Titel' }))
pruefe('alternateName: Groß-/Kleinschreibung und Leerraum zählen nicht als anders', !('alternateName' in gross), JSON.stringify(gross.alternateName))

/* Genres: höchstens fünf, deutsch benannt; ohne Genres kein Feld. */
const FUENF = ['Action', 'Abenteuer', 'Comedy', 'Drama', 'Fantasy']
const sechs = werk(release('2026-11-20'), titel({ genres: ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Ecchi'] }))
pruefe('genre: fünf von sechs, deutsch benannt, in Reihenfolge', JSON.stringify(sechs.genre) === JSON.stringify(FUENF), JSON.stringify(sechs.genre))
const genau = werk(release('2026-11-20'), titel({ genres: ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy'] }))
pruefe('genre: genau fünf bleiben fünf', JSON.stringify(genau.genre) === JSON.stringify(FUENF), JSON.stringify(genau.genre))
const vier = werk(release('2026-11-20'), titel({ genres: ['Action', 'Comedy', 'Drama', 'Fantasy'] }))
pruefe('genre: vier bleiben vier', JSON.stringify(vier.genre) === JSON.stringify(['Action', 'Comedy', 'Drama', 'Fantasy']), JSON.stringify(vier.genre))
pruefe('Ohne Genres kein genre-Feld', !('genre' in serie))

/* inLanguage: nur bei belegter Synchro. */
pruefe('Ohne belegte Synchro kein inLanguage', !('inLanguage' in serie))
pruefe('Belegte Synchro: inLanguage de', werk(release('2026-11-20'), titel({ dubConfidence: 'high' })).inLanguage === 'de')

/* WatchAction: nur dub: true mit Adresse, je Verweis eine Aktion. */
const wege = werk(
  release('2026-11-20'),
  titel({
    streams: [
      stream('joyn', true, 'https://joyn.example/a') as never,
      stream('crunchyroll', false, 'https://crunchy.example/b') as never,
      stream('netflix', true) as never,
      stream('primevideo', undefined, 'https://prime.example/c') as never,
      stream('disneyplus', true, 'https://disney.example/d') as never,
    ],
  }),
)
const aktionen = (wege.potentialAction ?? []) as Array<{ '@type': string; target: { urlTemplate: string; actionPlatform: string }; expectsAcceptanceOf: { availableAtOrFrom: { name: string } } }>
pruefe('WatchAction: nur die beiden belegten Verweise (dub: true mit Adresse)', aktionen.length === 2 && aktionen[0]?.target.urlTemplate === 'https://joyn.example/a' && aktionen[1]?.target.urlTemplate === 'https://disney.example/d', JSON.stringify(aktionen.map((a) => a.target.urlTemplate)))
pruefe('WatchAction: Typ, Anbietername, Land DE', aktionen[0]?.['@type'] === 'WatchAction' && aktionen[0].target.actionPlatform === 'Joyn' && aktionen[0].expectsAcceptanceOf.availableAtOrFrom.name === 'DE', JSON.stringify(aktionen[0]))
const nurUnbelegt = werk(release('2026-11-20'), titel({ streams: [stream('crunchyroll', false, 'https://crunchy.example/b') as never, stream('primevideo', undefined, 'https://prime.example/c') as never, stream('netflix', true) as never] }))
pruefe('Kein belegter Verweis: kein potentialAction', !('potentialAction' in nurUnbelegt), JSON.stringify(nurUnbelegt.potentialAction))
pruefe('Ohne streams: kein potentialAction', !('potentialAction' in serie))

/* Beschreibung ist dieselbe wie im og:description. */
const kopf = head(release('2026-11-20'), titel({ format: 'TV' }), HEUTE, 900001, 'probe-900001', umfeld)
const og = /og:description" content="([^"]*)"/.exec(kopf)?.[1]
pruefe('description gleicht og:description (unmaskiert)', typeof serie.description === 'string' && og !== undefined && og.length > 0 && og.replace(/&amp;/g, '&') === serie.description, `${og} | ${serie.description}`)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('Termin-JSON-LD: alle Zusicherungen erfüllt')
