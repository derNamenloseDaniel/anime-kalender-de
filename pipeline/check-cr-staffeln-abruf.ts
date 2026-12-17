/**
 * Zusicherung: Ein Folgenseiten-Abruf mit weniger Staffeln überstimmt den vollen Serienabruf nicht (N-468, K-ON GXJHM3N2E: der Abruf der Folge 27
 * vom 30.11.2026 führt nur „K-On!: Season 2" mit 1 Folge, der Serienabruf vom 17.09.2026 zwei Staffeln — mit der einen Staffel galten 5680 und 7791
 * als fremd, und `entferneFremdeNachStaffeln` nahm ihnen den Crunchyroll-Weg). Läuft in `check:logic`.
 */
import { entferneFremdeNachStaffeln, waehleStaffeln, type CrAbruf } from './bau/cr-serie-geteilt.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const namen = (m: Map<string, { name: string; folgen: number }[]>, id: string): string[] => (m.get(id) ?? []).map((s) => `${s.name}:${s.folgen}`)

/* Form wie `data/crunchyroll-dub.json` (K-ON: Serienseite vom 17.09.2026, Folgenseiten vom 30.11.2026). */
const SERIE = 'https://www.crunchyroll.com/de/series/GXJHM3N2E/k-on'
const FOLGE = 'https://www.crunchyroll.com/k-on/episode-27-809423?ssid=397229'
const FOLGE_OHNE_SSID = 'https://www.crunchyroll.com/de/haikyu/haikyu-movies-haikyu-the-movie-talent-and-sense-779531'
const VOLL = [{ name: 'K-ON!! (German Dub)', folgen: 27 }, { name: 'K-ON! The Movie', folgen: 2 }]
const TEIL = [{ name: 'K-On!: Season 2', folgen: 1 }]
const abruf = (url: string, geprueftAm: string, staffeln: { name: string; folgen: number }[], seriesId = 'GXJHM3N2E'): CrAbruf => ({ seriesId, url, geprueftAm, staffeln })

console.log('K-ON: jüngerer Folgenseiten-Abruf mit einer Staffel gegen älteren Serienabruf mit zwei')
const kon = waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf(FOLGE, '2026-11-30', TEIL), abruf(FOLGE, '2026-11-30', TEIL)])
pruefe('es gelten die zwei Staffeln des Serienabrufs', namen(kon, 'GXJHM3N2E').join('|') === 'K-ON!! (German Dub):27|K-ON! The Movie:2', namen(kon, 'GXJHM3N2E'))
pruefe('die Reihenfolge der Abrufe in der Datei ändert nichts', namen(waehleStaffeln([abruf(FOLGE, '2026-11-30', TEIL), abruf(SERIE, '2026-09-17', VOLL)]), 'GXJHM3N2E').length === 2)
pruefe('Folgenseite ohne ssid (Ziffernende) gilt auch als Teilabruf', namen(waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf(FOLGE_OHNE_SSID, '2026-11-30', TEIL)]), 'GXJHM3N2E').length === 2)
pruefe('/watch/-Adresse gilt auch als Teilabruf', namen(waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf('https://www.crunchyroll.com/de/watch/G14U4XQK7', '2026-11-30', TEIL)]), 'GXJHM3N2E').length === 2)
const teilMit = (url: string): number => namen(waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf(url, '2026-11-30', TEIL)]), 'GXJHM3N2E').length
pruefe('nur ?ssid= erkennt die Folgenseite', teilMit('https://www.crunchyroll.com/k-on/seite?ssid=397229') === 2)
pruefe('nur /episode- erkennt die Folgenseite', teilMit('https://www.crunchyroll.com/de/k-on/episode-27-finale') === 2)
pruefe('Serienseite mit Slug ohne Ziffernende ist keine Folgenseite', teilMit('https://www.crunchyroll.com/de/series/GXJHM3N2E/k-on') === 1)
pruefe('Serienseite mit kurzer Zahl im Slug ist keine Folgenseite', teilMit('https://www.crunchyroll.com/de/series/GXJHM3N2E/k-on-2') === 1)
const serieZuletzt = waehleStaffeln([abruf(FOLGE, '2026-11-30', TEIL), abruf(SERIE, '2026-10-28', VOLL), abruf(SERIE, '2026-09-17', [VOLL[0]!])])
pruefe('von zwei Serienabrufen zählt der jüngere, auch wenn der ältere später in der Datei steht', namen(serieZuletzt, 'GXJHM3N2E').length === 2, namen(serieZuletzt, 'GXJHM3N2E'))
const serieSpaeter = waehleStaffeln([abruf(SERIE, '2026-09-17', [VOLL[0]!]), abruf(SERIE, '2026-10-28', VOLL), abruf(FOLGE, '2026-11-30', TEIL)])
pruefe('von zwei Serienabrufen zählt der jüngere, auch wenn er in der Datei später steht (Teilabruf als jüngster)', namen(serieSpaeter, 'GXJHM3N2E').length === 2, namen(serieSpaeter, 'GXJHM3N2E'))

