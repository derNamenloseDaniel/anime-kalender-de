/**
 * Belegleiter der Folgenzahl auf `mitCoursZahl` (Issue 7764, Abschnitt 3; ersetzt PR 7625). Zusicherungen: aniSearchs feste Zahl geht vor, die vorläufige
 * nicht; Split-Cour plant nur den laufenden Teil; Crunchyroll-Simuldubs nehmen dieselbe Stufe; Beleg-Adresse und Hinweis stehen nur an Zahlen aus
 * der Cours-Aussage und kommen über den echten Bauschritt bis Kachel und Kalenderdatei; ein kaputter Eintrag wirft. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { coursHinweis, coursPlanbar, type CoursFakt } from '../shared/cours.ts'
import { eventDescription } from '../shared/ics.ts'
import { addDays } from '../shared/time.ts'
import type { Release, ReleaseEvent, Schedule, Title } from '../shared/types.ts'
import { AnbieterAngaben } from '../web/src/components/kalender/AnbieterAngaben.tsx'
import { Unterzeile } from '../web/src/components/kalender/PosterKarte.tsx'
import { Tooltip } from '../web/src/components/ui.tsx'
import type { CuratedEntry } from './lib/curated.ts'

const SERIE = 900600
const HINWEIS = '2 Cours laut A, 01.02.2026'
const beleg = (name: string) => ({ name, datum: '01.02.2026', url: `https://example.org/${name}`, was: 'zwei Cours' })
const fakt = (art: CoursFakt['art'], teile = 2, je = 12): CoursFakt => ({ art, teile, je, belege: [beleg('A'), beleg('B')] })

/* Der Bauschritt liest und schreibt unter `data/`: er läuft gegen eine Kulisse (`AK_ROOT`) mit eigener Tatsache, nie gegen das Repo. */
const ordner = mkdtempSync(join(tmpdir(), 'cours-hinweis-'))
process.on('exit', () => rmSync(ordner, { recursive: true, force: true }))
const daten = join(ordner, 'data')
mkdirSync(join(daten, 'curated'), { recursive: true })
for (const datei of ['ohne-synchro-von-hand.yaml', 'kino-ankuendigungen.yaml', 'katalog-release-von-hand.yaml']) writeFileSync(join(daten, datei), '[]\n')
writeFileSync(join(daten, 'curated', 'cours.yaml'), JSON.stringify({ titel: [{ anilistId: SERIE, ...fakt('fortlaufend') }] }))
process.env.AK_ROOT = ordner
const { ergaenzeFolgenzahl } = await import('./bau/05-releases.ts')
const { ergaenzeCrSimuldubs } = await import('./bau/06-cr-simuldubs.ts')
const { rolleTermineAus } = await import('./bau/10-termine.ts')
const { ursacheZahl } = await import('./lib/ca-termine.ts')
const { ladeCours, mitCoursZahl, schreibeCoursHinweise } = await import('./lib/cours.ts')

/* Planbare Folgen: am Stück alle, geteilt nur bis zum Ende des laufenden Teils. */
assert.equal(coursPlanbar(undefined), 0)
assert.equal(coursPlanbar(fakt('fortlaufend')), 24)
for (const [gesehen, soll] of [[0, 12], [1, 12], [12, 12], [13, 24], [24, 24], [30, 24]] as const) assert.equal(coursPlanbar(fakt('geteilt'), gesehen), soll, `geteilt, Folge ${gesehen} gesehen`)
assert.equal(coursHinweis(fakt('fortlaufend')), '2 Cours laut A, 01.02.2026')
assert.equal(coursHinweis(fakt('geteilt', 3)), '3 Cours mit Pause laut A, 01.02.2026')
const split = new Map([[900601, fakt('geteilt')]])
const geteilt = { observed: { 1: '2026-01-01' } } as unknown as Schedule
mitCoursZahl(geteilt, 900601, split)
assert.equal(geteilt.episodeCount, 12, 'Split-Cour: keine Wochentermine über die Pause')
const zweiterTeil = { observed: { 12: '2026-03-01', 13: '2026-07-01' } } as unknown as Schedule
mitCoursZahl(zweiterTeil, 900601, split)
assert.equal(zweiterTeil.episodeCount, 24, 'Split-Cour: Folge 13 gesehen, Teil 2 läuft')

