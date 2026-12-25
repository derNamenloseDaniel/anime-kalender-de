/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil AD: TMDB-Helfer und Restfunktionen):
 * `abrufTag` (tmdb-ablauf), `schreibeGeteilteFilme` (tmdb-eindeutig), `englischFehlt` (tmdb-folgen-auswahl), `genreFehlt` (tmdb-genre),
 * `holeStaffel0` (tmdb-staffel0-abruf), `schreibeStaffel0Liste` (tmdb-staffel0-liste), `ohneKennungen` (tmdb-von-hand), `loadEnv` (util),
 * `messeNeueCartoonCover` (anilist-cover-lauf) und `holeNetflixTitelseite` (netflix-tonspur-schritt).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz: `fetch` ist in diesem Prozess durch eine Attrappe ersetzt, die nur aufzeichnet und feste Antworten gibt. Alle Dateien liegen in einer
 * Wegwerf-Wurzel (`AK_ROOT`); kein `public/data` des Repos.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { Staffel0Eintrag, Staffel0Urteil } from './lib/tmdb-staffel0.ts'
import type { Staffel0Kandidat } from './lib/tmdb-staffel0-kandidaten.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-ad-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
process.env.AK_ROOT = wurzel
const echtesFetch = globalThis.fetch
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { abrufTag } = await import('./lib/tmdb-ablauf.ts')
const { schreibeGeteilteFilme } = await import('./lib/tmdb-eindeutig.ts')
const { englischFehlt } = await import('./lib/tmdb-folgen-auswahl.ts')
const { genreFehlt } = await import('./lib/tmdb-genre.ts')
const { holeStaffel0 } = await import('./lib/tmdb-staffel0-abruf.ts')
const { schreibeStaffel0Liste } = await import('./lib/tmdb-staffel0-liste.ts')
const { ohneKennungen } = await import('./lib/tmdb-von-hand.ts')
const { loadEnv } = await import('./lib/util.ts')
const { messeNeueCartoonCover } = await import('./lib/anilist-cover-lauf.ts')
const { holeNetflixTitelseite } = await import('./lib/netflix-tonspur-schritt.ts')

const pfad = (...teile: string[]): string => join(wurzel, ...teile)
const lies = (...teile: string[]): string => readFileSync(pfad(...teile), 'utf8')
const liesJson = (...teile: string[]): unknown => JSON.parse(lies(...teile))
/** Text der einen Markdown-Liste unter `daniel-zum-abarbeiten/listen` der Wegwerf-Wurzel (die Datei ist die einzige dort; ihr Name steht hier bewusst nicht). */
const listenText = (): string => {
  const ordner = pfad('daniel-zum-abarbeiten', 'listen')
  const dateien = readdirSync(ordner)
  pruefe('Listenordner: genau eine .md-Datei', dateien.length === 1 && dateien[0]!.endsWith('.md'), dateien)
  const md = dateien.find((d) => d.endsWith('.md'))
  return md ? readFileSync(join(ordner, md), 'utf8') : ''
}
const schreibe = (text: string, ...teile: string[]): void => {
  mkdirSync(pfad(...teile.slice(0, -1)), { recursive: true })
  writeFileSync(pfad(...teile), text, 'utf8')
}

// ---------- tmdb-ablauf: abrufTag ----------
function pruefeAbrufTag(): void {
  gleich('abrufTag: Tag ohne Uhrzeit', abrufTag(new Date('2026-12-08T10:30:00Z')), '2026-12-08')
  gleich('abrufTag: letzte Sekunde des Tages bleibt am selben Tag (UTC)', abrufTag(new Date('2026-12-08T23:59:59Z')), '2026-12-08')
  gleich('abrufTag: Mitternacht UTC gehört schon zum nächsten Tag', abrufTag(new Date('2026-12-09T00:00:00Z')), '2026-12-09')
  gleich('abrufTag: Monatswechsel', abrufTag(new Date('2026-01-31T23:00:00Z')), '2026-01-31')
  gleich('abrufTag: einstellige Monate und Tage mit führender Null', abrufTag(new Date('2027-03-05T04:00:00Z')), '2027-03-05')
}

