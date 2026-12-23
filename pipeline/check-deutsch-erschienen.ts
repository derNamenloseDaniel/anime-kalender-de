/**
 * Zusicherungen zu „schon auf Deutsch erschienen“ (DD-33 bis DD-35, 22.12.2026): Überschrift, Status-Pille und Statusfilter der Datenbank und der Antwortkasten
 * geben dieselbe Auskunft. Fälle aus dem Bestand vom 22.12.2026, eingefroren. Aufruf: npx tsx pipeline/check-deutsch-erschienen.ts (läuft in `check:logic`).
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { deutschErschienen, discOderKinoErschienen, erstausgabeVorbei, schonErschienen } from '../shared/deutsch-erschienen.ts'
import { ersterDiscTermin, erstausgabeVorDisc, hatDeutschenStream } from '../shared/erste-disc.ts'
import { titleStatus } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Release, ReleaseStatus, Title } from '../shared/types.ts'
import { DbKarte } from '../web/src/components/db-karte.tsx'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { antwortKopf } from '../web/src/components/detail/antwort-kopf.tsx'
import { reihenLageVon } from '../web/src/components/detail/reihen-reiter-liste.ts'
import { statusDerKachel, stufeTitelEin } from '../web/src/lib/db-relevanz.ts'
import { EMPTY_FILTERS, filterTitles } from '../web/src/lib/filters.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { festeUhr } from '../tools/feste-uhr.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Die echte Uhr steht weit weg vom Stichtag: Wer „heute“ nicht durchreicht, fällt auf. */
festeUhr('2031-05-05T10:00:00Z')
const HEUTE = '2026-12-22'
const titel = (id: number, extra: Partial<Title> = {}) => ({ id, slug: `t-${id}`, titleDe: `Titel ${id}`, format: 'TV', episodes: 12, jpEnd: '2005-10-28', dubConfidence: 'low', genres: [], streams: [], ...extra }) as unknown as Title
const termin = (titleId: number, platform: string, von: string, extra: Record<string, unknown> = {}) => {
  const { schedule, ...rest } = extra as { schedule?: object }
  return { slug: `r-${titleId}-${platform}-${von}`, titleId, name: `Titel ${titleId}`, platform, releaseType: platform === 'disc' ? 'disc' : platform === 'kino' ? 'movie' : 'batch', year: Number(von.slice(0, 4)), sources: [], schedule: { firstEpisodeDate: von, ...schedule }, ...rest } as unknown as Release
}
const wochen = (titleId: number, platform: string, von: string, folgen: number) => termin(titleId, platform, von, { releaseType: 'weekly', schedule: { episodeCount: folgen } })
const strom = (extra: Record<string, unknown> = {}) => [{ platform: 'crunchyroll', url: 'https://x.invalid', dub: true, ...extra }] as unknown as Title['streams']
const seit = (von?: string, extra: Record<string, unknown> = {}) => ({ von, synchro: true, ...extra }) as Title['deErstausgabe']

