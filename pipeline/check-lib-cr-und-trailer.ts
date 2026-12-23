/**
 * Direkte Tests für neun bisher nur mittelbar geprüfte Funktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib):
 * `ladeLabelKanaele`, `uploadsVon`, `loeseKanaeleAuf` (`trailer-label-kanaele.ts`), `holeStaffeln`, `sucheSerie`, `beurteileStaffel`
 * (`cr-offene-staffel.ts`) sowie `slugKern`, `zurHandpruefung`, `videoAusJustwatch` (`cr-offene-kontext.ts`).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kulisse: `AK_ROOT` auf ein Wegwerf-Verzeichnis (die echte Kanalliste wird nicht gelesen), Netz und Schlaf als Attrappe, feste Uhr,
 * kein Zugriff auf `public/data`. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'lib-cr-trailer-'))
process.env.AK_ROOT = kulisse
const echteUhr = festeUhr('2026-11-18T10:00:00Z')
// Diese Prüfung vergleicht die Länge der Pausen: ohne die Kürzung von check:logic (tools/lauf-tempo.mjs).
delete process.env.AK_PAUSE_HOECHSTENS_MS
const echterTimeout = globalThis.setTimeout
const schlaf: number[] = []
globalThis.setTimeout = ((f: () => void, ms?: number) => {
  schlaf.push(Number(ms))
  return echterTimeout(f, 0)
}) as typeof setTimeout

const fehler: string[] = []
const gleich = (name: string, ist: unknown, soll: unknown) => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

try {
  const { ladeLabelKanaele, uploadsVon, loeseKanaeleAuf, AUSFALL } = await import('./lib/trailer-label-kanaele.ts')
  const { holeStaffeln, sucheSerie, beurteileStaffel } = await import('./lib/cr-offene-staffel.ts')
  const { slugKern, zurHandpruefung, videoAusJustwatch } = await import('./lib/cr-offene-kontext.ts')
  type Kontext = Parameters<typeof zurHandpruefung>[0]

  // ---- ladeLabelKanaele: Kanalliste der Kulisse; fehlende Datei, leere Datei, fehlender Schlüssel = [] ----
  const kuratiert = join(kulisse, 'data', 'curated')
  const yamlPfad = join(kuratiert, 'trailer-label-kanaele.yaml')
  mkdirSync(kuratiert, { recursive: true })
  gleich('ladeLabelKanaele: Datei fehlt -> []', ladeLabelKanaele(), [])
  writeFileSync(yamlPfad, '')
  gleich('ladeLabelKanaele: leere Datei -> []', ladeLabelKanaele(), [])
  writeFileSync(yamlPfad, '# nur Kommentar\nandere: []\n')
  gleich('ladeLabelKanaele: Schlüssel kanaele fehlt -> []', ladeLabelKanaele(), [])
  writeFileSync(yamlPfad, 'kanaele:\n  - name: Kanal Eins\n    beispielVideo: VID1\n  - name: Kanal Zwei\n')
  gleich('ladeLabelKanaele: zwei Kanäle, Reihenfolge und Beispielvideo bleiben', ladeLabelKanaele(), [
    { name: 'Kanal Eins', beispielVideo: 'VID1' },
    { name: 'Kanal Zwei' },
  ])
  writeFileSync(yamlPfad, 'kanaele: []\n')
  gleich('ladeLabelKanaele: leere Liste -> []', ladeLabelKanaele(), [])

  // ---- uploadsVon: aus den ersten zwei Zeichen wird „UU“, der Rest bleibt ----
  gleich('uploadsVon: UC-Kennung', uploadsVon('UCabc123'), 'UUabc123')
  gleich('uploadsVon: zweites Zeichen ist unerheblich, die ersten zwei fallen weg', uploadsVon('XYkanal9'), 'UUkanal9')
  gleich('uploadsVon: zweistellige Kennung -> nur UU', uploadsVon('UC'), 'UU')

  // ---- loeseKanaeleAuf ----
  const HEUTE = '2026-12-06'
  const SCHL = 'SCHLUESSEL'
  const video = (titel: string | undefined, kanalId: string | undefined) => ({ items: [{ snippet: { channelTitle: titel, channelId: kanalId } }] })
  const suche = (...items: unknown[]) => ({ items })
  const lauf = async (kanaele: { name: string; beispielVideo?: string }[], stand: Record<string, { uploads?: string; versuchAm: string }>, antwort: (u: string) => unknown) => {
    const urls: string[] = []
    const r = await loeseKanaeleAuf(kanaele, stand, HEUTE, SCHL, async (u) => {
      urls.push(u)
      return antwort(u)
    })
    return { r, urls }
  }

  {
    const stand = {}
    const { r, urls } = await lauf([{ name: 'Kana Label', beispielVideo: 'VIDA' }], stand, () => video('kana label', 'UCaaa'))
    gleich('Beispielvideo: Name ohne Groß-/Kleinschreibung gleich -> aufgelöst', r, { playlists: [{ name: 'Kana Label', uploads: 'UUaaa' }], nichtGefunden: [], ausgefallen: [], geaendert: true })
    gleich('Beispielvideo: genau ein Abruf mit Video-Adresse', urls, ['https://www.googleapis.com/youtube/v3/videos?part=snippet&id=VIDA&key=SCHLUESSEL'])
    gleich('Beispielvideo: Stand wird gestempelt', stand, { 'Kana Label': { uploads: 'UUaaa', versuchAm: HEUTE } })
  }
  {
    const { r } = await lauf([{ name: 'Kanal', beispielVideo: 'V' }], {}, () => video('  KANAL ', 'UCbbb'))
    gleich('Beispielvideo: Leerraum am Kanalnamen wird getrimmt', r.playlists, [{ name: 'Kanal', uploads: 'UUbbb' }])
  }
  {
    const stand = {}
    const { r } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], stand, () => video('Kanal B', 'UCccc'))
    gleich('Beispielvideo: anderer Kanalname -> nicht gefunden, Fehlversuch gestempelt', { r, stand }, {
      r: { playlists: [], nichtGefunden: ['Kanal A'], ausgefallen: [], geaendert: true },
      stand: { 'Kanal A': { versuchAm: HEUTE } },
    })
  }
  {
    const { r } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], {}, () => video('Kanal A', undefined))
    gleich('Beispielvideo: Name stimmt, Kanalkennung fehlt -> nicht gefunden', r.nichtGefunden, ['Kanal A'])
  }
  {
    const { r } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], {}, () => null)
    gleich('Beispielvideo: Antwort null (404) -> nicht gefunden, geändert', { n: r.nichtGefunden, g: r.geaendert }, { n: ['Kanal A'], g: true })
  }
  {
    const { r } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], {}, () => ({ items: [] }))
    gleich('Beispielvideo: keine Items -> nicht gefunden', r.nichtGefunden, ['Kanal A'])
  }
  {
    const stand = {}
    const { r } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], stand, () => AUSFALL)
    gleich('Ausfall: weder gefunden noch nicht gefunden, kein Stempel, nicht geändert', { r, stand }, {
      r: { playlists: [], nichtGefunden: [], ausgefallen: ['Kanal A'], geaendert: false },
      stand: {},
    })
  }
  {
    const stand = {}
    const { r } = await lauf([{ name: 'Kanal A' }, { name: 'Kanal B', beispielVideo: 'V' }], stand, (u) => (u.includes('/search?') ? AUSFALL : video('Kanal B', 'UCddd')))
    gleich('Ausfall der Suche stoppt die übrigen Kanäle nicht', { r, stand }, {
      r: { playlists: [{ name: 'Kanal B', uploads: 'UUddd' }], nichtGefunden: [], ausgefallen: ['Kanal A'], geaendert: true },
      stand: { 'Kanal B': { uploads: 'UUddd', versuchAm: HEUTE } },
    })
  }
  {
    const { r, urls } = await lauf([{ name: 'Kana & Co' }], {}, () => suche({ id: { channelId: 'UCeee' }, snippet: { channelTitle: 'Kana & Co' } }))
    gleich('Suche: ein Treffer mit Objekt-Kennung', r.playlists, [{ name: 'Kana & Co', uploads: 'UUeee' }])
    gleich('Suche: Adresse mit codiertem Namen, Typ Kanal, 5 Treffer', urls, ['https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=5&q=Kana%20%26%20Co&key=SCHLUESSEL'])
  }
  {
    const { r } = await lauf([{ name: 'Kanal' }], {}, () => suche({ id: 'UCnichtdas', snippet: { channelTitle: 'Kanal', channelId: 'UCfff' } }))
    gleich('Suche: Kennung als Text -> channelId aus dem snippet', r.playlists, [{ name: 'Kanal', uploads: 'UUfff' }])
  }
  {
    const { r } = await lauf([{ name: 'Kanal' }], {}, () => suche({ id: { channelId: 'UCggg' }, snippet: { title: 'KANAL' } }))
    gleich('Suche: ohne channelTitle zählt snippet.title', r.playlists, [{ name: 'Kanal', uploads: 'UUggg' }])
  }
  {
    const { r } = await lauf([{ name: 'Kanal' }], {}, () =>
      suche({ id: { channelId: 'UC111' }, snippet: { channelTitle: 'Kanal Fan' } }, { id: { channelId: 'UC222' }, snippet: { channelTitle: 'Kanal' } }, { id: { channelId: 'UC333' }, snippet: { channelTitle: 'Anderer' } }),
    )
    gleich('Suche: von drei Treffern passt nur der mit gleichem Namen (nicht der erste)', r.playlists, [{ name: 'Kanal', uploads: 'UU222' }])
  }
  {
    const stand = {}
    const { r } = await lauf([{ name: 'Kanal' }], stand, () => suche({ id: { channelId: 'UC111' }, snippet: { channelTitle: 'Kanal' } }, { id: { channelId: 'UC222' }, snippet: { channelTitle: 'kanal' } }))
    gleich('Suche: zwei gleichnamige Kanäle -> nicht eindeutig, Fehlversuch', { r, stand }, {
      r: { playlists: [], nichtGefunden: ['Kanal'], ausgefallen: [], geaendert: true },
      stand: { Kanal: { versuchAm: HEUTE } },
    })
  }
  {
    const { r } = await lauf([{ name: 'Kanal' }], {}, () => suche({ id: { channelId: 'UC1' }, snippet: { channelTitle: 'Nichts' } }))
    gleich('Suche: kein Treffer mit gleichem Namen -> nicht gefunden', r.nichtGefunden, ['Kanal'])
  }
  {
    const { r } = await lauf([{ name: 'Kanal' }], {}, () => ({}))
    gleich('Suche: Antwort ohne items -> nicht gefunden', r.nichtGefunden, ['Kanal'])
  }
  {
    const stand = { 'Kanal A': { uploads: 'UUbekannt', versuchAm: '2026-01-01' } }
    const { r, urls } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], stand, () => video('Kanal A', 'UCneu'))
    gleich('Bekannter Kanal: kein Abruf, Playlist aus dem Stand, nicht geändert', { r, urls }, { r: { playlists: [{ name: 'Kanal A', uploads: 'UUbekannt' }], nichtGefunden: [], ausgefallen: [], geaendert: false }, urls: [] })
  }
  {
    const stand = { 'Kanal A': { versuchAm: '2026-11-07' } }
    const { r, urls } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], stand, () => video('Kanal A', 'UChhh'))
    gleich('Fehlversuch vor 29 Tagen: gesperrt, kein Abruf, nicht gefunden, nicht geändert', { r, urls, stand }, {
      r: { playlists: [], nichtGefunden: ['Kanal A'], ausgefallen: [], geaendert: false },
      urls: [],
      stand: { 'Kanal A': { versuchAm: '2026-11-07' } },
    })
  }
  {
    const stand = { 'Kanal A': { versuchAm: '2026-11-06' } }
    const { r, urls } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], stand, () => video('Kanal A', 'UChhh'))
    gleich('Fehlversuch vor 30 Tagen: neuer Versuch, aufgelöst', { n: urls.length, r }, { n: 1, r: { playlists: [{ name: 'Kanal A', uploads: 'UUhhh' }], nichtGefunden: [], ausgefallen: [], geaendert: true } })
  }
  {
    const { urls } = await lauf([{ name: 'Kanal A', beispielVideo: 'V' }], { 'Kanal A': { versuchAm: 'kaputt' } }, () => video('Kanal A', 'UChhh'))
    gleich('Fehlversuch mit unlesbarem Datum: gilt als abgelaufen, neuer Versuch', urls.length, 1)
  }
  {
    const stand = { Zwei: { uploads: 'UUzwei', versuchAm: '2026-01-01' } }
    const { r } = await lauf([{ name: 'Eins', beispielVideo: 'V' }, { name: 'Zwei' }, { name: 'Drei', beispielVideo: 'W' }], stand, (u) => (u.includes('id=V') ? video('Eins', 'UCeins') : video('Falsch', 'UCdrei')))
    gleich('Mischung: Playlists in Reihenfolge der Liste, Drei nicht gefunden', r, {
      playlists: [{ name: 'Eins', uploads: 'UUeins' }, { name: 'Zwei', uploads: 'UUzwei' }],
      nichtGefunden: ['Drei'],
      ausgefallen: [],
      geaendert: true,
    })
  }
  gleich('Leere Kanalliste -> alles leer', (await lauf([], {}, () => null)).r, { playlists: [], nichtGefunden: [], ausgefallen: [], geaendert: false })

  // ---- slugKern ----
  gleich('slugKern: drei Bindestriche werden einer', slugKern('free---iwatobi-swim-club'), 'free-iwatobi-swim-club')
  gleich('slugKern: Rand-Bindestriche fallen weg, Großschrift klein', slugKern('-Prelude-'), 'prelude')
  gleich('slugKern: nur am Anfang', slugKern('--abc'), 'abc')
  gleich('slugKern: nur am Ende', slugKern('abc--'), 'abc')
  gleich('slugKern: ein Bindestrich in der Mitte bleibt', slugKern('a-b'), 'a-b')
  gleich('slugKern: leerer Text', slugKern(''), '')

  // ---- videoAusJustwatch ----
  const jw = (angebote: unknown[] | undefined, id = '7') => ({ justwatch: { [id]: { angebote } } }) as unknown as Kontext
  gleich('videoAusJustwatch: Crunchyroll-Adresse mit Sprache und Kennung', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/de/watch/GVWU0Q527/titel' }]), 7), 'GVWU0Q527')
  gleich('videoAusJustwatch: Adresse ohne Sprachteil', videoAusJustwatch(jw([{ anbieter: 'crunchyroll', url: 'https://crunchyroll.com/watch/ABC123' }]), '7'), 'ABC123')
  gleich('videoAusJustwatch: Kennung unter 6 Zeichen -> nichts', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/watch/AB123' }]), 7), undefined)
  gleich('videoAusJustwatch: Slug-Verweis ohne /watch/ -> nichts', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/de/sword-art-online' }]), 7), undefined)
  gleich('videoAusJustwatch: anderer Anbieter wird übergangen', videoAusJustwatch(jw([{ anbieter: 'Netflix', url: 'https://www.crunchyroll.com/watch/GVWU0Q527' }]), 7), undefined)
  gleich('videoAusJustwatch: zweites Angebot trifft, erstes ohne Kennung', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/de/slug' }, { anbieter: 'Crunchyroll Premium', url: 'https://www.crunchyroll.com/watch/ZZZ999AA' }]), 7), 'ZZZ999AA')
  gleich('videoAusJustwatch: erster Treffer gewinnt', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/watch/AAA111' }, { anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/watch/BBB222' }]), 7), 'AAA111')
  gleich('videoAusJustwatch: Angebot ohne Anbieter/Adresse stört nicht', videoAusJustwatch(jw([{}, { anbieter: 'Crunchyroll' }, { url: 'https://www.crunchyroll.com/watch/AAA111' }]), 7), undefined)
  gleich('videoAusJustwatch: Angebote fehlen -> nichts', videoAusJustwatch(jw(undefined), 7), undefined)
  gleich('videoAusJustwatch: Werk nicht im Justwatch-Bestand -> nichts', videoAusJustwatch(jw([{ anbieter: 'Crunchyroll', url: 'https://www.crunchyroll.com/watch/AAA111' }], '8'), 7), undefined)

  // ---- zurHandpruefung ----
  const titel = (extra: Record<string, unknown>) => ({ id: 5, ...extra }) as unknown as Title
  const handKontext = () => ({ heuteIso: '2026-12-01', zurHand: [] as unknown[] }) as unknown as Kontext & { zurHand: unknown[] }
  {
    const ctx = handKontext()
    const b = zurHandpruefung(ctx, titel({ titleDe: 'Deutsch', titleEn: 'English' }), 'https://x/y', 'JustWatch ohne Angebot', '/de/pfad')
    gleich('zurHandpruefung: Befund', b, { herkunft: 'offen', geprueftAm: '2026-11-18', grund: 'zur Handprüfung: JustWatch ohne Angebot' })
    gleich('zurHandpruefung: Eintrag in der Handliste, deutscher Titel zuerst, jwPfad dabei', ctx.zurHand, [
      { titleId: 5, titel: 'Deutsch', plattform: 'crunchyroll', url: 'https://x/y', folgerung: 'nicht mehr da (JustWatch ohne Angebot)', jwPfad: '/de/pfad', seit: '2026-12-01' },
    ])
  }
  {
    const ctx = handKontext()
    zurHandpruefung(ctx, titel({ titleEn: 'English', titleRomaji: 'Romaji' }), 'u', 'g')
    zurHandpruefung(ctx, titel({ id: 6, titleRomaji: 'Romaji' }), 'u', 'g')
    zurHandpruefung(ctx, titel({ id: 7 }), 'u', 'g')
    gleich('zurHandpruefung: ohne jwPfad fehlt der Schlüssel ganz', Object.keys(ctx.zurHand[0] as object).includes('jwPfad'), false)
    gleich('zurHandpruefung: Titelfolge Englisch, Romaji, Kennung; ohne jwPfad kein Feld', ctx.zurHand, [
      { titleId: 5, titel: 'English', plattform: 'crunchyroll', url: 'u', folgerung: 'nicht mehr da (g)', seit: '2026-12-01' },
      { titleId: 6, titel: 'Romaji', plattform: 'crunchyroll', url: 'u', folgerung: 'nicht mehr da (g)', seit: '2026-12-01' },
      { titleId: 7, titel: '7', plattform: 'crunchyroll', url: 'u', folgerung: 'nicht mehr da (g)', seit: '2026-12-01' },
    ])
  }

  // ---- Crunchyroll-Attrappe für Staffel-Funktionen ----
  const SEASONS = 'https://beta-api.crunchyroll.com/content/v2/cms/series/'
  const staffelRoh = (id: string, title: string | undefined, folgen: number | undefined, extra: Record<string, unknown> = {}) => ({ id, title, number_of_episodes: folgen, ...extra })
  const crKontext = (staffeln: unknown[] | undefined, opts: { suche?: unknown; katalog?: [string, Record<string, unknown>][]; titles?: unknown[] } = {}) => {
    const urls: string[] = []
    const ctx = {
      hol: async (u: string) => {
        urls.push(u)
        if (u.includes('/discover/search')) return { status: 200, body: opts.suche }
        return { status: 200, body: staffeln === undefined ? undefined : { data: staffeln } }
      },
      titles: (opts.titles ?? []) as Title[],
      katalogNachId: new Map((opts.katalog ?? []).map(([k, v]) => [k, v])),
      heuteIso: '2026-12-01',
      zurHand: [],
    } as unknown as Kontext
    return { ctx, urls }
  }
  const werkOf = (extra: Record<string, unknown> = {}) => ({ id: 1, titleDe: 'Alpha', episodes: 12, jpYear: 2020, format: 'TV', ...extra }) as unknown as Title

  // ---- holeStaffeln ----
  {
    const { ctx, urls } = crKontext([
      staffelRoh('S1', 'Erste', 12, { audio_locale: 'ja-JP', versions: [{ audio_locale: 'de-DE' }, { audio_locale: 'ja-JP' }, { audio_locale: 'de-DE' }, {}], season_tags: ['Frühling-2015', 'spring-2016', 'Herbst-2015', 'ohne Jahr'] }),
      staffelRoh('S2', 'Zweite', 13, { audio_locale: 'ja-JP' }),
      staffelRoh('S3', undefined, undefined),
      staffelRoh('S4', 'Null', 0, { versions: [{}], audio_locale: 'en-US' }),
    ])
    gleich('holeStaffeln: Staffeln mit Fassungen, Tags, Lücken', await holeStaffeln(ctx, 'SER9'), [
      { id: 'S1', titel: 'Erste', folgen: 12, audio: ['de-DE', 'ja-JP'], jahre: [2015, 2016] },
      { id: 'S2', titel: 'Zweite', folgen: 13, audio: ['ja-JP'], jahre: [] },
      { id: 'S3', titel: '', folgen: null, audio: [], jahre: [] },
      { id: 'S4', titel: 'Null', folgen: 0, audio: ['en-US'], jahre: [] },
    ])
    gleich('holeStaffeln: Adresse mit Serienkennung, deutsche Sprache', urls, [`${SEASONS}SER9/seasons?locale=de-DE`])
  }
  gleich('holeStaffeln: Antwort ohne Inhalt -> []', await holeStaffeln(crKontext(undefined).ctx, 'X'), [])
  gleich('holeStaffeln: data leer -> []', await holeStaffeln(crKontext([]).ctx, 'X'), [])

  // ---- sucheSerie ----
  const kat = (id: string, t = 'Kat ' + id) => [id, { id, titel: t, audio: ['de-DE'] }] as [string, Record<string, unknown>]
  const treffer = (...items: { id: string; title: string }[]) => ({ data: [{ items }] })
  const suchUrl = (q: string) => `https://beta-api.crunchyroll.com/content/v2/discover/search?q=${encodeURIComponent(q)}&n=8&type=series,movie_listing&locale=de-DE`
  {
    schlaf.length = 0
    const { ctx, urls } = crKontext(undefined, { suche: treffer({ id: 'X1', title: 'THE PROMISED NEVERLAND' }), katalog: [kat('X1')] })
    const r = await sucheSerie(ctx, werkOf({ titleDe: undefined, titleEn: 'The Promised Neverland Season 2' }))
    gleich('sucheSerie: Staffelzusatz wird abgeschnitten, Katalogeintrag kommt zurück', r, { id: 'X1', titel: 'Kat X1', audio: ['de-DE'] })
    gleich('sucheSerie: erst voller Name, dann Reihenname', urls, [suchUrl('The Promised Neverland Season 2'), suchUrl('The Promised Neverland')])
    gleich('sucheSerie: nach einer erfolglosen Suche 700 ms Pause, nach dem Treffer keine', schlaf, [700])
  }
  for (const [roh, kern] of [
    ['Foo Bar: Staffel 3', 'Foo Bar'],
    ['Foo Bar 2nd Season', 'Foo Bar'],
    ['Foo Bar - Season 12', 'Foo Bar'],
    ['Foo Bar S3', 'Foo Bar'],
  ] as const) {
    const { ctx, urls } = crKontext(undefined, { suche: {} })
    await sucheSerie(ctx, werkOf({ titleDe: undefined, titleEn: roh }))
    gleich(`sucheSerie: Staffelzusatz „${roh}“`, urls, [suchUrl(roh), suchUrl(kern)])
  }
  {
    const { ctx, urls } = crKontext(undefined, { suche: {} })
    await sucheSerie(ctx, werkOf({ titleDe: 'Foo Bar', titleEn: 'Foo Bar', titleRomaji: 'Foo Baz' }))
    gleich('sucheSerie: gleiche Namen werden nur einmal gesucht', urls, [suchUrl('Foo Bar'), suchUrl('Foo Baz')])
  }
  {
    const { ctx, urls } = crKontext(undefined, { suche: treffer({ id: 'X1', title: 'AB' }) })
    const r = await sucheSerie(ctx, werkOf({ titleDe: 'Ab', titleEn: undefined }))
    gleich('sucheSerie: Name unter 3 Zeichen wird nicht gesucht', { r, urls }, { urls: [] })
  }
  {
    const { ctx } = crKontext(undefined, { suche: treffer({ id: 'X2', title: 'Anderer Titel' }, { id: 'X3', title: 'Free!' }), katalog: [kat('X2'), kat('X3')] })
    const r = await sucheSerie(ctx, werkOf({ titleDe: 'FREE' }))
    gleich('sucheSerie: nur Namensgleichheit (ohne Satzzeichen, Großschrift) zählt, nicht der erste Treffer', r?.id, 'X3')
  }
  {
    const { ctx } = crKontext(undefined, { suche: { data: [{ items: [{ id: 'X4', title: 'Fremd' }] }, { items: [{ id: 'X5', title: 'Foo' }, { id: 'X6', title: 'Foo' }] }] }, katalog: [kat('X5'), kat('X6')] })
    const r = await sucheSerie(ctx, werkOf({ titleDe: 'Foo' }))
    gleich('sucheSerie: Treffer in zweiter Gruppe, bei zwei Treffern der erste', r?.id, 'X5')
  }
  {
    const { ctx } = crKontext(undefined, { suche: { data: [{}, { items: [{ id: 'X7', title: 'Foo' }] }] }, katalog: [kat('X7')] })
    gleich('sucheSerie: Gruppe ohne items wird übergangen', (await sucheSerie(ctx, werkOf({ titleDe: 'Foo' })))?.id, 'X7')
  }
  {
    const { ctx } = crKontext(undefined, { suche: treffer({ id: 'X8', title: 'Foo' }), katalog: [kat('X9')] })
    gleich('sucheSerie: Treffer ohne Katalogeintrag -> nichts', await sucheSerie(ctx, werkOf({ titleDe: 'Foo' })), undefined)
  }
  {
    const { ctx } = crKontext(undefined, { suche: treffer({ id: 'X8', title: 'Foo' }, { id: 'X9', title: 'Foo' }), katalog: [kat('X9')] })
    gleich('sucheSerie: erster Namenstreffer ohne Katalogeintrag, zweiter mit -> der zweite', (await sucheSerie(ctx, werkOf({ titleDe: 'Foo' })))?.id, 'X9')
  }
  gleich('sucheSerie: Antwort ohne Daten -> nichts', await sucheSerie(crKontext(undefined, { suche: undefined }).ctx, werkOf({ titleDe: 'Foo' })), undefined)
  gleich('sucheSerie: Werk ohne Namen -> nichts', await sucheSerie(crKontext(undefined, { suche: {} }).ctx, werkOf({ titleDe: undefined })), undefined)

  // ---- beurteileStaffel ----
  const K = { id: 'K1', titel: 'Kandidat' }
  const DE = { versions: [{ audio_locale: 'de-DE' }, { audio_locale: 'ja-JP' }] }
  const JA = { versions: [{ audio_locale: 'ja-JP' }] }
  const kurz = (b: Awaited<ReturnType<typeof beurteileStaffel>>) => ({ h: b.herkunft, dub: b.dub, id: b.seriesId, titel: b.titel, audio: b.audio, grund: b.grund, am: b.geprueftAm })
  const AM = '2026-11-18'
  {
    const { ctx, urls } = crKontext([])
    gleich('beurteileStaffel: keine Staffelliste -> offen', kurz(await beurteileStaffel(ctx, werkOf(), K)), { h: 'offen', id: 'K1', titel: 'Kandidat', grund: '„Kandidat" gibt keine Staffelliste heraus', am: AM })
    gleich('beurteileStaffel: nur der Staffelabruf, keine Suche', urls, [`${SEASONS}K1/seasons?locale=de-DE`])
  }
  const kaguya = [staffelRoh('A', 'Kaguya-sama: Love is War', 12, JA), staffelRoh('B', 'Kaguya-sama: Love is War?', 12, DE)]
  gleich('beurteileStaffel: wörtlicher Name trennt „?“ -> zweite Staffel mit Deutsch', kurz(await beurteileStaffel(crKontext(kaguya).ctx, werkOf({ titleDe: undefined, titleEn: 'Kaguya-sama: Love is War?' }), K)), {
    h: 'katalog',
    dub: true,
    id: 'K1',
    titel: 'Kaguya-sama: Love is War?',
    audio: ['de-DE', 'ja-JP'],
    grund: 'Staffel „Kaguya-sama: Love is War?" mit 12 Folgen',
    am: AM,
  })
  gleich('beurteileStaffel: wörtlicher Name trennt „?“ -> erste Staffel ohne Deutsch', kurz(await beurteileStaffel(crKontext(kaguya).ctx, werkOf({ titleDe: undefined, titleEn: 'kaguya-sama: love is war' }), K)), {
    h: 'katalog',
    dub: false,
    id: 'K1',
    titel: 'Kaguya-sama: Love is War',
    audio: ['ja-JP'],
    grund: 'Staffel „Kaguya-sama: Love is War" mit 12 Folgen',
    am: AM,
  })
  gleich('beurteileStaffel: normalisierter Name (Satzzeichen, Großschrift) trifft genau eine', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'ALPHA!', 5, DE), staffelRoh('B', 'Beta', 6, JA)]).ctx, werkOf(), K)), {
    h: 'katalog',
    dub: true,
    id: 'K1',
    titel: 'ALPHA!',
    audio: ['de-DE', 'ja-JP'],
    grund: 'Staffel „ALPHA!" mit 5 Folgen',
    am: AM,
  })
  gleich('beurteileStaffel: Name trifft eine, Folgenzahl eine andere -> die Zahl entscheidet', (await beurteileStaffel(crKontext([staffelRoh('A', 'Alpha', 5, JA), staffelRoh('B', 'Beta', 12, DE)]).ctx, werkOf(), K)).titel, 'Beta')
  gleich('beurteileStaffel: Name und Zahl treffen dieselbe Staffel -> sie, obwohl eine zweite mit Zahl nicht dabei ist', (await beurteileStaffel(crKontext([staffelRoh('A', 'Alpha', 12, DE), staffelRoh('B', 'Beta', 5, JA)]).ctx, werkOf(), K)).titel, 'Alpha')
  gleich('beurteileStaffel: nur die Folgenzahl, eine Staffel (Jahr gleich) -> Treffer', (await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 12, { ...DE, season_tags: ['spring-2020'] }), staffelRoh('B', 'Gamma', 5, JA)]).ctx, werkOf(), K)).titel, 'Beta')
  gleich('beurteileStaffel: Jahr ±1 passt noch', (await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 12, { ...DE, season_tags: ['Winter-2021'] }), staffelRoh('B', 'Gamma', 5, JA)]).ctx, werkOf(), K)).titel, 'Beta')
  gleich('beurteileStaffel: Stone Ocean — gleiche Folgenzahl, aber Jahr 2012 gegen 2021 -> die Staffel aus dem Jahr', (await beurteileStaffel(crKontext([staffelRoh('A', 'JoJo', 26, { ...JA, season_tags: ['spring-2012'] }), staffelRoh('B', 'Stone Ocean', 26, { ...DE, season_tags: ['Herbst-2021'] })]).ctx, werkOf({ titleDe: 'Zzz', episodes: 26, jpYear: 2021 }), K)).titel, 'Stone Ocean')
  gleich('beurteileStaffel: gleiche Folgenzahl, aber nur eine Staffel aus 2012 gegen das Werk von 2021 -> kein Treffer, offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'JoJo', 26, { ...DE, season_tags: ['spring-2012'] }), staffelRoh('B', 'Anderes', 5, JA)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 26, jpYear: 2021 }), K)).grund, 'kein eindeutiger Staffeltreffer (26 Fg.; 0 über den Namen, 0 über die Zahl von 2)')
  gleich('beurteileStaffel: Folgenzahl und Jahr des Werks unbekannt, OVA vorhanden -> keine Summe aus null, offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 1, JA), staffelRoh('B', 'Gamma', 5, DE)], { titles: [werkOf({ id: 1, episodes: null, format: 'TV' }), werkOf({ id: 2, franchiseId: 1, episodes: 1, format: 'OVA' })] }).ctx, werkOf({ titleDe: 'Zzz', episodes: null, jpYear: null }), K)).grund, 'kein eindeutiger Staffeltreffer (? Fg.; 0 über den Namen, 0 über die Zahl von 2)')
  gleich('beurteileStaffel: Staffel ohne Jahresangabe zählt bei gleicher Zahl mit', (await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 26, DE), staffelRoh('B', 'Gamma', 3, JA)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 26, jpYear: 2021 }), K)).titel, 'Beta')
  {
    const sound = [staffelRoh('A', 'Euphonium', 13, { ...JA, season_tags: ['Frühling-2015'] }), staffelRoh('B', 'Euphonium', 13, { ...DE, season_tags: ['Herbst-2016'] })]
    gleich('beurteileStaffel: zwei mit gleicher Zahl, das Jahr 2015 entscheidet', (await beurteileStaffel(crKontext(sound).ctx, werkOf({ titleDe: undefined, titleEn: 'Sound', episodes: 13, jpYear: 2015 }), K)).audio, ['ja-JP'])
    gleich('beurteileStaffel: ohne Jahr des Werks bleibt es bei zwei Zahltreffern -> offen', kurz(await beurteileStaffel(crKontext(sound).ctx, werkOf({ titleDe: undefined, titleEn: 'Sound', episodes: 13, jpYear: null }), K)).grund, 'kein eindeutiger Staffeltreffer (13 Fg.; 0 über den Namen, 2 über die Zahl von 2)')
  }
  gleich('beurteileStaffel: Folgenzahl unbekannt, genau eine Staffel aus dem Jahr', (await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 8, { ...JA, season_tags: ['spring-2018'] }), staffelRoh('B', 'Gamma', 9, { ...DE, season_tags: ['spring-2020'] }), staffelRoh('C', 'Delta', undefined, JA)]).ctx, werkOf({ titleDe: 'Zzz', episodes: null }), K)).titel, 'Gamma')
  gleich('beurteileStaffel: zwei Staffeln aus dem Jahr, Folgenzahl unbekannt -> kein Jahrestreffer, offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Beta', 8, { ...DE, season_tags: ['spring-2015'] }), staffelRoh('B', 'Gamma', 9, { ...JA, season_tags: ['Herbst-2015'] })]).ctx, werkOf({ titleDe: 'Zzz', episodes: null, jpYear: 2015 }), K)).grund, 'kein eindeutiger Staffeltreffer (? Fg.; 0 über den Namen, 0 über die Zahl von 2)')
  gleich('beurteileStaffel: Name und Zahl treffen dieselbe Staffel, die Zahl trifft auch eine zweite -> die mit dem Namen', (await beurteileStaffel(crKontext([staffelRoh('A', 'Alpha', 12, DE), staffelRoh('B', 'Beta', 12, JA)]).ctx, werkOf(), K)).titel, 'Alpha')
  {
    const titles = [werkOf({ id: 1, episodes: 12, format: 'TV' }), werkOf({ id: 2, franchiseId: 1, episodes: 1, format: 'OVA', titleDe: 'Alpha OVA' })]
    const heart = [staffelRoh('A', 'Gamma', 13, DE), staffelRoh('B', 'Delta', 24, JA)]
    gleich('beurteileStaffel: Summe aus 12 Folgen und der OVA (1) -> Staffel mit 13', (await beurteileStaffel(crKontext(heart, { titles }).ctx, werkOf({ titleDe: 'Zzz' }), K)).titel, 'Gamma')
    const { ctx, urls } = crKontext(heart, { titles: [werkOf({ id: 1, episodes: 12, format: 'TV' }), werkOf({ id: 2, franchiseId: 99, episodes: 1, format: 'OVA' })] })
    gleich('beurteileStaffel: OVA einer fremden Reihe zählt nicht -> offen mit 0/0', kurz(await beurteileStaffel(ctx, werkOf({ titleDe: 'Zzz' }), K)).grund, 'kein eindeutiger Staffeltreffer (12 Fg.; 0 über den Namen, 0 über die Zahl von 2)')
    gleich('beurteileStaffel: ohne Katalogfolgen keine zusätzliche Suche', urls.length, 1)
  }
  {
    const ova = [werkOf({ id: 1, episodes: 12, format: 'TV' }), werkOf({ id: 2, franchiseId: 1, episodes: 1, format: 'OVA' })]
    gleich('beurteileStaffel: zwei Zahltreffer (12) und eine Summe (13) -> die Summe springt nicht ein, offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'G1', 12, DE), staffelRoh('B', 'G2', 12, JA), staffelRoh('C', 'G3', 13, JA)], { titles: ova }).ctx, werkOf({ titleDe: 'Zzz', jpYear: null }), K)).grund, 'kein eindeutiger Staffeltreffer (12 Fg.; 0 über den Namen, 2 über die Zahl von 3)')
    const zwei = crKontext([staffelRoh('A', 'G1', 13, { ...DE, season_tags: ['spring-2012'] }), staffelRoh('B', 'G2', 13, { ...JA, season_tags: ['spring-2012'] })], { titles: ova, katalog: [['K1', { id: 'K1', titel: 'Kandidat', folgen: 26 }]], suche: {} })
    gleich('beurteileStaffel: zwei Summentreffer -> offen, und ohne Prüfung „Reihe führt es nicht“ (kein Suchabruf)', { g: kurz(await beurteileStaffel(zwei.ctx, werkOf({ titleDe: 'Zzz' }), K)).grund, n: zwei.urls.length }, { g: 'kein eindeutiger Staffeltreffer (12 Fg.; 0 über den Namen, 0 über die Zahl von 2)', n: 1 })
  }
  gleich('beurteileStaffel: Summe wird nicht gebraucht, wenn die Zahl trifft', (await beurteileStaffel(crKontext([staffelRoh('A', 'Gamma', 13, DE), staffelRoh('B', 'Delta', 12, JA)], { titles: [werkOf({ id: 1, episodes: 12, format: 'TV' }), werkOf({ id: 2, franchiseId: 1, episodes: 1, format: 'OVA' })] }).ctx, werkOf({ titleDe: 'Zzz' }), K)).titel, 'Delta')
  {
    // Alle Staffeln gleich: kein Treffer nötig.
    const alle = kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Slime 1', 25, DE), staffelRoh('B', 'Slime 2', 26, DE)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K))
    gleich('beurteileStaffel: alle Staffeln mit Deutsch, kein Treffer -> Katalogurteil „ja“', alle, {
      h: 'katalog',
      dub: true,
      id: 'K1',
      titel: 'Kandidat',
      audio: ['de-DE'],
      grund: 'alle 2 Staffeln von „Kandidat" führen Deutsch — die Zuordnung ändert daran nichts',
      am: AM,
    })
    const keine = kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Slime 1', 25, JA), staffelRoh('B', 'Slime 2', 26, JA), staffelRoh('C', 'Slime 3', 21)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K))
    gleich('beurteileStaffel: keine Staffel mit Deutsch, kein Treffer -> Katalogurteil „nein“', keine, {
      h: 'katalog',
      dub: false,
      id: 'K1',
      titel: 'Kandidat',
      audio: [],
      grund: 'alle 3 Staffeln von „Kandidat" führen kein Deutsch — die Zuordnung ändert daran nichts',
      am: AM,
    })
    gleich('beurteileStaffel: eine einzelne Staffel ist kein Einstimmigkeitsurteil -> offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Slime 1', 25, DE)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K)).grund, 'kein eindeutiger Staffeltreffer (24 Fg.; 0 über den Namen, 0 über die Zahl von 1)')
    gleich('beurteileStaffel: eine einzelne Staffel ohne Deutsch ist ebenfalls kein Einstimmigkeitsurteil -> offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Slime 1', 25, JA)]).ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K)).h, 'offen')
    gleich('beurteileStaffel: gemischte Fassungen, kein Treffer -> offen', kurz(await beurteileStaffel(crKontext([staffelRoh('A', 'Slime 1', 25, DE), staffelRoh('B', 'Slime 2', 26, JA)]).ctx, werkOf({ titleDe: 'Zzz', episodes: null }), K)), {
      h: 'offen',
      id: 'K1',
      titel: 'Kandidat',
      grund: 'kein eindeutiger Staffeltreffer (? Fg.; 0 über den Namen, 0 über die Zahl von 2)',
      am: AM,
    })
  }
  {
    const doppelt = [staffelRoh('A', 'Alpha', 14, DE), staffelRoh('B', 'Alpha', 15, JA)]
    const { ctx, urls } = crKontext(doppelt)
    gleich('beurteileStaffel: zwei gleichnamige Staffeln -> offen mit „2 über den Namen“, keine Suche', { g: kurz(await beurteileStaffel(ctx, werkOf(), K)).grund, n: urls.length }, { g: 'kein eindeutiger Staffeltreffer (12 Fg.; 2 über den Namen, 0 über die Zahl von 2)', n: 1 })
  }
  {
    // Die Reihe führt das Werk nachweislich nicht: Summe der Staffeln = Katalogzahl, keine Staffel aus 2020, keine andere Fundstelle.
    const reihe = [staffelRoh('A', 'Alt 1', 10, { ...DE, season_tags: ['spring-2012'] }), staffelRoh('B', 'Alt 2', 15, { ...DE, season_tags: ['spring-2013'] })]
    const { ctx, urls } = crKontext(reihe, { katalog: [['K1', { id: 'K1', titel: 'Kandidat', folgen: 25 }]], suche: treffer({ id: 'K1', title: 'Kandidat' }, { id: 'Y9', title: 'Voellig anderer' }) })
    schlaf.length = 0
    gleich('beurteileStaffel: Reihe führt das Werk nicht -> tot mit Grund', kurz(await beurteileStaffel(ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K)), {
      h: 'tot',
      id: 'K1',
      titel: 'Kandidat',
      grund: 'die Reihe führt 2 Staffeln, keine aus 2020 — das Werk steht unter dieser Adresse nicht',
      am: AM,
    })
    gleich('beurteileStaffel: tot — Staffelabruf, dann Suche nach dem Werknamen, 700 ms Pause', { urls, schlaf }, { urls: [`${SEASONS}K1/seasons?locale=de-DE`, suchUrl('zzz')], schlaf: [700] })
    const mit = crKontext(reihe, { katalog: [['K1', { id: 'K1', titel: 'Kandidat', folgen: 25 }]], suche: treffer({ id: 'Y1', title: 'Kandidat Zwei' }) })
    gleich('beurteileStaffel: Suche nennt einen anderen Kandidaten -> nicht tot, Einstimmigkeit „ja“', kurz(await beurteileStaffel(mit.ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K)).h, 'katalog')
    const teil = crKontext(reihe, { katalog: [['K1', { id: 'K1', titel: 'Kandidat', folgen: 25 }]], suche: treffer({ id: 'Y2', title: 'Prelude' }) })
    gleich('beurteileStaffel: Suchtitel steckt im Werknamen (-prelude-) -> nicht tot', kurz(await beurteileStaffel(teil.ctx, werkOf({ titleDe: 'Fruits Basket prelude', episodes: 24 }), K)).h, 'katalog')
    const zahl = crKontext(reihe, { katalog: [['K1', { id: 'K1', titel: 'Kandidat', folgen: 30 }]] })
    gleich('beurteileStaffel: Staffelsumme gegen Katalogzahl 30 geht nicht auf -> nicht tot, keine Suche', { h: kurz(await beurteileStaffel(zahl.ctx, werkOf({ titleDe: 'Zzz', episodes: 24 }), K)).h, n: zahl.urls.length }, { h: 'katalog', n: 1 })
  }
} finally {
  globalThis.setTimeout = echterTimeout
  echteUhr()
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  for (const f of fehler) console.error(`  ✖ ${f}`)
  console.error(`\n${fehler.length} Prüfung(en) verletzt.`)
  process.exit(1)
}
console.log('✓ check-lib-cr-und-trailer: ladeLabelKanaele, uploadsVon, loeseKanaeleAuf, holeStaffeln, sucheSerie, beurteileStaffel, slugKern, zurHandpruefung, videoAusJustwatch')
