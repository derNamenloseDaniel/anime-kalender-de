/**
 * Gemeldet, bestätigt, widerlegt (`shared/anbieter-stand.ts`). Anlass 23.12.2026: The Irregular at Magic High School, Staffel 2,
 * stand als „Neu bei Aniverse“ im Kalender; die verlinkte Prime-Seite B0DPZW2L8B nennt nur Prime, Crunchyroll und Kauf.
 */
import assert from 'node:assert/strict'
import { EMPTY_FILTERS, releaseMatches } from '../web/src/lib/filters.ts'
import { anbieterStand, entferneKanalWege, entferneWiderlegte, kennzeichneGemeldet, magazineVon, seitenDesBelegs, type StandBeleg } from '../shared/anbieter-stand.ts'
import { eventDescription, eventSummary, gemeldetHinweis, gemeldetMarke } from '../shared/ics.ts'
import { badge } from '../worker/src/mail-abschnitte.ts'
import { expandEvents } from '../shared/logic.ts'
import type { Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import { gemeldetOhnePruefung } from '../tools/daten-detektiv/regeln-termine.ts'
import type { Bestand } from '../tools/daten-detektiv/laden.ts'
import { mitFaelligen } from '../tools/prime-faellig.mjs'
import { widerlegeNeinNachStart } from './bau/nein-nach-start-widerlegt.ts'
import { artikelZeilen, leseSammelartikel, mitPrimeSeiten, vorschlaegeAusSammelartikel } from './lib/sammelartikel.ts'

const A2Y = 'https://www.anime2you.de/news/1088372/aniverse/'
const SEITE = 'https://www.amazon.de/dp/B0DPZW2L8B'
const release = (teil: Partial<Release> = {}): Release => ({
  slug: 'auto-112300-primevideo',
  titleId: 112300,
  name: 'The Irregular at Magic High School',
  platform: 'primevideo',
  kanal: 'Aniverse',
  meldungSeite: SEITE,
  releaseType: 'batch',
  schedule: { firstEpisodeDate: '2026-12-21', episodeCount: 13, estimated: true },
  year: 2026,
  sources: [A2Y],
  quellen: [{ url: A2Y, name: 'anime2you.de', gesehenAm: '2026-12-22' }],
  ...teil,
})
const beleg = (teil: Partial<StandBeleg> = {}): StandBeleg => ({
  anilistId: 112300,
  platform: 'primevideo',
  url: 'https://www.amazon.de/gp/video/detail/B0DPZW2L8B',
  dub: true,
  checkedAt: '2026-12-23',
  note: 'Tonspuren: Deutsch — Amazon-Seite B0DPZW2L8B: alle 13 Folgen geprüft, Abos: Prime, crunchyrollde, zugang=abo_und_kauf',
  ...teil,
})
const aniverse = beleg({ note: 'Amazon-Seite B0DPZW2L8B: Abos: Prime, aniversede' })

/* Der Anlass: nur gemeldet; die Meldung der Erweiterung von derselben Seite ohne Aniverse widerlegt. */
assert.equal(anbieterStand(release(), []), 'gemeldet')
assert.equal(anbieterStand(release(), [beleg()]), 'widerlegt')
assert.equal(anbieterStand(release(), [aniverse]), 'bestaetigt')
/* Am Starttag zählt, der Tag davor nicht; die ältere Prüfung der Staffel (30.08.) sagt über den Kanal nichts. */
assert.equal(anbieterStand(release(), [beleg({ checkedAt: '2026-12-21' })]), 'widerlegt')
assert.equal(anbieterStand(release(), [beleg({ checkedAt: '2026-12-20' })]), 'gemeldet')
assert.equal(anbieterStand(release(), [{ ...aniverse, checkedAt: '2026-08-30' }]), 'gemeldet')
/* Eine andere Seite ohne den Kanal widerlegt nicht; „keine Angabe“ und ein fremder Titel oder Anbieter auch nicht. */
assert.equal(anbieterStand(release(), [beleg({ url: 'https://www.amazon.de/dp/B0CN3Q9DH8', note: 'Amazon-Seite B0CN3Q9DH8: Abos: Prime' })]), 'gemeldet')
assert.equal(anbieterStand(release(), [beleg({ note: 'Amazon-Seite B0DPZW2L8B: Abos: keine Angabe' })]), 'gemeldet')
assert.equal(anbieterStand(release(), [beleg({ anilistId: 1 })]), 'gemeldet')
assert.equal(anbieterStand(release(), [{ ...aniverse, platform: 'netflix' }]), 'gemeldet')
/* Kanal ohne deutschen Ton: keine Bestätigung. */
assert.equal(anbieterStand(release(), [{ ...aniverse, dub: false }]), 'gemeldet')
/* Jüngster Beleg gewinnt. */
assert.equal(anbieterStand(release(), [beleg(), { ...aniverse, checkedAt: '2026-12-24' }]), 'bestaetigt')
assert.equal(anbieterStand(release(), [aniverse, beleg({ checkedAt: '2026-12-24' })]), 'widerlegt')

/* Ohne Zusatzkanal außerhalb von Prime: ein Ja zählt von jedem Tag, ohne Deutsch bestätigt nicht, „nicht da“ widerlegt erst ab dem Starttag. */
const netflix = release({ slug: 'n', platform: 'netflix', kanal: undefined, meldungSeite: undefined })
const nf = (teil: Partial<StandBeleg>): StandBeleg => ({ anilistId: 112300, platform: 'netflix', checkedAt: '2026-08-01', ...teil })
assert.equal(anbieterStand(netflix, [nf({ dub: true })]), 'bestaetigt')
assert.equal(anbieterStand(netflix, [nf({ dub: false })]), 'gemeldet')
assert.equal(anbieterStand(netflix, [nf({ available: false })]), 'gemeldet')
assert.equal(anbieterStand(netflix, [nf({ available: false, checkedAt: '2026-12-22' })]), 'widerlegt')

/* Bei Prime nur die Messung genau der Seite seit dem Starttag, auch als gti-Adresse; weder JustWatch noch ein Weg. */
const prime = release({ slug: 'p', kanal: undefined })
assert.equal(anbieterStand(prime, [beleg()]), 'bestaetigt')
assert.equal(anbieterStand(prime, [beleg({ checkedAt: '2026-12-20' })]), 'gemeldet')
assert.equal(anbieterStand(prime, [beleg({ url: 'https://www.amazon.de/dp/B0CN3Q9DH8', note: undefined })]), 'gemeldet')
assert.equal(anbieterStand({ ...prime, meldungSeite: undefined }, [beleg()]), 'gemeldet')
assert.equal(anbieterStand({ ...prime, meldungSeite: undefined, platformUrl: SEITE }, [beleg()]), 'bestaetigt')
const GTI = 'amzn1.dv.gti.fff5a93d-9b0c-4d3f-9d20-f5f3eda5fd30'
const mitGti = { ...prime, meldungSeite: `https://watch.amazon.de/detail?gti=${GTI}` }
assert.equal(anbieterStand(mitGti, [beleg({ url: undefined, note: `Abos: Prime, zugang=abo, gti=${GTI}` })]), 'bestaetigt')
assert.equal(anbieterStand(prime, [], [{ platform: 'primevideo', url: SEITE, herkunft: 'justwatch' }, { platform: 'primevideo', url: SEITE, dub: true, dubBeleg: 'adn' }]), 'gemeldet')

/*
  Die Notiz nennt die gelesene Seite, auch wenn die Meldung unter einer anderen Adresse liegt (27.12.2026: Eine ASIN hat zehn Zeichen, verlangt
  waren elf). Sie bestätigt und widerlegt wie die eigene Adresse; ein Wort nach „Amazon-Seite“ und eine andere Seite tun es nicht.
*/
const UNTER = 'https://www.amazon.de/gp/video/detail/B0CN3Q9DH8'
assert.equal(anbieterStand(prime, [beleg({ url: UNTER })]), 'bestaetigt')
assert.equal(anbieterStand(prime, [beleg({ url: UNTER, note: 'Amazon-Seite B0CN3Q9DH8: alle 13 Folgen geprüft, Seitenadresse: B0DPZW2L8B' })]), 'bestaetigt')
assert.equal(anbieterStand(release(), [beleg({ url: UNTER })]), 'widerlegt')
assert.equal(anbieterStand(release(), [{ ...aniverse, url: UNTER }]), 'bestaetigt')
assert.equal(anbieterStand(prime, [beleg({ url: UNTER, note: 'Amazon-Seite B0GZDK1NTM: alle 13 Folgen geprüft' })]), 'gemeldet')
const LANG = '0L0V6EM9LA7CP1FC5X2XACRT0B'
const seiten = (note: string | undefined, url?: string) => seitenDesBelegs({ note, url })
assert.deepEqual(seiten(`Amazon-Seite B0DPZW2L8B: alle 13 Folgen, Seitenadresse: ${LANG}, gti=${GTI} — ACHTUNG`, UNTER), ['B0CN3Q9DH8', 'B0DPZW2L8B', LANG, GTI])
assert.deepEqual(seiten('gelesen auf Amazon-Seite B0DPZW2L8B'), ['B0DPZW2L8B'])
/* Keine Kennung: zehnstellige Wörter, ASIN ohne die Nennung davor, zu kurze, zu lange und abgeschnittene Kennungen. */
for (const note of ['Amazon-Seite gesprochen', 'Amazon-Seite GESPROCHEN', 'Amazon-Seite 27.08.2026', 'Folge B0DPZW2L8B', 'Amazon-Seite B0DPZW2L8', 'Amazon-Seite B0DPZW2L8BX', 'Amazon-Seite B0DPZW2L8Bx', `Amazon-Seite ${LANG}7`, `gti=${GTI.slice(0, 40)}`, `gti=${GTI}0`])
  assert.deepEqual(seiten(note), [], note)
assert.deepEqual(seiten(undefined, SEITE), ['B0DPZW2L8B'])
assert.deepEqual(seiten(undefined, 'https://www.netflix.com/title/1'), [''])

/* Die Seite am Termin ist tot, dieselbe Messrunde zeigt den Titel auf anderen Seiten mit Deutsch (Yu-Gi-Oh! 5D’s): nicht widerlegt. */
const tot = release({ slug: 'y', kanal: undefined, meldungSeite: undefined, platformUrl: SEITE })
const weg404 = beleg({ available: false, dub: undefined, note: 'Amazon-Seite B0DPZW2L8B: alle 0 Folgen geprüft, Abos: keine Angabe' })
const andere = beleg({ url: 'https://www.amazon.de/dp/B0GZDK1NTM', note: 'Abos: Prime, aniversede' })
assert.equal(anbieterStand(tot, [weg404]), 'widerlegt')
assert.equal(anbieterStand(tot, [weg404, andere]), 'gemeldet')
assert.equal(anbieterStand(tot, [weg404, { ...andere, checkedAt: '2026-12-22' }]), 'widerlegt')
assert.equal(anbieterStand(tot, [weg404, { ...andere, dub: false }]), 'widerlegt')
assert.equal(anbieterStand(tot, [weg404, { ...andere, available: false }]), 'widerlegt')
assert.equal(anbieterStand(tot, [weg404, { ...andere, anilistId: 1 }]), 'widerlegt')
assert.equal(anbieterStand(tot, [weg404, { ...andere, platform: 'netflix' }]), 'widerlegt')
/* Beim Zusatzkanal zählt nur eine Messung, die ihn nennt. */
const totKanal = { ...tot, kanal: 'Aniverse' }
assert.equal(anbieterStand(totKanal, [weg404, andere]), 'gemeldet')
assert.equal(anbieterStand(totKanal, [weg404, { ...andere, note: 'Abos: Prime' }]), 'widerlegt')

/* Quellen und Wege: Anbieterquelle, Sichtung, JustWatch und belegter Weg bestätigen; Weg aus dem Termin selbst nicht. */
assert.equal(anbieterStand({ ...netflix, sources: [A2Y, 'https://www.netflix.com/title/1'] }, []), 'bestaetigt')
assert.equal(anbieterStand({ ...netflix, schedule: { ...netflix.schedule, observed: { 1: '2026-12-21' } } }, []), 'bestaetigt')
const weg = (teil: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/1', ...teil })
assert.equal(anbieterStand(netflix, [], [weg({ herkunft: 'justwatch' })]), 'bestaetigt')
assert.equal(anbieterStand(netflix, [], [weg({ dub: true, dubBeleg: 'adn' })]), 'bestaetigt')
assert.equal(anbieterStand(netflix, [], [weg({ dub: true, dubBeleg: 'adn', herkunft: 'termin' })]), 'gemeldet')
assert.equal(anbieterStand(netflix, [], [weg({ dub: true, dubBeleg: 'adn', dubAbgeleitet: 'joyn-pauschal' })]), 'gemeldet')
assert.equal(anbieterStand(netflix, [], [weg({ platform: 'crunchyroll', dub: true, dubBeleg: 'adn' })]), 'gemeldet')
assert.equal(anbieterStand(release(), [], [{ ...weg({ platform: 'primevideo', herkunft: 'justwatch' }) }]), 'gemeldet')
/* Disc, TV und Kino haben keinen Anbieterstand, ebenso Termine ohne Magazin. */
for (const platform of ['disc', 'tv', 'kino'] as const) assert.equal(anbieterStand(release({ platform }), []), undefined)
assert.equal(anbieterStand(release({ sources: ['https://www.crunchyroll.com/x'] }), []), undefined)

/* Nur Artikel, auch von fernsehserien.de/news (Die Biene Maja bei RTL+): gemeldet. Ein Episodenführer dort ist kein Artikel. */
const NEWS = 'https://www.fernsehserien.de/news/klassiker-bei-rtl'
const FUEHRER = 'https://www.fernsehserien.de/biene-maja/episodenguide'
const maja = (sources: string[]) => release({ platform: 'rtlplus', kanal: undefined, meldungSeite: undefined, sources })
assert.equal(anbieterStand(maja([A2Y, NEWS]), []), 'gemeldet')
assert.equal(anbieterStand(maja([NEWS]), []), 'gemeldet')
assert.equal(anbieterStand(maja([A2Y, FUEHRER]), []), 'bestaetigt')
assert.equal(anbieterStand(maja([NEWS, 'https://plus.rtl.de/x']), []), 'bestaetigt')
assert.deepEqual(magazineVon([NEWS, FUEHRER, 'https://fernsehserien.de/news/x']), ['fernsehserien.de'])
assert.deepEqual(magazineVon(['https://beispiel.de/?u=https://www.fernsehserien.de/news/x']), [])
assert.deepEqual(magazineVon([A2Y, A2Y, 'https://www.anisearch.de/article/1', 'https://www.netflix.com/x']), ['Anime2You', 'aniSearch'])
assert.equal(gemeldetMarke('Anime2You'), 'laut Anime2You')
assert.equal(gemeldetHinweis('Anime2You'), 'Laut Anime2You, vom Anbieter noch nicht bestätigt.')

/* Widerlegt heißt: kein Termin — und derselbe Artikel legt ihn beim nächsten Lauf nicht wieder an. */
for (let lauf = 0; lauf < 2; lauf++) {
  const releases = [release(), netflix]
  assert.deepEqual(entferneWiderlegte(releases, [beleg()]).map((r) => r.slug), ['auto-112300-primevideo'])
  assert.deepEqual(releases.map((r) => r.slug), ['n'])
}

/* Kennzeichnung an Release, Termin und Weg, mit Kennzahl je Quelle. */
const gemeldet = release()
const events: ReleaseEvent[] = expandEvents(gemeldet)
const streams: StreamLink[] = [
  { platform: 'primevideo', kanal: 'Aniverse', url: SEITE },
  { platform: 'primevideo', url: 'https://www.amazon.de/dp/B0CN3Q9DH8', dub: true },
]
const titles = new Map([[112300, { id: 112300, streams } as Title]])
const kennzahl = kennzeichneGemeldet({ releases: [gemeldet, netflix], events, titles, widerlegt: [release({ slug: 'w' })] }, [nf({ dub: true })])
assert.deepEqual(kennzahl, { Anime2You: { gemeldet: 1, bestaetigt: 1, widerlegt: 1 } })
assert.equal(gemeldet.gemeldet, 'Anime2You')
assert.equal(netflix.gemeldet, undefined)
assert.deepEqual(events.map((e) => e.gemeldet), ['Anime2You'])
assert.deepEqual(streams.map((s) => s.gemeldet), ['Anime2You', undefined])
/* Derselbe Release neu gerechnet, inzwischen bestätigt: Die Marke verschwindet. */
kennzeichneGemeldet({ releases: [gemeldet], events: [], titles }, [aniverse])
assert.equal(gemeldet.gemeldet, undefined)

/* Ein Weg mit eigenem Beleg bleibt ungekennzeichnet, auch wenn ein Termin desselben Anbieters nur gemeldet ist. */
const spaet = release({ slug: 's', platform: 'netflix', kanal: undefined, meldungSeite: undefined })
const eigene: StreamLink[] = [weg({ dub: true }), weg({ url: 'https://www.netflix.com/title/2' })]
kennzeichneGemeldet({ releases: [spaet], events: [], titles: new Map([[112300, { id: 112300, streams: eigene } as Title]]) }, [])
assert.deepEqual(eigene.map((s) => s.gemeldet), [undefined, 'Anime2You'])

/* Bezugswege über den Kanal (aniSearch „Amazon Prime (Aniverse)“): gemeldet gekennzeichnet, widerlegt entfernt. */
const bezug = () => ({
  id: 112300,
  streams: [
    { platform: 'primevideo', url: SEITE, kanaele: ['Aniverse', 'ADN'] },
    { platform: 'primevideo', kanal: 'Aniverse', url: SEITE },
    { platform: 'netflix', url: 'n' },
  ],
  watchLinks: [
    { name: 'Amazon Prime (Aniverse)', url: SEITE, kind: 'stream' },
    { name: 'Amazon Prime (ADN)', url: SEITE, kind: 'stream' },
    { name: 'aniSearch', url: 'a', kind: 'buy' },
  ],
}) as unknown as Title
const nurGemeldet = bezug()
kennzeichneGemeldet({ releases: [release()], events: [], titles: new Map([[112300, nurGemeldet]]) }, [])
assert.deepEqual(nurGemeldet.watchLinks!.map((w) => w.gemeldet), ['Anime2You', undefined, undefined])
const ohne = bezug()
entferneKanalWege(new Map([[112300, ohne]]), [release()], [])
assert.deepEqual(ohne.watchLinks!.map((w) => w.name), ['Amazon Prime (ADN)', 'aniSearch'])
assert.deepEqual(ohne.streams.map((s) => [s.platform, s.kanaele]), [['primevideo', ['ADN']], ['netflix', undefined]])

/* Bleibt ein anderer Termin im selben Kanal, bleiben die Wege. */
const beide = bezug()
entferneKanalWege(new Map([[112300, beide]]), [release({ slug: 'w' })], [release()])
assert.equal(beide.watchLinks!.length, 3)

/* Ein widerlegter Termin daneben zählt nicht als Bestätigung: Der Weg desselben Anbieters bleibt „gemeldet“. */
const daneben = release({ slug: 'd', platform: 'netflix', kanal: undefined, meldungSeite: undefined })
const verworfen = { ...daneben, slug: 'v', widerlegt: { am: '2026-12-22', grund: 'x', gemeldet: true } }
const netflixWege: StreamLink[] = [weg({})]
kennzeichneGemeldet({ releases: [daneben, verworfen], events: [], titles: new Map([[112300, { id: 112300, streams: netflixWege } as Title]]) }, [])
assert.equal(netflixWege[0]!.gemeldet, 'Anime2You')

/* ICS, Abo und Mail nennen die Quelle; ohne Meldung nichts. */
const ev = events[0]!
assert.match(eventSummary(ev), /\(laut Anime2You\)$/)
assert.match(eventDescription(ev), /Laut Anime2You, vom Anbieter noch nicht bestätigt\./)
assert.match(eventSummary({ ...ev, sprache: 'offen' }), /\(Synchro offen, laut Anime2You\)$/)
assert.match(badge(ev), />laut Anime2You<\/span>/)
assert.doesNotMatch(badge({ ...ev, gemeldet: undefined }), /Anime2You/)
assert.doesNotMatch(eventSummary({ ...ev, gemeldet: undefined }) + eventDescription({ ...ev, gemeldet: undefined }), /Anime2You/)
assert.equal(expandEvents(gemeldet)[0]!.gemeldet, undefined)
assert.equal(expandEvents(release({ gemeldet: 'Anime2You' }))[0]!.gemeldet, 'Anime2You')

/* Der Filter „nur bestätigte Termine“ blendet Gemeldetes aus. */
const sicher = release({ schedule: { firstEpisodeDate: '2026-12-21' } })
const passt = (r: Release, confirmedOnly: boolean) => releaseMatches(r, undefined, { ...EMPTY_FILTERS, confirmedOnly }, '2026-12-23')
assert.equal(passt(sicher, true), true)
assert.equal(passt({ ...sicher, gemeldet: 'Anime2You' }, true), false)
assert.equal(passt({ ...sicher, gemeldet: 'Anime2You' }, false), true)

/* Der Artikel nennt je Titel die Seite; zwei verschiedene oder keine ergeben kein Feld. */
const html = (links: string) => `<article><h2 id="Irregular">»The Irregular at Magic High School« – Staffel 2</h2>
<ul><li><strong>Episoden:</strong> 13 (komplett)</li><li><strong>Sprache:</strong> Deutsch</li><li><strong>Stream:</strong> ${links}</li></ul>
<h2>»Chrono Crusade«</h2><ul><li><strong>Sprache:</strong> Deutsch</li><li><strong>Stream:</strong> aniverse</li></ul></article>`
const link = (asin: string) => `<a href="https://www.amazon.de/dp/${asin}?tag=x-21">aniverse</a>`
const lese = (h: string) => mitPrimeSeiten(leseSammelartikel(artikelZeilen(h), '2026-12-21'), h)
const eintraege = lese(html(link('B0DPZW2L8B')))
assert.deepEqual(eintraege.map((e) => e.seite), [SEITE, undefined])
assert.equal(lese(html(link('B0DPZW2L8B') + link('B0CN3Q9DH8')))[0]!.seite, undefined)
const vorschlag = vorschlaegeAusSammelartikel({ url: A2Y, publishedAt: '2026-12-21' }, [{ ...eintraege[0]!, datum: '2026-12-21' }], 'primevideo', 'Aniverse')
assert.equal(vorschlag[0]!.seite, SEITE)

/* Staffel 1 und 2 im selben Artikel: jede Zeile bekommt nur ihre eigene Seite. */
const zwei = html(link('B0DPZW2L8B')).replace('<h2>»Chrono', `<h2>»The Irregular at Magic High School«</h2><p>${link('B0CN3Q9DH8')}</p><h2>»Chrono`)
assert.equal(lese(zwei)[0]!.seite, SEITE)

/* Prüfliste der Erweiterung (`mitFaelligen`): gemeldet auch mit altem Ja, mit der Artikelseite (auch gti) und dem Grund. */
const gemeldetStart = release({ gemeldet: 'Anime2You', schedule: { firstEpisodeDate: '2026-12-21', episodeCount: 13 }, platformUrl: 'https://www.amazon.de/dp/B0CN3Q9DH8' })
const altesJa = [beleg({ checkedAt: '2026-08-30' })]
const listeAus = (r: Release, belege: StandBeleg[] = altesJa) => mitFaelligen({}, [], [r], '2026-12-23', belege).liste as Record<string, { url: string; erneut: string }>
assert.equal(listeAus(gemeldetStart).B0DPZW2L8B!.url, SEITE)
assert.match(listeAus(gemeldetStart).B0DPZW2L8B!.erneut, /nur laut Anime2You: Aniverse führt den Titel mit deutschem Ton da\? Bitte melden/)
assert.match(listeAus({ ...gemeldetStart, kanal: undefined }).B0DPZW2L8B!.erneut, /nur laut Anime2You: Titel mit deutschem Ton da\?/)
assert.deepEqual(Object.keys(listeAus({ ...gemeldetStart, gemeldet: undefined })), [])
assert.deepEqual(Object.keys(listeAus({ ...gemeldetStart, meldungSeite: mitGti.meldungSeite })), [GTI])
/*
  Der Link des Artikels ist tot (Hanasaku Iroha, 25.12.2026): Das sagt nichts über den Anbieter, solange unsere eigene Seite ungeprüft ist.
  Danach steht diese auf der Prüfliste; erst wenn auch sie tot ist, gilt der Termin als beantwortet und widerlegt.
*/
const EIGENE = `https://watch.amazon.de/detail?gti=${GTI}`
const mitEigener = { ...gemeldetStart, platformUrl: EIGENE }
const artikelTot = beleg({ available: false, dub: undefined, url: SEITE, note: undefined })
const eigeneTot = beleg({ available: false, dub: undefined, url: EIGENE, note: undefined })
assert.deepEqual(Object.values(listeAus(mitEigener, [])).map((e) => e.url), [SEITE])
assert.deepEqual(Object.values(listeAus(mitEigener, [artikelTot])).map((e) => e.url), [EIGENE])
assert.deepEqual(listeAus(mitEigener, [artikelTot, eigeneTot]), {})
assert.deepEqual(listeAus(mitEigener, [artikelTot, beleg({ url: EIGENE, note: undefined })]), {})
assert.deepEqual(listeAus({ ...mitEigener, platformUrl: 'https://www.amazon.de/gp/video/detail/B0DPZW2L8B' }, [artikelTot]), {})
assert.deepEqual(listeAus({ ...mitEigener, platformUrl: undefined }, [artikelTot]), {})
assert.deepEqual(Object.values(listeAus(mitEigener, [{ ...artikelTot, anilistId: 1 }])).map((e) => e.url), [SEITE])
/* Nur die tote Seite aus dem Artikel fällt weg: Ein anderer Termin, dessen einzige Seite tot ist, bleibt beantwortet. */
const andererTermin = release({ slug: 'z', titleId: 7, kanal: undefined, meldungSeite: undefined, platformUrl: 'https://www.amazon.de/dp/B0GZDK1NTM' })
const andererTot = beleg({ anilistId: 7, available: false, dub: undefined, url: 'https://www.amazon.de/dp/B0GZDK1NTM', note: undefined })
assert.deepEqual(Object.keys(mitFaelligen({}, [], [mitEigener, andererTermin], '2026-12-23', [artikelTot, andererTot]).liste), [GTI])
const daEigene = mitFaelligen({ [GTI]: { url: 'alt', titel: 'T' } }, [], [mitEigener], '2026-12-23', [artikelTot]).liste as Record<string, { url: string }>
assert.equal(daEigene[GTI]!.url, 'alt')
const kanalWeg: StreamLink = { platform: 'primevideo', kanal: 'aniverse', url: EIGENE }
assert.equal(anbieterStand(release(), [artikelTot]), 'widerlegt')
assert.equal(anbieterStand(release(), [artikelTot], [kanalWeg]), 'gemeldet')
assert.equal(anbieterStand(release(), [artikelTot, eigeneTot], [kanalWeg]), 'widerlegt')
assert.equal(anbieterStand(release(), [beleg()], [kanalWeg]), 'widerlegt')
assert.equal(anbieterStand(release(), [artikelTot], [{ ...kanalWeg, herkunft: 'termin' }]), 'widerlegt')
assert.equal(anbieterStand(release(), [artikelTot], [{ ...kanalWeg, kanal: undefined }]), 'widerlegt')
assert.equal(anbieterStand(release(), [artikelTot], [{ ...kanalWeg, platform: 'netflix' }]), 'widerlegt')
assert.equal(anbieterStand(release({ kanal: undefined }), [artikelTot], [{ ...kanalWeg, kanal: undefined }]), 'gemeldet')
const nurLinkTot = (streams: StreamLink[]) => entferneWiderlegte([release()], [artikelTot], new Map([[112300, { id: 112300, streams } as Title]])).length
assert.deepEqual([nurLinkTot([kanalWeg]), nurLinkTot([])], [0, 1])

/* Eine Messung seit dem Termintag nimmt ihn herunter. */
assert.deepEqual(Object.keys(listeAus(gemeldetStart, [beleg()])), [])
/* Ein vorhandener Eintrag derselben Seite behält seine Daten und bekommt den Grund. */
const vorhanden = mitFaelligen({ B0DPZW2L8B: { url: 'alt', titel: 'T' } }, [], [gemeldetStart], '2026-12-23', altesJa).liste as Record<string, { url: string; titel: string }>
assert.deepEqual([vorhanden.B0DPZW2L8B!.url, vorhanden.B0DPZW2L8B!.titel], [SEITE, 'T'])

/*
  DRAMAtical Murder (20677): Die Seite führt nach dem Start nur 日本語. Der Bau widerlegt den Termin (`nein-nach-start-widerlegt.ts`);
  „gemeldet“ holt ihn nicht zurück, er bleibt ohne Kalendertermin, ohne Marke und zählt als widerlegt.
*/
const dmmd = release({ slug: 'auto-20677-primevideo', titleId: 20677, meldungSeite: undefined, automatisch: true, sprache: 'offen' })
const nurOton = beleg({ anilistId: 20677, dub: false, url: 'https://www.amazon.de/gp/video/detail/0UB4SA78D8SYA59JN6RTWUCQ40', checkedAt: '2026-12-23', note: 'Tonspuren: 日本語, Abos: aniversede, crunchyrollde' })
widerlegeNeinNachStart([dmmd], [nurOton as never], '2026-12-23')
assert.ok(dmmd.widerlegt)
const liste20677 = [dmmd]
assert.deepEqual(entferneWiderlegte(liste20677, [nurOton]), [])
assert.equal(liste20677.length, 1)
assert.equal(anbieterStand(dmmd, [nurOton]), 'widerlegt')
assert.deepEqual(expandEvents(dmmd), [])
const wege20677: StreamLink[] = [{ platform: 'primevideo', kanal: 'Aniverse', url: SEITE }]
const zahl = kennzeichneGemeldet({ releases: liste20677, events: [], titles: new Map([[20677, { id: 20677, streams: wege20677 } as Title]]) }, [nurOton])
assert.deepEqual(zahl, { Anime2You: { gemeldet: 0, bestaetigt: 0, widerlegt: 1 } })
assert.equal(dmmd.gemeldet, undefined)
assert.equal(wege20677[0]!.gemeldet, undefined)

/* DD-54: erst nach mehr als 24 Stunden. */
const bestand = (gesehenAm: string) =>
  ({ heute: '2026-12-23', releases: [release({ gemeldet: 'Anime2You', quellen: [{ url: A2Y, name: 'anime2you.de', gesehenAm }] }), release({ slug: 'ok' })] }) as unknown as Bestand
assert.equal(gemeldetOhnePruefung(bestand('2026-12-21')).treffer.length, 1)
assert.equal(gemeldetOhnePruefung(bestand('2026-12-22')).treffer.length, 0)
assert.equal(gemeldetOhnePruefung(bestand('2026-12-22')).geprueft, 1)

console.log('✓ Gemeldet, bestätigt, widerlegt: Zustand, Kennzeichnung, ICS, Artikelseite, Prüfliste, Nein nach dem Start, DD-54')