console.log('\nDatenbank: Überschrift und Status-Pille (DD-33)')
const paar = (name: string, t: Title, r: Release[], stufe: string, status: ReleaseStatus, heute = HEUTE) => {
  const ist = [stufeTitelEin(t, r, heute).art, titleStatus(r, heute, t)]
  pruefe(`${name} → ${stufe}, ${status}`, ist[0] === stufe && ist[1] === status, ist)
}
paar('Trinity Blood: deutsch seit 2006, Prime Video ab 2027', titel(900001, { deErstausgabe: seit('2006-08-11', { bis: '2007-07-27' }) }), [termin(900001, 'primevideo', '2027-01-22')], 'erschienen', 'erschienen')
paar('Neon Genesis Evangelion: deutscher Stream, Disc 2027', titel(900002, { streams: strom() }), [termin(900002, 'disc', '2027-02-05')], 'erschienen', 'erschienen')
paar('Elainas Reise: Crunchyroll vorbei, Disc 2027', titel(900003), [termin(900003, 'crunchyroll', '2026-01-10'), termin(900003, 'disc', '2027-02-05')], 'erschienen', 'abgeschlossen')
paar('Fernsehen vorbei, Disc 2027', titel(900004), [wochen(900004, 'tv', '2026-01-10', 3), termin(900004, 'disc', '2027-02-05')], 'erschienen', 'abgeschlossen')
paar('My-Hime Specials: nur die Erstausgabe, kein Termin', titel(900005, { deErstausgabe: seit('2006-08-11') }), [], 'erschienen', 'erschienen')
paar('M.D. Geist II: Erstausgabe ohne Tag', titel(900006, { deErstausgabe: seit() }), [], 'erschienen', 'erschienen')
paar('Afro Samurai: Erstausgabe ohne Synchro-Marke, Sprechrollen belegt', titel(900007, { hasVoices: true, deErstausgabe: { von: '2008-08-04' } as Title['deErstausgabe'] }), [termin(900007, 'disc', '2027-02-05')], 'erschienen', 'erschienen')
paar('Kaiju No. 8 Staffel 2: Disc 2027, Crunchyroll nennt deutsche Folgen', titel(900008, { deErstausgabe: seit('2027-03-05'), streams: strom({ dubRanges: [{ from: 1, to: 11, dub: true }] }) }), [termin(900008, 'disc', '2027-03-05')], 'erschienen', 'erschienen')
paar('Vol. 1 steht aus, aber ein deutscher Stream läuft schon', titel(900009, { deErstausgabe: seit('2026-07-01'), streams: strom() }), [termin(900009, 'disc', '2027-02-05', { name: 'Titel – Vol. 1' })], 'erschienen', 'erschienen')
paar('Disc seit heute da, Erstausgabe laut aniSearch erst 2027, zweite Disc folgt', titel(900010, { deErstausgabe: seit('2027-02-05') }), [termin(900010, 'disc', HEUTE), termin(900010, 'disc', '2027-02-05')], 'erschienen', 'airing')
paar('dieselbe Disc gestern', titel(900010, { deErstausgabe: seit('2027-02-05') }), [termin(900010, 'disc', '2026-12-21'), termin(900010, 'disc', '2027-02-05')], 'erschienen', 'abgeschlossen')
console.log('  Gegenfälle: noch nicht erschienen')
paar('nur eine Disc 2027', titel(900011), [termin(900011, 'disc', '2027-02-05')], 'bald', 'tba')
paar('Erstausgabe erst morgen', titel(900012, { deErstausgabe: seit('2026-12-23') }), [termin(900012, 'disc', '2026-12-23')], 'bald', 'tba')
paar('Erstausgabe heute, Termin folgt', titel(900013, { deErstausgabe: seit(HEUTE) }), [termin(900013, 'primevideo', '2027-01-22')], 'erschienen', 'erschienen')
paar('Fernsehen vorbei, deutsche Erstausgabe laut aniSearch erst 2027', titel(900014, { deErstausgabe: seit('2027-02-05') }), [wochen(900014, 'tv', '2026-01-10', 3), termin(900014, 'disc', '2027-02-05')], 'bald', 'tba')
paar('Stream ohne deutsche Folgen (Ankündigung), Erstausgabe 2027', titel(900015, { deErstausgabe: seit('2027-02-05'), streams: strom() }), [termin(900015, 'disc', '2027-02-05')], 'bald', 'tba')
paar('angenommene deutsche Folgen (Prime-Kanal), Erstausgabe 2027', titel(900023, { deErstausgabe: seit('2027-02-05'), streams: strom({ dubAbgeleitet: 'kanal-erbt', dubRanges: [{ from: 1, to: 12, dub: true }] }) }), [termin(900023, 'disc', '2027-02-05')], 'bald', 'tba')
paar('Virgin Road: Tag der Erstausgabe vorbei, Vol. 1 steht aus', titel(900016, { deErstausgabe: seit('2026-04-11') }), [termin(900016, 'disc', '2027-02-05', { name: 'Virgin Road – Vol. 1' })], 'bald', 'tba')
paar('widerlegter früherer Termin', titel(900017), [termin(900017, 'crunchyroll', '2026-01-10', { widerlegt: { am: '2026-02-01' } }), termin(900017, 'disc', '2027-02-05')], 'bald', 'tba')
paar('kein Termin, keine Erstausgabe', titel(900018), [], 'unbekannt', 'unbekannt')
pruefe('Erstausgabe ohne Synchro-Marke und ohne Sprechrollen ist keine deutsche Fassung', !erstausgabeVorbei(titel(900019, { deErstausgabe: { von: '2008-08-04' } as Title['deErstausgabe'] }), [], HEUTE))
pruefe('Erstausgabe läuft noch bis heute: nicht vorbei, bis gestern: vorbei', !erstausgabeVorbei(titel(900020, { deErstausgabe: seit('2026-10-01', { bis: HEUTE }) }), [], HEUTE) && erstausgabeVorbei(titel(900020, { deErstausgabe: seit('2026-10-01', { bis: '2026-12-21' }) }), [], HEUTE))
pruefe('Termin heute zählt als begonnen, morgen nicht', deutschErschienen(titel(900021), [termin(900021, 'disc', HEUTE)], HEUTE) && !deutschErschienen(titel(900021), [termin(900021, 'disc', '2026-12-23')], HEUTE))
const vol1 = [termin(900024, 'disc', '2027-03-05', { name: 'T – Vol. 2' }), termin(900024, 'disc', '2027-02-05', { name: 'T – Vol. 1' }), termin(900024, 'kino', '2027-01-05')]
pruefe('schonErschienen: Disc heute ja, morgen nein, Fernsehen nein', schonErschienen(titel(900024), [termin(900024, 'disc', HEUTE)], HEUTE) && !schonErschienen(titel(900024), vol1, HEUTE) && !schonErschienen(titel(900024), [termin(900024, 'tv', '2026-01-10')], HEUTE))
pruefe('erstausgabeVorDisc: Vol. 1 steht aus ja; nein mit deutschem Stream oder früherem Kinotermin', erstausgabeVorDisc(titel(900024), vol1, HEUTE) && !erstausgabeVorDisc(titel(900024, { streams: strom() }), vol1, HEUTE) && !erstausgabeVorDisc(titel(900024), [...vol1, termin(900024, 'kino', HEUTE)], HEUTE))
pruefe('ersterDiscTermin: der früheste Band, nicht der Kinotermin; ohne Disc leer', ersterDiscTermin(vol1) === '2027-02-05' && ersterDiscTermin([]) === '', ersterDiscTermin(vol1))
pruefe('hatDeutschenStream: nur dub true, auch angenommen; ohne Titel nein', hatDeutschenStream(titel(1, { streams: strom({ dubAbgeleitet: 'joyn-pauschal' }) })) && !hatDeutschenStream(titel(1, { streams: strom({ dub: false }) })) && !hatDeutschenStream(undefined))
pruefe('ohne Titel bleibt ein künftiger Termin „TBA“', titleStatus([termin(900022, 'crunchyroll', '2026-01-10'), termin(900022, 'disc', '2027-02-05')], HEUTE) === 'tba')

