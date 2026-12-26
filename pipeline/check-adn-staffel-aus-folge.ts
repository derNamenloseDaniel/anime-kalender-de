/**
 * Der ADN-Weg einer zweiten Staffel führt auf Staffel 2, auch wenn ADN beide Staffeln unter einer Staffelkennung führt (25.12.2026, Dan Da Dan Staffel 2,
 * ADN 1160: beide `dandadan_tv`). Der Termin entsteht aus einem Block über beide Staffeln und behält seinen Slug `…-s1-…`; Weg und Erklärung nennen die
 * Staffel der verlinkten Folge. Läuft über die echten Bauschritte `ergaenzeAdnTitel` und `werteWeitereQuellenAus` gegen eine Kulisse (`AK_ROOT`).
 * Aufruf: `npx tsx pipeline/check-adn-staffel-aus-folge.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Release, Title } from '../shared/types.ts'
import type { AdnEpisode, AdnShow } from './lib/adn.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'adn-staffel-aus-folge-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'adn-raw'), { recursive: true })
const schreibWurzel = join(wurzel, 'geschrieben')
mkdirSync(join(schreibWurzel, 'data'), { recursive: true })

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

/* 9935 steht nur im Archiv, nicht im Katalog. 9931: beide Staffeln unter einer Kennung. 9932: zwei Kennungen. 9933: Staffeln mit Namen, durchgezählt, ein Titel. 9934: Folgen nicht im Archiv. */
const [EINS, ZWEI, FILM_REIHE, GETRENNT_1, GETRENNT_2, SAGA, FEHLT_1, FEHLT_2, NUR_WEG, GANZ] = [900401, 900402, 900403, 900411, 900412, 900421, 900431, 900432, 900441, 900451]
const titel = (id: number, reihe: number, name: string, episodes: number, jpYear: number, format = 'TV'): Title =>
  ({ id, titleRomaji: name, format, episodes, jpYear, franchiseId: reihe, keywords: [], genres: [], streams: [] }) as unknown as Title
const adresse = (show: number, nr: number): string => `https://animationdigitalnetwork.com/de/video/${show}-kulisse/${show * 100 + nr}-folge-${nr}`
const folgen = (show: number, von: number, bis: number, season: string, kennung: string): AdnEpisode[] =>
  Array.from({ length: bis - von + 1 }, (_, i) => ({
    date: new Date(Date.UTC(2024, 9, 3) + 7 * 864e5 * (von + i)).toISOString().slice(0, 10),
    time: '18:00',
    episode: von + i,
    url: adresse(show, von + i),
    season,
    seasonReference: kennung,
    type: 'EPS',
  })) as unknown as AdnEpisode[]
