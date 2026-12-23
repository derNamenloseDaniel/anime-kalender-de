/**
 * Direkte Tests für 17 bisher nur mittelbar geprüfte Funktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Teil C):
 * `beurteileVideo`, `beurteileOhneKandidat`, `filmUrteil`, `beurteileNebenausgabe` (`cr-offene-urteil.ts`),
 * `schreibtTonspurUrteil`, `mitWegVermerk`, `urteilsMeldung`, `urteilsZeilen` (`weg-entwerten.ts`),
 * `ersterStart`, `startOhneTermin`, `originaltonAm`, `jwZugeordnet` (`ohne-weg.ts`) und
 * `titelName`, `termineUeberschrift`, `sprachFeld`, `namenZeile`, `synopsenAbsatz` (`titel-seite.ts`).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kulisse: Crunchyroll-Abrufe nur über eine eingespeiste Fake-Funktion (`hol`), Schlaf als Attrappe, feste Uhr, Testkennungen ab 900000,
 * kein Zugriff auf `public/data`, kein Netz. Aufruf: `npm run check:logic`.
 */
import { festeUhr } from '../tools/feste-uhr.ts'
import type { Title } from '../shared/types.ts'

const echteUhr = festeUhr('2026-12-06T10:00:00Z')
// Diese Prüfung vergleicht die Länge der Pausen: ohne die Kürzung von check:logic (tools/lauf-tempo.mjs).
delete process.env.AK_PAUSE_HOECHSTENS_MS
const echterTimeout = globalThis.setTimeout
const schlaf: number[] = []
globalThis.setTimeout = ((f: () => void, ms?: number) => {
  schlaf.push(Number(ms))
  return echterTimeout(f, 0)
}) as typeof setTimeout

const fehler: string[] = []
/** Reihenfolge der Schlüssel zählt nicht; `undefined`-Felder gelten als fehlend. */
const stabil = (x: unknown): string =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )
const gleich = (name: string, ist: unknown, soll: unknown) => {
  if (stabil(ist) !== stabil(soll)) fehler.push(`${name}: ${stabil(ist)} statt ${stabil(soll)}`)
}

