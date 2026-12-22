/**
 * Zusicherungen zu `lib/kanal-vor-synchro.ts` und `bau/kanal-vor-synchro.ts` (22.12.2026, DD-39): Ein Prime-Kanal-Termin vor dem belegten deutschen
 * Start seines Anbieters wird als OmU geführt, der Weg behält sein „deutsch“. Läuft in `check:logic`. Erfundene Kennungen, Muster der echten Titel.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pruefeSynchroJePlattform } from './bau/09-synchro.ts'
import { kennzeichneKanalVorSynchro } from './bau/kanal-vor-synchro.ts'
import { tonDerKanalWege } from './bau/deutsch-nicht-gegen-sprach-termin.ts'
import { istKanalVorSynchro } from './lib/kanal-vor-synchro.ts'
import { alleTermineGekennzeichnet, deutschNurAusSpracheTermin } from './lib/pruefung.ts'
import { expandEvents } from '../shared/logic.ts'
import type { Release, StreamLink, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ID = 900204
type Extra = Partial<Omit<Release, 'schedule'>> & { schedule?: Partial<Release['schedule']> }
const release = (slug: string, tag: string, extra: Extra = {}): Release =>
  ({ slug, name: 'Probe', titleId: ID, platform: 'crunchyroll', releaseType: 'weekly', year: 2026, sources: ['https://a/'], ...extra, schedule: { firstEpisodeDate: tag, ...extra.schedule } }) as unknown as Release
const anbieter = (tag: string, extra: Extra = {}): Release => release('cr', tag, extra)
const kanal = (tag: string, extra: Extra = {}): Release => release('prime', tag, { platform: 'primevideo', kanal: 'Crunchyroll', releaseType: 'batch', ...extra })
const vor = (k: Release, ...andere: Release[]): boolean => istKanalVorSynchro(k, [...andere, k])

console.log('\nWild Last Boss Staffel 2 (Kanal 26.09., Synchro 24.10.):')
pruefe('Kanal-Termin vor dem deutschen Start', vor(kanal('2026-09-26'), anbieter('2026-10-24')))
pruefe('einen Tag davor', vor(kanal('2026-10-23'), anbieter('2026-10-24')))
pruefe('am selben Tag: deutscher Termin', !vor(kanal('2026-10-24'), anbieter('2026-10-24')))
pruefe('danach: deutscher Termin (Kanal zieht nach)', !vor(kanal('2026-10-25'), anbieter('2026-10-24')))
pruefe('ADN-Kanal gegen ADN', vor(kanal('2026-09-26', { kanal: 'ADN' }), anbieter('2026-10-24', { platform: 'adn' })))

console.log('\nDetective Staffel 2 (Start geschätzt, Folge 1 gesichtet):')
pruefe('geschätzter Start mit gesichteter Folge 1 zählt', vor(kanal('2026-10-07'), anbieter('2026-10-28', { schedule: { estimated: true, observed: { 1: '2026-10-28' } } })))
pruefe('die Sichtung gilt, nicht der geschätzte Tag', !vor(kanal('2026-10-07'), anbieter('2026-10-28', { schedule: { estimated: true, observed: { 1: '2026-10-07' } } })))
pruefe('geschätzter Start ohne Sichtung belegt nichts', !vor(kanal('2026-10-07'), anbieter('2026-10-28', { schedule: { estimated: true } })))
pruefe('nur Folge 2 gesichtet belegt den Start nicht', !vor(kanal('2026-10-07'), anbieter('2026-10-28', { schedule: { estimated: true, observed: { 2: '2026-11-04' } } })))

console.log('\nOhne eindeutigen Anbieter-Start bleibt der Termin:')
pruefe('kein Termin beim Anbieter', !vor(kanal('2026-09-26')))
pruefe('Kanal ohne eigene Anbieterseite (Aniverse)', !vor(kanal('2026-09-26', { kanal: 'Aniverse' }), anbieter('2026-10-24')))
pruefe('Prime ohne Kanal', !vor(kanal('2026-09-26', { kanal: undefined }), anbieter('2026-10-24')))
pruefe('Kanalname an einer anderen Plattform ist kein Prime-Kanal', !vor(kanal('2026-09-26', { platform: 'netflix' }), anbieter('2026-10-24')))
pruefe('anderer Anbieter (ADN) entscheidet nicht über den Crunchyroll-Kanal', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { platform: 'adn' })))
pruefe('anderer Titel entscheidet nicht', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { titleId: ID + 1 })))
pruefe('Katalogtag („im Angebot seit“) ist kein Synchro-Start', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { dateMeaning: 'available-from' })))
pruefe('Termin für den zweiten Teil ist kein Synchro-Start', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { schedule: { firstEpisodeNumber: 13 } })))
pruefe('Folge 1 ausdrücklich genannt zählt', vor(kanal('2026-09-26'), anbieter('2026-10-24', { schedule: { firstEpisodeNumber: 1 } })))
pruefe('„Synchro offen“ beim Anbieter belegt nichts', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { sprache: 'offen' })))
pruefe('widerlegter Anbieter-Termin belegt nichts', !vor(kanal('2026-09-26'), anbieter('2026-10-24', { widerlegt: { am: '2026-10-24', grund: 'x', gemeldet: true } })))
pruefe('Anbieter begann mit einem anderen Termin früher', !vor(kanal('2026-09-26'), anbieter('2026-10-24'), release('cr0', '2026-07-01')))
pruefe('OmU-Termin des Anbieters zählt nicht mit', vor(kanal('2026-09-26'), anbieter('2026-10-24'), release('cr-omu', '2026-09-26', { sprache: 'omu' })))
pruefe('Disc unter dem Namen des Anbieters zählt nicht mit', vor(kanal('2026-09-26'), anbieter('2026-10-24'), release('cr-disc', '2026-09-01', { releaseType: 'disc' })))
pruefe('Disc-Termin bei Prime ist kein Kanal-Start', !vor(kanal('2026-09-26', { releaseType: 'disc' }), anbieter('2026-10-24')))
pruefe('Kanal-Termin ohne Tag', !vor(kanal('2026-09-26', { schedule: { firstEpisodeDate: undefined as never } }), anbieter('2026-10-24')))

console.log('\nBauschritt:')
{
  const liste = [kanal('2026-11-01', { slug: 'spaeter', titleId: ID + 1 }), kanal('2026-09-26'), anbieter('2026-10-24'), kanal('2026-09-26', { slug: 'offen', sprache: 'offen' })]
  const namen = kennzeichneKanalVorSynchro(liste)
  pruefe('nur der Kanal-Termin davor wird OmU, eigene Kennzeichnung bleibt', namen.join() === 'prime' && liste.map((r) => r.sprache ?? '-').join() === '-,omu,-,offen', { namen, sprachen: liste.map((r) => r.sprache) })
  pruefe('er erzeugt kein Ereignis mehr, der Anbieter schon', expandEvents(liste[1]!).length === 0 && expandEvents(liste[2]!).length > 0)
  pruefe('zweiter Lauf ändert nichts', kennzeichneKanalVorSynchro(liste).length === 0)
}

console.log('\nDer Weg behält sein „deutsch“:')
{
  const releases = [anbieter('2026-10-24'), kanal('2026-09-26')]
  kennzeichneKanalVorSynchro(releases)
  const prime = { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0PROBE001', kanal: 'Crunchyroll' } as StreamLink
  const titel = { id: ID, streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/G', dub: true }, prime], watchLinks: [] } as unknown as Title
  tonDerKanalWege([titel], releases, () => false)
  const widerspruch = deutschNurAusSpracheTermin(releases, new Map([[ID, titel]]))
  pruefe('Kanal-Weg erbt weiter vom Anbieter, die Schlussprüfung meldet nichts', prime.dub === true && widerspruch.length === 0, { prime, widerspruch })
  pruefe('ein OmU-Termin ohne Anbieter-Start kennzeichnet weiter', alleTermineGekennzeichnet([kanal('2026-09-26', { sprache: 'omu' })]).has(`${ID}|primevideo`))
  pruefe('„offen“ am Kanal kennzeichnet weiter, auch vor dem Anbieter-Start', alleTermineGekennzeichnet([anbieter('2026-10-24'), kanal('2026-09-26', { sprache: 'offen' })]).has(`${ID}|primevideo`))
}

console.log('\nVerdrahtung in Bauphase 9:')
{
  const releases = [anbieter('2026-10-24'), kanal('2026-09-26')]
  const schreibWurzel = mkdtempSync(join(tmpdir(), 'kanal-vor-synchro-'))
  try {
    pruefeSynchroJePlattform({
      releases,
      titles: new Map(),
      crBySeriesId: new Map(),
      tmdbMehrdeutig: new Set(),
      tmdbTitles: {},
      tvJeTmdb: new Set(),
      toteAdressen: new Set(),
      anisearch: {},
      verweiseEntfernt: [],
      katalogEintraege: [],
      adnKatalog: { scrapedAt: '', shows: [] } as never,
      adnVerweiseErgaenzt: 0,
      vorherTitles: [],
      schreibWurzel,
      handbelege: [],
    })
  } finally {
    rmSync(schreibWurzel, { recursive: true, force: true })
  }
  pruefe('Phase 9 führt den Kanal-Termin als OmU', releases[1]!.sprache === 'omu' && releases[0]!.sprache === undefined, releases.map((r) => r.sprache))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-kanal-vor-synchro: ok')