// ---------- tmdb-eindeutig: schreibeGeteilteFilme ----------
function pruefeSchreibeGeteilteFilme(): void {
  const datei = ['data', 'cache', 'tmdb-geteilte-filme.json']
  schreibeGeteilteFilme(new Set(['tv/5', 'movie/212161', 'movie/100']))
  gleich('schreibeGeteilteFilme: sortiert (Zeichenfolge) als JSON-Liste', lies(...datei), '["movie/100","movie/212161","tv/5"]')
  schreibeGeteilteFilme(new Set(['movie/7']))
  gleich('schreibeGeteilteFilme: zweiter Aufruf ersetzt die Datei', lies(...datei), '["movie/7"]')
  schreibeGeteilteFilme(new Set())
  gleich('schreibeGeteilteFilme: leere Menge schreibt eine leere Liste', lies(...datei), '[]')
}

// ---------- tmdb-folgen-auswahl: englischFehlt ----------
type FolgeKurz = { s: number; e: number; titel: string | null; en?: string | null; datum: string | null }
const kurz = (s: number, en?: string | null): FolgeKurz => ({ s, e: 1, titel: 'T', ...(en === undefined ? {} : { en }), datum: null })
function pruefeEnglischFehlt(): void {
  gleich('englischFehlt: ohne Bestand', englischFehlt(undefined), false)
  gleich('englischFehlt: Bestand ohne Folgen', englischFehlt({ geholtAm: '2026-12-01', folgen: [] }), false)
  gleich('englischFehlt: alle Staffelfolgen tragen den englischen Titel', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(1, 'One'), kurz(2, 'Two')] }), false)
  gleich('englischFehlt: eine Staffelfolge ohne en unter vielen', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(1, 'One'), kurz(2)] }), true)
  gleich('englischFehlt: einzige Folge ohne en', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(1)] }), true)
  gleich('englischFehlt: en = null gilt als gelesen (TMDB hatte keinen)', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(1, null)] }), false)
  gleich('englischFehlt: Staffel 0 (Specials) ohne en zählt nicht', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(0)] }), false)
  gleich('englischFehlt: Staffel 1 ist die Grenze, Staffel 0 daneben stört nicht', englischFehlt({ geholtAm: '2026-12-01', folgen: [kurz(0), kurz(1)] }), true)
}

// ---------- tmdb-genre: genreFehlt ----------
function pruefeGenreFehlt(): void {
  gleich('genreFehlt: Zuordnung ohne gelesenes Genre', genreFehlt({ tmdbId: 5, kind: 'tv' }), true)
  gleich('genreFehlt: Zuordnung mit Genre-Liste', genreFehlt({ tmdbId: 5, genreIds: [16, 35] }), false)
  gleich('genreFehlt: leere Genre-Liste heißt gelesen, TMDB nannte keins', genreFehlt({ tmdbId: 5, genreIds: [] }), false)
  gleich('genreFehlt: ohne Zuordnung gibt es nichts nachzuholen', genreFehlt({ genreIds: [16] }), false)
  gleich('genreFehlt: weder Zuordnung noch Genre', genreFehlt({}), false)
  gleich('genreFehlt: Kennung 0 ist keine Zuordnung', genreFehlt({ tmdbId: 0 }), false)
}

