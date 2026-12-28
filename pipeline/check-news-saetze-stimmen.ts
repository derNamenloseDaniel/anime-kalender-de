/**
 * Zusicherungen zu fünf falschen Aussagen in den News (28.12.2026): „Nach N Jahren endlich im Stream“ trotz früherem Stream, Folgen einer Staffel bei
 * einer anderen, „zurückgezogen“ ohne Rückzug, Fortsetzungen ohne ihre Folgen und Meldungen, die sich selbst ablösen. Dazu: Keine Berichtigung bringt
 * eine Meldung erneut zu Lesern von Feed und Newsletter. Erfundene Titel, feste Uhr, kein Netz.
 */
import type { NewsEintrag, NewsMeldung, Release, Title } from '../shared/types.ts'
import { teil as kachelTeil } from '../web/src/components/news-aufmacher.tsx'
import { newsSatz, newsKurz } from '../web/src/lib/news-text.ts'
import '../web/src/lib/i18n-spaet.ts'
import '../web/src/lib/i18n-spaet-news.ts'
import { newsSatz as mailSatz } from '../worker/src/mail-abschnitte.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { kennungMitAdressgedaechtnis } from './lib/cr-kennung-gedaechtnis.ts'
import { kennungImPfad, titelNachSerienId, waehleStaffel } from './lib/news-cr-zuordnung.ts'
import { mitStaffel } from './lib/news-gesicht.ts'
import { ankuendigungJahre, folgenBereich } from './lib/news-neu-zeile.ts'
import { newsRss } from './lib/news-rss.ts'
import { fassungAn, istTermin, nachfolgerVon, ohneWiederholung, synchroBleibtAngekuendigt, wurdeGesendet } from './lib/news-rueckzug.ts'
import { ohneFalschesEndlich, schonImStream } from './lib/news-schon-im-stream.ts'
import { pflegeTerminverlauf, type DatiertNews, type TerminVerlauf } from './lib/news-verlauf.ts'
import { baueNews, type NewsHistorie } from './lib/news.ts'

/* Über eine Variable: Der Quelltext des Workers braucht die Workers-Typen, die hier nicht gelten (`tools/tsconfig.worker.json`). */
const WORKER = '../worker/src/news-quelle.ts'
const { newsFuerAbonnent } = (await import(WORKER)) as { newsFuerAbonnent: (news: NewsEintrag[], seit: string, iso: string, bis: string, frequency: 'daily') => NewsEintrag[] }

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

const HEUTE = '2026-12-28'
festeUhr(`${HEUTE}T12:00:00Z`)
const ALT = '0000-00-00'
const A2Y = 'https://www.anime2you.de/news'
type Teil<T> = Partial<Record<keyof T, unknown>> & Record<string, unknown>
const titel = (id: number, mehr: Teil<Title> = {}): Title => ({ id, slug: `t-${id}`, titleDe: `T${id}`, streams: [], keywords: [], genres: [], ...mehr }) as unknown as Title
const termin = (slug: string, titleId: number, platform: string, firstEpisodeDate: string, mehr: Teil<Release> = {}, schedule: object = {}): Release =>
  ({ slug, titleId, platform, releaseType: 'batch', sources: [`${A2Y}/${titleId}/`], ...mehr, schedule: { firstEpisodeDate, ...schedule } }) as unknown as Release

