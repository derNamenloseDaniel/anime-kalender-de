/**
 * Zusicherung zu `pipeline/bau/beleg-art-laden.ts` (Auflage A5 des Prüfers, PR 5802): Der Lader liest die Quelldateien und schreibt `dubBeleg` an die Wege.
 * Kulisse in einem Wegwerf-Ordner (`AK_ROOT`, vor dem Import gesetzt): je ein Handbeleg, ein Crunchyroll-Katalogeintrag, eine Prime-Meldung,
 * eine gesperrte Prime-Meldung, ein Weg aus `motnTon`, dazu ADN-Archiv, Crunchyroll-Rohantwort und Crunchyroll-Video. Kein Lesen des echten Bestands. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, StreamLink, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'beleg-art-lader-'))
process.env.AK_ROOT = wurzel
const daten = join(wurzel, 'data')
mkdirSync(join(daten, 'curated'), { recursive: true })
/* JSON ist gültiges YAML: die Handdateien dürfen so geschrieben werden. */
const schreibe = (name: string, inhalt: unknown) => writeFileSync(join(daten, name), JSON.stringify(inhalt))
const PRIME_OFFEN = 'https://www.amazon.de/dp/B0AAAAAAAA'
const PRIME_GESPERRT = 'https://www.amazon.de/dp/B0CCCCCCCC'
schreibe('dub-confirmed.yaml', [
  { anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-11-12' },
  { anilistId: 9, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0GGGGGGGG', dub: true, checkedAt: '2026-09-28', note: 'ACHTUNG: Kanal-Titel' },
  { anilistId: 12, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0EEEEEEEE', dub: true, checkedAt: '2026-09-28' },
  { anilistId: 19, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0KANALALT', dub: true, checkedAt: '2026-09-28', note: 'ACHTUNG: Kanal-Titel' },
  { anilistId: 18, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0KANALSEI', dub: true, checkedAt: '2026-09-28', note: 'ACHTUNG: Kanal-Titel' },
  { anilistId: 15, platform: 'rtlplus', dub: true, nurArtikel: true, checkedAt: '2026-12-15' },
])
schreibe('crunchyroll-dub.json', { scrapedAt: '2026-11-23T00:00:00Z', serien: [{ url: 'http://www.crunchyroll.com/de/x', seriesId: 'SER1', geprueftAm: '2026-11-23', deutschImAngebot: true }, { url: 'https://www.crunchyroll.com/series/SER2/y', seriesId: 'SER2', geprueftAm: '2026-09-18', deutschImAngebot: false }, { url: 'https://www.crunchyroll.com/series/SER3/z', seriesId: 'SER3', geprueftAm: '2026-09-18', deutschImAngebot: false }] })
const VIDEO = 'https://www.crunchyroll.com/watch/VID1'
schreibe('crunchyroll-offene.json', { [VIDEO]: { herkunft: 'video', dub: true, geprueftAm: '2026-12-14' } })
mkdirSync(join(daten, 'crunchyroll-raw'))
writeFileSync(join(daten, 'crunchyroll-raw', 'SER2.de.json.gz'), gzipSync(JSON.stringify({ holtAm: '2026-09-17T13:00:00Z', seasons: { items: [{ audio_locale: 'de-DE' }] } })))
writeFileSync(join(daten, 'crunchyroll-raw', 'SER3.de.json.gz'), 'kaputt')
/* ADN 655: Staffel 1 deutsch, Staffel 2 nur Untertitel. ADN 700: eine einzelne vde-Folge unter lauter Untertiteln (`adn-ausreisser.ts`). */
const adnFolge = (id: number, season: string, languages: string[]) => ({ id, season, languages, type: 'EPS', shortNumber: String(id % 100) })
mkdirSync(join(daten, 'adn-raw'))
writeFileSync(join(daten, 'adn-raw', '655.json.gz'), gzipSync(JSON.stringify({ showId: 655, videos: [adnFolge(101, '1', ['vde', 'vostde']), adnFolge(102, '1', ['vde']), adnFolge(201, '2', ['vostde'])] })))
writeFileSync(join(daten, 'adn-raw', '700.json.gz'), gzipSync(JSON.stringify({ showId: 700, videos: [1, 2, 3, 4, 5].map((n) => adnFolge(700 * 100 + n, '1', n === 4 ? ['vde'] : ['vostde'])) })))
/* ADN 801/802: eine TV-Serie, dazu Trailer und OVA ohne deutschen Ton. ADN 803: zwei gleich lange Staffeln, nur die erste deutsch; die Adresse nennt keine. */
const beiwerk = (id: number, type: string) => ({ ...adnFolge(id, '1', ['vostde']), type })
for (const show of [801, 802]) writeFileSync(join(daten, 'adn-raw', `${show}.json.gz`), gzipSync(JSON.stringify({ showId: show, videos: [adnFolge(show * 100 + 1, '1', ['vde']), adnFolge(show * 100 + 2, '1', ['vde']), beiwerk(show * 100 + 3, show === 801 ? 'PV' : 'OAV')] })))
writeFileSync(join(daten, 'adn-raw', '803.json.gz'), gzipSync(JSON.stringify({ showId: 803, videos: [adnFolge(80301, '1', ['vde']), adnFolge(80302, '1', ['vde']), adnFolge(80303, '2', ['vostde']), adnFolge(80304, '2', ['vostde'])] })))
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`
schreibe('youtube-befunde.json', { [yt('deutschA')]: { audioDeutsch: true }, [yt('deutschB')]: { audioDeutsch: true }, [yt('japanisch')]: { audioDeutsch: false }, [yt('trailer')]: { audioDeutsch: true, kategorie: 'Trailers' }, [yt('fremd')]: { audioDeutsch: true, andereFassung: true } })
schreibe('adn-staffelzuordnung.yaml', { '900001': 1, '900002': 2 })
const dp = (asin: string) => `https://www.amazon.de/dp/${asin}`
const lesung = (titleId: number, seite: string | null, asin: string, sprachen: string[]) => ({ titleId, plattform: 'primevideo', seite, asin, folgen: [{ unsere: 1, sprachen }] })
schreibe('amazon-gti-belegt.json', Object.fromEntries(['b0ausgabe1', 'b0ausgabe2'].map((a) => [`amazon:${a}`, 'amzn1.dv.gti.00000001-0000-0000-0000-000000000000'])))
schreibe('prime-zugeordnet.json', {
  [PRIME_OFFEN]: { titleId: 2, plattform: 'primevideo', asin: 'B0AAAAAAAA', folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] },
  'https://www.amazon.de/dp/B0HHHHHHHH#1': { titleId: 9, plattform: 'primevideo', seite: 'B0GGGGGGGG', asin: null, folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] },
  [PRIME_GESPERRT]: { titleId: 3, plattform: 'primevideo', asin: 'B0CCCCCCCC', folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] },
  /* 16: unter der aufgerufenen Seite wurden sie selbst (ohne Deutsch) und eine andere Staffel (mit Deutsch) gelesen. 17: dieselbe Lage, aber gleiche gti.
     18: Kanal-Seite ohne zweite Quelle, gemeldet von einer gti-Adresse. 19: Kanal-Seite, die Meldung nennt keine gelesene Seite. 20: umgeleitete Adresse. */
  [`${dp('B0STAFFEL1')}#0`]: lesung(16, 'B0STAFFEL1', 'B0FOLGE101', ['日本語']),
  [`${dp('B0STAFFEL1')}#1`]: lesung(16, 'B0STAFFEL2', 'B0FOLGE201', ['Deutsch']),
  [`${dp('B0AUSGABE1')}#0`]: lesung(17, 'B0AUSGABE1', 'B0FOLGE301', ['日本語']),
  [`${dp('B0AUSGABE1')}#1`]: lesung(17, 'B0AUSGABE2', 'B0FOLGE401', ['Deutsch']),
  'https://watch.amazon.de/detail?gti=amzn1.dv.gti.00000009-0000-0000-0000-000000000000#0': lesung(18, 'B0KANALSEI', 'B0FOLGE501', ['Deutsch']),
  [dp('B0KANALALT')]: lesung(19, null, 'B0FOLGE601', ['Deutsch']),
  [dp('B0UMLEITUN')]: lesung(20, 'B0ZIELSEIT', 'B0FOLGE701', ['Deutsch']),
})
schreibe('belege-entfernt.yaml', [{ anilistId: 3, url: PRIME_GESPERRT }])
schreibe('urteile.json', { '10|netflix|1': { urteil: 'deutsch', art: 'gemessen' }, '14|primevideo|1': { urteil: 'deutsch', art: 'gemessen' } })
schreibe('anbieter-roh.json', { netflix: { '10': { folgen: { '1': { ton: 'gemessen', b: 'dub' } } } } })

const { kennzeichneBelegeAusDateien } = await import('./bau/beleg-art-laden.ts')
const { motnTonSchluessel } = await import('./lib/belegstaerke.ts')

const weg = (extra: Partial<StreamLink>): StreamLink => ({ zugang: 'abo', dub: true, ...extra }) as StreamLink
const ADN = 'https://animationdigitalnetwork.com/de/video'
const MOTN_URL = 'https://www.disneyplus.com/series/x/1'
const titel = [
  { id: 1, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' }), weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/SER1/x' })] },
  { id: 2, streams: [weg({ platform: 'primevideo', url: PRIME_OFFEN })] },
  { id: 3, streams: [weg({ platform: 'primevideo', url: PRIME_GESPERRT })] },
  { id: 4, streams: [weg({ platform: 'disneyplus', url: MOTN_URL })] },
  { id: 5, streams: [weg({ platform: 'adn', url: 'https://animationdigitalnetwork.com/x' })] },
  { id: 6, streams: [weg({ platform: 'adn', url: `${ADN}/655?s=1` }), weg({ platform: 'adn', url: `${ADN}/655?s=2` }), weg({ platform: 'adn', url: `${ADN}/655` }), weg({ platform: 'adn', url: `${ADN}/700-x/70004-folge-4` })] },
  { id: 7, episodes: 1, streams: [weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/SER2/y' }), weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/SER3/z' }), weg({ platform: 'crunchyroll', url: VIDEO })] },
  { id: 9, streams: [weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0GGGGGGGG' })] },
  /* Netflix: 10 hat ein gemessenes Urteil und eine gemessene Staffelliste, 11 ist eine Eigenproduktion mit Synchro, 12 nur ein Ja an einer anderen Prime-Seite. */
  { id: 10, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/10' })] },
  { id: 11, deErstausgabe: { synchro: true }, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/11' })] },
  { id: 12, streams: [weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0DDDDDDDD' })] },
  { id: 13, deErstausgabe: { synchro: true }, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/13' })] },
  { id: 14, streams: [weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0FFFFFFFF' })] },
  { id: 15, streams: [weg({ platform: 'rtlplus', url: 'https://plus.rtl.de/heidi-p_1' })] },
  ...[[16, 'B0STAFFEL1', 'B0STAFFEL2', 'B0FOLGE201'], [17, 'B0AUSGABE1'], [18, 'B0FOLGE501', 'B0KANALSEI'], [19, 'B0KANALALT', 'B0FOLGE601'], [20, 'B0UMLEITUN']].map(([id, ...asins]) => ({ id, streams: asins.map((a) => weg({ platform: 'primevideo', url: dp(String(a)) })) })),
  ...([
    [900010, 'TV', `${ADN}/801?s=1`],
    [900011, 'MOVIE', `${ADN}/801?s=1`],
    [900012, 'TV', `${ADN}/802`],
    [900013, 'OVA', `${ADN}/802`],
    [900001, 'TV', `${ADN}/803`],
    [900002, 'TV', `${ADN}/803`],
    [900003, 'TV', `${ADN}/803`],
  ] as const).map(([id, format, url]) => ({ id, format, streams: [weg({ platform: 'adn', url })] })),
  { id: 900020, streams: ['deutschA', 'japanisch', 'deutschB', 'trailer', 'fremd', 'ohne'].map((v) => weg({ platform: 'youtube', zugang: 'kauf', url: yt(v) })) },
] as unknown as Title[]
const releases = [{ titleId: 11, platform: 'netflix', netflixOriginal: true }, { titleId: 13, platform: 'netflix' }, { titleId: 99, platform: 'netflix', netflixOriginal: true }] as unknown as Release[]
const n = kennzeichneBelegeAusDateien(titel, new Set([motnTonSchluessel(4, MOTN_URL)]), releases)
const beleg = (i: number, j = 0) => titel[i]!.streams[j]!.dubBeleg

console.log('\nLader mit Kulisse:')
pruefe('Handbeleg aus der Handdatei: hand@Prüfdatum', beleg(0) === 'hand@2026-11-12', beleg(0))
pruefe('Crunchyroll-Katalog aus der Katalogdatei: katalog@Abrufdatum', beleg(0, 1) === 'katalog@2026-11-23', beleg(0, 1))
pruefe('Prime-Meldung aus der Meldungsdatei: meldung', beleg(1) === 'meldung', beleg(1))
pruefe('gesperrte Prime-Seite (belege-entfernt) zählt nicht: kein Beleg', beleg(2) === undefined, beleg(2))
pruefe('Weg aus motnTon: tonspur', beleg(3) === 'tonspur', beleg(3))
pruefe('Weg ohne jede Quelle bleibt ohne Beleg', beleg(4) === undefined, beleg(4))
pruefe('ADN-Staffel, in der jede Folge vde trägt: adn', beleg(5) === 'adn', beleg(5))
pruefe('ADN-Staffel ohne vde und gemischte Serie ohne Staffel: kein Beleg', beleg(5, 1) === undefined && beleg(5, 2) === undefined, [beleg(5, 1), beleg(5, 2)])
pruefe('einzelne vde-Folge unter lauter Untertiteln (Ausreißer): kein Beleg', beleg(5, 3) === undefined, beleg(5, 3))
const adnBeleg = (id: number) => titel.find((t) => t.id === id)!.streams[0]!.dubBeleg
pruefe('Trailer zählt nicht als Folge: TV-Titel und Film tragen adn', adnBeleg(900010) === 'adn' && adnBeleg(900011) === 'adn', [adnBeleg(900010), adnBeleg(900011)])
pruefe('OVA ohne vde nimmt dem TV-Titel den Beleg nicht', adnBeleg(900012) === 'adn', adnBeleg(900012))
pruefe('derselbe OVA-Eintrag zählt beim OVA-Titel weiter: kein Beleg', adnBeleg(900013) === undefined, adnBeleg(900013))
pruefe('Adresse ohne Staffel: die Zuordnung nennt die deutsche Staffel 1', adnBeleg(900001) === 'adn', adnBeleg(900001))
pruefe('Staffel 2 ohne vde und Titel ohne Zuordnung: kein Beleg', adnBeleg(900002) === undefined && adnBeleg(900003) === undefined, [adnBeleg(900002), adnBeleg(900003)])
const ytBelege = titel.find((t) => t.id === 900020)!.streams.map((s) => s.dubBeleg)
pruefe('YouTube-Seite nennt deutschen Ton: meldung, je Video', ytBelege[0] === 'meldung' && ytBelege[2] === 'meldung', ytBelege)
pruefe('japanischer Ton, Trailer, fremde Fassung und ungelesenes Video: kein Beleg', ytBelege.filter(Boolean).length === 2, ytBelege)
pruefe('Crunchyroll-Urteil „nein“, Rohantwort mit deutscher Staffel: katalog@Abruftag', beleg(6) === 'katalog@2026-09-17', beleg(6))
pruefe('unlesbare Rohantwort bricht nicht ab und belegt nichts', beleg(6, 1) === undefined, beleg(6, 1))
pruefe('Crunchyroll-Video eines Films mit Deutsch: katalog@Prüfdatum', beleg(6, 2) === 'katalog@2026-12-14', beleg(6, 2))
const primeBelege = (id: number) => titel.find((t) => t.id === id)!.streams.map((s) => s.dubBeleg)
pruefe('aufgerufene Seite, unter der das Deutsch von einer anderen Staffel stammt: nicht „gemeldet“; gelesene Seite und ihre erste Folge schon', JSON.stringify(primeBelege(16)) === JSON.stringify([undefined, 'meldung', 'meldung']), primeBelege(16))
pruefe('aufgerufene und gelesene Seite sind dieselbe Ausgabe (gti aus amazon-gti-belegt): meldung', primeBelege(17)[0] === 'meldung', primeBelege(17))
pruefe('erste Folge einer Kanal-Seite ohne zweite Quelle: nicht „gemeldet“', primeBelege(18).every((b) => b !== 'meldung'), primeBelege(18))
pruefe('Kanal-Adresse, die Meldung nennt keine gelesene Seite: nicht „gemeldet“', primeBelege(19).every((b) => b !== 'meldung'), primeBelege(19))
pruefe('umgeleitete Adresse, unter der immer dieselbe Seite gelesen wurde: meldung', primeBelege(20)[0] === 'meldung', primeBelege(20))
pruefe('Prime-Kanal ohne zweite Quelle: weder Hand noch Meldung', beleg(7) === undefined, beleg(7))
pruefe('Netflix-Staffelliste mit gemessenem Urteil (urteile, anbieter-roh): meldung', beleg(8) === 'meldung', beleg(8))
pruefe('Netflix-Eigenproduktion aus den Terminen: netflix-eigen', beleg(9) === 'netflix-eigen', beleg(9))
pruefe('Ja an anderer Prime-Seite aus der Handdatei: anderswo', beleg(10) === 'anderswo', beleg(10))
pruefe('Netflix-Termin ohne Eigenproduktion: kein Kennzeichen', beleg(11) === undefined, beleg(11))
pruefe('Ja allein aus dem Urteil aus Stufe 3: anderswo', beleg(12) === 'anderswo', beleg(12))
pruefe('Zeile mit nurArtikel aus der Handdatei: artikel@Datum', beleg(13) === 'artikel@2026-12-15', beleg(13))
pruefe('der Lader zählt die Wege mit Beleg, Kennzeichen zählen nicht', n === 19, n)

const { beurteileAdnVerweis, ladeAdnArchiv } = await import('./lib/adn-sprachen.ts')
const archiv = ladeAdnArchiv()
const mitStaffel = beurteileAdnVerweis(`${ADN}/803`, archiv, { staffel: '1' })
const ohneStaffel = beurteileAdnVerweis(`${ADN}/803`, archiv)
pruefe('Befund mit zugeordneter Staffel nennt Art und Staffel', mitStaffel.art === 'staffel' && mitStaffel.grund.includes('ADN-Staffel 1 von 803'), mitStaffel)
pruefe('ohne Zuordnung bleibt es die gemischte Serie', ohneStaffel.art === 'gemischt' && ohneStaffel.grund.includes('Serie 803'), ohneStaffel)
const ganz = beurteileAdnVerweis(`${ADN}/801`, archiv, { zaehlt: (f) => f.beiwerk === undefined })
pruefe('Serie ohne Staffel: Art serie', ganz.art === 'serie' && ganz.grund.includes('Serie 801'), ganz)

const { keineFolge } = await import('./lib/adn-ausreisser.ts')
pruefe('keineFolge: Trailer und (NC) ja, Folge und OVA nein', keineFolge({ type: 'PV' }) && keineFolge({ number: 'Trailer 1' }) && keineFolge({ shortNumber: '1 (NC)' }) && !keineFolge({ type: 'EPS', shortNumber: '1' }) && !keineFolge({ type: 'OAV' }))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Belegart-Lader: Zusicherungen ok')