/* Kuratierter Weg (05): aniSearch fest vor Cours, Cours vor aniSearch vorläufig und vor der Pauschale. */
const kuratiert = (estimated: boolean | undefined): unknown[] => {
  const s = { firstEpisodeDate: '2026-11-06' } as Schedule
  ergaenzeFolgenzahl({ slug: 'probe' } as CuratedEntry, s, { id: SERIE } as Title, 2026, () => (estimated === undefined ? undefined : { count: 13, estimated }))
  return [s.episodeCount, s.episodeCountSource, s.episodeCountAssumed]
}
assert.deepEqual(kuratiert(false), [13, 'anisearch', undefined], 'feste aniSearch-Zahl bleibt')
assert.deepEqual(kuratiert(true), [24, 'cours', true])
assert.deepEqual(kuratiert(undefined), [24, 'cours', true])

/* Crunchyroll-Simuldub (06): dieselbe Stufe, Untergrenze bleibt die gesehene Folge. */
const simuldub = (id: number, estimated: boolean, gesehen = 3): unknown[] => {
  const observations = Array.from({ length: gesehen }, (_, i) => ({ episode: i + 1, date: addDays('2026-05-04', 7 * i) }))
  const slot = { time: '17:30', weekday: 0, dates: observations.map((o) => o.date), rawTitle: 'Probe (Deutsch)', seriesId: 'GPROBE', seriesUrl: 'https://www.crunchyroll.com/de/series/GPROBE/probe', observations, earliest: observations[0], weeklyConfirmed: false }
  const releases: Release[] = []
  ergaenzeCrSimuldubs({
    crunchyroll: { german: { probe: slot } },
    usedCrKeys: new Set<string>(),
    titleForCalendarName: () => ({ id, titleEn: 'Probe', jpYear: 2026, format: 'TV', streams: [] }) as unknown as Title,
    titleFromSeries: () => undefined,
    titelAusKatalog: () => undefined,
    seenSlugs: new Set<string>(),
    releases,
    anisearchEpisodes: () => ({ count: 13, estimated }),
    crKalenderBis: undefined,
    unverified: [],
  } as unknown as Parameters<typeof ergaenzeCrSimuldubs>[0])
  const s = releases[0]!.schedule
  return [s.episodeCount, s.episodeCountSource, s.episodeCountAssumed]
}
assert.deepEqual(simuldub(SERIE, true), [24, 'cours', true], 'Simuldub: Cours vor vorläufigem aniSearch')
assert.deepEqual(simuldub(SERIE, false), [13, 'anisearch', false], 'Simuldub: feste aniSearch-Zahl bleibt')
assert.deepEqual(simuldub(900602, true), [13, 'anisearch', true], 'Simuldub ohne Tatsache wie bisher')
assert.deepEqual(simuldub(SERIE, true, 26), [26, undefined, true], 'mehr gesehen als abgeleitet: Untergrenze, keine Cours-Herkunft')

/* Hinweis und Adresse: nur, wo die Zahl aus der Aussage stammt. */
const release = (slug: string, titleId: number, extra: Partial<Schedule>): Release =>
  ({ slug, titleId, name: slug, platform: 'primevideo', releaseType: 'weekly', year: 2026, sources: ['https://example.org/start'], schedule: { firstEpisodeDate: '2026-11-06', episodeCount: 24, ...extra } }) as Release
const ausCours = release('cours', SERIE, { episodeCountAssumed: true, episodeCountSource: 'cours' })
const belegt = release('belegt', SERIE, { episodeCountSource: 'cours' })
const anisearch = release('anisearch', SERIE, { episodeCountAssumed: true, episodeCountSource: 'anisearch' })
const fremd = release('fremd', 900603, { episodeCountAssumed: true, episodeCountSource: 'cours' })
assert.deepEqual(schreibeCoursHinweise([belegt, anisearch, fremd]), [], 'belegt, aniSearch, ohne Tatsache: kein Hinweis')
for (const r of [belegt, anisearch, fremd]) assert.deepEqual([r.schedule.zahlHinweis, r.sources.length], [undefined, 1], r.slug)

/* Echter Bauschritt: 24 Termine, jeder mit „≈“ und Hinweis, die Adresse der Aussage (nicht die des zweiten Belegs) in den Quellen. */
const { events } = rolleTermineAus({ releases: [ausCours], titles: new Map([[SERIE, { id: SERIE, streams: [] } as unknown as Title]]), jpStart: new Map() })
assert.equal(events.length, 24)
assert.ok(events.every((e) => e.episodeCountAssumed && e.zahlHinweis === HINWEIS), JSON.stringify(events[0]))
assert.deepEqual(ausCours.sources, ['https://example.org/start', 'https://example.org/A'])
assert.ok(ursacheZahl(ausCours).startsWith(`aus einer Cours-Aussage abgeleitet (${HINWEIS})`), ursacheZahl(ausCours))

