/** Test der Regeltabelle des Mängel-Registers: je Regel Treffer, Ausnahme und Grenzfälle. Die Fortschreibung testet `check-maengel-register.ts`. */
import type { Release, Title } from '../shared/types.ts'
import { alleFolgenGeliefert } from './lib/alle-folgen-geliefert.ts'
import { adresseMehrfach, REGELN, zaehleMaengel, type Kontext } from './lib/maengel-regeln.ts'
import { laufzeitAusnahme, WERTUNG_OHNE_ANILIST_EINTRAG, wertungAusnahme } from './lib/maengel-wertung.ts'
import { baueNeinGilt } from './lib/maengel-nein.ts'
import { alsLookup, bildOhneTmdbWerk } from './lib/bild-sprache.ts'
import { franchiseTeile, type FranchiseTeil } from './lib/folgenzahl-erklaerung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

const HEUTE = '2026-11-16'
/** Ein vollständiger Titel: keine Regel schlägt an. */
const gut = (id: number, ueber: Partial<Title> = {}): Title => ({
  id,
  titleDe: 'Gut',
  jpYear: 2020,
  coverImage: 'c',
  bannerImage: 'b',
  format: 'TV',
  episodes: 12,
  fsk: 12,
  score: 70,
  studios: ['S'],
  genres: ['G'],
  runtimeMin: 24,
  hasVoices: true,
  dubConfidence: 'high',
  jpEnd: '2020-12-01',
  streams: [{ platform: 'netflix', url: `u${id}`, dub: true }],
  watchLinks: [],
  ...ueber,
} as unknown as Title)
const zwoelfFolgen = () => ({ f: Array.from({ length: 12 }, (_, i) => [i + 1, `F${i + 1}`] as [number, string]) })
const kontext = (ueber: Partial<Kontext> = {}): Kontext => ({
  heute: HEUTE,
  coverBekannt: {},
  folgenFilm: {},
  tvFolgeOhneQuelle: {},
  studioOhne: {},
  synopse: () => ({ satz: 'Satz' }),
  folgen: zwoelfFolgen,
  kuenftig: new Set(),
  releases: new Map(),
  discTitel: new Set(),
  adresseMehrfach: new Map(),
  staffelZuordnung: new Map(),
  tvOhneFolge: new Set(),
  franchiseTeile: () => [],
  neinGilt: () => false,
  plakat: () => undefined,
  banner: () => undefined,
  serienbildFremd: () => false,
  quelleOhneGenre: () => false,
  anilistStatus: () => undefined,
  ...ueber,
})
const arten = (t: Title, k = kontext()) => zaehleMaengel([t], k).map((x) => (x.grund ? `${x.art}:${x.grund}` : x.art))
const rel = (ueber: Partial<Release>): Release => ({ titleId: 1, platform: 'netflix', releaseType: 'batch', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2026-01-01', episodeCount: 12 }, ...ueber } as unknown as Release)
const mitReleases = (...r: Release[]) => kontext({ releases: new Map([[1, r]]) })
const ohneFolgen = kontext({ folgen: () => undefined })

pruefe('vollständiger Titel: keine Regel schlägt an', arten(gut(1)).length === 0, arten(gut(1)))
pruefe('Tabelle: jede Art einmal, jede mit Gruppe, Wirkung 1–3 und wer', new Set(REGELN.map((r) => r.art)).size === REGELN.length && REGELN.every((r) => r.wirkung >= 1 && r.wirkung <= 3 && r.wer && ['fehlend', 'schwach', 'falsch'].includes(r.gruppe)), REGELN.map((r) => r.art))

pruefe('cover: Treffer', arten(gut(1, { coverImage: undefined })).join() === 'cover')
pruefe('cover: auf der Handliste cover-ohne-bekannt ist Ausnahme', arten(gut(1, { coverImage: undefined }), kontext({ coverBekannt: { 1: 'TMDB führt ihn nicht' } })).join() === 'cover:ohne-bekanntes-cover')
pruefe('cover: anderer Titel auf der Handliste ändert nichts', arten(gut(1, { coverImage: undefined }), kontext({ coverBekannt: { 2: 'x' } })).join() === 'cover')
pruefe('banner: Treffer', arten(gut(1, { bannerImage: undefined })).join() === 'banner')
/* banner: Ausnahme nur, wenn TMDB keins führt (null) und kein Teil der Reihe eins hat */
const ohneBanner = gut(1, { bannerImage: undefined })
const teile = (...hat: boolean[]) => hat.map((hatBanner) => ({ format: 'TV', episodes: 12, hatBanner }))
const tmdbKeins = (ueber: Partial<Kontext> = {}) => kontext({ banner: (id) => (id === 1 ? null : undefined), ...ueber })
pruefe('banner: TMDB ohne Banner, allein in der Reihe: Ausnahme', arten(ohneBanner, tmdbKeins()).join() === 'banner:kein-banner-bekannt')
pruefe('banner: TMDB ohne Banner, Teile ohne Banner: Ausnahme', arten(ohneBanner, tmdbKeins({ franchiseTeile: () => teile(false, false) })).join() === 'banner:kein-banner-bekannt')
pruefe('banner: Teil mit Banner in der Reihe: offen', arten(ohneBanner, tmdbKeins({ franchiseTeile: (t) => (t.id === 1 ? teile(false, true, false) : []) })).join() === 'banner')
const reihe = franchiseTeile([gut(1, { bannerImage: undefined, franchiseId: 7 }), gut(2, { franchiseId: 7 }), gut(3, { bannerImage: undefined, franchiseId: 7 }), gut(4, { franchiseId: 8 })])
pruefe('franchiseTeile: hatBanner je Teil der Reihe, fremde Reihe getrennt', JSON.stringify((reihe.get(7) ?? []).map((x) => [x.id, x.hatBanner])) === '[[1,false],[2,true],[3,false]]' && JSON.stringify((reihe.get(8) ?? []).map((x) => [x.id, x.hatBanner])) === '[[4,true]]', [...reihe])
pruefe('banner: TMDB hat ein Banner: offen', arten(ohneBanner, tmdbKeins({ banner: () => ({ p: '/b.jpg' }) })).join() === 'banner')
pruefe('banner: nie gesucht (undefined): offen', arten(ohneBanner, kontext({ franchiseTeile: (t) => (t.id === 1 ? teile(false) : []) })).join() === 'banner')
pruefe('banner: TMDB-Eintrag eines anderen Titels ändert nichts', arten(ohneBanner, kontext({ banner: (id) => (id === 2 ? null : undefined) })).join() === 'banner')
/* bild-fremdsprachig: japanisches TMDB-Plakat oder AniList-Key-Visual (Daniel, 21.11.2026) */
const TMDB = 'https://image.tmdb.org/t/p/w500/x.jpg'
const ANILIST = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1.jpg'
const plakat = (l: string | null, nurJa?: true, p = '/x.jpg') => kontext({ plakat: () => ({ p, w: 1000, h: 1500, l, inhaltAm: '2026-12-01', ...(nurJa ? { nurJa } : {}) }) })
pruefe('bild-fremdsprachig: japanisches Plakat aus der alten Wahl ist offen', arten(gut(1, { coverImage: TMDB }), plakat('ja')).join() === 'bild-fremdsprachig')
pruefe('bild-fremdsprachig: japanisches Plakat mit Beleg „nur japanisch“ ist Ausnahme, ohne Beleg (auch mit neuem Abruftag) offen', arten(gut(1, { coverImage: TMDB }), plakat('ja', true)).join() === 'bild-fremdsprachig:keine-lesbare-fassung' && arten(gut(1, { coverImage: TMDB }), plakat('ja')).join() === 'bild-fremdsprachig')
pruefe('bild-fremdsprachig: deutsches, englisches und textloses Plakat zählen nicht', ['de', 'en', null].every((l) => arten(gut(1, { coverImage: TMDB }), plakat(l)).length === 0))
pruefe('bild-fremdsprachig: TMDB-Cover eines anderen Plakats (Schwestertitel) zählt nicht', arten(gut(1, { coverImage: TMDB }), plakat('ja', undefined, '/y.jpg')).length === 0)
pruefe('bild-fremdsprachig: AniList-Cover offen, solange TMDB nicht „kein Plakat“ sagt', arten(gut(1, { coverImage: ANILIST })).join() === 'bild-fremdsprachig' && arten(gut(1, { coverImage: ANILIST }), kontext({ plakat: () => null })).join() === 'bild-fremdsprachig:keine-lesbare-fassung')
pruefe('bild-fremdsprachig: AniList-Banner offen, solange TMDB nicht „kein Banner“ sagt', arten(gut(1, { bannerImage: ANILIST })).join() === 'bild-fremdsprachig' && arten(gut(1, { bannerImage: ANILIST }), kontext({ banner: () => null })).join() === 'bild-fremdsprachig:keine-lesbare-fassung')
const nachschlagen = alsLookup({ 1: { p: '/a.jpg' }, 2: null, 3: { p: '/geteilt.jpg' } }, { 1: { p: '/a.jpg' }, 2: null })
pruefe('bild-fremdsprachig: Bestand wie im Bau – Eintrag, null, geteilter Film wird null, nie gesucht bleibt undefined', nachschlagen(1)?.p === '/a.jpg' && nachschlagen(2) === null && nachschlagen(3) === null && nachschlagen(4) === undefined)
pruefe('bild-fremdsprachig: Ausnahme nur, wenn jedes Bild sie hat', arten(gut(1, { coverImage: ANILIST, bannerImage: ANILIST }), kontext({ plakat: () => null })).join() === 'bild-fremdsprachig' && arten(gut(1, { coverImage: ANILIST, bannerImage: ANILIST }), kontext({ plakat: () => null, banner: () => null })).join() === 'bild-fremdsprachig:keine-lesbare-fassung')
pruefe('bild-fremdsprachig: TMDB-Banner einer anderen Staffel (Serienbild bleibt, AniList hat keins) ist offen, eigenes TMDB-Banner nicht', arten(gut(1, { bannerImage: TMDB }), kontext({ serienbildFremd: () => true })).join() === 'bild-fremdsprachig' && arten(gut(1, { bannerImage: TMDB })).length === 0)
/* Banner „wechsel“ (`bannerEntscheidung`): TMDB hat nur das Serienbild einer größeren Serie, der Titel zeigt sein AniList-Banner (181 der 337 offenen am 04.12.2026) */
const wechsel = (id: number) => arten(gut(id, { bannerImage: ANILIST }), kontext({ banner: () => ({ p: '/serie.jpg' }), serienbildFremd: (t) => t.id <= 3 })).join()
const wechselBeide = (id: number) => arten(gut(id, { coverImage: ANILIST, bannerImage: ANILIST }), kontext({ plakat: () => null, banner: () => ({ p: '/serie.jpg' }), serienbildFremd: (t) => t.id <= 3 })).join()
pruefe('bild-fremdsprachig: AniList-Banner statt fremdem TMDB-Serienbild (wechsel) ist Ausnahme, bei zwei Titeln', wechsel(1) === 'bild-fremdsprachig:keine-lesbare-fassung' && wechsel(2) === 'bild-fremdsprachig:keine-lesbare-fassung' && wechselBeide(3) === 'bild-fremdsprachig:keine-lesbare-fassung')
const keinWechsel = (id: number, k: Partial<Kontext>) => arten(gut(id, { bannerImage: ANILIST }), kontext(k)).join()
pruefe('bild-fremdsprachig: wechsel braucht TMDB-Banner und fremde Serie – nie gesuchtes Banner und eigenes Serienbild bleiben offen', keinWechsel(1, { banner: () => undefined, serienbildFremd: () => true }) === 'bild-fremdsprachig' && keinWechsel(2, { banner: () => undefined, serienbildFremd: () => true }) === 'bild-fremdsprachig' && keinWechsel(3, { banner: () => ({ p: '/b.jpg' }) }) === 'bild-fremdsprachig' && keinWechsel(4, { banner: () => ({ p: '/b.jpg' }) }) === 'bild-fremdsprachig')
pruefe('bild-fremdsprachig: wechsel beim Banner entschuldigt nicht das nie gesuchte Plakat', arten(gut(1, { coverImage: ANILIST, bannerImage: ANILIST }), kontext({ banner: () => ({ p: '/s.jpg' }), serienbildFremd: () => true })).join() === 'bild-fremdsprachig')
/* Titel ohne TMDB-Serie (Suche ohne Treffer): kein Banner-Abruf, also „TMDB hat keins“ statt „nie gesucht“ */
const ohneSerie = bildOhneTmdbWerk(alsLookup({ 5: { p: '/b.jpg' }, 6: null }, { 5: { p: '/b.jpg' }, 6: null }), new Set([1, 5, 6]))
pruefe('bildOhneTmdbWerk: ohne Serie und ohne Eintrag null, Eintrag gewinnt, andere bleiben undefined', ohneSerie(1) === null && ohneSerie(5)?.p === '/b.jpg' && ohneSerie(6) === null && ohneSerie(2) === undefined)
pruefe('banner: Titel ohne TMDB-Serie, allein in der Reihe: Ausnahme', arten(ohneBanner, kontext({ banner: ohneSerie })).join() === 'banner:kein-banner-bekannt')
pruefe('banner: Titel ohne TMDB-Serie, Teil mit Banner in der Reihe: offen', arten(ohneBanner, kontext({ banner: ohneSerie, franchiseTeile: (t) => (t.id === 1 ? teile(true) : []) })).join() === 'banner')
pruefe('bild-fremdsprachig: AniList-Banner und -Cover, Titel ohne TMDB-Serie und ohne Plakat: Ausnahme', arten(gut(1, { coverImage: ANILIST, bannerImage: ANILIST }), kontext({ plakat: () => null, banner: ohneSerie })).join() === 'bild-fremdsprachig:keine-lesbare-fassung')
pruefe('titel-de: Treffer mit Weg', arten(gut(1, { titleDe: undefined })).join() === 'titel-de')
pruefe('titel-de: ohne Weg und Erstausgabe zu Recht leer', arten(gut(1, { titleDe: undefined, streams: [], watchLinks: [], deErstausgabe: undefined })).join() === 'titel-de:ohne-deutsche-fassung,kein-weg')
const mitSynopse = (s: Record<string, unknown> | undefined) => arten(gut(1), kontext({ synopse: (id) => (id === 1 ? s : undefined) as never })).join()
pruefe('handlung-satz: ohne Eintrag, nur mit Langtext oder mit leerem Satz ein Mangel, und nur dieser eine', [undefined, { de: 'Langer Text' }, { de: 'Langer Text', en: 'only' }, { satz: '' }].every((s) => mitSynopse(s) === 'handlung-satz'))
pruefe('handlung-satz: ein Satz zur Reihe zählt nicht, der eigene schon', mitSynopse({ satz: 'Satz', satzReihe: true }) === 'handlung-satz' && mitSynopse({ satz: 'Satz' }) === '')
pruefe('nur handlung-satz gilt auch für Cartoons', REGELN.filter((r) => r.cartoons).map((r) => r.art).join() === 'handlung-satz')
pruefe('folgentitel: Serie mit fehlenden Titeln', arten(gut(1), kontext({ folgen: () => ({ f: [[1, 'A'], [2, '']] }) })).join() === 'folgentitel')
pruefe('folgentitel: Liste voll lang, aber eine Folge ohne Titel', arten(gut(1), kontext({ folgen: () => ({ f: Array.from({ length: 12 }, (_, i) => [i + 1, i === 5 ? '' : 'T'] as [number, string]) }) })).join() === 'folgentitel')
pruefe('folgentitel: Film mit Folgen ist Ausnahme', arten(gut(1, { format: 'MOVIE' }), ohneFolgen).join() === 'folgentitel:film')
pruefe('folgentitel: Einzelwerk (1 Folge) zählt nicht', arten(gut(1, { episodes: 1 }), ohneFolgen).length === 0)
pruefe('folgenzahl: Treffer', arten(gut(1, { episodes: undefined, jpEnd: '2020-12-01' }), ohneFolgen).join() === 'folgenzahl')
pruefe('folgenzahl: läuft noch (kein Ende) ist Ausnahme, auch eine junge Serie', arten(gut(1, { episodes: undefined, jpEnd: undefined, jpYear: 2026 }), kontext({ folgen: () => undefined, kuenftig: new Set([1]) })).join() === 'folgenzahl:laeuft' && arten(gut(1, { episodes: undefined, jpEnd: undefined, jpYear: 1999 }), kontext({ folgen: () => undefined, kuenftig: new Set([1]) })).join() === 'folgenzahl:laeuft')
const fz = (ueber: Partial<Title>, k: Kontext) => arten(gut(1, { episodes: undefined, jpEnd: undefined, ...ueber }), k).filter((a) => a.startsWith('folgenzahl')).join()
pruefe('folgenzahl: altes Jahr, kein Ende, kein Termin ab heute (abgeschlossen, jpEnd fehlt) bleibt offen', fz({ jpYear: 1999 }, ohneFolgen) === 'folgenzahl', fz({ jpYear: 1999 }, ohneFolgen))
pruefe('folgenzahl: AniList-Status FINISHED ohne Ende ist offen, auch im laufenden Jahr', fz({ jpYear: 2026, jpStatus: 'FINISHED' }, ohneFolgen) === 'folgenzahl' && fz({ jpYear: 1999, jpStatus: 'FINISHED' }, kontext({ folgen: () => undefined, kuenftig: new Set([1]) })) === 'folgenzahl')
pruefe('folgenzahl: Gegenprobe laufend — RELEASING, Termin ab heute, Jahr dieses Jahres oder ohne Jahr bleiben Ausnahme', fz({ jpYear: 1999, jpStatus: 'RELEASING' }, ohneFolgen) === 'folgenzahl:laeuft' && fz({ jpYear: 1999 }, kontext({ folgen: () => undefined, kuenftig: new Set([1]) })) === 'folgenzahl:laeuft' && fz({ jpYear: 2026 }, ohneFolgen) === 'folgenzahl:laeuft' && fz({ jpYear: undefined }, ohneFolgen) === 'folgenzahl:laeuft')
pruefe('folgenzahl: CANCELLED ohne Ende ist offen, auch im laufenden Jahr', fz({ jpYear: 2026, jpStatus: 'CANCELLED' }, ohneFolgen) === 'folgenzahl')
const mitStatus = (status: string | undefined): Kontext => kontext({ folgen: () => undefined, anilistStatus: () => status })
pruefe('folgenzahl: Hauptbestand ohne jpStatus, AniList-Stand RELEASING (Shin-chan 966, Jahr 1992, kein Ende, kein Termin) läuft noch', fz({ jpYear: 1992 }, mitStatus('RELEASING')) === 'folgenzahl:laeuft', fz({ jpYear: 1992 }, mitStatus('RELEASING')))
pruefe('folgenzahl: Gegenprobe Stand aus dem Kontext — FINISHED, CANCELLED, HIATUS oder kein Eintrag lassen den alten Titel offen', ['FINISHED', 'CANCELLED', 'HIATUS', undefined].every((s) => fz({ jpYear: 1992 }, mitStatus(s)) === 'folgenzahl'))
const mitStatusUndTermin = (status: string | undefined): Kontext => kontext({ folgen: () => undefined, anilistStatus: () => status, kuenftig: new Set([1]) })
pruefe('folgenzahl: Stand aus dem Kontext FINISHED/CANCELLED macht auch einen jungen Jahrgang oder künftigen Termin offen; ohne Stand läuft er noch', ['FINISHED', 'CANCELLED'].every((s) => fz({ jpYear: 2026 }, mitStatus(s)) === 'folgenzahl' && fz({ jpYear: 1992 }, mitStatusUndTermin(s)) === 'folgenzahl') && fz({ jpYear: 2026 }, mitStatus(undefined)) === 'folgenzahl:laeuft' && fz({ jpYear: 1992 }, mitStatusUndTermin(undefined)) === 'folgenzahl:laeuft')
pruefe('folgenzahl: ein jpStatus am Titel (Katalog) geht dem Stand aus dem Kontext vor', fz({ jpYear: 1992, jpStatus: 'FINISHED' }, mitStatus('RELEASING')) === 'folgenzahl')
const mitTv = (...r: Release[]) => kontext({ folgen: () => undefined, releases: new Map([[1, r]]) })
const tvStart = (ueber: Partial<Release['schedule']> = {}, art: Partial<Release> = {}) => rel({ platform: 'tv', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-09-19', episodeCount: 10, ...ueber }, ...art })
pruefe('folgenzahl: Beyblade-X-Form (Jahr 2023, kein Ende, kein künftiger Termin, TV-Wochentakt seit 2026-09-19 ohne Ende) und Pokémon-Form bleiben laufend', fz({ jpYear: 2023 }, mitTv(tvStart())) === 'folgenzahl:laeuft' && fz({ jpYear: 2023 }, mitTv(tvStart({ firstEpisodeDate: '2026-09-16' }))) === 'folgenzahl:laeuft' && fz({ jpYear: 2023 }, mitTv(tvStart({ firstEpisodeDate: HEUTE }))) === 'folgenzahl:laeuft')
pruefe('folgenzahl: Wochentakt mit belegtem Ende, Start erst morgen, Batch oder Disc statt Wochentakt: altes Jahr bleibt offen', fz({ jpYear: 2023 }, mitTv(tvStart({ lastEpisodeDate: '2026-11-01' }))) === 'folgenzahl' && fz({ jpYear: 2023 }, mitTv(tvStart({ firstEpisodeDate: '2026-11-17' }))) === 'folgenzahl' && fz({ jpYear: 2023 }, mitTv(tvStart({}, { releaseType: 'batch' }))) === 'folgenzahl' && fz({ jpYear: 2023 }, mitTv(tvStart({}, { releaseType: 'disc', platform: 'disc' }))) === 'folgenzahl')
pruefe('folgenzahl: Ende heute läuft noch, Ende gestern ist offen', arten(gut(1, { episodes: undefined, jpEnd: HEUTE }), ohneFolgen).includes('folgenzahl:laeuft') && arten(gut(1, { episodes: undefined, jpEnd: '2026-11-15' }), ohneFolgen).join() === 'folgenzahl')
pruefe('folgenzahl: Staffel aus Sammeltitel ohne Folgenzahl ist die offene, laufende Staffel; mit Folgenzahl ist sie keine Mängelzeile', fz({ jpYear: 2023, jpEnd: '2020-12-01', staffelTitel: { sammel: 9, nr: 4, ab: 137 } }, ohneFolgen) === 'folgenzahl:laeuft' && arten(gut(1, { staffelTitel: { sammel: 9, nr: 1, ab: 1 } }), ohneFolgen).filter((a) => a.startsWith('folgenzahl')).length === 0)
pruefe('fsk: fehlt = Treffer', arten(gut(1, { fsk: undefined })).join() === 'fsk')
pruefe('fsk: 0 ist eine Einstufung, kein Mangel', arten(gut(1, { fsk: 0 as never })).length === 0)
pruefe('wertung: Treffer', arten(gut(1, { score: undefined })).join() === 'wertung')
pruefe('wertung: Titel ohne AniList-Kennung (eigener, nur-aniSearch) hat keine Quelle mit genug Stimmen — belegte Ausnahme, kein offener Mangel', arten(gut(5_000_001, { score: undefined })).join() === 'wertung:keine-quelle-mit-stimmen' && arten(gut(10_000_042, { score: undefined })).join() === 'wertung:keine-quelle-mit-stimmen')
pruefe('wertung: AniList-Titel ohne Wertung bleibt offen (Quelle vorhanden)', arten(gut(4_999_999, { score: undefined })).join() === 'wertung')
/* wertung: Ankündigung (AniList NOT_YET_RELEASED, Titel 213457 und 185515) ist Ausnahme, bis ein Nicht-Disc-Termin begonnen hat */
const wertungArt = (t: Title, k: Kontext) => arten(t, k).filter((a) => a.startsWith('wertung')).join()
const startAm = (tag: string, ueber: Partial<Release> = {}) => rel({ releaseType: 'batch', schedule: { firstEpisodeDate: tag }, ...ueber })
pruefe('wertung: Start in der Zukunft (Fool Night) und nur Disc-Termin ohne Jahr (Ririsa 2nd Season): Ausnahme noch-ohne-start', [
  wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: '2026-11-26' }), mitReleases(startAm('2026-11-26'))),
  wertungArt(gut(1, { score: undefined, jpYear: undefined, jpEnd: undefined }), mitReleases(startAm('2026-11-20', { platform: 'disc', releaseType: 'disc' }))),
  wertungArt(gut(1, { score: undefined, jpYear: undefined, jpEnd: undefined }), kontext()),
  wertungArt(gut(1, { score: undefined, jpYear: undefined, jpEnd: undefined }), mitReleases(startAm('2026-01-01', { platform: 'disc', releaseType: 'disc' }))), // Disc-Termin gilt nicht als Start
].every((a) => a === 'wertung:noch-ohne-start'))
pruefe('wertung: Termin begonnen (heute oder früher), Ende vorbei oder Jahr alt: offen', [
  wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: undefined }), mitReleases(startAm(HEUTE))),
  wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: undefined }), mitReleases(startAm('2026-11-26'), startAm('2026-10-01', { platform: 'tv', releaseType: 'weekly' }))),
  wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: '2026-11-15' }), mitReleases(startAm('2026-11-26'))),
  wertungArt(gut(1, { score: undefined, jpYear: 1999, jpEnd: undefined }), kontext()),
  wertungArt(gut(1, { score: undefined, jpYear: 2025, jpEnd: undefined }), mitReleases(startAm('2026-11-26'))),
].every((a) => a === 'wertung'))
pruefe('wertung: Grenze — Ende heute ist noch Ausnahme, Start heute schon begonnen', wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: HEUTE }), mitReleases(startAm('2026-11-26'))) === 'wertung:noch-ohne-start' && wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: undefined }), mitReleases(startAm(HEUTE))) === 'wertung')
pruefe('wertung: Termin eines anderen Titels ändert nichts', wertungArt(gut(1, { score: undefined, jpYear: 2026, jpEnd: undefined }), kontext({ releases: new Map([[2, [startAm('2026-01-01')]]]) })) === 'wertung:noch-ohne-start')
/* wertung: kein AniList-Anime-Eintrag (2265, 2268, belegt 07.12.2026) ist Ausnahme, auch bei altem Jahr und begonnenem Termin; Nachbarkennungen bleiben offen */
const ohneWertung = (id: number, ueber: Partial<Title> = {}) => wertungArt(gut(id, { score: undefined, jpYear: 1986, ...ueber }), mitReleases(startAm('2026-01-01', { platform: 'tv', releaseType: 'weekly' })))
pruefe('wertung: Handliste ohne AniList-Eintrag — 2265 und 2268 sind Ausnahme kein-anilist-eintrag', ohneWertung(2265) === 'wertung:kein-anilist-eintrag' && ohneWertung(2268, { jpYear: 1984 }) === 'wertung:kein-anilist-eintrag')
pruefe('wertung: Handliste — Nachbarkennungen 2264, 2266, 2267, 2269 bleiben offen', [2264, 2266, 2267, 2269].every((id) => ohneWertung(id) === 'wertung'))
pruefe('wertung: Handliste — ein Titel der Liste mit Wertung zählt nie (Ausnahme nur bei Lücke)', arten(gut(2265, { score: 70 })).filter((a) => a.startsWith('wertung')).length === 0)
/* wertungAusnahme direkt: Handliste vor Ankündigung, sonst die Ankündigungs-Ausnahme, sonst keine */
const begonnen = mitReleases(startAm('2026-01-01', { platform: 'tv', releaseType: 'weekly' }))
pruefe('wertungAusnahme: Handliste gewinnt auch bei begonnenem Termin und altem Jahr', wertungAusnahme(gut(2265, { score: undefined, jpYear: 1986 }), begonnen) === 'kein-anilist-eintrag')
pruefe('wertungAusnahme: ohne Handliste fällt sie auf die Ankündigung zurück (eigener Titel, Start in der Zukunft)', wertungAusnahme(gut(5_000_001, { score: undefined }), kontext()) === 'keine-quelle-mit-stimmen' && wertungAusnahme(gut(1, { score: undefined, jpYear: 2026, jpEnd: '2026-11-26' }), mitReleases(startAm('2026-11-26'))) === 'noch-ohne-start')
pruefe('wertungAusnahme: Nachbarkennung mit begonnenem Termin hat keine Ausnahme', wertungAusnahme(gut(2266, { score: undefined, jpYear: 1986 }), begonnen) === undefined)
pruefe('wertung: Ratsche — die Handliste hat genau 2 Einträge mit Grund und darf nur sinken', Object.keys(WERTUNG_OHNE_ANILIST_EINTRAG).join() === '2265,2268' && Object.values(WERTUNG_OHNE_ANILIST_EINTRAG).every((g) => g.length > 20))
pruefe('studio: Treffer', arten(gut(1, { studios: [] })).join() === 'studio')
/* aniSearch-Zeile (Kennung ab 10 Mio.) wird aus einem Eintrag gebaut: leeres Studio heißt `st` des Eintrags leer. */
pruefe('studio: aniSearch-Zeile mit leerem st ist Ausnahme quelle-ohne-studio', [10_000_042, 10_000_043].every((id) => arten(gut(id, { studios: [] })).join() === 'studio:quelle-ohne-studio'))
pruefe('studio: Titel ohne aniSearch-Eintrag (Eigentitel, AniList) bleibt offen', [5_000_001, 4_999_999, 4_999_998].every((id) => arten(gut(id, { studios: [] })).join() === 'studio'))
pruefe('genre: aniSearch-Zeile ohne Genre (g leer/Unbestimmt, TMDB-Rückfall ohne Treffer) ist Ausnahme quelle-ohne-genre; AniList-Titel und Eigentitel bleiben offen', [10_000_000, 10_000_042].every((id) => arten(gut(id, { genres: [] })).join() === 'genre:quelle-ohne-genre') && arten(gut(9_999_999, { genres: [] })).join() === 'genre' && arten(gut(5_000_001, { genres: [] })).join() === 'genre')
pruefe('studio: Grenze — 10 Mio. ist die erste aniSearch-Kennung, 9.999.999 noch nicht; Gruppe bleibt fehlend', arten(gut(10_000_000, { studios: [] })).join() === 'studio:quelle-ohne-studio' && arten(gut(9_999_999, { studios: [] })).join() === 'studio' && REGELN.find((r) => r.art === 'studio')!.gruppe === 'fehlend')
pruefe('studio: aniSearch-Zeile mit Studio ist kein Mangel', arten(gut(10_000_042, { studios: ['X'] })).length === 0)
// N-449: belegte Ausnahme „ohneStudio“ (Handliste `studio-von-hand`, Kontext `studioOhne`); zwei Glieder je Rolle.
const ohneStudio = kontext({ studioOhne: { 7: 'Musikvideo aus Illustrationen', 8: 'Kurzfilm aus Fotos' } })
pruefe('studio: AniList-Titel auf der Liste ohneStudio ist Ausnahme ohne-studio-belegt (zwei Titel)', [7, 8].every((id) => arten(gut(id, { studios: [] }), ohneStudio).join() === 'studio:ohne-studio-belegt'))
pruefe('studio: AniList-Titel ohne Eintrag bleibt offen, auch wenn andere Titel auf der Liste stehen (zwei Titel)', [5, 9].every((id) => arten(gut(id, { studios: [] }), ohneStudio).join() === 'studio'))
pruefe('studio: Eintrag ohneStudio gilt auch für eine aniSearch-Kennung und schlägt quelle-ohne-studio', arten(gut(10_000_042, { studios: [] }), kontext({ studioOhne: { 10_000_042: 'x' } })).join() === 'studio:ohne-studio-belegt')
pruefe('studio: Titel mit Studio bleibt auch auf der Liste ohneStudio kein Mangel (zwei Titel)', [7, 8].every((id) => arten(gut(id, { studios: ['S'] }), ohneStudio).length === 0))
pruefe('genre: Treffer', arten(gut(1, { genres: [] })).join() === 'genre')
pruefe('genre: AniList selbst ohne Genre (quelleOhneGenre) ist Ausnahme; andere Titel und Eigentitel bleiben offen', arten(gut(1, { genres: [] }), kontext({ quelleOhneGenre: (t) => t.id === 1 })).join() === 'genre:quelle-ohne-genre' && arten(gut(2, { genres: [] }), kontext({ quelleOhneGenre: (t) => t.id === 1 })).join() === 'genre' && arten(gut(5_000_001, { genres: [] })).join() === 'genre')
pruefe('genre: Titel mit Genre ist kein Mangel, auch wenn die Quelle leer wäre', arten(gut(1), kontext({ quelleOhneGenre: () => true })).length === 0)
pruefe('laufzeit: Treffer', arten(gut(1, { runtimeMin: undefined })).join() === 'laufzeit')
/* laufzeit: Ankündigung (AniList NOT_YET_RELEASED, `duration` leer; 185515, 204584, 220622 am 13.12.2026) ist Ausnahme bis zum Start; Eigentitel und gestartete Titel bleiben offen */
const laufzeitArt = (t: Title, k: Kontext = kontext()) => arten(t, k).filter((a) => a.startsWith('laufzeit')).join()
pruefe('laufzeit: Ankündigung ohne Jahr und ohne Termin (Ririsa 2nd Season, Crown Handler Chapter 5) ist Ausnahme noch-ohne-start', [185515, 204584].every((id) => laufzeitArt(gut(id, { runtimeMin: undefined, jpYear: undefined, jpEnd: undefined })) === 'laufzeit:noch-ohne-start'))
pruefe('laufzeit: Ankündigung mit Jahr 2027 und Stream-Termin in der Zukunft (Steel Ball Run) ist Ausnahme', laufzeitArt(gut(220622, { runtimeMin: undefined, jpYear: 2027, jpEnd: undefined }), mitReleases(startAm('2027-06-01'))) === 'laufzeit:noch-ohne-start')
pruefe('laufzeit: begonnen (Termin heute) oder altes Jahr (Super Wings 6, 2022) bleibt offen', [
  laufzeitArt(gut(1, { runtimeMin: undefined, jpYear: 2026, jpEnd: undefined }), mitReleases(startAm(HEUTE))),
  laufzeitArt(gut(10017352, { runtimeMin: undefined, jpYear: 2022, jpEnd: undefined })),
  laufzeitArt(gut(10017963, { runtimeMin: undefined, jpYear: 2021, jpEnd: '2021-12-02' })),
].every((a) => a === 'laufzeit'))
pruefe('laufzeit: Eigentitel (ab Kennung 5000000) ohne Jahr bleibt offen, auch ohne Start', [5_000_001, 5_000_500].every((id) => laufzeitArt(gut(id, { runtimeMin: undefined, jpYear: undefined, jpEnd: undefined })) === 'laufzeit'))
pruefe('laufzeitAusnahme: Grenze der Eigentitel — 5000000 ist Eigentitel (offen), 4999999 noch AniList-Titel (Ausnahme)', laufzeitAusnahme(gut(5_000_000, { jpYear: undefined, jpEnd: undefined }), kontext()) === undefined && laufzeitAusnahme(gut(4_999_999, { jpYear: undefined, jpEnd: undefined }), kontext()) === 'noch-ohne-start')
pruefe('laufzeitAusnahme direkt: Ankündigung ja, Eigentitel und alter Titel nein', laufzeitAusnahme(gut(1, { jpYear: undefined, jpEnd: undefined }), kontext()) === 'noch-ohne-start' && laufzeitAusnahme(gut(5_000_001, { jpYear: undefined, jpEnd: undefined }), kontext()) === undefined && laufzeitAusnahme(gut(2), kontext()) === undefined)
pruefe('jahr: Treffer', arten(gut(1, { jpYear: undefined })).join() === 'jahr')
/* jahr: Ankündigung ohne Startdatum (AniList NOT_YET_RELEASED) ist Ausnahme; Stream oder Nicht-Disc-Termin heben sie auf */
const ohneJahr = gut(1, { jpYear: undefined, streams: [] })
const jahrArt = (t: Title, k: Kontext) => arten(t, k).filter((a) => a.startsWith('jahr')).join()
pruefe('jahr: ohne Stream und Termin: Ausnahme noch-ohne-start', jahrArt(ohneJahr, kontext()) === 'jahr:noch-ohne-start')
pruefe('jahr: nur ein Disc-Termin: weiter Ausnahme (Titel 185515)', jahrArt(ohneJahr, kontext({ releases: new Map([[1, [rel({ platform: 'disc', releaseType: 'disc' }), rel({ platform: 'disc', releaseType: 'disc' })]]]) })) === 'jahr:noch-ohne-start')
pruefe('jahr: Stream-Termin vorhanden: offen', jahrArt(ohneJahr, kontext({ releases: new Map([[1, [rel({ platform: 'disc', releaseType: 'disc' }), rel({})]]]) })) === 'jahr')
pruefe('jahr: Stream am Titel: offen', jahrArt(gut(1, { jpYear: undefined, streams: [{ platform: 'netflix', url: 'u', dub: true }] as Title['streams'] }), kontext()) === 'jahr')
pruefe('jahr: Termin eines anderen Titels ändert nichts', jahrArt(ohneJahr, kontext({ releases: new Map([[2, [rel({ titleId: 2 })]]]) })) === 'jahr:noch-ohne-start')
pruefe('sprecher: Treffer mit Synchro', arten(gut(1, { hasVoices: false })).join() === 'sprecher')
pruefe('sprecher: ohne Synchro zu Recht leer', arten(gut(1, { hasVoices: false, streams: [{ platform: 'netflix', url: 'u', dub: false }] as Title['streams'] })).join() === 'sprecher:ohne-synchro')
pruefe('kein-weg: Treffer', arten(gut(1, { streams: [], watchLinks: [] })).includes('kein-weg'))
pruefe('kein-weg: Kauflink genügt', !arten(gut(1, { streams: [], watchLinks: [{ name: 'x', url: 'u', kind: 'buy' }] as Title['watchLinks'] })).includes('kein-weg'))
const erst = { von: '2022-01-01', synchro: true } as Title['deErstausgabe']
pruefe('erstausgabe-ohne-weg: Treffer', arten(gut(1, { streams: [], watchLinks: [], deErstausgabe: erst })).includes('erstausgabe-ohne-weg'))
pruefe('erstausgabe-ohne-weg: Disc-Termin ist ein Weg (#4034)', !arten(gut(1, { streams: [], watchLinks: [], deErstausgabe: erst }), kontext({ discTitel: new Set([1]) })).includes('erstausgabe-ohne-weg'))
pruefe('erstausgabe-ohne-weg: mit Weg kein Treffer', !arten(gut(1, { deErstausgabe: erst })).includes('erstausgabe-ohne-weg'))
pruefe('termin-fehlt-laufend: Treffer', arten(gut(1, { jpEnd: undefined })).join() === 'termin-fehlt-laufend')
pruefe('termin-fehlt-laufend: Termin da oder Serie beendet: kein Treffer', arten(gut(1, { jpEnd: undefined }), kontext({ kuenftig: new Set([1]) })).length === 0 && arten(gut(1)).length === 0)
/* Alle Folgen geliefert (HEUTE = 2026-11-16, 12 Folgen): Wochenplan ab `start`, Stapel am 2026-01-01. `fehlt` ist der Treffer der Art. */
const woche = (start: string, s: Record<string, unknown> = {}, ueber: Partial<Release> = {}) => rel({ releaseType: 'weekly', schedule: { firstEpisodeDate: start, episodeCount: 12, ...s }, ...ueber } as Partial<Release>)
const stapel = (episodeCount: number | undefined, ueber: Partial<Release> = {}, s: Record<string, unknown> = {}) => rel({ schedule: { firstEpisodeDate: '2026-01-01', episodeCount, ...s }, ...ueber } as Partial<Release>)
const fehlt = (releases: Release[], ueber: Partial<Title> = {}) => arten(gut(1, { jpEnd: undefined, ...ueber }), mitReleases(...releases)).some((a) => a.startsWith('termin-fehlt-laufend'))
pruefe('termin-fehlt-laufend: letzte Folge gestern, ohne jpEnd (212888) oder vor jpEnd (189123): kein Treffer', !fehlt([woche('2026-08-30')]) && !fehlt([woche('2026-08-30')], { jpEnd: '2026-12-27' }))
pruefe('termin-fehlt-laufend: letzte Folge heute zählt, Plan mit 11 von 12 und Folge 12 erst nächste Woche bleiben Treffer', !fehlt([woche('2026-08-31')]) && fehlt([woche('2026-08-30', { episodeCount: 11 })]) && fehlt([woche('2026-09-06')]))
pruefe('termin-fehlt-laufend: Gesamtzahl unbekannt bleibt Treffer', fehlt([woche('2026-08-30')], { episodes: undefined }) && fehlt([], { episodes: undefined }) && fehlt([]))
pruefe('termin-fehlt-laufend: Stapel plus Wochenplan ohne Lücke (209872) oder zwei Anbieter je zur Hälfte: kein Treffer',
  !fehlt([stapel(1), woche('2026-09-06', { episodeCount: 11, firstEpisodeNumber: 2 })]) && !fehlt([stapel(6), woche('2026-09-06', { episodeCount: 6, firstEpisodeNumber: 7 }, { platform: 'crunchyroll' })]))
