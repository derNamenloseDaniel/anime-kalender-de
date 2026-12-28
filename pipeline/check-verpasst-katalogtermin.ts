/**
 * „Verpasst?“, wenn der Kalender weniger weiß als die Titelansicht (28.12.2026): Ein Titel, der nur „im Angebot seit“ einem Tag ist, stand gar nicht da
 * (One Punch Man, 303 Titel), und Folgen ohne eigenen Termin fehlten in der Zahl (Ranma 1/2 Staffel 3: „11 von 12“, ohne dass etwas gesehen war).
 * Dazu die Zeile auf der Karte: Sie nennt keinen Tag, der nicht zu allen Folgen gehört.
 */
import assert from 'node:assert/strict'
import type { PlatformId, ReleaseEvent, ReleaseType, Release, Title } from '../shared/types.ts'
import { wasUndWann } from '../web/src/components/verpasst/VerpasstKarte.tsx'
import '../web/src/lib/i18n-spaet.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { ordneVerpasst, verpasstTag, type Verfuegbar, type VerpasstEintrag } from '../web/src/lib/verpasst.ts'
import { verfuegbarLautPanel } from '../web/src/lib/verpasst-stream.ts'

const HEUTE = '2026-12-07'
const JETZT = '18:00'

let n = 0
const termin = (titleId: number, date: string, platform: PlatformId, extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({
  id: `k${++n}`,
  releaseSlug: `r${titleId}-${platform}`,
  titleId,
  date,
  platform,
  releaseType: (extra.releaseType ?? 'weekly') as ReleaseType,
  name: `Titel ${titleId}`,
  ...extra,
})
const angebot = (titleId: number, date = '2026-11-25', extra: Partial<ReleaseEvent> = {}) =>
  termin(titleId, date, 'disneyplus', { releaseType: 'batch', episodeCount: 12, imAngebot: true, ...extra })
const folgen = (titleId: number, von: number, bis: number, ersterTag: number, platform: PlatformId = 'netflix') =>
  Array.from({ length: bis - von + 1 }, (_, i) => termin(titleId, `2026-11-${String(ersterTag + i).padStart(2, '0')}`, platform, { episode: von + i }))
const da = (anzahl: number, wo: string[], extra: Partial<NonNullable<ReturnType<Verfuegbar>>> = {}): Verfuegbar => () => ({ folgen: anzahl, wo, film: false, imStream: wo.length > 0, ...extra })

function karte(termine: ReleaseEvent[], verfuegbar: Verfuegbar, bis = 0, heute = HEUTE): VerpasstEintrag | undefined {
  const id = termine[0]!.titleId
  return ordneVerpasst(termine, new Set([id]), bis ? { [id]: bis } : {}, heute, JETZT, verfuegbar)[0]
}
const zeile = (e: VerpasstEintrag | undefined) => e && wasUndWann(e, '2026', translate)
const kurz = (e: VerpasstEintrag | undefined) => e && [e.bereich, e.folgen, e.anzahl, e.tage.length, e.wo.join('/'), e.allesGesehen]

/* Nur „im Angebot seit“: Der Titel steht unter „Schon im Katalog“, ohne den Tag zu nennen, und bleibt, bis alles gesehen ist. */
{
  const stream = da(12, ['Disney+'])
  assert.deepEqual(kurz(karte([angebot(900400)], stream)), ['katalog', [1, 12], 12, 0, 'Disney+', 12], '„im Angebot seit“ mit deutschem Stream')
  assert.equal(zeile(karte([angebot(900400)], stream)), 'Folgen 1–12', 'kein Tag: „seit spätestens“ ist kein Erscheinungstag')
  assert.equal(verpasstTag(karte([angebot(900400, HEUTE, { time: '00:00' })], stream)!, HEUTE), undefined, 'heute ins Angebot gekommen: trotzdem kein „Heute“')
  assert.deepEqual(karte([angebot(900400)], stream, 11)?.folgen, [12, 12], 'elf gesehen, eine offen')
  assert.equal(karte([angebot(900400)], stream, 12), undefined, 'alles gesehen: weg')
  assert.equal(karte([angebot(900400, '2026-12-08')], stream), undefined, 'der Termin steht noch aus: nicht im Reiter')
  /* Stapel mit angenommener Folgenzahl (8 der 303): wie „im Angebot seit“. */
  assert.equal(karte([termin(900401, '2026-11-20', 'crunchyroll', { releaseType: 'batch', episodeCount: 12, episodeCountAssumed: true })], stream)?.bereich, 'katalog')
}
/* Ohne belegten deutschen Weg bleibt der Titel weg. */
{
  assert.equal(karte([angebot(900402)], () => undefined), undefined, 'die Titelansicht nennt nichts Deutsches')
  assert.equal(karte([angebot(900402)], da(12, [])), undefined, 'kein deutscher Stream')
  assert.equal(karte([angebot(900402)], da(0, ['Disney+'])), undefined, 'keine deutsche Folge')
}

/* Folgen ohne eigenen Termin zählen mit: Folge 1 ohne Termin, 2 bis 12 mit. */
{
  const ranma = folgen(900410, 2, 12, 10)
  const stream = da(12, ['Netflix'])
  const e = karte(ranma, stream)
  assert.deepEqual(kurz(e), ['mehrmals', [1, 12], 12, 11, 'Netflix', 12], 'zwölf offen, nicht elf')
  assert.equal(zeile(e), 'Folgen 1–12 · zuletzt 20.11.', 'nicht „seit 10.11.“: Folge 1 kam vorher')
  assert.equal(wasUndWann(e!, '2027', translate), 'Folgen 1–12 · zuletzt 20.11.2026', 'im neuen Jahr mit Jahreszahl')
  const nachEins = karte(ranma, stream, 1)
  assert.deepEqual(kurz(nachEins), ['mehrmals', [2, 12], 11, 11, 'Netflix', 12], 'Folge 1 gesehen: nur noch Folgen mit Termin')
  assert.equal(zeile(nachEins), 'Folgen 2–12 · seit 10.11.', 'alle mit Termin: „seit“ stimmt')
}
/* Ein einziger Termin, davor ein ganzer Katalog: mehrere Termine, letzter Tag, beide Anbieter. */
{
  const stapel = termin(900411, '2026-11-15', 'rtlplus', { releaseType: 'batch', episodeCount: 12, ersteFolge: 13 } as Partial<ReleaseEvent>)
  const e = karte([stapel], da(24, ['Netflix', 'RTL+']))
  assert.deepEqual(kurz(e), ['mehrmals', [1, 24], 24, 1, 'RTL+/Netflix', 24])
  assert.equal(zeile(e), 'Folgen 1–24 · zuletzt 15.11.')
  assert.deepEqual(kurz(karte([stapel], da(24, ['Netflix', 'RTL+']), 12)), ['einmal', [13, 24], 12, 1, 'RTL+', 24], 'ab Folge 13 kam alles an einem Tag')
}
/* Genannt werden nur Anbieter mit Ungesehenem, auch mitten in einem Stapel. */
{
  const zwei = [termin(900415, '2026-11-10', 'crunchyroll', { episode: 1 }), termin(900415, '2026-11-17', 'netflix', { episode: 2 })]
  assert.deepEqual(karte(zwei, () => undefined, 1)?.wo, ['Netflix'], 'Folge 1 gesehen: Crunchyroll hat nichts Neues')
  const stapel = termin(900415, '2026-11-15', 'rtlplus', { releaseType: 'batch', episodeCount: 12, ersteFolge: 13 } as Partial<ReleaseEvent>)
  assert.deepEqual([karte([stapel], () => undefined, 15)?.folgen, karte([stapel], () => undefined, 15)?.wo], [[16, 24], ['RTL+']])
}
/* Der Kalender ist weiter als die Titelansicht (Beyblade X): Lücken zwischen beiden zählen nicht mit. */
{
  const e = karte(folgen(900412, 7, 9, 10), da(5, ['Disney+']))
  assert.deepEqual(kurz(e), ['mehrmals', [1, 9], 8, 3, 'Netflix/Disney+', 9], '1–5 und 7–9 offen, 6 kennt niemand')
}
/* Die Wege nennen Deutsch erst ab Folge 4: davor wird nichts behauptet. */
{
  assert.deepEqual(kurz(karte(folgen(900413, 6, 8, 10), da(8, ['Netflix'], { ab: 4 }))), ['mehrmals', [4, 8], 5, 3, 'Netflix', 8])
  assert.deepEqual(kurz(karte(folgen(900413, 6, 8, 10), da(8, ['Netflix'], { ab: 6 }))), ['mehrmals', [6, 8], 3, 3, 'Netflix', 8], 'nichts kommt dazu')
}
/* Die Titelansicht kennt mehr als der neueste Termin (Oshi no Ko: Folge 1 neu bei Joyn, alle 11 bei Crunchyroll): kein Tag, der für den Rest falsch wäre. */
{
  const joyn = [termin(900414, '2026-12-06', 'joyn', { episode: 1 })]
  const e = karte(joyn, da(11, ['Crunchyroll', 'Prime Video']))
  assert.deepEqual(kurz(e), ['katalog', [1, 11], 11, 0, 'Crunchyroll/Prime Video', 11])
  assert.equal(zeile(e), 'Folgen 1–11')
  assert.deepEqual(kurz(karte(joyn, da(11, []))), ['einmal', [1, 1], 1, 1, 'Joyn', 1], 'ohne deutschen Stream zählt nur der Termin')
  assert.deepEqual(kurz(karte(joyn, da(1, ['Joyn']))), ['einmal', [1, 1], 1, 1, 'Joyn', 1], 'gleich weit: der Termin bleibt')
}

/* Der echte Weg über die Titelansicht: `ab` kommt aus den deutschen Bereichen, Wege ohne Deutsch zählen nicht. */
{
  const titel = (streams: unknown[]) => ({ id: 900420, slug: 'x', titleRomaji: 'X', format: 'TV', episodes: 12, genres: [], keywords: [], streams, jpStatus: 'FINISHED' }) as unknown as Title
  const frage = (streams: unknown[], bis = 0) =>
    verfuegbarLautPanel({ titleById: new Map([[900420, titel(streams)]]), releasesByTitle: new Map<number, Release[]>() }, HEUTE, JETZT)(900420, bis)
  const weg = (platform: string, dubRanges?: [number, number, boolean][]) => ({ platform, url: 'https://example.org', dub: true, ...(dubRanges && { dubRanges: dubRanges.map(([from, to, dub]) => ({ from, to, dub })) }) })
  assert.equal(frage([weg('netflix', [[1, 3, false], [4, 12, true]])])?.ab, 4, 'erst ab Folge 4 deutsch')
  assert.equal(frage([weg('netflix', [[4, 12, true]]), weg('crunchyroll')])?.ab, 1, 'ein Weg ohne Bereiche führt den ganzen Titel')
  assert.equal(frage([weg('netflix', [[4, 12, true]]), weg('crunchyroll', [[2, 12, true]])])?.ab, 2, 'der früheste zählt')
  assert.equal(frage([weg('netflix', [[1, 3, true], [6, 12, true]])], 3)?.ab, 6, 'nach Folge 3 geht es mit 6 weiter')
  assert.equal(frage([weg('netflix', [[4, 12, true]])], 5)?.ab, 6, 'mitten im Bereich: ab der ersten ungesehenen')
  assert.equal(frage([{ ...weg('netflix', [[4, 12, true]]) }, { ...weg('youtube'), dub: false }])?.ab, 4, 'ein Weg ohne Deutsch zählt nicht')

  /* Gemerkt wird je Titel, Minute und Releases: Eine Folge, die gerade erscheint, steht in der nächsten Minute da. */
  const eins = titel([weg('netflix')])
  const releases = (tag: string): Release[] =>
    [{ slug: 'r', titleId: 900420, platform: 'netflix', releaseType: 'weekly', confidence: 'confirmed', sources: [], schedule: { firstEpisodeDate: tag, episodeCount: 4, rhythm: 'weekly', time: '18:00' } }] as unknown as Release[]
  const daten = (liste: Release[]) => ({ titleById: new Map([[900420, eins]]), releasesByTitle: new Map([[900420, liste]]) })
  const liste = releases('2026-11-30')
  assert.equal(verfuegbarLautPanel(daten(liste), HEUTE, '17:59')(900420, 0)?.folgen, 1, 'eine Minute vor Folge 2')
  assert.equal(verfuegbarLautPanel(daten(liste), HEUTE, '18:00')(900420, 0)?.folgen, 2, 'Folge 2 ist da')
  assert.equal(verfuegbarLautPanel(daten(releases('2026-11-23')), HEUTE, '18:00')(900420, 0)?.folgen, 3, 'neue Releases zum selben Titel, dieselbe Minute')

  /* Zweimal dieselbe Frage rechnet nur einmal: gezählt an den Zugriffen auf `episodes`. */
  let gelesen = 0
  const gezaehlt = Object.defineProperty(titel([weg('netflix')]), 'episodes', { enumerable: true, get: () => (gelesen++, 12) })
  const zweimal = { titleById: new Map([[900420, gezaehlt]]), releasesByTitle: new Map([[900420, liste]]) }
  verfuegbarLautPanel(zweimal, HEUTE, '18:00')(900420, 0)
  const einmal = gelesen
  assert.deepEqual(verfuegbarLautPanel(zweimal, HEUTE, '18:00')(900420, 1), { folgen: 2, wo: ['Netflix'], ab: 2, film: false, imStream: true }, 'anderer Stand des Nutzers aus demselben Merker')
  assert.ok(einmal > 0 && gelesen === einmal, `beim zweiten Zeichnen neu gerechnet: ${einmal} → ${gelesen}`)

  /* Bereiche, Stichzeit und Fehlendes gehen bis in die Zählung durch. */
  const folge1 = (uhr: string, bis: number) =>
    verfuegbarLautPanel({ titleById: new Map([[900420, titel([weg('netflix', [[1, 1, true]])])]]), releasesByTitle: new Map([[900420, liste]]) }, HEUTE, uhr)(900420, bis)
  assert.deepEqual([folge1('18:00', 1)?.wo, folge1('17:59', 1)?.wo], [['Netflix'], []], 'Folge 2 am Weg erst ab 18:00, Folge 1 ist gesehen')
  assert.equal('ab' in folge1('18:00', 2)!, false, 'kein Weg mit weiteren Folgen: kein ab')
  assert.equal(frage([weg('netflix', [[1, 3, true], [4, 12, false]])])?.folgen, 3, 'die ersten drei von zwölf deutsch')
  const nurFrueher = { ...titel([]), entfernteStreams: [weg('netflix')] } as unknown as Title
  assert.deepEqual(verfuegbarLautPanel({ titleById: new Map([[900420, nurFrueher]]), releasesByTitle: new Map() }, HEUTE, JETZT)(900420, 0), { folgen: 0, wo: [], film: false, imStream: true }, 'früher im Stream: keine Folge')
  const stapel = (tag: string) => [{ ...releases(tag)[0]!, releaseType: 'batch', schedule: { firstEpisodeDate: tag, firstEpisodeNumber: 1, episodeCount: 7, rhythm: 'once', time: '18:00' } }] as unknown as Release[]
  const mitStapel = (bereiche?: [number, number, boolean][]) =>
    verfuegbarLautPanel({ titleById: new Map([[900420, titel([weg('netflix', bereiche)])]]), releasesByTitle: new Map([[900420, stapel('2026-12-01')]]) }, HEUTE, JETZT)(900420, 0)?.folgen
  assert.deepEqual([mitStapel(), mitStapel([[1, 12, true]])], [7, 12], 'ohne Bereiche zählt der Stapel mit 7, mit Bereichen die 12 des Wegs')

  /* Ein Film ist ein Film, ob die Titelansicht den Stream kennt oder nur den Starttag. */
  const film = (streams: unknown[]) => ({ ...titel(streams), format: 'MOVIE', episodes: 1 }) as unknown as Title
  const filmStart = [{ ...releases('2026-12-01')[0]!, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-01', episodeCount: 1, rhythm: 'once', time: '18:00' } }] as unknown as Release[]
  const istFilm = (streams: unknown[], liste: Release[]) => verfuegbarLautPanel({ titleById: new Map([[900420, film(streams)]]), releasesByTitle: new Map([[900420, liste]]) }, HEUTE, JETZT)(900420, 0)?.film
  assert.deepEqual([istFilm([weg('netflix')], []), istFilm([], filmStart)], [true, true], 'Film mit Stream, Film nur mit Starttag')
}
console.log('check-verpasst-katalogtermin: ok')
