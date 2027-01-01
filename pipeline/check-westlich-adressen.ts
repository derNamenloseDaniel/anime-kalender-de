/**
 * Cartoons und Animationsfilme: Der Knopf öffnet den Anbieter, den er nennt (28.12.2026, „RTL+“ öffnete Amazon). Gebaut wird mit den echten
 * Bauschritten (`schreibeCartoons`, `baueFilmTitel`) in einer Wegwerf-Wurzel (`AK_ROOT`) aus erfundenen Titeln; Kanal-Namen und Adressformen
 * stammen aus JustWatch. Dazu die Bestandswache `check-weg-fremder-rechner-bestand.ts` je an einem guten und einem falschen Bestand.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { FilmRoh } from './lib/animationsfilm-roh.ts'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'westlich-adressen-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
const schreibe = (teile: string[], inhalt: unknown): void => writeFileSync(join(wurzel, ...teile), JSON.stringify(inhalt))

let verletzt = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const gti = (n: number): string => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.00000000-0000-0000-0000-00000000000${n}`
const RTL = 'https://plus.rtl.de/video-tv/filme/erfunden-900001'
const CR = 'https://www.crunchyroll.com/de/series/GERFUNDEN'
const kanalRtl = { anbieter: 'RTL+ Max Amazon Channel', art: 'FLATRATE', url: gti(1) }
const echtRtl = { anbieter: 'RTL+', art: 'FLATRATE', url: RTL }
const prime = (n: number) => ({ anbieter: 'Amazon Prime Video', art: 'FLATRATE', url: gti(n) })
const kurz = (t: Title | undefined): string[] => (t?.streams ?? []).map((s) => [s.platform, s.kanal ? `(${s.kanal})` : '', s.kanaele ? `[${s.kanaele.join()}]` : '', s.zugang ?? '', s.url || 'ohne Adresse', s.dub ? 'deutsch' : ''].filter(Boolean).join(' '))

/** Die Lagen, an Film und Cartoon gleich: Anbieter laut TMDB, Angebote laut JustWatch, erwartete Wege. */
const LAGEN: { name: string; anbieterDe: string[]; jw: { anbieter: string; art: string; url?: string }[]; soll: string[] }[] = [
  { name: 'Kanal steht vor dem Anbieter: die Adresse des Anbieters', anbieterDe: ['RTL+ Max Amazon Channel', 'RTL+'], jw: [kanalRtl, echtRtl], soll: [`rtlplus ${RTL}`] },
  { name: 'nur der Kanal: Prime Video mit Kanalname', anbieterDe: ['RTL+ Max Amazon Channel'], jw: [kanalRtl], soll: [`primevideo (RTL+ Max) abo ${gti(1)}`] },
  { name: 'Anbieter genannt, Adresse nur am Kanal: beide, der Anbieter ohne Adresse', anbieterDe: ['RTL+', 'RTL+ Max Amazon Channel'], jw: [kanalRtl], soll: ['rtlplus ohne Adresse', `primevideo (RTL+ Max) abo ${gti(1)}`] },
  { name: 'Anbieter genannt, nirgends eine Adresse: nur der Anbieter', anbieterDe: ['RTL+', 'RTL+ Max Amazon Channel'], jw: [], soll: ['rtlplus ohne Adresse'] },
  { name: 'nur der Kanal, ohne Adresse: Prime mit Kanalname ohne Adresse', anbieterDe: ['Crunchyroll Amazon Channel'], jw: [], soll: ['primevideo (Crunchyroll) abo ohne Adresse'] },
  { name: 'Prime führt schon auf dieselbe Seite: ein Weg mit Kanal', anbieterDe: ['Amazon Prime Video', 'RTL+ Max Amazon Channel'], jw: [kanalRtl, prime(1)], soll: [`primevideo [RTL+ Max] ${gti(1)}`] },
  { name: 'Prime auf anderer Seite: zwei Wege', anbieterDe: ['Amazon Prime Video', 'RTL+ Max Amazon Channel'], jw: [kanalRtl, prime(2)], soll: [`primevideo ${gti(2)}`, `primevideo (RTL+ Max) abo ${gti(1)}`] },
  { name: 'ein anderer Anbieter bleibt, wie er ist', anbieterDe: ['Crunchyroll', 'Netflix'], jw: [{ anbieter: 'Crunchyroll', art: 'FLATRATE', url: CR }], soll: [`crunchyroll ${CR}`, 'netflix ohne Adresse'] },
  { name: 'der Kanal steht zuerst: die Reihenfolge der Wege bleibt', anbieterDe: ['RTL+ Max Amazon Channel', 'Netflix'], jw: [kanalRtl], soll: [`primevideo (RTL+ Max) abo ${gti(1)}`, 'netflix ohne Adresse'] },
  { name: 'ein Kanal mit Adresse außerhalb von Amazon: Kanal ohne Adresse', anbieterDe: ['RTL+ Max Amazon Channel'], jw: [{ ...kanalRtl, url: RTL }], soll: ['primevideo (RTL+ Max) abo ohne Adresse'] },
  { name: 'Abo vor Kauf, gleich in welcher Reihenfolge', anbieterDe: ['Netflix', 'Crunchyroll'], jw: [{ anbieter: 'Netflix', art: 'BUY', url: 'https://www.netflix.com/title/1' }, { anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/2' }, { anbieter: 'Crunchyroll', art: 'FLATRATE', url: CR }, { anbieter: 'Crunchyroll', art: 'BUY', url: `${CR}2` }], soll: ['netflix https://www.netflix.com/title/2', `crunchyroll ${CR}`] },
  { name: 'eine Adresse auf fremdem Rechner ist keine Adresse des Anbieters', anbieterDe: ['Netflix'], jw: [{ anbieter: 'Netflix', art: 'FLATRATE', url: gti(3) }], soll: ['netflix ohne Adresse'] },
]

const HEUTE = '2026-12-28'
const { animeFilmIndex } = await import('./lib/animationsfilm-zwilling.ts')

schreibe(['data', 'kino-ankuendigungen.yaml'], [])
schreibe(['data', 'anisearch-ids-hand.yaml'], [])
schreibe(['data', 'dub-confirmed.yaml'], [])
const { baueFilmTitel } = await import('./bau/animationsfilme.ts')
const { schreibeCartoons } = await import('./bau/nebendateien.ts')
const { tonAnbieterNamen } = await import('./lib/cartoons.ts')
const { cartoonsAusRoh } = await import('./bau/cartoon-zu-anime.ts')
const { main } = await import('./check-weg-fremder-rechner-bestand.ts')

function filme(): void {
  console.log('Animationsfilme:')
  const film = (n: number, o: Partial<FilmRoh>): FilmRoh => ({ id: -(100_900_000 + n), tmdbId: 900_000 + n, titleOrig: `Film ${n}`, sprache: 'en', jahr: 2020, start: '2020-03-01', genres: ['Animation'], anbieterDe: [], land: ['US'], stimmen: 500, geholtAm: HEUTE, ...o })
  const bau = (roh: FilmRoh[], belege: Parameters<typeof baueFilmTitel>[2] = []) => baueFilmTitel(Object.fromEntries(roh.map((f) => [f.id, f])), animeFilmIndex([], {}), belege, HEUTE).titel
  const titel = bau(LAGEN.map((l, i) => film(i, { anbieterDe: l.anbieterDe, jw: l.jw })))
  for (const [i, l] of LAGEN.entries()) pruefe(l.name, kurz(titel[i]), l.soll)
  const suche = bau([film(53, { anbieterDe: ['Netflix'], jw: [{ anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/search?q=film' }] })])[0]
  pruefe('eine Suche ist keine Adresse', kurz(suche), ['netflix ohne Adresse'])
  pruefe('deutsches Original: der Kanal-Weg behält sein Deutsch', kurz(bau([film(50, { sprache: 'de', anbieterDe: ['RTL+ Max Amazon Channel'], jw: [kanalRtl] })])[0]), [`primevideo (RTL+ Max) abo ${gti(1)} deutsch`])
  const beleg = { anilistId: -100_900_051, platform: 'primevideo' as const, dub: true as const, checkedAt: HEUTE, url: gti(7) }
  pruefe('ein Prime-Beleg meint nie den Kanal', kurz(bau([film(51, { anbieterDe: ['RTL+ Max Amazon Channel'], jw: [kanalRtl] })], [beleg])[0]), [`primevideo (RTL+ Max) abo ${gti(1)}`, `primevideo ${gti(7)} deutsch`])
  const mitTon = (jw: FilmRoh['jw']) => bau([film(52, { anbieterDe: ['RTL+ Max Amazon Channel'], jw })])[0]!.dubHinweis?.anbieter
  pruefe('Ton nur am Kanal, kein RTL+: der Hinweis nennt Amazon', mitTon([{ ...kanalRtl, de: true }]), ['Amazon Prime (RTL+ Max)'])
  pruefe('Ton nur am Kanal, RTL+ selbst im Angebot: der Hinweis nennt RTL+', mitTon([{ ...kanalRtl, de: true }, echtRtl]), ['RTL+'])
  const artenVon = (jw: NonNullable<FilmRoh['jw']>) => bau([film(54, { anbieterDe: ['RTL+ Max Amazon Channel'], jw })])[0]!.dubHinweis?.arten
  pruefe('Die Art des Angebots steht auch dann da, wenn der Kanal nach RTL+ heißt', [artenVon([{ ...kanalRtl, de: true }]), artenVon([{ ...kanalRtl, de: true }, echtRtl])], [['a'], ['a']])
}

function cartoons(): void {
  console.log('Cartoons:')
  const eintrag = (n: number, o: Record<string, unknown>) => [String(-n), { id: -n, tmdbId: n, titleEn: `Serie ${n}`, genres: ['Animation'], anbieterDe: [], land: ['US'], studios: [], keywords: [], geholtAm: HEUTE, ...o }]
  const BIENE = 900_090
  const JE_STAFFEL = 900_091
  const RTL_JE_STAFFEL = 900_092
  schreibe(['data', 'cartoons.json'], Object.fromEntries([
    ...LAGEN.map((l, i) => eintrag(900_001 + i, { anbieterDe: l.anbieterDe })),
    eintrag(BIENE, { anbieterDe: ['Netflix'] }),
    eintrag(JE_STAFFEL, { anbieterDe: ['RTL+ Max Amazon Channel'], episodes: 20 }),
    eintrag(RTL_JE_STAFFEL, { anbieterDe: ['RTL+', 'RTL+ Max Amazon Channel'], episodes: 20 }),
  ]))
  const ton = { audio: ['de'] }
  const ohneTon = { ...kanalRtl, audio: [] }
  const staffel = (nr: number, angebote: unknown[]) => ({ nr, folgen: 10, angebote })
  schreibe(['data', 'justwatch-audio.json'], Object.fromEntries([
    ...LAGEN.map((l, i) => [String(-(900_001 + i)), { geprueftAm: HEUTE, angebote: l.jw.map((a) => ({ ...a, audio: [] })) }]),
    [String(-BIENE), { geprueftAm: HEUTE, angebote: [{ anbieter: 'Die Biene Maja & Friends', art: 'FLATRATE', url: gti(4), audio: [] }, { anbieter: 'Sky Go', art: 'FLATRATE', url: 'https://shop.example/sky', audio: [] }, { anbieter: 'Amazon Video', art: 'BUY', url: gti(5), audio: [] }] }],
    [String(-RTL_JE_STAFFEL), { geprueftAm: HEUTE, jwId: 'ts900092', angebote: [{ ...kanalRtl, ...ton }, echtRtl, { anbieter: 'WOW', art: 'FLATRATE', url: 'https://www.wowtv.de/erfunden', audio: [] }], staffeln: [staffel(1, [{ ...kanalRtl, ...ton }]), staffel(2, [ohneTon, { anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1', ...ton }])] }],
    [String(-JE_STAFFEL), { geprueftAm: HEUTE, jwId: 'ts900091', angebote: [{ ...kanalRtl, ...ton }], staffeln: [staffel(1, [{ ...kanalRtl, ...ton }]), staffel(2, [ohneTon, { anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1', ...ton }])] }],
  ]))
  const zeilen: string[] = []
  const { log } = console
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    schreibeCartoons()
  } finally {
    console.log = log
  }
  const titel = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), 'utf8')) as Title[]
  const von = (n: number) => titel.find((t) => t.id === -n)
  for (const [i, l] of LAGEN.entries()) pruefe(l.name, kurz(von(900_001 + i)), l.soll)
  pruefe('Kanal ohne „Amazon“ im Namen: nur der heißt nach Amazon', von(BIENE)?.watchLinks?.map((w) => w.name), ['Amazon Prime (Die Biene Maja & Friends)', 'Sky Go', 'Amazon Video'])
  pruefe('je Staffel zählt der Ton des Kanals nur dort, wo JustWatch ihn nennt', von(JE_STAFFEL)?.streams.map((s) => [s.kanal, s.teilBereich?.von, s.dubQuelle ?? '']), [['RTL+ Max', 1, 'justwatch'], ['RTL+ Max', 11, '']])
  pruefe('RTL+ selbst übernimmt den Ton seines Kanals je Staffel (JustWatch nennt ihn nur dort)', von(RTL_JE_STAFFEL)?.streams.map((s) => [s.platform, s.url, s.teilBereich?.von, s.dubQuelle ?? '']), [['rtlplus', RTL, 1, 'justwatch'], ['rtlplus', RTL, 11, '']])
  pruefe('Tonhinweis: ohne RTL+ heißt er nach Amazon, mit RTL+ nach RTL+', [JE_STAFFEL, RTL_JE_STAFFEL].map((n) => von(n)?.dubHinweis?.anbieter), [['Amazon Prime (RTL+ Max)'], ['RTL+']])
  pruefe('der Bau nennt beide Zahlen', zeilen.filter((z) => /mit Adresse von JustWatch|mit Amazon-Kanal/.test(z)).map((z) => z.replace('[pipeline] ', '')), ['7 Cartoon-Verweise mit Adresse von JustWatch', '8 Cartoons mit Amazon-Kanal statt Anbieter (Prime Video mit Kanalname)'])
}

/** Der umgezogene Cartoon aus dem rohen Eintrag führt dieselben Anbieter und Kanäle wie der ausgelieferte; eine eigene Adresse trägt nur der Kanal. */
function umzug(): void {
  console.log('Cartoons aus dem rohen Eintrag (Umzug zum Anime):')
  const roh = Object.fromEntries(LAGEN.map((l, i) => [String(-(900_001 + i)), { id: -(900_001 + i), titleEn: `Serie ${i}`, anbieterDe: l.anbieterDe, genres: [], studios: [], keywords: [] }]))
  const jw = Object.fromEntries(LAGEN.map((l, i) => [String(-(900_001 + i)), { angebote: l.jw }]))
  const titel = cartoonsAusRoh(roh as unknown as Parameters<typeof cartoonsAusRoh>[0], jw as Parameters<typeof cartoonsAusRoh>[1])
  const ohneAdresse = (z: string): string => (z.includes('(') ? z : z.replace(/ (https:\S+|ohne Adresse)$/, ' ohne Adresse'))
  for (const [i, l] of LAGEN.entries()) {
    if (l.soll.some((z) => z.includes('['))) continue
    pruefe(l.name, kurz(titel[i]), l.soll.map(ohneAdresse))
  }
}

function namen(): void {
  console.log('Namen im Tonhinweis:')
  pruefe('Kanal-Zusatz fällt weg, auch klein geschrieben und mit Leerzeichen am Ende', tonAnbieterNamen(['ZDF Select Amazon Channel ', 'ZDFtivi Amazon channel', 'HBO Max Amazon Channel']), ['ZDF Select', 'ZDFtivi', 'HBO Max'])
  pruefe('Anbieter und sein Kanal zugleich: einmal der Anbieter', tonAnbieterNamen(['RTL+ Max Amazon Channel', 'RTL+', 'Amazon Prime Video with Ads']), ['RTL+', 'Prime Video'])
}

function wache(): void {
  console.log('Bestandswache:')
  const weg = (platform: string, url: string, mehr: object = {}) => ({ platform, url, ...mehr })
  const lauf = (dateien: Partial<Record<string, unknown[]>>): [number, string] => {
    const gut = [{ id: 900_201, streams: [weg('rtlplus', RTL), weg('netflix', '')] }, { id: 900_202, streams: [weg('aniverse', gti(5)), weg('primevideo', gti(6), { kanal: 'RTL+ Max' })] }]
    const alles: Record<string, unknown[]> = { titles: gut, cartoons: gut, animationsfilme: gut, 'ohne-synchro': gut, releases: [{ slug: 'a', titleId: 900_201, platform: 'tv' }, { slug: 'b', titleId: 900_202, platform: 'aniverse', platformUrl: gti(5) }], ...dateien }
    for (const [name, inhalt] of Object.entries(alles)) schreibe(['public', 'data', `${name}.json`], inhalt)
    const zeilen: string[] = []
    const { log, error } = console
    console.log = console.error = (...a: unknown[]) => void zeilen.push(a.join(' '))
    try {
      return [main(wurzel), zeilen.join('\n')]
    } finally {
      Object.assign(console, { log, error })
    }
  }
  const [code, text] = lauf({})
  pruefe('guter Bestand: grün, mit Zahl', [code, /16 Wege und 2 Termine/.test(text)], [0, true])
  for (const datei of ['titles', 'cartoons', 'animationsfilme', 'ohne-synchro']) {
    const [rot, meldung] = lauf({ [datei]: [{ id: 900_203, streams: [weg('netflix', ''), weg('rtlplus', gti(1))] }] })
    pruefe(`${datei}: „RTL+“ öffnet Amazon ist rot`, [rot, meldung.includes('VERSTÖSSE: 1'), meldung.includes('900203')], [1, true, true])
  }
  pruefe('falsche Seite hinter richtiger Adresse ist rot', lauf({ titles: [{ id: 900_204, streams: [weg('rtlplus', RTL, { seite: gti(1) })] }] })[0], 1)
  pruefe('falsche Terminadresse ist rot', lauf({ releases: [{ slug: 'c', titleId: 900_205, platform: 'netflix', platformUrl: RTL }] })[0], 1)
  pruefe('Aniverse darf bei Amazon liegen, nicht anderswo', lauf({ titles: [{ id: 900_206, streams: [weg('aniverse', RTL)] }] })[0], 1)
  pruefe('leere Titeldatei ist rot', lauf({ cartoons: [] })[0], 1)
  pruefe('leere Termindatei ist rot', lauf({ releases: [] })[0], 1)
}

try {
  filme()
  cartoons()
  umzug()
  namen()
  wache()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`\n${faelle - verletzt}/${faelle} Fälle grün`)
process.exit(verletzt ? 1 : 0)
