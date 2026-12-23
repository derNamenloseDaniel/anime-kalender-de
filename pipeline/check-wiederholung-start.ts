/**
 * Führt ein anderer Anbieter die Folge schon vorher belegt auf Deutsch, ist der Termin kein Staffelstart und kein Finale, sondern „Neu bei {Anbieter}“
 * (Oshi no Ko, Joyn ab 26.12.2026). Gerechnet mit dem Bauschritt, gelesen an der echten Kachel, am Kalender-Abo, an den Newsletter-Marken und am
 * Seiten-Detektiv (DD-51, Fixture mit dem alten Fehler). Feste Uhr. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { eventSummary } from '../shared/ics.ts'
import { expandEvents } from '../shared/logic.ts'
import type { Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import { istFrueherBelegt, komplettBelegteWege, loeseFolgenzahlBeiWiederholung } from '../shared/wiederholung.ts'
import { startTrotzFruehererFassung } from '../tools/daten-detektiv/regeln-seite-wiederholung.ts'
import type { SeitenBestand } from '../tools/daten-detektiv/seite-hilfen.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { PosterKarte } from '../web/src/components/kalender/PosterKarte.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { artName, kartenArt } from '../web/src/lib/kachel-folgen.ts'
import { abzeichen, wichtigkeit } from '../worker/src/mail-sorten.ts'
import { schreibeTvAuskunft } from './bau/10-termine.ts'

festeUhr('2026-12-23T11:00:00Z')

const release = (slug: string, platform: string, tag: string, extra: Partial<Release['schedule']> = {}, rest: Partial<Release> = {}): Release =>
  ({ slug, titleId: 1, name: 'Mein Star', platform, releaseType: 'weekly', schedule: { firstEpisodeDate: tag, episodeCount: 11, ...extra }, year: 2026, sources: ['https://www.anime2you.de/x/'], ...rest }) as unknown as Release
const alle = [{ from: 1, to: 11, dub: true }]
const weg = (platform: string, extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform, url: 'https://www.example.org/x', dub: true, dubRanges: alle, dubBeleg: 'katalog@2026-12-21', ...extra }) as StreamLink
const titel = (streams: StreamLink[], extra: Partial<Title> = {}): Title =>
  ({ id: 1, format: 'TV', episodes: 11, titleDe: 'Mein Star', slug: 't1', genres: [], keywords: [], streams, deErstausgabe: { von: '2024-07-19', synchro: true }, ...extra }) as unknown as Title

const joyn = () => release('joyn', 'joyn', '2026-12-26', { episodeCountAssumed: true })

/** Der Bauschritt wie in `rolleTermineAus`: erst die Folgenzahl, dann die Termine, dann die Marken. */
function bau(t: Title, releases: Release[] = [joyn()]): ReleaseEvent[] {
  loeseFolgenzahlBeiWiederholung(releases, new Map([[1, t]]))
  const events = releases.filter((r) => r.platform === 'joyn').flatMap(expandEvents)
  schreibeTvAuskunft(events, releases, new Map([[1, t]]))
  return events
}
const data = (releases: Release[]) => ({ releaseBySlug: new Map(releases.map((r) => [r.slug, r])) })

// ---- Der gemeldete Fall ----
const t = titel([weg('crunchyroll'), weg('joyn', { dubRanges: undefined })])
const rel = [joyn()]
const [erste, ...weitere] = bau(t, rel)
const letzte = weitere.at(-1)!
assert.equal(erste.staffelstart, undefined, 'kein Staffelstart')
assert.equal(erste.imAngebot, true, '„Neu bei …“ an der ersten Folge')
assert.equal(weitere.some((e) => e.imAngebot), false, 'nur die erste Folge')
assert.equal(letzte.staffelfinale, undefined, 'die Wiederholung hat kein Finale')
assert.equal(letzte.wiederholung, true)
assert.equal(erste.episodeCountAssumed, undefined, '„≈11“ ist durch Crunchyroll 1–11 belegt')
assert.equal(rel[0].schedule.episodeCountAssumed, undefined)

assert.equal(kartenArt([erste], data(rel)), 'imAngebot')
assert.equal(kartenArt([letzte], data(rel)), undefined, 'Finale auch ohne Marke an der Kachel nicht')
assert.equal(artName('imAngebot', [erste], translate), 'Neu bei Joyn')
const karte = renderToStaticMarkup(
  createElement(PosterKarte, {
    event: erste,
    title: t,
    art: kartenArt([erste], data(rel)),
    data: data(rel) as never,
    favorite: false,
    hidden: false,
    vorbei: false,
    onOpen: () => {},
  }),
)
assert.match(karte, /Neu bei Joyn/)
assert.doesNotMatch(karte, /Staffelstart|≈/)
assert.match(eventSummary(erste), /Folge 1\/11 \(neu bei Joyn\)$/)
assert.match(eventSummary(weitere[0]!), /Folge 2\/11$/)
assert.equal(abzeichen(erste), undefined, 'Newsletter: kein Start-Abzeichen')
assert.equal(wichtigkeit(erste), 3)