// ---------- tmdb-staffel0-liste: schreibeStaffel0Liste ----------
function pruefeSchreibeStaffel0Liste(): void {
  const kand = (id: number, namen: (string | undefined)[], start: string): Staffel0Kandidat => ({ id, serien: [900], titel: { start, namen } })
  const kandidaten = [kand(601, [undefined, 'Ein|Name  Zwei'], '2025-02-01'), kand(602, ['Kein Treffer'], '2025-02-02'), kand(603, [], '2025-03-01'), kand(604, ['Sicher'], '2025-04-01')]
  const treffer = (serie: number, e: number, tage: number, laenge: number | null, name: boolean) => ({ serie, e, merkmale: { tage, laenge, name } })
  const offen = new Map<number, Staffel0Urteil>([
    [601, { stufe: 'unsicher', grund: 'Name gleich | Datum', treffer: treffer(900, 2, 2, null, true) }],
    [602, { stufe: 'kein', grund: 'keine Staffel 0 bei TMDB' }],
    [603, { stufe: 'unsicher', grund: 'Datum nah', treffer: treffer(901, 5, -1, 3, false) }],
    [604, { stufe: 'sicher', grund: 'Datum, Name und Länge gleich', treffer: treffer(900, 4, 0, 0, true) }],
  ])
  const eintraege = { '1': { tmdbId: 900, e: 1 }, '2': { tmdbId: 900, e: 2 } } as unknown as Record<string, Staffel0Eintrag>
  /* Die Liste verlinkt die eigene Kennung (einmal je Prozess gelesen); danach ist die Datei wieder weg. */
  schreibe(JSON.stringify({ titel: [[6601, 601, 0], [6603, 603, 0], [6503, 503, 0]] }), 'data', 'kennungen.json')
  schreibeStaffel0Liste(kandidaten, offen, new Set(['77']), eintraege)
  rmSync(pfad('data', 'kennungen.json'))
  const soll = [
    '# TMDB-Staffel 0: unsichere Treffer',
    '',
    'Erzeugt von `pipeline/lib/tmdb-staffel0-abruf.ts` (im Plakat-Lauf). 2 Titel sind zugeordnet (`data/tmdb-staffel0.json`), 2 unsicher (diese Liste), 1 ohne Zuordnung, weil zwei Titel dieselbe Folge träfen.',
    'Sicher heißt: Datum höchstens ±1 Tag, Name der Folge gleich (englisch oder japanisch), Länge gleich, einziger Treffer. Die Spalte „Tage“ ist TMDB minus unser japanischer Start.',
    '',
    '| Titel | Start | TMDB | Werte | Grund |',
    '|---|---|---|---|---|',
    '| [Ein/Name Zwei](https://anime-kalender.de/#/woche?t=6601) | 2025-02-01 | [tv/900/season/0](https://www.themoviedb.org/tv/900/season/0) Folge 2 | +2 Tage, Länge –, Name gleich | Name gleich / Datum |',
    '| [603](https://anime-kalender.de/#/woche?t=6603) | 2025-03-01 | [tv/901/season/0](https://www.themoviedb.org/tv/901/season/0) Folge 5 | -1 Tage, Länge ±3 min, Name anders | Datum nah |',
    '',
  ].join('\n')
  gleich('schreibeStaffel0Liste: Datei = Kopf, Zählzeile und nur die unsicheren Zeilen (nicht kein, nicht sicher)', listenText(), soll)
  schreibeStaffel0Liste([], new Map(), new Set(), {})
  const leer = listenText()
  pruefe('schreibeStaffel0Liste: zweiter Aufruf ersetzt die Datei (kein Anhängen)', !leer.includes('Ein/Name Zwei') && leer.includes('0 Titel sind zugeordnet'), leer)
  pruefe('schreibeStaffel0Liste: ohne Treffer endet die Liste nach der Tabellenkopfzeile', leer.endsWith('|---|---|---|---|---|\n'), leer)
}

// ---------- tmdb-von-hand: ohneKennungen ----------
function pruefeOhneKennungen(): void {
  gleich('ohneKennungen: ohne Handdatei leer', [...ohneKennungen()], [])
  schreibe(
    [
      '- anilistId: 13',
      '  ohne: true',
      '- anilistId: 12',
      '  tmdbId: 500',
      '  kind: tv',
      '- anilistId: 11',
      '  ohne: true',
      '- anilistId: 14',
      '  ohne: false',
      '- ohne: true',
      '- anilistId: 11',
      '  ohne: true',
      '- anilistId: 0',
      '  ohne: true',
      '',
    ].join('\n'),
    'data',
    'tmdb-von-hand.yaml',
  )
  const menge = ohneKennungen()
  pruefe('ohneKennungen: liefert eine Menge', menge instanceof Set, typeof menge)
  gleich('ohneKennungen: nur Zeilen mit ohne: true und Kennung, doppelte einmal', [...menge].sort((a, b) => a - b), [11, 13])
  schreibe('[]\n', 'data', 'tmdb-von-hand.yaml')
  gleich('ohneKennungen: leere Handliste', [...ohneKennungen()], [])
  schreibe('', 'data', 'tmdb-von-hand.yaml')
  gleich('ohneKennungen: leere Datei (yaml null)', [...ohneKennungen()], [])
}