console.log('\nDatenbank: Statusfilter findet, was die Pille sagt')
const trifft = (t: Title, r: Release[], s: ReleaseStatus, excluded = EMPTY_FILTERS.excluded, eingeschlossen = true) =>
  filterTitles([t], { releasesByTitle: new Map([[t.id, r]]) } as never, { ...EMPTY_FILTERS, statuses: eingeschlossen ? [s] : [], excluded }, HEUTE, new Set()).length === 1
const evangelion = titel(900031, { streams: strom() })
const evaDisc = [termin(900031, 'disc', '2027-02-05')]
pruefe('„Erschienen“ findet Evangelion über den Stream, „TBA“ über die angekündigte Disc', trifft(evangelion, evaDisc, 'erschienen') && trifft(evangelion, evaDisc, 'tba'))
const burst = titel(900032, { deErstausgabe: seit('2005-05-30', { publisher: 'Panini Video' }) })
const burstDisc = [termin(900032, 'disc', '2027-02-05')]
pruefe('„Erschienen“ findet Burst Angel (kein Stream) über die alte Disc', trifft(burst, burstDisc, 'erschienen'))
pruefe('„TBA“ ausgeschlossen: Burst Angel bleibt, ein Titel mit nur künftiger Disc fällt weg', trifft(burst, burstDisc, 'tba', { ...EMPTY_FILTERS.excluded, statuses: ['tba'] }, false) && !trifft(titel(900033), [termin(900033, 'disc', '2027-02-05')], 'tba', { ...EMPTY_FILTERS.excluded, statuses: ['tba'] }, false))
const wege = (t: Title, r: Release[], f: Partial<typeof EMPTY_FILTERS>) => filterTitles([t], { releasesByTitle: new Map([[t.id, r]]) } as never, { ...EMPTY_FILTERS, ...f }, HEUTE, new Set()).length === 1
pruefe('Plattform „Disc“ und „Erschienen“: Burst Angel ja, Evangelion (alte Fassung nur als Stream) nein', wege(burst, burstDisc, { platforms: ['disc'], statuses: ['erschienen'] }) && !wege(evangelion, evaDisc, { platforms: ['disc'], statuses: ['erschienen'] }))
pruefe('ein Stream erbt „Läuft“ nicht vom Termin eines anderen Anbieters', !wege(titel(900035, { streams: strom({ platform: 'netflix' }) }), [wochen(900035, 'crunchyroll', '2026-12-01', 12)], { platforms: ['netflix'], statuses: ['airing'] }))
pruefe('laufende Serie mit Stream: „Erschienen“ findet sie nicht', !trifft(titel(900034, { streams: strom() }), [wochen(900034, 'crunchyroll', '2026-12-01', 12)], 'erschienen'))

