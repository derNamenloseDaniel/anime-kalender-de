/**
 * „Wieder bei {Anbieter}“ statt „Neu bei {Anbieter}“, wenn die Meldung eine Rückkehr nennt (DRAMAtical Murder bei aniverse, 21.12.2026: dort schon ab
 * 09.02.2023 auf Deutsch, später entfernt). Vom Wortlaut des Artikels 1088372 bis zu Kachel, Kalender-Abo, Newsletter und Seiten-Detektiv (DD-55).
 * Dazu der Tag der früheren Disc im Hinweis „Premiere*“. Kein Netz, feste Uhr. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { eventDescription, eventSummary } from '../shared/ics.ts'
import { angebotsWort } from '../shared/im-angebot.ts'
import { expandEvents } from '../shared/logic.ts'
import { premiereHinweis } from '../shared/premiere.ts'
import { istStaffelstart } from '../shared/tv-signale.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { neuTrotzRueckkehr, type AussageKurz } from '../tools/daten-detektiv/regeln-seite-rueckkehr.ts'
import type { SeitenBestand } from '../tools/daten-detektiv/seite-hilfen.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { PosterKarte } from '../web/src/components/kalender/PosterKarte.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { artHinweis, artName, kartenArt } from '../web/src/lib/kachel-folgen.ts'
import { eventRow } from '../worker/src/templates.ts'
import { istErstausgabe } from './bau/erstausgabe-markieren.ts'
import { kuratierteZusaetze, loadCurated } from './lib/curated.ts'
import { releasesAus } from './lib/meldungen.ts'
import { schreibePremiere } from './lib/premiere.ts'
import { leseSammelartikel, vorschlaegeAusSammelartikel } from './lib/sammelartikel.ts'

festeUhr('2026-12-23T11:00:00Z')

// ---- Leser: Wortlaut des Artikels ----
const URL_ARTIKEL = 'https://www.anime2you.de/news/1088372/aniverse-motto-to-love-ru-und-mehr/'
const block = (titel: string, ...hinweis: string[]): string[] => [titel, 'Episoden: 12 (komplett)', 'Sprache: Deutsch, Japanisch (UT)', ...hinweis, 'Stream: aniverse', 'Handlung:']
const lies = (...zeilen: string[]) => leseSammelartikel(zeilen.join('\n'), '2026-12-21')
const [drama, gunslinger] = lies('Ab sofort (wieder) bei aniverse:', ...block('»DRAMAtical Murder«', 'Hinweis: Rückkehr ins Programm'), ...block('»Gunslinger Girl: Il Teatrino«'))
assert.equal(drama?.rueckkehr, true)
assert.equal(gunslinger?.rueckkehr, undefined, 'die Überschrift „(wieder)“ allein sagt nichts über den einzelnen Titel')
const hinweis = (text: string) => lies(...block('»X«', `Hinweis: ${text}`))[0]?.rueckkehr
assert.equal(hinweis('Die Episoden wurden vor einigen Monaten aus dem Crunchyroll-Katalog entfernt und sind nun wieder verfügbar'), true)
assert.equal(hinweis('Serie sollte am 30. September entfernt werden'), undefined)
assert.equal(hinweis('Staffel 1 ist wieder verfügbar, Staffel 2 folgt'), undefined, 'ohne „entfernt“ kein Beleg für diesen Titel')

// ---- Bau: Vorschlag → Release → Termin ----
const titel = { id: 20677, format: 'TV', episodes: 12, titleDe: 'DRAMAtical Murder', titleRomaji: 'DRAMAtical Murder', franchiseId: 20677, slug: 'd', jpYear: 2014, genres: [], keywords: [], streams: [] } as unknown as Title
const bau = (eintrag: typeof drama): Release => releasesAus(vorschlaegeAusSammelartikel({ url: URL_ARTIKEL, publishedAt: '2026-12-21' }, [{ ...eintrag!, titel: 'DRAMAtical Murder' }], undefined, 'Aniverse'), [titel], [], '2026-12-22')[0]!
const wieder = bau(drama)
const neu = bau(gunslinger)
assert.equal(wieder.rueckkehr, true)
assert.equal('rueckkehr' in neu, false)
const [erster] = expandEvents(wieder)
const [ohne] = expandEvents(neu)
assert.deepEqual([erster!.rueckkehr, erster!.imAngebot], [true, true])
assert.deepEqual([ohne!.rueckkehr, ohne!.imAngebot], [undefined, true])

/* Handeintrag: Detektiv Conan 484–486 (Crunchyroll, 27.11.2026), der zweite Fall, den DD-55 fand. */
const conan = loadCurated().find((e) => e.slug === 'detektiv-conan-folge-484-486-crunchyroll')!
assert.equal(kuratierteZusaetze(conan).rueckkehr, true)
assert.equal('rueckkehr' in kuratierteZusaetze({ ...conan, rueckkehr: undefined }), false)