pruefe('termin-fehlt-laufend: Lücke davor bleibt Treffer (Folge 6 oder 1 fehlt, Folge 12 da)',
  fehlt([stapel(5), woche('2026-09-06', { episodeCount: 6, firstEpisodeNumber: 7 })]) && fehlt([woche('2026-09-06', { episodeCount: 11, firstEpisodeNumber: 2 })]))
pruefe('termin-fehlt-laufend: ausgebliebene letzte Folge bleibt Treffer, nachgereicht nicht',
  fehlt([woche('2026-08-30', { verpasst: { 12: { erwartetAm: '2026-11-15' } } })]) && !fehlt([woche('2026-08-30', { verpasst: { 12: { erwartetAm: '2026-11-15', erschienenAm: '2026-11-15' } } })]))
pruefe('termin-fehlt-laufend: nur Disc (Art oder Plattform) oder Kino bleibt Treffer', fehlt([stapel(12, { releaseType: 'disc' })]) && fehlt([stapel(12, { platform: 'disc' })]) && fehlt([stapel(12, { platform: 'kino' })]))
pruefe('termin-fehlt-laufend: Untertitel, offene oder nur erwartete Sprache bleibt Treffer', (['omu', 'offen', 'erwartet'] as const).every((sprache) => fehlt([stapel(12, { sprache })])))
pruefe('termin-fehlt-laufend: Stapel ohne Folgenzahl (füllt keine Lücke) oder erst künftig, Film und Wochenplan ohne Folgenzahl bleiben Treffer',
  fehlt([stapel(undefined)]) && fehlt([stapel(undefined), woche('2026-09-06', { episodeCount: 11, firstEpisodeNumber: 2 })]) && fehlt([stapel(1, { releaseType: 'movie' }), woche('2026-09-06', { episodeCount: 11, firstEpisodeNumber: 2 })]) && fehlt([stapel(12, {}, { firstEpisodeDate: '2026-11-17' })]) && fehlt([woche('2026-01-01', { episodeCount: undefined })]))