console.log('\nKachel und Reiter')
const s1 = titel(900041, { streams: strom() })
const s2 = titel(900042, { jpEnd: undefined })
const karte = (members: Title[], r: Release[]) => {
  const by = new Map(members.map((m) => [m.id, r.filter((x) => x.titleId === m.id)]))
  const nichts = () => {}
  const html = renderToStaticMarkup(h(DbKarte, { main: members[0], members, data: { releasesByTitle: by }, today: HEUTE, grouped: members.length > 1, favorites: new Set(), hidden: new Set(), onToggleFavorite: nichts, onToggleHidden: nichts, onOpenTitle: nichts, share: nichts, copiedSlug: null } as never))
  return { html, status: statusDerKachel(members, by, HEUTE) }
}
const neuausgabe = karte([s1, s2], [termin(900041, 'disc', '2027-02-05')])
pruefe('Reihe: Neuausgabe der erschienenen Staffel → Kachel „Erschienen“, nicht „TBA“', neuausgabe.status === 'erschienen' && neuausgabe.html.includes('Erschienen') && !neuausgabe.html.includes('TBA'), neuausgabe.status)
const neueStaffel = karte([s1, s2], [termin(900042, 'crunchyroll', '2027-02-05')])
pruefe('Reihe: neue Staffel angekündigt → Kachel „TBA“', neueStaffel.status === 'tba' && neueStaffel.html.includes('TBA') && !neueStaffel.html.includes('Erschienen'), neueStaffel.status)
pruefe('Reihe: laufende Staffel gewinnt, ohne Angaben „Termin unbekannt“', karte([s1, s2], [wochen(900042, 'crunchyroll', '2026-12-01', 12)]).status === 'airing' && karte([s2], []).status === 'unbekannt')
pruefe('Staffel-Reiter: der nächste Termin bleibt „kommt“, auch bei einer Neuausgabe', reihenLageVon(s1, [termin(900041, 'disc', '2027-02-05')], HEUTE, berlinToUtc(HEUTE, '12:00')) === 'kommt')

console.log('\nDatenbank-Gruppe und Kasten (DD-34)')
const kastenArt = (t: Title, r: Release[], heute = HEUTE) => berechneAntwort({ title: t, releases: r, today: heute, jetzt: berlinToUtc(heute, '12:00') })
const detektivin = titel(900051, { jpEnd: '2026-12-30', episodes: 13, streams: strom() })
const cr = wochen(900051, 'crunchyroll', '2026-10-28', 13)
const mitPrime = (von: string, extra = {}) => stufeTitelEin(detektivin, [cr, termin(900051, 'primevideo', von, extra)], HEUTE)
const dt = mitPrime('2026-10-07')
pruefe('The Detective Is Already Dead Staffel 2: „Läuft jetzt“ ab dem Wochenplan, der Kasten nennt die nächste Folge', dt.art === 'laeuft' && dt.ab === '2026-10-28' && kastenArt(detektivin, [cr, termin(900051, 'primevideo', '2026-10-07')])?.art === 'laeuft', dt)
pruefe('Abstand 60 Tage: läuft; 61 Tage: der frühere Start ist die erste Fassung', mitPrime('2026-08-29').art === 'laeuft' && mitPrime('2026-08-28').art === 'erschienen', [mitPrime('2026-08-29').art, mitPrime('2026-08-28').art])
pruefe('Gegenfall: Der frühere Start nennt seine Folgen (Staffel komplett da) → „Schon erschienen“', mitPrime('2026-10-07', { schedule: { episodeCount: 13 } }).art === 'erschienen')
const fruehWoche = stufeTitelEin(detektivin, [cr, termin(900051, 'primevideo', '2026-10-07', { releaseType: 'weekly', schedule: { lastEpisodeDate: '2026-10-14' } })], HEUTE)
pruefe('Gegenfall: Der frühere Termin war selbst ein Wochenplan → „Schon erschienen“', fruehWoche.art === 'erschienen', fruehWoche)
const nurTv = stufeTitelEin(detektivin, [wochen(900051, 'tv', '2026-10-28', 13), termin(900051, 'primevideo', '2026-10-07')], HEUTE)
pruefe('Gegenfall: danach läuft nur das Fernsehen → „Schon erschienen“', nurTv.art === 'erschienen', nurTv)
const zweitesPaket = stufeTitelEin(detektivin, [termin(900051, 'crunchyroll', HEUTE), termin(900051, 'primevideo', '2026-12-01')], HEUTE)
pruefe('Gegenfall: danach nur ein weiteres Paket heute → „Schon erschienen“', zweitesPaket.art === 'erschienen', zweitesPaket)
const mitMarke = stufeTitelEin(titel(900052, { deErstausgabe: seit('2026-10-07'), streams: strom() }), [{ ...cr, titleId: 900052 }, termin(900052, 'primevideo', '2026-10-07')], HEUTE)
pruefe('dieselbe Regel mit Erstausgabe laut aniSearch', mitMarke.art === 'laeuft' && mitMarke.ab === '2026-10-28', mitMarke)

