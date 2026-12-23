/**
 * Zusicherungen zu `bau/adn-kuratiert-ton.ts` (14.10.2026, 86 EIGHTY-SIX): Ein kuratierter ADN-Termin, zu dem ADN am Starttag eine Folge mit `vde` führt,
 * gibt dem Titel einen ADN-Weg mit `dub: true`. Ohne das blieb der Weg bei „Ton offen“ (Weg aus einem Termin), obwohl alle 23 Folgen `vde` tragen.
 */
import { adnShowsAusKalenderUndKatalog, belegeTonKuratierterAdnTermine } from './bau/adn-kuratiert-ton.ts'
import { ergaenzeWegeAusTerminen } from './bau/11-7-wege-aus-terminen.ts'
import { ADN_CALENDAR_URL, adnKatalogUrl } from './bau/grundlagen.ts'
import type { AdnData, AdnShow } from './lib/adn.ts'
import type { Release, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-10-14'
const SERIE = 'https://animationdigitalnetwork.com/de/video/1423-eighty-six'
const show = (showId: number, daten: string[], season: string | null = '1'): AdnShow =>
  ({ showId, title: 'x', url: `https://animationdigitalnetwork.com/de/video/${showId}`, episodes: daten.map((date) => ({ date, season: season ?? undefined })), batch: true }) as unknown as AdnShow
const titel = (id: number, streams: Title['streams'] = []): Title => ({ id, streams }) as unknown as Title
const termin = (extra: Partial<Release> = {}): Release =>
  ({ slug: 'adn-1423-s1-20261008-k', titleId: 1, platform: 'adn', platformUrl: SERIE, schedule: { firstEpisodeDate: '2026-10-08' }, ...extra }) as unknown as Release
const lauf = (release: Release, titles: Title[], shows: AdnShow[]) => {
  const karte = new Map(titles.map((t) => [t.id, t]))
  return { n: belegeTonKuratierterAdnTermine([release], karte, shows, HEUTE), karte }
}

console.log('\nvde am Starttag:')
{
  const { n, karte } = lauf(termin(), [titel(1)], [show(1423, ['2026-10-08', '2026-10-15'])])
  const weg = karte.get(1)!.streams[0]
  pruefe('Titel bekommt den ADN-Weg mit dub: true', n === 1 && weg?.platform === 'adn' && weg.dub === true, karte.get(1)!.streams)
  pruefe('Die Titelseite des Termins bleibt die Adresse', weg?.url === SERIE, weg)
  pruefe('Ein Weg aus einem Termin ist es nicht (kein Tonurteil mit Herkunft Termin)', weg?.herkunft === undefined, weg)
  const ohneAdresse = lauf(termin({ platformUrl: 'https://animationdigitalnetwork.com/de/video/1423-eighty-six/32631-folge-1' }), [titel(1)], [show(1423, ['2026-10-08'])])
  pruefe('Auch eine Folgenadresse nennt die Serie', ohneAdresse.n === 1)
}

console.log('\nKein Beleg:')
{
  pruefe('Kein vde am Starttag: nichts', lauf(termin(), [titel(1)], [show(1423, ['2026-10-09'])]).n === 0)
  pruefe('Serie nicht in den ADN-Daten: nichts', lauf(termin(), [titel(1)], [show(1, ['2026-10-08'])]).n === 0)
  pruefe('Starttag in der Zukunft (angekündigt): nichts', lauf(termin({ schedule: { firstEpisodeDate: '2026-10-29' } as never }), [titel(1)], [show(1423, ['2026-10-29'])]).n === 0)
  pruefe('Suchadresse ohne Kennung: nichts', lauf(termin({ platformUrl: 'https://animationdigitalnetwork.com/de/search?q=x' }), [titel(1)], [show(1423, ['2026-10-08'])]).n === 0)
  pruefe('Anderer Anbieter: nichts', lauf(termin({ platform: 'netflix' as never }), [titel(1)], [show(1423, ['2026-10-08'])]).n === 0)
  pruefe('Titel unbekannt: nichts', lauf(termin({ titleId: 99 }), [titel(1)], [show(1423, ['2026-10-08'])]).n === 0)
}

console.log('\nStaffel (die Kennung ist ein Franchise, 14.10.2026):')
{
  const andereStaffel = show(1423, ['2026-10-08'], '2')
  pruefe('vde einer anderen Staffel am Starttag belegt nichts (kuratierter OmU-Start)', lauf(termin(), [titel(1)], [andereStaffel]).n === 0)
  const gemischt = lauf(termin(), [titel(1)], [{ ...show(1423, ['2026-10-08'], '2'), episodes: [...andereStaffel.episodes, ...show(1423, ['2026-10-08'], '1').episodes] } as AdnShow])
  pruefe('vde der eigenen Staffel am selben Tag genügt, auch neben einer anderen', gemischt.n === 1)
  pruefe('Staffel aus ?s= der Adresse', lauf(termin({ slug: 'k', platformUrl: `${SERIE}?s=2` }), [titel(1)], [andereStaffel]).n === 1)
  pruefe('Weder Slug noch Adresse nennen die Staffel: kein Schluss', lauf(termin({ slug: 'k' }), [titel(1)], [show(1423, ['2026-10-08'])]).n === 0)
  pruefe('Folge ohne Staffel: kein Schluss', lauf(termin(), [titel(1)], [show(1423, ['2026-10-08'], null)]).n === 0)
}

console.log('\nHandtermin ohne Staffel (Durarara!!, 23.12.2026):')
{
  const QUELLE = 'https://gw.api.animationdigitalnetwork.com/show/1423'
  const benannt = (extra: Partial<Title>): Title => ({ id: 1, streams: [], ...extra }) as unknown as Title
  const serie = (staffel = '1', name = 'DURARARA!!') => ({ ...show(1423, ['2026-10-08'], staffel), title: name, originalTitle: 'Durarara!!' }) as AdnShow
  const ohne = (extra: Partial<Release> = {}) => termin({ slug: 'auto-1-adn', ...extra })
  const termin1 = ohne({ sources: ['https://a/'] })
  const de = lauf(termin1, [benannt({ titleDe: 'Durarara!!' })], [serie()])
  pruefe('Name gleich Serie, Staffel 1 hat vde am Starttag: belegt', de.n === 1)
  pruefe('ohne Staffel kein Weg so früh (Händler-Links gehen nur an Titel ohne Weg, Angel Beats!)', de.karte.get(1)!.streams.length === 0, de.karte.get(1)!.streams)
  pruefe('die Folgenliste steht als Quelle dazu', termin1.sources.join() === `https://a/,${ADN_CALENDAR_URL}`, termin1.sources)
  const ausKatalog = ohne()
  lauf(ausKatalog, [benannt({ titleDe: 'Durarara!!' })], [{ ...serie(), fromCatalog: true }])
  pruefe('aus dem Katalog: die Katalog-Folgenliste als Quelle', ausKatalog.sources?.join() === adnKatalogUrl(1423), ausKatalog.sources)
  const schonWeg = ohne()
  pruefe('ein vorhandener Weg hindert den Beleg am Termin nicht', lauf(schonWeg, [benannt({ titleDe: 'Durarara!!', streams: [{ platform: 'adn', url: 'https://x/' }] })], [serie()]).n === 1 && !!schonWeg.sources?.length)

  const weg = (r: Release, beleg?: object) => {
    const titles = new Map([[1, benannt({ titleDe: 'Durarara!!' })]])
    ergaenzeWegeAusTerminen({ titles, releases: [r], istTot: () => false, verweiseEntfernt: [], belegFuer: () => beleg as never })
    return titles.get(1)!.streams[0]
  }
  const sicher = (datum: string, quelle: string, platform = 'adn') => termin({ platform: platform as never, sources: [quelle], schedule: { firstEpisodeDate: datum } as never })
  const zuletzt = weg(sicher('2026-10-08', ADN_CALENDAR_URL))
  pruefe('der Weg entsteht am Ende mit dub: true, ohne Folgenbereich und ohne Herkunft Termin', zuletzt?.dub === true && !zuletzt.dubRanges && !zuletzt.herkunft, zuletzt)
  pruefe('Katalog-Quelle genügt ebenso', weg(sicher('2026-10-08', adnKatalogUrl(1423)))?.dub === true)
  pruefe('andere Quelle: Ton offen', weg(sicher('2026-10-08', 'https://a/'))?.dub === undefined)
  pruefe('künftiger Termin: Ton offen', weg(sicher('2999-01-01', ADN_CALENDAR_URL))?.dub === undefined)
  pruefe('anderer Anbieter: Ton offen', weg(sicher('2026-10-08', ADN_CALENDAR_URL, 'netflix'))?.dub === undefined)
  pruefe('Handbeleg mit Bereichen geht vor', !!weg(sicher('2026-10-08', ADN_CALENDAR_URL), { dub: true, dubRanges: [{ from: 1, to: 2, dub: true }] })?.dubRanges)
  pruefe('englischer Name genügt', lauf(ohne(), [benannt({ titleEn: 'durarara' })], [serie()]).n === 1)
  pruefe('Romaji-Name genügt, Originaltitel der Serie zählt', lauf(ohne(), [benannt({ titleRomaji: 'Durarara!!' })], [serie('1', 'x')]).n === 1)
  pruefe('anderer Name (Folgestaffel): nichts', lauf(ohne(), [benannt({ titleDe: 'Durarara!! x2' })], [serie()]).n === 0)
  pruefe('Name gleich, aber nur Staffel 2 hat vde am Starttag: nichts (Franchise-Sperre)', lauf(ohne(), [benannt({ titleDe: 'Durarara!!' })], [serie('2')]).n === 0)
  const nurQuelle = ohne({ platformUrl: undefined, sources: ['https://www.anime2you.de/x/', QUELLE] })
  pruefe('Kennung allein aus der Quelle /show/', lauf(nurQuelle, [benannt({ titleDe: 'Durarara!!' })], [serie()]).n === 1)
  pruefe('Kennung allein aus der Quelle /video/show/', lauf(ohne({ platformUrl: undefined, sources: [QUELLE.replace('/show/', '/video/show/')] }), [benannt({ titleDe: 'Durarara!!' })], [serie()]).n === 1)
  const widerspruch = ohne({ sources: [QUELLE.replace('1423', '9')] })
  pruefe('Adresse und Quelle nennen verschiedene Serien: nichts', lauf(widerspruch, [benannt({ titleDe: 'Durarara!!' })], [serie()]).n === 0)
  pruefe('fremde Adresse mit angehängter Quelle zählt nicht', lauf(ohne({ platformUrl: undefined, sources: [`https://x.de/?u=${QUELLE}`] }), [benannt({ titleDe: 'Durarara!!' })], [serie()]).n === 0)
}

console.log('\nVorhandener ADN-Weg bleibt:')
{
  const vorhanden = titel(1, [{ platform: 'adn', url: 'https://x/', dub: false }])
  const { n, karte } = lauf(termin(), [vorhanden], [show(1423, ['2026-10-08'])])
  pruefe('Weg unverändert, keiner dazu', n === 0 && karte.get(1)!.streams.length === 1 && karte.get(1)!.streams[0]!.dub === false)
}

console.log('\nKalender und Katalog:')
{
  const leer = (shows: AdnShow[]): AdnData => ({ scrapedAt: '', window: { from: '', to: '' }, shows })
  const gemischt = adnShowsAusKalenderUndKatalog(leer([show(1, ['2026-10-01'])]), leer([show(1, ['2026-09-01']), show(2, [])]))
  pruefe('Der Kalender gewinnt, der Katalog füllt auf', gemischt.length === 2 && gemischt[0]!.episodes[0]!.date === '2026-10-01', gemischt)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
