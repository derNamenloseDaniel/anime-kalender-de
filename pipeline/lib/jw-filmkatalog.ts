/**
 * **Der Animationsfilm-Katalog von JustWatch für Deutschland.**
 *
 * `popularTitles` liefert je Seite 100 Filme samt Angeboten und Tonspuren; der ganze Katalog kostet rund 45 Abrufe statt einer Suche je
 * Film (gemessen 25.12.2026: 3735 Filme). Gefragt wird je Erscheinungszeitraum, weil eine einzige Seitenfolge bei einigen tausend endet.
 *
 * Die Tonspur gilt hier dem Werk selbst (ein Film hat keine Folgen). Ein fehlendes `de` belegt nichts: Netflix meldet oft gar keine
 * Tonspur. Zugeordnet wird nur über TMDB-Kennung **und** Art „Film“.
 */
import { fetchJson, sleep } from './util.ts'
import { plattformVon } from './cartoons.ts'
import { istAmazonMxPlayer, PHYSISCHE_SHOPS } from '../bau/11-2-2-wege-ohne-weg.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import { istSuchadresse } from '../../shared/pillen-ziel.ts'

const ENDPUNKT = 'https://apis.justwatch.com/graphql'
const UA = 'Mozilla/5.0 (compatible; anime-kalender.de/1.0; +https://anime-kalender.de)'

const FRAGE = `query Filme($country: Country!, $language: Language!, $after: String, $filter: TitleFilter) {
  popularTitles(country: $country, first: 100, after: $after, filter: $filter) {
    totalCount pageInfo { endCursor hasNextPage }
    edges { node { objectType content(country: $country, language: $language) { externalIds { tmdbId } }
      offers(country: $country, platform: WEB) { monetizationType audioLanguages standardWebURL package { clearName } } } } } }`

/** Ein Angebot je Anbieter und Art; `de` = JustWatch führt eine deutsche Tonspur, `url` = Seite des Films dort (`adresseVon`). */
export interface FilmAngebot {
  anbieter: string
  art: string
  url?: string
  de?: true
}

interface Knoten {
  objectType: string
  content?: { externalIds?: { tmdbId?: string | number | null } | null } | null
  offers?: { monetizationType: string; audioLanguages?: string[] | null; standardWebURL?: string | null; package?: { clearName?: string } | null }[] | null
}

interface Seite {
  errors?: { message: string }[]
  data?: { popularTitles?: { totalCount?: number; pageInfo: { endCursor: string; hasNextPage: boolean }; edges: { node: Knoten }[] } }
}

const ZEITRAEUME: [number, number][] = [
  [1890, 1969], [1970, 1989], [1990, 1999], [2000, 2004], [2005, 2008], [2009, 2011], [2012, 2013], [2014, 2015],
  [2016, 2017], [2018, 2019], [2020, 2021], [2022, 2023], [2024, 2024], [2025, 2025], [2026, 2040],
]

type Angebot = NonNullable<Knoten['offers']>[number]

/** Kampagnen- und Partnerkennungen, die JustWatch an Apple TV (`at`, `ct`, `its…`), ZDF und Paramount+ hängt; die übrigen kennt `stripAffiliate`. */
const KAMPAGNE = ['at', 'ct', 'itscg', 'itsct', 'at_medium', 'at_campaign', 'searchReferral']

function ohneKampagne(url: string): string {
  const u = new URL(stripAffiliate(url))
  for (const name of KAMPAGNE) u.searchParams.delete(name)
  return u.toString()
}

/**
 * Die Seite des Films beim Anbieter. Dienste mit eigener Plattform behalten sie, wie JustWatch sie nennt. Bei allen anderen (Kauf, Leihe, kleine
 * Abos; 28.12.2026) nur, was ein Besucher als Weg brauchen kann: digital (keine Disc-Händler), kein Kino, kein Live-Kanal (`FAST` führt auf das
 * TV-Programm), keine Suche und keine Fassung, deren Tonspuren JustWatch ohne Deutsch aufzählt. Fehlt die Angabe, bleibt die Adresse.
 */
function adresseVon(o: Angebot, anbieter: string): string | undefined {
  const url = o.standardWebURL
  if (!url || plattformVon(anbieter)) return url ?? undefined
  if (o.monetizationType === 'CINEMA' || o.monetizationType === 'FAST' || PHYSISCHE_SHOPS.test(anbieter) || istAmazonMxPlayer(anbieter)) return undefined
  if (o.audioLanguages?.length && !o.audioLanguages.includes('de')) return undefined
  return URL.canParse(url) && !istSuchadresse(url) ? ohneKampagne(url) : undefined
}

/** Je Anbieter und Art eine Zeile; deutsch, wenn irgendeine Auflösung deutschen Ton meldet. */
export function angeboteVon(offers: Knoten['offers']): FilmAngebot[] {
  const karte = new Map<string, FilmAngebot>()
  for (const o of offers ?? []) {
    const anbieter = o.package?.clearName
    if (!anbieter) continue
    const schluessel = `${anbieter}|${o.monetizationType}`
    const a = karte.get(schluessel) ?? { anbieter, art: o.monetizationType }
    const url = a.url ?? adresseVon(o, anbieter)
    if (url) a.url = url
    if (o.audioLanguages?.includes('de')) a.de = true
    karte.set(schluessel, a)
  }
  return [...karte.values()].sort((a, b) => `${a.anbieter}|${a.art}`.localeCompare(`${b.anbieter}|${b.art}`))
}

export function jeTmdbKennung(knoten: Knoten[]): Map<number, FilmAngebot[]> {
  const karte = new Map<number, FilmAngebot[]>()
  for (const k of knoten) {
    const id = Number(k.content?.externalIds?.tmdbId)
    if (k.objectType === 'MOVIE' && id > 0) karte.set(id, angeboteVon(k.offers))
  }
  return karte
}

export interface Welt {
  abruf: typeof fetchJson
  pause: () => Promise<void>
}

/** Der ganze Katalog; wirft bei einer Fehlerantwort, damit ein halber Katalog nie als ganzer gilt. */
export async function holeFilmkatalog(w: Welt = { abruf: fetchJson, pause: () => sleep(1000) }): Promise<Map<number, FilmAngebot[]>> {
  const alle: Knoten[] = []
  for (const [min, max] of ZEITRAEUME) {
    let after: string | undefined
    const vorher = alle.length
    let soll = 0
    do {
      const j = await w.abruf<Seite>(ENDPUNKT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': UA },
        body: JSON.stringify({ query: FRAGE, variables: { country: 'DE', language: 'de', after, filter: { objectTypes: ['MOVIE'], genres: ['ani'], releaseYear: { min, max } } } }),
      })
      const p = j.data?.popularTitles
      if (j.errors?.length || !p) throw new Error(`JustWatch-Filmkatalog: ${j.errors?.[0]?.message ?? 'Antwort ohne Titel'}`)
      alle.push(...p.edges.map((e) => e.node))
      soll = p.totalCount ?? 0
      after = p.pageInfo.hasNextPage ? p.pageInfo.endCursor : undefined
      await w.pause()
    } while (after)
    /* Ein abgeschnittener Zeitraum sähe sonst wie ein vollständiger aus; 2 % Spiel, weil sich der Katalog während des Blätterns ändert. */
    if (alle.length - vorher < soll * 0.98) throw new Error(`JustWatch-Filmkatalog: ${min}–${max} liefert ${alle.length - vorher} von ${soll}`)
  }
  return jeTmdbKennung(alle)
}