pruefe('termin-fehlt-laufend: durchgezählt E13–E24 bei 12 Folgen ist geliefert, E13–E23 und drei Folgen ab 13 nicht',
  !fehlt([woche('2026-08-30', { firstEpisodeNumber: 13 })]) && fehlt([woche('2026-08-30', { firstEpisodeNumber: 13, episodeCount: 11 })]) && fehlt([woche('2026-08-30', { firstEpisodeNumber: 13, episodeCount: 3 })]))
const tvGezaehlt = (folgenBelegt: boolean) => woche('2026-08-30', { observed: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, '2026-11-01'])) }, { platform: 'tv', tvLetzteSichtung: '2026-11-01', folgenBelegt } as Partial<Release>)
pruefe('termin-fehlt-laufend: ungezählte TV-Sichtungen belegen nichts, belegte Folgen schon', fehlt([tvGezaehlt(false)]) && !fehlt([tvGezaehlt(true)]))
pruefe('alleFolgenGeliefert direkt: letzte Folge heute zählt, am Vortag noch nicht',
  alleFolgenGeliefert(12, [woche('2026-08-31')], HEUTE) && !alleFolgenGeliefert(12, [woche('2026-08-31')], '2026-11-15'))
pruefe('alleFolgenGeliefert direkt: ohne Folgenzahl, mit Zahl 0 oder ohne Releases nie geliefert',
  !alleFolgenGeliefert(undefined, [stapel(12)], HEUTE) && !alleFolgenGeliefert(0, [stapel(12)], HEUTE) && !alleFolgenGeliefert(12, [], HEUTE))
