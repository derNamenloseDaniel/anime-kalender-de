/**
 * Seiten-Detektiv, Regeln zu Daniels Meldungen vom 22.12.2026 (DD-44 bis DD-47, `regeln-seite-meldungen.ts`, `seite-kasten.ts`): Fixture-Bestand, kein
 * Zugriff auf `public/data`. Karte, Antwortkasten und Feld rendert die echte Oberfläche; der gemeldete Fehler wird je Regel eingespielt (Stand vor
 * PR 7802, PR 7812 und PR 7804). Liest `seite-kasten.ts` den Kasten nach einem Umbau der Oberfläche nicht mehr, wird der Abschnitt „Kasten lesen“ rot.
 */
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expandEvents } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Release, StreamLink, Title, WatchLink } from '../shared/types.ts'
import { Fortschritt } from '../web/src/components/detail/fortschritt.tsx'
import { VerpasstMarke } from '../web/src/components/verpasst/VerpasstMarke.tsx'
import type { Regel } from './daten-detektiv/regel.ts'
import { anbieterMehrfach, bezugAufKarte, gesehenBisFalsch, hoechstwertImFeld, kalenderknopfOhneTermin, karteVon, verpasstGegenPanel } from './daten-detektiv/regeln-seite-meldungen.ts'
import { anbieterOderZielMehrfach } from './daten-detektiv/regeln-seite-ziel.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { bereicheVon, hoechstensAngaben, kastenHtmlVon, kastenVon, type Bereich, type KastenSicht } from './daten-detektiv/seite-kasten.ts'
import { sichtVon } from './daten-detektiv/seite-sicht.ts'
import { regelnSeite } from './daten-detektiv/seiten-liste.ts'
import { festeUhr } from './feste-uhr.ts'

const HEUTE = '2026-12-22'
/* Die Uhr des Rechners geht elf Stunden vor (23:00 in Berlin): Gerechnet wird mit der Uhrzeit des Bestands (12:00). */
festeUhr('2026-12-22T22:00:00Z')
const keys = (r: Regel): string[] => r.treffer.map((t) => t.schluessel)

const seite = (asin: string): string => `https://www.amazon.de/gp/video/detail/${asin}`
const cr = (serie: string): string => `https://www.crunchyroll.com/de/series/${serie}`
const weg = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: seite('B0ABO'), dub: true, zugang: 'abo', ...extra }) as StreamLink
const teil = (from: number, to: number): StreamLink['dubRanges'] => [{ from, to, dub: true }]
const bezug = (name: string, url: string, extra: Partial<WatchLink> = {}): WatchLink => ({ name, url, kind: 'stream', zugang: 'kauf', dubRanges: teil(1, 12), ...extra }) as WatchLink
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, titleDe: `Name ${id}`, format: 'TV', jpYear: 2015, jpEnd: '2015-12-20', episodes: 12, dubConfidence: 'high', genres: [], keywords: [], streams: [], ...extra }) as unknown as Title
const release = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: `Termin ${titleId}`, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: tag, episodeCount: 12 }, year: Number(tag.slice(0, 4)), sources: ['https://www.anime2you.de/x/'], ...extra }) as Release
/** Wochenserie ab `tag`, 17:00. */
const woche = (slug: string, titleId: number, tag: string, episodeCount: number, extra: Partial<Release> = {}): Release =>
  release(slug, titleId, tag, { platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: tag, time: '17:00', episodeCount }, ...extra })