console.log('\n„Nach N Jahren endlich im Stream“')
{
  const m = (mehr: object = {}): NewsMeldung => ({ art: 'angekuendigt', platform: 'disneyplus', release: 'neu', datum: '2027-01-06', jahre: 20, discSeitText: '17 Jahren', ...mehr }) as NewsMeldung
  const e = (meldung: NewsMeldung, mehr: object = {}): NewsEintrag => ({ am: '2026-12-25', titelId: 900001, titel: 'T', slug: 't', meldungen: [meldung], ...mehr })
  const nach = (meldung: NewsMeldung, anbieter: Record<string, string>, releases: Release[] = [], mehr: object = {}): NewsMeldung => ohneFalschesEndlich([e(meldung, mehr)], { anbieter }, releases)[0]!.meldungen[0]!
  const bleibt = (x: NewsMeldung): boolean => x.jahre === 20 && x.discSeitText === '17 Jahren'
  const weg = (x: NewsMeldung): boolean => !('jahre' in x) && !('discSeitText' in x) && x.datum === '2027-01-06' && x.release === 'neu'

  pruefe('anderer Anbieter seit jeher: Satz weg, der Rest der Meldung bleibt', weg(nach(m(), { '900001:netflix': ALT })))
  pruefe('… auch beim selben Anbieter und beim Kaufweg (Prime Video)', weg(nach(m(), { '900001:disneyplus': ALT })) && weg(nach(m(), { '900001:primevideo': '2026-10-19' })))
  pruefe('am Tag der Meldung oder danach gesehen: bleibt', bleibt(nach(m(), { '900001:netflix': '2026-12-25', '900001:joyn': '2026-12-27' })))
  pruefe('einen Tag davor gesehen: weg', weg(nach(m(), { '900001:netflix': '2026-12-24' })))
  pruefe('ein anderer Titel zählt nicht; die Staffel der Meldung zählt', bleibt(nach(m(), { '900002:netflix': ALT })) && weg(nach(m({ teilId: 900002 }), { '900002:netflix': ALT })) && bleibt(nach(m({ teilId: 900002 }), { '900001:netflix': ALT })))
  gleich('andere Arten bleiben („neu“ sagt es zum ersten Tag selbst)', nach(m({ art: 'neu' }), { '900001:netflix': ALT }).jahre, 20)
  pruefe('ohne Gedächtnis bleibt der Satz', bleibt(ohneFalschesEndlich([e(m())], {}, [])[0]!.meldungen[0]!))

  const frueher = (mehr: Teil<Release> = {}, platform = 'disneyplus', am = '2026-08-05', schedule: object = {}): NewsMeldung => nach(m(), {}, [termin('s1', 900001, platform, am, mehr, schedule)])
  pruefe('früherer Start desselben Titels: weg', weg(frueher()) && weg(frueher({}, 'joyn', '2027-01-05')))
  pruefe('kein früherer Stream: Disc, Kino, TV, nur Untertitel, geschätzt, widerlegt, gleicher Tag, anderer Titel, der Termin selbst', [frueher({}, 'disc'), frueher({}, 'kino'), frueher({}, 'tv'), frueher({ sprache: 'omu' }), frueher({}, 'disneyplus', '2026-08-05', { estimated: true }), frueher({ widerlegt: { am: '2026-09-01' } }), frueher({}, 'joyn', '2027-01-06'), frueher({ titleId: 900002 }), frueher({ slug: 'neu' })].every(bleibt))

  /* Die Ankündigung selbst hat den Anbieter ins Gedächtnis gebracht: Dort lief noch nichts (Trinity Blood, Peter Pan). */
  const vorschau = { '900001:primevideo': '2026-11-22' }
  pruefe('Anbieter nur aus der Vorschau, alle Termine dort ab dem Tag der Meldung: bleibt', bleibt(nach(m({ datum: '2026-12-31' }), vorschau, [termin('p', 900001, 'primevideo', '2026-12-31')])) && bleibt(nach(m({ datum: '2026-12-25' }), vorschau, [termin('neu', 900001, 'primevideo', '2026-12-25')])))
  pruefe('… lief dort schon etwas: weg', weg(nach(m(), vorschau, [termin('neu', 900001, 'primevideo', '2026-12-24')])))
  pruefe('… seit jeher geführt: weg, auch mit künftigem Termin', weg(nach(m(), { '900001:primevideo': ALT }, [termin('neu', 900001, 'primevideo', '2027-01-06')])))

  const felder = { 'angekuendigt:neu:2027-01-06': { jahre: 20, discSeitText: '17 Jahren', kanal: 'K' }, 'angekuendigt:zwei:2027-01-06': { jahre: 9 } }
  const zwei = ohneFalschesEndlich([e(m()), e(m({ release: 'zwei', jahre: 9 }), { titelId: 900002 })], { anbieter: { '900001:netflix': ALT }, felder }, [])
  gleich('das Gedächtnis verliert nur diesen Satz, die andere Meldung behält ihren', [felder, zwei[1]!.meldungen[0]!.jahre], [{ 'angekuendigt:neu:2027-01-06': { kanal: 'K' }, 'angekuendigt:zwei:2027-01-06': { jahre: 9 } }, 9])
  gleich('im selben Eintrag verliert nur die falsche Meldung den Satz', ohneFalschesEndlich([{ ...e(m()), meldungen: [m(), m({ teilId: 900002, jahre: 9 })] }], { anbieter: { '900001:netflix': ALT } }, [])[0]!.meldungen.map((x) => x.jahre ?? 0), [0, 9])
  const unberuehrt = [e(m()), e(m({ jahre: undefined }))]
  pruefe('was stimmt oder den Satz nicht trägt, bleibt dasselbe Objekt', ohneFalschesEndlich(unberuehrt, { anbieter: {} }, []).every((x, i) => x === unberuehrt[i]) && ohneFalschesEndlich([unberuehrt[1]!], { anbieter: { '900001:netflix': ALT } }, [])[0] === unberuehrt[1])
  pruefe('die Bestandsprüfung fragt dieselbe Regel', schonImStream({ anbieter: { '900001:netflix': ALT } }, [])(e(m()), m()) && !schonImStream({}, [])(e(m()), m()))

  const reihe = { id: 900001, jpYear: 2007, streams: [] } as never
  gleich('eine neue Ankündigung: läuft der Titel anderswo schon, entsteht der Satz nicht', [ankuendigungJahre(reihe, { platform: 'disneyplus', releaseType: 'batch' } as never, '2027-01-06', true), ankuendigungJahre(reihe, { platform: 'disneyplus', releaseType: 'batch' } as never, '2027-01-06')], [{}, { jahre: 20 }])
  const jahreVon = (streams: object[]) => baueNews([titel(900001, { jpYear: 2007, streams })], [termin('neu', 900001, 'disneyplus', '2027-01-06')], [], [], { zuerst: {} }, [], [], new Set(), [], [])[0]!.meldungen.map((x) => x.jahre ?? 0)
  gleich('… im Bau: ein eigenes Ja bei Netflix, keins, nur eins beim selben Anbieter', [[{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }], [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }], [{ platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-1', dub: true }]].map(jahreVon), [[0], [20], [20]])
}

console.log('\nFolgen einer Staffel, deren Adresse keine Serienkennung nennt')
{
  const SERIE = 'G4PH0WX5J'
  const mit = `https://www.crunchyroll.com/de/series/${SERIE}/aoashi`
  const ohne = 'https://www.crunchyroll.com/de/aoashi'
  const kennung = kennungMitAdressgedaechtnis({ [ohne]: { seriesId: SERIE }, 'https://www.crunchyroll.com/de/anders': { seriesId: 'GANDERS1' } }, kennungImPfad)
  const cr = (id: number, url: string) => titel(id, { franchiseId: 900011, streams: [{ platform: 'crunchyroll', url, dub: true }] })
  /* Staffel 2 steht im Bestand vor Staffel 1: Der Rückfall darf trotzdem nicht wechseln. */
  const [s2, s1, fremd] = [cr(900012, ohne), cr(900011, mit), cr(900013, 'https://www.crunchyroll.com/de/anders')]
  const termine = [termin('s1', 900011, 'crunchyroll', '2022-04-09', { platformUrl: mit }, { episodeCount: 24 }), termin('s2', 900012, 'crunchyroll', '2026-10-25', { platformUrl: ohne, releaseType: 'weekly' }, { episodeCount: 12 })]
  const karte = titelNachSerienId([s2, fremd, s1], kennung)
  gleich('beide Staffeln an ihrer Serie, die mit Kennung zuerst', [...karte].map(([k, v]) => [k, v.map((t) => t.id)]), [[SERIE, [900011, 900012]], ['GANDERS1', [900013]]])
  gleich('ohne Gedächtnis wie bisher', [...titelNachSerienId([s2, fremd, s1])].map(([k, v]) => [k, v.map((t) => t.id)]), [[SERIE, [900011]]])
  gleich('nur Crunchyroll-Wege fragen das Gedächtnis', titelNachSerienId([titel(900014, { streams: [{ platform: 'netflix', url: ohne }] })], kennung).size, 0)
  gleich('Folge 10 im Dezember: Staffel 2; vor ihrem Start und über ihrer Zahl: Staffel 1', [waehleStaffel(karte.get(SERIE), termine, SERIE, '2026-12-27', [10], kennung), waehleStaffel(karte.get(SERIE), termine, SERIE, '2026-10-24', [10], kennung), waehleStaffel(karte.get(SERIE), termine, SERIE, '2026-12-27', [20], kennung)].map((t) => t?.id), [900012, 900011, 900011])
  const folge = { serieId: SERIE, serie: 'Aoashi', nummer: 10, staffel: 'Staffel 2', verfuegbarAb: '2026-12-27T09:00:00.000Z', gesehenAm: '2026-12-27' }
  const eintrag = baueNews([s2, fremd, s1], termine, [], [folge], { zuerst: {} }, [], [], new Set(), [], [], kennung).find((x) => x.meldungen.some((y) => y.art === 'folgen'))!
  const m = eintrag.meldungen.find((x) => x.art === 'folgen')!
  gleich('im Bau: Meldung bei Staffel 2, Eintrag weiter bei der Reihe, Quelle mit Serienkennung (daran hängt die Messung)', [eintrag.titelId, m.teilId, m.von, m.quelle], [900011, 900012, 10, mit])
}

console.log('\n„Zurückgezogen“')
const stand = (titelId: number, platform: string | undefined, datum: string, mehr: object = {}): TerminVerlauf => ({ datum, art: 'angekuendigt', titelId, name: `T${titelId}`, wurzel: titelId, am: '2026-12-17', quelle: `${A2Y}/1086054/`, ...(platform ? { platform } : {}), ...mehr }) as TerminVerlauf
const heutige = (titelId: number, mehr: object): DatiertNews => ({ art: 'angekuendigt', am: '2026-12-15', titel: titel(titelId), schluessel: `h-${titelId}`, ...mehr }) as unknown as DatiertNews
function verlauf(vergangen: Record<string, TerminVerlauf[]>, datiert: DatiertNews[] = [], releases: Release[] = []): { raus: DatiertNews[]; historie: NewsHistorie } {
  const historie: NewsHistorie = { zuerst: {}, vergangen, termine: { sperre: [] } }
  const raus = pflegeTerminverlauf({ datiert, nachId: new Map(), historie, vorherige: [], name: (t) => t.titleDe!, wurzel: (t) => t.id, grenze: '2026-08-30', heute: HEUTE, nurOriginalton: new Set(), releases })
  return { raus, historie }
}
const art = (m: NewsMeldung): string => (m.zurueckgezogen ? 'zurückgezogen' : m.ersetzt ? `ersetzt ${m.ersetzt.datum}` : 'gilt')
const arten = (raus: DatiertNews[]): string[] => raus.map((m) => `${m.titel.id} ${art(m)}`)
{
  const crunchyroll = (id: number, mehr: object = {}) => stand(id, 'crunchyroll', '2027-01-09', mehr)
  const zusage = [heutige(900021, { omu: 'synchro-angekuendigt', anbieter: 'Crunchyroll' }), heutige(900022, { omu: 'synchro-angekuendigt', platform: 'crunchyroll' }), heutige(900023, { omu: 'synchro-angekuendigt', anbieter: 'KSM' }), heutige(900024, { omu: 'synchro-erwartet', platform: 'crunchyroll' })]
  const wegen = arten(verlauf({ a: [crunchyroll(900021)], b: [crunchyroll(900022)], c: [crunchyroll(900023)], d: [crunchyroll(900024)], e: [crunchyroll(900025)] }, zusage).raus)
  gleich('Synchro beim selben Anbieter weiter angekündigt (mit oder ohne Anbieterkennung): kein Vermerk; anderer Anbieter, nur erwartet, nichts angekündigt: zurückgezogen', wegen, ['900023 zurückgezogen', '900024 zurückgezogen', '900025 zurückgezogen'])
  const reihe = arten(verlauf({ falsch: [crunchyroll(900026, { wurzel: 900021 })], richtig: [crunchyroll(900021)], artikel: [crunchyroll(900027, { wurzel: 900021, quelle: `${A2Y}/2/` })], tag: [{ ...crunchyroll(900028, { wurzel: 900021 }), datum: '2027-01-10' }], disc: [{ ...crunchyroll(900029, { wurzel: 900021 }), art: 'disc' }] }, zusage).raus)
  gleich('derselbe Artikel und Tag am falschen Titel der Reihe: kein Vermerk; anderer Artikel, Tag oder andere Art: zurückgezogen', reihe, ['900027 zurückgezogen', '900028 zurückgezogen', '900029 zurückgezogen'])
  gleich('steht der Termin noch im Bestand (widerlegt), bleibt der Rückzug', arten(verlauf({ a: [crunchyroll(900021)] }, zusage, [termin('a', 900021, 'crunchyroll', '2027-01-09')]).raus), ['900021 zurückgezogen'])
  gleich('nur der Tag wich einem neuen: ersetzt', arten(verlauf({ a: [crunchyroll(900021)] }, [...zusage, heutige(900021, { release: 'a', platform: 'crunchyroll', datum: '2027-02-01' })]).raus), ['900021 ersetzt 2027-02-01'])

  const tv = (id: number, datum: string, am: string, wegAm?: string, mehr: object = {}) => ({ ...stand(id, 'tv', datum, mehr), am, ...(wegAm ? { wegAm } : {}) })
  const lief = verlauf({ alt: [tv(900031, '2026-12-25', '2026-12-25')], neu: [tv(900032, '2026-12-25', '2026-12-20', '2026-12-26')], selbst: [tv(900033, '2026-12-25', '2026-12-20', '2026-12-25')], vorher: [tv(900034, '2026-12-25', '2026-12-20', '2026-12-24')], offen: [tv(900035, '2026-12-25', '2026-12-20')], stream: [{ ...stand(900036, 'netflix', '2026-12-25'), am: '2026-12-25' }], spaet: [tv(900037, '2026-12-25', '2026-12-25', undefined, { art: 'verspaetet' })] }).raus
  gleich('Sendung, die an ihrem Tag noch im Programm stand: gilt; vorher weg, Zeitpunkt unbekannt, Stream oder andere Art: zurückgezogen', arten(lief), ['900031 gilt', '900032 gilt', '900033 gilt', '900034 zurückgezogen', '900035 zurückgezogen', '900036 zurückgezogen', '900037 zurückgezogen'])
  const { titel: _t, ...gelaufen } = lief[0]!
  gleich('… wie sie dastand: Tag, Quelle, Schlüssel der Meldung, ohne Verweis auf den fehlenden Termin', gelaufen, { art: 'angekuendigt', platform: 'tv', datum: '2026-12-25', quelle: `${A2Y}/1086054/`, belege: [{ url: `${A2Y}/1086054/`, name: 'anime2you.de' }], am: '2026-12-25', schluessel: 'angekuendigt:alt:2026-12-25' })
  gleich('steht der TV-Termin noch im Bestand, bleibt der Rückzug', arten(verlauf({ a: [tv(900031, '2026-12-25', '2026-12-25')] }, [], [termin('a', 900031, 'tv', '2026-12-25')]).raus), ['900031 zurückgezogen'])
}

console.log('\nEine Meldung löst sich nicht selbst ab')
{
  const n = (datum: string, mehr: object = {}) => stand(900041, 'netflix', datum, mehr)
  const doppelt = verlauf({ a: [n('2027-01-01', { wegAm: '2026-12-22' }), n('2027-01-01', { quelle: `${A2Y}/2/`, wegAm: '2026-12-24' })] })
  gleich('zweimal derselbe Stand: ein Vermerk, keine Ablösung', arten(doppelt.raus), ['900041 zurückgezogen'])
  gleich('… mit der ersten Quelle, auch über einen anderen Stand hinweg', [doppelt.raus[0]!.quelle, verlauf({ a: [n('2027-01-15', { geschaetzt: true }), n('2027-01-08'), n('2027-01-15', { quelle: `${A2Y}/2/` })] }).raus.map((m) => [m.datum, m.quelle, m.geschaetzt ?? false, art(m)])], [`${A2Y}/1086054/`, [['2027-01-08', `${A2Y}/1086054/`, false, 'ersetzt 2027-01-15'], ['2027-01-15', `${A2Y}/1086054/`, true, 'zurückgezogen']]])
  gleich('im Gedächtnis einmal, mit der ersten Quelle und dem letzten Verschwinden', doppelt.historie.vergangen!.a!.map((v) => [v.quelle, v.wegAm]), [[`${A2Y}/1086054/`, '2026-12-24']])
  gleich('unter neuer Kennung gilt dieselbe Aussage: nur sie steht da', arten(verlauf({ a: [n('2027-01-01'), n('2027-01-01')] }, [heutige(900041, { release: 'b', platform: 'netflix', datum: '2027-01-01' })]).raus), [])
  gleich('unter derselben Kennung wieder da: nur sie steht da', arten(verlauf({ a: [n('2027-01-01')] }, [heutige(900041, { release: 'a', platform: 'netflix', datum: '2027-01-01' })]).raus), [])
  gleich('wechselten sich zwei Tage ab, bleibt der nächste Stand der, der wirklich folgte (Virgin Road Vol. 2)', arten(verlauf({ a: [n('2026-12-18'), n('2027-01-15'), n('2027-01-08'), n('2027-01-15')] }, [heutige(900041, { release: 'a', platform: 'netflix', datum: '2027-01-08' })]).raus), ['900041 ersetzt 2027-01-15', '900041 ersetzt 2027-01-08'])
  gleich('hin und zurück: jede Fassung zeigt auf die nächste andere', arten(verlauf({ a: [n('2027-01-01'), n('2027-01-08'), n('2027-01-01')] }, [heutige(900041, { release: 'a', platform: 'netflix', datum: '2027-02-05' })]).raus), ['900041 ersetzt 2027-01-01', '900041 ersetzt 2027-02-05'])
  gleich('derselbe Tag an einem anderen Titel ist eine eigene Aussage', arten(verlauf({ a: [n('2027-01-01'), { ...n('2027-01-01'), titelId: 900042 }] }).raus), ['900041 zurückgezogen', '900042 zurückgezogen'])
  gleich('eine Takt-Meldung löst keine andere ab', arten(verlauf({ a: [n('2026-12-18', { art: 'takt' })] }, [heutige(900041, { art: 'takt', release: 'a', datum: '2026-12-25' })]).raus), ['900041 zurückgezogen'])

  /* Durch den Bau: Der Termin verschwindet; der Tag steht im Gedächtnis. */
  const historie: NewsHistorie = { zuerst: {} }
  const bau = (releases: Release[]) => baueNews([titel(900041)], releases, [], [], historie, [], [], new Set(), [], []).flatMap((x) => x.meldungen.map(art))
  const da = [termin('a', 900041, 'netflix', '2027-01-01')]
  gleich('verschwunden, wieder da, erneut verschwunden: je Bau eine Aussage', [bau(da), bau([]), bau(da), bau([])], [['gilt'], ['zurückgezogen'], ['gilt'], ['zurückgezogen']])
  gleich('… einmal im Gedächtnis, mit dem Tag des Verschwindens', historie.vergangen!.a!.map((v) => v.wegAm), [HEUTE])
}

console.log('\nDie Regeln einzeln')
{
  const n = (datum: string, mehr: object = {}) => stand(900041, 'netflix', datum, mehr)
  const [a, b, c] = [n('2027-01-01'), n('2027-01-08'), n('2027-01-01', { quelle: 'zwei', wegAm: '2026-12-27' })]
  gleich('`istTermin`: Arten, deren Aussage der Tag ist', (['angekuendigt', 'nachgetragen', 'disc', 'kino', 'takt', 'verspaetet'] as const).map(istTermin), [true, true, true, false, false, false])
  gleich('`nachfolgerVon`: der nächste andere Tag derselben Art, sonst keiner', [nachfolgerVon(a, [c, n('2027-01-05', { art: 'disc' }), b, n('2027-01-15')])?.datum, nachfolgerVon(a, [c]), nachfolgerVon(n('2027-01-01', { art: 'takt' }), [n('2027-01-08', { art: 'takt' })])], ['2027-01-08', undefined, undefined])
  gleich('`ohneWiederholung`: nur direkt hintereinander, mit dem letzten Verschwinden', [ohneWiederholung([a, c, b]).map((v) => [v.datum, v.wegAm ?? '']), ohneWiederholung([a, b, c]).length, ohneWiederholung([])], [[['2027-01-01', '2026-12-27'], ['2027-01-08', '']], 3, []])
  gleich('`fassungAn`: der letzte gleiche Stand mit der ersten Quelle', [fassungAn([a, b, c], 0, []), fassungAn([a, b, c], 1, [])?.datum, fassungAn([a, b, c], 2, [])?.quelle, fassungAn([a], 0, [heutige(900041, { datum: '2027-01-01' })])], [undefined, '2027-01-08', a.quelle, undefined])
  gleich('`wurdeGesendet`: am Tag oder danach verschwunden', ['2026-12-24', '2026-12-25', '2026-12-26'].map((wegAm) => wurdeGesendet(stand(1, 'tv', '2026-12-25', { wegAm }))), [false, true, true])
  const bleibt = synchroBleibtAngekuendigt([heutige(900021, { omu: 'synchro-angekuendigt', anbieter: 'Crunchyroll' })], {})
  gleich('`synchroBleibtAngekuendigt`: Titel und Anbieter', [stand(900021, 'crunchyroll', '2027-01-09'), stand(900021, 'netflix', '2027-01-09'), stand(900022, 'crunchyroll', '2027-01-09')].map(bleibt), [true, false, false])
  gleich('`folgenBereich`: Bereich, nur Anfang, keiner', [{ releaseType: 'batch', schedule: { firstEpisodeNumber: 13, episodeCount: 12 } }, { releaseType: 'weekly', schedule: { firstEpisodeNumber: 2, episodeCount: 12 } }, { releaseType: 'batch', schedule: {} }].map((r) => folgenBereich(r as never)), [{ von: 13, bis: 24 }, { von: 2 }, {}])
}

console.log('\nFortsetzung mit ihren Folgen')
{
  const bau = (mehr: Teil<Release>, schedule: object, platform = 'disneyplus') => baueNews([titel(900051)], [termin('a', 900051, platform, '2027-01-06', mehr, schedule)], [], [], { zuerst: {} }, [], [], new Set(), [], [])[0]!
  const m = (mehr: Teil<Release>, schedule: object, platform?: string) => bau(mehr, schedule, platform).meldungen[0]!
  const alle = m({}, { firstEpisodeNumber: 284, episodeCount: 65 })
  gleich('alle auf einmal: Seite, Kurzform und Mail nennen den Bereich', [newsSatz(alle), newsKurz(alle), mailSatz(alle)], ['Folgen 284–348 ab 06.01.2027 bei Disney+', 'E284–348 · ab 06.01.2027 · Disney+', 'Folgen 284–348 ab 06.01.2027 bei Disney+'])
  const woche = m({ releaseType: 'weekly' }, { firstEpisodeNumber: 13, episodeCount: 12 })
  gleich('wöchentlich: nur der Anfang', [woche.bis, newsSatz(woche), newsKurz(woche), mailSatz(woche)], [undefined, 'Weiter ab Folge 13 am 06.01.2027 bei Disney+', 'ab E13 · ab 06.01.2027 · Disney+', 'Weiter ab Folge 13 am 06.01.2027 bei Disney+'])
  gleich('angenommene oder fehlende Zahl: nur der Anfang; eine einzelne Folge ohne Bereich', [m({}, { firstEpisodeNumber: 13, episodeCount: 12, episodeCountAssumed: true }), m({}, { firstEpisodeNumber: 13 }), m({}, { firstEpisodeNumber: 13, episodeCount: 1 })].map((x) => newsSatz(x).split(' am ')[0]), ['Weiter ab Folge 13', 'Weiter ab Folge 13', 'Weiter ab Folge 13'])
  gleich('ab Folge 1 bleibt der Satz; im Fernsehen nennt ihn der Sendeplan', [m({}, { firstEpisodeNumber: 1, episodeCount: 12 }), m({}, { episodeCount: 12 }), m({}, { firstEpisodeNumber: 155, episodeCount: 16 }, 'tv')].map((x) => [x.von ?? 0, newsSatz(x)]), [[0, 'Start am 06.01.2027 bei Disney+'], [0, 'Start am 06.01.2027 bei Disney+'], [0, 'Im TV am Mittwoch, den 06.01.2027']])
  const kachel = (x: NewsMeldung, hinweis?: string, mehr: object = {}) => mitStaffel([{ am: HEUTE, titelId: 1, titel: 'T', slug: 't', meldungen: [{ ...x, ...mehr }] }], [{ slug: 'a', ...(hinweis ? { hinweis } : {}) }])[0]!.meldungen[0]!.staffel
  gleich('Seitenbau: die Folgen, auch bei einem Teil der Reihe; die Staffel aus dem Vermerk geht vor, nur nicht bei einem Teil', [kachel(alle), kachel(woche), kachel({ ...alle, bis: 284 }), kachel(alle, 'Staffel 6, ab 06.01.'), kachel(alle, undefined, { teil: 'Shippuden' }), kachel(alle, 'Staffel 6, ab 06.01.', { teil: 'Shippuden' }), kachel(alle, undefined, { art: 'verspaetet' })], ['Folgen 284–348', 'ab Folge 13', 'Folge 284', 'Staffel 6', 'Folgen 284–348', 'Folgen 284–348', undefined])
  gleich('große Kachel: Teil und Folgen, eins von beiden, keins; ein Teil, der wie die Reihe heißt, nicht noch einmal', [{ teil: 'Shippuden', staffel: 'Folgen 284–348' }, { teil: 'Shippuden' }, { staffel: 'Folgen 13–24' }, {}, { teil: 'T', staffel: 'Staffel 2' }].map((x) => kachelTeil({ e: { titel: 'T' } as NewsEintrag, m: x as NewsMeldung })), ['Shippuden, Folgen 284–348', 'Shippuden', 'Folgen 13–24', undefined, 'Staffel 2'])
}

console.log('\nNichts kommt erneut an')
{
  const historie: NewsHistorie = { zuerst: {}, anbieter: { '900061:netflix': ALT } }
  const [s1, s2] = [titel(900062, { streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GKENNUNG1/x', dub: true }] }), titel(900063, { franchiseId: 900062, streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/x', dub: true }] })]
  const titles = [titel(900061, { jpYear: 2007 }), s1, s2, titel(900064), titel(900065), titel(900066), titel(900067, { ankuendigung: { platform: 'crunchyroll', omuAb: '2027-01-09', synchro: 'angekuendigt', stand: '2026-12-15', quellen: [`${A2Y}/3/`] } })]
  const bleibend = [termin('endlich', 900061, 'disneyplus', '2027-01-06'), termin('s2', 900063, 'crunchyroll', '2026-10-25', { platformUrl: 'https://www.crunchyroll.com/de/x' }, { episodeCount: 12 }), termin('teil2', 900065, 'disneyplus', '2027-01-18', {}, { firstEpisodeNumber: 13, episodeCount: 12 })]
  const gehend = [termin('sendung', 900064, 'tv', '2026-12-25', { sender: 'RTLZWEI' }), termin('doppelt', 900066, 'netflix', '2027-01-01'), termin('tag', 900067, 'crunchyroll', '2027-01-09')]
  const folgen = [{ serieId: 'GKENNUNG1', serie: 'X', nummer: 10, verfuegbarAb: '2026-12-20T09:00:00.000Z', gesehenAm: '2026-12-20' }]
  const kennung = kennungMitAdressgedaechtnis({ 'https://www.crunchyroll.com/de/x': { seriesId: 'GKENNUNG1' } }, kennungImPfad)
  const bau = (tag: string, releases: Release[], kennungVon = kennung): NewsEintrag[] => {
    const zurueck = festeUhr(`${tag}T12:00:00Z`)
    const liste = baueNews(titles, releases, [], folgen, historie, [], [], new Set(), [], [], kennungVon)
    zurueck()
    return liste
  }
  /* Wie ausgeliefert: ohne Kennungsgedächtnis, mit „endlich“ und ohne Folgen. */
  const vorher = bau('2026-12-25', [...bleibend, ...gehend], kennungImPfad).map((e) => ({ ...e, meldungen: e.meldungen.map(({ von, bis, ...m }) => ({ ...m, ...(m.art === 'folgen' ? { von, bis } : {}) })) }))
  const endlich = (liste: NewsEintrag[]) => liste.flatMap((e) => e.meldungen).filter((m) => m.jahre).length
  const nachher = ohneFalschesEndlich(bau(HEUTE, [...bleibend, termin('doppelt-neu', 900066, 'netflix', '2027-01-01')]), historie, bleibend)
  const satz = (liste: NewsEintrag[], id: number) => liste.filter((e) => e.titelId === id).flatMap((e) => e.meldungen.map((m) => `${m.teilId ?? e.titelId} ${newsSatz(m)} ${art(m)}`))
  gleich('Ausgangslage: der Satz steht da, die Folge hängt an Staffel 1', [endlich(vorher), satz(vorher, 900062)[0]], [1, '900062 Folge 10 auf Deutsch bei Crunchyroll gilt'])
  gleich('danach stimmt beides', [endlich(nachher), satz(nachher, 900062).some((x) => x.startsWith('900063 Folge 10')), satz(nachher, 900065), satz(nachher, 900064), satz(nachher, 900067).length], [0, true, ['900065 Folgen 13–24 ab 18.01.2027 bei Disney+ gilt'], ['900064 Im TV bei RTLZWEI am Freitag, den 25.12.2026 gilt'], 1])
  const guids = (liste: NewsEintrag[]) => [...newsRss(liste, 'https://example.org/', (id) => id, new Set()).matchAll(/<guid[^>]*>([^<]*)</g)].map((x) => x[1]!).sort()
  const neu = guids(nachher).filter((g) => !guids(vorher).includes(g))
  gleich('Feed: neu ist nur die wirklich neue Meldung (derselbe Termin unter neuer Kennung), keine berichtigte', neu, [`${HEUTE}-900066`])
  gleich('… heraus fallen nur die zwei Termine, die es unter dieser Kennung nicht mehr gibt', guids(vorher).filter((g) => !guids(nachher).includes(g)), ['2026-12-25-900066', '2026-12-25-900067'])
  const mail = newsFuerAbonnent(nachher, '2026-12-27', HEUTE, '2027-01-04', 'daily').map((e) => e.titelId)
  gleich('Newsletter an jemanden, der gestern Post bekam: ebenso', mail, [900066])
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nDie Sätze der Meldungen stimmen')