/* Kalenderdatei und Kachel. */
const mit = events[0]!
const { zahlHinweis: _weg, ...ohne } = mit
assert.ok(eventDescription(mit).includes(`Folgenzahl geschätzt: ${HINWEIS}.`))
assert.ok(!eventDescription(ohne).includes('Folgenzahl geschätzt'))
/** Alle Hinweise im Elementbaum (die Blase rendert ihren Text erst beim Öffnen), je als „Hinweis > sichtbarer Text“. */
function hinweise(baue: () => ReactNode): string[] {
  let baum: ReactNode
  const Probe = (): null => ((baum = baue()), null)
  renderToStaticMarkup(createElement(Probe))
  const gefunden: string[] = []
  const lauf = (k: ReactNode): void => {
    if (Array.isArray(k)) return k.forEach(lauf)
    if (!isValidElement<{ text?: string; children?: ReactNode }>(k)) return
    if (k.type === Tooltip) gefunden.push(`${k.props.text} > ${renderToStaticMarkup(k.props.children).replace(/<[^>]+>/g, '')}`)
    lauf(k.props.children)
  }
  lauf(baum)
  return gefunden
}
const t = ((s: string, v?: Record<string, unknown>) => `${s}${v ? ` ${v.n}/${v.von}` : ''}`) as never
const karte = (e: ReleaseEvent): string[] => hinweise(() => Unterzeile({ event: e, favorite: false, hidden: false, onOpen: () => {}, saal: false } as unknown as Parameters<typeof Unterzeile>[0]))
assert.deepEqual(karte(mit), [`${HINWEIS} > Prime Video · Folge 1/≈24`])
assert.deepEqual(karte(ohne), [])
const cr = (e: ReleaseEvent, extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({ ...e, id: 'cr', platform: 'crunchyroll', ...extra })
const kachel = (...k: ReleaseEvent[]): string[] => hinweise(() => AnbieterAngaben({ kachel: k.map((e) => [e]), t }))
assert.deepEqual(kachel(mit, cr(mit)), [`${HINWEIS} > Prime Video, Crunchyroll · kal.folgeVon 1/≈24`])
assert.deepEqual(kachel(mit, cr(mit, { time: '17:00' })), [`${HINWEIS} > kal.folgeVon 1/≈24`], 'andere Zeit: Hinweis einmal, an der gemeinsamen Folge')
assert.deepEqual(kachel(mit, cr(ohne, { episode: 2 })), [`${HINWEIS} > Prime Video · kal.folgeVon 1/≈24`], 'andere Folge: nur am Anbieter mit Cours-Zahl')
assert.deepEqual(kachel(ohne, cr(ohne)), [])

/* Laden: kein Eintrag fällt still weg. */
{
  const lade = (...eintraege: unknown[]) => {
    const datei = join(ordner, 'probe.yaml')
    writeFileSync(datei, JSON.stringify({ titel: eintraege }))
    return ladeCours(datei)
  }
  const gut = { anilistId: 900604, ...fakt('geteilt') }
  assert.deepEqual(lade(gut).get(900604), fakt('geteilt'))
  const kaputt: [Record<string, unknown>, RegExp][] = [
    [{ anilistId: undefined }, /anilistId/],
    [{ art: 'Pause' }, /art/],
    [{ teile: 1 }, /teile/],
    [{ teile: 2.5 }, /teile/],
    [{ je: 0 }, /je muss/],
    [{ je: 12.5 }, /je muss/],
    [{ belege: undefined }, /Beleg/],
    [{ belege: [] }, /Beleg/],
    ...['name', 'datum', 'was', 'url'].map((feld): [Record<string, unknown>, RegExp] => [{ belege: [{ ...beleg('A'), [feld]: undefined }] }, /Beleg/]),
    [{ belege: [{ ...beleg('A'), url: 'http://example.org' }] }, /Beleg/],
  ]
  for (const [fehler, meldung] of kaputt) assert.throws(() => lade({ ...gut, ...fehler }), meldung, JSON.stringify(fehler))
  assert.throws(() => lade(gut, gut), /doppelt/)
}
console.log('check-cours-hinweis: ok (Leiter, Split-Cour, Simuldub, Hinweis und Adresse bis Kachel und ICS, Laden)')