const leer = { titles: [], ohneSynchro: [], cartoons: [], releases: [], events: [], franchises: {}, news: [] }
const bestand = (titles: Title[], releases: Release[] = []): Bestand => ({ ...leer, heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00'), titles, releases, events: releases.flatMap((r) => expandEvents(r)) }) as unknown as Bestand

/* Berserk: Folgen 1–13 seit Oktober und 14–25 ab 24.12. im Aniverse-Kanal, dazu zwei Kauf-Wege ohne Termin. */
const BERSERK = titel(900001, { episodes: 25, streams: [weg(), weg({ url: seite('B0KAUF1'), zugang: 'kauf', dubRanges: teil(1, 13) }), weg({ url: seite('B0KAUF2'), zugang: 'kauf', dubRanges: teil(14, 25) })] })
const aniverse = (slug: string, titleId: number, tag: string, von: number, anzahl: number, extra: Partial<Release> = {}): Release =>
  release(slug, titleId, tag, { kanal: 'Aniverse', platformUrl: seite('B0ABO'), schedule: { firstEpisodeDate: tag, firstEpisodeNumber: von, episodeCount: anzahl }, ...extra })
const BERSERK_TERMINE = [aniverse('berserk-1', 900001, '2026-10-01', 1, 13), aniverse('berserk-2', 900001, '2026-12-24', 14, 12)]

// ---- Kasten lesen: die echte Oberfläche, nicht ein nachgestelltes HTML ----
{
  const shops = titel(900002, { streams: [weg({ platform: 'crunchyroll', url: cr('A?a=1&b=2') })], watchLinks: [bezug('Rakuten TV', 'https://rakuten.tv/x'), bezug('MagentaTV', 'https://www.magenta.tv/x'), bezug('Videoload', 'https://www.videoload.de/x')] })
  const nurUntertitel = titel(900003, { streams: [weg({ platform: 'crunchyroll', url: cr('B') }), weg({ platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/1', dub: undefined })] })
  const b = bestand([BERSERK, shops, nurUntertitel], [...BERSERK_TERMINE, release('omu', 900003, '2026-10-01', { platform: 'adn', sprache: 'omu' })])
  const kasten = kastenVon(b)
  assert.equal(kastenVon(b), kasten, 'je Bestand eine Sicht')
  assert.equal(kasten(BERSERK), kasten(BERSERK), 'je Titel einmal gerendert')
  const option = (asin: string, kalenderknopf = false) => ({ href: `${seite(asin)}?autoplay=0`, kalenderknopf })
  assert.deepEqual(kasten(BERSERK), [
    { gruppe: 'abo', angaben: [{ anbieter: 'primevideo', name: 'Prime Video', optionen: [option('B0ABO', true)] }] },
    { gruppe: 'kauf', angaben: [{ anbieter: 'primevideo', name: 'Prime Video', optionen: [option('B0KAUF1'), option('B0KAUF2')] }] },
  ] satisfies Bereich[], 'Berserk: je Bereich eine Pille, je Seite ein Knopf; der angekündigte Teil steht mit Kalenderknopf auf der Abo-Seite')
  assert.deepEqual(kasten(shops), [
    { gruppe: 'abo', angaben: [{ anbieter: 'crunchyroll', name: 'Crunchyroll', optionen: [{ href: cr('A?a=1&b=2'), kalenderknopf: false }] }] },
    { gruppe: 'kauf', angaben: [['rakuten-tv', 'Rakuten TV', 'https://rakuten.tv/x'], ['MagentaTV', 'MagentaTV', 'https://www.magenta.tv/x'], ['Videoload', 'Videoload', 'https://www.videoload.de/x']].map(([anbieter, name, href]) => ({ anbieter: anbieter!, name: name!, optionen: [{ href, kalenderknopf: false }] })) },
  ] satisfies Bereich[], 'einzelne Pillen: Zeichen, ohne Zeichen der Name; Adresse ohne HTML-Schreibweise')
  assert.deepEqual(kasten(nurUntertitel).flatMap((x) => x.angaben.map((a) => a.anbieter)), ['crunchyroll'], 'ein Weg nur mit Untertiteln steht nicht im Kasten')
  const html = kastenHtmlVon(b)(BERSERK)
  assert.ok(html.includes('Fg. 1–13') && !html.includes('25 Fg.'), 'gerendert wird der Titel, wie das Panel ihn bekommt (Folgen um die Termine ergänzt)')
  assert.deepEqual(bereicheVon(`${html}<div data-bereich="tv"><div style="z-index:1">Dahinter</div></div>`), kasten(BERSERK), 'nach dem Kasten wird nichts gelesen')
  assert.deepEqual(bereicheVon('<section></section>'), [])
  assert.equal(bereicheVon('<section><div data-bereich="abo"><div style="z-index:1"><b>A &amp;lt; B &quot;C&quot; D&#x27;s &lt;E&gt;</b></div></div></section>')[0]!.angaben[0]!.name, 'A &lt; B "C" D\'s <E>', 'Namen ohne HTML-Schreibweise')

  /* Erste Folge heute um 17:00: Um 12:00 steht nur die Terminzeile da, die Wege kommen erst mit der Folge. */
  const heuteErst = titel(900004, { jpYear: 2026, jpEnd: undefined, streams: [weg({ platform: 'crunchyroll', url: cr('HE') }), weg({ url: seite('B0HE'), zugang: 'kauf' })] })
  assert.deepEqual(kastenVon(bestand([heuteErst], [woche('he', 900004, HEUTE, 12)]))(heuteErst).map((x) => x.gruppe), ['abo'], 'gerechnet wird mit der Uhrzeit des Bestands')
}

// ---- DD-44: „Verpasst?“ gegen Panel ----
{
  assert.equal(bezugAufKarte('<b>3</b><span>Folgen 5–7</span><span>von 7 erschienenen</span>'), 7)
  assert.equal(bezugAufKarte('<span>von 12</span>'), 12)
  assert.equal(bezugAufKarte('<b>3 von 12 Folgen verpasst</b>'), undefined, 'nur der sichtbare Bezug zählt')
  assert.equal(bezugAufKarte(''), undefined)

  const blackClover = titel(900011, { jpYear: 2026, jpEnd: undefined, episodes: 13, streams: [weg({ platform: 'crunchyroll', url: cr('BC') })] })
  const zweite = titel(900012, { jpYear: 2026, jpEnd: undefined, episodes: 24, streams: [weg({ platform: 'crunchyroll', url: cr('ZW') })] })
  const komplett = titel(900013, { streams: [weg({ platform: 'crunchyroll', url: cr('KO') })] })
  const film = titel(900014, { format: 'MOVIE', episodes: 1, streams: [weg()] })
  const kuenftig = titel(900015, { jpYear: 2027, jpEnd: undefined, streams: [weg({ platform: 'crunchyroll', url: cr('KU') })] })
  const laufend = (id: number, serie: string) => titel(id, { jpYear: 2026, jpEnd: undefined, streams: [weg({ platform: 'crunchyroll', url: cr(serie) })] })
  const [frueh, spaet] = [laufend(900016, 'FR'), laufend(900017, 'SP')]
  /* Seit Jahren im Stream, neu nur als Disc: Seit 23.12.2026 nennt auch die Karte zwölf (Bereich „Schon im Katalog“). */
  const nurDisc = titel(900018, { streams: [weg({ platform: 'crunchyroll', url: cr('DI') })] })
  const b = bestand([blackClover, zweite, komplett, film, kuenftig, frueh, spaet, nurDisc], [
    woche('fr', 900016, '2026-12-08', 12, { schedule: { firstEpisodeDate: '2026-12-08', time: '09:00', episodeCount: 12 } }), woche('sp', 900017, '2026-12-08', 12),
    release('di', 900018, '2026-12-01', { platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2026-12-01' } }),
    woche('bc', 900011, '2026-11-08', 13), woche('zw', 900012, '2026-12-06', 24), woche('ko', 900013, '2026-09-06', 12),
    release('film', 900014, '2026-12-01', { releaseType: 'movie', schedule: { firstEpisodeDate: '2026-12-01' } }), woche('ku', 900015, '2027-01-10', 12),
  ])
  const kasten = sichtVon(b).antwortVon(blackClover)
  assert.deepEqual(kasten?.art === 'laeuft' && [kasten.raus, kasten.gesamt], [7, 13], 'Fixture: Panel sagt „7 von 13 Folgen erschienen“')
  const r = verpasstGegenPanel(b)
  assert.equal(r.id, 'DD-44')
  assert.deepEqual(r.treffer, [], 'nach PR 7802 zählen Karte und Panel gleich')
  assert.equal(r.geprueft, 6, 'Nenner: Karten mit Zahl; Film und Titel ohne erschienene Folge nicht')
  assert.deepEqual([r.name, r.folge], ['„Verpasst?“ zählt gegen eine andere Zahl als das Panel', 'Favorit sieht einen falschen Rückstand'])
  /* Folge von heute: um 12:00 ist die von 09:00 da, die von 17:00 nicht; Karte und Panel sehen das gleich. */
  assert.deepEqual([frueh, spaet].map((t) => { const a = sichtVon(b).antwortVon(t); return a?.art === 'laeuft' && a.raus }), [3, 2], 'Fixture: 3 und 2 Folgen erschienen')
  const eintrag = { titelId: 900011, bereich: 'mehrmals', folgen: [6, 7], anzahl: 2, film: false, tage: b.events.filter((e) => e.titleId === 900011).slice(5, 7), wo: ['Crunchyroll'], allesGesehen: 7, angefangen: true } as const
  const karte = karteVon(b)({ ...eintrag, folgen: [6, 7], tage: [...eintrag.tage], wo: [...eintrag.wo] }, blackClover)
  assert.ok(karte.includes('>Name 900011<') && karte.includes('>Folgen 6–7 · seit 13.12.<') && karte.includes('>von 7 erschienenen<'), `die echte Karte mit Name, Spanne und Bezug, im laufenden Jahr ohne Jahreszahl: ${karte}`)
  assert.ok(karteVon(b)({ ...eintrag, folgen: [6, 7], tage: [{ ...eintrag.tage[0]!, date: '2025-12-30' }], wo: [...eintrag.wo] }, blackClover).includes('am 30.12.2025<'), 'ein Termin aus dem Vorjahr mit Jahreszahl')

  /* Stand vor PR 7802: Bezug ist die geplante Folgenzahl. */
  const alt = verpasstGegenPanel(b, (e, t) => renderToStaticMarkup(h(VerpasstMarke, { anzahl: e.anzahl ?? 1, gesamt: t.episodes, erschienen: t.episodes! })))
  assert.deepEqual(keys(alt).sort(), ['900011', '900012', '900016', '900017'], 'laufende Staffeln; die komplett erschienene zählt auch alt richtig')
  assert.equal(alt.treffer.find((t) => t.schluessel === '900011')!.text, 'Name 900011 (2026, 13 Fg.): Karte in „Verpasst?“ zählt „von 13“, das Panel nennt 7 Folgen')
  assert.equal(alt.treffer[0]!.ort, `/t/t${keys(alt)[0]}/`)

  /* Nennt das Panel keine Zahl, gibt es nichts zu vergleichen. */
  const ohneZahl = bestand([blackClover], [woche('bc', 900011, '2026-11-08', 13)])
  sichtVon(ohneZahl).antwortVon = () => ({ art: 'fertig' }) as never
  assert.deepEqual([verpasstGegenPanel(ohneZahl).geprueft, verpasstGegenPanel(ohneZahl).treffer.length], [0, 0])
}

// ---- DD-45: derselbe Anbieter mehrfach in einem Bereich ----
{
  const zweimal = titel(900021, { streams: [weg({ dubRanges: teil(1, 6) }), weg({ url: seite('B0ABO2'), dubRanges: teil(7, 12) }), weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' })] })
  const einWeg = titel(900022, { streams: [weg()] })
  const aboUndKauf = titel(900023, { streams: [weg(), weg({ url: seite('B0KAUF'), zugang: 'kauf' })] })
  const nurZwei = titel(900025, { streams: [weg({ dubRanges: teil(1, 6) }), weg({ url: seite('B0ABO2'), dubRanges: teil(7, 12) })] })
  const b = bestand([zweimal, BERSERK, einWeg, aboUndKauf, nurZwei], BERSERK_TERMINE)
  const r = anbieterOderZielMehrfach(b)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-45', 'Derselbe Anbieter steht mehrfach in einem Bereich', 'Besucher vergleicht zwei gleich aussehende Pillen und sieht nicht, was sie unterscheidet'])
  assert.deepEqual(r.treffer, [], 'nach PR 7812 steht je Bereich eine Pille pro Anbieter')
  assert.equal(r.geprueft, 1, 'Nenner: Bereiche mit mindestens zwei Pillen (Prime und Netflix)')

  /* Stand vor PR 7812: jeder Weg ist eine eigene Pille. */
  const echt = kastenVon(b)
  const jeWegEine: KastenSicht = (t) => {
    assert.notEqual(t.id, 900022, 'ein Titel mit einer einzigen Angabe wird nicht gerendert')
    return echt(t).map((x) => ({ ...x, angaben: x.angaben.flatMap((a) => a.optionen.map((o) => ({ ...a, optionen: [o] }))) }))
  }
  const alt = anbieterMehrfach(b, jeWegEine)
  assert.deepEqual(keys(alt), ['900021|abo|primevideo', '900001|kauf|primevideo', '900025|abo|primevideo'], 'Abo und Kauf je für sich; Netflix daneben und ein Anbieter einmal in jedem Bereich nicht')
  assert.match(alt.treffer[1]!.text, /: 2 Pillen desselben Anbieters unter „Kauf \/ Leihe“: „Prime Video“ \(www\.amazon\.de\/gp\/video\/detail\/B0KAUF1\?autoplay=0\) und „Prime Video“ \(www\.amazon\.de\/gp\/video\/detail\/B0KAUF2\?autoplay=0\)$/)
  assert.match(alt.treffer[0]!.text, /unter „Abo“/)
  assert.equal(alt.geprueft, 3)

  const lang = `https://www.example.org/${'x'.repeat(200)}`
  const zweiLinks = { anbieter: 'A', name: 'A', optionen: [{ href: 'http://a.example/1', kalenderknopf: false }, { href: lang, kalenderknopf: false }] }
  assert.match(anbieterMehrfach(bestand([zweimal]), () => [{ gruppe: 'abo', angaben: [zweiLinks, zweiLinks] }]).treffer[0]!.text, /„A“ \(a\.example\/1, www\.example\.org\/x{64}\) und/, 'Links getrennt, ohne Vorsatz, auf 80 Zeichen gekürzt')
  const pille = (name: string, anbieter = name) => ({ anbieter, name, optionen: [{ kalenderknopf: false }] })
  const mit = (...bereiche: Bereich[]) => anbieterOderZielMehrfach(bestand([zweimal]), () => bereiche)
  assert.deepEqual(keys(mit({ gruppe: 'kauf', angaben: [pille('freenet meinVOD', 'freenet'), pille('MagentaTV'), pille('freenet Video', 'freenet')] })), ['900021|kauf|freenet'], 'gleiches Zeichen genügt, auch bei anderem Namen und Abstand')
  assert.match(mit({ gruppe: 'kauf', angaben: [pille('MagentaTV'), pille('MagentaTV')] }).treffer[0]!.text, /„MagentaTV“ \(ohne Link\)/, 'ohne Zeichen zählt der Name')
  assert.deepEqual(keys(mit({ gruppe: 'offen', angaben: [pille('Paramount+'), pille('Paramount+')] }, { gruppe: 'tv', angaben: [pille('A'), pille('A')] })), [], 'nur Abo und Kauf / Leihe')

  /* DRAMAtical Murder bis 23.12.2026: Termin im Abo, zwei Kanäle unter „Weitere Anbieter“, alle auf derselben Prime-Seite. */
  const gti = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.fff5a93d-9b0c-4d3f-9d20-f5f3eda5fd30'
  const knopf = (href?: string) => ({ anbieter: 'primevideo', name: 'Prime Video', optionen: [{ href, kalenderknopf: false }] })
  const dreimal = mit({ gruppe: 'abo', angaben: [knopf(gti)] }, { gruppe: 'offen', angaben: [knopf(gti), knopf(gti)] })
  assert.deepEqual(keys(dreimal), [`900021|ziel|primevideo|${gti}`])
  assert.match(dreimal.treffer[0]!.text, /: 3 Knöpfe von „Prime Video“ führen zur selben Seite \(watch\.amazon\.de\/detail\?gti=/)
  assert.deepEqual(keys(mit({ gruppe: 'abo', angaben: [knopf(gti)] }, { gruppe: 'kauf', angaben: [{ ...knopf(gti), anbieter: 'Amazon Video' }, knopf()] }, { gruppe: 'offen', angaben: [knopf()] })), [], 'anderer Anbieter auf derselben Seite und Knöpfe ohne Link zählen nicht')
  assert.deepEqual(keys(mit({ gruppe: 'offen', angaben: [knopf('https://www.themoviedb.org/tv/67667/watch'), knopf('https://www.themoviedb.org/tv/67667/watch')] })), [], 'die TMDB-Übersicht ist keine Seite des Anbieters')
  const kanaele = titel(900026, { dubConfidence: 'high', watchLinks: ['Aniverse', 'Crunchyroll'].map((k) => bezug(`Amazon Prime (${k})`, gti, { zugang: 'abo', dubRanges: undefined })) })
  const dmmd = bestand([kanaele], [release('dm', 900026, '2026-12-21', { kanal: 'Aniverse', sprache: 'offen' })])
  assert.deepEqual(kastenVon(dmmd)(kanaele).flatMap((x) => x.angaben.map((a) => a.optionen.length)), [1], 'die echte Oberfläche: ein Anbieter, ein Knopf')
  assert.deepEqual(keys(anbieterOderZielMehrfach(dmmd)), [])

  /* Die Auswahl zählt jede Quelle einer Angabe. */
  const zaehle = (extra: Partial<Title>, releases: Release[] = []) => hoechstensAngaben(bestand([], releases), titel(900024, extra))
  assert.equal(zaehle({}), 0)
  assert.equal(zaehle({ streams: undefined }), 0, 'Titel ohne Feld `streams`')
  assert.equal(zaehle({ streams: [weg()], watchLinks: [bezug('X', 'https://x/'), bezug('Z', 'https://z/'), bezug('Y', 'https://y/', { kind: 'buy' })], ausgabenOhneDe: [{ platform: 'primevideo', url: seite('B0OMU') }] as Title['ausgabenOhneDe'] }), 4, 'Weg, Bezugsweg, Ausgabe ohne Deutsch; ein Kaufartikel steht im Disc-Reiter')
  assert.equal(zaehle({}, [release('a', 900024, '2026-12-24'), release('a-2', 900024, '2026-12-31'), release('d', 900024, '2026-12-24', { platform: 'disc', releaseType: 'disc' })]), 2, 'Termine ja, Disc nein')
}

// ---- DD-46: Kalenderknopf an einem Weg ohne künftigen Termin ----
{
  /* Der Kanal-Termin zeigt auf die Seite des Kauf-Wegs und steht als eigene Zeile im Abo: Der Knopf gehört zur Zeile, nicht zum Kauf-Weg. */
  const kaufSeite = titel(900031, { jpYear: 2026, jpEnd: undefined, streams: [weg({ url: seite('B0KS'), zugang: 'kauf' })] })
  /* Wochenserie im Kanal, daneben der Prime-Weg ohne Kanal. */
  const kanalNeben = titel(900032, { jpYear: 2026, jpEnd: undefined, streams: [weg({ url: seite('B0KAN'), kanal: 'Aniverse' }), weg({ url: seite('B0OHNE') })] })
  const frei = titel(900033, { jpYear: 2026, jpEnd: undefined, streams: [weg({ platform: 'youtube', url: 'https://www.youtube.com/playlist?list=1', zugang: 'kostenlos' })] })
  const offen = titel(900034, { jpYear: 2026, jpEnd: undefined, streams: [weg({ platform: 'crunchyroll', url: cr('OFFEN'), dub: undefined })] })
  const nurTermin = titel(900035, { jpYear: 2026, jpEnd: undefined, streams: [weg({ url: seite('B0ALT') })] })
  const vorbei = titel(900036, { streams: [weg()] })
  const prime = { platform: 'primevideo' as const }
  const b = bestand([BERSERK, kaufSeite, kanalNeben, frei, offen, nurTermin, vorbei], [
    ...BERSERK_TERMINE,
    woche('ks', 900031, '2026-12-06', 12, { ...prime, kanal: 'Aniverse', platformUrl: seite('B0KS') }), woche('kan', 900032, '2026-12-06', 12, { ...prime, kanal: 'Aniverse' }),
    woche('kan-2', 900032, '2027-03-01', 12, { ...prime, kanal: 'Aniverse' }), woche('frei', 900033, '2026-12-06', 12, { platform: 'youtube' }), woche('offen', 900034, '2026-12-06', 12),
    woche('netflix', 900035, '2026-12-06', 12, { platform: 'netflix' }), release('vorbei', 900036, '2026-12-01'),
  ])
  const r = kalenderknopfOhneTermin(b)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-46', 'Kalenderknopf an einem Weg ohne künftigen Termin', 'Besucher trägt sich einen Termin ein, an dem dort nichts erscheint'])
  assert.deepEqual(r.treffer, [], 'nach PR 7812 steht der Knopf nur, wo etwas aussteht')
  assert.deepEqual(kastenVon(b)(kaufSeite).map((x) => [x.gruppe, x.angaben.flatMap((a) => a.optionen)]), [['abo', [{ href: `${seite('B0KS')}?autoplay=0`, kalenderknopf: true }]], ['kauf', [{ href: `${seite('B0KS')}?autoplay=0`, kalenderknopf: false }]]], 'Fixture: Terminzeile im Abo, Kauf-Weg daneben, gleiche Adresse')
  assert.equal(r.geprueft, 4, 'Nenner: Knöpfe an einem Weg (Berserk Teil 2, Kanal, kostenlos, Sprache offen); die Terminzeilen von Netflix und Aniverse haben keinen Weg')

  /* Stand vor PR 7812: Jede Pille des Anbieters bekam den Knopf. */
  const echt = kastenVon(b)
  const ueberall: KastenSicht = (t) => {
    assert.notEqual(t.id, 900036, 'ohne ausstehenden Termin wird nicht gerendert')
    return echt(t).map((x) => ({ ...x, angaben: x.angaben.map((a) => ({ ...a, optionen: a.optionen.map((o) => ({ ...o, kalenderknopf: true })) })) }))
  }
  const alt = kalenderknopfOhneTermin(b, ueberall)
  assert.deepEqual(keys(alt), [`900001|kauf|${seite('B0KAUF1')}`, `900001|kauf|${seite('B0KAUF2')}`, `900031|kauf|${seite('B0KS')}`, `900032|abo|${seite('B0OHNE')}`, `900035|abo|${seite('B0ALT')}`], 'beide Kauf-Wege von Berserk, der Kauf-Weg neben der Terminzeile, der Weg ohne Kanal neben dem Kanal, der Prime-Weg neben dem Netflix-Termin')
  assert.match(alt.treffer[0]!.text, /: Kalenderknopf an Prime Video \(www\.amazon\.de\/gp\/video\/detail\/B0KAUF1\?autoplay=0\), dort steht nichts aus; nächster Termin des Titels: 2026-12-24 \(berserk-2\)$/)
  assert.match(alt.treffer[3]!.text, /: 2026-12-27 \(kan\), 2027-03-01 \(kan-2\)$/, 'je Termin der nächste ausstehende Tag, nicht der Start der Serie')
  assert.equal(alt.treffer[0]!.ort, '/t/t900001/')

  /* Ein Disc-Termin ist kein Termin eines Wegs. */
  const disc = bestand([vorbei], [release('disc', 900036, '2027-02-01', { platform: 'disc', releaseType: 'disc' })])
  assert.equal(kalenderknopfOhneTermin(disc, () => assert.fail('nicht gerendert')).geprueft, 0)
}

// ---- DD-47: „gesehen bis“ ----
{
  assert.equal(hoechstwertImFeld('<input type="number" min="0" max="24" value=""/>'), 24)
  assert.equal(hoechstwertImFeld('<input type="checkbox"/>'), 'ganz')
  assert.equal(hoechstwertImFeld(''), undefined)

  const crWeg = (serie: string, extra: Partial<StreamLink> = {}) => weg({ platform: 'crunchyroll', url: cr(serie), ...extra })
  const bright = titel(900041, { format: 'MOVIE', episodes: 1, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/2' })] })
  const fertig = titel(900042, { streams: [crWeg('FE')] })
  /* Trinity Seven: Folgen 2–12 auf Deutsch, elf an der Zahl, die höchste ist die zwölfte. */
  const teilweise = titel(900043, { streams: [crWeg('TE', { dubRanges: teil(2, 12) })] })
  const laufend = titel(900044, { jpYear: 2026, jpEnd: undefined, episodes: 13, streams: [crWeg('LA')] })
  const kuenftig = titel(900045, { jpYear: 2027, jpEnd: undefined, streams: [crWeg('KU')] })
  const ohneTon = titel(900046, { streams: [crWeg('OT', { dub: undefined })], jpEnd: undefined, jpYear: 2026 })
  const titles = [bright, fertig, teilweise, laufend, kuenftig, ohneTon]
  const releases = [woche('la', 900044, '2026-11-08', 13), woche('ku', 900045, '2027-01-10', 12)]
  const b = bestand(titles, releases)
  const r = gesehenBisFalsch(b)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-47', '„Gesehen bis“ fehlt oder endet bei der falschen Folge', 'Favorit kann seinen Stand nicht oder nur falsch eintragen'])
  assert.deepEqual(r.treffer, [], 'nach PR 7804 hat jeder verfügbare Titel ein Feld bis zur richtigen Folge')
  assert.equal(r.geprueft, 4, 'Nenner: verfügbare Titel; künftiger Start und Weg ohne deutschen Ton nicht')

  /* Stand vor PR 7804: Das Feld kennt nur den Kalender. */
  const data = { events: b.events, releasesByTitle: new Map() } as never
  const alt = gesehenBisFalsch(b, (t) => renderToStaticMarkup(h(Fortschritt, { data, title: t, antwort: undefined })))
  assert.deepEqual(keys(alt), ['900041|fehlt', '900042|fehlt', '900043|fehlt'], 'Film, fertige und teilweise deutsche Serie ohne Termin; die laufende Serie steht im Kalender')
  assert.equal(alt.treffer[0]!.text, 'Name 900041 (2015, 1 Fg.): auf Deutsch verfügbar, aber als Favorit ohne „gesehen bis“')
  assert.equal(alt.treffer[0]!.ort, '/t/t900041/')
  assert.equal(alt.geprueft, 4)

  /* Das Feld endet bei der falschen Folge (erste Fassung von PR 7804: Zahl der Termine statt der Folgennummer). */
  const bis = (n: number) => `<input type="number" max="${n}"/>`
  const mit = (t: Title, n: number, plan: Release[] = []) => gesehenBisFalsch(bestand([t], plan), () => bis(n)).treffer.map((x) => x.text.split('Fg.)')[1])
  assert.deepEqual(mit(teilweise, 11), [': „gesehen bis“ endet bei 11, auf Deutsch gibt es Folge 12'], 'Anzahl statt Nummer')
  assert.deepEqual(mit(teilweise, 12), [])
  assert.deepEqual(mit(teilweise, 13), [': „gesehen bis“ geht bis 13, der Titel hat 12 Folgen'])
  assert.deepEqual(mit(laufend, 6, releases), [': „gesehen bis“ endet bei 6, auf Deutsch gibt es Folge 7'], 'auch der Kalender kennt die höchste Folge')
  assert.deepEqual(keys(gesehenBisFalsch(bestand([teilweise]), () => bis(11))), ['900043|unter'])
  assert.deepEqual(keys(gesehenBisFalsch(bestand([teilweise]), () => bis(13))), ['900043|ueber'])
  /* Folge 3 kommt heute: um 12:00 ist die von 09:00 da, die von 17:00 nicht. */
  const heuteUm = (time: string) => [woche('he', 900044, '2026-12-08', 13, { schedule: { firstEpisodeDate: '2026-12-08', time, episodeCount: 13 } })]
  assert.deepEqual([mit(laufend, 2, heuteUm('09:00')).length, mit(laufend, 2, heuteUm('17:00')).length], [1, 0], 'die Uhrzeit des Bestands entscheidet')
  const zuWeit = titel(900047, { streams: [crWeg('UE', { dubRanges: teil(1, 14) })] })
  assert.deepEqual([mit(zuWeit, 12), mit(zuWeit, 11)], [[], [': „gesehen bis“ endet bei 11, auf Deutsch gibt es Folge 12']], 'Bereiche über die Gesamtzahl hinaus zählen nur bis zu ihr')
  const ohneZahl = titel(900048, { episodes: undefined, streams: [crWeg('OZ', { dubRanges: teil(1, 100) })] })
  assert.deepEqual([mit(ohneZahl, 99).length, mit(ohneZahl, 100).length, mit(ohneZahl, 101).length], [1, 0, 0], 'ohne Gesamtzahl gibt es kein „zu weit“')
  assert.deepEqual(gesehenBisFalsch(bestand([teilweise]), () => '<input type="checkbox"/>').treffer, [], 'ein Häkchen steht für das ganze Werk')

  /* Shin-chan: Prime verkauft ihn auf Deutsch, der Kasten nennt keine Folgenzahl. Dann entscheidet die sichtbare Pille. */
  const shinChan = titel(900049, { episodes: undefined, streams: [weg({ url: seite('B0OT'), dub: undefined }), weg({ url: seite('B0SHIN'), zugang: 'kauf' })] })
  const ohneFeld = (t: Title, antwort: unknown, plan: Release[] = []) => {
    const c = bestand([t], plan)
    if (antwort) sichtVon(c).antwortVon = () => antwort as never
    return keys(gesehenBisFalsch(c, () => '', antwort ? undefined : kastenVon(c)))
  }
  assert.deepEqual(ohneFeld(shinChan, undefined), ['900049|fehlt'])
  const nurOhneTon: KastenSicht = () => [{ gruppe: 'abo', angaben: [{ anbieter: 'primevideo', name: 'Prime Video', optionen: [{ href: `${seite('B0OT')}?autoplay=0`, kalenderknopf: false }] }] }]
  assert.deepEqual(keys(gesehenBisFalsch(bestand([shinChan]), () => '', nurOhneTon)), [], 'eine Pille ohne deutschen Ton zählt nicht')
  assert.deepEqual(ohneFeld(titel(900051), { art: 'fertig', gesamt: 12 }), ['900051|fehlt'], 'der Kasten nennt zwölf Folgen, ohne Weg (nur auf Disc)')
  assert.deepEqual(ohneFeld(kuenftig, undefined, releases), [], 'vor der ersten Folge zeigt der Kasten den Weg nicht')
  const nurDisc = titel(900050, { format: 'MOVIE', episodes: 1 })
  assert.deepEqual(ohneFeld(nurDisc, { art: 'film', hatSynchro: true }), ['900050|fehlt'], 'deutscher Film ohne Weg')
  assert.deepEqual(ohneFeld(nurDisc, { art: 'film', hatSynchro: false }), [])
  assert.deepEqual(ohneFeld(nurDisc, { art: 'ohne', hatSynchro: true }), [], 'nur ein Film trägt die Angabe')
  assert.deepEqual(keys(gesehenBisFalsch(bestand([ohneTon]), () => '', () => assert.fail('ohne deutschen Weg wird nicht gerendert'))), [])
}

// ---- Liste: die Regeln laufen im täglichen Lauf ----
assert.deepEqual(regelnSeite(bestand([])).map((r) => r.id).slice(17), ['DD-44', 'DD-45', 'DD-46', 'DD-47', 'DD-48', 'DD-49', 'DD-50', 'DD-57', 'DD-51', 'DD-55', 'DD-58', 'DD-64', 'DD-59', 'DD-52', 'DD-53', 'DD-56', 'DD-60', 'DD-61', 'DD-63', 'DD-65', 'DD-66'])

console.log('ok daten-detektiv-regeln-meldungen')
