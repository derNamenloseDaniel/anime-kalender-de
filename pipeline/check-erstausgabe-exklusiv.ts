/**
 * Zusicherung (26.12.2026, GROTESQQQUE 178972): Nennt die Quelle einen Start „weltweit exklusiv“ bei diesem Anbieter und ist deutscher Ton am Tag gemessen,
 * heißt der Termin „Erstveröffentlichung“ statt „Neu bei Netflix“. Nur mit diesem Beleg; Bleach „The Calamity“ bleibt „Neu bei“. Echter Weg der frühen Phase
 * (`rolleTermineAusMitKomplettabwurf`, danach `expandEvents`) gegen eine Kulisse unter `AK_ROOT`; Zitate und Handbelege im Wortlaut der echten Dateien.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-erstausgabe-exklusiv-'))
process.on('exit', () => rmSync(wurzel, { recursive: true, force: true }))
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
const zeile = (id: number, platform: string, dub: boolean, am: string) => `- anilistId: ${id}\n  title: Kulisse\n  platform: ${platform}\n  dub: ${dub}\n  checkedAt: '${am}'\n`
const GROTESQQQUE = 178972
const BLEACH = 185753
/** Je ein Titel: Ja erst drei Tage nach dem Start, gar keine Prüfung, Nein nach dem Start. */
const [SPAET, UNGEPRUEFT, WIDERLEGT] = [900001, 900002, 900003]
writeFileSync(
  join(wurzel, 'data', 'dub-confirmed.yaml'),
  zeile(GROTESQQQUE, 'netflix', true, '2026-12-25') + zeile(BLEACH, 'disneyplus', false, '2026-08-20') + zeile(BLEACH, 'disneyplus', true, '2026-10-08') + zeile(SPAET, 'netflix', true, '2026-12-27') + zeile(WIDERLEGT, 'netflix', false, '2026-12-25'),
)
process.env.AK_ROOT = wurzel