const serie = (showId: number, title: string, episodes: AdnEpisode[]): AdnShow => ({ showId, title, url: '', episodes, batch: false, fromCatalog: true }) as AdnShow
const shows = [
  serie(9931, 'Kulisse Eins', [...folgen(9931, 1, 6, '1', 'eins_tv'), ...folgen(9931, 7, 12, '2', 'eins_tv')]),
  serie(9932, 'Kulisse Getrennt', [...folgen(9932, 1, 6, '1', 'getrennt_tv1'), ...folgen(9932, 7, 13, '2', 'getrennt_tv2')]),
  serie(9933, 'Kulisse Saga', [...folgen(9933, 1, 5, 'Saga 1 : Anfang', 'saga_tv'), ...folgen(9933, 6, 10, 'Saga 2 : Ende', 'saga_tv')]),
  serie(9936, 'Kulisse Ganz', [...folgen(9936, 1, 6, '1', 'ganz_tv'), ...folgen(9936, 7, 12, '2', 'ganz_tv')]),
  serie(9934, 'Kulisse Fehlt', [...folgen(9934, 1, 6, '1', 'fehlt_tv'), ...folgen(9934, 7, 12, '2', 'fehlt_tv')]),
]
const nurArchiv = serie(9935, 'Kulisse Nur Weg', folgen(9935, 1, 6, '1', 'weg_tv'))
for (const s of [...shows.filter((x) => x.showId !== 9934), nurArchiv]) {
  const videos = s.episodes.map((e) => ({ id: s.showId * 100 + e.episode!, url: e.url, season: e.season, languages: ['vostde', 'vde'], type: 'EPS' }))
  writeFileSync(join(wurzel, 'data', 'adn-raw', `${s.showId}.json.gz`), gzipSync(JSON.stringify({ showId: s.showId, videos })))
}
writeFileSync(join(wurzel, 'data', 'adn-catalog.json'), JSON.stringify({ scrapedAt: '2026-12-25T05:00:00Z', window: { from: '', to: '' }, shows }))
writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
/* Handzuordnung: sie gilt, wo kein Termin die Staffel nennt (NUR_WEG), und verliert gegen die Staffel aus dem Termin (EINS). */
writeFileSync(join(wurzel, 'data', 'adn-staffelzuordnung.yaml'), `${NUR_WEG}: 1\n${EINS}: 2\n`)
for (const leer of ['kino-ankuendigungen.yaml', 'ankuendigungen.yaml', 'offizielle-meldungen.yaml', 'folgen-hinweise.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')

const { ergaenzeAdnTitel } = await import('./bau/07-adn.ts')
const { werteWeitereQuellenAus } = await import('./bau/09-5-weitere-quellen.ts')
const { normalizeTitle } = await import('./lib/crunchyroll.ts')

const alle = [
  titel(EINS, EINS, 'Kulisse Eins', 6, 2024), titel(ZWEI, EINS, 'Kulisse Eins 2', 6, 2025), titel(FILM_REIHE, EINS, 'Kulisse Eins Film', 1, 2025, 'MOVIE'),
  titel(GETRENNT_1, GETRENNT_1, 'Kulisse Getrennt', 6, 2024), titel(GETRENNT_2, GETRENNT_1, 'Kulisse Getrennt 2', 7, 2025),
  titel(SAGA, SAGA, 'Kulisse Saga', 10, 2024),
  titel(GANZ, GANZ, 'Kulisse Ganz', 12, 2024),
  titel(FEHLT_1, FEHLT_1, 'Kulisse Fehlt', 6, 2024), titel(FEHLT_2, FEHLT_1, 'Kulisse Fehlt 2', 6, 2025),
  { ...titel(NUR_WEG, NUR_WEG, 'Kulisse Nur Weg', 6, 2024), streams: [{ platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/9935-kulisse' }] } as Title,
]
try {
  const titles = new Map(alle.map((t) => [t.id, t]))
  const releases: Release[] = []
  ergaenzeAdnTitel({ titles, releases, titleByName: new Map(alle.map((t) => [normalizeTitle(t.titleRomaji!), t])), seenSlugs: new Set() })
  const meldungen: string[] = []
  const echt = console.log
  console.log = (...t: unknown[]) => void meldungen.push(t.join(' '))
  try {
    werteWeitereQuellenAus({ releases, titles, adnKatalog: { scrapedAt: '', window: { from: '', to: '' }, shows }, adnVerweiseErgaenzt: 7, verweiseEntfernt: [], schreibWurzel })
  } finally {
    console.log = echt
  }
  const termin = (id: number) => releases.find((r) => r.titleId === id)
  const weg = (id: number) => titles.get(id)!.streams.filter((s) => s.platform === 'adn').map((s) => s.url.split('/video/')[1])

  console.log('\nBeide Staffeln unter einer ADN-Kennung')
  pruefe('Staffel 1 führt auf Staffel 1', weg(EINS), ['9931-kulisse?s=1'])
  pruefe('Staffel 2 führt auf Staffel 2', weg(ZWEI), ['9931-kulisse?s=2'])
  pruefe('die Termine nennen die Staffel ihrer Folgen', [EINS, ZWEI].map((id) => termin(id)?.herkunft), ['ADN führt diese Staffel als Folgen 1–6 der ADN-Staffel 1.', 'ADN führt diese Staffel als Folgen 7–12 der ADN-Staffel 2.'])
  pruefe('die Adresse des Termins wandert nicht (Slug bleibt)', termin(ZWEI)?.slug, `adn-9931-s1-20241010-${ZWEI}`)
  const { staffelnAusAdnSlugs } = await import('./bau/09-5-2-adn-adressen.ts')
  const { ladeAdnArchiv, staffelDerFolge } = await import('./lib/adn-sprachen.ts')
  const adnArchiv = ladeAdnArchiv()
  const { ausRelease } = staffelnAusAdnSlugs({ releases, adnArchiv })
  pruefe('Staffel einer Folge: Nummer ja, Name, fremde Folge und Serienadresse nein', [adresse(9931, 7), adresse(9933, 2), adresse(9934, 7), 'https://animationdigitalnetwork.com/de/video/9931-kulisse', undefined].map((u) => staffelDerFolge(adnArchiv, u)), ['2', undefined, undefined, undefined, undefined])
  pruefe('je Titel Serie und Staffel', [EINS, ZWEI, SAGA].map((id) => ausRelease.get(id)), [{ show: 9931, staffel: '1' }, { show: 9931, staffel: '2' }, { show: 9933 }])
  console.log('\nWas sich nicht ändern darf')
  pruefe('getrennte Kennungen: wie bisher', [GETRENNT_1, GETRENNT_2].map(weg), [['9932-kulisse?s=1'], ['9932-kulisse?s=2']])
  pruefe('Staffeln mit Namen an einem Titel: der Weg nennt keine', weg(SAGA), ['9933-kulisse'])
  pruefe('zwei ADN-Staffeln an einem Titel (Eyeshield 21): der Weg nennt keine', weg(GANZ), ['9936-kulisse'])
  pruefe('Folge nicht im Archiv: die Staffel aus dem Slug bleibt', weg(FEHLT_2), ['9934-kulisse?s=1'])

  console.log('\nOhne Termin nennt die Handzuordnung die Staffel')
  pruefe('der Weg ohne Termin bekommt die Staffel aus `adn-staffelzuordnung.yaml`', weg(NUR_WEG), ['9935-kulisse?s=1'])
  pruefe('das Archiv belegt Deutsch an einem Weg ohne Termin', titles.get(NUR_WEG)!.streams.map((s) => s.dub), [true])
  const gedaechtnis = JSON.parse(readFileSync(join(schreibWurzel, 'data', 'adn-vde-historie.json'), 'utf8')) as { serien: object }
  pruefe('das Gedächtnis landet in der Schreibwurzel', Object.keys(gedaechtnis.serien), ['9931', '9932', '9933', '9935', '9936'])
  pruefe('der Lauf nennt die Wege aus Terminen', meldungen.some((m) => m.endsWith(' 7 ADN-Verweise aus ADN-Terminen angelegt')), true)

  const { adnHinweis } = await import('./bau/titel-hilfen.ts')
  const hinweis = (episodes: AdnEpisode[], adnVon: number, adnBis: number) => adnHinweis({ episodes } as never, { adnVon, adnBis }, 2, adnBis - adnVon + 1, undefined, undefined)
  const zwei = shows[0]!.episodes
  pruefe('ein Abschnitt über beide Staffeln nennt beide', hinweis(zwei, 1, 12), 'ADN führt diese Staffel als Folgen 1–12 der ADN-Staffel 1 und 2.')
  pruefe('die Grenzfolgen gehören dazu, die danach nicht', [hinweis(zwei, 6, 6), hinweis(zwei, 7, 7), hinweis(zwei, 6, 7)].map((x) => /ADN-Staffel ([^.]*)\./.exec(x!)?.[1]), ['1', '2', '1 und 2'])
  pruefe('ohne Staffelangabe steht ein Fragezeichen', hinweis(zwei.map(({ season: _, ...e }) => e as AdnEpisode), 1, 6), 'ADN führt diese Staffel als Folgen 1–6 der ADN-Staffel ?.')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(fehler ? `\nADN-Staffel aus der Folge: ${fehler} Fälle rot` : '\nADN-Staffel aus der Folge: alle Fälle grün')
process.exit(fehler ? 1 : 0)
