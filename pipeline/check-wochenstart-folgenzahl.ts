/**
 * Ein gemeldeter Wochenstart ohne Folgenzahl läuft weiter, wenn aniSearch oder eine Cours-Aussage eine Zahl führt, sonst bleibt ein Termin
 * (28.12.2026, Bride of the Barrier Master endete nach Folge 1). Erfundene Kennungen, eigene Cours-Datei in der Wegwerf-Wurzel, ohne Netz.
 * Die Verdrahtung in der Phasenfolge prüft `check-phasenfolge.ts`.
 *
 *   npx tsx pipeline/check-wochenstart-folgenzahl.ts
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expandEvents } from '../shared/logic.ts'
import type { Release, Title } from '../shared/types.ts'

const COURS = 900703
const wurzel = mkdtempSync(join(tmpdir(), 'wochenstart-'))
process.on('exit', () => rmSync(wurzel, { recursive: true, force: true }))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
for (const datei of ['kino-ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml']) writeFileSync(join(wurzel, 'data', datei), '[]\n')
const beleg = { name: 'A', datum: '01.02.2026', url: 'https://example.org/a', was: 'zwei Cours' }
writeFileSync(join(wurzel, 'data', 'curated', 'cours.yaml'), JSON.stringify({ titel: [{ anilistId: COURS, art: 'fortlaufend', teile: 2, je: 12, belege: [beleg] }] }))
const { ergaenzeWochenstarts } = await import('./bau/wochenstart-folgenzahl.ts')

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`ok   ${name}`)
  } catch (e) {
    fehler++
    console.log(`FEHL ${name}: ${(e as Error).message}`)
  }
}

const release = (id: number, o: Partial<Release> = {}, plan: Partial<Release['schedule']> = {}): Release =>
  ({ slug: `r${id}`, titleId: id, name: 'Probe', platform: 'netflix', releaseType: 'weekly', automatisch: true, year: 2027, sources: ['https://example.org/'], schedule: { firstEpisodeDate: '2027-01-06', ...plan }, ...o }) as Release
const zahlen: Record<number, { count: number; estimated: boolean }> = { 900701: { count: 13, estimated: true }, 900702: { count: 10, estimated: false }, [COURS]: { count: 13, estimated: true } }
const jahre = (jahr: number | undefined): Map<number, Title> => new Map([900701, 900702, COURS, 900704].map((id) => [id, { id, jpYear: jahr } as Title]))
const lauf = (r: Release, jahr: number | undefined = 2027): Release => (ergaenzeWochenstarts([r], jahre(jahr), (id) => zahlen[id ?? 0]), r)
const tage = (r: Release) => expandEvents(r).map((e) => `${e.date.slice(5)} F${e.episode}/${e.episodeCountAssumed ? '≈' : ''}${e.episodeCount ?? '-'}${e.estimated ? ' ≈' : ''}`)

const vorlaeufig = tage(lauf(release(900701)))
fall('vorläufige Zahl: 13 Mittwoche, die Zahl als Annahme, ab Folge 2 geschätzt', () => [vorlaeufig.length, vorlaeufig[0], vorlaeufig[1], vorlaeufig[12]], [13, '01-06 F1/≈13', '01-13 F2/≈13 ≈', '03-31 F13/≈13 ≈'])
fall('feste Zahl: ohne Annahme an der Zahl, der Tag bleibt geschätzt', () => tage(lauf(release(900702))).slice(0, 2), ['01-06 F1/10', '01-13 F2/10 ≈'])
fall('Cours-Aussage geht vor aniSearchs vorläufiger Zahl', () => lauf(release(COURS)).schedule, { firstEpisodeDate: '2027-01-06', episodeCount: 24, episodeCountSource: 'cours', episodeCountAssumed: true, wochentage: [3] })
fall('keine Quelle nennt eine Zahl: ein Termin, nichts geraten', () => [lauf(release(900704)).schedule, tage(release(900704))], [{ firstEpisodeDate: '2027-01-06' }, ['01-06 F1/-']])
fall('der Sendetag ist der Starttag: Montag 1, Sonntag 7', () => ['2027-01-04', '2027-01-10'].map((t) => lauf(release(900701, {}, { firstEpisodeDate: t })).schedule.wochentage), [[1], [7]])
fall('gesetzte Sendetage bleiben', () => lauf(release(900701, {}, { wochentage: [3, 5] })).schedule.wochentage, [3, 5])

const unberuehrt = (r: Release, jahr: number | undefined = 2027): boolean => {
  const vorher = JSON.stringify(r)
  return JSON.stringify(lauf(r, jahr)) === vorher
}
fall('Handtermin bleibt', () => unberuehrt(release(900701, { automatisch: undefined })), true)
fall('Komplettstart bleibt', () => unberuehrt(release(900701, { releaseType: 'batch' })), true)
fall('vorhandene Zahl bleibt', () => unberuehrt(release(900701, {}, { episodeCount: 6 })), true)
fall('älteres Werk (lange Serie) bleibt bei einem Termin, das Jahr davor und danach zählt', () => [2025, 2026, 2028, 2029].map((j) => unberuehrt(release(900701), j)), [true, false, false, true])
const ohneJahr = release(900701)
ergaenzeWochenstarts([ohneJahr], new Map(), (id) => zahlen[id ?? 0])
fall('ohne bekanntes Jahr bleibt es bei einem Termin', () => ohneJahr.schedule.episodeCount, undefined)
fall('gibt genau die ergänzten zurück', () => ergaenzeWochenstarts([release(900704), release(900701), release(900702, { releaseType: 'batch' })], jahre(2027), (id) => zahlen[id ?? 0]), ['r900701'])

/** Die Protokollzeilen eines Aufrufs. */
const protokoll = (fn: () => unknown): string => {
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    fn()
  } finally {
    console.log = alt
  }
  return zeilen.join('\n')
}
fall('das Protokoll nennt jeden ergänzten Termin, ohne Fund schweigt es', () => [[900701, 900702], [900704]].map((ids) => protokoll(() => ergaenzeWochenstarts(ids.map((id) => release(id)), jahre(2027), (id) => zahlen[id ?? 0]))), [
  '[pipeline] 2 Wochenstart(s) mit der Folgenzahl aus aniSearch oder Cours: r900701, r900702',
  '',
])

console.log(fehler ? `${fehler} Fälle rot` : 'Wochenstart ohne Folgenzahl: alle Fälle grün')
process.exit(fehler ? 1 : 0)
