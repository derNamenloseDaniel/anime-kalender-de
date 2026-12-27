/**
 * Seiten-Detektiv (DD-27 bis DD-32, `tools/daten-detektiv/regeln-seite*.ts`): Fixture-Bestand, kein Zugriff auf `public/data`. Die Termine entstehen wie im Bau
 * (`expandEvents`, `schreibeKatalogRelease`); die Antworten rechnen die echten Oberflächenfunktionen. Je Regel ein Fall mit Fund und Gegenfälle ohne.
 * Der Lauf `tools/seiten-detektiv.ts` und die Liste `tools/daten-detektiv/seiten-liste.ts` hängen an diesem Test (Quelltext-Wächter). Mutantenlauf und Stand: `docs/wissen/daten-detektiv/seiten-detektiv.md`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expandEvents } from '../shared/logic.ts'
import { schreibeKatalogRelease } from '../shared/katalog-release.ts'
import { berlinToUtc, toIsoDate } from '../shared/time.ts'
import { reiterVon } from '../web/src/components/detail/staffel-reiter-liste.ts'
import type { Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import type { SeitenBestand as Bestand, FolgenListeKurz } from './daten-detektiv/seite-hilfen.ts'
import { alleFolgenOhneGesehenBis, wegOhneBeleg, erstausgabeAmSelbenTag, katalogBelegWirktNicht, wegIstSuchadresse } from './daten-detektiv/regeln-seite.ts'
import { gleicherTermin, probeZeitpunkte, reiterGegenKasten } from './daten-detektiv/regeln-seite-reiter.ts'
import { tagUndUhr } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG, regelnSeite } from './daten-detektiv/seiten-liste.ts'

const HEUTE = '2026-12-21'
const JETZT = berlinToUtc(HEUTE, '20:30')
const keys = (r: { treffer: { schluessel: string }[] }) => r.treffer.map((t) => t.schluessel)

const weg = (extra: Record<string, unknown> = {}): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/81991076', dub: true, zugang: 'abo', dubBeleg: 'hand@2026-11-26', ...extra }) as unknown as StreamLink
const titel = (id: number, extra: Partial<Title> = {}): Title => ({ id, slug: `t${id}`, titleRomaji: `Name ${id}`, format: 'TV', jpYear: 2026, episodes: 12, streams: [weg()], ...extra }) as unknown as Title
const release = (slug: string, titleId: number, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: `Name ${titleId}`, platform: 'netflix', platformUrl: 'https://www.netflix.com/title/81991076', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-11-26', episodeCount: 12 }, year: 2026, sources: ['https://www.anime2you.de/x/'], ...extra }) as Release

/** Wie der Bau: Termine aus den Releases, danach die Katalog-Kennzeichnung. */
function termine(releases: Release[], belege: [string, 'belegt' | 'teil'][] = []): ReleaseEvent[] {
  const events = releases.flatMap((r) => expandEvents(r))
  schreibeKatalogRelease(events, releases, new Map(belege))
  return events
}

const leer = { titles: [], ohneSynchro: [], cartoons: [], releases: [], events: [], franchises: {}, news: [] }
const bestand = (b: Partial<Bestand>): Bestand => ({ ...leer, heute: HEUTE, jetzt: JETZT, ...b }) as unknown as Bestand

