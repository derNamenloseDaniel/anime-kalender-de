/**
 * Gemeldete Starts ohne Kalendereintrag (02.01.2027): Disney Twisted-Wonderland: Episode of Savanaclaw, Berserk Part 2, Black Butler: Book of Circus + OVA und
 * die gleichartigen Verluste in den Sammelartikeln seit dem 01.12.2026. Zeilen und Überschriften im Wortlaut von Anime2You, Kennungen erfunden (ab 900000).
 * Kein Netz, kein Bestand, feste Tage.
 *
 *   npx tsx pipeline/check-gemeldete-starts.ts
 */
import type { Release, Title } from '../shared/types.ts'
import { waehleVorrat, type VorratEintrag } from './lib/anime2you-bleibt.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import * as meldetag from './lib/meldetag.ts'
import { kalenderTermine, ueberfaelligOhneRelease } from './lib/meldungen-ohne-release.ts'
import { leereVerluste, releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { staffelUnklarVerworfen, unzugeordnet } from './lib/sammel-unzugeordnet.ts'
import { ANBIETER_SAMMELARTIKEL, leseSammelartikel, mitPrimeSeiten, sammelVerwurf, vorschlaegeAusAllenSammelartikeln, type SammelEintrag } from './lib/sammelartikel.ts'
import { terminLage } from './lib/termin-bekannt.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

const titel = (id: number, titleDe: string, o: Partial<Title> = {}): Title => ({ id, franchiseId: id, titleDe, format: 'TV', jpYear: 2014, episodes: 12, ...o }) as unknown as Title
const termin = (titleId: number, platform: string, tag: string, o: Partial<Release> = {}): Release =>
  ({ slug: `r-${titleId}-${platform}`, titleId, name: 'Termin', platform, releaseType: 'batch', schedule: { firstEpisodeDate: tag }, sources: ['https://a2y/anderer'], ...o }) as unknown as Release
const artikel = (id: number, ueberschrift: string, am: string, platforms: string[], zeilen: string[]): Vorschlag =>
  ({ articleTitle: ueberschrift, articleUrl: `https://www.anime2you.de/news/${id}/`, publishedAt: am, category: 'streaming', platforms, dates: [], dub: 'unklar', alreadyCurated: false, sammel: leseSammelartikel(zeilen.join('\n'), am) }) as unknown as Vorschlag
const lies = (am: string, ...zeilen: string[]): SammelEintrag[] => leseSammelartikel(zeilen.join('\n'), am)
const kurz = (r: Release): string => `${r.titleId} ${r.platform} ${r.schedule.firstEpisodeDate}${r.schedule.estimated ? ' ≈' : ''}`

/** Meldungen → Termine → Liste „nicht zugeordnet“ → Prüfung, wie im Bau. */
function lauf(meldungen: Vorschlag[], katalog: Title[], bestand: Release[] = [], heute = '2027-01-02') {
  const sammel = vorschlaegeAusAllenSammelartikeln(meldungen)
  const abgedeckt: Vorschlag[] = []
  const verluste = leereVerluste()
  const neu = releasesAus([...meldungen, ...sammel], katalog, bestand, heute, [], abgedeckt, [], verluste)
  meldetag.uebernimmGenannteTage(neu, verluste.genannt)
  const offen = [...unzugeordnet(sammel, neu, abgedeckt), ...staffelUnklarVerworfen(meldungen)]
  const kalender = kalenderTermine([...bestand, ...neu], katalog)
  const befunde = ueberfaelligOhneRelease(offen, new Map(meldungen.map((m) => [m.articleUrl, m.publishedAt])), heute, kalender)
  return { neu, termine: neu.map(kurz), offen, befunde: befunde.map((b) => b.eintrag.titel) }
}

console.log('Twisted-Wonderland: Episode of Savanaclaw (1089687, Disney+):')
const DISNEY = artikel(1089687, 'Zwei Anime-Neuzugänge ab sofort bei Disney+ verfügbar', '2026-12-26', ['disneyplus'], [
  'Ab sofort verfügbar:', '»Disney Twisted-Wonderland: Episode of Savanaclaw«', '»Tokyo Revengers« – Staffel 4 (Finale)',
  '»Disney Twisted-Wonderland: Episode of Savanaclaw«', 'Episoden: 1 von 8', 'Sprache: Deutsch, Japanisch (UT)', 'Simulcast: Jeden Mittwoch', 'Stream: Disney+',
])
/** Die Einzelmeldung davor nennt den Starttag, aber keine Sprache (1065177). */
const START = { articleTitle: 'Starttermin der zweiten »Disney Twisted-Wonderland«-Staffel + Visual', articleUrl: 'https://www.anime2you.de/news/1065177/', publishedAt: '2026-10-29', category: 'streaming', platforms: ['disneyplus'], dates: [{ iso: '2026-12-23', context: 'ab dem 23. Dezember 2026 im wöchentlichen Rhythmus' }], dub: 'unklar', alreadyCurated: false } as unknown as Vorschlag
const WONDERLAND = [
  titel(900001, 'Disney Twisted-Wonderland: Die Serie - Episode of Heartslabyul', { titleRomaji: 'Disney Twisted-Wonderland: THE ANIMATION - Season 1: EPISODE of HEARTSLABYUL', format: 'ONA', jpYear: 2025, episodes: 8 }),
  titel(900002, 'Disney Twisted-Wonderland: Die Serie - Episode of Savanaclaw', { titleRomaji: 'Disney Twisted-Wonderland: THE ANIMATION - Season 2: EPISODE of SAVANACLAW', format: 'ONA', jpYear: 2027, episodes: 8, franchiseId: 900001 }),
]
const allein = lauf([DISNEY], WONDERLAND)
pruefe('die Meldung findet den Titel mit „Die Serie“ im Namen, „jeden Mittwoch“ gibt den letzten Mittwoch', allein.termine[0] === '900002 disneyplus 2026-12-23 ≈' && allein.neu.length === 1, allein)
const beide = lauf([DISNEY, START], WONDERLAND)
pruefe('der genannte Starttag schlägt den Meldetag und ist nicht geschätzt', beide.termine.join() === '900002 disneyplus 2026-12-23' && !('estimated' in beide.neu[0]!.schedule), beide.termine)
pruefe('beide Artikel stehen als Quelle, die Sprache bleibt zugesagt', beide.neu[0]?.sources.join() === `${DISNEY.articleUrl},${START.articleUrl}` && beide.neu[0]?.quellen?.length === 2 && beide.neu[0]?.sprache === undefined, beide.neu)
pruefe('nichts mehr „ohne Release“', beide.befunde.length === 0 && beide.offen.length === 0, beide)
const disc = lauf([DISNEY], [titel(900001, 'Disney Twisted-Wonderland: Staffel 2 - Episode of Savanaclaw', { format: 'ONA' }), titel(900002, 'Anderes Werk')])
pruefe('ein anderes Wort zwischen Reihe und Untertitel gleicht nicht', disc.neu.length === 0 && disc.befunde.length === 1, disc)
const zwei = lauf([DISNEY], [...WONDERLAND, titel(900003, 'Disney Twisted-Wonderland: The Animation - Episode of Savanaclaw', { format: 'ONA' })])
pruefe('zwei Titel mit Reihe und Untertitel: keiner wird geraten', zwei.neu.length === 0, zwei.termine)
const nur = (name: string, format: string) => lauf([DISNEY], [titel(900002, name, { format } as Partial<Title>)]).neu.length
pruefe('gleicher Untertitel allein oder gleiche Reihe allein genügt nicht', nur('Disney Twisted-Wonderlord: Die Serie - Episode of Savanaclaw', 'ONA') === 0 && nur('Disney Twisted-Wonderland: Die Serie - Episode of Savanacrew', 'ONA') === 0)
pruefe('ein Film gleichen Namens ist nicht gemeint', nur('Disney Twisted-Wonderland: Die Serie - Episode of Savanaclaw', 'MOVIE') === 0)
const teil2 = { ...DISNEY, sammel: DISNEY.sammel!.map((e) => ({ ...e, zusatz: 'Staffel 2' })) } as Vorschlag
pruefe('ein Zusatz „Staffel 2“ hinter dem Untertitel meint einen anderen Teil', lauf([teil2], WONDERLAND).neu.length === 0)
const amMeldetag = (releases: Release[]) => terminLage([DISNEY], [], kalenderTermine(releases, WONDERLAND), '2026-12-23').fehlt.length
pruefe('Prüfung „nicht im Kalender“: der Start unter dem langen Namen zählt', amMeldetag([termin(900002, 'disneyplus', '2026-12-23')]) === 0 && amMeldetag([termin(900001, 'disneyplus', '2026-12-23')]) === 1 && amMeldetag([]) === 1)

console.log('Der Meldetag („ab sofort“) gegen den genannten Starttag:')
const PAN = ['Ab sofort bei aniverse:', '»Peter Pan«', 'Episoden: 41 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: aniverse']
const abSofort = (am: string) => artikel(1089661, 'Zwei Anime-Neuzugänge ab sofort bei aniverse verfügbar', am, ['primevideo', 'aniverse'], PAN)
const genannt = (tag: string) => artikel(1074092, 'Neue Anime-Katalogtitel im Dezember 2026 bei aniverse', '2026-11-20', ['primevideo', 'aniverse'], [`${tag}: »Peter Pan«`, 'Episoden: 41 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: Noch nicht verfügbar'])
const KATALOG_PAN = [titel(900011, 'Peter Pan', { jpYear: 1989, episodes: 41 })]
const pan = (...m: Vorschlag[]) => lauf(m, KATALOG_PAN).termine.join()
pruefe('Peter Pan: 24.12. statt 26.12., in beiden Reihenfolgen', pan(abSofort('2026-12-26'), genannt('24. Dezember')) === '900011 primevideo 2026-12-24' && pan(genannt('24. Dezember'), abSofort('2026-12-26')) === '900011 primevideo 2026-12-24', [pan(abSofort('2026-12-26'), genannt('24. Dezember')), pan(genannt('24. Dezember'), abSofort('2026-12-26'))])
pruefe('14 Tage davor zählen, 15 nicht', pan(abSofort('2026-12-26'), genannt('12. Dezember')) === '900011 primevideo 2026-12-12' && pan(abSofort('2026-12-26'), genannt('11. Dezember')) === '900011 primevideo 2026-12-26 ≈', [pan(abSofort('2026-12-26'), genannt('12. Dezember')), pan(abSofort('2026-12-26'), genannt('11. Dezember'))])
pruefe('ein Tag nach der Meldung ändert nichts', pan(abSofort('2026-12-26'), genannt('27. Dezember')) === '900011 primevideo 2026-12-26 ≈', pan(abSofort('2026-12-26'), genannt('27. Dezember')))
pruefe('ein zweiter Meldetag ersetzt den ersten nicht', pan(abSofort('2026-12-26'), { ...abSofort('2026-12-24'), articleUrl: 'https://a2y/zweite' }) === '900011 primevideo 2026-12-26 ≈', pan(abSofort('2026-12-26'), { ...abSofort('2026-12-24'), articleUrl: 'https://a2y/zweite' }))
pruefe('ein genannter Tag wird nicht durch einen früheren genannten ersetzt', pan(genannt('24. Dezember'), { ...genannt('20. Dezember'), articleUrl: 'https://a2y/zweite' }) === '900011 primevideo 2026-12-24')
const beiNetflix = { ...abSofort('2026-12-26'), articleUrl: 'https://a2y/netflix', platforms: ['netflix'], sammel: abSofort('2026-12-26').sammel!.map((e) => ({ ...e, stream: ['Netflix'] })) } as Vorschlag
pruefe('nur derselbe Anbieter bekommt den genannten Tag', pan(beiNetflix, abSofort('2026-12-26'), genannt('24. Dezember')) === '900011 netflix 2026-12-26 ≈,900011 primevideo 2026-12-24', pan(beiNetflix, abSofort('2026-12-26'), genannt('24. Dezember')))
const HEIDI = artikel(1089662, 'Zwei Anime-Neuzugänge ab sofort bei aniverse verfügbar', '2026-12-26', ['primevideo', 'aniverse'], PAN.map((z) => z.replace('Peter Pan', 'Heidi')))
const zweiTitel = lauf([HEIDI, abSofort('2026-12-26'), genannt('24. Dezember')], [titel(900012, 'Heidi', { jpYear: 1974, episodes: 41 }), ...KATALOG_PAN]).termine
pruefe('nur derselbe Titel bekommt ihn', zweiTitel.join() === '900012 primevideo 2026-12-26 ≈,900011 primevideo 2026-12-24', zweiTitel)
const jahr = lauf([abSofort('2027-01-02'), genannt('31. Dezember')], KATALOG_PAN).neu[0]
pruefe('über den Jahreswechsel zieht das Jahr mit, Folgen und Takt bleiben', jahr?.year === 2026 && jahr.schedule.firstEpisodeDate === '2026-12-31' && jahr.schedule.episodeCount === 41 && jahr.releaseType === 'batch', jahr)
pruefe('Prüfung „nicht im Kalender“: am Meldetag zählt der Start davor', terminLage([abSofort('2026-12-26')], [], kalenderTermine([termin(900011, 'primevideo', '2026-12-24')], KATALOG_PAN), '2026-12-26').fehlt.length === 0 && terminLage([abSofort('2026-12-26')], [], [], '2026-12-26').fehlt.length === 1)

console.log('Berserk Part 2 (1089661, Aniverse):')
const BERSERK = artikel(1089661, 'Zwei Anime-Neuzugänge ab sofort bei aniverse verfügbar', '2026-12-26', ['primevideo', 'aniverse'], ['Ab sofort bei aniverse:', '»Berserk« – Part 2', 'Episoden: 12 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: aniverse'])
const KATALOG_BERSERK = [titel(900021, 'Berserk', { jpYear: 1997, episodes: 25 }), titel(900022, 'Berserk: Staffel 2', { jpYear: 2017, franchiseId: 900021 })]
const hand = (tag: string, o: Partial<Release> = {}) => termin(900021, 'primevideo', tag, { kanal: 'Aniverse', schedule: { firstEpisodeDate: tag, firstEpisodeNumber: 14, episodeCount: 12 }, ...o })
const berserk = (...b: Release[]) => lauf([BERSERK], KATALOG_BERSERK, b).befunde.join()
pruefe('Handtermin vom 24.12. belegt die Meldung vom 26.12.', berserk(hand('2026-12-24')) === '', berserk(hand('2026-12-24')))
pruefe('ohne Termin zählt sie weiter', berserk() === 'Berserk' && berserk(hand('2026-12-24', { platform: 'netflix' })) === 'Berserk')
pruefe('Termin 15 Tage davor oder einen Tag danach belegt sie nicht', berserk(hand('2026-12-11')) === 'Berserk' && berserk(hand('2026-12-27')) === 'Berserk' && berserk(hand('2026-12-12')) === '')
const fest = artikel(1074092, 'Neue Anime-Katalogtitel im Dezember 2026 bei aniverse', '2026-11-20', ['primevideo', 'aniverse'], ['26. Dezember: »Berserk« – Part 2', 'Episoden: 12 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: aniverse'])
pruefe('ein genannter Tag braucht genau diesen Tag', lauf([fest], KATALOG_BERSERK, [hand('2026-12-24')]).befunde.join() === 'Berserk')

console.log('Black Butler: Book of Circus + OVA (1090317, ADN):')
const ADN = artikel(1090317, 'ADN kündigt zwölf Simulcasts und Katalogtitel für Januar 2027 an', '2026-12-30', ['adn'], [
  'Neue Katalogtitel:', 'Ab 25.01.: »Tougen Anki« – Staffel 2 (Dub)', 'Ab 28.01.: »Black Butler: Book of Circus« + OVA (Dub + Sub)', 'Ab 28.01.: »Black Butler: Book of the Atlantic« (Dub + Sub)',
  '25. Januar: »Tougen Anki« – Staffel 2 (Dub)', 'Episoden: 6 (Episode 1 bis 6)', 'Sprache: Deutsch', 'Stream: ADN',
  '28. Januar: »Black Butler: Book of Circus« + OVA', 'Episoden: 10 + 2 OVAs (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: ADN',
  '28. Januar: »Black Butler: Book of the Atlantic«', 'Laufzeit: 100 Minuten', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: ADN',
])
const circus = ADN.sammel?.find((e) => e.titel === 'Black Butler: Book of Circus')
pruefe('die Zeile mit „+ OVA“ ist ein eigener Eintrag mit 10 Folgen', circus?.zusatz === '+ OVA' && circus.datum === '2027-01-28' && circus.folgen === 10 && circus.stream.join() === 'ADN' && circus.deutsch, ADN.sammel)
const BUTLER = [titel(900031, 'Black Butler', { jpYear: 2008, episodes: 24 }), titel(900032, 'Black Butler: Book of Circus', { episodes: 10, franchiseId: 900031 }), titel(900033, 'Black Butler: Book of Murder', { format: 'OVA', episodes: 2, franchiseId: 900031 }), titel(900034, 'Black Butler: Book of the Atlantic', { format: 'MOVIE', jpYear: 2017, episodes: 1, franchiseId: 900031 })]
const butler = lauf([ADN], BUTLER)
pruefe('Termine für Serie und Film, keiner für die OVA', butler.termine.join() === '900032 adn 2027-01-28,900034 adn 2027-01-28' && butler.neu[0]?.schedule.episodeCount === 10, butler.termine)
pruefe('die OVA steht mit Grund auf der Liste', butler.offen.some((e) => e.titel === 'Black Butler: Book of Circus + OVA' && e.grund?.includes('„+ OVA“')), butler.offen)
const LESUNG = [{ titel: 'Black Butler: Book of Circus + OVA', datum: '2027-01-28', sprache: 'deutsch+omu', art: 'start', plattform: 'adn', quelle: ADN.articleUrl, veroeffentlicht: '2026-12-30' }] as unknown as GespeicherterVorschlag[]
const lage = (releases: Release[]) => terminLage([], LESUNG, kalenderTermine(releases, BUTLER), '2027-01-02').fehlt.map((t) => t.titel).join()
pruefe('Claudes Lesung „… + OVA“ gilt mit dem Termin der Serie als im Kalender', lage([termin(900032, 'adn', '2027-01-28')]) === '', lage([termin(900032, 'adn', '2027-01-28')]))
pruefe('… ohne ihn fehlt sie', lage([termin(900034, 'adn', '2027-01-28')]) === 'Black Butler: Book of Circus + OVA')
const ausArtikel = terminLage([ADN], [], [], '2027-01-02').fehlt.map((t) => t.titel)
pruefe('im Artikel gelesen heißt der Start ebenso, „Staffel 2“ steht hinter einem Strich', ausArtikel.includes('Black Butler: Book of Circus + OVA') && ausArtikel.includes('Tougen Anki – Staffel 2'), ausArtikel)
const mitFolgen = (zusatz: string, episoden: string) => lies('2026-12-30', `28. Januar: »X« ${zusatz}`, `Episoden: ${episoden}`, 'Sprache: Deutsch', 'Stream: Noch nicht verfügbar, ADN')[0]!
pruefe('Beiwerk in der Folgenzahl zählt nicht mit, ohne „(komplett)“ keine Zahl', mitFolgen('', '13 Episoden + 2 OVAs (komplett)').folgen === 13 && mitFolgen('', '26 (komplett)').folgen === 26 && mitFolgen('', '13 + 2 OVAs').folgen === undefined)
pruefe('nur ein bekanntes Beiwerk ist eines', sammelVerwurf(mitFolgen('+ 2 Specials', '12 (komplett)')) === undefined && sammelVerwurf(mitFolgen('+ Refrain', '12 (komplett)')) === 'Staffel unklar' && sammelVerwurf(mitFolgen('+ OVA und Film', '12 (komplett)')) === 'Staffel unklar')
pruefe('„Noch nicht verfügbar“ ist kein Anbieter', mitFolgen('', '12 (komplett)').stream.join() === 'ADN')
const ohneTag = leseSammelartikel(['»X« + OVA', 'Episoden: 10 + 2 OVAs (komplett)', 'Sprache: Deutsch', 'Stream: ADN'].join('\n'), '2026-12-30')
pruefe('auch ohne Tag in der Kopfzeile', ohneTag.length === 1 && ohneTag[0]?.zusatz === '+ OVA' && ohneTag[0].folgen === 10, ohneTag)
const seite = mitPrimeSeiten([{ titel: 'X', zusatz: '+ OVA', deutsch: true, stream: [] }], '<p>Text</p><h3>28. Januar: »X« + OVA</h3><a href="https://www.amazon.de/dp/B0HZZZZZZZ">')[0]?.seite
pruefe('die Amazon-Seite der Zeile bleibt am Eintrag', seite === 'https://www.amazon.de/dp/B0HZZZZZZZ', seite)
const wunderland = artikel(1090318, 'ADN kündigt Katalogtitel an', '2026-12-30', ['adn'], ['28. Januar: »Disney Twisted-Wonderland: Episode of Savanaclaw« + OVA', 'Episoden: 8 + 1 OVA (komplett)', 'Sprache: Deutsch', 'Stream: ADN'])
pruefe('„+ OVA“ stört die Suche nach Reihe und Untertitel nicht', lauf([wunderland], WONDERLAND).termine.join() === '900002 adn 2027-01-28', lauf([wunderland], WONDERLAND).termine)
const refrain = lies('2026-12-30', '14. Januar: »Little Busters!« – Staffel 1 + Refrain + EX', 'Episoden: 47 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: ADN')[0]!
pruefe('„Staffel 1 + Refrain + EX“ bleibt „Staffel unklar“', sammelVerwurf(refrain) === 'Staffel unklar' && refrain.folgen === 47, refrain)

console.log('Sammelzeilen, die ohne Anbieter oder ohne Tag blieben:')
const joyn = artikel(1088208, 'Streaming-Guide: 22 Neuzugänge bei Netflix und Co. in KW 52/2026', '2026-12-20', ['netflix', 'disneyplus', 'adn'], ['24. Dezember: »Stimme des Herzens«', 'Laufzeit: 107 Minuten', 'Sprache: Deutsch', 'Stream: Joyn (kostenlos, nach TV-Ausstrahlung)', '25. Dezember: »Beauty Water«', 'Laufzeit: 85 Minuten', 'Sprache: Deutsch', 'Stream: Joyn, Prime Video'])
const FILME = [titel(900041, 'Stimme des Herzens: Whisper of the Heart', { format: 'MOVIE', jpYear: 1995 }), titel(900042, 'Beauty Water', { format: 'MOVIE', jpYear: 2020 }), titel(900043, 'Stimme des Meeres', { format: 'MOVIE', jpYear: 1993 })]
pruefe('„Joyn (kostenlos, nach TV-Ausstrahlung)“ ist ein Anbieter', joyn.sammel?.[0]?.stream.length === 1 && joyn.sammel[1]?.stream.join('|') === 'Joyn|Prime Video', joyn.sammel)
pruefe('beide Filme bekommen ihren Joyn-Termin, auch der mit Beititel im Bestand', lauf([joyn], FILME).termine.join() === '900041 joyn 2026-12-24,900042 joyn 2026-12-25', lauf([joyn], FILME).termine)
const serie = artikel(1088208, 'Streaming-Guide: 22 Neuzugänge', '2026-12-20', ['joyn'], ['24. Dezember: »Stimme des Herzens«', 'Episoden: 12 (komplett)', 'Sprache: Deutsch', 'Stream: Joyn'])
pruefe('ohne Laufzeit ist kein Film mit Beititel gemeint', lauf([serie], FILME).neu.length === 0)
const nachbar = lauf([joyn], [...FILME, titel(900044, 'Stimme des Herzens: Die Rückkehr', { format: 'MOVIE', jpYear: 2002 })])
pruefe('zwei Filme mit gleichem Anfang: keiner wird geraten', nachbar.termine.join() === '900042 joyn 2026-12-25', nachbar.termine)
const PRIME = ['»The Ones Within«', 'Episoden: 12 (komplett)', 'Sprache: Deutsch', 'Hinweis: Die Serie war zuvor schon einmal verfügbar', 'Stream: Prime Video']
const neuBei = lies('2027-01-01', 'Neu bei Prime Video:', '»The Ones Within«', ...PRIME)[0]
pruefe('„Neu bei Prime Video:“ gibt den Meldetag, geschätzt (1090733)', neuBei?.datum === '2027-01-01' && neuBei.datumGeschaetzt === true, neuBei)
pruefe('ohne diese Überschrift bleibt der Tag offen', lies('2027-01-01', 'Neuzugänge im Januar 2027:', ...PRIME)[0]?.datum === undefined && lies('2027-01-01', 'Neue Katalogtitel:', ...PRIME)[0]?.datum === undefined)
const rueckkehr = (hinweis: string) => lies('2027-01-01', 'Ab sofort verfügbar:', '»X«', 'Episoden: 12 (komplett)', 'Sprache: Deutsch', `Hinweis: ${hinweis}`, 'Stream: Netflix')[0]?.rueckkehr === true
pruefe('Rückkehr: beide neuen Formen', rueckkehr('Die Serie war zuvor schon einmal verfügbar') && rueckkehr('Die Staffel war in der Vergangenheit bereits verfügbar und ist nun in das Netflix-Programm zurückgekehrt.'))
pruefe('keine Rückkehr: nur der Originalton oder die Synchro war schon da', !rueckkehr('Der Originalton war zuvor bereits verfügbar') && !rueckkehr('Die deutsche Synchronfassung war zuvor bereits vorhanden') && !rueckkehr('Die japanische Originalfassung war zuvor bereits verfügbar.'))

console.log('Sammelartikel, die niemand las:')
const gelesen = ['Zwei Anime-Klassiker ab sofort bei aniverse verfügbar', '13 Anime-Filme ab sofort kostenlos auf Joyn verfügbar', 'Zwei neue Anime-Titel ab sofort kostenlos auf Joyn verfügbar', 'Drei weitere Anime-Serien ab sofort auf Deutsch bei Crunchyroll', 'Zwei Anime-Fortsetzungen ab sofort kostenlos bei Pluto TV']
pruefe('fünf Überschriften ohne das Wort „Neuzugänge“', gelesen.every((t) => ANBIETER_SAMMELARTIKEL.test(t)), gelesen.filter((t) => !ANBIETER_SAMMELARTIKEL.test(t)))
const keine = ['Weihnachtsklassiker »Das letzte Einhorn« ab sofort auf RTL+ verfügbar', 'Alle Anime-Filme im Januar 2027 auf ProSieben MAXX', 'Zehn Anime-Filme für kurze Zeit werbefrei auf Joyn+ verfügbar', 'Netflix entfernt zwei Anime-Serien aus seinem Katalog']
pruefe('einzelne Titel, Fernsehen und Abgänge nicht', keine.every((t) => !ANBIETER_SAMMELARTIKEL.test(t)), keine.filter((t) => ANBIETER_SAMMELARTIKEL.test(t)))
const PRIME_URL = 'https://www.anime2you.de/news/1086302/prime-video-kaiju-no-8-und-mehr'
const vorrat = (o: object): number =>
  waehleVorrat([{ articleUrl: `${PRIME_URL}/`, articleTitle: 'Zwei Anime-Neuzugänge ab sofort bei Prime Video verfügbar', category: 'streaming', publishedAt: '2026-12-16', alreadyCurated: false, dates: [], ...o } as VorratEintrag], new Set([PRIME_URL]), '2026-12-19', 45, () => undefined).length
pruefe('mit Beleg, aber ungelesen: bleibt, bis die Liste gelesen ist', vorrat({}) === 1)
pruefe('gelesen und leer, oder kein Sammelartikel: fällt heraus', vorrat({ sammelGelesen: '2026-12-19', sammel: [] }) === 0 && vorrat({ articleTitle: 'Prime Video zeigt »Kaiju No. 8«' }) === 0 && vorrat({ category: 'disc' }) === 0)

console.log(fehler ? `VERSTÖSSE: ${fehler}` : 'Gemeldete Starts: alle Zusicherungen erfüllt')
process.exit(fehler ? 1 : 0)
