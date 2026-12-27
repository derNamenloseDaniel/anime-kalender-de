/**
 * Zusicherung (27.12.2026): Ein Titel, der bisher nur im Katalog steht, bekommt mit seinem belegten Termin einen Platz im Kalender — über einen kuratierten Eintrag
 * (Apothekerin-Film 200929), über eine Lesung oder über eine Meldung mit deutscher Fassung. Ohne belegte Fassung kommt keiner herein. Und eine Neufassung mit
 * eigenem Namen (THE ONE PIECE 171630) hängt nicht an der alten Serie (21). Echter Weg: `baueTitelGemessen`, `baueReleases`, `ergaenzeTermineAusNewsUndTv`,
 * `verschiebeHinterToggle`, `pruefeErgebnis` gegen eine Kulisse unter `AK_ROOT`; Wortlaut der beiden Anlässe von Anime2You, übrige Kennungen erfunden.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { DatiertNews, TerminVerlauf } from './lib/news-verlauf.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-termin-nur-katalog-'))
const schreibe = (pfad: string[], inhalt: unknown) => {
  const ziel = join(wurzel, ...pfad)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
festeUhr('2026-12-27T10:00:00Z')
const HEUTE = '2026-12-27'
const START = '2027-03-30'
const FILM = 200929
const ALT = 21
const NEU = 171630
/** Erste Staffel im Hauptbestand, die zweite liegt nur im Katalog. */
const ERSTE = 900040

const ARTIKEL = 'https://www.anime2you.de/news/'
const lesung = (nr: number, titel: string, mehr: object = {}) => ({
  titel,
  zitat: `Der Film »${titel}« kommt am 30. März 2027 mit deutscher Synchronisation in die deutschen Kinos.`,
  art: 'kino',
  sprache: 'deutsch',
  plattform: 'kino',
  datum: START,
  uhrzeit: null,
  anbieter: 'Verleih',
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: null,
  warnungen: [],
  artikelId: String(nr),
  artikel: `Kinostart von »${titel}«`,
  quelle: `${ARTIKEL}${nr}/`,
  veroeffentlicht: '2026-12-09',
  gelesenAm: '2026-12-09',
  ...mehr,
})
const LESUNGEN = [
  lesung(1, 'Lesung Deutsch', { sprache: 'deutsch+omu' }),
  lesung(2, 'Lesung Unklar', { sprache: 'unklar' }),
  lesung(3, 'Lesung Untertitel', { sprache: 'omu' }),
  lesung(4, 'Lesung Handurteil'),
  lesung(5, 'Lesung Altes Jahr'),
  lesung(6, 'Lesung Ohne Tag', { datum: null }),
]
const meldung = (nr: number, kopf: string, kontext: string, mehr: object = {}) => ({
  articleTitle: kopf,
  articleUrl: `${ARTIKEL}${nr}/`,
  publishedAt: '2026-12-02',
  category: 'streaming',
  platforms: ['netflix'],
  dates: [{ iso: '2027-02-04', context: kontext }],
  dub: 'ja',
  alreadyCurated: false,
  ...mehr,
})
/* Der Anlass, wortgleich aus `data/proposals/anime2you.json` (Artikel 1080122). */
const REBOOT = meldung(1080122, 'Netflix enthüllt Termin des »One Piece«-Reboots + Synchro-Trailer', 'te Staffel der Neuadaption mit dem Titel »THE ONE PIECE« steht ab dem 4. Februar 2027 weltweit auf Netflix zur Verfügung. […] Der Beitrag')
const MELDUNGEN = [
  REBOOT,
  meldung(11, 'Start von »Meldung Deutsch« steht fest', '»Meldung Deutsch« startet auf Deutsch'),
  meldung(12, 'Start von »Meldung Untertitel« steht fest', '»Meldung Untertitel« startet im Originalton mit deutschen Untertiteln', { dub: 'nein' }),
  meldung(13, 'Start von »Meldung Simulcast« steht fest', '»Meldung Simulcast« startet', { dub: 'unklar', platforms: ['crunchyroll'] }),
  meldung(14, 'Start von »Meldung Altes Jahr« steht fest', '»Meldung Altes Jahr« startet auf Deutsch'),
  meldung(15, 'Zweite Staffel von »Erste Reihe« startet', 'die zweite Staffel startet auf Deutsch'),
  meldung(17, 'Termin des »Alte Sache«-Reboots steht fest', 'die Neuauflage mit dem Titel »Ganz Neue Sache« startet auf Deutsch'),
  meldung(18, 'Start von »Wilde Wellen« steht fest', '»Wilde Wellen« startet auf Deutsch'),
  { ...meldung(16, 'Netflix: Alle Anime-Neuzugänge', ''), dates: [], dub: 'unklar', sammel: [{ titel: 'Liebe & Luegen', datum: '2027-02-04', deutsch: true, woechentlich: false, stream: ['Netflix'], folgen: 7 }] },
]