const sichtung = (ueber: Partial<Release> = {}) => rel({ releaseType: 'weekly', tvLetzteSichtung: '2026-11-14', ...ueber })
/* Nur 6 von 12 Folgen: Sonst wäre alles geliefert und die Art schlüge gar nicht an. */
const teil = (ueber: Partial<Release> = {}) => stapel(6, ueber)
pruefe('termin-fehlt-laufend: nur Sichtungen (Beyblade X) schreiben nichts fort: Ausnahme nur-sichtung',
  arten(gut(1, { jpEnd: undefined }), mitReleases(sichtung(), sichtung({ releaseType: 'batch' }))).join() === 'termin-fehlt-laufend:nur-sichtung')
pruefe('termin-fehlt-laufend: ein Termin ohne Sichtung daneben und keine Releases bleiben Treffer, ein Disc-Termin ändert nichts',
  arten(gut(1, { jpEnd: undefined }), mitReleases(sichtung(), teil({ releaseType: 'weekly' }))).join() === 'termin-fehlt-laufend'
  && arten(gut(1, { jpEnd: undefined }), mitReleases(sichtung(), rel({ releaseType: 'disc', platform: 'disc' }))).join() === 'termin-fehlt-laufend:nur-sichtung'
  && arten(gut(1, { jpEnd: undefined }), mitReleases()).join() === 'termin-fehlt-laufend')
pruefe('termin-fehlt-laufend: echter Bestand Beyblade X (165159): zwei Sichtungen plus alter Batch (dort Disney+) ohne Sichtung: Ausnahme nur-sichtung',
  arten(gut(1, { jpEnd: undefined }), mitReleases(sichtung(), sichtung(), teil())).join() === 'termin-fehlt-laufend:nur-sichtung')
pruefe('sprachurteil-offen: Treffer', arten(gut(1, { streams: [{ platform: 'netflix', url: 'u' }] as Title['streams'] })).join() === 'sprachurteil-offen')
pruefe('sprachurteil-offen: ein Urteil genügt', !arten(gut(1, { streams: [{ platform: 'netflix', url: 'u', dub: false }, { platform: 'adn', url: 'v' }] as Title['streams'] })).includes('sprachurteil-offen'))
pruefe('synchro-schwach: Treffer', arten(gut(1, { dubConfidence: 'low' })).join() === 'synchro-schwach')
pruefe('synchro-schwach: normal ist kein Treffer', arten(gut(1, { dubConfidence: 'normal' })).length === 0)
pruefe('erschienen-ohne-weg: Treffer', arten(gut(1), mitReleases(rel({ platform: 'adn' }))).join() === 'erschienen-ohne-weg')
pruefe('erschienen-ohne-weg: Plattform vorhanden, künftig oder Disc kein Treffer',
  arten(gut(1), mitReleases(rel({ platform: 'netflix' }), rel({ platform: 'adn', schedule: { firstEpisodeDate: '2027-01-01' } as never }), rel({ platform: 'disc' }))).length === 0)
const adnTermin = (ueber: Partial<Release> = {}) => mitReleases(rel({ platform: 'adn', ...ueber }))
const geschaetzt = adnTermin({ schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never })
pruefe('erschienen-ohne-weg: ein geschätzter Termin ist kein Erscheinen (11-7 baut dafür auch keinen Weg), er zählt als termin-geschaetzt-ohne-weg', arten(gut(1), geschaetzt).join() === 'termin-geschaetzt-ohne-weg')
pruefe('termin-geschaetzt-ohne-weg: sicherer Termin, Weg vorhanden, künftiger Termin und Termin ohne Quelle sind kein Treffer', [
  adnTermin(), mitReleases(rel({ platform: 'netflix', schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never })),
  mitReleases(rel({ platform: 'adn', schedule: { firstEpisodeDate: '2999-01-01', estimated: true } as never })), mitReleases(rel({ platform: 'adn', sources: [], schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never })),
].every((k) => !arten(gut(1), k).includes('termin-geschaetzt-ohne-weg')))
/* DRAMAtical Murder (20677): Anime2You nennt Deutsch ab 21.12.2026, die Seite trägt laut Handbeleg vom 23.12. nur Japanisch. */
const geschaetztRel = (platform: string, ueber: Partial<Release> = {}) => rel({ platform, schedule: { firstEpisodeDate: '2026-01-01', estimated: true }, ...ueber } as never)
const neinFuer = (...plattformen: string[]) => (id: number, plattform: string, ab: string) => id === 1 && plattformen.includes(plattform) && ab === '2026-01-01'
pruefe('termin-geschaetzt-ohne-weg: Handbeleg „ohne deutschen Ton“ für den Termin: Ausnahme belegtes-nein',
  arten(gut(1), { ...mitReleases(geschaetztRel('primevideo')), neinGilt: neinFuer('primevideo') }).join() === 'termin-geschaetzt-ohne-weg:belegtes-nein')
pruefe('termin-geschaetzt-ohne-weg: Nein für einen anderen Anbieter oder nur für einen von zwei Terminen: bleibt offen',
  arten(gut(1), { ...mitReleases(geschaetztRel('primevideo')), neinGilt: neinFuer('adn') }).join() === 'termin-geschaetzt-ohne-weg'
  && arten(gut(1), { ...mitReleases(geschaetztRel('primevideo'), geschaetztRel('adn')), neinGilt: neinFuer('primevideo') }).join() === 'termin-geschaetzt-ohne-weg')
pruefe('termin-geschaetzt-ohne-weg: ein sicherer Termin ohne Weg daneben zählt für die eigene Art, nicht gegen das Nein des geschätzten',
  arten(gut(1), { ...mitReleases(geschaetztRel('primevideo'), rel({ platform: 'adn' })), neinGilt: neinFuer('primevideo') }).join() === 'erschienen-ohne-weg,termin-geschaetzt-ohne-weg:belegtes-nein')
const kanalTermin = (kanal: string) => mitReleases(rel({ platform: 'primevideo', kanal, schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never }))
const mitWeg = (platform: string) => gut(1, { streams: [{ platform, url: 'u1' }] as Title['streams'] })
const geschaetztOffen = (t: Title, k: Kontext): boolean => arten(t, k).includes('termin-geschaetzt-ohne-weg')
pruefe('termin-geschaetzt-ohne-weg: geschätzter Prime-Termin mit Kanal zählt nicht, wenn der Titel einen Weg dieser Kanal-Plattform hat (Aniverse, Crunchyroll)',
  !geschaetztOffen(mitWeg('aniverse'), kanalTermin('Aniverse')) && !geschaetztOffen(mitWeg('crunchyroll'), kanalTermin('Crunchyroll')))
