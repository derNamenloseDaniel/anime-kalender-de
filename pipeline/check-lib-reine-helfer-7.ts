/**
 * Direkte Tests für sechs bisher unberührte Exporte aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib; Teil 7 nach PR 6090):
 * `anisearchToken`, `anisearchKopf`, `sucheMulti`, `findeHelferZugriffe`, `ladeKanalJa`, `holeAnilistMerkmale`.
 * Kein Netz: `fetch` ist eine Attrappe, `setTimeout` läuft sofort und merkt sich die Wartezeit, die Uhr steht fest (`tools/feste-uhr.ts`),
 * Dateien liegen nur in einem Wegwerf-Ordner unter `os.tmpdir()`. Soll-Werte sind von Hand aus dem Code hergeleitet, nie aus dem Prüfling.
 * Nicht geprüft: der Zweig von `anisearchToken` ohne `ANISEARCH_TOKEN` (er liest eine feste Geheimnisdatei außerhalb des Repos; ihr Inhalt wäre
 * je Rechner ein anderer).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { festeUhr } from '../tools/feste-uhr.ts'
import { anisearchKopf, anisearchToken } from './lib/anisearch-api.ts'
import { holeAnilistMerkmale } from './lib/anilist-merkmale.ts'
import { ladeKanalJa } from './lib/kanal-nachmessung-laden.ts'
import { findeHelferZugriffe } from './lib/sammler-lesezugriffe-helfer.ts'
import { sucheMulti } from './lib/tmdb-katalog-abruf.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const kulisse = mkdtempSync(join(tmpdir(), 'lib-reine-helfer-7-'))
const echteUhrZurueck = festeUhr('2026-12-05T12:00:00.000Z')
// Diese Prüfung vergleicht die Länge der Pausen: ohne die Kürzung von check:logic (tools/lauf-tempo.mjs).
delete process.env.AK_PAUSE_HOECHSTENS_MS
const echtesSetTimeout = globalThis.setTimeout
const echtesFetch = globalThis.fetch
const echtesWarn = console.warn
let schlaf: number[] = []
globalThis.setTimeout = ((fn: () => void, ms?: number) => {
  schlaf.push(ms ?? 0)
  return echtesSetTimeout(fn, 0)
}) as typeof setTimeout
console.warn = () => {}

type Antwort = { status?: number; retryAfter?: string; json?: unknown }
let anfragen: { url: string; methode?: string; body?: string }[] = []
/** Attrappe: liefert die Antworten der Reihe nach; die letzte gilt für jede weitere Anfrage. */
function attrappe(antworten: Antwort[]): void {
  anfragen = []
  schlaf = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const a = antworten[Math.min(anfragen.length, antworten.length - 1)]!
    anfragen.push({ url: String(url), methode: init?.method, body: init?.body as string | undefined })
    return new Response(JSON.stringify(a.json ?? {}), { status: a.status ?? 200, headers: a.retryAfter ? { 'retry-after': a.retryAfter } : {} })
  }) as typeof fetch
}

/** anisearchToken: die Umgebungsvariable gewinnt, bevor eine Datei gelesen wird. */
function pruefeToken(): void {
  const altToken = process.env.ANISEARCH_TOKEN
  process.env.ANISEARCH_TOKEN = 'Testtoken-aus-der-Umgebung'
  gleich('anisearchToken: Umgebungsvariable wird geliefert', anisearchToken(), 'Testtoken-aus-der-Umgebung')
  process.env.ANISEARCH_TOKEN = 'zweiter'
  gleich('anisearchToken: anderer Wert, anderes Ergebnis', anisearchToken(), 'zweiter')
  if (altToken === undefined) delete process.env.ANISEARCH_TOKEN
  else process.env.ANISEARCH_TOKEN = altToken

}

