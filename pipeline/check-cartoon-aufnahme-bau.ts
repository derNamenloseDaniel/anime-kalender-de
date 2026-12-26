/**
 * Ablauftest zu `schreibeCartoons` (`bau/nebendateien.ts`): Der Bau schreibt keinen Cartoon ohne Aufnahmebeleg nach `public/data/cartoons.json`
 * (Regel: `lib/cartoon-aufnahme.ts`). Läuft auf einer Kulisse im Temp-Ordner (`AK_ROOT`), nicht auf dem Bestand; erfundene Titel.
 * Fängt, wenn der Filter im Bau entfällt oder wirkungslos wird; der Bestandsteil steht in `check-cartoon-aufnahme-bestand.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-aufnahme-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })

const { FALSCHE_BESCHREIBUNG, SERIE_VON_HAND } = await import('./lib/cartoon-aufnahme.ts')
const [WEICHT, BLEIBT] = Object.entries(SERIE_VON_HAND).map(([w, b]) => [Number(w), b])[0]! as [number, number]
const [FALSCH, FALSCHER_ANFANG] = Object.entries(FALSCHE_BESCHREIBUNG).map(([id, a]) => [Number(id), a])[0]! as [number, string]

const eintrag = (tmdbId: number, o: Record<string, unknown>) => [
  String(-tmdbId),
  { id: -tmdbId, tmdbId, titleEn: `Erfunden ${tmdbId}`, genres: ['Animation'], anbieterDe: [], land: ['US'], studios: [], keywords: [], geholtAm: '2026-10-16', ...o },
]
const roh = Object.fromEntries([
  eintrag(1, {}),
  eintrag(2, { netzwerk: 'YouTube', studios: ['Kanal'] }),
  eintrag(3, { netzwerk: 'Netflix' }),
  eintrag(4, { studios: ['Beispielstudio'] }),
  eintrag(6, { studios: ['Independent'] }),
  eintrag(5, { anbieterDe: ['Netflix'], netzwerk: 'YouTube' }),
  eintrag(7, { titleEn: 'Doppelt', netzwerk: 'Netflix' }),
  eintrag(8, { titleEn: 'Doppelt', netzwerk: 'Netflix', episodes: 1 }),
  /* „Rubble & Crew“: zweimal bei TMDB, gleicher Name, Starttag und Studio. 11 teilt nur Name und Tag, 12 nur Name und Studio. */
  eintrag(9, { titleEn: 'Bautrupp', start: '2023-02-03', studios: ['Spin Master'], anbieterDe: ['Netflix'] }),
  eintrag(10, { titleEn: 'Bautrupp', start: '2023-02-03', studios: ['Spin Master'], anbieterDe: ['WOW'], stimmen: 31 }),
  eintrag(11, { titleEn: 'Bautrupp', start: '2023-02-03', studios: ['Anderes Studio'], anbieterDe: ['WOW'] }),
  eintrag(12, { titleEn: 'Bautrupp', start: '2024-02-03', studios: ['Spin Master'], anbieterDe: ['WOW'] }),
  /* Die Handlisten selbst (Kennungen von dort, erfundene Inhalte): dieselbe Serie unter zwei Namen, Beschreibung einer anderen Serie. */
  eintrag(-WEICHT, { titleDe: 'Zweitname', start: '2002-09-22', anbieterDe: ['Netflix'] }),
  eintrag(-BLEIBT, { titleEn: 'Erstname', anbieterDe: ['WOW'] }),
  eintrag(-FALSCH, { anbieterDe: ['WOW'], beschreibungDe: `${FALSCHER_ANFANG} und mehr.` }),
])
writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify(roh))
/* Beim Laden liest `bau/grundlagen.ts` diese Handdatei; leer genügt. */
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')

let verletzt = 0
try {
  const { schreibeCartoons } = await import('./bau/nebendateien.ts')
  schreibeCartoons()
  const titel = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), 'utf8')) as { id: number; titleDe?: string; synopsis?: string; streams: { platform: string }[] }[]
  const ids = titel.map((t) => t.id).sort((a, b) => b - a)
  const soll = [-3, -4, -5, -8, -10, -11, -12, BLEIBT, FALSCH].sort((a, b) => b - a)
  const bleibt = titel.find((t) => t.id === BLEIBT)
  if (bleibt?.titleDe !== 'Zweitname' || bleibt.streams.map((s) => s.platform).sort().join() !== 'netflix,wow') {
    verletzt++
    console.error(`  ✖ dieselbe Serie unter zwei Namen: der bleibende trägt deutschen Namen und Anbieter beider — gefunden ${JSON.stringify(bleibt)}`)
  }
  const falsch = titel.find((t) => t.id === FALSCH)
  if (!falsch || falsch.synopsis !== undefined) {
    verletzt++
    console.error(`  ✖ die Beschreibung einer anderen Serie steht nicht am Titel — gefunden ${falsch?.synopsis}`)
  }
  const wege = titel.find((t) => t.id === -10)?.streams.map((s) => s.platform).sort().join()
  if (wege !== 'netflix,wow') {
    verletzt++
    console.error(`  ✖ die doppelte Serie behält beide Anbieter — gefunden ${wege}`)
  }
  if (JSON.stringify(ids) !== JSON.stringify(soll)) {
    verletzt++
    console.error(`  ✖ Bau schreibt nur Cartoons mit Aufnahmebeleg — erwartet ${soll}, gefunden ${ids}`)
  } else {
    console.log('  ✓ Bau schreibt nur Cartoons mit Aufnahmebeleg (ohne Beleg, Webkanal, die doppelte Ankündigung und die doppelte Serie fehlen)')
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) process.exit(1)
