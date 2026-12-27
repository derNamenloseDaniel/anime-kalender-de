/**
 * Seiten-Detektiv, Rundgang vom 22.12.2026 (DD-33 bis DD-43, `regeln-seite-datenbank.ts`, `regeln-seite-panel.ts`, `regeln-seite-abo.ts`): Fixture-Bestand, kein
 * Zugriff auf `public/data`. Die Antworten rechnen die echten Funktionen der Oberfläche. Je Regel ein Fall mit Fund und Gegenfälle ohne.
 */
import assert from 'node:assert/strict'
import { buildIcs } from '../shared/ics.ts'
import { expandEvents } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { DiscAusgabe, NewsEintrag, NewsMeldung, Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import type { Regel } from './daten-detektiv/regel.ts'
import { aboEintraege, aboGegenKalender, newsGegenKalender } from './daten-detektiv/regeln-seite-abo.ts'
import { gruppeGegenKasten, kachelNenntKeinenStream, kastenVerneint, sucheFindetNameNicht, ueberschriftGegenPille } from './daten-detektiv/regeln-seite-datenbank.ts'
import { discZeileGegenKalender, erstausgabeNachPille, folgenDerPille, gleicherTag, kanalVorAnbieter, pilleMehrAlsKasten } from './daten-detektiv/regeln-seite-panel.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { sichtVon } from './daten-detektiv/seite-sicht.ts'
import { MESSUNG, regelnSeite } from './daten-detektiv/seiten-liste.ts'
// @ts-expect-error -- Werkzeug ohne Typen
import { HOECHSTENS } from './seiten-detektiv-melden.mjs'

const HEUTE = '2026-12-22'
const keys = (r: Regel): string[] => r.treffer.map((t) => t.schluessel)

const weg = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/X', dub: true, zugang: 'abo', ...extra }) as StreamLink
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, titleRomaji: `Name ${id}`, format: 'TV', jpYear: 2015, jpEnd: '2015-12-20', episodes: 12, dubConfidence: 'high', genres: [], keywords: [], streams: [weg()], ...extra }) as Title
const release = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: `Name ${titleId}`, platform: 'crunchyroll', releaseType: 'batch', schedule: { firstEpisodeDate: tag, episodeCount: 12 }, year: Number(tag.slice(0, 4)), sources: ['https://www.anime2you.de/x/'], ...extra }) as Release
const disc = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release => release(slug, titleId, tag, { platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, ...extra })
/** Wochenserie ab `tag`, montags 17:00. */
const woche = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release => release(slug, titleId, tag, { releaseType: 'weekly', schedule: { firstEpisodeDate: tag, time: '17:00', episodeCount: 12 }, ...extra })