try {
  const urteil = await import('./lib/cr-offene-urteil.ts')
  const entwerten = await import('./lib/weg-entwerten.ts')
  const ohneWeg = await import('./lib/ohne-weg.ts')
  const seite = await import('./lib/titel-seite.ts')
  type Kontext = Parameters<typeof urteil.beurteileVideo>[0]
  type Katalogeintrag = Parameters<typeof urteil.filmUrteil>[0]
  const { beurteileVideo, beurteileOhneKandidat, filmUrteil, beurteileNebenausgabe } = urteil
  const { schreibtTonspurUrteil, mitWegVermerk, urteilsMeldung, urteilsZeilen } = entwerten
  const { ersterStart, startOhneTermin, originaltonAm, jwZugeordnet } = ohneWeg
  const { titelName, termineUeberschrift, sprachFeld, namenZeile, synopsenAbsatz } = seite

  // ================= weg-entwerten.ts =================
  const WEG_VERMERK_TEXT = 'Meldung „Seite nicht erreichbar“ gilt nicht für die ganze Adresse (kein Urteil zur Tonspur)'

  // schreibtTonspurUrteil: nur „weg“ schreibt kein Urteil.
  gleich('schreibtTonspurUrteil: dub -> ja', schreibtTonspurUrteil('dub'), true)
  gleich('schreibtTonspurUrteil: kein_dub -> ja', schreibtTonspurUrteil('kein_dub'), true)
  gleich('schreibtTonspurUrteil: weg -> nein', schreibtTonspurUrteil('weg'), false)

  // mitWegVermerk: Vermerk nur bei Teil-„weg“ ohne Urteil; leere Notiz ohne Doppelpunkt.
  gleich('mitWegVermerk: kein Teil-weg -> Notiz unverändert', mitWegVermerk('Notiz A', false), 'Notiz A')
  gleich('mitWegVermerk: kein Teil-weg, leere Notiz -> leer', mitWegVermerk('', false), '')
  gleich('mitWegVermerk: Teil-weg mit Notiz -> Vermerk, Doppelpunkt, Notiz', mitWegVermerk('Notiz A', true), `${WEG_VERMERK_TEXT}: Notiz A`)
  gleich('mitWegVermerk: Teil-weg ohne Notiz -> nur der Vermerk', mitWegVermerk('', true), WEG_VERMERK_TEXT)
  gleich('WEG_VERMERK: Wortlaut', entwerten.WEG_VERMERK, WEG_VERMERK_TEXT)

  // urteilsMeldung: leere Gruppe, letzte Meldung ohne „weg“, „weg“ zuletzt (jüngstes Nicht-weg nach Datum, dann ID).
  const m = (id: number, befund: string, gemeldet_am: string) => ({ id, befund, gemeldet_am })
  gleich('urteilsMeldung: leere Gruppe -> nichts', urteilsMeldung([]), undefined)
  gleich('urteilsMeldung: letzte ist dub -> sie selbst', urteilsMeldung([m(1, 'kein_dub', '2026-03-01'), m(2, 'dub', '2026-01-01')]), m(2, 'dub', '2026-01-01'))
  gleich('urteilsMeldung: letzte ist kein_dub (älteres Datum) -> sie selbst, nicht die jüngste nach Datum', urteilsMeldung([m(1, 'dub', '2026-05-01'), m(2, 'kein_dub', '2026-01-01')]), m(2, 'kein_dub', '2026-01-01'))
  gleich('urteilsMeldung: nur weg -> kein Urteil', urteilsMeldung([m(1, 'weg', '2026-01-01'), m(2, 'weg', '2026-02-01')]), undefined)
  gleich('urteilsMeldung: einzelnes weg -> kein Urteil', urteilsMeldung([m(1, 'weg', '2026-01-01')]), undefined)
  gleich('urteilsMeldung: weg zuletzt -> jüngeres Datum gewinnt', urteilsMeldung([m(1, 'dub', '2026-01-01'), m(2, 'kein_dub', '2026-03-01'), m(3, 'weg', '2026-04-01')]), m(2, 'kein_dub', '2026-03-01'))
  gleich('urteilsMeldung: weg zuletzt -> Datum schlägt höhere ID', urteilsMeldung([m(1, 'dub', '2026-03-05'), m(2, 'kein_dub', '2026-03-01'), m(3, 'weg', '2026-04-01')]), m(1, 'dub', '2026-03-05'))
  gleich('urteilsMeldung: gleiches Datum -> höhere ID (ID zuerst im Feld)', urteilsMeldung([m(7, 'dub', '2026-03-01'), m(3, 'kein_dub', '2026-03-01'), m(9, 'weg', '2026-04-01')]), m(7, 'dub', '2026-03-01'))
  gleich('urteilsMeldung: gleiches Datum -> höhere ID (ID zuletzt im Feld)', urteilsMeldung([m(3, 'kein_dub', '2026-03-01'), m(7, 'dub', '2026-03-01'), m(9, 'weg', '2026-04-01')]), m(7, 'dub', '2026-03-01'))
  gleich('urteilsMeldung: zwischen zwei weg liegt ein Urteil -> dieses', urteilsMeldung([m(1, 'weg', '2026-01-01'), m(2, 'dub', '2026-02-01'), m(3, 'weg', '2026-03-01')]), m(2, 'dub', '2026-02-01'))

  // urteilsZeilen: eine Zeile „dub: <bool>“ oder keine.
  gleich('urteilsZeilen: leere Gruppe -> keine Zeile', urteilsZeilen([]), [])
  gleich('urteilsZeilen: nur weg -> keine Zeile', urteilsZeilen([m(1, 'weg', '2026-01-01')]), [])
  gleich('urteilsZeilen: dub -> dub: true', urteilsZeilen([m(1, 'dub', '2026-01-01')]), ['  dub: true'])
  gleich('urteilsZeilen: kein_dub -> dub: false', urteilsZeilen([m(1, 'kein_dub', '2026-01-01')]), ['  dub: false'])
  gleich('urteilsZeilen: weg nach dub -> dub: true', urteilsZeilen([m(1, 'dub', '2026-01-01'), m(2, 'weg', '2026-02-01')]), ['  dub: true'])
  gleich('urteilsZeilen: weg nach kein_dub -> dub: false', urteilsZeilen([m(1, 'kein_dub', '2026-01-01'), m(2, 'weg', '2026-02-01')]), ['  dub: false'])

  // ================= ohne-weg.ts =================
  const HEUTE = '2026-12-06'
  const tm = (platform: string, date: string) => ({ titleId: 900001, platform, date })

  // ersterStart
  gleich('ersterStart: keine Termine -> nichts', ersterStart([], HEUTE), undefined)
  gleich('ersterStart: zwei künftige Streams -> der frühere (sortiert, nicht der erste der Liste)', ersterStart([tm('netflix', '2026-12-20'), tm('prime', '2026-12-10')], HEUTE), '2026-12-10')
  gleich('ersterStart: schon ein Stream erschienen -> nichts', ersterStart([tm('netflix', '2026-12-05'), tm('prime', '2026-12-10')], HEUTE), undefined)
  gleich('ersterStart: ein Stream am Stichtag selbst gilt noch als künftig', ersterStart([tm('netflix', '2026-12-06')], HEUTE), '2026-12-06')
  gleich('ersterStart: Stream gestern -> erschienen -> nichts', ersterStart([tm('netflix', '2026-12-05')], HEUTE), undefined)
  gleich('ersterStart: vergangener Disc-Termin zählt nicht, künftiger Stream gilt', ersterStart([tm('disc', '2026-01-01'), tm('netflix', '2026-12-10')], HEUTE), '2026-12-10')
  gleich('ersterStart: künftiger Disc-Termin allein ist kein Start', ersterStart([tm('disc', '2026-12-08')], HEUTE), undefined)
  gleich('ersterStart: Disc früher als Stream -> der Stream, nicht die Disc', ersterStart([tm('disc', '2026-12-07'), tm('crunchyroll', '2026-12-09')], HEUTE), '2026-12-09')

  // startOhneTermin
  const cartoon = { westlich: true as const, jpStart: '2026-12-18' }
  gleich('startOhneTermin: Cartoon, künftiger Start, kein Termin -> der Start', startOhneTermin(cartoon, [], HEUTE), '2026-12-18')
  gleich('startOhneTermin: Start am Stichtag -> der Start', startOhneTermin({ westlich: true, jpStart: '2026-12-06' }, [], HEUTE), '2026-12-06')
  gleich('startOhneTermin: Start gestern -> nichts', startOhneTermin({ westlich: true, jpStart: '2026-12-05' }, [], HEUTE), undefined)
  gleich('startOhneTermin: Anime (nicht westlich) -> nie', startOhneTermin({ jpStart: '2026-12-18' }, [], HEUTE), undefined)
  gleich('startOhneTermin: ohne Start -> nichts', startOhneTermin({ westlich: true }, [], HEUTE), undefined)
  gleich('startOhneTermin: Jahr und Monat ohne Tag -> nichts', startOhneTermin({ westlich: true, jpStart: '2026-12' }, [], HEUTE), undefined)
  gleich('startOhneTermin: Datum mit Zusatz hinten -> nichts', startOhneTermin({ westlich: true, jpStart: '2026-12-18T00:00' }, [], HEUTE), undefined)
  gleich('startOhneTermin: Datum mit Zusatz vorn -> nichts', startOhneTermin({ westlich: true, jpStart: 'x2026-12-18' }, [], HEUTE), undefined)
  gleich('startOhneTermin: Stream-Termin vorhanden -> nichts', startOhneTermin(cartoon, [tm('netflix', '2027-01-01')], HEUTE), undefined)
  gleich('startOhneTermin: nur Disc-Termin -> der Start', startOhneTermin(cartoon, [tm('disc', '2027-01-01')], HEUTE), '2026-12-18')

  // originaltonAm
  const hb = (extra: Record<string, unknown>) => ({ anilistId: 900001, platform: 'netflix', url: 'https://www.netflix.com/title/1', ...extra }) as Parameters<typeof originaltonAm>[0][number]
  gleich('originaltonAm: keine Belege -> nichts', originaltonAm([]), undefined)
  gleich('originaltonAm: ein Nein mit Datum -> dieser Tag', originaltonAm([hb({ dub: false, checkedAt: '2026-11-10' })]), '2026-11-10')
  gleich(
    'originaltonAm: zwei Neins -> der jüngste Tag, auch wenn er vorn steht',
    originaltonAm([hb({ dub: false, checkedAt: '2026-11-20' }), hb({ url: 'https://www.netflix.com/title/2', dub: false, checkedAt: '2026-11-10' })]),
    '2026-11-20',
  )
  gleich(
    'originaltonAm: zwei Neins -> der jüngste Tag, auch wenn er hinten steht',
    originaltonAm([hb({ dub: false, checkedAt: '2026-11-10' }), hb({ url: 'https://www.netflix.com/title/2', dub: false, checkedAt: '2026-11-20' })]),
    '2026-11-20',
  )
  gleich(
    'originaltonAm: ein Beleg sagt deutsch -> nichts (auch auf anderer Plattform)',
    originaltonAm([hb({ dub: false, checkedAt: '2026-11-10' }), hb({ platform: 'prime', url: 'https://www.amazon.de/dp/B1', dub: true, checkedAt: '2026-11-12' })]),
    undefined,
  )
  gleich('originaltonAm: nur ein Ja -> nichts', originaltonAm([hb({ dub: true, checkedAt: '2026-11-12' })]), undefined)
  gleich('originaltonAm: nicht verfügbar ist kein Originalton-Beleg', originaltonAm([hb({ dub: false, available: false, checkedAt: '2026-12-01' })]), undefined)
  gleich(
    'originaltonAm: Nein mit „nicht verfügbar“ (jünger) zählt nicht, das andere Nein trägt den Tag',
    originaltonAm([hb({ dub: false, available: false, checkedAt: '2026-12-01' }), hb({ url: 'https://www.netflix.com/title/2', dub: false, checkedAt: '2026-11-10' })]),
    '2026-11-10',
  )
  gleich('originaltonAm: Nein ohne Datum -> nichts', originaltonAm([hb({ dub: false })]), undefined)
  gleich(
    'originaltonAm: Nein ohne Datum und Nein mit Datum -> der Tag des datierten',
    originaltonAm([hb({ dub: false }), hb({ url: 'https://www.netflix.com/title/2', dub: false, checkedAt: '2026-11-10' })]),
    '2026-11-10',
  )
  gleich('originaltonAm: Nein nur über juengstesUrteil, ohne dub:false -> nichts', originaltonAm([hb({ juengstesUrteil: 'nein', checkedAt: '2026-11-10' })]), undefined)
  gleich(
    'originaltonAm: Zeile mit dub:false und deutschem Bereich (Urteil offen) auf Suchseite -> nichts, anderes Nein trägt den Tag',
    originaltonAm([
      hb({ url: 'https://www.netflix.com/search?q=x', dub: false, dubRanges: [{ dub: true }], checkedAt: '2026-12-01' }),
      hb({ url: 'https://www.netflix.com/title/2', dub: false, checkedAt: '2026-11-10' }),
    ]),
    '2026-11-10',
  )
  gleich('originaltonAm: nur „nicht verfügbar“ ohne dub-Angabe -> nichts', originaltonAm([hb({ available: false, checkedAt: '2026-11-10' })]), undefined)

  // jwZugeordnet
  const bef = (extra: Record<string, unknown> = {}) => ({ geprueftAm: '2026-12-01', jwId: 'J1', angebote: [], ...extra }) as Parameters<typeof jwZugeordnet>[0]
  gleich('jwZugeordnet: frischer Befund, Kennung frei -> ja', jwZugeordnet(bef(), new Set(), HEUTE), true)
  gleich('jwZugeordnet: Kennung gehört auch einem zweiten Titel -> nein', jwZugeordnet(bef(), new Set(['J1']), HEUTE), false)
  gleich('jwZugeordnet: nur eine andere Kennung geteilt -> ja', jwZugeordnet(bef(), new Set(['J2']), HEUTE), true)
  gleich('jwZugeordnet: kein Befund -> nein', jwZugeordnet(undefined, new Set(), HEUTE), false)
  gleich('jwZugeordnet: ohne Kennung -> nein', jwZugeordnet(bef({ jwId: undefined }), new Set(), HEUTE), false)
  gleich('jwZugeordnet: ohneTreffer -> nein', jwZugeordnet(bef({ ohneTreffer: true }), new Set(), HEUTE), false)
  gleich('jwZugeordnet: verfehlt -> nein', jwZugeordnet(bef({ verfehltAm: '2026-12-02' }), new Set(), HEUTE), false)
  gleich('jwZugeordnet: 27 Tage alt -> ja', jwZugeordnet(bef({ geprueftAm: '2026-11-09' }), new Set(), HEUTE), true)
  gleich('jwZugeordnet: 28 Tage alt -> nein', jwZugeordnet(bef({ geprueftAm: '2026-11-08' }), new Set(), HEUTE), false)

  // ================= titel-seite.ts =================
  const T = (extra: Record<string, unknown>) => ({ id: 900002, slug: 'der-slug', ...extra }) as unknown as Title
  gleich('titelName: deutscher Titel zuerst', titelName(T({ titleDe: 'De', titleEn: 'En', titleRomaji: 'Ro' })), 'De')
  gleich('titelName: ohne Deutsch der englische', titelName(T({ titleEn: 'En', titleRomaji: 'Ro' })), 'En')
  gleich('titelName: ohne Deutsch und Englisch der Romaji', titelName(T({ titleRomaji: 'Ro' })), 'Ro')
  gleich('titelName: ohne jeden Namen der Slug', titelName(T({})), 'der-slug')
  gleich('titelName: leerer deutscher Titel bleibt leer (?? statt ||)', titelName(T({ titleDe: '', titleEn: 'En' })), '')

  const hoch = T({ dubConfidence: 'high' })
  const sehrHoch = T({ dubConfidence: 'very-high' })
  const mittel = T({ dubConfidence: 'medium' })
  const wesPlain = T({ westlich: true, dubConfidence: 'high', streams: [{ platform: 'netflix', dub: true }] })
  const wesAbgeleitet = T({ westlich: true, streams: [{ platform: 'netflix', dub: true, dubAbgeleitet: true }] })
  const wesOhneStream = T({ westlich: true, dubConfidence: 'high' })
  const wesBelegt = T({ westlich: true, streams: [{ platform: 'netflix', dub: false }, { platform: 'prime', dub: true }] })
  const MIT = 'Alle Termine mit deutscher Synchronisation'
  gleich('termineUeberschrift: high -> mit Synchro', termineUeberschrift(hoch), MIT)
  gleich('termineUeberschrift: very-high -> mit Synchro', termineUeberschrift(sehrHoch), MIT)
  gleich('termineUeberschrift: medium -> neutral', termineUeberschrift(mittel), 'Alle Termine')
  gleich('termineUeberschrift: ohne Titel -> neutral', termineUeberschrift(undefined), 'Alle Termine')
  gleich('termineUeberschrift: Cartoon mit belegtem Dub-Stream -> mit Synchro', termineUeberschrift(wesBelegt), MIT)
  gleich('termineUeberschrift: Cartoon, Stream mit dub:true -> mit Synchro', termineUeberschrift(wesPlain), MIT)
  gleich('termineUeberschrift: Cartoon, abgeleiteter Dub -> neutral', termineUeberschrift(wesAbgeleitet), 'Alle Termine')
  gleich('termineUeberschrift: Cartoon ohne Streams (nur dubConfidence) -> neutral', termineUeberschrift(wesOhneStream), 'Alle Termine')

  gleich('sprachFeld: high -> de', sprachFeld(hoch), { inLanguage: 'de' })
  gleich('sprachFeld: very-high -> de', sprachFeld(sehrHoch), { inLanguage: 'de' })
  gleich('sprachFeld: medium -> kein Feld', sprachFeld(mittel), {})
  gleich('sprachFeld: kein Feld heißt: der Schlüssel fehlt ganz', Object.keys(sprachFeld(mittel)).length, 0)
  gleich('sprachFeld: ohne Titel -> kein Feld', sprachFeld(undefined), {})
  gleich('sprachFeld: Cartoon mit belegtem Dub -> de', sprachFeld(wesBelegt), { inLanguage: 'de' })
  gleich('sprachFeld: Cartoon, abgeleiteter Dub -> kein Feld', sprachFeld(wesAbgeleitet), {})

  const ZEILE = (inhalt: string) => `<p style="margin:0 0 1rem;color:#9aa5bd;">Auch bekannt als: ${inhalt}</p>`
  gleich('namenZeile: ohne Titel -> leer', namenZeile(undefined, 'X'), '')
  gleich('namenZeile: drei weitere Schreibweisen in fester Reihenfolge', namenZeile(T({ titleDe: 'A', titleEn: 'B', titleRomaji: 'C', titleNative: 'D' }), 'A'), ZEILE('B · C · D'))
  gleich('namenZeile: gezeigter Name nicht der erste -> alle anderen', namenZeile(T({ titleDe: 'A', titleEn: 'B' }), 'B'), ZEILE('A'))
  gleich('namenZeile: nur gleiche Namen (Groß/klein, Leerraum) -> leer', namenZeile(T({ titleDe: 'Abc', titleEn: ' abc ', titleRomaji: 'ABC' }), 'Abc'), '')
  gleich('namenZeile: doppelte Nebenname nur einmal', namenZeile(T({ titleDe: 'A', titleEn: 'B', titleRomaji: 'b' }), 'A'), ZEILE('B'))
  gleich('namenZeile: Namen werden maskiert', namenZeile(T({ titleDe: 'A', titleEn: 'Tom & <Jerry>' }), 'A'), ZEILE('Tom &amp; &lt;Jerry&gt;'))

  gleich('synopsenAbsatz: ohne Text -> leer', synopsenAbsatz(undefined), '')
  gleich(
    'synopsenAbsatz: Text maskiert, Quellenzeile unverändert dahinter',
    synopsenAbsatz({ text: 'A & B <i>', quelle: '<small>Q</small>' }),
    '<p style="margin:0 0 1.5rem;">A &amp; B &lt;i&gt;</p><small>Q</small>',
  )
  gleich('synopsenAbsatz: zweiter Text, leere Quelle', synopsenAbsatz({ text: 'Zwei "Wörter"', quelle: '' }), '<p style="margin:0 0 1.5rem;">Zwei &quot;Wörter&quot;</p>')

  // ================= cr-offene-urteil.ts =================
  const OBJ = 'https://beta-api.crunchyroll.com/content/v2/cms/objects/'
  const SEASONS = 'https://beta-api.crunchyroll.com/content/v2/cms/series/'
  const AM = '2026-12-06'
  type Antwort = { status: number; body: unknown }
  /** Fake-`hol`: Objekt-, Staffel- und Suchabrufe aus der Vorgabe; jeder Abruf wird mitgeschrieben. */
  const kontext = (
    opt: {
      objekt?: Antwort
      staffeln?: unknown[]
      suche?: unknown
      katalog?: Katalogeintrag[]
      titles?: unknown[]
      justwatch?: Record<string, unknown>
    } = {},
  ) => {
    const urls: string[] = []
    const ctx = {
      hol: async (u: string): Promise<Antwort> => {
        urls.push(u)
        if (u.startsWith(OBJ)) return opt.objekt ?? { status: 200, body: {} }
        if (u.startsWith(SEASONS)) return { status: 200, body: { data: opt.staffeln ?? [] } }
        return { status: 200, body: opt.suche ?? {} }
      },
      titles: opt.titles ?? [],
      katalogNachId: new Map((opt.katalog ?? []).map((k) => [k.id, k])),
      katalogNachSlug: new Map(),
      anisearch: {},
      justwatch: opt.justwatch ?? {},
      heuteIso: HEUTE,
      zurHand: [] as unknown[],
    } as unknown as Kontext & { zurHand: unknown[] }
    return { ctx, urls }
  }
  const werk = (extra: Record<string, unknown> = {}) => ({ id: 900010, titleDe: 'Werk Titel', format: 'TV', episodes: 12, ...extra }) as unknown as Title
  const objekt = (md: Record<string, unknown> | undefined, titel = 'Folge 1'): Antwort => ({ status: 200, body: { data: [{ title: titel, episode_metadata: md }] } })
  const kat = (id: string, titel: string, audio?: string[], folgen?: number): Katalogeintrag => ({ id, titel, audio, folgen });

  // ---- beurteileVideo ----
  {
    const { ctx, urls } = kontext({ objekt: { status: 404, body: null } })
    gleich('beurteileVideo: 404 an eigener Kennung -> tot', await beurteileVideo(ctx, 'V1', 'V1'), { herkunft: 'tot', geprueftAm: AM, grund: 'Videokennung V1 gibt es nicht mehr' })
    gleich('beurteileVideo: Abruf geht an die Objekt-Adresse mit locale', urls, [`${OBJ}V1?locale=de-DE`])
    gleich(
      'beurteileVideo: 404 an geliehener Kennung -> nur offen, Verweis bleibt',
      await beurteileVideo(ctx, 'V2', undefined),
      { herkunft: 'offen', geprueftAm: AM, grund: 'die von JustWatch genannte Kennung V2 gibt es nicht mehr' },
    )
  }
  {
    const { ctx } = kontext({ objekt: objekt({ audio_locale: 'de-DE', series_id: 'S1' }, 'Deutsche Folge') })
    gleich('beurteileVideo: Folge selbst deutsch -> video, dub, ohne Grund', await beurteileVideo(ctx, 'V1', undefined), { herkunft: 'video', dub: true, titel: 'Deutsche Folge', seriesId: 'S1', geprueftAm: AM })
    const nur = kontext({ objekt: objekt({ audio_locale: 'de-DE' }, 'Ohne Serie') })
    gleich('beurteileVideo: deutsche Folge ohne Serienkennung', await beurteileVideo(nur.ctx, 'V1', 'V1'), { herkunft: 'video', dub: true, titel: 'Ohne Serie', geprueftAm: AM })
  }
  {
    const md = { audio_locale: 'ja-JP', series_id: 'S2', versions: [{ audio_locale: 'en-US' }, { audio_locale: 'ja-JP' }, { audio_locale: 'en-US' }, {}] }
    const { ctx } = kontext({ objekt: objekt(md, 'Japanische Folge'), katalog: [kat('S2', 'Serie', ['de-DE'])] })
    gleich(
      'beurteileVideo: Fassungsliste ohne de-DE -> video, kein Dub (Dubletten und Lücken fallen weg, Serie mit de-DE ändert nichts)',
      await beurteileVideo(ctx, 'V1', undefined),
      {
        herkunft: 'video',
        dub: false,
        titel: 'Japanische Folge',
        seriesId: 'S2',
        audio: ['en-US', 'ja-JP'],
        geprueftAm: AM,
        grund: 'die Folge nennt ihre Fassungen selbst (en-US, ja-JP) — kein Deutsch darunter',
      },
    )
    const eine = kontext({ objekt: objekt({ audio_locale: 'ja-JP', series_id: 'S2', versions: [{ audio_locale: 'ja-JP' }] }) })
    gleich(
      'beurteileVideo: Fassungsliste mit nur einer Sprache -> trotzdem kein Deutsch (nicht erst ab zwei)',
      (await beurteileVideo(eine.ctx, 'V1', undefined)).audio,
      ['ja-JP'],
    )
  }
  {
    const md = { audio_locale: 'ja-JP', series_id: 'S3', versions: [{ audio_locale: 'ja-JP' }, { audio_locale: 'de-DE' }] }
    const { ctx } = kontext({ objekt: objekt(md), katalog: [kat('S3', 'Serie Drei', ['ja-JP', 'en-US'])] })
    gleich(
      'beurteileVideo: Fassungsliste nennt de-DE, Serie ohne de-DE -> Katalogurteil Nein',
      await beurteileVideo(ctx, 'V1', undefined),
      { herkunft: 'katalog', dub: false, titel: 'Serie Drei', seriesId: 'S3', audio: ['ja-JP', 'en-US'], geprueftAm: AM, grund: 'Video ja-JP, Serie „Serie Drei" ohne de-DE' },
    )
    const leer = kontext({ objekt: objekt({ audio_locale: 'ja-JP', series_id: 'S4', versions: [] }), katalog: [kat('S4', 'Serie Vier')] })
    gleich(
      'beurteileVideo: keine Fassungsliste, Serie ohne Tonangabe -> Katalogurteil Nein, audio fehlt',
      await beurteileVideo(leer.ctx, 'V1', undefined),
      { herkunft: 'katalog', dub: false, titel: 'Serie Vier', seriesId: 'S4', geprueftAm: AM, grund: 'Video ja-JP, Serie „Serie Vier" ohne de-DE' },
    )
    const ohneAudio = kontext({ objekt: objekt({ series_id: 'S4' }), katalog: [kat('S4', 'Serie Vier', ['ja-JP'])] })
    gleich('beurteileVideo: ohne audio_locale steht „—“ im Grund', (await beurteileVideo(ohneAudio.ctx, 'V1', undefined)).grund, 'Video —, Serie „Serie Vier" ohne de-DE')
  }
  {
    const md = { audio_locale: 'ja-JP', series_id: 'S5' }
    const { ctx } = kontext({ objekt: objekt(md), katalog: [kat('S5', 'Serie Fünf', ['ja-JP', 'de-DE'])] })
    gleich(
      'beurteileVideo: Serie führt Deutsch, Folge nicht -> offen, Serienkennung bleibt',
      await beurteileVideo(ctx, 'V1', undefined),
      { herkunft: 'offen', seriesId: 'S5', geprueftAm: AM, grund: 'Video ja-JP, aber die Serie führt Deutsch — eine andere Fassung kann es geben' },
    )
    const fremd = kontext({ objekt: objekt(md) })
    gleich(
      'beurteileVideo: Serie nicht im Katalog -> offen',
      await beurteileVideo(fremd.ctx, 'V1', undefined),
      { herkunft: 'offen', seriesId: 'S5', geprueftAm: AM, grund: 'Video ja-JP, Serie S5 nicht im deutschen Katalog' },
    )
    const ohneAlles = kontext({ objekt: { status: 200, body: {} } })
    gleich(
      'beurteileVideo: leere Antwort -> offen mit „—“ und „?“',
      await beurteileVideo(ohneAlles.ctx, 'V1', undefined),
      { herkunft: 'offen', geprueftAm: AM, grund: 'Video —, Serie ? nicht im deutschen Katalog' },
    )
    const deutschOhneAudio = kontext({ objekt: objekt({ series_id: 'S5' }), katalog: [kat('S5', 'Serie Fünf', ['de-DE'])] })
    gleich('beurteileVideo: Serie führt Deutsch, Folge ohne audio_locale -> „—“ im Grund', (await beurteileVideo(deutschOhneAudio.ctx, 'V1', undefined)).grund, 'Video —, aber die Serie führt Deutsch — eine andere Fassung kann es geben')
    const ohneSerie = kontext({ objekt: objekt({ audio_locale: 'ja-JP' }), katalog: [kat('S5', 'Serie Fünf', ['ja-JP'])] })
    gleich('beurteileVideo: Folge ohne Serienkennung findet keine Serie im Katalog', (await beurteileVideo(ohneSerie.ctx, 'V1', undefined)).grund, 'Video ja-JP, Serie ? nicht im deutschen Katalog')
  }

  // ---- beurteileOhneKandidat ----
  const anb = (...namen: (string | undefined)[]) => namen.map((anbieter) => ({ anbieter }))
  const jwKontext = (e: Record<string, unknown> | undefined, extra: { titles?: unknown[] } = {}) => kontext({ justwatch: e ? { '900010': e } : {}, ...extra })
  const URL_OK = 'https://www.crunchyroll.com/de/series/GXYZ/werk-titel'
  const ALT = { erstAm: '2026-09-01' }
  {
    const { ctx } = jwKontext({ ...ALT, angebote: anb('Netflix', 'Prime Video', 'Netflix', 'Disney+', 'Apple TV') })
    gleich(
      'beurteileOhneKandidat: JustWatch ohne Crunchyroll, nicht frisch -> tot (fünf Anbieter gezählt, drei verschiedene genannt)',
      beurteileOhneKandidat(ctx, URL_OK, werk()),
      { herkunft: 'tot', geprueftAm: AM, grund: 'im deutschen Katalog nicht geführt, und JustWatch nennt 5 Anbieter ohne Crunchyroll (Netflix, Prime Video, Disney+)' },
    )
    gleich('beurteileOhneKandidat: tot schreibt nichts in die Handliste', ctx.zurHand, [])
    const zwei = jwKontext({ ...ALT, angebote: anb('Netflix') })
    gleich('beurteileOhneKandidat: ein Anbieter -> tot, Grund mit 1', (beurteileOhneKandidat(zwei.ctx, URL_OK, werk()) as { grund: string }).grund, 'im deutschen Katalog nicht geführt, und JustWatch nennt 1 Anbieter ohne Crunchyroll (Netflix)')
  }
  {
    const { ctx } = jwKontext({ erstAm: '2026-12-01', jwPfad: '/de/serie/werk', angebote: anb('Netflix', 'Prime Video') })
    gleich(
      'beurteileOhneKandidat: JustWatch ohne Crunchyroll, frisch -> offen, zur Handprüfung',
      beurteileOhneKandidat(ctx, URL_OK, werk({ titleDe: 'Deutscher Name', titleEn: 'English' })),
      { herkunft: 'offen', geprueftAm: AM, grund: 'zur Handprüfung: nicht im deutschen Katalog, JustWatch ohne Crunchyroll' },
    )
    gleich('beurteileOhneKandidat: frisch -> ein Handeintrag mit Adresse, Pfad und Folgerung', ctx.zurHand, [
      { titleId: 900010, titel: 'Deutscher Name', plattform: 'crunchyroll', url: URL_OK, folgerung: 'nicht mehr da (nicht im deutschen Katalog, JustWatch ohne Crunchyroll)', jwPfad: '/de/serie/werk', seit: HEUTE },
    ])
    const grenze = jwKontext({ erstAm: '2026-11-08', angebote: anb('Netflix') })
    gleich('beurteileOhneKandidat: 28 Tage alt -> nicht mehr frisch -> tot', (beurteileOhneKandidat(grenze.ctx, URL_OK, werk()) as { herkunft: string }).herkunft, 'tot')
    const knapp = jwKontext({ erstAm: '2026-11-09', angebote: anb('Netflix') })
    gleich('beurteileOhneKandidat: 27 Tage alt -> noch frisch -> offen', (beurteileOhneKandidat(knapp.ctx, URL_OK, werk()) as { herkunft: string }).herkunft, 'offen')
  }
  const OFFEN_OHNE = { herkunft: 'offen', geprueftAm: AM, grund: 'keine Kennung in der Adresse, kein sicherer Treffer' }
  {
    const mitCr = jwKontext({ ...ALT, angebote: anb('Netflix', 'CRUNCHYROLL') })
    gleich('beurteileOhneKandidat: JustWatch nennt Crunchyroll (Großschrift) -> offen', beurteileOhneKandidat(mitCr.ctx, URL_OK, werk()), OFFEN_OHNE)
    const leer = jwKontext({ ...ALT, angebote: [] })
    gleich('beurteileOhneKandidat: JustWatch ohne Angebote -> kein Beleg, offen', beurteileOhneKandidat(leer.ctx, URL_OK, werk()), OFFEN_OHNE)
    const ohneEintrag = jwKontext(undefined)
    gleich('beurteileOhneKandidat: JustWatch kennt den Titel nicht -> offen', beurteileOhneKandidat(ohneEintrag.ctx, URL_OK, werk()), OFFEN_OHNE)
    const anderer = kontext({ justwatch: { '900099': { ...ALT, angebote: anb('Netflix') } } })
    gleich('beurteileOhneKandidat: Eintrag eines anderen Titels zählt nicht', beurteileOhneKandidat(anderer.ctx, URL_OK, werk()), OFFEN_OHNE)
  }
  {
    const TOT_ALT = { herkunft: 'tot', geprueftAm: AM, grund: 'Altadresse der Form „…-unbekannt-N" ohne Serienkennung; diese Seiten führen seit dem Umbau auf 404' }
    const k = () => jwKontext(undefined).ctx
    gleich('beurteileOhneKandidat: Altadresse am Ende -> tot', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-123456', werk()), TOT_ALT)
    gleich('beurteileOhneKandidat: Altadresse vor Schrägstrich -> tot', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-123456/folge', werk()), TOT_ALT)
    gleich('beurteileOhneKandidat: Altadresse vor Fragezeichen -> tot', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-123456?x=1', werk()), TOT_ALT)
    gleich('beurteileOhneKandidat: Altadresse vor Raute -> tot', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-123456#a', werk()), TOT_ALT)
    gleich('beurteileOhneKandidat: Altadresse, Großschrift -> tot', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-UNBEKANNT-77', werk()), TOT_ALT)
    gleich('beurteileOhneKandidat: Ziffern mit Buchstabe dahinter -> keine Altadresse', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-123a', werk()), OFFEN_OHNE)
    gleich('beurteileOhneKandidat: „unbekannt“ ohne Ziffern -> keine Altadresse', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt-', werk()), OFFEN_OHNE)
    gleich('beurteileOhneKandidat: „unbekannt“ ohne Bindestrich vor den Ziffern -> keine Altadresse', beurteileOhneKandidat(k(), 'https://www.crunchyroll.com/de/okko-unbekannt123', werk()), OFFEN_OHNE)
    const vorrang = jwKontext({ ...ALT, angebote: anb('Netflix') })
    gleich(
      'beurteileOhneKandidat: JustWatch-Befund geht der Altadresse vor (Grund nennt JustWatch)',
      (beurteileOhneKandidat(vorrang.ctx, 'https://www.crunchyroll.com/de/okko-unbekannt-5', werk()) as { grund: string }).grund.startsWith('im deutschen Katalog nicht geführt'),
      true,
    )
    const mitCr = jwKontext({ ...ALT, angebote: anb('Crunchyroll') })
    gleich('beurteileOhneKandidat: JustWatch mit Crunchyroll, Altadresse -> tot durch die Adresse', beurteileOhneKandidat(mitCr.ctx, 'https://www.crunchyroll.com/de/okko-unbekannt-5', werk()), TOT_ALT)
  }

  // ---- filmUrteil ----
  gleich(
    'filmUrteil: Film mit de-DE -> Katalogurteil Ja',
    filmUrteil({ id: 'F1', titel: 'Der Film', audio: ['ja-JP', 'de-DE'] }),
    { herkunft: 'katalog', dub: true, seriesId: 'F1', titel: 'Der Film', audio: ['ja-JP', 'de-DE'], geprueftAm: AM, grund: 'Filmeintrag „Der Film" im deutschen Katalog mit de-DE' },
  )
  gleich(
    'filmUrteil: Film ohne de-DE -> Katalogurteil Nein',
    filmUrteil({ id: 'F2', titel: 'Anderer Film', audio: ['ja-JP', 'en-US'] }),
    { herkunft: 'katalog', dub: false, seriesId: 'F2', titel: 'Anderer Film', audio: ['ja-JP', 'en-US'], geprueftAm: AM, grund: 'Filmeintrag „Anderer Film" im deutschen Katalog ohne de-DE' },
  )
  gleich(
    'filmUrteil: Film ohne Tonangabe -> Nein mit leerer Liste',
    filmUrteil({ id: 'F3', titel: 'Stummer Film' }),
    { herkunft: 'katalog', dub: false, seriesId: 'F3', titel: 'Stummer Film', audio: [], geprueftAm: AM, grund: 'Filmeintrag „Stummer Film" im deutschen Katalog ohne de-DE' },
  )

  // ---- beurteileNebenausgabe ----
  const K = kat('REIHE', 'Die Reihe')
  const st = (id: string, title: string, folgen: number | undefined, audio: string[]) => ({
    id,
    title,
    number_of_episodes: folgen,
    versions: audio.map((a) => ({ audio_locale: a })),
  })
  const tv = (id: number, episodes: number, extra: Record<string, unknown> = {}) => ({ id, franchiseId: 900500, format: 'TV', episodes, ...extra })
  const OVA = (extra: Record<string, unknown> = {}) => werk({ id: 900011, format: 'OVA', episodes: 1, franchiseId: 900500, titleDe: 'Die Reihe OVA', ...extra })
  const neben = (b: unknown) => b as { herkunft: string; dub?: boolean; seriesId?: string; titel?: string; audio?: string[]; grund?: string }
  {
    // Heart-Throb-Fall: die OVA steckt als Folge 13 im deutschen Block
    const { ctx, urls } = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE', 'ja-JP']), st('S2', 'Die Reihe (OVA)', 1, ['ja-JP'])], titles: [tv(900012, 12)] })
    gleich(
      'beurteileNebenausgabe: deutscher Block mit 13 gegen Hauptserie 12 + OVA 1 -> steckt darin, Ja',
      await beurteileNebenausgabe(ctx, URL_OK, OVA(), K),
      { herkunft: 'katalog', dub: true, seriesId: 'S1', titel: 'Die Reihe (German Dub)', audio: ['de-DE', 'ja-JP'], geprueftAm: AM, grund: '„Die Reihe (German Dub)" führt 13 deutsche Folgen, mehr als die Hauptserie — das OVA steckt darin' },
    )
    gleich('beurteileNebenausgabe: ein Staffelabruf genügt', urls, [`${SEASONS}REIHE/seasons?locale=de-DE`])
  }
  {
    const alt = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Grenze Summe — Block 13, Hauptserie 12, eigene Folgen 1 -> trägt mit', neben(await beurteileNebenausgabe(alt.ctx, URL_OK, OVA(), K)).herkunft, 'katalog')
    const zuViel = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 14, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Block 14 gegen 12 + 1 -> trägt nicht mit', neben(await beurteileNebenausgabe(zuViel.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const zwei = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 14, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Block 14 gegen 12 + 2 Folgen -> trägt mit', neben(await beurteileNebenausgabe(zwei.ctx, URL_OK, OVA({ episodes: 2 }), K)).herkunft, 'katalog')
    const ohneZahl = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 14, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Werk ohne Folgenzahl zählt als eine Folge -> 14 gegen 12 reicht nicht', neben(await beurteileNebenausgabe(ohneZahl.ctx, URL_OK, OVA({ episodes: undefined }), K)).herkunft, 'offen')
    const ohneZahl13 = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Werk ohne Folgenzahl zählt als eine Folge -> 13 gegen 12 trägt mit', neben(await beurteileNebenausgabe(ohneZahl13.ctx, URL_OK, OVA({ episodes: undefined }), K)).herkunft, 'katalog')
    const zweiHaupt = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12), tv(900014, 24)] })
    gleich('beurteileNebenausgabe: zwei Hauptserien (12, 24), nur eine passt zur Summe -> trägt mit (some, nicht every)', neben(await beurteileNebenausgabe(zweiHaupt.ctx, URL_OK, OVA(), K)).herkunft, 'katalog')
    const gleichHaupt = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 12, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Block so groß wie die Hauptserie (Differenz 0) -> trägt nichts mit', neben(await beurteileNebenausgabe(gleichHaupt.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    // DxD „Hero": 13 Folgen ist selbst eine Hauptserie
    const hero = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12), tv(900013, 13)] })
    gleich('beurteileNebenausgabe: Block ist selbst eine Hauptserie (13 neben 12) -> trägt nichts mit', neben(await beurteileNebenausgabe(hero.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const fremdeReihe = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12, { franchiseId: 900999 })] })
    gleich('beurteileNebenausgabe: Hauptserie aus fremder Reihe zählt nicht', neben(await beurteileNebenausgabe(fremdeReihe.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const ona = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900012, 12, { format: 'ONA' })] })
    gleich('beurteileNebenausgabe: ONA zählt als Hauptserie', neben(await beurteileNebenausgabe(ona.ctx, URL_OK, OVA(), K)).herkunft, 'katalog')
    const dasWerk = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', 13, ['de-DE'])], titles: [tv(900011, 12)] })
    gleich('beurteileNebenausgabe: das Werk selbst zählt nicht als eigene Hauptserie', neben(await beurteileNebenausgabe(dasWerk.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const nurJa = kontext({ staffeln: [st('S1', 'Die Reihe (Japanese)', 13, ['ja-JP'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Block ohne de-DE trägt nichts mit', neben(await beurteileNebenausgabe(nurJa.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const ohneFolgen = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub)', undefined, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: Block ohne Folgenzahl trägt nichts mit', neben(await beurteileNebenausgabe(ohneFolgen.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const zweiBloecke = kontext({ staffeln: [st('S1', 'Die Reihe (German Dub A)', 13, ['de-DE']), st('S2', 'Die Reihe (German Dub B)', 13, ['de-DE'])], titles: [tv(900012, 12)] })
    gleich('beurteileNebenausgabe: zwei passende Blöcke -> kein Urteil aus der Summe', neben(await beurteileNebenausgabe(zweiBloecke.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
  }
  {
    // eigene Staffel mit der Ausgabenart im Titel
    const ohneDe = kontext({ staffeln: [st('S1', 'Die Reihe', 12, ['de-DE']), st('S2', 'Die Reihe (OVA)', 1, ['ja-JP'])] })
    gleich(
      'beurteileNebenausgabe: genau eine (OVA)-Staffel ohne de-DE -> Katalogurteil Nein',
      await beurteileNebenausgabe(ohneDe.ctx, URL_OK, OVA(), K),
      { herkunft: 'katalog', dub: false, seriesId: 'S2', titel: 'Die Reihe (OVA)', audio: ['ja-JP'], geprueftAm: AM, grund: 'Crunchyroll führt „Die Reihe (OVA)" als eigene Staffel ohne de-DE' },
    )
    const mitDe = kontext({ staffeln: [st('S1', 'Die Reihe', 12, ['de-DE']), st('S2', 'Die Reihe (OVA)', 1, ['ja-JP', 'de-DE'])] })
    gleich(
      'beurteileNebenausgabe: genau eine (OVA)-Staffel mit de-DE -> Katalogurteil Ja',
      await beurteileNebenausgabe(mitDe.ctx, URL_OK, OVA(), K),
      { herkunft: 'katalog', dub: true, seriesId: 'S2', titel: 'Die Reihe (OVA)', audio: ['ja-JP', 'de-DE'], geprueftAm: AM, grund: 'Crunchyroll führt „Die Reihe (OVA)" als eigene Staffel mit de-DE' },
    )
    const zweiOva = kontext({ staffeln: [st('S1', 'Die Reihe (OVA 1)', 1, ['ja-JP']), st('S2', 'Die Reihe (OVA 2)', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: zwei OVA-Staffeln -> entscheidet nichts, offen', neben(await beurteileNebenausgabe(zweiOva.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const stumm = kontext({ staffeln: [st('S2', 'Die Reihe (OVA)', 1, [])] })
    gleich('beurteileNebenausgabe: OVA-Staffel ohne Fassungsliste ist Schweigen, kein Nein -> offen', neben(await beurteileNebenausgabe(stumm.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const nova = kontext({ staffeln: [st('S2', 'Nova Staffel', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: „Nova“ ist keine OVA (Wortgrenze) -> offen', neben(await beurteileNebenausgabe(nova.ctx, URL_OK, OVA(), K)).herkunft, 'offen')
    const klein = kontext({ staffeln: [st('S2', 'Die Reihe (ova)', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: Groß-/Kleinschreibung ist egal', neben(await beurteileNebenausgabe(klein.ctx, URL_OK, OVA(), K)).herkunft, 'katalog')
    const sonder = kontext({ staffeln: [st('S2', 'Die Reihe Specials', 2, ['ja-JP', 'de-DE'])] })
    gleich(
      'beurteileNebenausgabe: SPECIAL sucht „Specials“ im Staffeltitel -> Ja',
      await beurteileNebenausgabe(sonder.ctx, URL_OK, OVA({ format: 'SPECIAL' }), K),
      { herkunft: 'katalog', dub: true, seriesId: 'S2', titel: 'Die Reihe Specials', audio: ['ja-JP', 'de-DE'], geprueftAm: AM, grund: 'Crunchyroll führt „Die Reihe Specials" als eigene Staffel mit de-DE' },
    )
    const sonderOva = kontext({ staffeln: [st('S2', 'Die Reihe (OVA)', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: SPECIAL findet keine OVA-Staffel -> offen', neben(await beurteileNebenausgabe(sonderOva.ctx, URL_OK, OVA({ format: 'SPECIAL' }), K)).herkunft, 'offen')
    const sonderEin = kontext({ staffeln: [st('S2', 'Die Reihe Special', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: „Special“ im Singular passt ebenfalls', neben(await beurteileNebenausgabe(sonderEin.ctx, URL_OK, OVA({ format: 'SPECIAL' }), K)).herkunft, 'katalog')
    const film = kontext({ staffeln: [st('S2', 'Die Reihe (OVA)', 1, ['ja-JP'])] })
    gleich('beurteileNebenausgabe: Film sucht keine eigene Staffel -> offen', neben(await beurteileNebenausgabe(film.ctx, URL_OK, OVA({ format: 'MOVIE' }), K)).herkunft, 'offen')
  }
  {
    // Reihe führt das Werk nachweislich nicht: Staffelsumme gleich Katalogzahl, keine Staffel mit Filmlänge, Suche ohne Alternative
    const staffeln = [st('S1', 'Die Reihe', 12, ['de-DE'])]
    const { ctx, urls } = kontext({ staffeln, katalog: [kat('REIHE', 'Die Reihe', ['de-DE'], 12)] })
    schlaf.length = 0
    gleich(
      'beurteileNebenausgabe: Reihe führt den Film nicht -> tot mit Grund der Reihe',
      await beurteileNebenausgabe(ctx, URL_OK, OVA({ format: 'MOVIE', episodes: undefined, titleDe: 'Zielfilm' }), K),
      { herkunft: 'tot', seriesId: 'REIHE', titel: 'Die Reihe', geprueftAm: AM, grund: 'die Reihe führt 1 Staffeln, keine als MOVIE und keine andere mit 1 Folge(n) — das Werk steht unter dieser Adresse nicht' },
    )
    gleich('beurteileNebenausgabe: tot — ein Staffelabruf, dann die Suche nach dem Werknamen, 700 ms Pause', {
      urls: urls.map((u) => u.replace(/^https:\/\/beta-api\.crunchyroll\.com\/content\/v2\//, '')),
      schlaf,
    }, {
      urls: ['cms/series/REIHE/seasons?locale=de-DE', 'discover/search?q=zielfilm&n=8&type=series,movie_listing&locale=de-DE'],
      schlaf: [700],
    })
    const andersWo = kontext({ staffeln, katalog: [kat('REIHE', 'Die Reihe', ['de-DE'], 12)], suche: { data: [{ items: [{ id: 'ANDERS', title: 'Die Reihe Zielfilm' }] }] } })
    gleich('beurteileNebenausgabe: Suche nennt Eintrag, der es sein könnte -> nicht tot', neben(await beurteileNebenausgabe(andersWo.ctx, URL_OK, OVA({ format: 'MOVIE', episodes: undefined, titleDe: 'Zielfilm' }), K)).herkunft, 'offen')
  }
  {
    // JustWatch trägt die Entscheidung, wenn die Reihe nichts sagt
    const jwId = '900011'
    const alt = kontext({ justwatch: { [jwId]: { ...ALT, angebote: anb('Netflix', 'Prime Video', 'Netflix', 'Disney+', 'Apple TV') } } })
    gleich(
      'beurteileNebenausgabe: JustWatch ohne Crunchyroll, nicht frisch -> tot',
      await beurteileNebenausgabe(alt.ctx, URL_OK, OVA({ format: 'MOVIE' }), K),
      {
        herkunft: 'tot',
        seriesId: 'REIHE',
        titel: 'Die Reihe',
        geprueftAm: AM,
        grund: 'die Adresse zeigt auf die Reihe „Die Reihe", das MOVIE steht nicht im deutschen Katalog, und JustWatch nennt 5 Anbieter ohne Crunchyroll (Netflix, Prime Video, Disney+)',
      },
    )
    const frisch = kontext({ justwatch: { [jwId]: { erstAm: '2026-12-01', jwPfad: '/de/film/x', angebote: anb('Netflix') } } })
    gleich(
      'beurteileNebenausgabe: JustWatch ohne Crunchyroll, frisch -> offen, zur Handprüfung',
      await beurteileNebenausgabe(frisch.ctx, URL_OK, OVA({ format: 'MOVIE' }), K),
      { herkunft: 'offen', geprueftAm: AM, grund: 'zur Handprüfung: Reihe „Die Reihe", Werk nicht im Katalog, JustWatch ohne Crunchyroll' },
    )
    gleich('beurteileNebenausgabe: frisch -> Handeintrag mit Folgerung und Pfad', frisch.ctx.zurHand.map((h) => [(h as { folgerung: string }).folgerung, (h as { jwPfad?: string }).jwPfad]), [['nicht mehr da (Reihe „Die Reihe", Werk nicht im Katalog, JustWatch ohne Crunchyroll)', '/de/film/x']])
    const grenze = kontext({ justwatch: { [jwId]: { erstAm: '2026-11-08', angebote: anb('Netflix') } } })
    gleich('beurteileNebenausgabe: 28 Tage alt -> nicht mehr frisch -> tot', neben(await beurteileNebenausgabe(grenze.ctx, URL_OK, OVA({ format: 'MOVIE' }), K)).herkunft, 'tot')
    const knapp = kontext({ justwatch: { [jwId]: { erstAm: '2026-11-09', angebote: anb('Netflix') } } })
    gleich('beurteileNebenausgabe: 27 Tage alt -> noch frisch -> offen', neben(await beurteileNebenausgabe(knapp.ctx, URL_OK, OVA({ format: 'MOVIE' }), K)).herkunft, 'offen')
    const mitCr = kontext({ justwatch: { [jwId]: { ...ALT, angebote: anb('Netflix', 'Crunchyroll') } } })
    gleich(
      'beurteileNebenausgabe: JustWatch nennt Crunchyroll -> offen („ist die Reihe, MOVIE ist eine eigene Ausgabe“)',
      await beurteileNebenausgabe(mitCr.ctx, URL_OK, OVA({ format: 'MOVIE' }), K),
      { herkunft: 'offen', seriesId: 'REIHE', titel: 'Die Reihe', geprueftAm: AM, grund: '„Die Reihe" ist die Reihe, MOVIE ist eine eigene Ausgabe' },
    )
    const keinJw = kontext()
    gleich(
      'beurteileNebenausgabe: ohne JustWatch-Eintrag -> offen, Format im Grund',
      await beurteileNebenausgabe(keinJw.ctx, URL_OK, OVA({ format: 'SPECIAL' }), K),
      { herkunft: 'offen', seriesId: 'REIHE', titel: 'Die Reihe', geprueftAm: AM, grund: '„Die Reihe" ist die Reihe, SPECIAL ist eine eigene Ausgabe' },
    )
    const leerJw = kontext({ justwatch: { [jwId]: { ...ALT, angebote: [] } } })
    gleich('beurteileNebenausgabe: JustWatch ohne Angebote -> kein Beleg, offen', neben(await beurteileNebenausgabe(leerJw.ctx, URL_OK, OVA({ format: 'MOVIE' }), K)).herkunft, 'offen')
  }
} finally {
  globalThis.setTimeout = echterTimeout
  echteUhr()
}

if (fehler.length) {
  for (const f of fehler) console.error(`  ✖ ${f}`)
  console.error(`\n${fehler.length} Prüfung(en) verletzt.`)
  process.exit(1)
}
console.log(
  '✓ check-lib-direkt-c: beurteileVideo, beurteileOhneKandidat, filmUrteil, beurteileNebenausgabe, schreibtTonspurUrteil, mitWegVermerk, urteilsMeldung, urteilsZeilen, ersterStart, startOhneTermin, originaltonAm, jwZugeordnet, titelName, termineUeberschrift, sprachFeld, namenZeile, synopsenAbsatz',
)