pruefe('termin-geschaetzt-ohne-weg: ohne Kanal-Weg, bei anderem Kanal-Weg oder ohne Kanal zählt er weiter',
  geschaetztOffen(gut(1), kanalTermin('Aniverse')) && geschaetztOffen(gut(1), kanalTermin('Crunchyroll'))
  && geschaetztOffen(mitWeg('crunchyroll'), kanalTermin('Aniverse')) && geschaetztOffen(mitWeg('aniverse'), kanalTermin('Crunchyroll'))
  && geschaetztOffen(mitWeg('aniverse'), mitReleases(rel({ platform: 'adn', kanal: 'Aniverse', schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never })))
  && geschaetztOffen(mitWeg('netflix'), mitReleases(rel({ platform: 'adn', kanal: 'Netflix', schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never })))
  && geschaetztOffen(mitWeg('aniverse'), mitReleases(rel({ platform: 'primevideo', schedule: { firstEpisodeDate: '2026-01-01', estimated: true } as never }))))
/* Aniverse-Termin am selben Tag statt Weg (N-457, Chrono Crusade 60): der geschätzte Prime-Termin ist durch ihn bedient, ein zweiter Weg wäre eine doppelte Pille */
const TAG = '2026-01-01'
const primeAniverse = (ueber: Partial<Release> = {}) => rel({ platform: 'primevideo', kanal: 'Aniverse', schedule: { firstEpisodeDate: TAG, estimated: true } as never, ...ueber })
const aniverseTermin = (ueber: Partial<Release> = {}) => rel({ platform: 'aniverse', schedule: { firstEpisodeDate: TAG } as never, ...ueber })
const fuerTitel = (titel: number, ...r: Release[]) => kontext({ releases: new Map([[1, [primeAniverse()]], [titel, r]]) })
pruefe('termin-geschaetzt-ohne-weg: geschätzter Aniverse-Kanal-Termin zählt nicht, wenn der Titel am selben Tag einen echten Aniverse-Termin hat',
  !geschaetztOffen(gut(1), mitReleases(primeAniverse(), aniverseTermin()))
  && !geschaetztOffen(gut(1), mitReleases(aniverseTermin({ releaseType: 'weekly' }), primeAniverse(), rel({ platform: 'netflix' }))))
pruefe('termin-geschaetzt-ohne-weg: anderer Tag, anderer Kanal, anderer Titel, anderer Anbieter oder quellenloser Aniverse-Termin zählen weiter',
  geschaetztOffen(gut(1), mitReleases(primeAniverse(), aniverseTermin({ schedule: { firstEpisodeDate: '2025-12-31' } as never })))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse(), aniverseTermin({ schedule: { firstEpisodeDate: '2026-01-02' } as never })))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse({ kanal: 'Crunchyroll' }), aniverseTermin()))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse({ kanal: undefined }), aniverseTermin()))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse({ platform: 'adn' }), aniverseTermin())) && geschaetztOffen(gut(1), mitReleases(primeAniverse({ platform: 'joyn' }), aniverseTermin()))
  && geschaetztOffen(gut(1), fuerTitel(2, aniverseTermin({ titleId: 2 }))) && geschaetztOffen(gut(1), fuerTitel(3, aniverseTermin({ titleId: 3 })))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse(), rel({ platform: 'adn', schedule: { firstEpisodeDate: TAG } as never })))
  && geschaetztOffen(gut(1), mitReleases(primeAniverse(), aniverseTermin({ sources: [] }))))