const { rolleTermineAusMitKomplettabwurf } = await import('./bau/10-komplettabwurf.ts')
const { terminiereNeueReleases } = await import('./bau/13-7-angebot-termine.ts')
const { exklusivBelegFuer, markiereExklusiv } = await import('./bau/exklusiv-markieren.ts')
const { exklusivBelege, exklusivLaut, ladeExklusivBelege } = await import('./lib/weltweit-exklusiv.ts')
const { expandEvents } = await import('../shared/logic.ts')
const { eventDescription, eventSummary } = await import('../shared/ics.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ARTIKEL = 'https://www.anime2you.de/news/1083496/grotesqqque-erscheint-auf-netflix/'
const ZITAT = 'Der rund 104-minütige Anthologie-Film steht voraussichtlich ab dem 24. Dezember 2026 als dreiteilige Miniserie weltweit exklusiv bei Netflix auf Abruf zur Verfügung.'
const lesung = (o: object = {}) => ({ titel: 'GROTESQQQUE', zitat: ZITAT, art: 'start', sprache: 'unklar', plattform: 'netflix', datum: '2026-12-24', quelle: ARTIKEL, ...o })
const film = (o: Partial<Release> = {}): Release =>
  ({
    slug: 'auto-178972-netflix',
    titleId: GROTESQQQUE,
    name: 'Grotesqqque',
    platform: 'netflix',
    releaseType: 'movie',
    schedule: { firstEpisodeDate: '2026-12-24' },
    sources: [ARTIKEL],
    ...o,
  }) as Release
const titel = (o: Partial<Title> = {}): Title => ({ id: GROTESQQQUE, titleRomaji: 'GROTESQQQUE', titleDe: 'Grotesqqque', format: 'MOVIE', streams: [{ platform: 'netflix', dub: true }], ...o }) as unknown as Title

/** Der erste Termin von `r`, wie ihn der Bau nach der frühen Phase schreibt. */
function termin(r: Release, t: Title, lesungen: object[], andere: Release[] = [], handNein?: () => ReadonlySet<string>): ReleaseEvent {
  writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you-extraktion.json'), JSON.stringify({ gelesen: {}, vorschlaege: lesungen }))
  const rolle = (() => ({})) as never
  rolleTermineAusMitKomplettabwurf({ releases: [r, ...andere], titles: new Map([[t.id, t]]), jpStart: new Map() }, { rolle, handNein })
  return expandEvents(r)[0]!
}
const fahne = (e: ReleaseEvent): string => (e.erstausgabe ? 'Erstveröffentlichung' : e.imAngebot ? 'Neu bei' : 'keine')
const erwarte = (name: string, soll: string, ...a: Parameters<typeof termin>): void => {
  const ist = fahne(termin(...a))
  pruefe(`${name}: ${soll}`, ist === soll, ist)
}

const log = console.log
console.log = (...a: unknown[]) => (String(a[0]).startsWith('[pipeline]') ? undefined : log(...a))
console.log('Weltweit exklusiv, Ton am Tag danach gemessen:')
const ereignis = termin(film(), titel(), [lesung()])
pruefe('GROTESQQQUE ist die Erstveröffentlichung, nicht „Neu bei Netflix“', fahne(ereignis) === 'Erstveröffentlichung', ereignis)
pruefe('Kalenderdatei: „Erstveröffentlichung bei Netflix“, ohne aniSearch als Quelle', eventSummary(ereignis) === 'Grotesqqque (Erstveröffentlichung bei Netflix)' && !eventDescription(ereignis, {}).includes('aniSearch'), eventSummary(ereignis))
const kennt = film()
termin(kennt, titel(), [lesung()])
pruefe('das Release nennt den Artikel als Beleg', kennt.exklusivBeleg === ARTIKEL, kennt.exklusivBeleg)

const spaet = film()
const [spaeterTermin] = terminiereNeueReleases({ events: [], neue: [spaet], alle: [spaet], titles: new Map([[GROTESQQQUE, titel()]]), handNein: new Set(), pruefungen: new Map([[`${GROTESQQQUE}|netflix`, [{ am: '2026-12-25', ja: true }]]]), geschichten: {} as never })
pruefe('späte Phase ebenso', fahne(spaeterTermin!) === 'Erstveröffentlichung', spaeterTermin)
const belege = exklusivBelege([lesung()] as never)
pruefe('Belege aus der Datei gelesen wie aus der Liste', ladeExklusivBelege().size === 1 && JSON.stringify([...ladeExklusivBelege()]) === JSON.stringify([...belege]), [...ladeExklusivBelege()])
pruefe('Bausteine: Beleg gefunden, ohne Beleg keiner', exklusivLaut(film(), titel(), belege) === ARTIKEL && exklusivBelegFuer(film(), titel(), [], new Map(), belege) === ARTIKEL && exklusivBelegFuer(film(), titel(), [], new Map(), new Map()) === undefined && markiereExklusiv({ alle: [film()], pruefen: [film()], titles: new Map([[GROTESQQQUE, titel()]]), handNein: new Set(), belege }) === 0)

console.log('Weltweit exklusiv, Synchro nicht am Tag belegt: keine der beiden Fahnen')
for (const [name, id] of [['noch nie geprüft (vor dem Start)', UNGEPRUEFT], ['Ja erst drei Tage nach dem Start', SPAET]] as const) erwarte(name, 'keine', film({ titleId: id }), titel({ id }), [lesung()])

console.log('Ohne tragenden Beleg bleibt „Neu bei“:')
erwarte('keine Lesung', 'Neu bei', film(), titel(), [])
erwarte('nur „exklusiv“, nicht weltweit', 'Neu bei', film(), titel(), [lesung({ zitat: 'ab dem 24. Dezember 2026 exklusiv bei Netflix' })])
erwarte('anderer Tag', 'Neu bei', film(), titel(), [lesung({ datum: '2026-12-23' })])
erwarte('anderer Anbieter', 'Neu bei', film(), titel(), [lesung({ plattform: 'disneyplus' })])
erwarte('anderer Titel aus demselben Artikel', 'Neu bei', film(), titel(), [lesung({ titel: 'Banana Fish' })])
erwarte('Artikel ist keine Quelle des Termins', 'Neu bei', film({ sources: ['https://www.netflix.com/title/83185761'] }), titel(), [lesung()])
erwarte('Ankündigung statt Start', 'Neu bei', film(), titel(), [lesung({ art: 'ankuendigung' })])

console.log('Der Beleg ist da, aber etwas widerspricht: „Neu bei“')
const davor = (o: Partial<Release>) => film({ slug: 'davor', sources: [], ...o })
erwarte('Prüfung nach dem Start ohne deutschen Ton', 'Neu bei', film({ titleId: WIDERLEGT }), titel({ id: WIDERLEGT }), [lesung()])
erwarte('frühere deutsche Disc', 'Neu bei', film(), titel(), [lesung()], [davor({ platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2026-01-01' } as Release['schedule'] })])
const zurueck = film({ rueckkehr: true })
termin(zurueck, titel(), [lesung()])
pruefe('Rückkehr ins Programm: kein Beleg am Release', zurueck.exklusivBeleg === undefined && zurueck.erstausgabe === undefined, zurueck)
erwarte('Handbeleg „nur Untertitel“ ohne Tag', 'Neu bei', film(), titel(), [lesung()], [], () => new Set([`${GROTESQQQUE}|netflix`]))
erwarte('anderer Streaming-Anbieter am selben Tag', 'Neu bei', film(), titel(), [lesung()], [davor({ platform: 'primevideo' })])
erwarte('deutscher Weg bei einem anderen Anbieter', 'Neu bei', film(), titel({ streams: [{ platform: 'primevideo', dub: true }] as Title['streams'] }), [lesung()])
erwarte('nur abgeleitetes Deutsch bei einem anderen Anbieter ist kein Gegenbeleg', 'Erstveröffentlichung', film(), titel({ streams: [{ platform: 'primevideo', dub: true, dubAbgeleitet: 'kanal-erbt' }] as Title['streams'] }), [lesung()])
erwarte('aniSearch nennt eine frühere deutsche Ausgabe', 'Neu bei', film(), titel({ deErstausgabe: { von: '2020-01-01', synchro: true } as Title['deErstausgabe'] }), [lesung()])
const bleach = (o: Partial<Release> = {}) => film({ slug: 'bleach-the-calamity', titleId: BLEACH, name: 'Bleach', platform: 'disneyplus', schedule: { firstEpisodeDate: '2026-07-25' }, ...o })
const bleachTitel = titel({ id: BLEACH, titleDe: 'Bleach', streams: [{ platform: 'disneyplus', dub: true }] as Title['streams'], deErstausgabe: { von: '2026-07-25', publisher: 'The Walt Disney Company', synchro: true } as Title['deErstausgabe'] })
const bleachLesung = lesung({ titel: 'Bleach', plattform: 'disneyplus', datum: '2026-07-25' })
erwarte('Bleach „The Calamity“ (Nein am 20.08., Ja ab 08.10.), selbst mit „weltweit exklusiv“', 'Neu bei', bleach(), bleachTitel, [bleachLesung])
erwarte('… auch wenn das Nein nur noch in den Prüfungen steht', 'Neu bei', bleach(), bleachTitel, [bleachLesung], [], () => new Set())
erwarte('… ebenso als Serie mit Katalogdatum', 'Neu bei', bleach({ releaseType: 'batch', dateMeaning: 'available-from' }), bleachTitel, [bleachLesung])

erwarte('Katalogdatum, Synchro nicht am Tag belegt', 'Neu bei', film({ titleId: UNGEPRUEFT, dateMeaning: 'available-from' }), titel({ id: UNGEPRUEFT }), [lesung()])

console.log('Film mit aniSearch-Tag (trägt weiter, wenn die Lesung nach 90 Tagen verfällt):')
const anisearch = (von: string) => titel({ deErstausgabe: { von, publisher: 'Netflix, Inc.', synchro: true } as Title['deErstausgabe'] })
erwarte('Verlag Netflix, Tag gleich, Ja am Tag danach', 'Erstveröffentlichung', film(), anisearch('2026-12-24'), [])
erwarte('anderer Tag', 'Neu bei', film(), anisearch('2026-12-26'), [])
erwarte('Kino bleibt ohne Fahne', 'keine', film({ platform: 'kino' }), anisearch('2026-12-24'), [])

console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
