import { leseAuslieferbarePatchnotes } from '../lib/patchnotes.ts'
import { ergaenzeStudiosAusArchiv } from './studio-aus-archiv.ts'
import { ladeStudioVonHand, setzeStudiosVonHand } from '../lib/studio-von-hand.ts'
import { type DataMeta, type Title, type Release, type ReleaseEvent } from '../../shared/types.ts'

/**
 * Die Jahre des Filters, neueste zuerst, ohne Lücke: Ein Titel ohne Termin filtert über sein Erscheinungsjahr (`wege-filter.ts`). Nur die Jahre
 * mit Termin ließen 2012 bis 2014 und 2018 aus, obwohl 834 Titel aus diesen Jahren kommen (28.12.2026).
 */
export function jahreOhneLuecke(jahre: number[]): number[] {
  if (!jahre.length) return []
  const [von, bis] = [Math.min(...jahre), Math.max(...jahre)]
  return Array.from({ length: bis - von + 1 }, (_, i) => bis - i)
}

/** Ab hier zählt der Filter einzeln, davor stehen Jahrzehnte (`web/src/lib/jahr-filter.ts`). */
const ERSTES_EINZELJAHR = 2000

/** Die einzelnen Jahre des Filters: immer bis 2000 zurück, auch wenn der älteste Termin jünger oder älter ist. */
export const jahreImFilter = (termine: number[]): number[] => jahreOhneLuecke([ERSTES_EINZELJAHR, ...termine]).filter((j) => j >= ERSTES_EINZELJAHR)

/** Die Anbieter des Kalenderfilters und der Abos: nur wer einen Termin im Kalender hat. Anbieter, die Titel nur als Weg nennen, ergänzt die Datenbank (`anbieterDerDatenbank`). */
export function anbieterMitTermin(releases: Pick<Release, 'platform'>[], events: Pick<ReleaseEvent, 'platform'>[]): Release['platform'][] {
  const mitTermin = new Set(events.map((e) => e.platform))
  return [...new Set(releases.map((r) => r.platform))].filter((p) => mitTermin.has(p))
}

export function baueMeta({ titles, releases, events, motnBelege }: {
  titles: Map<number, Title>
  releases: Release[]
  events: ReleaseEvent[]
  motnBelege: number
}) {
  setzeStudiosVonHand(titles, ladeStudioVonHand()) // Handbeleg vor dem Archiv
  ergaenzeStudiosAusArchiv(titles) // vor der Auslieferung (13-2): `slim` kopiert die Felder
  const allTitles = [...titles.values()]
  const genres = [...new Set(allTitles.flatMap((t) => t.genres))].sort((a, b) => a.localeCompare(b, 'de'))
  const keywords = [...new Set([...allTitles.flatMap((t) => t.keywords), 'Cartoon'])].sort((a, b) => a.localeCompare(b, 'de'))
  const platforms = anbieterMitTermin(releases, events)
  const years = jahreImFilter(releases.map((r) => r.year))

  // Bezugsquellen jenseits der neun bekannten Plattformen — maxdome, Apple TV,
  // Videobuster und die Prime-Video-Kanäle. Nach Häufigkeit sortiert, nicht
  // alphabetisch: Wer nach einem Anbieter filtert, sucht zuerst die großen, und
  // eine Liste von 42 Einträgen liest niemand von A bis Z durch.
  const providerCount = new Map<string, number>()
  for (const t of allTitles) {
    for (const w of t.watchLinks ?? []) providerCount.set(w.name, (providerCount.get(w.name) ?? 0) + 1)
  }
  const providers = [...providerCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'))
    .map(([name]) => name)

  const meta: DataMeta = {
    generatedAt: new Date().toISOString(),
    titleCount: allTitles.length,
    belegtCount: 0, // wie releaseCount erst nach der Auslieferung bekannt (13-5-kerndateien)
    releaseCount: releases.length,
    eventCount: events.length,
    genres,
    keywords,
    platforms,
    providers,
    years,
    patchnotesStand: leseAuslieferbarePatchnotes()[0]?.datum,
    attribution: [
      'Dub-Daten: MyDubList (https://mydublist.com) — CC BY 4.0',
      'Metadaten: AniList (https://anilist.co)',
      'FSK, Vorschaubilder & Anbieter: TMDB (https://www.themoviedb.org), Anbieterdaten von JustWatch',
      'Deutsche Inhaltsangaben, Bewertung, Schlagworte & Bezugsquellen: aniSearch (https://www.anisearch.de)',
      'ID-Zuordnung: anime-offline-database (https://github.com/manami-project/anime-offline-database) — ODbL v1.0',
      'Termine: aniSearch, Anime2You — siehe Quellenangabe je Eintrag',
      /*
        Die Markenzeichen an den Anbieter-Pillen. simple-icons steht unter CC0, verlangt
        also keine Nennung — genannt wird trotzdem, weil die Zeichen fremde Marken sind
        und der Leser wissen soll, woher sie stammen und wem sie gehören.
      */
      'Markenzeichen der Anbieter: simple-icons (https://simpleicons.org) — CC0, Wikimedia Commons (https://commons.wikimedia.org) — gemeinfrei, ADN-Wortmarke aus der französischen Wikipedia, maxdome-Zeichen nach „Maxdome Logo (2021)“ von videociety GmbH (CC BY-SA 4.0, zugeschnitten); die Marken gehören ihren Inhabern',
      /**
       * Pflicht, nicht Höflichkeit — und deshalb an dieselbe Zahl gebunden.
       *
       * Die Nutzungsbedingungen der Streaming Availability API verlangen einen
       * für Nutzer sichtbaren Hinweis mit Link. Er steht hier bedingt, damit
       * beides zusammen wahr bleibt: Ohne Hinweis kommt keine Angabe dieser
       * Quelle auf die Seite, und ohne eine solche Angabe nennen wir keine
       * Quelle, die wir gar nicht benutzt haben.
       */
      ...(motnBelege
        ? [
            'Welche Folgen auf Netflix eine deutsche Tonspur haben: Streaming Availability API ' +
              '(https://www.movieofthenight.com/about/api)',
          ]
        : []),
    ],
  }
  return { allTitles, meta, platforms, genres, keywords }
}
