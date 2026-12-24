/** Zusicherungen für `pipeline/lib/prime-folgentage.ts`: Aufnahme aus den Rohfolgen und Übernahme in den Wochenplan. */
import assert from 'node:assert/strict'
import { expandEvents } from '../shared/logic.ts'
import type { Release } from '../shared/types.ts'
import { merkeFolgentage, setzeFolgentage, type Folgentage } from './lib/prime-folgentage.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'

const SEITE = 'https://www.amazon.de/gp/video/detail/B0HG69RT1Y'
const AM = '2026-12-24T01:58:56Z'
const zeile = (nummer: number, erschienen: string | null, mehr: Partial<Rohfolge> = {}) =>
  ({ id: nummer, url: SEITE, nummer, erschienen, sprachen: '["Deutsch","日本語"]', gemeldet_am: AM, plattform: 'primevideo', ...mehr }) as Rohfolge

/* Aufnahme: deutscher Klartext wird zum Tag; ohne Deutsch, ohne Nummer, ohne Tag und aus der Zukunft zählt eine Folge nicht. */
const erste = merkeFolgentage({}, [
  zeile(1, '4. Okt. 2026'),
  zeile(2, '11. Okt. 2026', { sprachen: '["Deutsch [Audiobeschreibung]"]' }),
  zeile(3, '18. Okt. 2026', { sprachen: '["日本語"]' }),
  zeile(4, null),
  zeile(0, '1. Nov. 2026'),
  zeile(5, '25. Dez. 2026'),
  zeile(6, '26. Dez. 2026'),
])
assert.deepEqual(erste, { B0HG69RT1Y: { gemessen: AM, tage: { 1: '2026-10-04', 2: '2026-10-11', 5: '2026-12-25' } } })

/* Nur Prime; je Seite nur die jüngste Meldung, auch gegen den bisherigen Stand; andere Seiten bleiben stehen. */
assert.deepEqual(merkeFolgentage({}, [zeile(1, '4. Okt. 2026', { plattform: 'netflix' })]), {})
assert.deepEqual(merkeFolgentage({}, [zeile(1, '4. Okt. 2026', { url: 'https://www.amazon.de/s?k=Tank%20Chair' })]), {})
assert.deepEqual(merkeFolgentage(erste, [zeile(1, '5. Okt. 2026', { gemeldet_am: '2026-12-23T00:00:00Z' })]), erste)
const zwei = merkeFolgentage(erste, [zeile(1, '5. Okt. 2026', { gemeldet_am: '2026-12-25T00:00:00Z' }), zeile(2, '12. Okt. 2026')])
assert.deepEqual(zwei.B0HG69RT1Y, { gemessen: '2026-12-25T00:00:00Z', tage: { 1: '2026-10-05' } })
assert.deepEqual(Object.keys(merkeFolgentage({ X: { gemessen: AM, tage: { 1: '2026-10-01' } } }, [zeile(1, '4. Okt. 2026')])), ['X', 'B0HG69RT1Y'])

/* Zwei Tage zur selben Nummer (zwei Staffeln auf einer Seite) und alte Staffeln: nichts. Genau 120 Tage alt zählt noch. */
assert.deepEqual(merkeFolgentage({}, [zeile(1, '4. Okt. 2025'), zeile(1, '4. Okt. 2026')]), {})
assert.deepEqual(merkeFolgentage({}, [zeile(1, '25. Aug. 2026')]), {})
assert.deepEqual(Object.keys(merkeFolgentage({}, [zeile(1, '26. Aug. 2026')])), ['B0HG69RT1Y'])

/* Übernahme: der echte Fall vom 24.12.2026. Amazon nennt den Tag in Japan (einen später), am 12.12. fiel eine Woche aus. */
const plan = (schedule: Partial<Release['schedule']>, mehr: Partial<Release> = {}) =>
  ({ slug: 's', titleId: 1, name: 'S', platform: 'primevideo', platformUrl: SEITE, releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-10-03', episodeCount: 20, ...schedule }, ...mehr }) as Release
const seite = (tage: Record<number, string>): Folgentage => ({ B0HG69RT1Y: { gemessen: AM, tage } })
const TAGE = ['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-20']
const MARRONNIER = seite(Object.fromEntries(TAGE.map((tag, i) => [i + 1, tag])))
const m = plan({ observed: { 1: '2026-10-03', 2: '2026-10-10' } })
assert.equal(expandEvents(m).find((e) => e.date === '2026-12-19')?.episode, 12, 'ohne Messung zeigt der Kalender die falsche Folge')
assert.deepEqual(setzeFolgentage([m], MARRONNIER), ['s (9)'])
const termine = expandEvents(m)
assert.equal(termine.find((e) => e.date === '2026-12-19')?.episode, 11)
assert.equal(termine.find((e) => e.date === '2026-12-12'), undefined, 'die ausgefallene Woche hat keine Folge')
assert.equal(termine.find((e) => e.date === '2026-12-26')?.episode, 12)
assert.deepEqual(termine.filter((e) => e.episode! <= 11 && e.estimated), [])
assert.equal(termine.find((e) => e.episode === 12)?.estimated, true, 'die nächste Folge bleibt geschätzt')
assert.deepEqual(setzeFolgentage([m], MARRONNIER), [], 'ein zweiter Lauf ändert nichts')

/* Ein ganz geschätzter Plan ohne Beobachtung (auto-186541): Der Start genügt als Anker, gleicher Tag. */
const ganz = plan({ firstEpisodeDate: '2026-10-04', estimated: true })
setzeFolgentage([ganz], seite({ 1: '2026-10-04', 2: '2026-10-11' }))
assert.deepEqual(expandEvents(ganz).slice(0, 3).map((e) => Boolean(e.estimated)), [false, false, true])

/* Zählung ab Folge 13: Anker ist die erste Folge des Releases, nicht Folge 1. */
const teil2 = plan({ firstEpisodeNumber: 13 })
assert.deepEqual(setzeFolgentage([teil2], seite({ 13: '2026-10-04', 14: '2026-10-11' })), ['s (2)'])

/* Kein gemeinsamer Abstand, Folge fehlt, zwei Tage daneben, ein Tag früher: Finger weg. Beobachtetes gewinnt immer. */
for (const [name, r, s] of [
  ['deutsche Fassung zwei Wochen später', plan({}), seite({ 1: '2026-09-19', 2: '2026-09-26' })],
  ['zwei Tage Abstand', plan({}), seite({ 1: '2026-10-05', 2: '2026-10-12' })],
  ['Seite einen Tag früher', plan({}), seite({ 1: '2026-10-02', 2: '2026-10-09' })],
  ['Abstand wechselt', plan({ observed: { 2: '2026-10-11' } }), seite({ 1: '2026-10-04', 2: '2026-10-11', 3: '2026-10-18' })],
  ['kein gemeinsamer Tag', plan({}), seite({ 5: '2026-11-01' })],
  ['andere Seite', plan({}, { platformUrl: 'https://www.amazon.de/dp/B0HKCYH1C6' }), seite({ 1: '2026-10-04', 2: '2026-10-11' })],
  ['anderer Anbieter', plan({}, { platform: 'netflix' }), seite({ 1: '2026-10-04', 2: '2026-10-11' })],
  ['kein Wochenplan', plan({}, { releaseType: 'batch' }), seite({ 1: '2026-10-04', 2: '2026-10-11' })],
] as const) {
  const vorher = structuredClone(r)
  assert.deepEqual(setzeFolgentage([r], s), [], name)
  assert.deepEqual(r, vorher, name)
}

console.log('check-prime-folgentage: ok')