/* Wöchentlich zurück: nur der erste Termin trägt die Marke, ein Staffelstart ist es nicht. Disc und TV bleiben unberührt. */
const woche = (platform: string): Release => ({ ...wieder, slug: `w-${platform}`, platform, releaseType: 'weekly', dateMeaning: undefined, schedule: { firstEpisodeDate: '2026-12-21', episodeCount: 3 } }) as unknown as Release
const wochen = expandEvents(woche('primevideo'))
assert.deepEqual(wochen.map((e) => [e.rueckkehr, e.imAngebot]), [[true, true], [undefined, undefined], [undefined, undefined]])
const daten = (r: Release) => ({ releaseBySlug: new Map([[r.slug, r]]) })
assert.equal(istStaffelstart(wochen[0]!, daten(woche('primevideo')) as never), false)
for (const p of ['tv', 'disc']) assert.equal(expandEvents(woche(p))[0]!.rueckkehr, undefined, p)

/* Eine Rückkehr ist nie die deutsche Erstausgabe, auch wenn aniSearch denselben Tag nennt. */
const erstTitel = { ...titel, jpStartTag: '2014-07-07', deErstausgabe: { von: '2026-12-21', synchro: true } } as unknown as Title
assert.equal(istErstausgabe(neu, erstTitel, [neu], new Set()), true, 'Gegenprobe: ohne Rückkehr wäre es eine')
assert.equal(istErstausgabe(wieder, erstTitel, [wieder], new Set()), false)

// ---- Kachel, Kalender-Abo, Newsletter ----
assert.deepEqual([angebotsWort({ rueckkehr: true }), angebotsWort({})], ['Wieder', 'Neu'])
const fahne = (...e: ReleaseEvent[]) => artName('imAngebot', e, translate).replace('≈ ', '')
assert.equal(fahne(erster!), 'Wieder bei Prime Video')
assert.equal(fahne(ohne!), 'Neu bei Prime Video')
assert.equal(artHinweis('imAngebot', [erster!]), 'kal.wiederHinweis')
assert.equal(artHinweis('imAngebot', [ohne!]), 'kal.imAngebotHinweis')
assert.equal(fahne({ ...erster!, imAngebot: undefined }, ohne!), 'Neu bei Prime Video', 'es zählt der Termin, den die Fahne nennt')
const karte = (e: ReleaseEvent, r: Release): string =>
  renderToStaticMarkup(createElement(PosterKarte, { event: e, title: titel, art: kartenArt([e], daten(r)), data: daten(r) as never, favorite: false, hidden: false, vorbei: false, onOpen: () => {} }))
assert.match(karte(erster!, wieder), /Wieder bei Prime Video/)
assert.doesNotMatch(karte(erster!, wieder), /Neu bei/)
assert.match(karte(ohne!, neu), /Neu bei Prime Video/)

assert.match(eventSummary(erster!), /\(wieder bei Prime Video\)$/)
assert.match(eventSummary(ohne!), /\(neu bei Prime Video\)$/)
assert.match(eventSummary({ ...erster!, wiederholung: true, episode: 1 }), /\(wieder bei Prime Video\)$/)
const text = (e: ReleaseEvent) => eventDescription(e, {})
assert.match(text(erster!), /War schon einmal im Angebot und ist jetzt zurück\./)
assert.doesNotMatch(text(erster!), /nicht der Erscheinungstag/)
assert.doesNotMatch(text(ohne!), /War schon einmal/)

