/**
 * Direkte Tests für Funktionen aus drei `pipeline/lib/`-Dateien, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`):
 * `tmdb-staffel0.ts` (`laengeToleranz`, `traegtSicher`, `eintragAus`), `tmdb-plakat-suche.ts` (`titelOhneTmdb`, `suchePlakat`, `plakatSuche`) und
 * `anisearch-sammeleintrag.ts` (`istStreamingAngebot`, `ladeJustwatchDeutschOhneAmazon`, `hatEigenenBeleg`).
 * Soll-Werte von Hand aus dem Code hergeleitet (nie aus dem Prüfling). Kein Netz: der TMDB-Abruf läuft über ein eingespeistes `globalThis.fetch`
 * (Fake mit festen Antworten, kein Aufruf nach außen); alle Dateien liegen in einer Wegwerf-Wurzel unter `os.tmpdir()` (`AK_ROOT`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { Staffel0Merkmale } from './lib/tmdb-staffel0.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'lib-direkt-h-'))
process.env.AK_ROOT = kulisse

const fehler: string[] = []
let pruefungen = 0
const gleich = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const { laengeToleranz, traegtSicher, eintragAus } = await import('./lib/tmdb-staffel0.ts')
const { titelOhneTmdb, suchePlakat, plakatSuche, GRUND_DATEI } = await import('./lib/tmdb-plakat-suche.ts')
const { istStreamingAngebot, ladeJustwatchDeutschOhneAmazon, hatEigenenBeleg } = await import('./lib/anisearch-sammeleintrag.ts')

// ---- tmdb-staffel0: laengeToleranz = max(2, 15 % unserer Länge)
gleich('laengeToleranz: 0 Minuten → Untergrenze 2', laengeToleranz(0), 2)
gleich('laengeToleranz: 10 Minuten (1,5) → 2', laengeToleranz(10), 2)
gleich('laengeToleranz: 13 Minuten (1,95) → 2', laengeToleranz(13), 2)
gleich('laengeToleranz: 14 Minuten → 2,1 liegt über der Untergrenze', laengeToleranz(14) > 2 && laengeToleranz(14) < 2.2, true)
gleich('laengeToleranz: 100 Minuten → 15', laengeToleranz(100), 15)
gleich('laengeToleranz: 200 Minuten → 30', laengeToleranz(200), 30)

// traegtSicher: Name, |Tage| ≤ 1, Länge innerhalb der Toleranz; ohne Länge nur am gleichen Tag
const m = (tage: number, laenge: number | null, name = true): Staffel0Merkmale => ({ tage, laenge, name })
gleich('traegtSicher: alles gleich', traegtSicher(m(0, 0), 24), true)
gleich('traegtSicher: Name fehlt, sonst alles gleich', traegtSicher(m(0, 0, false), 24), false)
gleich('traegtSicher: ein Tag danach zählt', traegtSicher(m(1, 0), 24), true)
gleich('traegtSicher: ein Tag davor zählt', traegtSicher(m(-1, 0), 24), true)
gleich('traegtSicher: zwei Tage danach zählt nicht', traegtSicher(m(2, 0), 24), false)
gleich('traegtSicher: zwei Tage davor zählt nicht', traegtSicher(m(-2, 0), 24), false)
gleich('traegtSicher: Länge 100 min, Abstand 15 (Grenze) zählt', traegtSicher(m(0, 15), 100), true)
gleich('traegtSicher: Länge 100 min, Abstand 16 (darüber) zählt nicht', traegtSicher(m(0, 16), 100), false)
gleich('traegtSicher: Länge 100 min, Abstand 14 (darunter) zählt', traegtSicher(m(0, 14), 100), true)
gleich('traegtSicher: Länge 10 min, Abstand 2 (Untergrenze) zählt', traegtSicher(m(0, 2), 10), true)
gleich('traegtSicher: Länge 10 min, Abstand 3 zählt nicht', traegtSicher(m(0, 3), 10), false)
gleich('traegtSicher: unsere Länge unbekannt, Abstand 2 zählt (Toleranz 2)', traegtSicher(m(0, 2), undefined), true)
gleich('traegtSicher: unsere Länge unbekannt, Abstand 3 zählt nicht', traegtSicher(m(0, 3), undefined), false)
gleich('traegtSicher: Länge fehlt, gleicher Tag zählt', traegtSicher(m(0, null), 24), true)
gleich('traegtSicher: Länge fehlt, ein Tag danach zählt nicht', traegtSicher(m(1, null), 24), false)
gleich('traegtSicher: Länge fehlt, ein Tag davor zählt nicht', traegtSicher(m(-1, null), 24), false)
gleich('traegtSicher: Länge fehlt und Name fehlt', traegtSicher(m(0, null, false), 24), false)
gleich('traegtSicher: Länge widerspricht trotz Name und Tag', traegtSicher(m(0, 40), 24), false)

// eintragAus: Serie → tmdbId, Folge → e, Merkmale daneben, min nur bei gesetzter Länge, inhaltAm = Tag
const treffer = { serie: 4711, e: 3, merkmale: { tage: -1, laenge: 2, name: true } }
gleich(
  'eintragAus: mit Länge trägt min',
  eintragAus({ namen: ['X'], minuten: 24 }, treffer, '2026-12-01'),
  { tmdbId: 4711, e: 3, tage: -1, laenge: 2, name: true, min: 24, inhaltAm: '2026-12-01' },
)
gleich(
  'eintragAus: ohne Länge kein min',
  eintragAus({ namen: ['X'] }, { serie: 99, e: 1, merkmale: { tage: 0, laenge: null, name: true } }, '2026-12-02'),
  { tmdbId: 99, e: 1, tage: 0, laenge: null, name: true, inhaltAm: '2026-12-02' },
)
gleich(
  'eintragAus: Länge 0 gilt als unbekannt, kein min',
  eintragAus({ namen: ['X'], minuten: 0 }, treffer, '2026-12-03'),
  { tmdbId: 4711, e: 3, tage: -1, laenge: 2, name: true, inhaltAm: '2026-12-03' },
)

// ---- anisearch-sammeleintrag: istStreamingAngebot
for (const art of ['FLATRATE', 'ADS', 'FREE']) gleich(`istStreamingAngebot: ${art} ja`, istStreamingAngebot({ art }), true)
for (const art of ['BUY', 'RENT', 'flatrate', '']) gleich(`istStreamingAngebot: "${art}" nein`, istStreamingAngebot({ art }), false)
gleich('istStreamingAngebot: ohne Art nein', istStreamingAngebot({}), false)

// hatEigenenBeleg: jede Stütze allein, jede knapp daneben
const beleg = (t: Record<string, unknown>) => hatEigenenBeleg({ streams: [], ...t } as Parameters<typeof hatEigenenBeleg>[0])
const stream = (s: Record<string, unknown>) => ({ streams: [{ platform: 'netflix', url: 'u', ...s }] })
gleich('hatEigenenBeleg: nichts', beleg({}), false)
gleich('hatEigenenBeleg: Streams fehlen ganz', beleg({ streams: undefined }), false)
gleich('hatEigenenBeleg: leere Streams', beleg({ streams: [] }), false)
gleich('hatEigenenBeleg: Stream mit Ton (dub true)', beleg(stream({ dub: true })), true)
gleich('hatEigenenBeleg: Stream dub false', beleg(stream({ dub: false })), false)
gleich('hatEigenenBeleg: erster Stream ohne, zweiter mit Ton', beleg({ streams: [{ platform: 'a', url: 'u' }, { platform: 'b', url: 'v', dub: true }] }), true)
gleich('hatEigenenBeleg: JustWatch-Urteil mit Stand', beleg(stream({ dubQuelle: 'justwatch', dubStand: '2026-12-01' })), true)
gleich('hatEigenenBeleg: JustWatch-Urteil ohne Stand', beleg(stream({ dubQuelle: 'justwatch' })), false)
gleich('hatEigenenBeleg: Stand ohne JustWatch-Quelle', beleg(stream({ dubStand: '2026-12-01' })), false)
gleich('hatEigenenBeleg: Sprecher', beleg({ hasVoices: true }), true)
gleich('hatEigenenBeleg: hasVoices false', beleg({ hasVoices: false }), false)
gleich('hatEigenenBeleg: Handlink mit Tonbereich dub true', beleg({ watchLinks: [{ dubRanges: [{ from: 1, to: 2, dub: true }] }] }), true)
gleich('hatEigenenBeleg: Handlink, erster Bereich ohne, zweiter mit', beleg({ watchLinks: [{ dubRanges: [{ from: 1, to: 2, dub: false }, { from: 3, to: 4, dub: true }] }] }), true)
gleich('hatEigenenBeleg: Handlink nur dub false', beleg({ watchLinks: [{ dubRanges: [{ from: 1, to: 2, dub: false }] }] }), false)
gleich('hatEigenenBeleg: Handlink ohne Tonbereich', beleg({ watchLinks: [{}] }), false)
gleich('hatEigenenBeleg: Disc-Erstausgabe', beleg({ deErstausgabe: { quelle: 'disc' } }), true)
gleich('hatEigenenBeleg: Erstausgabe von aniSearch', beleg({ deErstausgabe: { quelle: 'anisearch' } }), false)

// ---- anisearch-sammeleintrag: ladeJustwatchDeutschOhneAmazon (data/justwatch-audio.json der Wegwerf-Wurzel)
gleich('ladeJustwatchDeutschOhneAmazon: Datei fehlt → leer', [...ladeJustwatchDeutschOhneAmazon()], [])
const jw = (jwId: string | undefined, angebote: Array<Record<string, unknown>>, extra: Record<string, unknown> = {}) => ({ geprueftAm: '2026-12-01', jwId, angebote, ...extra })
const de = (anbieter: string, art: string, extra: Record<string, unknown> = {}) => ({ anbieter, art, audio: ['de'], ...extra })
mkdirSync(join(kulisse, 'data'), { recursive: true })
writeFileSync(
  join(kulisse, 'data/justwatch-audio.json'),
  JSON.stringify({
    '1': jw('a', [de('Disney Plus', 'FLATRATE')]),
    '2': jw('b', [de('Amazon Prime Video', 'FLATRATE')]),
    '3': jw('c', [de('Aniverse', 'FLATRATE', { url: 'https://www.amazon.de/gp/video/detail/B0X' })]),
    '4': jw('d', [de('Apple TV', 'BUY')]),
    '5': jw('e', [de('Crunchyroll', 'ADS')]),
    '6': jw('f', [de('Netflix', 'FREE')]),
    '7': jw('g', [{ anbieter: 'Netflix', art: 'FLATRATE', audio: ['ja'] }]),
    '8': jw('h', [de('Disney Plus', 'FLATRATE')]),
    '9': jw('h', [de('Disney Plus', 'FLATRATE')]),
    '10': jw('i', [de('Disney Plus', 'FLATRATE')], { ohneTreffer: true }),
    '11': jw(undefined, [de('Disney Plus', 'FLATRATE')]),
    '12': jw('k', [de('Amazon Prime Video', 'FLATRATE'), { anbieter: 'Disney Plus', art: 'FLATRATE', audio: ['ja'] }]),
    '13': jw('l', [de('Amazon Prime Video', 'FLATRATE'), de('Crunchyroll', 'FLATRATE')]),
    '14': jw('m', [de('Maxdome', 'RENT')]),
  }),
)
gleich('ladeJustwatchDeutschOhneAmazon: nur Nicht-Amazon-Streaming mit Deutsch, eindeutige Kennung', [...ladeJustwatchDeutschOhneAmazon()].sort((a, b) => a - b), [1, 5, 6, 13])

// ---- tmdb-plakat-suche
const titel = (t: Partial<Title> & { id: number }) => t as Title
const rm = (p: string) => rmSync(p, { recursive: true, force: true })
const schreibe = (wurzel: string, pfad: string, inhalt: unknown) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
}

// titelOhneTmdb: Hauptbestand + Katalog, ohne Plakat/Grund/leere Suche mit Cover/„ohne“; erst ohne Cover, dann mit
schreibe(kulisse, 'public/data/titles.json', [
  titel({ id: 1 }),
  titel({ id: 2, coverImage: 'c2' }),
  titel({ id: 3 }),
  titel({ id: 4 }),
  titel({ id: 5, coverImage: 'c5' }),
  titel({ id: 6 }),
  titel({ id: 7 }),
])
schreibe(kulisse, 'public/data/ohne-synchro.json', [titel({ id: 1 }), titel({ id: 8 }), titel({ id: 9, coverImage: 'c9' })])
const bestandA = { '3': { p: '/p3.jpg', w: 1, h: 1, l: null }, '5': null, '6': null, '9': { p: '', w: 1, h: 1, l: null } }
const gruendeA = { '4': { grund: 'kein Treffer' as const } }
gleich(
  'titelOhneTmdb: Reihenfolge ohne Cover zuerst; Plakat, Grund, leere Suche mit Cover (auch bei leerem p) und „ohne“ ausgeschlossen, Doppel einmal',
  titelOhneTmdb(bestandA, gruendeA, new Set([7])).map((t) => t.id),
  [1, 6, 8, 2],
)
gleich('titelOhneTmdb: leerer Bestand, nichts ausgeschlossen, Katalog-Doppel nur einmal', titelOhneTmdb({}, {}, new Set()).map((t) => t.id), [1, 3, 4, 6, 7, 8, 2, 5, 9])
schreibe(kulisse, 'public/data/titles.json', [])
schreibe(kulisse, 'public/data/ohne-synchro.json', [])
gleich('titelOhneTmdb: leere Quellen', titelOhneTmdb({}, {}, new Set()), [])

// Fake-Abruf: feste Antworten je Adresse, jeder Aufruf wird vermerkt
type Antwort = unknown | Error
let aufrufe: string[] = []
let antworten: (url: string) => Antwort = () => ({})
const echtesFetch = globalThis.fetch
globalThis.fetch = (async (url: string | URL | Request) => {
  const u = String(url)
  aufrufe.push(u)
  const a = antworten(u)
  if (a instanceof Error) throw a
  return new Response(JSON.stringify(a), { status: 200 })
}) as typeof fetch

const SCHLUESSEL = 'KEY123'
const tv = (id: number, name: string, jahr: string, genre: number[] = [16]) => ({ id, name, original_name: name, first_air_date: `${jahr}-04-01`, genre_ids: genre })
const TAG = /^\d{4}-\d\d-\d\d$/
/** Der Abruftag kommt aus der echten Uhr: Format prüfen, dann auf einen festen Wert setzen. */
const festerTag = <T extends { eintrag: { inhaltAm?: string } | null }>(e: T): T => {
  gleich('suchePlakat: Abruftag ist ein Datum', TAG.test(e.eintrag?.inhaltAm ?? ''), true)
  return e.eintrag ? { ...e, eintrag: { ...e.eintrag, inhaltAm: 'T' } } : e
}
const plakate = (sprache: string | null) => ({ posters: [{ file_path: '/p.jpg', width: 1000, height: 1500, iso_639_1: sprache }] })