// ---------- util: loadEnv ----------
function pruefeLoadEnv(): void {
  const namen = ['NEU', 'BEREITS', 'LEERVOR', 'ANF', 'EINF', 'ZAHL9', 'LEERWERT', 'CRLF', 'KLEIN', 'EINGERUECKT']
  const env = (n: string): string | undefined => process.env[`AK_TEST_AD_${n}`]
  try {
    for (const n of namen) delete process.env[`AK_TEST_AD_${n}`]
    process.env.AK_TEST_AD_BEREITS = 'gesetzt'
    process.env.AK_TEST_AD_LEERVOR = ''
    loadEnv()
    gleich('loadEnv: ohne .env nichts gesetzt', env('NEU'), undefined)
    gleich('loadEnv: ohne .env bleibt Gesetztes', env('BEREITS'), 'gesetzt')
    schreibe(
      [
        '# Kommentar',
        'AK_TEST_AD_NEU=wert1',
        'AK_TEST_AD_BEREITS=aus-datei',
        'AK_TEST_AD_LEERVOR=aus-datei',
        'AK_TEST_AD_ANF = "mit Anfuehrung"',
        "AK_TEST_AD_EINF='einfach'",
        'AK_TEST_AD_ZAHL9=neun',
        'AK_TEST_AD_LEERWERT=',
        'ak_test_ad_klein=nein',
        '  AK_TEST_AD_EINGERUECKT=drin',
        'AK_TEST_AD_CRLF=crlf\r',
        '',
      ].join('\n'),
      '.env',
    )
    loadEnv()
    gleich('loadEnv: neue Variable gesetzt', env('NEU'), 'wert1')
    gleich('loadEnv: bereits gesetzte Umgebung gewinnt', env('BEREITS'), 'gesetzt')
    gleich('loadEnv: leer gesetzte Variable gilt als ungesetzt und wird gefüllt', env('LEERVOR'), 'aus-datei')
    gleich('loadEnv: doppelte Anführungszeichen und Leerraum um = fallen weg', env('ANF'), 'mit Anfuehrung')
    gleich('loadEnv: einfache Anführungszeichen fallen weg', env('EINF'), 'einfach')
    gleich('loadEnv: Ziffern im Namen erlaubt', env('ZAHL9'), 'neun')
    gleich('loadEnv: leerer Wert wird leer gesetzt', env('LEERWERT'), '')
    gleich('loadEnv: eingerückte Zeile gilt', env('EINGERUECKT'), 'drin')
    gleich('loadEnv: Windows-Zeilenende (CRLF) bleibt nicht am Wert hängen', env('CRLF'), 'crlf')
    gleich('loadEnv: Kleinbuchstaben im Namen: Zeile ignoriert', process.env.ak_test_ad_klein === undefined && env('KLEIN') === undefined, true)
    gleich('loadEnv: Kommentarzeile setzt nichts', Object.keys(process.env).some((k) => k.startsWith('#')), false)
  } finally {
    for (const n of namen) delete process.env[`AK_TEST_AD_${n}`]
    delete process.env.ak_test_ad_klein
    rmSync(pfad('.env'), { force: true })
  }
}