// ---- Gegenfälle der Belegregel: je einer ohne Wiederholung ----
const start = (streams: StreamLink[], extra: Partial<Title> = {}, mehr: Release[] = []) => bau(titel(streams, extra), [joyn(), ...mehr])[0]!
const bleibt = (name: string, e: ReleaseEvent) => assert.deepEqual([e.staffelstart, e.imAngebot, e.wiederholung], [true, undefined, undefined], name)
bleibt('kein anderer Weg', start([]))
bleibt('ohne Folgenbereiche', start([weg('crunchyroll', { dubRanges: undefined })]))
bleibt('Weg ohne deutsches Ja', start([weg('crunchyroll', { dub: undefined })]))
bleibt('nur abgeleitetes Ja', start([weg('crunchyroll', { dubAbgeleitet: 'joyn-pauschal' })]))
bleibt('Folge 1 nur als Untertitel', start([weg('crunchyroll', { dubRanges: [{ from: 1, to: 11, dub: false }] })]))
bleibt('andere Folgen, nicht die erste', start([weg('crunchyroll', { dubRanges: [{ from: 2, to: 11, dub: true }] })]))
bleibt('nur der sendende Anbieter', start([weg('joyn')]))
bleibt('Abrufstand am Termin selbst, Erstausgabe jung', start([weg('crunchyroll', { dubBeleg: 'katalog@2026-12-26' })], { deErstausgabe: { von: '2026-01-02', synchro: true } as never }))
bleibt('weder Stand noch Erstausgabe', start([weg('crunchyroll', { dubBeleg: undefined })], { deErstausgabe: undefined }))
bleibt('gleichzeitiger Wochentakt beim anderen', start([weg('crunchyroll')], {}, [release('cr', 'crunchyroll', '2026-12-26')]))
bleibt('anderer endet erst danach (Ende am Release)', start([weg('crunchyroll')], {}, [release('cr', 'crunchyroll', '2026-10-03', { lastEpisodeDate: '2027-01-02' })]))
bleibt('Katalog-Stapel mit späterer Beobachtung', start([weg('crunchyroll')], {}, [release('cr', 'crunchyroll', '2026-10-03', { observed: { 11: '2026-12-26' } }, { releaseType: 'batch' })]))

const wdh = (name: string, e: ReleaseEvent) => assert.deepEqual([e.staffelstart, e.imAngebot], [undefined, true], name)
wdh('Abrufstand am Vortag', start([weg('crunchyroll', { dubBeleg: 'katalog@2026-12-25' })], { deErstausgabe: undefined }))
wdh('alte Erstausgabe trägt auch nach neuem Abruf', start([weg('crunchyroll', { dubBeleg: 'katalog@2027-01-05' })]))
wdh('Teilbestand mit Folge 1', start([weg('crunchyroll', { dubRanges: [{ from: 1, to: 3, dub: true }] })]))
wdh('eigene Termine des anderen alle davor', start([weg('crunchyroll')], {}, [release('cr', 'crunchyroll', '2026-09-05')]))
wdh('Disc und widerlegter Termin zählen nicht', start([weg('crunchyroll')], {}, [release('d', 'crunchyroll', '2027-02-01', {}, { releaseType: 'disc' }), release('w', 'crunchyroll', '2027-02-01', {}, { widerlegt: { am: '2026-12-01' } as never })]))

/* Ein widerlegter Termin zählt auch mit Enddatum nicht; der sendende Anbieter belegt sich nie selbst. */
wdh('widerlegt mit Ende', start([weg('crunchyroll')], {}, [release('w', 'crunchyroll', '2026-10-01', { lastEpisodeDate: '2027-02-01' }, { widerlegt: { am: '2026-12-01' } as never })]))
assert.equal(istFrueherBelegt({ date: '2026-12-26', platform: 'joyn', episode: 1 }, titel([weg('joyn')]), []), false, 'eigener Weg belegt nichts')
assert.equal(istFrueherBelegt({ date: '2026-12-26', platform: 'joyn', episode: 1 }, titel([weg('crunchyroll')]), []), true)