/** anisearchKopf: Browser-Kennung immer, Bearer nur mit Token. */
function pruefeKopf(): void {
  const ohne = anisearchKopf(undefined)
  gleich('anisearchKopf: ohne Token nur Kennung und accept', Object.keys(ohne).sort(), ['accept', 'user-agent'])
  pruefe('anisearchKopf: ohne Token kein authorization', !('authorization' in ohne))
  pruefe('anisearchKopf: leeres Token zählt als keines', !('authorization' in anisearchKopf('')))
  const mit = anisearchKopf('abc123')
  gleich('anisearchKopf: mit Token drei Felder', Object.keys(mit).sort(), ['accept', 'authorization', 'user-agent'])
  gleich('anisearchKopf: Bearer mit Token', mit.authorization, 'Bearer abc123')
  gleich('anisearchKopf: accept json', mit.accept, 'application/json')
  pruefe('anisearchKopf: user-agent ist eine Browser-Kennung (sonst 423)', mit['user-agent']!.startsWith('Mozilla/5.0 ') && mit['user-agent']!.includes('Chrome/'))
  gleich('anisearchKopf: Kennung gleich mit und ohne Token', mit['user-agent'], ohne['user-agent'])

}

/** sucheMulti: Filter auf Film und Serie, Kürzung, 429-Wartezeiten, Fehler. */
async function pruefeSucheMulti(): Promise<void> {
  attrappe([
    {
      json: {
        results: [
          { media_type: 'movie', id: 1, title: 'Film Eins', original_title: 'Eiga Ichi', release_date: '2020-05-01', genre_ids: [16, 28], original_language: 'ja' },
          { media_type: 'tv', id: 2, name: 'Serie Zwei', original_name: 'Shirizu Ni', release_date: '', first_air_date: '2021-07-02', original_language: 'ko' },
          { media_type: 'person', id: 3, name: 'Eine Person' },
          { media_type: 'tv', id: 4, name: 'Serie Vier' },
          { media_type: 'collection', id: 5, name: 'Sammlung' },
        ],
      },
    },
  ])
  const treffer = await sucheMulti('KEY', 'Fate/Zero & Co')
  gleich('sucheMulti: Personen und Sammlungen fallen weg, Film und Serie bleiben', treffer.map((t) => t.id), [1, 2, 4])
  gleich('sucheMulti: Film gekürzt', treffer[0], { art: 'movie', id: 1, name: 'Film Eins', original: 'Eiga Ichi', datum: '2020-05-01', genres: [16, 28], sprache: 'ja' })
  gleich('sucheMulti: Serie nimmt first_air_date, wenn release_date leer ist', treffer[1]!.datum, '2021-07-02')
  gleich('sucheMulti: Serie nimmt name und original_name', [treffer[1]!.art, treffer[1]!.name, treffer[1]!.original], ['tv', 'Serie Zwei', 'Shirizu Ni'])
  gleich('sucheMulti: fehlende Felder bleiben leer', [treffer[2]!.datum, treffer[2]!.genres, treffer[2]!.sprache], [undefined, undefined, undefined])
  gleich('sucheMulti: eine Anfrage mit Suchtext, include_adult und Schlüssel', anfragen.map((a) => a.url), ['https://api.themoviedb.org/3/search/multi?query=Fate%2FZero%20%26%20Co&include_adult=false&api_key=KEY'])
  gleich('sucheMulti: nach der Anfrage 250 ms Pause', schlaf, [250])

  attrappe([{ json: {} }])
  gleich('sucheMulti: Antwort ohne results gibt eine leere Liste', await sucheMulti('KEY', 'X'), [])

  attrappe([{ status: 429, retryAfter: '3' }, { json: { results: [{ media_type: 'movie', id: 9 }] } }])
  gleich('sucheMulti: nach 429 mit retry-after 3 wird wiederholt', (await sucheMulti('KEY', 'X')).map((t) => t.id), [9])
  gleich('sucheMulti: Wartezeit 250, 3000, 250', schlaf, [250, 3000, 250])
  gleich('sucheMulti: zwei Anfragen', anfragen.length, 2)

  attrappe([{ status: 429 }, { status: 429 }, { json: { results: [] } }])
  await sucheMulti('KEY', 'X')
  gleich('sucheMulti: ohne retry-after 10 s mal Versuch (10 s, 20 s)', schlaf, [250, 10000, 250, 20000, 250])

  attrappe([{ status: 429, retryAfter: '0' }, { json: { results: [] } }])
  await sucheMulti('KEY', 'X')
  gleich('sucheMulti: retry-after 0 zählt als fehlend (10 s)', schlaf, [250, 10000, 250])

  attrappe([{ status: 429 }, ...Array(6).fill({ status: 429 }), { json: { results: [{ media_type: 'tv', id: 7 }] } }])
  gleich('sucheMulti: nach sieben 429 klappt der achte Versuch', (await sucheMulti('KEY', 'X')).map((t) => t.id), [7])
  gleich('sucheMulti: acht Anfragen', anfragen.length, 8)

  attrappe([{ status: 429, retryAfter: '1' }])
  let meldung = ''
  try {
    await sucheMulti('KEY', 'Dauer 429')
  } catch (e) {
    meldung = (e as Error).message
  }
  gleich('sucheMulti: achtmal 429 gibt auf', meldung, 'TMDB 429 ohne Ende bei "Dauer 429"')
  gleich('sucheMulti: genau acht Anfragen, dann Schluss', anfragen.length, 8)

  for (const status of [404, 500]) {
    attrappe([{ status }])
    meldung = ''
    try {
      await sucheMulti('KEY', 'Titel')
    } catch (e) {
      meldung = (e as Error).message
    }
    gleich(`sucheMulti: Status ${status} wirft sofort`, [meldung, anfragen.length], [`TMDB ${status} bei "Titel"`, 1])
  }

}

