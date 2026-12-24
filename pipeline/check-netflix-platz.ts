/**
 * Zusicherungen zur Platzrechnung bei Netflix (`bau/09-7-abschluss.ts`): Sind die Staffeln einer Adresse mit beurteilten Titeln voll, fliegt ein
 * weiterer Titel dort hinaus, aber nur, wenn er nicht nach der Zählung dazukam. Gefahren wird der echte Aufrufer `schliesseSynchroAb`.
 * Sword Art Online: Zählung 24.10.2026 mit 25 + 24 Folgen, „War of Underworld“ seit 18.12.2026 zurück (gefunden 24.12.2026).
 * Läuft in `check:logic`. Aufruf: npx tsx pipeline/check-netflix-platz.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import type { EntfernterVerweis } from './bau/grundlagen.ts'
import type { CrDubData } from './lib/crunchyroll-dub.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'netflix-platz-'))
process.on('exit', () => rmSync(wurzel, { recursive: true, force: true }))
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '')
process.env.AK_ROOT = wurzel
const { schliesseSynchroAb } = await import('./bau/09-7-abschluss.ts')

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : `\n    erwartet ${JSON.stringify(soll)}\n    gefunden ${JSON.stringify(ist)}`}`)
}

const ADRESSE = 'https://www.netflix.com/title/70302573'
const titel = (id: number, episodes: number, jpYear: number, dub?: boolean): Title =>
  ({ id, titleDe: `Titel ${id}`, format: 'TV', episodes, jpYear, jpSeason: 'FALL', streams: [{ platform: 'netflix', url: ADRESSE, dub } as StreamLink] }) as unknown as Title

type Termin = { titleId?: number; platform?: string; am?: string; estimated?: boolean }

/** Kennungen, die der Bauschluss an einer vollen Adresse (25 + 24, beide belegt) streicht; offen ist 108759. */
function gestrichen(gemeldetAm: string | undefined, termine: Termin[]): number[] {
  const staffeln = [{ seq: 1, folgen: 25 }, { seq: 2, folgen: 24 }]
  writeFileSync(join(wurzel, 'data', 'anbieter-staffeln.json'), JSON.stringify({ 70302573: { staffeln, gemeldetAm } }))
  const titles = new Map([titel(11757, 25, 2012, true), titel(20594, 24, 2014, true), titel(108759, 12, 2019)].map((t) => [t.id, t]))
  const releases = termine.map(
    ({ titleId = 108759, platform = 'netflix', am, estimated }, i) =>
      ({ slug: `r-${i}`, titleId, name: 'Termin', platform, releaseType: 'batch', sources: [], schedule: { firstEpisodeDate: am, estimated } }) as unknown as Release,
  )
  const verweiseEntfernt: EntfernterVerweis[] = []
  schliesseSynchroAb({ titles, verweiseEntfernt, releases, crDub: { scrapedAt: '', serien: [] } as unknown as CrDubData, belegFuer: () => undefined, schreibWurzel: wurzel })
  const ohneWeg = [...titles.values()].filter((t) => t.streams.length === 0).map((t) => t.id)
  pruefe('  Protokoll und Datensatz nennen dieselben Titel', verweiseEntfernt.map((e) => e.titleId), ohneWeg)
  return ohneWeg
}

const ZAEHLUNG = '2026-10-24'
pruefe('volle Staffeln, kein Termin: der weitere Titel fliegt hinaus', gestrichen(ZAEHLUNG, []), [108759])
pruefe('Zugang nach der Zählung bleibt (Alicization, 18.12.2026)', gestrichen(ZAEHLUNG, [{ am: '2026-12-18' }]), [])
pruefe('Zugang am Tag der Zählung bleibt', gestrichen(ZAEHLUNG, [{ am: ZAEHLUNG }]), [])
pruefe('Zugang vor der Zählung rettet nicht', gestrichen(ZAEHLUNG, [{ am: '2026-10-23' }]), [108759])
pruefe('geschätzter Termin rettet nicht', gestrichen(ZAEHLUNG, [{ am: '2026-12-18', estimated: true }]), [108759])
pruefe('Termin ohne Tag rettet nicht', gestrichen(ZAEHLUNG, [{}]), [108759])
pruefe('Termin eines anderen Titels rettet nicht', gestrichen(ZAEHLUNG, [{ titleId: 11757, am: '2026-12-18' }]), [108759])
pruefe('Termin bei einem anderen Anbieter rettet nicht', gestrichen(ZAEHLUNG, [{ platform: 'adn', am: '2026-12-18' }]), [108759])
pruefe('Zählung ohne Tag: es bleibt bei der alten Regel', gestrichen(undefined, [{ am: '2026-12-18' }]), [108759])

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen gehalten.')