pruefe('erschienen-ohne-weg: ein Termin ohne Quelle zählt nicht', arten(gut(1), adnTermin({ sources: [] })).length === 0)
pruefe('erschienen-ohne-weg: belegtes Nein ist Ausnahme, ohne Nein bleibt es offen', arten(gut(1), { ...adnTermin(), neinGilt: () => true }).filter((a) => a.startsWith('erschienen')).join() === 'erschienen-ohne-weg:belegtes-nein' && arten(gut(1), adnTermin()).join() === 'erschienen-ohne-weg')
pruefe('erschienen-ohne-weg: Nein nur für eine von zwei Plattformen bleibt offen', arten(gut(1), { ...mitReleases(rel({ platform: 'adn' }), rel({ platform: 'primevideo' })), neinGilt: (_i, p) => p === 'adn' }).filter((a) => a.startsWith('erschienen')).join() === 'erschienen-ohne-weg')
const mitNein = (ueber: Partial<Release>) => ({ ...adnTermin(ueber), neinGilt: () => true })
pruefe('termin-trotz-nein: Nein belegt, Termin ohne sprache → Mangel; mit omu → nur Ausnahme belegtes-nein; ohne Nein kein Treffer', arten(gut(1), mitNein({})).includes('termin-trotz-nein') && !arten(gut(1), mitNein({ sprache: 'omu' })).includes('termin-trotz-nein') && arten(gut(1), mitNein({ sprache: 'omu' })).join() === 'erschienen-ohne-weg:belegtes-nein' && !arten(gut(1), adnTermin()).includes('termin-trotz-nein'))
pruefe('termin-trotz-nein: auch „offen“ ist eine Kennzeichnung (der Termin sagt selbst „Synchro offen“), kein Mangel', !arten(gut(1), mitNein({ sprache: 'offen' })).includes('termin-trotz-nein') && arten(gut(1), mitNein({ sprache: 'offen' })).join() === 'erschienen-ohne-weg:belegtes-nein')
const beleg = (ueber: object) => ({ anilistId: 1, platform: 'primevideo', ...ueber }) as Parameters<typeof baueNeinGilt>[0][number]
const nichtVerfuegbar = baueNeinGilt([beleg({ available: false, checkedAt: '2026-08-30' })])
pruefe('neinGilt: „nicht verfügbar“ vor dem Termin ist überholt, am Termintag und danach gilt es', !nichtVerfuegbar(1, 'primevideo', '2026-09-13') && nichtVerfuegbar(1, 'primevideo', '2026-08-30') && nichtVerfuegbar(1, 'primevideo', '2026-08-01'))
const eigeneAdresse = baueNeinGilt([beleg({ dub: true, url: 'https://www.amazon.de/dp/B000000001', checkedAt: '2026-09-01' }), beleg({ dub: false, url: 'https://www.amazon.de/dp/B000000002', checkedAt: '2026-09-02' })])
pruefe('neinGilt: Nein an einer Kanal-Adresse neben einem Ja an anderer Adresse gilt über den Adress-Schlüssel', eigeneAdresse(1, 'primevideo', '2026-10-01'))
const ohneTon = baueNeinGilt([beleg({ dub: false, checkedAt: '2026-09-14' })])
pruefe('neinGilt: „ohne deutschen Ton“ gilt auch für einen späteren Termin; andere Plattform und Titel nicht', ohneTon(1, 'primevideo', '2026-10-15') && !ohneTon(1, 'netflix', '2026-10-15') && !ohneTon(2, 'primevideo', '2026-10-15'))
pruefe('folgenzahl-widerspruch: Release mit mehr Folgen', arten(gut(1), mitReleases(rel({ schedule: { firstEpisodeDate: '2026-01-01', episodeCount: 24 } }))).join() === 'folgenzahl-widerspruch')
pruefe('folgenzahl-widerspruch: Liste länger als Folgenzahl', arten(gut(1), kontext({ folgen: () => ({ f: Array.from({ length: 13 }, (_, i) => [i + 1, 'x'] as [number, string]) }) })).join() === 'folgenzahl-widerspruch')
pruefe('folgenzahl-widerspruch: Disc mit mehr Folgen zählt nicht', arten(gut(1), mitReleases(rel({ releaseType: 'disc', platform: 'disc', schedule: { firstEpisodeDate: '2026-01-01', episodeCount: 99 } }))).length === 0)
// Echte Zeilen vom 17.11.2026: Gantz (13, Prime 26, Staffel 2 hat 13), Wolf’s Rain (26, ADN 30, OVA 4), Zexal II (73, Prime 97, keine Summe passt), Super Wings (52, TV 59 nur gesichtet).
const wid = (t: Title, k: Kontext) => arten(t, k).filter((a) => a.startsWith('folgenzahl-widerspruch'))
const primeZahl = (n: number, extra = {}) => rel({ platform: 'primevideo', schedule: { firstEpisodeDate: '2026-09-10', episodeCount: n, ...extra } })
const gantz = gut(1, { episodes: 13, franchiseId: 1 })
pruefe('folgenzahl-widerspruch: Zahl = Titel + alle Serien-Staffeln des Franchise (Gantz) ist Ausnahme', wid(gantz, { ...mitReleases(primeZahl(26)), folgen: () => ({ f: Array.from({ length: 13 }, (_, i) => [i + 1, 'x'] as [number, string]) }), franchiseTeile: () => [{ format: 'TV', episodes: 13 }, { format: 'MOVIE', episodes: 1 }] }).join() === 'folgenzahl-widerspruch:anbieter-franchise')
pruefe('folgenzahl-widerspruch: Zahl = Titel + OVA (Wolf’s Rain 26 + 4) ist Ausnahme, auch für die Liste', wid(gut(1, { episodes: 26 }), { ...kontext({ folgen: () => ({ f: Array.from({ length: 30 }, (_, i) => [i + 1, 'x'] as [number, string]) }), franchiseTeile: () => [{ format: 'OVA', episodes: 4 }] }) }).join() === 'folgenzahl-widerspruch:anbieter-franchise')
pruefe('folgenzahl-widerspruch: Zexal II 97 ohne passende Summe bleibt offen', wid(gut(1, { episodes: 73 }), { ...mitReleases(primeZahl(97)), folgen: () => undefined, franchiseTeile: () => [{ format: 'TV', episodes: 224 }, { format: 'TV', episodes: 73 }, { format: 'OVA', episodes: 1 }] }).join() === 'folgenzahl-widerspruch')
// Filme als Zugabe (05.12.2026, Auflage Prüfer 6086): Ein Film zählt nur, wenn ein Listeneintrag seinen Titel trägt. Zeilen aus `public/data` vom 05.12.2026 (Liste = `public/data/folgen/<id>.json`, Namen der Teile = `titles.json`).
const nFolgen = (n: number) => () => ({ f: Array.from({ length: n }, (_, i) => [i + 1, 'x'] as [number, string]) })
const film = (n = 1): { format: string; episodes: number } => ({ format: 'MOVIE', episodes: n })
const filmN = (...namen: string[]): FranchiseTeil => ({ format: 'MOVIE', episodes: 1, namen })
const fz2 = (t: Title, liste: number, teile: FranchiseTeil[]) => wid(t, { ...kontext({ folgen: nFolgen(liste) }), franchiseTeile: () => teile }).join()
const fz3 = (t: Title, titel: string[], teile: FranchiseTeil[]) => wid(t, { ...kontext({ folgen: () => ({ f: titel.map((x, i) => [i + 1, x] as [number, string]) }) }), franchiseTeile: () => teile }).join()
const OFFEN = 'folgenzahl-widerspruch'
const ERKLAERT = 'folgenzahl-widerspruch:anbieter-franchise'
// belegt: der Listeneintrag trägt den Titel des Films
const darkHero = filmN('Overlord - Der dunkle Held', 'Overlord: The Dark Hero', 'Overlord: Shikkoku no Senshi')
const sacredKingdom = filmN('Overlord: The Sacred Kingdom', 'OVERLORD: The Sacred Kingdom', 'Overlord: Sei Oukoku-hen')
pruefe('folgenzahl-widerspruch: Film belegt — Overlord (Movies) 98873, Folge 2 „The Dark Hero“ = Film 98874 (Endteil nach dem Doppelpunkt)', fz3(gut(98873, { format: 'MOVIE', episodes: 1 }), ['The Undead King', 'The Dark Hero'], [{ format: 'TV', episodes: 13 }, darkHero, { format: 'TV', episodes: 13 }, sacredKingdom]) === ERKLAERT)
pruefe('folgenzahl-widerspruch: Film belegt — ganzer Name als Folgentitel (Gipfel-Beispiel, Liste 13 bei 12)', fz3(gut(900001, { episodes: 12 }), [...Array.from({ length: 12 }, (_, i) => `Folge ${i + 1}`), 'Der Weg zum Gipfel'], [filmN('Der Weg zum Gipfel')]) === ERKLAERT)
pruefe('folgenzahl-widerspruch: zwei Filme belegt — je ein Listeneintrag (OVA 1, Liste 3)', fz3(gut(900002, { format: 'OVA', episodes: 1 }), ['Kapitel A', 'Der Aufbruch zum Meer', 'Die Rückkehr der Wächter'], [filmN('Meer: Der Aufbruch zum Meer'), filmN('Wächter - Die Rückkehr der Wächter')]) === ERKLAERT)
// kein Beleg: die Summe geht auf, aber kein Listeneintrag trägt einen Filmtitel (echte Bestandsfälle, bisher als „erklärt“ gezählt)
pruefe('folgenzahl-widerspruch: Summe passt, Liste ohne Titel — Grisaia 99470 (Liste 3 bei 2, Stargazer 120892) bleibt offen', fz3(gut(99470, { format: 'MOVIE', episodes: 2 }), ['', '', ''], [filmN('Grisaia: Phantom Trigger THE ANIMATION - Stargazer')]) === OFFEN)
pruefe('folgenzahl-widerspruch: Summe passt, Liste ohne Titel — 135255 (OVA 1, Liste 3, Crown Handler 1 bis 6) und 154147 (Special 2, Liste 4) bleiben offen', fz3(gut(135255, { format: 'OVA', episodes: 1 }), ['', '', ''], [{ format: 'TV', episodes: 12 }, filmN('Princess Principal: Crown Handler 1'), filmN('Princess Principal: Crown Handler 2'), filmN('Princess Principal: Crown Handler 3')]) === OFFEN && fz3(gut(154147, { format: 'SPECIAL', episodes: 2 }), ['', '', '', ''], [{ format: 'SPECIAL', episodes: 6 }, filmN('Girls und Panzer: Der Film'), filmN('Girls und Panzer - Das Finale: Teil 1')]) === OFFEN)
pruefe('folgenzahl-widerspruch: Summe passt, Folgentitel sind echte Folgen — 146984 (Liste 2 bei 1) und Sailor Moon Cosmos 148149 (Titel leer) bleiben offen', fz3(gut(146984, { format: 'SPECIAL', episodes: 1 }), ['Erdrumoren / Schuldige', 'Der Kampf zwischen Himmel und Erde / Ein langer Traum / Hin zum Baum auf dem Hügel'], [{ format: 'TV', episodes: 25 }, filmN('Attack on Titan: The Last Attack', 'Shingeki no Kyojin: The Last Attack')]) === OFFEN && fz3(gut(148149, { format: 'MOVIE', episodes: 1 }), ['', ''], [filmN('Pretty Guardian Sailor Moon Eternal: Der Film – Teil 1')]) === OFFEN)
pruefe('folgenzahl-widerspruch: Summe passt, Film nicht in der Liste — Tayo 188055 (Liste 27 bei 26, Folge 27 „Hanas besonderer Tag“, Film 188057 Mission Ace) bleibt offen', fz3(gut(188055, { format: 'TV_SHORT', episodes: 26 }), [...Array.from({ length: 26 }, (_, i) => `Folge ${i + 1}`), 'Hanas besonderer Tag'], [{ format: 'TV_SHORT', episodes: 26 }, filmN('Tayo Mission Ace', 'The Tayo Movie: Mission Ace')]) === OFFEN)
pruefe('folgenzahl-widerspruch: ein Film von zweien belegt, Summe braucht beide (Liste 3 bei OVA 1) bleibt offen', fz3(gut(900002, { format: 'OVA', episodes: 1 }), ['Kapitel A', 'Der Aufbruch zum Meer', 'Folge C'], [filmN('Meer: Der Aufbruch zum Meer'), filmN('Wächter - Die Rückkehr der Wächter')]) === OFFEN)
pruefe('folgenzahl-widerspruch: ein Eintrag belegt höchstens einen Film (zwei Filme gleichen Namens, ein Eintrag) bleibt offen', fz3(gut(900002, { format: 'OVA', episodes: 1 }), ['Kapitel A', 'Der Aufbruch zum Meer', 'Folge C'], [filmN('Meer: Der Aufbruch zum Meer'), filmN('Meer: Der Aufbruch zum Meer')]) === OFFEN)
pruefe('folgenzahl-widerspruch: zu kurzer Folgentitel belegt keinen Film („Film“, unter sechs Zeichen) und Teilwort mitten im Namen belegt nicht', fz3(gut(900003, { episodes: 12 }), [...Array.from({ length: 12 }, (_, i) => `Folge ${i + 1}`), 'Film'], [filmN('Gipfel: Film')]) === OFFEN && fz3(gut(900003, { episodes: 12 }), [...Array.from({ length: 12 }, (_, i) => `Folge ${i + 1}`), 'Weg zum Gipfel'], [filmN('Der Weg zum Gipfel')]) === OFFEN)
const mitFolgen = (letzter: string): string[] => [...Array.from({ length: 12 }, (_, i) => `Folge ${i + 1}`), letzter]
pruefe('folgenzahl-widerspruch: Grenze der Titellänge — „Finale“ (6 Zeichen) belegt den Film, „Final“ (5) nicht', fz3(gut(900004, { episodes: 12 }), mitFolgen('Finale'), [filmN('Gipfel: Finale')]) === ERKLAERT && fz3(gut(900004, { episodes: 12 }), mitFolgen('Final'), [filmN('Gipfel: Final')]) === OFFEN)
const overlordTitel = [gut(98873, { format: 'MOVIE', episodes: 1, franchiseId: 20832 }), gut(98874, { format: 'MOVIE', episodes: 1, franchiseId: 20832, titleEn: 'Overlord: The Dark Hero', titleDe: 'Overlord - Der dunkle Held' }), gut(98437, { format: 'TV', episodes: 13, franchiseId: 20832 })]
const overlordTeile = franchiseTeile(overlordTitel).get(20832)!.filter((x) => x.id !== 98873)
pruefe('folgenzahl-widerspruch: franchiseTeile trägt die Namen der Teile (Overlord 98874) bis in den Filmbeleg', overlordTeile.find((x) => x.id === 98874)?.namen?.includes('Overlord: The Dark Hero') === true && fz3(overlordTitel[0], ['The Undead King', 'The Dark Hero'], overlordTeile) === ERKLAERT)
pruefe('folgenzahl-widerspruch: drei belegte Filme gegen Liste +3 (109002: Special 1, Liste 4) bleibt offen — Grenze zwei auch mit Beleg', fz3(gut(109002, { format: 'SPECIAL', episodes: 1 }), ['Folge A', 'Der Aufbruch zum Meer', 'Die Rückkehr der Wächter', 'Das letzte Gefecht'], [{ format: 'TV', episodes: 25 }, filmN('Meer: Der Aufbruch zum Meer'), filmN('Wächter - Die Rückkehr der Wächter'), filmN('Das letzte Gefecht'), { format: 'ONA', episodes: 12 }]) === OFFEN)
pruefe('folgenzahl-widerspruch: kein Film im Franchise bleibt offen — Penguindrum 132232 (Liste 2 bei 1, nur eine Serie), Hamtaro 508 (193 gegen 296, kein Teil)', fz2(gut(132232, { format: 'MOVIE', episodes: 1 }), 2, [{ format: 'TV', episodes: 24 }]) === OFFEN && fz2(gut(508, { episodes: 193 }), 296, []) === OFFEN)
pruefe('folgenzahl-widerspruch: ein Film erklärt eine andere Zahl nicht — 131586 (12, Liste 13, Teil TV 11) und 151126 (OVA 2, Liste 4, Serie 12) bleiben offen', fz2(gut(131586, { episodes: 12 }), 13, [{ format: 'TV', episodes: 11 }]) === OFFEN && fz2(gut(151126, { format: 'OVA', episodes: 2 }), 4, [{ format: 'TV', episodes: 12 }, film(3)]) === OFFEN)
pruefe('folgenzahl-widerspruch: Film mit der falschen Summe bleibt offen (Liste +2, ein belegter Film von 1) und OVA 12 ohne Teil (132340)', fz3(gut(1, { episodes: 26 }), [...Array.from({ length: 27 }, (_, i) => `Folge ${i + 1}`), 'Der Weg zum Gipfel'], [filmN('Der Weg zum Gipfel')]) === OFFEN && fz2(gut(132340, { format: 'OVA', episodes: 12 }), 13, []) === OFFEN)
pruefe('folgenzahl-widerspruch: Filme zählen nie als Serie — drei Filme à 1 gegen Liste +3 (nach dem Muster 109002) bleibt offen', fz2(gut(1, { episodes: 10 }), 13, [film(), film(), film()]) === OFFEN)
// Film in der Liste, Handliste (16.12.2026): Kennung auf `data/folgenzahl-film-in-liste.json` und Liste genau einen Eintrag länger. Zwei Glieder je Rolle (132340, 900010 gelistet; 900011, 900012 nicht).
const FILM_LISTE: Kontext['folgenFilm'] = { 132340: 'Beleg', 900010: 'Beleg', 900020: { mehr: 3, beleg: 'Beleg' }, 900021: { mehr: 2, beleg: 'Beleg' } }
const fzFilm = (t: Title, liste: number, ueber: Partial<Kontext> = {}) => wid(t, { ...kontext({ folgen: nFolgen(liste), folgenFilm: FILM_LISTE }), ...ueber }).join()
const FILM_ERKLAERT = 'folgenzahl-widerspruch:film-in-liste'
pruefe('folgenzahl-widerspruch: gelistet und Liste genau +1 ist erklärt — 132340 (OVA 12, Liste 13) und 900010 (TV 24, Liste 25)', fzFilm(gut(132340, { format: 'OVA', episodes: 12 }), 13) === FILM_ERKLAERT && fzFilm(gut(900010, { episodes: 24 }), 25) === FILM_ERKLAERT)
pruefe('folgenzahl-widerspruch: nicht gelistet bleibt offen trotz +1 — 900011 und 900012', fzFilm(gut(900011, { episodes: 12 }), 13) === OFFEN && fzFilm(gut(900012, { episodes: 24 }), 25) === OFFEN)
pruefe('folgenzahl-widerspruch: gelistet, aber Liste +2 oder gleich lang bleibt offen bzw. kein Widerspruch — 132340 und 900010', fzFilm(gut(132340, { format: 'OVA', episodes: 12 }), 14) === OFFEN && fzFilm(gut(900010, { episodes: 24 }), 26) === OFFEN && fzFilm(gut(132340, { format: 'OVA', episodes: 12 }), 12) === '' && fzFilm(gut(900010, { episodes: 24 }), 24) === '')
pruefe('folgenzahl-widerspruch: gelistet und Liste +1, aber ein Termin nennt mehr Folgen bleibt offen — 132340 und 900010', fzFilm(gut(132340, { format: 'OVA', episodes: 12 }), 13, { releases: new Map([[132340, [primeZahl(30)]]]) }) === OFFEN && fzFilm(gut(900010, { episodes: 24 }), 25, { releases: new Map([[900010, [primeZahl(40)]]]) }) === OFFEN)
// Liste bündelt weitere AniList-Einträge, Handliste mit Objekt `{ mehr, beleg }` (19.12.2026): Liste genau `mehr` länger. Zwei Glieder je Rolle (900020 mehr 3, 900021 mehr 2; ungelistet 900011, 900012).
const BUENDEL = 'folgenzahl-widerspruch:liste-buendelt'
pruefe('folgenzahl-widerspruch: Objekt mit mehr und Liste genau +mehr ist erklärt (liste-buendelt) — 900020 (Special 1, Liste 4) und 900021 (OVA 1, Liste 3)', fzFilm(gut(900020, { format: 'SPECIAL', episodes: 1 }), 4) === BUENDEL && fzFilm(gut(900021, { format: 'OVA', episodes: 1 }), 3) === BUENDEL)
pruefe('folgenzahl-widerspruch: Objekt mit mehr, aber Liste +1, +mehr+1 oder gleich lang bleibt offen bzw. kein Widerspruch — 900020 und 900021', fzFilm(gut(900020, { format: 'SPECIAL', episodes: 1 }), 2) === OFFEN && fzFilm(gut(900020, { format: 'SPECIAL', episodes: 1 }), 5) === OFFEN && fzFilm(gut(900021, { format: 'OVA', episodes: 1 }), 2) === OFFEN && fzFilm(gut(900021, { format: 'OVA', episodes: 1 }), 4) === OFFEN && fzFilm(gut(900021, { format: 'OVA', episodes: 1 }), 1) === '')
pruefe('folgenzahl-widerspruch: ungelistet bleibt offen trotz passender Länge — 900011 (Liste +3) und 900012 (Liste +2)', fzFilm(gut(900011, { format: 'SPECIAL', episodes: 1 }), 4) === OFFEN && fzFilm(gut(900012, { format: 'OVA', episodes: 1 }), 3) === OFFEN)
pruefe('folgenzahl-widerspruch: Objekt mit Termin über der Folgenzahl bleibt offen — 900020 und 900021', fzFilm(gut(900020, { format: 'SPECIAL', episodes: 1 }), 4, { releases: new Map([[900020, [primeZahl(9)]]]) }) === OFFEN && fzFilm(gut(900021, { format: 'OVA', episodes: 1 }), 3, { releases: new Map([[900021, [primeZahl(7)]]]) }) === OFFEN)
pruefe('folgenzahl-widerspruch: Text-Eintrag trägt weiter nur +1 (film-in-liste), nicht +3 — 132340 und 900010', fzFilm(gut(132340, { format: 'OVA', episodes: 12 }), 15) === OFFEN && fzFilm(gut(900010, { episodes: 24 }), 27) === OFFEN)
// Remake (05.12.2026): Cat’s Eye 2043 (1983, 36), zweite Serie 146310 (1984, 37), Remake 184718 (2025, ONA 12); Liste 73. Zwei Fälle je Seite der Grenze (15 Jahre).
const catsEye = gut(2043, { episodes: 36, jpYear: 1983 })
pruefe('folgenzahl-widerspruch: Neuverfilmung fehlt in der Liste — Cat’s Eye 36 + 37 = 73, Remake (2025, ONA 12) zählt nicht mit', fz2(catsEye, 73, [{ format: 'TV', episodes: 37, jahr: 1984 }, { format: 'ONA', episodes: 12, jahr: 2025 }]) === ERKLAERT)
pruefe('folgenzahl-widerspruch: Grenze des Remake-Abstands — 15 Jahre nach dem Titel zählt als Remake, 14 Jahre nicht', fz2(gut(1, { episodes: 36, jpYear: 1983 }), 73, [{ format: 'TV', episodes: 37, jahr: 1984 }, { format: 'TV', episodes: 12, jahr: 1998 }]) === ERKLAERT && fz2(gut(1, { episodes: 36, jpYear: 1983 }), 73, [{ format: 'TV', episodes: 37, jahr: 1984 }, { format: 'TV', episodes: 12, jahr: 1997 }]) === OFFEN)
pruefe('folgenzahl-widerspruch: Remake ohne Jahr oder Titel ohne Jahr gilt nicht als Remake (bleibt offen)', fz2(catsEye, 73, [{ format: 'TV', episodes: 37, jahr: 1984 }, { format: 'ONA', episodes: 12 }]) === OFFEN && fz2(gut(2043, { episodes: 36, jpYear: undefined }), 73, [{ format: 'TV', episodes: 37 }, { format: 'ONA', episodes: 12, jahr: 2025 }]) === OFFEN)
const catsTitel = [catsEye, gut(146310, { episodes: 37, jpYear: 1984, franchiseId: 2043 }), gut(184718, { format: 'ONA', episodes: 12, jpYear: 2025, franchiseId: 2043 })].map((t) => ({ ...t, franchiseId: 2043 }))
const catsTeile = franchiseTeile(catsTitel).get(2043)!
pruefe('folgenzahl-widerspruch: franchiseTeile trägt das Jahr der Teile (Cat’s Eye 1983/1984/2025) bis in die Regel', catsTeile.map((x) => x.jahr).join() === '1983,1984,2025' && fz2(catsEye, 73, catsTeile.filter((x) => x.id !== 2043)) === ERKLAERT)
pruefe('folgenzahl-widerspruch: eine späte Fortsetzung (25 Jahre danach, Zahl = Titel + alle Serien) bleibt Ausnahme, auch ohne Remake-Deutung', fz2(gut(1, { episodes: 25, jpYear: 1998 }), 50, [{ format: 'TV', episodes: 25, jahr: 2023 }]) === ERKLAERT && fz2(gut(1, { episodes: 26, jpYear: 1990 }), 38, [{ format: 'TV', episodes: 12, jahr: 2010 }]) === ERKLAERT)
pruefe('folgenzahl-widerspruch: Cat’s Eye bleibt offen, wenn die Liste nicht aufgeht (74 statt 73)', fz2(catsEye, 74, [{ format: 'TV', episodes: 37, jahr: 1984 }, { format: 'ONA', episodes: 12, jahr: 2025 }]) === OFFEN)
pruefe('folgenzahl-widerspruch: eine erklärte und eine unerklärte Zahl bleiben offen', wid(gut(1, { episodes: 26 }), { ...mitReleases(primeZahl(27)), folgen: () => ({ f: Array.from({ length: 30 }, (_, i) => [i + 1, 'x'] as [number, string]) }), franchiseTeile: () => [{ format: 'OVA', episodes: 4 }] }).join() === 'folgenzahl-widerspruch')
pruefe('folgenzahl-widerspruch: nur gesichtete Zahl (Super Wings 59 > 52) ist Ausnahme', wid(gut(1, { episodes: 52 }), { ...mitReleases(rel({ platform: 'tv', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-10-07', episodeCount: 59, episodeCountAssumed: true, episodeCountNurGesichtet: true } })), folgen: () => undefined }).join() === 'folgenzahl-widerspruch:nur-gesichtet')
pruefe('folgenzahl-widerspruch: drei Zugaben als Summe erklären nichts (Grenze zwei)', wid(gut(1, { episodes: 26 }), { ...mitReleases(primeZahl(29)), folgen: () => undefined, franchiseTeile: () => [{ format: 'OVA', episodes: 1 }, { format: 'OVA', episodes: 1 }, { format: 'SPECIAL', episodes: 1 }] }).join() === 'folgenzahl-widerspruch')
const strom = (url: string, extra = {}) => [{ platform: 'netflix', url, dub: true, ...extra }] as Title['streams']
const geteilt = adresseMehrfach([gut(1, { streams: strom('x'), franchiseId: 10 }), gut(2, { streams: strom('x'), franchiseId: 20 }), gut(3, { streams: strom('x', { sharedWith: 3 }), franchiseId: 30 }), gut(4)])
pruefe('adresse-mehrfach: zwei fremde Titel, eine Adresse → Mangel, auch mit `sharedWith` (der Vermerk verdeckt nichts); Einzelne nicht', [...geteilt].map(([i, w]) => `${i}${w}`).sort().join() === '1fremd,2fremd,3fremd', [...geteilt])
const staffeln = adresseMehrfach([gut(1, { streams: strom('y'), franchiseId: 10 }), gut(2, { streams: strom('y', { sharedWith: 2 }), franchiseId: 10 })])
pruefe('adresse-mehrfach: zwei Staffeln eines Franchise → kein offener Mangel, sondern Ausnahme gleiches-franchise', [...staffeln.values()].join() === 'franchise,franchise' && arten(gut(1), kontext({ adresseMehrfach: staffeln })).join() === 'adresse-mehrfach:gleiches-franchise')
const leerWeg = (id: number) => gut(id, { streams: [{ platform: 'disneyplus', url: '' }] as Title['streams'] })
pruefe('adresse-mehrfach: leere Adresse zählt nicht als gleiche (Grenzfall: zwei Titel mit url "")', adresseMehrfach([leerWeg(1), leerWeg(2)]).size === 0)
pruefe('weg-ohne-adresse: Weg mit leerer url trifft, mit Adresse nicht', arten(leerWeg(1)).includes('weg-ohne-adresse') && !arten(gut(1)).includes('weg-ohne-adresse'))
const startTermin = (tag: string, ueber: Partial<Release> = {}): Release => ({ titleId: 1, platform: 'disneyplus', releaseType: 'batch', schedule: { firstEpisodeDate: tag }, sources: ['q'], ...ueber }) as unknown as Release
const wegGrund = (r: Release[]) => zaehleMaengel([leerWeg(1)], kontext({ releases: new Map([[1, r]]) })).find((x) => x.art === 'weg-ohne-adresse')?.grund
pruefe('weg-ohne-adresse: belegter Termin nach heute → Ausnahme adresse-erst-zum-start', wegGrund([startTermin('2026-12-10')]) === 'adresse-erst-zum-start')
pruefe('weg-ohne-adresse: Termin begonnen, ohne Quelle oder ohne Termin → bleibt offen', wegGrund([startTermin(HEUTE)]) === undefined && wegGrund([startTermin('2026-12-10', { sources: [] })]) === undefined && wegGrund([]) === undefined)
pruefe('weg-ohne-adresse: künftiger Disc-Termin oder Termin eines anderen Anbieters erklärt die leere Adresse nicht', wegGrund([startTermin('2026-12-10', { releaseType: 'disc' })]) === undefined && wegGrund([startTermin('2026-12-10', { platform: 'netflix' })]) === undefined)
const startseite = (id: number, url = 'https://cr/de/') => gut(id, { streams: [{ platform: 'crunchyroll', url, dub: true }] as Title['streams'] })
const startseitenTermin = (id: number, tag: string, ueber: Partial<Release> = {}): Release => ({ titleId: id, platform: 'crunchyroll', releaseType: 'batch', schedule: { firstEpisodeDate: tag }, sources: ['q'], platformUrl: 'https://cr/de/', ...ueber }) as unknown as Release
const mehrfachGrund = (t: Title, r: Release[]) => zaehleMaengel([t], kontext({ adresseMehrfach: new Map([[t.id, 'fremd']]), releases: new Map([[t.id, r]]) })).find((x) => x.art === 'adresse-mehrfach')?.grund
pruefe('adresse-mehrfach: Startseite des Anbieters, belegter Termin nach heute → Ausnahme adresse-erst-zum-start (zwei Titel)', mehrfachGrund(startseite(1), [startseitenTermin(1, '2027-01-06')]) === 'adresse-erst-zum-start' && mehrfachGrund(startseite(2), [startseitenTermin(2, '2027-01-08')]) === 'adresse-erst-zum-start')
pruefe('adresse-mehrfach: Termin begonnen, ohne Quelle, Disc, ohne passende Startseite oder ohne Termin → bleibt offen (je zwei Fälle)',
  [mehrfachGrund(startseite(1), [startseitenTermin(1, HEUTE)]), mehrfachGrund(startseite(2), [startseitenTermin(2, '2026-11-01')]), mehrfachGrund(startseite(3), [startseitenTermin(3, '2027-01-06', { sources: [] })]), mehrfachGrund(startseite(4), [startseitenTermin(4, '2027-01-06', { sources: undefined })]),
    mehrfachGrund(startseite(5), [startseitenTermin(5, '2027-01-06', { releaseType: 'disc' })]), mehrfachGrund(startseite(6), [startseitenTermin(6, '2027-01-06', { platform: 'netflix' })]), mehrfachGrund(startseite(7), [startseitenTermin(7, '2027-01-06', { platformUrl: 'https://cr/de/series/X' })]), mehrfachGrund(startseite(8, 'https://cr/de/series/X'), [startseitenTermin(8, '2027-01-06')]),
    mehrfachGrund(startseite(9), []), mehrfachGrund(gut(10, { streams: [] }), [startseitenTermin(10, '2027-01-06')])].every((g) => g === undefined))
const zweiAdressen = (id: number) => gut(id, { streams: [{ platform: 'crunchyroll', url: 'https://cr/de/', dub: true }, { platform: 'netflix', url: 'https://nf/titel', dub: true }] as Title['streams'] })
pruefe('adresse-mehrfach: nur eine von zwei Adressen hat einen späteren Start → bleibt offen (zwei Titel); beide erklärt → Ausnahme',
  mehrfachGrund(zweiAdressen(1), [startseitenTermin(1, '2027-01-06')]) === undefined && mehrfachGrund(zweiAdressen(2), [startseitenTermin(2, '2027-01-08')]) === undefined
  && mehrfachGrund(zweiAdressen(3), [startseitenTermin(3, '2027-01-06'), startseitenTermin(3, '2027-01-06', { platform: 'netflix', platformUrl: 'https://nf/titel' })]) === 'adresse-erst-zum-start')
pruefe('genre und weg-ohne-adresse bleiben Gruppe fehlend', ['genre', 'weg-ohne-adresse'].every((a) => REGELN.find((r) => r.art === a)?.gruppe === 'fehlend'))
pruefe('adresse-mehrfach: Regel nutzt die Menge', arten(gut(1), kontext({ adresseMehrfach: new Map([[1, 'fremd']]) })).join() === 'adresse-mehrfach' && arten(gut(1), kontext({ adresseMehrfach: new Map([[1, 'franchise']]) })).join() === 'adresse-mehrfach:gleiches-franchise')

/* Grenzfälle und Einheitlichkeit (Prüfer-Auflagen N4, N7) */
const regel = (art: string) => REGELN.find((r) => r.art === art)!
pruefe('studio hat Handbesitzer (kein Automat füllt es, 22.11.2026)', regel('studio').wer === 'hand:studio-von-hand', regel('studio').wer)
pruefe('weg-ohne-adresse bleibt auto: (ein Handbesitzer ohne Abarbeitungsweg schaltet die Stillstand-Warnung nur ab)', regel('weg-ohne-adresse').wer === 'auto:anbieterkalender', regel('weg-ohne-adresse').wer)
pruefe('Tabelle: cover und kein-weg tragen Wirkung 3; wer auto:tmdb-poster bzw. daniel', regel('cover').wirkung === 3 && regel('cover').wer === 'auto:tmdb-poster' && regel('kein-weg').wirkung === 3 && regel('kein-weg').wer === 'daniel')
pruefe('Tabelle: bild-fremdsprachig ist schwach, Wirkung 2, wer auto:tmdb-poster', regel('bild-fremdsprachig')?.gruppe === 'schwach' && regel('bild-fremdsprachig')?.wirkung === 2 && regel('bild-fremdsprachig')?.wer === 'auto:tmdb-poster')
pruefe('Tabelle: handlung-satz ist Handarbeit, handlung-de gibt es nicht mehr (sonst zählte ein Titel doppelt)', regel('handlung-satz')?.wer === 'hand:handlung-satz' && regel('handlung-de') === undefined)
pruefe('folgentitel: SPECIAL und MUSIC mit mehreren Folgen sind keine Ausnahme', ['SPECIAL', 'MUSIC', 'OVA'].every((f) => arten(gut(1, { format: f as Title['format'] }), ohneFolgen).join() === 'folgentitel'))
pruefe('kein-weg: Disc-Termin ist ein Weg (wie bei erstausgabe-ohne-weg)', !arten(gut(1, { streams: [], watchLinks: [] }), kontext({ discTitel: new Set([1]) })).includes('kein-weg') && arten(gut(1, { streams: [], watchLinks: [] }), kontext({ discTitel: new Set([2]) })).includes('kein-weg'))
const ohneWeg = (ueber: Partial<Title> = {}) => gut(1, { streams: [], watchLinks: [], ...ueber })
const kino = (tag: string, ueber: Partial<Release> = {}) => rel({ platform: 'kino', releaseType: 'movie', schedule: { firstEpisodeDate: tag }, ...ueber })
pruefe('kein-weg: Kinostart ab heute mit Quelle ist der Weg (Witch on the Holy Night), gestern oder ohne Quelle nicht', arten(ohneWeg(), mitReleases(kino('2027-01-26'))).join() === 'kein-weg:kinostart' && arten(ohneWeg(), mitReleases(kino(HEUTE))).join() === 'kein-weg:kinostart' && arten(ohneWeg(), mitReleases(kino('2026-11-15'))).join() === 'kein-weg' && arten(ohneWeg(), mitReleases(kino('2027-01-26', { sources: [] }))).join() === 'kein-weg')
pruefe('kein-weg: nur ein Kinostart, nicht Fernsehen oder Disc-Termin, nimmt die Lücke', arten(ohneWeg(), mitReleases(rel({ platform: 'tv', schedule: { firstEpisodeDate: '2027-01-26' } }))).join() === 'kein-weg')
const ohneDatum = { jpYear: undefined, jpEnd: undefined, jpStart: undefined, jpSeason: undefined }
pruefe('kein-weg: ohne Erscheinungsdatum und ohne Termin ist noch nichts da (Crown Handler 5/6)', arten(ohneWeg({ ...ohneDatum, format: 'MOVIE' })).filter((a) => a.startsWith('kein-weg')).join() === 'kein-weg:unveroeffentlicht')
pruefe('kein-weg: Jahr, Ende, Start oder irgendein Termin heben die Ausnahme auf', [{ jpYear: 1977 }, { jpEnd: '2020-01-01' }, { jpStart: '2020-01' }].every((d) => arten(ohneWeg({ ...ohneDatum, ...d })).filter((a) => a.startsWith('kein-weg')).join() === 'kein-weg') && arten(ohneWeg(ohneDatum), mitReleases(rel({ platform: 'joyn', schedule: { firstEpisodeDate: '2026-11-03', estimated: true } }))).filter((a) => a.startsWith('kein-weg')).join() === 'kein-weg')
const streamerErst = (publisher: string) => ({ deErstausgabe: { von: '2017-08-18', publisher, synchro: true } as Title['deErstausgabe'] })
const neinNur = (plattform: string) => kontext({ neinGilt: (id, p, ab) => id === 1 && p === plattform && ab === '2017-08-18' })
const weg = (t: Title, k = kontext()) => arten(t, k).filter((a) => a.startsWith('kein-weg') || a.startsWith('erstausgabe')).join()
pruefe('kein-weg: Streamer als Verlag und belegtes „nicht verfügbar“ dort (Glitter Force Doki Doki, Kaguya-sama Ishigami) ist Ausnahme, bei kein-weg und erstausgabe-ohne-weg',
  weg(ohneWeg(streamerErst('Netflix')), neinNur('netflix')) === 'kein-weg:belegtes-nein,erstausgabe-ohne-weg:belegtes-nein' && weg(ohneWeg(streamerErst('Crunchyroll')), neinNur('crunchyroll')) === 'kein-weg:belegtes-nein,erstausgabe-ohne-weg:belegtes-nein' && weg(ohneWeg(streamerErst('Amazon.com, Inc.')), neinNur('primevideo')) === 'kein-weg:belegtes-nein,erstausgabe-ohne-weg:belegtes-nein')
pruefe('kein-weg: Nein bei einem anderen Anbieter als dem Verlag, Disc-Verlag mit Nein, ohne Erstausgabe oder ohne Nein bleibt offen',
  weg(ohneWeg(streamerErst('Netflix')), neinNur('crunchyroll')) === 'kein-weg,erstausgabe-ohne-weg' && weg(ohneWeg(streamerErst('Kazé Deutschland')), neinNur('netflix')) === 'kein-weg,erstausgabe-ohne-weg' && weg(ohneWeg(streamerErst('Netflix')), kontext()) === 'kein-weg,erstausgabe-ohne-weg' && weg(ohneWeg(), neinNur('netflix')) === 'kein-weg' && weg(ohneWeg(streamerErst('')), neinNur('netflix')) === 'kein-weg,erstausgabe-ohne-weg')
const nurVerlag = { deErstausgabe: { publisher: 'Netflix', synchro: true } as Title['deErstausgabe'] }
pruefe('kein-weg: Erstausgabe ohne Datum wird nicht verneint, auch wenn jedes Nein gilt', weg(ohneWeg(nurVerlag), kontext({ neinGilt: () => true })) === 'kein-weg,erstausgabe-ohne-weg')
pruefe('erstausgabe-ohne-weg: Gruppe fehlend wie kein-weg', regel('erstausgabe-ohne-weg').gruppe === 'fehlend' && regel('kein-weg').gruppe === 'fehlend')
pruefe('erschienen-ohne-weg: Erscheinungstag heute zählt, morgen nicht', arten(gut(1), mitReleases(rel({ platform: 'adn', schedule: { firstEpisodeDate: HEUTE } }))).join() === 'erschienen-ohne-weg' && arten(gut(1), mitReleases(rel({ platform: 'adn', schedule: { firstEpisodeDate: '2026-11-17' } }))).length === 0)
pruefe('erschienen-ohne-weg: Fernsehen und Kino sind keine Streamingplattform', arten(gut(1), mitReleases(rel({ platform: 'tv' }), rel({ platform: 'kino' }))).length === 0)
pruefe('termin-fehlt-laufend: Ende heute läuft noch, Ende gestern nicht', arten(gut(1, { jpEnd: HEUTE })).join() === 'termin-fehlt-laufend' && arten(gut(1, { jpEnd: '2026-11-15' })).length === 0)
/* herkunft-fremder-titel: Namenstreffer (normierter Teilstring) und Staffelzahl bei Titeln über mehrere Staffeln */
const auto = (herkunft: string) => rel({ automatisch: true, herkunft: `Automatisch übernommen aus „${herkunft}".` })
const fremd = (titel: Partial<Title>, herkunft: string) => arten(gut(1, titel), mitReleases(auto(herkunft))).includes('herkunft-fremder-titel')
pruefe('herkunft-fremder-titel: Name fehlt im Titel → trifft (ohne Staffel, nur der Name entscheidet)', fremd({ titleDe: 'Boruto: Naruto Next Generations' }, '»Naruto Shippuden«'))
pruefe('herkunft-fremder-titel: Boruto an „»Naruto Shippuden« – Staffel 4“ trifft', fremd({ titleDe: 'Boruto: Naruto Next Generations', episodes: 293 }, '»Naruto Shippuden« – Staffel 4'))
pruefe('herkunft-fremder-titel: Zexal (73 Folgen) an „»Yu-Gi-Oh!« – Staffel 5“ trifft (Name steckt drin, Staffel nicht)', fremd({ titleDe: 'Yu-Gi-Oh! Zexal', episodes: 73 }, '»Yu-Gi-Oh!« – Staffel 5'))
pruefe('herkunft-fremder-titel: Staffel mit Zahl im Namen, Staffel 1, kurzer Titel (Minami-ke, 13 Folgen) und Namensvariante treffen nicht',
  !fremd({ titleDe: 'Call of the Night: Season 2', episodes: 13 }, '»Call of the Night« – Staffel 2') && !fremd({ titleDe: 'Yu-Gi-Oh! Zexal', episodes: 73 }, '»Yu-Gi-Oh!« – Staffel 1')
  && !fremd({ titleDe: 'Minami-ke: Korekara', episodes: 13 }, '»Minami-ke« – Staffel 5') && !fremd({ titleDe: 'Chaika, die Sargprinzessin' }, '»Chaika – Die Sargprinzessin« – Staffel 1'))
pruefe('herkunft-fremder-titel: Artikelname länger als der Titel („Chaika – Die Sargprinzessin“ an „Chaika“) trifft nicht', !fremd({ titleDe: 'Chaika' }, '»Chaika – Die Sargprinzessin«'))
pruefe('herkunft-fremder-titel: Termin von Hand oder ohne Artikelnamen zählt nicht', arten(gut(1, { titleDe: 'Boruto' }), mitReleases(rel({ herkunft: '»Naruto«' }), auto('Neue Folgen im Dezember'))).length === 0)

// tv-sichtung-ohne-folge, Handliste `data/tv-folge-ohne-quelle.json` (19.12.2026): nur gelistete Titel mit offener Sichtung sind Ausnahme. Zwei Glieder je Rolle (10012621, 900020 gelistet; 900021, 900022 nicht).
const TV_OHNE_QUELLE = { 10012621: 'Beleg', 900020: 'Beleg' }
const tvOhne = (id: number, ueber: Partial<Kontext> = {}) => arten(gut(id), kontext({ tvOhneFolge: new Set([10012621, 900020, 900021, 900022]), tvFolgeOhneQuelle: TV_OHNE_QUELLE, ...ueber })).join()
pruefe('tv-sichtung-ohne-folge: gelistet und Sichtung ohne Nummer ist Ausnahme — 10012621 und 900020', tvOhne(10012621) === 'tv-sichtung-ohne-folge:folgentitel-in-keiner-quelle' && tvOhne(900020) === 'tv-sichtung-ohne-folge:folgentitel-in-keiner-quelle')
pruefe('tv-sichtung-ohne-folge: Tabelle — Gruppe fehlend, Wirkung 2, wer auto:bau', ((r) => r?.gruppe === 'fehlend' && r.wirkung === 2 && r.wer === 'auto:bau')(REGELN.find((x) => x.art === 'tv-sichtung-ohne-folge')))
pruefe('tv-sichtung-ohne-folge: nicht gelistet bleibt offen — 900021 und 900022', tvOhne(900021) === 'tv-sichtung-ohne-folge' && tvOhne(900022) === 'tv-sichtung-ohne-folge')
pruefe('tv-sichtung-ohne-folge: gelistet, aber ohne Sichtung ohne Nummer zählt gar nicht — 10012621 und 900020', tvOhne(10012621, { tvOhneFolge: new Set() }) === '' && tvOhne(900020, { tvOhneFolge: new Set() }) === '')

// synchro-schwach: angekündigte Fassung mit Kino- oder Disc-Termin in der Zukunft ist Ausnahme bis zum Starttag (HEUTE = 2026-11-16).
const schwach = (r: Release[], ueber: Partial<Title> = {}) => arten(gut(1, { dubConfidence: 'low', streams: [], ...ueber }), mitReleases(...r)).find((a) => a.startsWith('synchro-schwach'))
const geplant = (tag: string, platform: string, ueber: Partial<Release> = {}) => rel({ platform: platform as Release['platform'], schedule: { firstEpisodeDate: tag }, ...ueber } as Partial<Release>)
const AUSNAHME = 'synchro-schwach:synchro-erst-zum-start'
pruefe('synchro-schwach: Disc- und Kino-Termin in der Zukunft oder heute → Ausnahme', [geplant('2027-01-28', 'disc'), geplant('2027-01-26', 'kino'), geplant(HEUTE, 'disc')].every((r) => schwach([r]) === AUSNAHME))
pruefe('synchro-schwach: nach dem Starttag zählt der Titel wieder (Disc und Kino)', schwach([geplant('2026-11-15', 'disc')]) === 'synchro-schwach' && schwach([geplant('2026-11-15', 'kino')]) === 'synchro-schwach')
pruefe('synchro-schwach: ein schon begonnener Termin neben dem künftigen → offen (Disc und Stream)', schwach([geplant('2027-01-28', 'disc'), geplant('2026-01-01', 'disc')]) === 'synchro-schwach' && schwach([geplant('2027-01-28', 'disc'), geplant('2026-01-01', 'netflix')]) === 'synchro-schwach')
pruefe('synchro-schwach: ein begonnener Untertitel-Termin stört die Ausnahme nicht (omu und offen)', (['omu', 'offen'] as const).every((sprache) => schwach([geplant('2027-01-28', 'disc'), geplant('2026-01-01', 'netflix', { sprache })]) === AUSNAHME))
pruefe('synchro-schwach: ohne Termin, nur Stream-Termin, ohne Quelle oder Sprache offen → offen', [[], [geplant('2027-01-28', 'netflix')], [geplant('2027-01-28', 'disc', { sources: [] })], [geplant('2027-01-28', 'disc', { sprache: 'offen' })]].every((r) => schwach(r) === 'synchro-schwach'))
pruefe('synchro-schwach: mit Synchro am Stream oder an der Erstausgabe zählt der künftige Termin nicht', schwach([geplant('2027-01-28', 'disc')], { streams: [{ platform: 'netflix', url: 'https://n', dub: true }] as Title['streams'] }) === 'synchro-schwach' && schwach([geplant('2027-01-28', 'disc')], { deErstausgabe: erst }) === 'synchro-schwach')

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('Mängel-Regeln: alle Prüfungen bestanden')