/** Katalogtitel: Kennung, Name, Jahr, Format. Alle hinter dem Schalter. */
const KATALOG: [number, string, number, string][] = [
  [FILM, 'Kusuriya no Hitorigoto: Bouhi no Hihou', 2026, 'MOVIE'], [NEU, 'THE ONE PIECE', 2027, 'ONA'],
  [900001, 'Lesung Deutsch', 2026, 'MOVIE'], [900002, 'Lesung Unklar', 2026, 'MOVIE'], [900003, 'Lesung Untertitel', 2026, 'MOVIE'], [900004, 'Lesung Handurteil', 2026, 'MOVIE'],
  [900005, 'Lesung Altes Jahr', 2018, 'MOVIE'], [900006, 'Lesung Ohne Tag', 2026, 'MOVIE'],
  [900011, 'Meldung Deutsch', 2027, 'ONA'], [900012, 'Meldung Untertitel', 2027, 'ONA'], [900013, 'Meldung Simulcast', 2027, 'TV'], [900014, 'Meldung Altes Jahr', 2018, 'TV'],
  [900015, 'Fortsetzung Season 2', 2027, 'TV'], [900016, 'Liebe and Luegen', 2027, 'ONA'], [900017, 'Ganz Neue Sache', 2027, 'ONA'], [900018, 'Wilde Wellen: Das grosse Rennen', 2027, 'ONA'],
  [900021, 'Kuratiert Ohne Termin', 2026, 'MOVIE'], [900022, 'Kuratiert Untertitel', 2026, 'MOVIE'], [900023, 'Kuratiert Ueber Slug', 2026, 'MOVIE'], [900024, 'Niemand Nennt Ihn', 2026, 'MOVIE'],
]
const REIHE: Record<number, number> = { [NEU]: ALT, 900015: ERSTE }
const hinter = KATALOG.map(([id, titleRomaji, jpYear, format]) => ({ id, titleRomaji, titleEn: titleRomaji, jpYear, format, ...(REIHE[id] ? { franchiseId: REIHE[id] } : {}) }))
schreibe(['data', 'cache', 'anilist-katalog.json'], { eintraege: [...KATALOG, [ERSTE, 'Erste Reihe laut Katalog', 2025, 'TV'] as const].map(([id, name, jahr, format]) => ({ id, mal: id + 1, t: [name, name, null], format, jahr, folgen: format === 'MOVIE' ? 1 : 7, start: jahr === 2027 ? '2027-02-04' : `${jahr}-12-11`, genres: [], score: null, cover: null, rel: [] })) })
schreibe(['data', 'anisearch-dubs.json'], Object.fromEntries(KATALOG.map(([id]) => [id, '-'])))
schreibe(['data', 'ohne-synchro-von-hand.yaml'], '- anilistId: 900004\n  sources:\n    - https://example.org/probe\n')
schreibe(['data', 'ankuendigungen.yaml'], 'eintraege: []\n')
for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'synchro-von-hand.yaml']) schreibe(['data', leer], '[]\n')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel

const kurator = (slug: string, mehr: object = {}) => ({ slug, platform: 'kino', releaseType: 'movie', schedule: { firstEpisodeDate: START }, sources: [`${ARTIKEL}1083003/`], ...mehr })
const KURATIERT = [
  kurator('apothekerin-film-schatz-kino', { anilistId: FILM, titleDe: 'Die Tagebücher der Apothekerin: Der Schatz einer verstorbenen Dame' }),
  kurator('kuratiert-ohne-termin', { anilistId: 900021, schedule: undefined }),
  kurator('kuratiert-untertitel', { anilistId: 900022, sprache: 'omu' }),
  kurator('kuratiert-ueber-slug'),
  kurator('kuratiert-schon-da', { anilistId: ERSTE }),
]
const SLUGS = { 'kuratiert-ueber-slug': 900023 }

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const alteSerie = { id: ALT, idMal: ALT, title: { romaji: 'ONE PIECE', english: 'ONE PIECE', native: null }, format: 'TV', status: 'RELEASING', episodes: null, startDate: { year: 1999, month: 10, day: 20 }, seasonYear: 1999, genres: [], tags: [], externalLinks: [], relations: { edges: [] }, studios: { nodes: [] }, coverImage: { large: null } }
const ersteStaffel = { ...alteSerie, id: ERSTE, idMal: ERSTE, title: { romaji: 'Erste Reihe', english: 'Erste Reihe', native: null }, startDate: { year: 2025, month: 1, day: 5 }, seasonYear: 2025, episodes: 12 }
const HAUPT = [
  { id: ALT, titleEn: 'ONE PIECE', jpYear: 1999, format: 'TV' },
  { id: ERSTE, titleEn: 'Erste Reihe', jpYear: 2025, format: 'TV', episodes: 12 },
]
const alteTermine = (): Release[] => [{ slug: 'one-piece-adn', titleId: ALT, name: 'One Piece', platform: 'adn', releaseType: 'batch', schedule: { firstEpisodeDate: '2019-05-20' }, year: 2019, sources: ['https://example.org/adn'] } as unknown as Release]