const leer = { titles: [], ohneSynchro: [], cartoons: [], releases: [], events: [], franchises: {}, news: [] }
const bestand = (b: Partial<Bestand>): Bestand => ({ ...leer, heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00'), ...b }) as unknown as Bestand

// ---- Sicht: einmal gerechnet, ohne Releases mit Untertiteln allein ----
{
  const b = bestand({ titles: [titel(1)], releases: [release('omu', 1, '2026-01-01', { sprache: 'omu' }), release('de', 1, '2026-02-01')] })
  assert.equal(sichtVon(b), sichtVon(b), 'je Bestand eine Sicht')
  assert.deepEqual(sichtVon(b).releasesVon(1).map((r) => r.slug), ['de'], 'nur Untertitel ist für Besucher unsichtbar')
  assert.equal(sichtVon(b).antwortVon(b.titles[0]!), sichtVon(b).antwortVon(b.titles[0]!), 'je Titel eine Antwort')
  assert.deepEqual(sichtVon(b).releasesVon(2), [])
  assert.equal(sichtVon(b).heute, HEUTE)
}

// ---- DD-33: Überschrift gegen Status-Pille ----
{
  /* Ausgabe ohne Synchro-Marke und ohne Sprechrollen: Die Überschrift zählt sie, die Pille nicht. */
  const nurAusgabe = { streams: [], jpEnd: undefined, dubConfidence: 'low', deErstausgabe: { von: '2016-04-07' } } as unknown as Partial<Title>
  /* Seit 22.12.2026 behoben (`shared/deutsch-erschienen.ts`): Neuausgabe eines erschienenen Titels, Erstausgabe ohne Weg. */
  const mononoke = titel(7)
  const alt = titel(8, { streams: [], jpEnd: undefined, dubConfidence: 'low', deErstausgabe: { von: '1997-11-10', bis: '1998-07-01', synchro: true } })
  const eris = titel(3, { episodes: 1, format: 'SPECIAL', deErstausgabe: { von: '2027-02-05', synchro: true } })
  const onePiece = titel(4, { deErstausgabe: { von: '2003-04-22', synchro: true } })
  const schalter = { ...titel(5), os: true } as Title
  const releases = [disc('n-disc', 1, '2027-02-19'), disc('m-disc', 7, '2027-02-19'), woche('op', 4, '2026-12-07'), disc('s-disc', 5, '2027-02-19')]
  const r = ueberschriftGegenPille(bestand({ titles: [titel(1, nurAusgabe), titel(2, nurAusgabe), eris, onePiece, schalter, titel(6), mononoke, alt], releases }))
  assert.equal(r.id, 'DD-33')
  assert.deepEqual(keys(r), ['1', '2', '3'], 'Ausgabe ohne Synchro-Marke mit und ohne künftige Disc, künftige Disc „Demnächst“; Neuausgabe eines erschienenen Titels, Erstausgabe ohne Weg, „Läuft“ bei weiterem Anbieter, Titel hinter dem Schalter und ein stimmiger Titel nicht')
  assert.match(r.treffer[0]!.text, /Kachel unter „Schon erschienen“ trägt „TBA“/)
  assert.match(r.treffer[1]!.text, /„Schon erschienen“ trägt „Termin unbekannt“/)
  assert.match(r.treffer[2]!.text, /„Demnächst“ trägt „Erschienen“/)
  assert.equal(r.treffer[0]!.ort, '/t/t1/')
  assert.equal(r.geprueft, 7, 'Nenner ohne den Titel hinter dem Schalter')
}

// ---- DD-34: Datenbank-Gruppe gegen Kasten ----
{
  /* Ein früherer Start mit Folgenzahl gilt der Datenbank als erste Fassung, der Kasten nennt die laufende Wochenserie. */
  const mitZahl = titel(1, { jpYear: 2026, jpEnd: '2026-12-30' })
  /* The Detective Is Already Dead Staffel 2: Prime-Eintrag vom Start mit Untertiteln vor der deutschen Wochenserie, seit 22.12.2026 „Läuft jetzt“. */
  const detective = titel(12, { jpYear: 2026, jpEnd: '2026-12-30' })
  const eris = titel(2, { episodes: 1, format: 'SPECIAL', deErstausgabe: { von: '2027-02-05', synchro: true } })
  const laeuft = titel(3, { jpYear: 2026, jpEnd: '2026-12-30' })
  const fertig = titel(4)
  const wiederholung = titel(5, { episodes: 3 })
  /* Beyblade X: läuft bei RTL+ weiter, der Kasten nennt keine Gesamtzahl und damit kein Ende. */
  const offen = titel(11, { episodes: undefined })
  const kuenftig = titel(6, { streams: [], jpYear: 2027, jpEnd: undefined })
  const film = titel(7, { format: 'MOVIE', episodes: 1, deErstausgabe: { von: '2027-02-05', synchro: true } })
  const teil = titel(8, { deErstausgabe: { von: '2027-02-05', synchro: true }, streams: [weg({ dubRanges: [] })], episodes: 12 })
  const releases = [
    woche('z-cr', 1, '2026-10-26'), release('z-prime', 1, '2026-10-05', { platform: 'primevideo', schedule: { firstEpisodeDate: '2026-10-05', episodeCount: 9 } }),
    woche('d-cr', 12, '2026-10-26'), release('d-prime', 12, '2026-10-05', { platform: 'primevideo', schedule: { firstEpisodeDate: '2026-10-05' } }),
    woche('l-cr', 3, '2026-10-26'),
    woche('w-rtl', 5, '2026-06-05', { platform: 'rtlplus', tvLetzteSichtung: '2026-12-18', schedule: { firstEpisodeDate: '2026-06-05', episodeCount: 3 } }),
    woche('o-rtl', 11, '2026-06-05', { platform: 'rtlplus', tvLetzteSichtung: '2026-12-18', schedule: { firstEpisodeDate: '2026-06-05', episodeCount: 3, episodeCountAssumed: true, episodeCountNurGesichtet: true } }),
    release('k-cr', 6, '2027-01-04'),
  ]
  const b = bestand({ titles: [mitZahl, eris, laeuft, fertig, wiederholung, kuenftig, film, teil, offen, detective], releases })
  const ohneZahl = sichtVon(b).antwortVon(offen)
  assert.ok(ohneZahl?.art === 'fertig', 'Fixture: Kasten „fertig“')
  /* Der Bau nennt bei Beyblade X keine Gesamtzahl; hier ausdrücklich so gesetzt. */
  const echt = sichtVon(b).antwortVon
  sichtVon(b).antwortVon = (t) => (t.id === 11 ? ({ ...ohneZahl, gesamt: undefined } as never) : echt(t))
  const r = gruppeGegenKasten(b)
  assert.equal(r.id, 'DD-34')
  assert.deepEqual(keys(r), ['1', '2', '5', '7', '8'], 'laufende Serie unter „Schon erschienen“, erschienene unter „Demnächst“ und „Läuft jetzt“; stimmige Titel und „fertig“ ohne Gesamtzahl nicht')
  assert.match(r.treffer[0]!.text, /Datenbank „Schon erschienen“, Kasten nennt Folge 10 am 2026-12-28/)
  assert.match(r.treffer[1]!.text, /Datenbank „Demnächst“ \(ab 2027-02-05\), Kasten sagt „auf Deutsch erschienen“/)
  assert.match(r.treffer[2]!.text, /„Läuft jetzt“/)
  assert.equal(r.geprueft, 10)

  /* Teilweise deutsch und noch „Demnächst“. */
  const halb = titel(9, { episodes: 12, hasVoices: true, streams: [], deErstausgabe: { von: '2027-02-05', synchro: true, teil: true } })
  assert.equal(sichtVon(bestand({ titles: [halb] })).antwortVon(halb)?.art, 'teilweise', 'Fixture: abgebrochene Synchro')
  assert.deepEqual(keys(gruppeGegenKasten(bestand({ titles: [halb] }))), ['9'], 'auch ein teilweise deutscher Titel ist erschienen')
  /* Film ohne deutsche Fassung: DD-35, nicht hier. */
  const kino = titel(10, { format: 'MOVIE', episodes: 1, streams: [], jpYear: 2026, jpEnd: undefined })
  assert.deepEqual(keys(gruppeGegenKasten(bestand({ titles: [kino], releases: [release('kino', 10, '2027-01-26', { platform: 'kino', releaseType: 'movie', schedule: { firstEpisodeDate: '2027-01-26' } })] }))), [], 'verneinender Kasten gehört zu DD-35')
}

// ---- DD-35: Kasten verneint die deutsche Fassung ----
{
  /* Ein Streaming-Start belegt keinen deutschen Ton, der Kasten verneint weiter. */
  const nurStart = titel(1, { streams: [] })
  /* Voltron: vergangene DVDs belegen die Fassung (seit 22.12.2026). */
  const voltron = titel(8, { streams: [] })
  const film = titel(2, { streams: [], format: 'MOVIE', episodes: 1 })
  const angekuendigt = titel(3, { streams: [], synchroAnkuendigung: { zeitraum: '2027', quelle: 'https://www.ksm-anime.de/x', stand: '2026-12-01' } as Title['synchroAnkuendigung'] })
  const filmDeutsch = titel(4, { format: 'MOVIE', episodes: 1 })
  const schalter = { ...titel(5, { streams: [] }), os: true } as Title
  const r = kastenVerneint(bestand({ titles: [nurStart, film, angekuendigt, filmDeutsch, schalter, titel(6), voltron], releases: [release('s1', 1, '2025-03-31'), release('s2', 1, '2025-08-25', { platform: 'primevideo' }), disc('v1', 8, '2008-03-31')] }))
  assert.equal(r.id, 'DD-35')
  assert.deepEqual(keys(r), ['1', '2'], 'Serie und Film ohne Beleg; Serie mit vergangener DVD, mit Zeitraum angekündigte Synchro, Film und Serie auf Deutsch sowie Titel hinter dem Schalter nicht')
  assert.match(r.treffer[0]!.text, /Kalender: Crunchyroll 2025-03-31, Prime Video 2025-08-25$/, 'der Fund nennt die Termine')
  assert.match(r.treffer[1]!.text, /mit deutscher Fassung$/, 'ohne Termin kein Kalender-Zusatz')
  assert.equal(r.geprueft, 6)
  const angesagt = titel(7, { streams: [], ankuendigung: { platform: 'crunchyroll', synchro: 'angekuendigt', quellen: ['https://x/'], stand: '2026-12-01' } as unknown as Title['ankuendigung'] })
  assert.deepEqual(keys(kastenVerneint(bestand({ titles: [angesagt] }))), [], 'angekündigte Synchro: der Kasten sagt „angekündigt“, nicht „keine“')
}

// ---- DD-36: Suche nach dem angezeigten Namen ----
{
  const teil2 = titel(1, { titleEn: 'Orient Part 2', titleRomaji: 'Orient: Awajishima Gekitou-hen' })
  const deutsch = titel(2, { titleDe: 'Die Tagebücher der Apothekerin', titleRomaji: 'Kusuriya no Hitorigoto' })
  const titles = [teil2, deutsch, { ...titel(3, { titleEn: 'Orient Part 2' }), os: true } as Title]
  assert.deepEqual(keys(sucheFindetNameNicht(bestand({ titles }))), [], 'die Suche kennt den angezeigten Namen')
  assert.equal(sichtVon(bestand({ titles })).sucheFindet(deutsch, 'Voltron'), false, 'ein fremder Name findet ihn nicht')
  /* Rückfall nachgestellt: Gesucht wird wieder nur im Rohnamen. */
  const nurRohname = (b: Bestand): Bestand => {
    const echt = sichtVon(b).sucheFindet
    sichtVon(b).sucheFindet = (t, name) => t.id !== 1 && echt(t, name)
    return b
  }
  const r = sucheFindetNameNicht(nurRohname(bestand({ titles })))
  assert.deepEqual([r.id, r.folge], ['DD-36', 'Besucher sucht den Titel, wie die Seite ihn nennt, und liest „0 Ergebnisse“'])
  assert.deepEqual(keys(r), ['1'], 'die Kachel sagt „Teil 2“, gesucht wird in „Part 2“')
  assert.match(r.treffer[0]!.text, /Suche nach „Orient Teil 2“/)
  assert.equal(r.geprueft, 2)
  assert.deepEqual(keys(sucheFindetNameNicht(nurRohname(bestand({ titles: [teil2], synonyme: { 1: ['Orient Teil 2'] } })))), [], 'ein Synonym mit dem Namen genügt')
  assert.deepEqual(keys(sucheFindetNameNicht(nurRohname(bestand({ titles: [teil2], synonyme: { 1: ['Orient'] } })))), ['1'], 'ein Synonym ohne alle Wörter genügt nicht')
}

// ---- DD-37: Disc-Zeile gegen Kalender ----
{
  assert.equal(gleicherTag('2027-03-31', '2027-03-31'), true)
  assert.equal(gleicherTag('2027-03-00', '2027-03-31'), true, 'nur der Monat bekannt')
  assert.equal(gleicherTag('2027-03-31', '2027-03-00'), true)
  assert.equal(gleicherTag('2027-03-00', '2027-04-01'), false, 'anderer Monat')
  assert.equal(gleicherTag('2027-03-05', '2027-03-12'), false, 'anderer Tag im selben Monat')

  const artikel = (n: number) => ['https://www.anisearch.de/article/' + n]
  const as = (datum: string, n: number): DiscAusgabe => [`Vol. ${n}/4: Limited Steelcase Edition`, 'b', 't', datum, n]
  const vol = (n: number, tag: string) => disc(`s-vol${n}`, 1, tag, { name: `Name 1 – Vol. ${n}`, edition: 'Limited Steelcase Edition Blu-ray', sources: artikel(n) })
  const r = discZeileGegenKalender(bestand({ titles: [titel(1), titel(2)], releases: [vol(1, '2026-10-30'), vol(2, '2027-01-08'), vol(3, '2027-01-29'), vol(4, '2027-03-31')], discAusgaben: { 1: [as('2026-11-13', 1), as('2027-01-08', 2), as('2027-02-12', 3), as('2027-03-00', 4)] } }))
  assert.equal(r.id, 'DD-37')
  assert.deepEqual(keys(r), ['s-vol3'], 'nur Vol. 3 weicht ab: Vol. 1 ist erschienen, Vol. 2 gleich, Vol. 4 nennt nur den Monat')
  assert.match(r.treffer[0]!.text, /Vol\. 3: Kalender 2027-01-29, Disc-Reiter 2027-02-12/)
  assert.equal(r.geprueft, 3, 'Nenner: kommende Discs mit Zeile')
  assert.deepEqual(discZeileGegenKalender(bestand({ titles: [titel(1)], releases: [vol(3, '2027-01-29')] })).treffer, [], 'ohne aniSearch-Ausgabe trägt die Zeile den Kalendertag')
  assert.equal(discZeileGegenKalender(bestand({ titles: [titel(1)], releases: [release('cr', 1, '2027-01-29')] })).geprueft, 0, 'ein Stream ist keine Disc')
}

// ---- DD-38: „Erstmals auf Deutsch“ nach dem Start bei einem Anbieter ----
{
  const erst = { deErstausgabe: { von: '2026-11-06', synchro: true } }
  const titles = [titel(1, erst), titel(2, erst), titel(3, erst), titel(4, { ...erst, streams: [weg({ dub: undefined })] }), titel(5), titel(6, erst)]
  const releases = [release('ff', 1, '2025-02-04', { dateMeaning: 'available-from' }), release('gleich', 2, '2026-11-06'), release('spaeter', 3, '2026-12-01'), release('ohne-ton', 4, '2025-02-04'), release('ohne-erst', 5, '2025-02-04')]
  const b = bestand({ titles, releases })
  assert.deepEqual(keys(erstausgabeNachPille(b)), [], 'lief die Synchro vorher schon bei einem Anbieter, meldet das Panel keine Erstausgabe')
  /* Rückfall nachgestellt: Das Panel meldet die Disc trotzdem als „erstmals auf Deutsch“. */
  const echt = sichtVon(b).neuigkeitVon
  sichtVon(b).neuigkeitVon = (t) => t.id === 1 || echt(t)
  const r = erstausgabeNachPille(b)
  assert.equal(r.id, 'DD-38')
  assert.deepEqual(keys(r), ['1'], 'nur der frühere Start mit deutschem Ton; gleicher Tag, späterer Start, Weg ohne Ton und Titel ohne Erstausgabe nicht')
  assert.match(r.treffer[0]!.text, /am 2026-11-06, Pille Crunchyroll „seit 2025-02-04“/)
  assert.equal(r.geprueft, 5)
}

// ---- DD-39: Kanal-Pille vor dem Start der deutschen Folgen ----
{
  const kanal = weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0X', kanal: 'Crunchyroll', dubAbgeleitet: 'kanal-erbt' as never })
  const prime = (slug: string, id: number, tag: string) => release(slug, id, tag, { platform: 'primevideo', kanal: 'Crunchyroll', schedule: { firstEpisodeDate: tag } })
  const mit = (id: number, streams = [weg(), kanal]) => titel(id, { jpYear: 2026, jpEnd: '2026-12-30', streams })
  const releases = [
    woche('a-cr', 1, '2026-10-26'), prime('a-prime', 1, '2026-10-05'),
    release('b-cr-teil-2', 2, '2026-12-07'), woche('b-cr', 2, '2026-10-26'), prime('b-prime', 2, '2026-10-26'),
    woche('c-cr', 3, '2026-10-26'), prime('c-prime', 3, '2026-10-05'),
    disc('d-disc', 4, '2026-12-01'), woche('d-cr', 4, '2026-10-26'), prime('d-prime', 4, '2026-11-02'),
    prime('e-prime', 5, '2026-10-05'),
    woche('f-cr', 6, '2026-10-26'), release('f-cr-erwartet', 6, '2026-09-01', { sprache: 'erwartet' }), prime('f-prime', 6, '2026-10-05'),
  ]
  const r = kanalVorAnbieter(bestand({ titles: [mit(1, [weg(), kanal, { ...kanal, url: 'https://www.amazon.de/gp/video/detail/B0Y' }]), mit(2), mit(3, [weg(), weg({ platform: 'primevideo' })]), mit(4), mit(5), mit(6)], releases }))
  assert.equal(r.id, 'DD-39')
  assert.deepEqual(keys(r), ['1|primevideo', '6|primevideo'], 'Kanal vor dem Anbieter: ein Fund je Titel und Plattform; gleicher Tag, Prime selbst, späterer Kanal und Anbieter ohne Termin nicht')
  assert.match(r.treffer[0]!.text, /Prime Video \(Crunchyroll\) „seit 2026-10-05“, deutsche Folgen bei Crunchyroll erst ab 2026-10-26/)
  assert.equal(r.geprueft, 4, 'Nenner: Kanal-Pillen mit „seit“ und einem Termin beim Anbieter, je Titel einmal')
}

// ---- DD-40: Kachel nennt keinen Stream ----
{
  const titles = [titel(1), titel(2), titel(3, { streams: [weg({ dub: undefined })] }), titel(4), titel(5), titel(6), titel(7, { streams: [weg(), weg({ platform: 'netflix' }), weg({ platform: 'adn', dub: false })] })]
  const releases = [disc('a', 1, '2027-02-19'), release('b', 2, '2026-01-01'), disc('b2', 2, '2027-02-19'), disc('c', 3, '2027-02-19'), release('d', 4, '2026-09-24', { platform: 'tv' }), release('e', 5, '2026-08-18', { platform: 'kino', releaseType: 'movie' }), disc('g', 7, '2027-02-19')]
  const b = bestand({ titles, releases })
  assert.deepEqual(keys(kachelNenntKeinenStream(b)), [], 'die Kachel nennt den deutschen Stream')
  /* Rückfall nachgestellt: Die Kachel nennt das erste Release. */
  sichtVon(b).kachelPlattform = (t) => sichtVon(b).releasesVon(t.id)[0]?.platform ?? t.streams[0]?.platform
  const r = kachelNenntKeinenStream(b)
  assert.equal(r.id, 'DD-40')
  assert.deepEqual(keys(r), ['1', '4', '5', '7'], 'Disc, TV und Kino vorn; Stream vorn, Titel ohne deutschen Stream und Titel ohne Termin nicht')
  assert.match(r.treffer[0]!.text, /Kachel nennt „DVD \/ Blu-ray“, auf Deutsch streambar bei Crunchyroll$/)
  assert.match(r.treffer[3]!.text, /bei Crunchyroll, Netflix$/, 'nur Anbieter mit deutschem Ton')
  assert.equal(r.geprueft, 6, 'Nenner: Titel mit deutschem Stream')
}

// ---- DD-41: Pille gegen Kasten ----
{
  assert.equal(folgenDerPille('12 Fg.'), 12)
  assert.equal(folgenDerPille('≈ 12 Fg.'), 12)
  assert.equal(folgenDerPille('Fg. 1–4, 7'), 5)
  assert.equal(folgenDerPille('≈ Fg. 1–12'), 12)
  assert.equal(folgenDerPille('Fg. 24'), 1)
  for (const text of ['', 'nur Fg. 1', 'Fg. ab 3', 'neue Folge 18.12.2026', 'ohne Deutsch: Fg. 5', 'Fg. 1–2, 4 +3 Bereiche']) assert.equal(folgenDerPille(text), undefined, `keine zählbare Angabe: „${text}“`)

  /* Teilweise: der Kasten zählt den Beleg des einen Wegs (Folge 1–4). Die Pille des zweiten Anbieters nennt mehr, wenn dessen Bereiche im Kasten fehlen. */
  const bereich = (from: number, to: number) => [{ from, to, dub: true }]
  const stimmig = titel(1, { streams: [weg({ dubRanges: bereich(1, 4) })] })
  const voll = titel(2)
  const ohne = titel(3, { streams: [] })
  const b = bestand({ titles: [stimmig, voll, ohne] })
  const r = pilleMehrAlsKasten(b)
  assert.equal(r.id, 'DD-41')
  assert.deepEqual(r.treffer, [], 'Kasten und Pille zählen gleich')
  assert.equal(r.geprueft, 2, 'Nenner: Pillen mit Folgenzahl')

  /* Fehler einspielen: ein Kasten, der weniger zählt als die Pille (Ranma ½ Staffel 3 ohne `titelMitTerminBereichen`: 4 gegen 12). */
  const s = sichtVon(b)
  const echt = s.antwortVon
  const kaputt = (art: 'teilweise' | 'laeuft' | 'fertig', n: number) => { s.antwortVon = (t) => (t.id === 1 ? ({ art, raus: art === 'fertig' ? 99 : n, gesamt: art === 'fertig' ? n : 99 } as never) : echt(t)) }
  for (const art of ['teilweise', 'laeuft', 'fertig'] as const) {
    kaputt(art, 3)
    assert.deepEqual(keys(pilleMehrAlsKasten(b)), ['1|crunchyroll'], `Kasten „${art}“ mit 3, Pille mit 4 Folgen: Fund`)
    kaputt(art, 4)
    assert.deepEqual(keys(pilleMehrAlsKasten(b)), [], `Kasten „${art}“ mit gleicher Zahl: kein Fund`)
  }
  kaputt('teilweise', 3)
  assert.match(pilleMehrAlsKasten(b).treffer[0]!.text, /Kasten zählt 3 deutsche Folgen, Pille Crunchyroll „Fg\. 1–4“/)

  /* Das Panel ergänzt die Bereiche um den Wochenplan; Kasten und Pille rechnen beide mit diesem Titel. */
  const laufend = titel(8, { jpYear: 2026, jpEnd: '2026-12-30', streams: [weg({ dubRanges: bereich(1, 4) })] })
  const mitPlan = bestand({ titles: [laufend], releases: [woche('ranma', 8, '2026-09-28')] })
  assert.deepEqual(sichtVon(mitPlan).panelTitel(laufend).streams[0]!.dubRanges, bereich(1, 12), 'Fixture: Wochenplan ergänzt 1–4 auf 1–12')
  assert.deepEqual(pilleMehrAlsKasten(mitPlan).treffer, [], 'kein Fehlalarm bei Ranma ½ Staffel 3')
  assert.equal(pilleMehrAlsKasten(mitPlan).geprueft, 1)
  const kasten = sichtVon(mitPlan).antwortVon(laufend)
  assert.equal(kasten?.art, 'fertig', 'der Kasten rechnet auch für den rohen Titel mit dem ergänzten Bereich: „Alle 12“, nicht „4 von 12“')
  sichtVon(mitPlan).antwortVon = () => ({ art: 'teilweise', raus: 5, gesamt: 12 }) as never
  assert.match(pilleMehrAlsKasten(mitPlan).treffer[0]?.text ?? '', /Kasten zählt 5 deutsche Folgen, Pille Crunchyroll „(?:≈ )?Fg\. 1–12“/, 'die Pille zählt den ergänzten Bereich, nicht den rohen (1–4)')
}

// ---- DD-42: Abo gegen Kalender ----
{
  const serie = woche('serie', 1, '2026-12-14', { name: 'Name, mit Komma und einem sehr langen Titel, damit die Zeile im Kalender gefaltet wird' })
  const events = [...expandEvents(serie), ...expandEvents(disc('alt', 1, '2020-01-01'))]
  const abWoche = events.filter((e) => e.date >= '2026-12-15')
  const feed = buildIcs(abWoche, { stempel: new Date('2026-12-22T04:00:00Z'), siteUrl: 'https://anime-kalender.de/' })
  assert.match(feed, /\r\n /, 'Fixture: gefaltete Zeile')
  assert.equal(aboEintraege(feed).size, abWoche.length)
  const abo = (aboFeed: string | undefined, e: ReleaseEvent[] = events) => aboGegenKalender(bestand({ events: e, aboFeed }))
  const r = abo(feed)
  assert.equal(r.id, 'DD-42')
  assert.deepEqual(r.treffer, [], 'gleicher Stand, anderer Stempel und Link: keine Abweichung; Altes darf fehlen')
  assert.equal(r.geprueft, abWoche.length)
  assert.equal(abo(undefined).geprueft, 0, 'ohne Feed-Datei nichts zu prüfen')

  const erster = abWoche[0]!
  const verschoben = events.map((e) => (e.id === erster.id ? { ...e, time: '18:00' } : e))
  assert.deepEqual(keys(abo(feed, verschoben)), [`${erster.id}@anime-kalender-de`], 'andere Uhrzeit')
  assert.match(abo(feed, verschoben).treffer[0]!.text, /Abo zeigt „.*“ \(20261221T160000Z\), Kalender „.*“ \(20261221T170000Z\)/)
  assert.equal(abo(feed, events.map((e) => (e.id === erster.id ? { ...e, episodeCount: 13 } : e))).treffer.length, 1, 'andere Zeile')
  assert.match(abo(feed, events.filter((e) => e.id !== erster.id)).treffer[0]!.text, /Kalender nichts$/, 'der Kalender kennt den Termin nicht mehr')
  const letzter = abWoche.at(-1)!
  const kurz = buildIcs(abWoche.filter((e) => e.id !== letzter.id))
  assert.match(abo(kurz).treffer[0]!.text, /Abo zeigt nichts/, 'künftiger Termin fehlt im Abo')
  const heute = expandEvents(release('heute', 2, HEUTE))
  assert.equal(abo(feed, [...events, ...heute]).treffer.length, 1, 'ein Termin von heute darf nicht fehlen')
  assert.equal(abo(feed, [...events, ...expandEvents(release('gestern', 2, '2026-12-21'))]).treffer.length, 0, 'ein vergangener Termin darf fehlen')
}

// ---- DD-43: News gegen Kalender ----
{
  const meldung = (extra: Partial<NewsMeldung>): NewsMeldung => ({ art: 'angekuendigt', release: 'a', datum: '2027-01-06', ...extra }) as NewsMeldung
  const eintrag = (meldungen: NewsMeldung[]): NewsEintrag => ({ am: '2026-12-21', titelId: 1, titel: 'Bride of the Barrier Master', slug: 't1', meldungen })
  const pruefe = (...m: Partial<NewsMeldung>[]) => newsGegenKalender(bestand({ releases: [release('a', 1, '2027-01-13'), release('gleich', 2, '2027-01-06')], news: [eintrag(m.map(meldung))] }))
  const r = pruefe({}, { release: 'gleich' }, { release: 'fehlt' }, { datum: undefined })
  assert.equal(r.id, 'DD-43')
  assert.deepEqual(keys(r), ['a|2027-01-06'], 'verschobener Termin; gleicher Tag, verschwundenes Release (DD-17) und Meldung ohne Tag nicht')
  assert.match(r.treffer[0]!.text, /News vom 2026-12-21 nennen 2027-01-06, der Kalender 2027-01-13/)
  assert.equal(r.treffer[0]!.ort, '/t/t1/')
  assert.equal(r.geprueft, 2)
  assert.equal(pruefe({ art: 'disc' }, { art: 'kino' }).treffer.length, 2, 'auch Disc und Kino')
  assert.equal(pruefe({ art: 'folgen' }, { art: 'verspaetet' }).geprueft, 0, 'andere Meldungen nennen vergangene Tage')
  assert.equal(pruefe({ ersetzt: { datum: '2027-01-13' } }, { zurueckgezogen: {} }).geprueft, 0, 'abgelöst oder zurückgezogen steht durchgestrichen da')
  assert.deepEqual(keys(pruefe({ release: 'gleich', datum: '2027-01-06T16:00:00.000Z' })), [], 'Zeitstempel zählt als Tag')
}

// ---- Liste, Einstufung, Meldegrenze ----
{
  const ids = regelnSeite(bestand({})).map((r) => r.id)
  assert.deepEqual(ids.slice(6, 17), ['DD-33', 'DD-34', 'DD-35', 'DD-36', 'DD-37', 'DD-38', 'DD-39', 'DD-40', 'DD-41', 'DD-42', 'DD-43'], 'alle elf Regeln laufen im täglichen Lauf')
  for (const id of ids) assert.equal(EINSTUFUNG[id]?.empfehlung, 'nein', `${id}: eingestuft, nicht in der Wochenwache`)
  assert.ok(ids.slice(6).every((id) => MESSUNG.has(id) === (id === 'DD-64')), 'Funde, keine Messungen (nur der Altbestand DD-64 misst)')
  assert.ok(HOECHSTENS >= ids.length, 'tools/seiten-detektiv-melden.mjs meldet jede Regel, keine fällt still weg')
  assert.equal(new Set(ids).size, ids.length, 'jede Regelnummer ist nur einmal vergeben')
}

console.log('ok daten-detektiv-regeln-rundgang')