console.log('Gegenfälle: der jüngere Abruf gilt weiter')
const gleicherTag = waehleStaffeln([abruf(SERIE, '2026-09-17', [VOLL[0]!]), abruf(SERIE, '2026-09-17', VOLL)])
pruefe('gleicher Tag: der erste Abruf bleibt (wie bisher)', namen(gleicherTag, 'GXJHM3N2E').length === 1, namen(gleicherTag, 'GXJHM3N2E'))
const neuerVoll = waehleStaffeln([abruf(SERIE, '2026-09-17', [VOLL[0]!]), abruf(SERIE, '2026-10-28', VOLL)])
pruefe('jüngerer voller Serienabruf ersetzt den älteren', namen(neuerVoll, 'GXJHM3N2E').length === 2, namen(neuerVoll, 'GXJHM3N2E'))
const weniger = waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf(SERIE, '2026-10-28', [VOLL[0]!])])
pruefe('jüngerer Serienabruf mit weniger Staffeln gilt (Crunchyroll hat sie genommen)', namen(weniger, 'GXJHM3N2E').join('|') === 'K-ON!! (German Dub):27', namen(weniger, 'GXJHM3N2E'))
const folgeGleich = waehleStaffeln([abruf(SERIE, '2026-09-17', [VOLL[0]!]), abruf(FOLGE, '2026-11-30', [{ name: 'K-ON!! (German Dub)', folgen: 26 }])])
pruefe('Folgenseite mit ebenso vielen Staffeln wie die Serienseite gilt (jüngster)', namen(folgeGleich, 'GXJHM3N2E').join('|') === 'K-ON!! (German Dub):26', namen(folgeGleich, 'GXJHM3N2E'))
const folgeMehr = waehleStaffeln([abruf(SERIE, '2026-09-17', [VOLL[0]!]), abruf(FOLGE, '2026-11-30', VOLL)])
pruefe('Folgenseite mit mehr Staffeln als die Serienseite gilt', namen(folgeMehr, 'GXJHM3N2E').length === 2)
const nurFolgen = waehleStaffeln([abruf(FOLGE, '2026-10-01', VOLL), abruf(FOLGE, '2026-11-30', TEIL)])
pruefe('ohne Serienabruf gilt der jüngste Folgenabruf', namen(nurFolgen, 'GXJHM3N2E').join('|') === 'K-On!: Season 2:1', namen(nurFolgen, 'GXJHM3N2E'))
const zwei = waehleStaffeln([abruf(SERIE, '2026-09-17', VOLL), abruf(FOLGE, '2026-11-30', TEIL, 'GANDERE'), abruf(SERIE, '2026-09-17', TEIL, 'GANDERE')])
pruefe('die Wahl gilt je Serie', namen(zwei, 'GXJHM3N2E').length === 2 && namen(zwei, 'GANDERE').join('|') === 'K-On!: Season 2:1', [namen(zwei, 'GXJHM3N2E'), namen(zwei, 'GANDERE')])

console.log('K-ON am Bau: Serie (27 Folgen) und Film behalten den Weg, den der Teilabruf allein ihnen nähme')
const titel = (id: number, episodes: number, titleEn: string, titleRomaji: string): Title =>
  ({ id, episodes, titleEn, titleRomaji, streams: [{ platform: 'crunchyroll', url: SERIE, dub: true, sharedWith: 4 }] }) as unknown as Title
const kennungVon = (u: string): string | undefined => (u === SERIE ? 'GXJHM3N2E' : undefined)
const bau = (staffeln: Map<string, { name: string; folgen: number }[]>): number[] => {
  const t = new Map([
    [7791, titel(7791, 27, 'K-ON!! Season 2', 'K-ON!!')],
    [9734, titel(9734, 1, 'K-ON! Season 2: Plan!', 'K-ON!!: Keikaku!')],
    [9000, titel(9000, 2, 'K-ON! The Movie', 'K-ON! The Movie')],
  ])
  entferneFremdeNachStaffeln(t, kennungVon, staffeln)
  return [...t.values()].filter((x) => x.streams.some((s) => s.platform === 'crunchyroll')).map((x) => x.id).sort((a, b) => a - b)
}
const mitFix = bau(kon)
pruefe('Serie 27 Folgen und Film behalten den Weg, Season 2: Plan! (1 Folge) nicht', mitFix.join(',') === '7791,9000', mitFix)
pruefe('Kontrolle: der Teilabruf allein (alter Stand) nähme der Serie den Weg', bau(new Map([['GXJHM3N2E', TEIL]])).join(',') === '9734', bau(new Map([['GXJHM3N2E', TEIL]])))

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-cr-staffeln-abruf: ok')