/* Teilbestand 1–3: Start ja belegt, Finale (Folge 11) bleibt. */
const teil = bau(titel([weg('crunchyroll', { dubRanges: [{ from: 1, to: 3, dub: true }] })]), [release('joyn', 'joyn', '2026-12-26')])
assert.equal(teil.at(-1)!.staffelfinale, true, 'letzte Folge dort nicht belegt: Finale bleibt')
assert.equal(istFrueherBelegt({ date: '2026-12-26', platform: 'joyn', episode: undefined }, t, []), false, 'ohne Folge keine Aussage')

// ---- Die gemeinsame Regel von Kasten und Bau: nur Wege, die alle Folgen mit Bereichen belegen ----
const wege = titel([weg('crunchyroll'), weg('netflix', { dubRanges: [{ from: 1, to: 10, dub: true }] }), weg('adn', { dubRanges: undefined })])
assert.deepEqual(komplettBelegteWege(wege, 11).map((s) => s.platform), ['crunchyroll'])
assert.deepEqual(komplettBelegteWege(wege, undefined), [], 'ohne Folgenzahl keine Aussage')

assert.deepEqual(komplettBelegteWege(titel([weg('joyn', { dubAbgeleitet: 'joyn-pauschal' })]), 11), [], 'abgeleitetes Ja belegt nichts')

// ---- „≈“ fällt nur, wenn genau die Staffel 1–N belegt ist ----
const bleibtGeschaetzt = (name: string, tt: Title, r: Release = joyn()) => assert.deepEqual(loeseFolgenzahlBeiWiederholung([r], new Map([[1, tt]])), [], name)
bleibtGeschaetzt('Zahl weicht vom Titel ab', titel([weg('crunchyroll')], { episodes: 12 }))
bleibtGeschaetzt('Teil startet nicht bei Folge 1', titel([weg('crunchyroll')]), release('j', 'joyn', '2026-12-26', { episodeCountAssumed: true, firstEpisodeNumber: 2 }))
bleibtGeschaetzt('anderer führt mehr Folgen (durchlaufend)', titel([weg('crunchyroll', { dubRanges: [{ from: 1, to: 12, dub: true }] })]))
bleibtGeschaetzt('anderer führt nur einen Teil', titel([weg('crunchyroll', { dubRanges: [{ from: 1, to: 10, dub: true }] })]))
bleibtGeschaetzt('nur der eigene Weg', titel([weg('joyn')]))
bleibtGeschaetzt('erst ab dem Start belegt', titel([weg('crunchyroll', { dubBeleg: 'katalog@2026-12-26' })], { deErstausgabe: undefined }))

// ---- DD-51: der alte Fehler als Fixture (Marke am Termin, anderer Anbieter führt die Folge) ----
const alt = expandEvents(joyn())
alt[0]!.staffelstart = true
const bestand = (events: ReleaseEvent[], tt: Title, heute = '2026-12-23'): SeitenBestand =>
  ({ titles: [tt], releases: [joyn()], events, heute }) as unknown as SeitenBestand
const dd = startTrotzFruehererFassung(bestand(alt, t))
assert.equal(dd.id, 'DD-51')
assert.deepEqual(dd.treffer.map((x) => x.schluessel), [alt[0]!.id])
assert.match(dd.treffer[0]!.text, /„Staffelstart“/)
const ohneMarke = expandEvents(joyn())
assert.equal(startTrotzFruehererFassung(bestand(ohneMarke, t)).treffer.length, 1, 'die Kachel allein (ohne Marke am Termin) behauptet den Start')
assert.equal(startTrotzFruehererFassung(bestand(bau(t), t)).treffer.length, 0, 'mit dem Fix kein Fund')
assert.equal(startTrotzFruehererFassung(bestand(alt, titel([]))).treffer.length, 0, 'ohne anderen Anbieter kein Fund')
const nurMarke = { ...alt[0]!, releaseSlug: 'ohne-release' }
assert.equal(startTrotzFruehererFassung(bestand([nurMarke], t)).treffer.length, 1, 'die Marke am Termin (Newsletter) zählt auch ohne Kachel')
const finale = expandEvents(release('joyn', 'joyn', '2026-12-26')).slice(-1).map((e) => ({ ...e, staffelfinale: true }))
assert.match(startTrotzFruehererFassung(bestand(finale, t)).treffer[0]?.text ?? '', /„Staffelfinale“/)
assert.match(startTrotzFruehererFassung(bestand([{ ...ohneMarke[1]!, erstausgabe: true }], t)).treffer[0]?.text ?? '', /„Erstveröffentlichung“/)
assert.equal(startTrotzFruehererFassung(bestand(alt, t, '2027-03-26')).geprueft, 1, 'Tag 90 zurück zählt noch')
assert.equal(startTrotzFruehererFassung(bestand(alt, t, '2027-03-27')).geprueft, 0, 'Tag 91 zurück nicht mehr')

console.log('check-wiederholung-start: ok')