// ---------- anilist-cover-lauf: messeNeueCartoonCover ----------
const W342 = 'https://image.tmdb.org/t/p/w342'
const png = (breite: number, hoehe: number): Buffer => {
  const b = Buffer.alloc(33)
  b[0] = 0x89
  b[1] = 0x50
  b.writeUInt32BE(breite, 16)
  b.writeUInt32BE(hoehe, 20)
  return b
}
const antwort = (status: number, koerper: Buffer | string = ''): Response => new Response(typeof koerper === 'string' ? koerper : new Uint8Array(koerper), { status })
async function pruefeCartoonCover(): Promise<void> {
  const abrufe: string[] = []
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url)
    abrufe.push(u)
    if (u.endsWith('/neu1.jpg')) return antwort(200, png(342, 513))
    if (u.endsWith('/neu2.jpg')) return antwort(200, png(342, 480))
    if (u.endsWith('/weg404.jpg')) return antwort(404)
    if (u.endsWith('/kaputt.jpg')) return antwort(200, 'kein Bild')
    throw new Error('Netz weg')
  }) as typeof fetch
  const titel = [
    { coverImage: `${W342}/neu1.jpg` },
    { coverImage: `${W342}/neu1.jpg` },
    { coverImage: `${W342}/weg404.jpg` },
    { coverImage: `${W342}/kaputt.jpg` },
    { coverImage: `${W342}/netzfehler.jpg` },
    { coverImage: `${W342}/neu2.jpg` },
    { coverImage: `${W342}/bekannt.jpg` },
    { coverImage: 'https://image.tmdb.org/t/p/original/orig.jpg' },
    {},
  ] as unknown as Title[]
  const bestand: Record<string, readonly [number, number, number]> = { '/bekannt.jpg': [342, 500, 1000] }
  const n = await messeNeueCartoonCover(titel, bestand)
  gleich('messeNeueCartoonCover: Zahl der gemessenen Cover (404, kein Bild und Netzfehler zählen nicht)', n, 2)
  gleich(
    'messeNeueCartoonCover: abgerufen wird je ungemessenem w342-Pfad einmal, in Reihenfolge; Bekanntes, Originalgröße und Titel ohne Cover nicht',
    abrufe,
    [`${W342}/neu1.jpg`, `${W342}/weg404.jpg`, `${W342}/kaputt.jpg`, `${W342}/netzfehler.jpg`, `${W342}/neu2.jpg`],
  )
  gleich('messeNeueCartoonCover: Bestand trägt Breite, Höhe, Bytes der Neuen und lässt Altes unverändert', bestand, {
    '/bekannt.jpg': [342, 500, 1000],
    '/neu1.jpg': [342, 513, 33],
    '/neu2.jpg': [342, 480, 33],
  })
  abrufe.length = 0
  const frisch: Record<string, readonly [number, number, number]> = {}
  const eins = await messeNeueCartoonCover(titel, frisch, 1)
  gleich('messeNeueCartoonCover: limit 1 misst höchstens einen', eins, 1)
  gleich('messeNeueCartoonCover: limit 1 ruft nur den ersten ab', abrufe, [`${W342}/neu1.jpg`])
  gleich('messeNeueCartoonCover: limit 1 trägt nur den ersten ein', frisch, { '/neu1.jpg': [342, 513, 33] })
  abrufe.length = 0
  const nichts = await messeNeueCartoonCover(titel, frisch, 0)
  gleich('messeNeueCartoonCover: limit 0 misst nichts und ruft nichts ab', [nichts, abrufe], [0, []])
  const leer = await messeNeueCartoonCover([], {})
  gleich('messeNeueCartoonCover: keine Titel, nichts zu messen', leer, 0)
}

// ---------- netflix-tonspur-schritt: holeNetflixTitelseite ----------
async function pruefeNetflixTitelseite(): Promise<void> {
  const aufrufe: { url: string; init: RequestInit | undefined }[] = []
  let status = 200
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    aufrufe.push({ url: String(url), init })
    return antwort(status, status === 200 ? '<html>Deutsch</html>' : 'Fehlerseite')
  }) as typeof fetch
  const ok = await holeNetflixTitelseite('https://www.netflix.com/title/81234567')
  gleich('holeNetflixTitelseite: 200 liefert Status und Text', ok, { status: 200, text: '<html>Deutsch</html>' })
  gleich('holeNetflixTitelseite: Abruf geht an die deutsche Titelseite der Kennung', aufrufe[0]?.url, 'https://www.netflix.com/de/title/81234567')
  gleich('holeNetflixTitelseite: Weiterleitungen folgt nur abrufeErlaubt, Schritt für Schritt', aufrufe[0]?.init?.redirect, 'manual')
  const kopf = (aufrufe[0]?.init?.headers ?? {}) as Record<string, string>
  gleich('holeNetflixTitelseite: Sprachkopf deutsch', kopf['Accept-Language'], 'de-DE,de;q=0.9')
  pruefe('holeNetflixTitelseite: ehrliche Kennung des Projekts im User-Agent', String(kopf['User-Agent']).startsWith('anime-kalender.de/1.0 (+https://anime-kalender.de;'), kopf)
  pruefe('holeNetflixTitelseite: Abbruchfrist gesetzt', aufrufe[0]?.init?.signal instanceof AbortSignal)
  await holeNetflixTitelseite('https://www.netflix.com/de-en/title/70000001?trackId=1')
  gleich('holeNetflixTitelseite: Kennung aus Adresse mit Länderpfad und Parametern', aufrufe[1]?.url, 'https://www.netflix.com/de/title/70000001')
  status = 403
  gleich('holeNetflixTitelseite: 403 ohne Text', await holeNetflixTitelseite('https://www.netflix.com/title/81234567'), { status: 403, text: '' })
  status = 404
  gleich('holeNetflixTitelseite: 404 ohne Text', await holeNetflixTitelseite('https://www.netflix.com/title/81234567'), { status: 404, text: '' })
  status = 429
  gleich('holeNetflixTitelseite: 429 ohne Text', await holeNetflixTitelseite('https://www.netflix.com/title/81234567'), { status: 429, text: '' })
  status = 200
  gleich('holeNetflixTitelseite: Zahl der Abrufe je Aufruf genau einer', aufrufe.length, 5)
}