interface Lauf { titles: Map<number, Title>; releases: Release[]; zeilen: string[] }
type Stand = { haupt: unknown[]; hinter: unknown[] }

/** Ein Bau vom Titel bis zum Verschieben, mit dem Bestand des Vorlaufs. */
async function bau(vorher: Stand): Promise<Lauf> {
  schreibe(['public', 'data', 'titles.json'], vorher.haupt)
  schreibe(['public', 'data', 'ohne-synchro.json'], vorher.hinter)
  schreibe(['data', 'proposals', 'anime2you.json'], { proposals: MELDUNGEN })
  schreibe(['data', 'proposals', 'anime2you-extraktion.json'], { gelesen: {}, vorschlaege: LESUNGEN })
  const { baueTitelGemessen } = await import('./bau/anisearch-abweichungen.ts')
  const { baueReleases } = await import('./bau/05-releases.ts')
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const { verschiebeHinterToggle } = await import('./bau/hinter-toggle.ts')
  const zeilen: string[] = []
  const [log, warn] = [console.log, console.warn]
  console.log = console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    const curated = KURATIERT as never
    const { titles, jpStart } = baueTitelGemessen({ byMal: {}, confidenceRaw: {}, byAniId: { [ALT]: alteSerie as never, [ERSTE]: ersteStaffel as never }, anisearch: {}, curated, curatedIds: SLUGS })
    /* Phase 03 führt die Reihen zusammen (AniList-Relationen); hier stehen sie fest. */
    for (const [id, reihe] of Object.entries(REIHE)) if (titles.has(Number(id))) titles.get(Number(id))!.franchiseId = reihe
    const { releases } = baueReleases({ curated, curatedIds: SLUGS, titles, tmdb: {}, anisearchEpisodes: () => undefined, findCrunchyroll: () => undefined, crKalenderBis: undefined, crunchyroll: { window: { from: HEUTE, to: '2027-01-10' }, entries: [] } as never })
    releases.push(...alteTermine())
    ergaenzeTermineAusNewsUndTv({ titles, releases })
    verschiebeHinterToggle({ titles, releases, jpStart, mitStimmen: new Set(), heuteIso: HEUTE })
    return { titles, releases, zeilen }
  } finally {
    console.log = log
    console.warn = warn
  }
}
const termineVon = (l: Lauf, id: number) => l.releases.filter((r) => r.titleId === id).map((r) => `${r.slug} ${r.schedule.firstEpisodeDate}`)
const ohneTitel = (l: Lauf) => l.releases.filter((r) => !l.titles.has(r.titleId)).map((r) => r.slug)

