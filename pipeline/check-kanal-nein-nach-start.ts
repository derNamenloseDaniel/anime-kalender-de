/**
 * Zusicherungen zu `bau/kanal-nein-nach-start.ts` (DRAMAtical Murder, 23.12.2026): Eine Kanal-Meldung „kein Deutsch“ nach dem Start nimmt den
 * Aniverse-Termin aus dem Kalender, bei anderen Kanälen wird er „Synchro offen“. Fixtures, „heute“ steht fest. Aufruf: `npm run check:logic`.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pruefeSynchroJePlattform } from './bau/09-synchro.ts'
import { werteKanalNeinNachStart } from './bau/kanal-nein-nach-start.ts'
import { expandEvents } from '../shared/logic.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { Release } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-23'
const SEITE = 'https://www.amazon.de/gp/video/detail/0UB4SA78D8SYA59JN6RTWUCQ40'
type Belege = Parameters<typeof werteKanalNeinNachStart>[1]
const termin = (o: Partial<Release> = {}): Release =>
  ({ slug: 's', name: 'Probe', titleId: 7, platform: 'primevideo', kanal: 'Aniverse', releaseType: 'batch', automatisch: true, schedule: { firstEpisodeDate: '2026-12-21', episodeCount: 12 }, sources: ['https://a/'], ...o }) as unknown as Release
const nein = (checkedAt: string, o = {}) => ({ anilistId: 7, platform: 'primevideo' as const, url: SEITE, kanalMessung: 'nein' as const, checkedAt, note: 'Tonspuren: 日本語 — Abos: aniversede, crunchyrollde, zugang=abo', ...o })
const lauf = (r: Release, belege: unknown[], heute = HEUTE) => {
  werteKanalNeinNachStart([termin({ slug: 'davor', titleId: 6 }), r, termin({ slug: 'danach', titleId: 8 })], belege as Belege, heute)
  return r
}

console.log('\nAniverse: widerlegt')
{
  const r = lauf(termin(), [nein('2026-12-22')])
  pruefe('Meldung nach dem Start: widerlegt mit Tag, Anbieter und Seite', JSON.stringify(r.widerlegt) === JSON.stringify({ am: '2026-12-21', grund: 'Prime Video führt am 2026-12-22 keine deutsche Tonspur.', quelle: SEITE, anbieter: 'Prime Video (Aniverse)', gemeldet: true }), r.widerlegt)
  pruefe('kein Ereignis mehr im Kalender', expandEvents(termin()).length > 0 && expandEvents(r).length === 0)
  pruefe('Meldung am Starttag, Bau danach', Boolean(lauf(termin(), [nein('2026-12-21')]).widerlegt))
  pruefe('Termin schon „Synchro offen“', Boolean(lauf(termin({ sprache: 'offen' }), [nein('2026-12-22')]).widerlegt))
  pruefe('erst Ja, dann Nein', Boolean(lauf(termin(), [nein('2026-12-21', { kanalMessung: 'ja' }), nein('2026-12-22')]).widerlegt))
  pruefe('dieselbe Seite in anderer Schreibweise, altes Ja', Boolean(lauf(termin(), [nein('2026-12-01', { url: 'https://www.amazon.de/dp/0UB4SA78D8SYA59JN6RTWUCQ40', kanalMessung: 'ja' }), nein('2026-12-22')]).widerlegt))
  pruefe('Kennung mit Klammerzusatz an zweiter Stelle der Liste', Boolean(lauf(termin(), [nein('2026-12-22', { note: 'Abos: FVOD, Aniversede (Meldung 4738), Seitenadresse: B0X' })]).widerlegt))
  pruefe('mehrere Neins: das jüngste nennt der Grund', /2026-12-23/.test(lauf(termin(), [nein('2026-12-22'), nein('2026-12-23'), nein('2026-12-21')]).widerlegt?.grund ?? ''))
  pruefe('altes Ja und neues Nein in einer Zeile', Boolean(lauf(termin(), [nein('2026-12-22', { dub: true })]).widerlegt))
  pruefe('Meldung ohne Adresse: widerlegt ohne Quelle', lauf(termin(), [nein('2026-12-22', { url: undefined })]).widerlegt?.quelle === undefined && Boolean(lauf(termin(), [nein('2026-12-22', { url: undefined })]).widerlegt))
}

console.log('\nAndere Kanäle: „Synchro offen“')
{
  const r = lauf(termin({ kanal: 'Crunchyroll' }), [nein('2026-12-22')])
  pruefe('Crunchyroll-Kanal: offen, nicht widerlegt', r.sprache === 'offen' && !r.widerlegt, r)
  const adn = lauf(termin({ kanal: 'ADN' }), [nein('2026-12-22', { note: 'Abos: animedigitalde' })])
  pruefe('ADN-Kanal: offen, nicht widerlegt', adn.sprache === 'offen' && !adn.widerlegt, adn)
}

console.log('\nBleibt unverändert:')
{
  const bleibt = (name: string, r: Release, belege: unknown[], heute = HEUTE) => {
    const vorher = JSON.stringify(r)
    pruefe(name, JSON.stringify(lauf(r, belege, heute)) === vorher, r)
  }
  bleibt('keine Meldung', termin(), [])
  bleibt('Meldung vor dem Start (der Ton kann noch kommen)', termin(), [nein('2026-12-20')])
  bleibt('Bau am Starttag', termin(), [nein('2026-12-21')], '2026-12-21')
  bleibt('erst Nein, dann Ja', termin(), [nein('2026-12-21'), nein('2026-12-22', { kanalMessung: 'ja' })])
  bleibt('Ja als Handbeleg nach dem Nein', termin(), [nein('2026-12-21'), nein('2026-12-22', { kanalMessung: undefined, dub: true })])
  bleibt('Ja und Nein am selben Tag', termin(), [nein('2026-12-22'), nein('2026-12-22', { kanalMessung: 'ja' })])
  const andere = 'https://www.amazon.de/gp/video/detail/B0F3KMK1L4'
  bleibt('Nein von der Seite eines anderen Kanals (Yandere Dark Elf)', termin(), [nein('2026-12-22', { note: 'Abos: animedigitalde, zugang=abo' })])
  bleibt('eine andere Seite des Titels zeigt Deutsch, auch vor dem Start', termin(), [nein('2026-12-22'), nein('2026-12-01', { url: andere, kanalMessung: 'ja' })])
  bleibt('eine andere Seite zeigt Deutsch als Handbeleg', termin(), [nein('2026-12-22'), nein('2026-12-01', { url: andere, kanalMessung: undefined, dub: true })])
  // Die Kennung gilt nur in der Liste hinter „Abos:“, nicht irgendwo in der Notiz.
  bleibt('fremde Kennung hinter der Abo-Liste (Aniverse)', termin(), [nein('2026-12-22', { note: 'Abos: crunchyrollde, zugang=abo — Gegenprobe: aniversede führt Deutsch' })])
  bleibt('fremde Kennung vor der Abo-Liste (Crunchyroll)', termin({ kanal: 'Crunchyroll' }), [nein('2026-12-22', { note: 'Nicht über crunchyrollde — Abos: aniversede, zugang=abo' })])
  bleibt('Kennung nur im Freitext, ohne Abo-Liste', termin(), [nein('2026-12-22', { note: 'Kanal-Meldung zu aniversede' })])
  bleibt('Kennung als Teil eines Freitext-Eintrags der Liste', termin(), [nein('2026-12-22', { note: 'Abos: crunchyrollde, nicht aniversede, zugang=abo' })])
  bleibt('unbekannter Kanal', termin({ kanal: 'Netzkino' }), [nein('2026-12-22')])
  bleibt('Zeile ohne Aussage zählt nicht als Messung', termin(), [nein('2026-12-22', { kanalMessung: undefined })])
  bleibt('anderer Titel', termin(), [nein('2026-12-22', { anilistId: 9 })])
  bleibt('anderer Anbieter gemeldet', termin(), [nein('2026-12-22', { platform: 'netflix' })])
  bleibt('Termin bei anderem Anbieter', termin({ platform: 'netflix' }), [nein('2026-12-22')])
  bleibt('Prime ohne Kanal', termin({ kanal: undefined }), [nein('2026-12-22')])
  bleibt('Handtermin', termin({ automatisch: undefined }), [nein('2026-12-22')])
  bleibt('OmU-Termin', termin({ sprache: 'omu' }), [nein('2026-12-22')])
  bleibt('schon widerlegt', termin({ widerlegt: { am: '2026-12-20', grund: 'x', gemeldet: false } }), [nein('2026-12-22')])
  bleibt('Termin ohne Starttag', termin({ schedule: {} as Release['schedule'] }), [nein('2026-12-22')])
}

console.log('\nVerdrahtung in Bauphase 9:')
{
  const r = termin({ slug: 'auto-20677-primevideo', titleId: 20677 })
  const schreibWurzel = mkdtempSync(join(tmpdir(), 'kanal-nein-'))
  const zurueck = festeUhr(`${HEUTE}T12:00:00Z`)
  try {
    pruefeSynchroJePlattform({
      releases: [r],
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
      handbelege: [nein('2026-12-22', { anilistId: 20677 })] as never,
    })
  } finally {
    zurueck()
    rmSync(schreibWurzel, { recursive: true, force: true })
  }
  pruefe('DRAMAtical Murder nach der Meldung: widerlegt', r.widerlegt?.am === '2026-12-21', r)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