// ---------- tmdb-staffel0-abruf: holeStaffel0 ----------
const STAFFEL0 = ['data', 'tmdb-staffel0.json']
const BANNER = ['data', 'tmdb-banner.json']
const TAG = /^\d{4}-\d{2}-\d{2}$/
async function pruefeStaffel0OhneKandidaten(): Promise<void> {
  const abrufe: string[] = []
  globalThis.fetch = (async (url: string | URL | Request) => {
    abrufe.push(String(url))
    return antwort(404)
  }) as typeof fetch
  schreibe(JSON.stringify({ '77': { tmdbId: 900, e: 1, tage: 0, laenge: 0, name: true, inhaltAm: '2026-12-01', pp: '/alt.jpg', sp: '/alt-sp.jpg' } }), ...STAFFEL0)
  schreibe(JSON.stringify({ '77': { p: '/alt-sp.jpg', w: 1920, h: 1080 }, '88': { p: '/fremd-sp.jpg', w: 1920, h: 1080 } }), ...BANNER)
  const poster = { '77': { p: '/alt.jpg', w: 1000, h: 1500, l: 'de' }, '88': { p: '/fremd.jpg', w: 1000, h: 1500, l: 'en' } } as Parameters<typeof holeStaffel0>[1]
  const n = await holeStaffel0('ak-test', poster)
  gleich('holeStaffel0: ohne Kandidaten kein gesetztes Plakat', n, 0)
  gleich('holeStaffel0: ohne Kandidaten kein Abruf', abrufe, [])
  gleich('holeStaffel0: Eintrag ohne Kandidat fällt aus dem Bestand', liesJson(...STAFFEL0), {})
  gleich('holeStaffel0: sein Plakat fällt weg, ein fremdes bleibt', Object.keys(poster), ['88'])
  gleich('holeStaffel0: sein Hintergrund fällt weg, ein fremder bleibt', Object.keys(liesJson(...BANNER) as object), ['88'])
  const liste = listenText()
  pruefe('holeStaffel0: Liste geschrieben, nichts zugeordnet, nichts unsicher', liste.includes('0 Titel sind zugeordnet') && liste.includes(', 0 unsicher (diese Liste), 0 ohne Zuordnung'), liste)
}

const BILDER = 'include_image_language=ja,null,de,en&api_key=ak-test'
const seite = (q: string): string => `https://api.themoviedb.org/3/tv/900/season/0${q}`