console.log('\nKasten: Disc und Kino belegen die deutsche Fassung (DD-35)')
const kopf = (t: Title, r: Release[], heute = HEUTE) => {
  const antwort = kastenArt(t, r, heute)
  const k = antwortKopf({ antwort, relativImSatz: (d: string) => d, T: translate as never, betont: (x: unknown) => x, ohneSprachbeleg: undefined, releases: r, folgenZahl: undefined, deSeitNeben: '', title: t, today: heute } as never)
  return `${String(k.haupt)}|${k.neben}|${k.gedaempft ? 'gedämpft' : 'hell'}`
}
const satz = (name: string, soll: string, ist: string) => pruefe(`${name} → ${soll}`, ist === soll, ist)
const voltron = titel(3609, { episodes: 52 })
const voltronDvds = ['2008-03-31', '2008-08-25', '2011-04-29'].map((d) => termin(3609, 'disc', d))
satz('Voltron: DVDs seit 2008', 'Auf Deutsch verfügbar||hell', kopf(voltron, voltronDvds))
const film = titel(900061, { format: 'MOVIE', episodes: 1, jpEnd: '2005-01-01' })
satz('Der König der Affen (Film): Disc seit 2022', 'Auf Deutsch verfügbar||hell', kopf(film, [termin(900061, 'disc', '2022-11-25')]))
const witch = titel(143103, { format: 'MOVIE', episodes: 1, jpEnd: '2026-11-20' })
const kino = [termin(143103, 'kino', '2027-01-26')]
satz('Witch on the Holy Night: Kinostart steht aus', 'Deutsche Synchro angekündigt|Streamstart noch nicht bekannt|hell', kopf(witch, kino))
satz('Witch on the Holy Night am Kinostart', 'Auf Deutsch verfügbar|Streamstart noch nicht bekannt|hell', kopf(witch, kino, '2027-01-26'))
console.log('  Gegenfälle')
satz('kein Termin', 'Noch keine deutsche Fassung||gedämpft', kopf(titel(900063), []))
satz('Film ohne Termin', 'Noch keine deutsche Fassung|Kein deutscher Anbieter führt ihn bisher|gedämpft', kopf(film, []))
satz('Streaming-Start ohne Sprachangabe (Simulcast)', 'Noch keine deutsche Fassung||gedämpft', kopf(titel(900064), [termin(900064, 'crunchyroll', '2026-12-04')]))
satz('Kinostart mit offener Sprache', 'Noch keine deutsche Fassung|Streamstart noch nicht bekannt|gedämpft', kopf(witch, [{ ...kino[0]!, sprache: 'offen' } as Release]))
pruefe('ein Band ist da, der nächste folgt: der Kasten nennt weiter die Bände', kastenArt(titel(900065), [termin(900065, 'disc', '2026-12-01', { name: 'Vol. 1' }), termin(900065, 'disc', '2027-02-05', { name: 'Vol. 2' })])?.art === 'disc')
pruefe('Beleg nur bis heute, nicht widerlegt, nicht mit offener Sprache', discOderKinoErschienen([termin(1, 'disc', HEUTE)], HEUTE) && !discOderKinoErschienen([termin(1, 'disc', '2026-12-23')], HEUTE) && !discOderKinoErschienen([termin(1, 'disc', HEUTE, { widerlegt: { am: HEUTE } })], HEUTE) && !discOderKinoErschienen([termin(1, 'disc', HEUTE, { sprache: 'offen' })], HEUTE))
pruefe('Art „disc“ zählt auch ohne die Plattform', discOderKinoErschienen([termin(1, 'unbekannt', HEUTE, { releaseType: 'disc' })], HEUTE))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlles in Ordnung.')