try {
  const erster = await bau({ haupt: HAUPT, hinter })
  console.log('Kuratierter Termin an einem Katalogtitel:')
  pruefe('der Apothekerin-Film steht mit Titel und Kinostart im Bestand', erster.titles.has(FILM) && termineVon(erster, FILM).join() === `apothekerin-film-schatz-kino ${START}`, termineVon(erster, FILM))
  pruefe('die Kennung aus `curated-ids.json` zählt ebenso', erster.titles.has(900023) && termineVon(erster, 900023).length === 1, termineVon(erster, 900023))
  pruefe('kein Termin zeigt auf einen fehlenden Titel (sonst steht der Bau)', ohneTitel(erster).length === 0, ohneTitel(erster))
  pruefe('nur mit Untertiteln: Titel und Termin bleiben draußen', !erster.titles.has(900022) && !termineVon(erster, 900022).length, termineVon(erster, 900022))
  pruefe('ohne Termin kommt er nicht', !erster.titles.has(900021))
  pruefe('ein abgerufener Titel bleibt, wie er ist', erster.titles.get(ERSTE)?.titleRomaji === 'Erste Reihe', erster.titles.get(ERSTE)?.titleRomaji)
  const { holeZugesagteAusKatalog, kuratierteKennungen } = await import('./bau/zugesagt-aus-katalog.ts')
  const [nichts, zeilen] = [new Map<number, Title>(), [] as string[]]
  const log = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const ohneKatalog = holeZugesagteAusKatalog(nichts, new Map(), new Map(), { haupt: [], hinter: [] }, { curated: [kurator('x', { anilistId: 900090 })] as never }, HEUTE)
  console.log = log
  pruefe('steht er auch nicht im Katalog, sagt es das Protokoll', !ohneKatalog.length && !nichts.size && zeilen.some((z) => z.includes('1 auch dort nicht gefunden (900090)')), zeilen)
  const gezaehlt = kuratierteKennungen({ curated: [kurator('a', { anilistId: 900031 }), kurator('b', { anilistId: 900032, sources: [] }), kurator('c', { anilistId: 900033, schedule: undefined }), kurator('d'), kurator('e'), kurator('f', { anilistId: -7 })] as never, curatedIds: { e: 900034 } })
  pruefe('gezählt wird nur, wer Termin, Quelle und Kennung hat', gezaehlt.join() === '900031,900034', gezaehlt)

  console.log('Meldung oder Lesung mit deutscher Fassung:')
  pruefe('Lesung „deutsch+omu“ mit Kinostart: Titel und Termin', termineVon(erster, 900001).join() === `auto-a2y-900001-kino ${START}` && erster.titles.has(900001), termineVon(erster, 900001))
  pruefe('Meldung mit Zusage: Titel und Termin', termineVon(erster, 900011).join() === 'auto-900011-netflix 2027-02-04' && erster.titles.has(900011), termineVon(erster, 900011))
  pruefe('„Zweite Staffel von »Erste Reihe«“: der Teil der Reihe kommt, auch wenn er anders heißt', erster.titles.has(900015), [...erster.titles.keys()])
  pruefe('Zeile eines Sammelartikels, „&“ statt „and“', termineVon(erster, 900016).join() === 'auto-900016-netflix 2027-02-04', termineVon(erster, 900016))
  pruefe('Neufassung unter eigenem Namen, ohne Verbindung zur alten Reihe', termineVon(erster, 900017).join() === 'auto-900017-netflix 2027-02-04', termineVon(erster, 900017))
  pruefe('Kurzname, der genau einen Titel meint', termineVon(erster, 900018).join() === 'auto-900018-netflix 2027-02-04', termineVon(erster, 900018))
  const soll = [ALT, ERSTE, FILM, NEU, 900001, 900011, 900015, 900016, 900017, 900018, 900023].sort((a, b) => a - b)
  pruefe('sonst kommt keiner: Fassung unklar oder nur Untertitel, Handurteil, anderes Jahr, kein Tag, niemand nennt ihn', [...erster.titles.keys()].sort((a, b) => a - b).join() === soll.join(), [...erster.titles.keys()])
  pruefe('das Protokoll zählt die geholten', erster.zeilen.some((z) => z.includes('Termin mit deutscher Fassung belegt: 10 Titel aus dem Katalog geholt')), erster.zeilen.filter((z) => z.includes('deutscher Fassung belegt')))

  console.log('Neufassung mit eigenem Namen:')
  pruefe('THE ONE PIECE trägt den Netflix-Termin', termineVon(erster, NEU).join() === 'auto-171630-netflix 2027-02-04', termineVon(erster, NEU))
  pruefe('die Serie von 1999 behält ihren Termin und bekommt keinen dazu', termineVon(erster, ALT).join() === 'one-piece-adn 2019-05-20', termineVon(erster, ALT))
  const ohneNeu = await bau({ haupt: HAUPT, hinter: hinter.filter((t) => t.id !== NEU) })
  pruefe('kennt der Bestand den eigenen Namen nicht, entsteht kein Termin, auch nicht an der alten Serie', !termineVon(ohneNeu, NEU).length && termineVon(ohneNeu, ALT).length === 1, [termineVon(ohneNeu, NEU), termineVon(ohneNeu, ALT)])
  const { nameDerNeufassung } = await import('./lib/neufassung-name.ts')
  const name = (kopf: string, satz: string, tag = '2027-02-04') => nameDerNeufassung({ articleTitle: kopf, dates: [{ month: '2027-01', context: 'Reboot mit dem Titel »Falscher Satz«' }, { iso: '2027-02-04', context: satz }] }, tag)
  pruefe('der Name kommt aus dem Satz mit dem Tag', name('Termin des »X«-Reboots', 'die Serie unter dem Namen »X: Neu« startet') === 'X: Neu', name('Termin des »X«-Reboots', 'die Serie unter dem Namen »X: Neu« startet'))
  pruefe('ohne Wort für eine Neufassung gilt die Überschrift', name('Termin von »X«', 'der Film mit dem Titel »X: Der Film« startet') === undefined)
  pruefe('derselbe Name in anderer Schreibweise ist keine Neufassung', name('Termin des »One-Piece«-Reboots', 'das Reboot mit dem Titel »ONE PIECE« startet') === undefined)
  pruefe('nennt der Satz keinen eigenen Namen, gilt die Überschrift', name('Termin des »X«-Reboots', 'startet am 4. Februar') === undefined)

  console.log('Zweiter Bau, die Titel stehen jetzt im Hauptbestand:')
  const zweiter = await bau({ haupt: [...erster.titles.values()], hinter: hinter.filter((t) => !erster.titles.has(t.id)) })
  pruefe('dieselben Titel und Termine', JSON.stringify([...zweiter.titles.keys()].sort()) === JSON.stringify([...erster.titles.keys()].sort()) && zweiter.releases.map((r) => r.slug).join() === erster.releases.map((r) => r.slug).join(), zweiter.releases.map((r) => r.slug))
  const vetter = [
    { id: 900099, titleRomaji: 'Lesung Deutsch', titleEn: 'Lesung Deutsch', jpYear: 2027, format: 'MOVIE' },
    { id: 900098, titleRomaji: 'Meldung Deutsch', titleEn: 'Meldung Deutsch', jpYear: 2027, format: 'ONA' },
  ]
  const mitVetter = await bau({ haupt: [...erster.titles.values()], hinter: [...hinter.filter((t) => !erster.titles.has(t.id)), ...vetter] })
  pruefe('ein Namensvetter im Katalog verdrängt ihn nicht', [900001, 900011].every((id) => mitVetter.titles.has(id) && termineVon(mitVetter, id).length === 1), [...mitVetter.titles.keys()])

  console.log('Neuigkeit zum umgehängten Termin:')
  const { pflegeTerminverlauf } = await import('./lib/news-verlauf.ts')
  const quelle = REBOOT.articleUrl
  const alt: TerminVerlauf = { datum: '2027-02-04', art: 'angekuendigt', titelId: ALT, name: 'One Piece', wurzel: ALT, platform: 'netflix', quelle, am: '2026-12-02' }
  const jetzt = (aus: Partial<DatiertNews> = {}, titel: object = { id: NEU, franchiseId: ALT }): DatiertNews => ({ art: 'angekuendigt', platform: 'netflix', datum: '2027-02-04', release: 'auto-171630-netflix', quelle, am: '2026-12-02', titel, schluessel: 'x', ...aus }) as unknown as DatiertNews
  const zurueck = (m: DatiertNews, vorher: TerminVerlauf = alt) => pflegeTerminverlauf({ datiert: [m], nachId: new Map(), historie: { termine: { 'auto-21-netflix': [vorher] } }, vorherige: [], name: (t) => String(t.id), wurzel: (t) => t.franchiseId ?? t.id, grenze: '2026-11-01', heute: HEUTE, nurOriginalton: new Set() }).filter((x) => x.zurueckgezogen).length
  pruefe('derselbe Artikel, Tag und Anbieter am Titel derselben Reihe: nicht „zurückgezogen“', zurueck(jetzt()) === 0)
  const [umgezogen, aelter] = [jetzt({ am: HEUTE }), jetzt({ am: '2026-11-30' })]
  zurueck(umgezogen)
  zurueck(aelter)
  pruefe('die Ankündigung behält ihren ersten Tag', umgezogen.am === '2026-12-02' && aelter.am === '2026-11-30', [umgezogen.am, aelter.am])
  const faelle: [string, DatiertNews, TerminVerlauf?][] = [
    ['anderer Artikel', jetzt({ quelle: `${ARTIKEL}9/` })], ['anderer Tag', jetzt({ datum: '2027-02-05' })], ['anderer Anbieter', jetzt({ platform: 'disneyplus' })],
    ['andere Reihe', jetzt({}, { id: 900098 })], ['keine Terminaussage', jetzt({ art: 'verspaetet' })], ['ohne Quelle', jetzt({ quelle: undefined }), { ...alt, quelle: undefined }],
  ]
  for (const [fall, m, vorher] of faelle) pruefe(`bleibt „zurückgezogen“: ${fall}`, zurueck(m, vorher) === 1, zurueck(m, vorher))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
