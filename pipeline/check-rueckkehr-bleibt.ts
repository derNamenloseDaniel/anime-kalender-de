/**
 * Die Marke „Wieder bei …“ übersteht jeden Datenlauf (Issue 8049 B): Sie kommt aus `data/titel-geschichte.yaml`, nicht aus den
 * Sammler-Vorschlägen. Zwei Bauten nacheinander über frisch gelesene Releases ohne Marke. Ohne Netz.
 *
 *   npx tsx pipeline/check-rueckkehr-bleibt.ts
 */
import assert from 'node:assert/strict'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { expandEvents } from '../shared/logic.ts'
import { rolleTermineAusMitKomplettabwurf } from './bau/10-komplettabwurf.ts'
import { terminiereNeueReleases } from './bau/13-7-angebot-termine.ts'
import { ladeGeschichten, leseGeschichten } from './lib/titel-geschichte.ts'
import { markiereRueckkehr } from './bau/rueckkehr-markieren.ts'

const TAG = '2026-12-10'
const geschichten = leseGeschichten(`- anilistId: 900001
  eintraege:
    - { art: rueckkehr, am: '${TAG}', platform: primevideo, kanal: Aniverse, sources: ['https://www.anime2you.de/news/1/'], zitat: Deutsch, veroeffentlichtAm: '${TAG}' }
    - { art: lief, am: '2026-11-01', platform: netflix, sources: ['https://www.anime2you.de/news/2/'], zitat: Deutsch, veroeffentlichtAm: '2026-11-01' }
`)

/** Wie frisch aus den Vorschlägen gelesen: ohne Marke. */
const release = (o: Record<string, unknown> = {}): Release =>
  ({
    slug: 'probe',
    titleId: 900001,
    name: 'Probe',
    platform: 'primevideo',
    kanal: 'Aniverse',
    releaseType: 'batch',
    dateMeaning: 'available-from',
    year: 2026,
    schedule: { firstEpisodeDate: TAG, episodeCount: 12 },
    sources: [],
    ...o,
  }) as unknown as Release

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

const titles = new Map<number, Title>()
const phase10 = (): boolean | undefined => {
  const r = release()
  let events: ReleaseEvent[] = []
  rolleTermineAusMitKomplettabwurf({ releases: [r], titles, jpStart: new Map() } as never, {
    rolle: ((args: { releases: Release[] }) => ((events = args.releases.flatMap(expandEvents)), {})) as never,
    handNein: () => new Set(),
    pruefungen: () => new Map(),
    geschichten: () => geschichten,
    tmdb: {},
  })
  return events[0]?.rueckkehr
}
fall('erster Bau: der Termin heißt „Wieder“', phase10, true)
fall('zweiter Bau über frisch gelesene Releases: die Marke ist wieder da', phase10, true)

fall('spät dazugekommene Termine (13-7) tragen sie auch', () => {
  const r = release()
  const events: ReleaseEvent[] = []
  terminiereNeueReleases({ events, neue: [r], alle: [r], titles, handNein: new Set(), geschichten })
  return events[0]?.rueckkehr
}, true)

const marke = (o: Record<string, unknown>) => markiereRueckkehr([release(o)], geschichten)
const widerlegt = (kanal: string) =>
  leseGeschichten(`- anilistId: 900001
  eintraege:
    - { art: rueckkehr, am: '${TAG}', platform: primevideo, kanal: Aniverse, sources: ['https://www.anime2you.de/news/1/'], zitat: Deutsch, veroeffentlichtAm: '${TAG}' }
    - { art: messung, am: '2026-12-23', platform: primevideo, kanal: ${kanal}, ton: Japanisch, widerlegt: '${TAG}', gemessenAm: '2026-12-23', sources: ['https://www.example.de/m'] }
`)
fall('eine widerlegte Rückkehr gibt keine Marke', () => markiereRueckkehr([release()], widerlegt('Aniverse')), 0)
fall('die Widerlegung eines anderen Kanals zählt nicht', () => markiereRueckkehr([release()], widerlegt('Crunchyroll')), 1)
fall('anderer Tag: keine Marke', () => marke({ schedule: { firstEpisodeDate: '2026-12-11' } }), 0)
fall('anderer Anbieter: keine Marke', () => marke({ platform: 'netflix' }), 0)
fall('ohne Kanal: keine Marke', () => marke({ kanal: undefined }), 0)
fall('anderer Kanal: keine Marke', () => marke({ kanal: 'Crunchyroll' }), 0)
fall('anderer Titel: keine Marke', () => marke({ titleId: 900002 }), 0)
fall('„lief“ ist keine Rückkehr', () => marke({ platform: 'netflix', kanal: undefined, schedule: { firstEpisodeDate: '2026-11-01' } }), 0)
fall('passender Termin zählt einmal, die vorhandene Marke nicht erneut', () => [marke({}), marke({ rueckkehr: true })], [1, 0])

/* Am echten Bestand: die beiden Fälle aus dem Issue. */
const echt = ladeGeschichten()
fall('Cross Ange und Motto To Love-Ru sind in der echten Geschichte belegt', () => markiereRueckkehr(
  [release({ titleId: 20806, schedule: { firstEpisodeDate: '2026-12-10' } }), release({ titleId: 9181, schedule: { firstEpisodeDate: '2026-12-21' } })],
  echt,
), 2)

console.log(fehler ? `${fehler} Fälle rot` : 'Rückkehr-Marke bleibt: alle Fälle grün')
process.exit(fehler ? 1 : 0)