/** findeHelferZugriffe: Syntaxbaum einer Quelle, Urteil je Aufruf. */
function pruefeHelferZugriffe(): void {
  const DUBS = 'data/anisearch-dubs.json'
  const IDS = 'data/anisearch-dub-ids.json'
  const funde = (text: string) => findeHelferZugriffe(ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true))
  const IMP = "import { deutschMarke, dubsNachTitel, dubIdsNachAnisearch } from './lib/anisearch-marke.ts'\n"
  gleich('Helfer: deutschMarke mit Zahl ist ein festes Lesen', funde(IMP + 'deutschMarke(204011)'), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: deutschMarke mit Text ist ein festes Lesen', funde(IMP + "deutschMarke('204011')"), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: deutschMarke mit Variable ist „?“', funde(IMP + 'deutschMarke(id)'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: deutschMarke ohne Argument ist „?“', funde(IMP + 'deutschMarke()'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: dubsNachTitel()[fester Schlüssel] ist Lesen', funde(IMP + 'dubsNachTitel()[123]'), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: dubsNachTitel()[Variable] ist „?“', funde(IMP + 'dubsNachTitel()[k]'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: dubsNachTitel() ganze Karte ist „?“', funde(IMP + 'const m = dubsNachTitel()'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: dubIdsNachAnisearch()[Text] liest die Kennungsdatei', funde(IMP + "dubIdsNachAnisearch()['7']"), [{ ziel: IDS, art: 'lesen' }])
  gleich('Helfer: dubIdsNachAnisearch ganze Karte ist „?“ auf der Kennungsdatei', funde(IMP + 'dubIdsNachAnisearch()'), [{ ziel: IDS, art: '?' }])
  gleich('Helfer: Alias wird erkannt', funde("import { deutschMarke as dm } from './anisearch-marke'\ndm(1)"), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: Modulname mit .js passt', funde("import { deutschMarke } from '../lib/anisearch-marke.js'\ndeutschMarke(1)"), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: Namensraum-Aufruf mit festem Wert', funde("import * as m from './anisearch-marke.ts'\nm.deutschMarke(1)"), [{ ziel: DUBS, art: 'lesen' }])
  gleich('Helfer: Namensraum mit Karte und festem Schlüssel', funde("import * as m from './anisearch-marke.ts'\nm.dubIdsNachAnisearch()[5]"), [{ ziel: IDS, art: 'lesen' }])
  gleich('Helfer: Namensraum-Klammerzugriff ist „?“', funde("import * as m from './anisearch-marke.ts'\nm['deutschMarke'](1)"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: Namensraum weitergereicht ist „?“', funde("import * as m from './anisearch-marke.ts'\nmacheWas(m)"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: Helfername als Wert ist „?“', funde(IMP + 'macheWas(deutschMarke)'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: Standardimport ist „?“', funde("import marke from './anisearch-marke.ts'"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: Re-Export ist „?“', funde("export { deutschMarke } from './anisearch-marke.ts'"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: dynamischer Import ist „?“', funde("const m = await import('./anisearch-marke.ts')"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: zwei Aufrufe, zwei Funde in Reihenfolge', funde(IMP + 'deutschMarke(1)\ndubIdsNachAnisearch()[2]'), [{ ziel: DUBS, art: 'lesen' }, { ziel: IDS, art: 'lesen' }])
  gleich('Helfer: gleicher Name aus anderem Modul ist kein Fund', funde("import { deutschMarke } from './anderes.ts'\ndeutschMarke(1)"), [])
  gleich('Helfer: Modul mit Vorsilbe im Namen ist kein Fund', funde("import { deutschMarke } from './mein-anisearch-marke.ts'\ndeutschMarke(1)"), [])
  gleich('Helfer: anderer Name aus dem Modul ist kein Fund', funde("import { etwasAnderes } from './anisearch-marke.ts'\netwasAnderes(1)"), [])
  gleich('Helfer: Helfername als späteres Argument ist „?“ (nicht das feste erste)', funde(IMP + 'macheWas(1, deutschMarke)'), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: Eigenschaft gleichen Namens an fremdem Objekt ist kein Fund', funde(IMP + 'fremd.deutschMarke(1)'), [])
  gleich('Helfer: lokaler Export des Helfers ist kein Fund', funde(IMP + 'export { deutschMarke }'), [])
  gleich('Helfer: dynamischer Import eines anderen Moduls ist kein Fund', funde("const m = await import('./anderes.ts')"), [])
  gleich('Helfer: Namensraumname als Eigenschaft eines Fremdobjekts ist „?“', funde("import * as m from './anisearch-marke.ts'\nconst o = fremd.m"), [{ ziel: DUBS, art: '?' }])
  gleich('Helfer: nur Import ohne Aufruf ist kein Fund', funde(IMP), [])
  gleich('Helfer: leere Quelle', funde(''), [])

}

/** ladeKanalJa: Kanal-Ja der Belege plus offene Nachmessungen aus der Datei der Wurzel. */
function pruefeKanalJa(): void {
  const U = (n: number) => `https://kanal.example.org/seite/${n}`
  const beleg = (id: number, url: string, extra: Partial<DubCheck> = {}): DubCheck => ({ anilistId: id, platform: 'primevideo', url, checkedAt: '2026-11-30', ...extra }) as DubCheck
  const checks: DubCheck[] = [
    beleg(900001, U(1), { kanalOhneBeleg: true, kanalMessung: 'ja' }),
    beleg(900002, U(2), { kanalOhneBeleg: true, kanalMessung: 'nein' }),
    beleg(900003, U(3), { note: 'Kanal-Titel: Amazon zeigt die Sprachen des Kanals' }),
    beleg(900004, U(4), { note: 'Kanal-Titel: Amazon zeigt die Sprachen des Kanals', checkedAt: '2026-12-02' }),
    beleg(900005, U(5), { note: 'Kanal-Titel: Amazon zeigt die Sprachen des Kanals' }),
  ]
  const kern = (n: number) => `kanal.example.org/seite/${n}`
  const wurzel = (name: string, yaml: string | undefined): string => {
    const w = join(kulisse, name)
    mkdirSync(join(w, 'data'), { recursive: true })
    if (yaml !== undefined) writeFileSync(join(w, 'data', 'erneut-melden.yaml'), yaml)
    return w
  }
  const liste =
    '- anilistId: 900003\n  platform: primevideo\n  seit: "2026-12-01"\n  kanal: true\n' +
    '- anilistId: 900004\n  platform: primevideo\n  seit: "2026-12-01"\n  kanal: true\n' +
    '- anilistId: 900005\n  platform: primevideo\n  seit: "2026-12-01"\n'
  gleich('ladeKanalJa: ohne Datei nur das Übliche (Ja ja, Nein nein)', [...ladeKanalJa(checks, wurzel('ohne-datei', undefined))], [kern(1)])
  gleich(
    'ladeKanalJa: offene Nachmessung kommt dazu, erledigte und ohne kanal-Merker nicht',
    [...ladeKanalJa(checks, wurzel('mit-liste', liste))].sort(),
    [kern(1), kern(3)],
  )
  gleich('ladeKanalJa: kaputte Datei wird wie keine behandelt', [...ladeKanalJa(checks, wurzel('kaputt', 'a: [unvollstaendig'))], [kern(1)])
  gleich('ladeKanalJa: leere Datei wird wie keine behandelt', [...ladeKanalJa(checks, wurzel('leer', ''))], [kern(1)])
  gleich('ladeKanalJa: keine Belege, keine Adressen', [...ladeKanalJa([], wurzel('nur-liste', liste))], [])

}

const zw = (name: string) => join(kulisse, `${name}.json`)
const medium = (id: number, duration: number | null, y: number | null = null, m: number | null = null, d: number | null = null) => ({ id, duration, endDate: { year: y, month: m, day: d } })
const lies = (datei: string) => JSON.parse(readFileSync(datei, 'utf8')) as { geholtAm: string; werte: Record<string, unknown> }
const ids = (a: (typeof anfragen)[number]) => (JSON.parse(a.body!) as { variables: { ids: number[] } }).variables.ids
const speicher = (name: string, geholtAm: string) => {
  const d = zw(name)
  writeFileSync(d, JSON.stringify({ geholtAm, werte: { '11': { dauer: 24 } } }))
  return d
}

/** holeAnilistMerkmale, Teil 1: Auswertung der Antwort und Speicher ohne Anfrage. */
async function pruefeAnilistAntwort(): Promise<void> {
  attrappe([{ json: { data: { Page: { media: [medium(11, 24, 2026, 3, 7), medium(12, null, 2026, null, null), medium(14, 0, 2026, 12, 25), medium(15, null, 2026, 5, null), medium(16, null, 2026, null, 9), medium(17, null, null, 5, 9)] } } } }])
  const erst = zw('erst')
  const m1 = await holeAnilistMerkmale([11, 12, 13, 14, 15, 16, 17], erst)
  gleich('AniList: Länge und Endtag mit zweistelligem Monat und Tag', m1.get(11), { dauer: 24, ende: '2026-03-07' })
  gleich('AniList: nur ein Teil des Endtags ergibt keinen Endtag, Länge null keine Dauer', [m1.get(12), m1.get(15), m1.get(16), m1.get(17)], [{}, {}, {}, {}])
  gleich('AniList: Länge 0 gilt als unbekannt, Endtag bleibt', m1.get(14), { ende: '2026-12-25' })
  gleich('AniList: nicht gelieferter Titel fehlt in der Antwort', [...m1.keys()], [11, 12, 14, 15, 16, 17])
  gleich('AniList: eine POST-Anfrage mit allen Kennungen', [anfragen.length, anfragen[0]!.methode, ids(anfragen[0]!)], [1, 'POST', [11, 12, 13, 14, 15, 16, 17]])
  gleich('AniList: eine Sekunde Pause nach dem Block', schlaf, [1000])
  gleich('AniList: Zwischenspeicher mit Datum der festen Uhr', lies(erst).geholtAm, '2026-12-05T12:00:00.000Z')
  gleich('AniList: Zwischenspeicher hält nur gelieferte Titel', Object.keys(lies(erst).werte).sort(), ['11', '12', '14', '15', '16', '17'])

  attrappe([{ json: {} }])
  const m1b = await holeAnilistMerkmale([11, 12, 14], erst)
  gleich('AniList: alles im frischen Speicher, keine Anfrage und keine Pause', [anfragen.length, schlaf.length, m1b.size], [0, 0, 3])
  const handText = JSON.stringify({ geholtAm: '2026-12-04T00:00:00.000Z', werte: { '31': { dauer: 5 } } }, null, 1)
  writeFileSync(zw('unberuehrt'), handText)
  await holeAnilistMerkmale([31], zw('unberuehrt'))
  pruefe('AniList: nichts Neues, Speicherdatei bleibt byteweise unberührt', readFileSync(zw('unberuehrt'), 'utf8') === handText)

}

/** holeAnilistMerkmale, Teil 2: Zwischenspeicher (frisch, alt, Wochengrenze), Blöcke, 429 und Fehlerstatus. */
async function pruefeAnilistSpeicherUndFehler(): Promise<void> {
  attrappe([{ json: { data: { Page: { media: [medium(12, 30)] } } } }])
  const frisch = speicher('frisch', '2026-12-01T00:00:00.000Z')
  const m2 = await holeAnilistMerkmale([12, 11], frisch)
  gleich('AniList: frischer Speicher, nur der fehlende Titel wird gefragt', anfragen.map(ids), [[12]])
  gleich('AniList: Antwort folgt der Reihenfolge der angefragten Kennungen', [...m2.entries()], [[12, { dauer: 30 }], [11, { dauer: 24 }]])
  gleich('AniList: frischer Speicher behält sein Datum', lies(frisch).geholtAm, '2026-12-01T00:00:00.000Z')
  gleich('AniList: Speicher trägt alte und neue Werte', Object.keys(lies(frisch).werte).sort(), ['11', '12'])

  attrappe([{ json: { data: { Page: { media: [medium(11, 25)] } } } }])
  const alt = speicher('alt', '2026-11-20T00:00:00.000Z')
  const m3 = await holeAnilistMerkmale([11], alt)
  gleich('AniList: alter Speicher gilt nicht, der Titel wird neu gefragt', [anfragen.map(ids), m3.get(11)], [[[11]], { dauer: 25 }])
  gleich('AniList: alter Speicher bekommt das Datum von heute', lies(alt).geholtAm, '2026-12-05T12:00:00.000Z')

  // Grenze der Woche: genau sieben Tage ist nicht mehr frisch, eine Sekunde weniger noch
  attrappe([{ json: { data: { Page: { media: [medium(11, 26)] } } } }])
  await holeAnilistMerkmale([11], speicher('grenze-genau', '2026-11-28T12:00:00.000Z'))
  gleich('AniList: genau sieben Tage alt wird neu gefragt', anfragen.length, 1)
  attrappe([{ json: {} }])
  await holeAnilistMerkmale([11], speicher('grenze-knapp', '2026-11-28T12:00:01.000Z'))
  gleich('AniList: eine Sekunde unter sieben Tagen gilt noch', anfragen.length, 0)

  attrappe([{ json: { data: { Page: { media: [] } } } }])
  const viele = Array.from({ length: 51 }, (_, i) => 1000 + i)
  const m4 = await holeAnilistMerkmale(viele, zw('viele'))
  gleich('AniList: 51 Kennungen gehen in zwei Anfragen (50 und 1)', anfragen.map((a) => ids(a).length), [50, 1])
  gleich('AniList: je Block eine Sekunde Pause', schlaf, [1000, 1000])
  gleich('AniList: nichts geliefert, nichts in der Antwort', m4.size, 0)

  attrappe([{ status: 429, retryAfter: '2' }, { json: { data: { Page: { media: [medium(21, 20)] } } } }])
  const m5 = await holeAnilistMerkmale([21], zw('limit'))
  gleich('AniList: 429 mit retry-after 2 wartet 2 s und wiederholt', [schlaf, anfragen.length, m5.get(21)], [[2000, 1000], 2, { dauer: 20 }])

  attrappe([{ status: 429 }, { json: { data: { Page: { media: [] } } } }])
  await holeAnilistMerkmale([21], zw('limit-ohne'))
  gleich('AniList: 429 ohne retry-after wartet 60 s', schlaf, [60000, 1000])

  attrappe([{ status: 429, retryAfter: '1' }])
  const m6 = await holeAnilistMerkmale([22], zw('dauer-429'))
  gleich('AniList: dreimal 429 gibt auf und liefert nichts', [anfragen.length, schlaf, m6.size], [3, [1000, 1000, 1000, 1000], 0])

  attrappe([{ status: 500, json: { data: { Page: { media: [medium(23, 10)] } } } }])
  const m7 = await holeAnilistMerkmale([23], zw('fehler'))
  gleich('AniList: Fehlerstatus wird nicht wiederholt, ein Inhalt dazu zählt nicht', [anfragen.length, m7.size], [1, 0])

  attrappe([{ json: { data: {} } }])
  gleich('AniList: Antwort ohne media ergibt nichts', (await holeAnilistMerkmale([24], zw('ohne-media'))).size, 0)

  attrappe([{ json: {} }])
  gleich('AniList: keine Kennungen, keine Anfrage', [(await holeAnilistMerkmale([], zw('leer'))).size, anfragen.length], [0, 0])
  pruefe('AniList: keine Kennungen, keine Speicherdatei', !existsSync(zw('leer')))
}

try {
  pruefeToken()
  pruefeKopf()
  await pruefeSucheMulti()
  pruefeHelferZugriffe()
  pruefeKanalJa()
  await pruefeAnilistAntwort()
  await pruefeAnilistSpeicherUndFehler()
} finally {
  globalThis.fetch = echtesFetch
  globalThis.setTimeout = echtesSetTimeout
  console.warn = echtesWarn
  echteUhrZurueck()
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-reine-helfer-7: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-reine-helfer-7: anisearchToken, anisearchKopf, sucheMulti, findeHelferZugriffe, ladeKanalJa, holeAnilistMerkmale.')