/** Setzt die fetch-Attrappe der Staffel 0 von Serie 900 (drei Folgen plus eine mit eigener Cover-Kopie) und zeichnet die Adressen auf. */
function staffel0Attrappe(abrufe: string[]): void {
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url)
    abrufe.push(u)
    const json = (o: unknown): Response => antwort(200, JSON.stringify(o))
    if (u === seite('?language=en-US&api_key=ak-test')) {
      return json({
        episodes: [
          { episode_number: 3, name: 'Special Tale Of Light', air_date: '2025-01-01', runtime: 24 },
          { episode_number: 4, name: 'Another Special Piece', air_date: '2025-06-01', runtime: 20 },
          { episode_number: 5, name: 'Third Odd Special', air_date: '2025-09-04', runtime: 22 },
          { episode_number: 6, name: 'Fourth Copy Special', air_date: '2025-10-01', runtime: 18 },
        ],
      })
    }
    if (u === seite('?language=ja-JP&api_key=ak-test')) return json({ episodes: [{ episode_number: 3, name: 'ヒカリ' }] })
    if (u === seite(`/images?${BILDER}`)) return json({ posters: [{ file_path: '/pl.jpg', width: 1000, height: 1500, iso_639_1: 'de' }] })
    if (u === seite(`/episode/3/images?${BILDER}`)) return json({ stills: [{ file_path: '/st3.jpg', width: 1920, height: 1080, iso_639_1: null }] })
    if (u === seite(`/episode/4/images?${BILDER}`)) return json({ stills: [{ file_path: '/st4.jpg', width: 2560, height: 1440, iso_639_1: null }] })
    if (u === seite(`/episode/6/images?${BILDER}`)) return json({ stills: [{ file_path: '/st6.jpg', width: 1920, height: 1080, iso_639_1: null }] })
    return antwort(404)
  }) as typeof fetch
}

/** Schreibt Titel, Reihe, Zuordnung und eigene Cover-Kopie der Staffel-0-Kulisse in die Wegwerf-Wurzel. */
function schreibeStaffel0Welt(): void {
  const titel = [
    { id: 501, format: 'OVA', runtimeMin: 24, titleEn: 'Special Tale Of Light' },
    { id: 502, format: 'OVA', runtimeMin: 20, titleEn: 'Another Special Piece' },
    { id: 503, format: 'OVA', runtimeMin: 22, titleEn: 'Third Odd Special' },
    { id: 10000504, format: 'OVA', runtimeMin: 18, titleEn: 'Fourth Copy Special' },
  ]
  schreibe(JSON.stringify(titel), 'public', 'data', 'titles.json')
  const reihe = [
    { id: 500, jpStart: '2024-01-01', episodes: 12 },
    { id: 501, jpStart: '2025-01-01', episodes: 1 },
    { id: 502, jpStart: '2025-06-01', episodes: 1 },
    { id: 503, jpStart: '2025-09-01', episodes: 1 },
    { id: 10000504, jpStart: '2025-10-01', episodes: 1 },
  ]
  schreibe(JSON.stringify({ '1': reihe }), 'public', 'data', 'franchises.json')
  schreibe(JSON.stringify({ '500': { tmdbId: 900, kind: 'tv' } }), 'data', 'tmdb-titles.json')
  schreibe('{}', ...STAFFEL0)
  schreibe('{}', ...BANNER)
  // Der aniSearch-Titel 10000504 hat eine eigene Kopie seines Covers (Schlüssel 504 = Kennung minus 10.000.000): kein Staffel-0-Plakat.
  schreibe(JSON.stringify({ '504': { datei: 'k.jpg' } }), 'data', 'cover-eigen.json')
}