try {
  // Serie mit Treffer und deutschem Plakat; Namensreihenfolge En, Romaji, De, Native (Doppel entfallen)
  aufrufe = []
  antworten = (u) => (u.includes('/search/tv?query=Alpha%20En') ? { results: [tv(11, 'Alpha En', '2020')] } : u.includes('/tv/11/images') ? plakate('de') : { results: [] })
  const a1 = await suchePlakat(SCHLUESSEL, titel({ id: 1, titleEn: 'Alpha En', titleRomaji: 'Alpha En', titleDe: 'Alpha De', jpYear: 2020 }))
  gleich('suchePlakat: Treffer mit deutschem Plakat', festerTag(a1), { eintrag: { p: '/p.jpg', w: 1000, h: 1500, l: 'de', inhaltAm: 'T' } })
  gleich('suchePlakat: erster Name trifft, Suche und Bilder in dieser Reihenfolge, Schlüssel in der Adresse', aufrufe, [
    `https://api.themoviedb.org/3/search/tv?query=Alpha%20En&api_key=${SCHLUESSEL}`,
    `https://api.themoviedb.org/3/tv/11/images?include_image_language=ja,null,de,en&api_key=${SCHLUESSEL}`,
  ])

  // Film: movie-Pfad; japanisches Plakat trägt nurJa
  aufrufe = []
  antworten = (u) => (u.includes('/search/movie') ? { results: [{ id: 22, title: 'Film Eins', original_title: 'Film Eins', release_date: '2019-06-01', genre_ids: [16] }] } : u.includes('/movie/22/images') ? plakate('ja') : {})
  const a2 = await suchePlakat(SCHLUESSEL, titel({ id: 2, format: 'MOVIE', titleEn: 'Film Eins', jpYear: 2019 }))
  gleich('suchePlakat: Film über /search/movie, nur japanisches Plakat → nurJa', festerTag(a2), { eintrag: { p: '/p.jpg', w: 1000, h: 1500, l: 'ja', inhaltAm: 'T', nurJa: true } })
  gleich('suchePlakat: Film fragt nie /tv', aufrufe.some((u) => u.includes('/tv')), false)

  // zweiter Name trifft, wenn der erste nichts findet; Namen mit Sonderzeichen werden kodiert
  aufrufe = []
  antworten = (u) => (u.includes('query=Zweiter%20Name%20%26%20Co') ? { results: [tv(33, 'Zweiter Name & Co', '2021')] } : u.includes('/tv/33/images') ? plakate('en') : { results: [] })
  const a3 = await suchePlakat(SCHLUESSEL, titel({ id: 3, titleEn: 'Erster Name', titleRomaji: 'Zweiter Name & Co', jpYear: 2021 }))
  gleich('suchePlakat: zweiter Name liefert den Treffer', a3.eintrag?.p, '/p.jpg')
  gleich('suchePlakat: Abfragen nacheinander mit jedem Namen', aufrufe.length, 3)

  // Treffer, aber kein Hochformat → kein Plakat mit Kandidat tv/<Kennung>
  aufrufe = []
  antworten = (u) => (u.includes('/search/tv') ? { results: [tv(44, 'Vier', '2018')] } : { posters: [{ file_path: '/q.jpg', width: 1500, height: 1000, iso_639_1: 'de' }] })
  gleich('suchePlakat: Treffer ohne Hochformat', await suchePlakat(SCHLUESSEL, titel({ id: 4, titleEn: 'Vier', jpYear: 2018 })), { eintrag: null, grund: { grund: 'kein Plakat', kandidaten: ['tv/44'] } })

  // Treffer, Bilderantwort ganz ohne posters → ebenfalls kein Plakat
  antworten = (u) => (u.includes('/search/tv') ? { results: [tv(45, 'Vier B', '2018')] } : {})
  gleich('suchePlakat: Treffer, Antwort ohne posters', await suchePlakat(SCHLUESSEL, titel({ id: 12, titleEn: 'Vier B', jpYear: 2018 })), { eintrag: null, grund: { grund: 'kein Plakat', kandidaten: ['tv/45'] } })

  // kein Treffer bei allen Namen: ein Abruf je verschiedenem Namen, Grund „kein Treffer“ ohne Kandidaten
  aufrufe = []
  antworten = () => ({ results: [tv(55, 'Ganz Anders', '2020')] })
  gleich('suchePlakat: nichts mit gleichem Namen', await suchePlakat(SCHLUESSEL, titel({ id: 5, titleEn: 'Fünf', titleRomaji: 'Fünf', titleNative: 'ファイブ', jpYear: 2020 })), { eintrag: null, grund: { grund: 'kein Treffer' } })
  gleich('suchePlakat: gleiche Namen werden nur einmal gesucht', aufrufe.length, 2)
  aufrufe = []
  antworten = () => ({})
  gleich('suchePlakat: Antwort ohne results', await suchePlakat(SCHLUESSEL, titel({ id: 6, titleEn: 'Sechs' })), { eintrag: null, grund: { grund: 'kein Treffer' } })
  aufrufe = []
  gleich('suchePlakat: Titel ganz ohne Namen sucht nichts', [(await suchePlakat(SCHLUESSEL, titel({ id: 7 }))).eintrag, aufrufe.length], [null, 0])

  // Grund-Rang: „unsicher“ (Name gleich, Genre fehlt) schlägt „kein Treffer“; „mehrere Kandidaten“ schlägt „unsicher“ und bleibt gegen spätere schwächere
  antworten = (u) => (u.includes('query=Sieben') ? { results: [tv(71, 'Sieben', '2020', [])] } : { results: [] })
  gleich('suchePlakat: unsicher bleibt gegen späteren Namen ohne Treffer', await suchePlakat(SCHLUESSEL, titel({ id: 8, titleEn: 'Sieben', titleRomaji: 'Etwas Anderes', jpYear: 2020 })), { eintrag: null, grund: { grund: 'unsicher', kandidaten: ['tv/71'] } })
  gleich('suchePlakat: unsicher schlägt früheren kein Treffer und bleibt gegen späteren', await suchePlakat(SCHLUESSEL, titel({ id: 9, titleEn: 'Etwas Anderes', titleRomaji: 'Sieben', titleDe: 'Noch Anderes', jpYear: 2020 })), { eintrag: null, grund: { grund: 'unsicher', kandidaten: ['tv/71'] } })
  antworten = (u) => (u.includes('query=Acht') ? { results: [tv(81, 'Acht', '2020', [])] } : u.includes('query=Neun') ? { results: [tv(91, 'Neun', '2020'), tv(92, 'Neun', '2020')] } : { results: [] })
  gleich('suchePlakat: mehrere Kandidaten schlägt unsicher', await suchePlakat(SCHLUESSEL, titel({ id: 10, titleEn: 'Acht', titleRomaji: 'Neun', jpYear: 2020 })), { eintrag: null, grund: { grund: 'mehrere Kandidaten', kandidaten: ['tv/91', 'tv/92'] } })
  gleich('suchePlakat: mehrere Kandidaten bleibt gegen späteren schwächeren Grund', await suchePlakat(SCHLUESSEL, titel({ id: 11, titleEn: 'Neun', titleRomaji: 'Acht', jpYear: 2020 })), { eintrag: null, grund: { grund: 'mehrere Kandidaten', kandidaten: ['tv/91', 'tv/92'] } })

  // plakatSuche: Block mit Limit; schreibt Bestand und Gründe in die Wegwerf-Wurzel
  schreibe(kulisse, 'public/data/titles.json', [
    titel({ id: 101, titleEn: 'Treffer Eins', jpYear: 2020 }),
    titel({ id: 102, titleEn: 'Leer Zwei', jpYear: 2020 }),
    titel({ id: 103, titleEn: 'Treffer Drei', jpYear: 2020 }),
    titel({ id: 104, titleEn: 'Außer Limit', jpYear: 2020 }),
  ])
  schreibe(kulisse, 'public/data/ohne-synchro.json', [])
  schreibe(kulisse, GRUND_DATEI, { '999': { grund: 'unsicher', kandidaten: ['tv/1'] } })
  aufrufe = []
  antworten = (u) =>
    u.includes('query=Treffer%20Eins') ? { results: [tv(201, 'Treffer Eins', '2020')] }
    : u.includes('query=Treffer%20Drei') ? { results: [tv(203, 'Treffer Drei', '2020')] }
    : u.includes('/images') ? plakate('de')
    : { results: [] }
  const bestand: Record<string, unknown> = {}
  const gefunden = await plakatSuche(SCHLUESSEL, bestand as never, 3, 60_000, new Set())
  gleich('plakatSuche: Rückgabe = Titel mit Plakat', gefunden, 2)
  gleich('plakatSuche: Bestand je Kennung, vierter Titel liegt über dem Limit', Object.keys(bestand).sort(), ['101', '102', '103'])
  gleich('plakatSuche: Treffer trägt Plakat, Leere trägt null', [(bestand['101'] as { p: string }).p, bestand['102'], (bestand['103'] as { p: string }).p], ['/p.jpg', null, '/p.jpg'])
  gleich('plakatSuche: Bestandsdatei geschrieben', Object.keys(JSON.parse(readFileSync(join(kulisse, 'data/tmdb-poster.json'), 'utf8'))).sort(), ['101', '102', '103'])
  gleich('plakatSuche: Grunddatei trägt alten und neuen Grund', JSON.parse(readFileSync(join(kulisse, GRUND_DATEI), 'utf8')), { '999': { grund: 'unsicher', kandidaten: ['tv/1'] }, '102': { grund: 'kein Treffer' } })

  // Frist abgelaufen → es wird nichts gesucht
  aufrufe = []
  const bestandFrist: Record<string, unknown> = {}
  gleich('plakatSuche: Frist 0 → nichts gesucht', [await plakatSuche(SCHLUESSEL, bestandFrist as never, 10, 0, new Set()), Object.keys(bestandFrist).length, aufrufe.length], [0, 0, 0])

  // Fehler: der Titel bleibt ungesucht; nach mehr als 20 Fehlern endet der Block
  schreibe(kulisse, 'public/data/titles.json', Array.from({ length: 40 }, (_, i) => titel({ id: 300 + i, titleEn: `Fehler ${i}`, jpYear: 2020 })))
  schreibe(kulisse, GRUND_DATEI, {})
  aufrufe = []
  antworten = () => new Error('Netz weg')
  const bestandFehler: Record<string, unknown> = {}
  const warnungen: unknown[][] = []
  const echteWarnung = console.warn
  console.warn = (...a: unknown[]) => void warnungen.push(a)
  const gefundenFehler = await plakatSuche(SCHLUESSEL, bestandFehler as never, 40, 60_000, new Set())
  console.warn = echteWarnung
  gleich('plakatSuche: bei Fehlern kein Fund und kein Bestandseintrag', [gefundenFehler, Object.keys(bestandFehler).length], [0, 0])
  gleich('plakatSuche: nach über 20 Fehlern endet der Block (Arbeiter prüfen vor jedem Titel: der 21. Fehler ist der letzte Abruf, nicht 40)', aufrufe.length, 21)
  gleich('plakatSuche: Fehler werden gewarnt', warnungen.length === aufrufe.length && String(warnungen[0]?.[1]).startsWith('TMDB-Plakatsuche 300: Netz weg'), true)

  // eine Kennung in der „ohne“-Menge wird übergangen
  schreibe(kulisse, 'public/data/titles.json', [titel({ id: 401, titleEn: 'Übergangen', jpYear: 2020 }), titel({ id: 402, titleEn: 'Drankommen', jpYear: 2020 })])
  schreibe(kulisse, GRUND_DATEI, {})
  aufrufe = []
  antworten = () => ({ results: [] })
  const bestandOhne: Record<string, unknown> = {}
  await plakatSuche(SCHLUESSEL, bestandOhne as never, 10, 60_000, new Set([401]))
  gleich('plakatSuche: Kennung aus der ohne-Menge bleibt ungesucht', Object.keys(bestandOhne), ['402'])
} finally {
  globalThis.fetch = echtesFetch
  rm(kulisse)
}

if (fehler.length) {
  console.error(`check-lib-direkt-h: ${fehler.length} von ${pruefungen} Prüfungen fehlgeschlagen\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log(`check-lib-direkt-h: ${pruefungen} Prüfungen grün (laengeToleranz, traegtSicher, eintragAus, titelOhneTmdb, suchePlakat, plakatSuche, istStreamingAngebot, ladeJustwatchDeutschOhneAmazon, hatEigenenBeleg).`)