// ---- DD-27: „Alle N Folgen“, aber „gesehen bis“ zählt keine ----
{
  const fool = release('dangers-s2-netflix', 1, { schedule: { firstEpisodeDate: '2026-11-26' } })
  const r = alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [fool], events: termine([fool]) }))
  assert.equal(r.id, 'DD-27')
  assert.deepEqual(keys(r), ['1'], 'Erscheinungsdatum ohne Folgenzahl: Kasten sagt Alle 12, der Zähler kennt keine Folge (The Dangers in My Heart Staffel 2)')
  assert.match(r.treffer[0]!.text, /Alle 12 Folgen/)
  assert.equal(r.geprueft, 1)
  assert.equal(r.treffer[0]!.ort, '/t/t1/')

  const erst = release('devil-may-cry-s2-netflix', 1, { dateMeaning: 'available-from', erstausgabe: true })
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [erst], events: termine([erst]) })).treffer, [], 'erkannte Erstausgabe an einem Tag ist ein Katalog-Release und zählt alle Folgen (Devil May Cry Staffel 2)')
  const mitDatum = release('fool-night-netflix', 1)
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [mitDatum], events: termine([mitDatum], [['fool-night-netflix', 'belegt']]) })).treffer, [], 'Erscheinungsdatum mit Katalog-Beleg zählt alle Folgen: kein Fund')
  const altBestand = release('alt-netflix', 1, { dateMeaning: 'available-from' })
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [altBestand], events: termine([altBestand]) })).treffer, [], '„Im Angebot seit“ ohne Erstausgabe ist kein Erscheinen: kein Fund')
  const kuenftig = release('bald-netflix', 1, { schedule: { firstEpisodeDate: '2027-01-10', episodeCount: 12 } })
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [kuenftig], events: termine([kuenftig]) })).treffer, [], 'Termin liegt in der Zukunft: Kasten sagt nicht „Alle“')
  const tv = release('tv-1', 1, { platform: 'tv', platformUrl: undefined, dateMeaning: 'available-from', erstausgabe: true })
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [tv], events: termine([tv]) })).treffer, [], 'Fernsehen zählt nie für „gesehen bis“')
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [], events: [] })).treffer, [], 'ohne Termin kein Fund')

  /* Nur ein Teil auf Deutsch: der Kasten sagt „6 von 12“, nicht „Alle“ — dann ist fehlendes „gesehen bis“ kein Widerspruch dieser Regel. */
  const teil = alleFolgenOhneGesehenBis(bestand({ titles: [titel(1, { streams: [weg({ dubRanges: [{ from: 1, to: 6 }] })] })], releases: [fool], events: termine([fool]) }))
  assert.deepEqual(teil.treffer, [], 'Teilweise deutsch: kein „Alle N Folgen“, kein Fund')
  assert.equal(teil.geprueft, 0)

  /* Ausgebliebener Termin: der Anbieter hat die Folge nicht geliefert, das Datum belegt kein Erscheinen. */
  const aus = termine([fool]).map((e) => ({ ...e, verpasst: {} } as unknown as ReleaseEvent))
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [fool], events: aus })).treffer, [], 'ausgebliebener Termin zählt nicht als erschienen')
  /* Grenzen des Tages: genau jetzt (20:30) ist erschienen, eine Minute später nicht. */
  const um = (uhr: string) => release('dangers-s2-netflix', 1, { schedule: { firstEpisodeDate: HEUTE, time: uhr } })
  const genau = um('20:30')
  assert.deepEqual(keys(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [genau], events: termine([genau]) }))), ['1'], 'Termin heute 20:30, jetzt 20:30: erschienen, nicht gezählt: Fund')
  const spaeter = um('22:00')
  assert.deepEqual(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [spaeter], events: termine([spaeter]) })).treffer, [], 'Termin heute 22:00, jetzt 20:30: noch nicht erschienen, kein Fund')
  const ohneUhr = release('dangers-s2-netflix', 1, { schedule: { firstEpisodeDate: HEUTE } })
  assert.deepEqual(keys(alleFolgenOhneGesehenBis(bestand({ titles: [titel(1)], releases: [ohneUhr], events: termine([ohneUhr]) }))), ['1'], 'Termin heute ohne Uhrzeit zählt als erschienen (Tag)')
  /* Zwei Releases: der Kasten kann „komplett“ aus dem einen sagen, während der andere ungezählt bleibt. */
  const naechste = release('fool-night-prime', 1, { platform: 'primevideo', platformUrl: 'https://www.amazon.de/gp/video/detail/B0X', dateMeaning: 'available-from', erstausgabe: true, schedule: { firstEpisodeDate: HEUTE, time: '22:00', episodeCount: 12 } })
  const beide = alleFolgenOhneGesehenBis(bestand({ titles: [titel(1, { streams: [weg(), weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0X' })] })], releases: [fool, naechste], events: termine([fool, naechste]) }))
  assert.deepEqual(keys(beide), ['1'], 'Kasten „Alle 12“ (Abwurf läuft noch) und ein älterer ungezählter Termin: Fund')
}

// ---- DD-28: Reiter und Kasten nennen denselben nächsten Termin ----
{
  assert.equal(gleicherTermin({ date: '2026-12-21', episode: 10 }, { date: '2026-12-21', episode: 10 }), true)
  assert.equal(gleicherTermin({ date: '2026-12-21', episode: 11 }, { date: '2026-12-21', episode: 10 }), false, 'gleicher Tag, andere Folge (#7640)')
  assert.equal(gleicherTermin({ date: '2026-12-28', episode: 11 }, { date: '2026-12-21', episode: 11 }), false, 'gleiche Folge, anderer Tag')
  assert.equal(gleicherTermin({ date: '2026-12-21', episode: 11 }, undefined), false, 'Reiter ohne Termin ist ein Widerspruch')

  const wochen = release('serie-crunchyroll', 2, { platform: 'crunchyroll', platformUrl: 'https://www.crunchyroll.com/series/X', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-10-19', time: '17:00', episodeCount: 24 } })
  const liste: FolgenListeKurz = { f: Array.from({ length: 24 }, (_, i) => [i + 1, '']), de: [[1, 24]], s: [[1, 1, 12], [2, 13, 24]] }
  const events = termine([wochen])
  const stehen = events.filter((e) => e.episode === 10 || e.episode === 11).map((e) => `${e.episode}@${e.date} ${e.time}`)
  assert.deepEqual(stehen, ['10@2026-12-21 17:00', '11@2026-12-28 17:00'], 'Fixture: Folge 10 heute 17:00, Folge 11 eine Woche später')
  const b = bestand({ titles: [titel(2, { streams: [weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/X' })], episodes: 24 })], releases: [wochen], events, jetzt: berlinToUtc(HEUTE, '12:00'), folgenListe: (id) => (id === 2 ? liste : undefined) })
  const r = reiterGegenKasten(b)
  assert.equal(r.id, 'DD-28')
  assert.deepEqual(r.treffer, [], 'aktuelle Oberfläche: Reiter und Kasten stimmen vor, bei und nach 17:00 überein')
  assert.ok(r.geprueft >= 3, `mindestens jetzt plus ein Zeitpaar gerechnet (${r.geprueft})`)
  const zeiten = probeZeitpunkte(berlinToUtc(HEUTE, '12:00'), events).map((z) => tagUndUhr(z).uhr)
  assert.ok(zeiten.includes('16:59') && zeiten.includes('17:01'), `Probezeitpunkte um die Uhrzeit des Termins (${zeiten.join(' ')})`)
  assert.equal(reiterGegenKasten({ ...b, folgenListe: () => undefined }).geprueft, 0, 'ohne Folgenliste nichts zu rechnen')
  assert.equal(probeZeitpunkte(berlinToUtc(HEUTE, '12:00'), events)[0]!.getTime(), berlinToUtc(HEUTE, '12:00').getTime(), 'der erste Probezeitpunkt ist jetzt')

  /* Eine Staffel: keine Reiter, nichts zu vergleichen. */
  const einzeln: FolgenListeKurz = { ...liste, s: [[1, 1, 24]] }
  assert.equal(reiterGegenKasten({ ...b, folgenListe: () => einzeln }).geprueft, 0, 'unter zwei Staffeln gibt es keine Reiter')
  /* Alles erschienen: der Kasten ist „fertig“ und nennt keinen nächsten Termin. */
  const fertig = bestand({ ...b, jetzt: berlinToUtc('2027-06-01', '12:00') })
  assert.equal(reiterGegenKasten(fertig).geprueft, 0, 'abgeschlossene Serie: Kasten ohne nächsten Termin, nichts zu vergleichen')

  /* Fehlerhafte Oberfläche (Tooltip vergleicht nur den Tag wie vor #7640): die Regel findet den Widerspruch mit Folge, Tag und Uhrzeit. */
  const nurTag = { reiterVon: (abschnitte: Parameters<typeof reiterVon>[0], rel: Release[], jetzt: Date, sn?: Record<string, string>) => reiterVon(abschnitte, rel, berlinToUtc(toIsoDate(jetzt), '00:00'), sn) }
  const kaputt = reiterGegenKasten(b, nurTag)
  assert.deepEqual(keys(kaputt), ['2|1'], 'Tooltip nach Tagesvergleich: ein Fund je Titel und Staffel')
  assert.match(kaputt.treffer[0]!.text, /17:01 UTC|16:01 UTC/, 'der Fund nennt den Zeitpunkt (eine Minute nach 17:00 Berlin)')
  assert.match(kaputt.treffer[0]!.text, /Kasten nennt Folge 11 am 2026-12-28, Reiter-Tooltip Folge 10 am 2026-12-21/)
}

// ---- DD-29: Weg mit Suchadresse ----
{
  const t = titel(3, { streams: [weg({ platform: 'primevideo', url: 'https://www.amazon.de/s?k=Fool%20Night&i=instant-video' }), weg({ url: 'https://www.netflix.com/title/81991076' })] })
  const rel = release('x-netflix', 3, { buyUrl: 'https://www.amazon.de/s?k=Box&i=dvd' })
  const r = wegIstSuchadresse(bestand({ titles: [t], releases: [rel] }))
  assert.equal(r.id, 'DD-29')
  assert.deepEqual(keys(r), ['3|primevideo|https://www.amazon.de/s?k=Fool%20Night&i=instant-video', 'x-netflix|buyUrl'], 'Suche im Weg und in der Kaufadresse; die Titelseite und die Anbieteradresse nicht')
  assert.equal(r.geprueft, 4, 'Nenner: 2 Wege + Anbieteradresse + Kaufadresse')
  assert.deepEqual(wegIstSuchadresse(bestand({ titles: [titel(4, { streams: [weg({ url: 'https://www.netflix.com/search?q=Fool' })] })] })).treffer.length, 1, 'auch /search?q=')
  assert.deepEqual(wegIstSuchadresse(bestand({ titles: [titel(5)] })).treffer, [])
}

// ---- DD-30: Weg ohne Beleg (Messung) ----
{
  const t = titel(6, { streams: [weg(), weg({ platform: 'adn', dubBeleg: undefined }), weg({ platform: 'joyn', dubBeleg: undefined, dubAbgeleitet: 'joyn-pauschal' }), weg({ platform: 'youtube', zugang: 'kauf', dubBeleg: undefined }), weg({ platform: 'amazon', zugang: 'kauf' }), weg({ platform: 'crunchyroll', dub: false, dubBeleg: undefined })] })
  const r = wegOhneBeleg(bestand({ titles: [t] }))
  assert.equal(r.id, 'DD-30')
  assert.deepEqual(keys(r), ['6|adn', '6|youtube'], 'Abo und Kauf mit dub:true ohne Beleg und ohne Ableitung')
  assert.equal(r.geprueft, 5, 'Nenner: Wege mit dub:true (netflix, adn, joyn, youtube, amazon)')
  assert.deepEqual([r.name, r.folge], ['Weg mit „deutsch“ ohne Beleg', 'Seite behauptet deutschen Ton ohne Quelle (Messung, kein Urteil)'])
  assert.match(r.treffer[1]!.text, /youtube-Weg mit deutschem Ton, aber ohne Beleg/)
  assert.equal(r.treffer[1]!.ort, `/t/${t.slug}/`)
  assert.ok(r.treffer[1]!.text.startsWith(t.titleDe ?? t.titleEn ?? t.titleRomaji ?? '#'), r.treffer[1]!.text)
  const k = titel(7, { streams: [weg({ dubBeleg: 'netflix-eigen' }), weg({ platform: 'primevideo', dubBeleg: 'anderswo' }), weg({ platform: 'adn', dubBeleg: undefined })] })
  const rk = wegOhneBeleg(bestand({ titles: [k] }))
  assert.deepEqual(keys(rk), ['7|adn'], 'Kennzeichen „an dieser Seite nicht geprüft“ sind kein Fund')
  assert.equal(rk.geprueft, 3, 'Nenner: die Wege mit Kennzeichen zählen mit')
}

// ---- DD-31: Katalog-Beleg wirkt ----
{
  const belege = [{ slug: 'a', art: 'komplett', url: 'https://x/', zitat: 'z' }, { slug: 'b', art: 'komplett', url: 'https://x/', zitat: 'z' }, { slug: 'c', art: 'teil', url: 'https://x/', zitat: 'z' }, { slug: 'fehlt', art: 'komplett', url: 'https://x/', zitat: 'z' }, { slug: 'd', art: 'beobachtet', url: 'https://x/', zitat: 'z' }]
  const releases = [release('a', 1, { dateMeaning: 'available-from' }), release('b', 2), release('c', 3, { dateMeaning: 'available-from' }), release('d', 4, { dateMeaning: 'available-from' })]
  const r = katalogBelegWirktNicht(bestand({ releases, katalogBelege: belege }))
  assert.equal(r.id, 'DD-31')
  assert.deepEqual(keys(r), ['a', 'd'], 'Beleg + available-from ist ein Fund; Erscheinungsdatum, Art teil und fehlendes Release nicht')
  assert.match(r.treffer[0]!.text, /der Beleg wirkt nicht/)
  assert.equal(r.treffer[0]!.ort, `/r/${r.treffer[0]!.schluessel}/`)
  assert.equal(r.geprueft, 3, 'Nenner: Belege ohne Art teil, deren Release es gibt')
  assert.deepEqual(katalogBelegWirktNicht(bestand({ releases })).treffer, [], 'ohne Handdatei kein Fund')
}

// ---- DD-32: Erstausgabe am selben Tag wie „im Angebot seit“ ----
{
  const titles = [titel(1, { deErstausgabe: { von: '2026-11-26', publisher: 'Netflix, Inc.', synchro: true } }), titel(2, { deErstausgabe: { von: '2026-11-25' } }), titel(3), titel(4, { deErstausgabe: { von: '2026-11-26' } }), titel(5, { deErstausgabe: { von: '2026-11-26' } }), titel(6, { deErstausgabe: { von: '2026-11-26', bis: '2027-01-28' } }), titel(7, { deErstausgabe: { von: '2026-11-26', bis: '2026-11-26' } })]
  const releases = [
    release('a', 1, { dateMeaning: 'available-from' }),
    release('b', 2, { dateMeaning: 'available-from' }),
    release('c', 3, { dateMeaning: 'available-from' }),
    release('d', 4),
    release('e', 5, { dateMeaning: 'available-from', releaseType: 'weekly' }),
    release('f', 1, { dateMeaning: 'available-from', erstausgabe: true }),
    release('g', 6, { dateMeaning: 'available-from' }),
    release('h', 7, { dateMeaning: 'available-from' }),
  ]
  const r = erstausgabeAmSelbenTag(bestand({ titles, releases }))
  assert.equal(r.id, 'DD-32')
  assert.deepEqual(keys(r), ['a', 'h'], 'nur batch + available-from mit gleichem Tag; anderer Tag, ohne Erstausgabe, mit Erscheinungsdatum, weekly, schon erkannte Erstausgabe (f) und Zeitraum (g) nicht')
  assert.equal(r.treffer[0]!.ort, '/r/a/')
  assert.equal(r.geprueft, 6, 'Nenner: batch-Releases mit available-from')
  assert.match(r.treffer[0]!.text, /Netflix, Inc\./)
}

// ---- Liste und Lauf: feste Reihenfolge (DD-33 bis DD-43 prüft daten-detektiv-regeln-rundgang.test.ts), Funde machen den Lauf nicht rot ----
{
  const ids = regelnSeite(bestand({})).map((r) => r.id)
  assert.deepEqual(ids.slice(0, 6), ['DD-27', 'DD-28', 'DD-29', 'DD-30', 'DD-31', 'DD-32'], 'tools/daten-detektiv/seiten-liste.ts: die ersten sechs Regeln, in dieser Reihenfolge')
  assert.deepEqual([...MESSUNG], ['DD-30', 'DD-63'], 'reine Messungen: DD-30 und der Altbestand DD-63')
  const lauf = readFileSync(new URL('./seiten-detektiv.ts', import.meta.url), 'utf8')
  assert.match(lauf, /regelnSeite\(b\)/, 'tools/seiten-detektiv.ts rechnet die Liste')
  assert.doesNotMatch(lauf.replace(/\/\*[\s\S]*?\*\//g, ''), /process\.exit|exitCode/, 'der Lauf setzt nie einen Exit-Code: Funde sind Meldungen, kein Rot')
}

console.log('ok daten-detektiv-regeln-seite')