async function pruefeStaffel0MitTreffer(): Promise<void> {
  const abrufe: string[] = []
  const bilder = BILDER
  staffel0Attrappe(abrufe)
  schreibeStaffel0Welt()
  const poster = { '502': { p: '/fremd.jpg', w: 1000, h: 1500, l: 'en' } } as Parameters<typeof holeStaffel0>[1]
  const n = await holeStaffel0('ak-test', poster)
  gleich('holeStaffel0: drei sicher zugeordnete Titel, aber nur einer bekommt ein Plakat (502 hat schon ein fremdes, 10000504 eine eigene Cover-Kopie)', n, 1)
  gleich(
    'holeStaffel0: Abrufe in Reihenfolge, Plakat je Serie einmal, Standbild je Folge, Schlüssel nur in der Adresse; der unsichere 503 holt keine Bilder',
    abrufe,
    [
      seite('?language=en-US&api_key=ak-test'),
      seite('?language=ja-JP&api_key=ak-test'),
      seite(`/images?${bilder}`),
      seite(`/episode/3/images?${bilder}`),
      seite(`/episode/4/images?${bilder}`),
      seite(`/episode/6/images?${bilder}`),
    ],
  )
  const bestand = liesJson(...STAFFEL0) as Record<string, Record<string, unknown>>
  gleich('holeStaffel0: Bestand hat genau 501, 502 und 10000504, nicht den unsicheren 503', Object.keys(bestand), ['501', '502', '10000504'])
  const e = bestand['501']!
  gleich('holeStaffel0: Eintrag 501 Serie, Folge, Merkmale', [e.tmdbId, e.e, e.tage, e.laenge, e.name, e.min], [900, 3, 0, 0, true, 24])
  gleich('holeStaffel0: Eintrag 501 merkt die Bildpfade', [e.pp, e.sp], ['/pl.jpg', '/st3.jpg'])
  pruefe('holeStaffel0: Eintrag trägt den Tag der Prüfung', TAG.test(String(e.inhaltAm)), e.inhaltAm)
  const e2 = bestand['502']!
  gleich('holeStaffel0: Eintrag 502 Folge 4, Hintergrund gemerkt, kein Plakatpfad (fremdes bleibt)', [e2.tmdbId, e2.e, e2.pp, e2.sp], [900, 4, undefined, '/st4.jpg'])
  const p = poster['501']
  gleich('holeStaffel0: Plakat des Titels 501', [p?.p, p?.w, p?.h, p?.l], ['/pl.jpg', 1000, 1500, 'de'])
  gleich('holeStaffel0: fremdes Plakat von 502 bleibt', poster['502']?.p, '/fremd.jpg')
  gleich('holeStaffel0: kein Plakat für den unsicheren 503', poster['503'], undefined)
  gleich('holeStaffel0: Titel mit eigener Cover-Kopie: kein Plakat, kein Plakatpfad, Hintergrund gesetzt', [poster['10000504'], bestand['10000504']?.pp, bestand['10000504']?.sp], [undefined, undefined, '/st6.jpg'])
  const banner = liesJson(...BANNER) as Record<string, { p: string; w: number; h: number; inhaltAm: string }>
  gleich('holeStaffel0: Hintergründe 501, 502 und 10000504', Object.entries(banner).map(([k, b]) => [k, b.p, b.w, b.h]), [['501', '/st3.jpg', 1920, 1080], ['502', '/st4.jpg', 2560, 1440], ['10000504', '/st6.jpg', 1920, 1080]])
  pruefe('holeStaffel0: Hintergrund trägt den Tag des Abrufs', TAG.test(String(banner['501']?.inhaltAm)), banner['501']?.inhaltAm)
  const liste = listenText()
  pruefe('holeStaffel0: Liste zählt 3 zugeordnet, 1 unsicher', liste.includes(' 3 Titel sind zugeordnet') && liste.includes(', 1 unsicher (diese Liste), 0 ohne Zuordnung'), liste)
  pruefe(
    'holeStaffel0: Liste führt 503 mit Treffer Folge 5',
    liste.includes('| [Third Odd Special](https://anime-kalender.de/#/woche?t=6503) | 2025-09-01 | [tv/900/season/0](https://www.themoviedb.org/tv/900/season/0) Folge 5 | +3 Tage, Länge ±0 min, Name gleich |'),
    liste,
  )
  // Zweiter Lauf am selben Tag: die Einträge sind frisch; nur der eintraglose 503 wird erneut geprüft (Serie gelesen, keine Bilder).
  abrufe.length = 0
  const nochmal = await holeStaffel0('ak-test', poster)
  gleich('holeStaffel0: frische Einträge setzen nichts neu', nochmal, 0)
  gleich('holeStaffel0: nur der eintraglose 503 wird erneut geprüft (Serie en und ja), keine Bilder', abrufe, [seite('?language=en-US&api_key=ak-test'), seite('?language=ja-JP&api_key=ak-test')])
  gleich('holeStaffel0: frische Einträge bleiben im Bestand', Object.keys(liesJson(...STAFFEL0) as object), ['501', '502', '10000504'])
}

try {
  pruefeAbrufTag()
  pruefeSchreibeGeteilteFilme()
  pruefeEnglischFehlt()
  pruefeGenreFehlt()
  pruefeSchreibeStaffel0Liste()
  pruefeOhneKennungen()
  pruefeLoadEnv()
  await pruefeCartoonCover()
  await pruefeNetflixTitelseite()
  await pruefeStaffel0OhneKandidaten()
  await pruefeStaffel0MitTreffer()
} finally {
  globalThis.fetch = echtesFetch
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-ad: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-ad: alle Prüfungen bestanden')
