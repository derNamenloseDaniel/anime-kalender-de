/**
 * Zusicherung (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage): „wenn anbieter vorherige staffel bereits mehrsprachig released hat können wir
 * davon ausgehen das er es erneut tut“. Eine Ankündigung `offen` gilt als **erwartet**, wenn eine frühere Staffel derselben Reihe beim **selben
 * Anbieter** belegt deutschen Ton hat — mit Grund, nie als angekündigt oder belegt. Ein Nein-Beleg für die neue Staffel bei diesem Anbieter hebt es auf;
 * hat nur ein anderer Anbieter die Vorstaffel auf Deutsch, bleibt es bei „offen“ (`check-ankuendigung-katalogtitel.ts`).
 * Geprüft: die Ableitung (`ankuendigung-erwartet.ts`), Kasten, Meldung samt Texten, der Termin im Kalender (`13-8-erwartet-termine.ts`) und seine Kennzeichnung.
 * Aufruf: npx tsx pipeline/check-ankuendigung-erwartet.ts
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { expandEvents } from '../shared/logic.ts'
import { eventDescription, eventSummary } from '../shared/ics.ts'
import { leiteErwartetAb, mitErwartet, neinBelege, vorstaffelIndex } from './lib/ankuendigung-erwartet.ts'
import type { Ankuendigung } from './lib/ankuendigungen.ts'
import { omuMeldungen } from './lib/news-omu.ts'
import { erwartetReleases } from './bau/13-8-erwartet-termine.ts'
festeUhr('2026-12-06T10:00:00Z')
ignoriereCss()
const { AntwortKasten } = await import('../web/src/components/detail/antwort-kasten.tsx')
const { translate } = await import('../web/src/lib/i18n.tsx')
const { newsSatz, newsKurz } = await import('../web/src/lib/news-text.ts')
const { newsSatz: mailSatz } = await import('../worker/src/mail-abschnitte.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => ({}) })) as unknown as typeof fetch

const QUELLE = 'https://www.netflix.com/tudum/articles/x-release-date-news'
const BELEG = 'https://www.netflix.com/title/82116553'
const HEUTE = '2026-12-06'
const ank = (synchro: 'angekuendigt' | 'offen' = 'offen', omuAb = '2027-06-25', platform = 'netflix'): Ankuendigung =>
  ({ platform, omuAb, synchro, quellen: [QUELLE], stand: '2026-12-04' }) as Ankuendigung
const neu = (extra: Partial<Title> = {}): Title =>
  ({ id: 220622, slug: 't-220622', titleEn: 'Steel Ball Run 4th-6th', format: 'ONA', episodes: 12, franchiseId: 14719, jpStart: '2027-06-25', jpYear: 2027, streams: [], watchLinks: [], ankuendigung: ank(), ...extra }) as unknown as Title
const vor = (extra: Partial<Title> = {}): Title =>
  ({ id: 190327, slug: 't-190327', titleEn: 'Steel Ball Run 1st Stage', franchiseId: 14719, jpStart: '2026-01-01', jpYear: 2026, streams: [{ platform: 'netflix', url: BELEG, dub: true, dubBeleg: 'hand@2026-09-25' }], ...extra }) as unknown as Title
const ableitung = (t: Title, alle: Title[], nein: string[] = []) => leiteErwartetAb(t, t.ankuendigung!, vorstaffelIndex(alle), new Set(nein))

console.log('\nAbleitung:')
{
  const e = ableitung(neu(), [vor()])
  pruefe('Selber Anbieter, frühere Staffel mit belegtem Deutsch: erwartet, mit Grund (Vorstaffel, Beleg-Link, Tag)', e?.vorstaffelId === 190327 && e.vorstaffel === 'Steel Ball Run 1st Stage' && e.beleg === BELEG && e.belegtAm === '2026-09-25', e)
  pruefe('Anderer Anbieter hat die Vorstaffel auf Deutsch: bleibt offen', ableitung(neu(), [vor({ streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/x', dub: true }] } as Partial<Title>)]) === undefined)
  pruefe('Nein-Beleg für die neue Staffel bei diesem Anbieter hebt es auf', ableitung(neu(), [vor()], ['220622:netflix']) === undefined)
  pruefe('Nein-Beleg bei einem anderen Anbieter hebt es nicht auf', ableitung(neu(), [vor()], ['220622:primevideo']) !== undefined)
  pruefe('Nein-Beleg einer anderen Staffel hebt es nicht auf', ableitung(neu(), [vor()], ['190327:netflix']) !== undefined)
  pruefe('Ohne Vorstaffel: offen', ableitung(neu(), []) === undefined)
  pruefe('Spätere Staffel zählt nicht', ableitung(neu(), [vor({ jpStart: '2028-01-01' } as Partial<Title>)]) === undefined)
  pruefe('Staffel einer anderen Reihe zählt nicht', ableitung(neu(), [vor({ franchiseId: 1 } as Partial<Title>)]) === undefined)
  pruefe('Nur abgeleiteter Ton (kein Beleg) zählt nicht', ableitung(neu(), [vor({ streams: [{ platform: 'netflix', url: BELEG, dub: true, dubAbgeleitet: 'kanal-erbt' }] } as Partial<Title>)]) === undefined)
  pruefe('Abgeleiteter Ton beim selben Anbieter zählt nicht, auch wenn ein anderer Weg der Vorstaffel belegt ist', ableitung(neu(), [vor({ streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/x', dub: true }, { platform: 'netflix', url: BELEG, dub: true, dubAbgeleitet: 'kanal-erbt' }] } as Partial<Title>)]) === undefined)
  pruefe('Ohne https-Adresse des Belegs: nichts behaupten', ableitung(neu(), [vor({ streams: [{ platform: 'netflix', url: 'http://x', dub: true }] } as Partial<Title>)]) === undefined)
  pruefe('Ein Weg ohne Ja (dub fehlt) zählt nicht', ableitung(neu(), [vor({ streams: [{ platform: 'netflix', url: BELEG }] } as Partial<Title>)]) === undefined)
  pruefe('Angekündigte Synchro braucht keine Erwartung', ableitung(neu({ ankuendigung: ank('angekuendigt') } as Partial<Title>), [vor()]) === undefined)
  pruefe('Titel ohne Reihenkennung: offen', ableitung(neu({ franchiseId: undefined } as Partial<Title>), [vor({ franchiseId: undefined } as Partial<Title>)]) === undefined)
  const ohneTag = vor({ id: 210482, titleEn: 'Steel Ball Run 2nd-3rd Stage', jpStart: '2026-06-01', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/82116554', dub: true }] } as Partial<Title>)
  const zwei = ableitung(neu(), [vor(), ohneTag])
  pruefe('Bei mehreren Vorstaffeln gilt die mit datiertem Beleg, auch wenn eine spätere ohne Tag da ist (Grund trägt `belegtAm`)', zwei?.vorstaffelId === 190327 && zwei.belegtAm === '2026-09-25', zwei)
  const beide = ableitung(neu(), [vor(), vor({ id: 210482, titleEn: 'Steel Ball Run 2nd-3rd Stage', jpStart: '2026-06-01', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/82116554', dub: true, dubBeleg: 'hand@2026-10-01' }] } as Partial<Title>)])
  pruefe('Mit gleich gut belegten Vorstaffeln gilt die späteste', beide?.vorstaffelId === 210482 && beide.belegtAm === '2026-10-01', beide)
  const nurUndatiert = ableitung(neu(), [ohneTag])
  pruefe('Ohne datierten Beleg gilt die undatierte Vorstaffel, `belegtAm` fehlt', nurUndatiert?.vorstaffelId === 210482 && nurUndatiert.belegtAm === undefined, nurUndatiert)
  const mit = mitErwartet(neu(), vorstaffelIndex([vor()]), new Set())
  pruefe('mitErwartet hängt es an die Ankündigung, `synchro` bleibt „offen“', mit.ankuendigung?.synchro === 'offen' && mit.ankuendigung.erwartet?.vorstaffelId === 190327)
  const ohne = neu({ ankuendigung: undefined } as Partial<Title>)
  pruefe('mitErwartet ohne Ankündigung: unverändert', mitErwartet(ohne, vorstaffelIndex([vor()]), new Set()) === ohne)
  pruefe('neinBelege: nur dub:false, mit Anbieter', neinBelege([{ anilistId: 1, platform: 'netflix', dub: false }, { anilistId: 2, platform: 'netflix', dub: true }, { anilistId: 3, dub: false }, { anilistId: 4, platform: 'netflix' }]).size === 1)
}

const erwartet = mitErwartet(neu(), vorstaffelIndex([vor()]), new Set())

console.log('\nKasten:')
async function kasten(t: Title, releases: Release[] = []): Promise<{ text: string; links: string[] }> {
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({ src: '', srcset: '', sizes: '', decode: () => Promise.resolve() }))
  const antwort = berechneAntwort({ title: t, releases, today: HEUTE, jetzt: new Date('2026-12-06T10:00:00Z') })!
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(AntwortKasten, { antwort, title: t, t: translate as never, today: HEUTE, releases }))
  })
  await act(async () => {
    await Promise.resolve()
  })
  const text = (k: MiniKnoten): string => (k.textContent ?? '').replace(/\s+/g, ' ')
  const links = dom.wurzel.finde((k) => k.tagName?.toLowerCase() === 'a').map((k) => String((k as unknown as { href?: string }).href ?? k.getAttribute?.('href') ?? ''))
  const ergebnis = { text: text(dom.wurzel), links }
  await act(async () => wurzel.unmount())
  dom.entferne()
  return ergebnis
}
const termin = erwartetReleases([erwartet], [], HEUTE)[0]!
{
  const k = await kasten(erwartet)
  pruefe('Kasten: „Netflix ab 25.06.2027 · deutsche Synchro erwartet“, nicht „angekündigt“ und nicht „noch offen“', k.text.includes('Netflix ab 25.06.2027 · deutsche Synchro erwartet') && !k.text.includes('noch offen') && !k.text.includes('Synchro angekündigt'), k.text)
  pruefe('Kasten: Grundzeile „Vorstaffel bei Netflix auf Deutsch“ verlinkt deren Beleg, die Quellzeile bleibt', k.text.includes('Vorstaffel bei Netflix auf Deutsch') && k.links.includes(BELEG) && k.links.includes(QUELLE) && k.text.includes('Laut Netflix, Stand 04.12.2026'), k)
  pruefe('Kasten: kein 🇩🇪', !k.text.includes('🇩🇪'), k.text)
  const mitTermin = await kasten(erwartet, [termin])
  pruefe('Kasten mit dem Kalendertermin „erwartet“: dieselbe Antwort, kein „erscheint am … mit deutscher Synchro“', mitTermin.text.includes('deutsche Synchro erwartet') && !mitTermin.text.includes('erscheint am') && !mitTermin.text.includes('mit deutscher Synchro'), mitTermin.text)
  const offen = await kasten(neu())
  pruefe('Gegenfall: ohne Erwartung steht „deutsche Fassung noch offen“ und keine Grundzeile', offen.text.includes('deutsche Fassung noch offen') && !offen.text.includes('Vorstaffel') && !offen.links.includes(BELEG), offen)
}

console.log('\nMeldung:')
{
  const ank0 = new Map<number, Ankuendigung>()
  const m = omuMeldungen([erwartet], [], ank0, HEUTE)
  pruefe('Erwartet: eine Meldung „synchro-erwartet“ am Tag der Quelle, mit Beleg der Vorstaffel neben der Quelle', m.length === 1 && m[0]!.omu === 'synchro-erwartet' && m[0]!.fallback === '2026-12-04' && m[0]!.belege?.map((b) => b.url).join() === `${QUELLE},${BELEG}` && m[0]!.belege![1]!.name === 'Vorstaffel bei Netflix', m)
  pruefe('… eigener Schlüssel „:erwartet“', m[0]!.schluessel.endsWith(':erwartet'), m[0]?.schluessel)
  const lang = omuMeldungen([neu({ ankuendigung: { ...erwartet.ankuendigung!, omuAb: '2026-10-06' } } as Partial<Title>)], [], ank0, HEUTE)
  pruefe('Grenze: Start vor 61 Tagen gibt keine Meldung mehr', lang.length === 0)
  pruefe('Ohne Erwartung (aber belegte Reihe in der Liste): weiter „synchro-offen-reihe“', omuMeldungen([neu(), vor()], [], new Map([[220622, ank()]]), HEUTE).map((x) => x.omu).join() === 'synchro-offen-reihe')
  const meldung = m[0]!
  pruefe('Satz: Start, Anbieter, „deutsche Synchro erwartet“ samt Grund', newsSatz(meldung) === 'Start am 25.06.2027 bei Netflix, deutsche Synchro erwartet: die Vorstaffel lief dort auf Deutsch', newsSatz(meldung))
  pruefe('Kurzform: „ab 25.06.2027 · Netflix · deutsche Synchro erwartet“', newsKurz(meldung) === 'ab 25.06.2027 · Netflix · deutsche Synchro erwartet', newsKurz(meldung))
  pruefe('Mail: derselbe Satz', mailSatz(meldung) === 'Start am 25.06.2027 bei Netflix, deutsche Synchro erwartet: die Vorstaffel lief dort auf Deutsch', mailSatz(meldung))
  const { artLabel } = await import('../web/src/lib/news-text.ts')
  pruefe('Beschriftung der Meldung: „Synchro erwartet“, nicht „Angekündigt“', artLabel(meldung) === 'Synchro erwartet', artLabel(meldung))
  pruefe('Gegenfall: die Meldung „noch nicht angekündigt“ behält „Angekündigt“ (der Start ist angekündigt)', artLabel({ ...meldung, omu: 'synchro-offen-reihe' }) === 'Angekündigt')
  pruefe('Nie „angekündigt“ im Satz', !newsSatz(meldung).includes('angekündigt') && !mailSatz(meldung).includes('angekündigt'))
}

console.log('\nKalendertermin:')
{
  pruefe('Termin mit Starttag, Quelle der Ankündigung, `sprache: erwartet`', termin.sprache === 'erwartet' && termin.schedule.firstEpisodeDate === '2027-06-25' && termin.sources.join() === QUELLE && termin.platform === 'netflix' && termin.titleId === 220622 && termin.schedule.episodeCount === 12, termin)
  pruefe('Herkunft nennt Ankündigung und Vorstaffel', termin.herkunft?.includes('Steel Ball Run 1st Stage') === true && termin.herkunft.includes('2026-12-04'), termin.herkunft)
  pruefe('Gegenfall: ohne Erwartung kein Termin', erwartetReleases([neu()], [], HEUTE).length === 0)
  pruefe('Gegenfall: Termin des Anbieters am Titel hat Vorrang', erwartetReleases([erwartet], [{ ...termin, slug: 'hand', sprache: undefined } as Release], HEUTE).length === 0)
  pruefe('Ein Termin eines anderen Anbieters verhindert ihn nicht', erwartetReleases([erwartet], [{ ...termin, platform: 'primevideo' } as Release], HEUTE).length === 1)
  pruefe('Gegenfall: nur der Monat bekannt — kein Kalendertag', erwartetReleases([mitErwartet(neu({ ankuendigung: ank('offen', '2027-06') } as Partial<Title>), vorstaffelIndex([vor()]), new Set())], [], HEUTE).length === 0)
  pruefe('Grenze: Start vor 60 Tagen noch ein Termin, vor 61 nicht mehr', erwartetReleases([{ ...erwartet, ankuendigung: { ...erwartet.ankuendigung!, omuAb: '2026-10-07' } }], [], HEUTE).length === 1 && erwartetReleases([{ ...erwartet, ankuendigung: { ...erwartet.ankuendigung!, omuAb: '2026-10-06' } }], [], HEUTE).length === 0)
  pruefe('Derselbe Titel zweimal in der Liste: ein Termin', erwartetReleases([erwartet, erwartet], [], HEUTE).length === 1)
  const { sichtbareTermine } = await import('../web/src/components/detail/wege-sichtbar.ts')
  const { seitDatumVon } = await import('../web/src/components/detail/chips-regeln.ts')
  pruefe('Ein Termin „erwartet“ ist keine Verfügbarkeit: keine Pille, kein „seit“ des Anbieters', sichtbareTermine([termin], []).length === 0 && seitDatumVon('netflix', [termin]) === undefined)
  pruefe('Gegenfall: ein belegter Termin desselben Anbieters bleibt', sichtbareTermine([{ ...termin, sprache: undefined } as Release], []).length === 1 && seitDatumVon('netflix', [{ ...termin, sprache: undefined } as Release]) === '2027-06-25')
  const ev = expandEvents(termin)
  pruefe('Der Termin trägt `sprache: erwartet` bis in den Kalendereintrag', ev.length >= 1 && ev.every((e) => e.sprache === 'erwartet') && ev[0]!.date === '2027-06-25', ev[0])
  pruefe('ICS: Titelzeile „(Synchro erwartet)“ und Hinweistext', eventSummary(ev[0]!).endsWith('(Synchro erwartet)') && eventDescription(ev[0]!).includes('Synchro erwartet: Der Termin ist belegt, eine deutsche Synchro nicht; die Vorstaffel lief beim selben Anbieter auf Deutsch.'), [eventSummary(ev[0]!)])
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { SpracheMarke } = await import('../web/src/components/kalender/Marken.tsx')
  const marke = renderToStaticMarkup(h(SpracheMarke, { event: ev[0]!, t: translate as never }))
  pruefe('Kalenderkachel: die Marke sagt „Synchro erwartet“, nicht „Synchro offen“', marke.includes('Synchro erwartet') && !marke.includes('Synchro offen'), marke)
  const markeOffen = renderToStaticMarkup(h(SpracheMarke, { event: { ...ev[0]!, sprache: 'offen' }, t: translate as never }))
  pruefe('Gegenfall: „offen“ zeigt weiter „Synchro offen“', markeOffen.includes('Synchro offen') && !markeOffen.includes('erwartet'), markeOffen)
  const offenTermin = expandEvents({ ...termin, sprache: 'offen' } as Release)
  pruefe('Gegenfall: „offen“ behält seine Kennzeichnung', eventSummary(offenTermin[0]!).endsWith('(Synchro offen)'))
}

console.log('\nEinzelheiten und Verdrahtung:')
{
  const { ergaenzeErwartetTermine } = await import('./bau/13-8-erwartet-termine.ts')
  const { ladeNeinBelege } = await import('./lib/ankuendigung-erwartet.ts')
  pruefe('Termin: Kennung, Name, Jahr und Folgenzahl stammen vom Titel und der Ankündigung', termin.slug === 'erwartet-220622-netflix' && termin.name === 'Steel Ball Run 4th-6th' && termin.year === 2027 && termin.schedule.episodeCount === 12, termin)
  pruefe('Termin: ohne Namen der Sprachen fällt der Name auf die Kennung zurück', erwartetReleases([{ ...erwartet, titleEn: undefined } as Title], [], HEUTE)[0]!.name === '220622')
  pruefe('Vorrang: ein gleicher Anbieter an einem anderen Titel blockiert nicht', erwartetReleases([erwartet], [{ ...termin, titleId: 1 } as Release], HEUTE).length === 1)
  const ohneFolgen = erwartetReleases([{ ...erwartet, episodes: undefined } as Title], [], HEUTE)[0]!
  pruefe('Termin: ohne Folgenzahl keine erfundene', ohneFolgen.schedule.episodeCount === undefined && !('episodeCount' in ohneFolgen.schedule), ohneFolgen.schedule)
  const events: ReleaseEvent[] = []
  const releases: Release[] = []
  const n = ergaenzeErwartetTermine({ events, releases, heute: HEUTE, titel: [erwartet] })
  pruefe('Schreiber: Termin in `releases`, Ereignisse in `events`, nach Tag sortiert', n === 1 && releases.length === 1 && events.length === 12 && events.every((e, i) => i === 0 || events[i - 1]!.date <= e.date) && events[0]!.sprache === 'erwartet', { n, releases: releases.length, events: events.length })
  pruefe('Schreiber: ohne Erwartung nichts', ergaenzeErwartetTermine({ events: [], releases: [], heute: HEUTE, titel: [neu()] }) === 0)
  pruefe('Schreiber: ein vorhandener Termin des Anbieters wird nicht verdoppelt', ergaenzeErwartetTermine({ events: [], releases: [{ ...termin, slug: 'hand', sprache: undefined } as Release], heute: HEUTE, titel: [erwartet] }) === 0)
  pruefe('Index: Titel ohne Reihenkennung oder ohne Ja-Weg stehen nicht darin', vorstaffelIndex([vor({ franchiseId: undefined } as Partial<Title>), vor({ id: 5, streams: [{ platform: 'netflix', url: BELEG }] } as Partial<Title>)]).size === 0)
  pruefe('Nein-Belege: Schlüssel „<Kennung>:<Anbieter>“', neinBelege([{ anilistId: 1, platform: 'netflix', dub: false }]).has('1:netflix'))
  const ladefehler = { anilistId: 1, platform: 'netflix', dub: false, checkedAt: '2026-01-01', note: 'nur 0 von 8 Folgen geladen' }
  const echt = { anilistId: 2, platform: 'netflix', dub: false, checkedAt: '2026-01-01', note: 'Folge 1 ohne deutsche Tonspur' }
  const nein = ladeNeinBelege([ladefehler, echt] as never)
  pruefe('Nein-Belege laden: ein Ladefehler ist kein Nein, ein echtes Nein schon', !nein.has('1:netflix') && nein.has('2:netflix'), [...nein])
  const ungueltig = ableitung(neu(), [vor({ streams: [{ platform: 'netflix', url: BELEG, dub: true, dubBeleg: 'hand@gestern' }] } as Partial<Title>)])
  pruefe('Belegtag nur als Datum JJJJ-MM-TT, sonst fehlt er', ungueltig !== undefined && ungueltig.belegtAm === undefined, ungueltig)
  pruefe('Name der Vorstaffel: ohne Namen die Kennung', ableitung(neu(), [vor({ titleEn: undefined, titleRomaji: undefined } as Partial<Title>)])?.vorstaffel === '190327')
  pruefe('mitErwartet beachtet die Nein-Belege', mitErwartet(neu(), vorstaffelIndex([vor()]), new Set(['220622:netflix'])).ankuendigung?.erwartet === undefined)
  const belegBeiMeldung = omuMeldungen([erwartet], [], new Map(), HEUTE)[0]!
  pruefe('Meldung: der Beleg der Quelle heißt nach ihrem Host', belegBeiMeldung.belege![0]!.name === 'netflix.com', belegBeiMeldung.belege)
  const alterBeleg = { ...belegBeiMeldung, belege: [{ url: QUELLE, name: 'netflix.com', veroeffentlichtAm: '2026-12-01' }] }
  const jung = { ...belegBeiMeldung, belege: [{ url: QUELLE, name: 'netflix.com', veroeffentlichtAm: '2026-12-05' }] }
  pruefe('Satz: ein Beleg, der nicht älter ist als der Eintrag, bekommt auch bei „erwartet“ kein „laut …“', !newsSatz(jung, '2026-12-04').includes('laut'), newsSatz(jung, '2026-12-04'))
  const andererTitel = { ...erwartet, id: 220700 } as Title
  pruefe('Zwei Titel mit gleichem Anbieter bekommen je einen Termin', erwartetReleases([erwartet, andererTitel], [], HEUTE).map((r) => r.titleId).join() === '220622,220700')
  const drei = ableitung(neu(), [
    vor({ id: 1, jpStart: '2026-01-01', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true, dubBeleg: 'hand@2026-02-01' }] } as Partial<Title>),
    vor({ id: 2, jpStart: '2026-06-01', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/2', dub: true, dubBeleg: 'hand@2026-07-01' }] } as Partial<Title>),
    vor({ id: 3, jpStart: '2026-03-01', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/3', dub: true, dubBeleg: 'hand@2026-04-01' }] } as Partial<Title>),
  ])
  pruefe('Von drei gleich gut belegten Vorstaffeln gilt die späteste nach Start', drei?.vorstaffelId === 2, drei)
  pruefe('Satz mit älterem Quelldatum nennt es, auch bei „erwartet“', newsSatz(alterBeleg, '2026-12-04').endsWith('— laut netflix.com vom 01.12.2026'), newsSatz(alterBeleg, '2026-12-04'))
}

console.log(verletzt === 0 ? '\nSynchro erwartet: alle Zusicherungen halten.' : `\nSynchro erwartet: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