const mail = (e: ReleaseEvent) => eventRow({ siteUrl: 'https://anime-kalender.de', links: new Map() } as never, e, false)
assert.match(mail(erster!), /Wieder bei Prime Video/)
assert.match(mail(ohne!), /Neu bei Prime Video/)

// ---- DD-55: die Quelle nennt die Rückkehr, die Karte nicht ----
const aussage = (zitat: string, mehr: object = {}): AussageKurz => ({ ergebnis: { quelle: { url: URL_ARTIKEL }, plattformen: ['primevideo'], zitat, zuordnung: { anilistId: 20677 }, ...mehr } })
const nennt = aussage('»DRAMAtical Murder«\nHinweis: Rückkehr ins Programm\nStream: aniverse')
const dd = (e: ReleaseEvent, r: Release, aussagen?: AussageKurz[]) => neuTrotzRueckkehr({ titles: [titel], releases: [r], events: [e], heute: '2026-12-23', aussagen } as unknown as SeitenBestand)
const fund = dd(ohne!, neu, [nennt])
assert.deepEqual([fund.id, fund.geprueft, fund.treffer.map((t) => t.schluessel)], ['DD-55', 1, [ohne!.id]])
assert.equal(dd(erster!, wieder, [nennt]).treffer.length, 0, 'mit „Wieder bei“ kein Fund')
assert.equal(dd(ohne!, neu).treffer.length, 0, 'ohne Aussagen kein Fund')
assert.equal(dd(ohne!, neu, [aussage('Ab sofort bei aniverse')]).treffer.length, 0)
assert.equal(dd(ohne!, neu, [aussage('»X«\nHinweis: Staffel 1 ist wieder verfügbar, Staffel 2 folgt')]).treffer.length, 0, 'ohne „entfernt“ kein Beleg, wie im Bau')
assert.equal(dd(ohne!, neu, [aussage('»X«\nHinweis: Die Episoden wurden vor einigen Monaten aus dem Crunchyroll-Katalog entfernt und sind nun wieder verfügbar')]).treffer.length, 1, 'zweite Form wie im Bau')
assert.equal(dd(ohne!, neu, [aussage(nennt.ergebnis!.zitat!, { plattformen: ['netflix'] })]).treffer.length, 0, 'anderer Anbieter')
assert.equal(dd(ohne!, neu, [aussage(nennt.ergebnis!.zitat!, { quelle: { url: 'https://www.anime2you.de/news/1/x/' } })]).treffer.length, 0, 'andere Meldung')
assert.equal(dd(ohne!, neu, [aussage(nennt.ergebnis!.zitat!, { zuordnung: { anilistId: 1 } })]).treffer.length, 0, 'anderer Titel')
assert.equal(dd({ ...ohne!, imAngebot: undefined }, { ...neu, dateMeaning: undefined }, [nennt]).geprueft, 0, 'ohne die Fahne nichts zu prüfen')

// ---- „Premiere*“ nennt den Tag der früheren Disc ----
assert.equal(premiereHinweis('primevideo', 'disc', '2023-05-19'), 'Erstmals im Streaming auf Deutsch. Vorher nur auf Disc (seit 19.05.2023).')
assert.equal(premiereHinweis('primevideo', 'disc'), 'Erstmals im Streaming auf Deutsch. Vorher nur auf Disc.')
assert.equal(premiereHinweis('primevideo', undefined, '2023-05-19'), 'Erstmals im Streaming auf Deutsch.')
const premiere = { ...neu, premiere: { weg: 'stream', quelle: URL_ARTIKEL, vorher: 'disc', vorherDatum: '2023-05-19' } } as Release
const [mitDisc] = expandEvents(premiere)
schreibePremiere([mitDisc!], [premiere])
assert.equal(mitDisc!.premiereVorherDatum, '2023-05-19')
assert.match(text(mitDisc!), /Vorher nur auf Disc \(seit 19\.05\.2023\)\./)

console.log('check-wieder-bei: ok')
