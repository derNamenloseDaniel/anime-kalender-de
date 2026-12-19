/**
 * Zusicherung: Eine TMDB-Liste nur mit „Folge N“-Platzhaltern überschreibt die aniSearch-Folgenliste nicht
 * (Yuna & Stitch 5027, 03.12.2026: 8 Sendungen ohne Folgennummer); eine TMDB-Liste mit echten Titeln führt weiter.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tmdb-folgen-liste.ts`
 */
import { folgenListen } from './bau/08-news-tv.ts'
import { releasesAusTvProgramm, sendungNeuZuordnen, staffelReihe, type WikiListen } from './lib/tv-termine.ts'
import { tmdbFolgenListen, wikiMitTmdbAnhang } from './lib/tmdb-folgen-liste.ts'
import { staffelListenAusAnhang, sendungenHalten, staffelZieleOhneBeleg } from './lib/staffel-listen.ts'
import type { Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const roh = {
  '1': { tmdbId: 11, folgen: [{ s: 1, e: 1, titel: 'Folge 1' }, { s: 1, e: 2, titel: 'Episode 2' }] },
  '2': { tmdbId: 22, folgen: [{ s: 1, e: 1, titel: 'Anfang' }, { s: 1, e: 2, titel: 'Folge 2' }, { s: 1, e: 3, titel: 'Ende' }] },
}
const liste = tmdbFolgenListen(roh)
pruefe('Platzhalterliste (2 Glieder, 0 echte Titel) fehlt ganz', liste['1'] === undefined, liste['1'])
pruefe('echte Liste bleibt, Platzhalter-Glied fällt heraus, Zählung bleibt (Anfang 1, Ende 3)', liste['2']?.folgen.map((f) => `${f.nr}:${f.dt}`).join() === '1:Anfang,3:Ende', liste['2'])

// Wikipedia-Liste kürzer als TMDB: TMDB-Folgen darüber werden angehängt (Super Wings, My Hero Academia), sonst nicht.
const wf = (titel: string[], ab = 1) => ({ seite: 'Test (Anime)/Episodenliste', folgen: titel.map((dt, i) => ({ nr: ab + i, dt })) })
const tm = (titel: string[]) => ({ tmdbId: 7, folgen: titel.map((t, i) => ({ s: 1, e: i + 1, titel: t })) })
const rohAn = {
  kurz: tm(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier', 'Folge 5', 'Zeta sechs']),
  gleich: tm(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  halb: tm(['Alpha eins', 'Alpha eins zweiter Teil', 'Beta zwei', 'Beta zwei zweiter Teil', 'Gamma drei', 'Gamma drei zweiter Teil', 'Delta vier', 'Delta vier zweiter Teil']),
  versetzt: tm(['Vorlauf a', 'Vorlauf b', 'Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier']),
  franchise: tm(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier', 'Epsilon fünf', 'Zeta sechs']),
}
const tmdbAn = tmdbFolgenListen(rohAn)
const wikiAn = {
  kurz: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  gleich: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  halb: wf(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier']),
  versetzt: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  franchise: wf(['Gamma drei', 'Delta vier', 'Epsilon fünf'], 3),
}
const mitAn = wikiMitTmdbAnhang(wikiAn, tmdbAn)
const nrDt = (id: keyof typeof wikiAn) => mitAn[id]!.folgen.map((f) => `${f.nr}:${f.dt}`).join()
pruefe('Anhang: kürzere Wikipedia-Liste behält ihre Folgen und bekommt die TMDB-Folgen darüber, Platzhalter „Folge 5“ fehlt (Nr. 4 und 6)', nrDt('kurz') === '1:Alpha eins,2:Beta zwei,3:Gamma drei,4:Delta vier,6:Zeta sechs', nrDt('kurz'))
pruefe('Anhang: vermerkt erste angehängte Nummer und TMDB-Seite', mitAn.kurz?.anhang?.ab === 4 && mitAn.kurz.anhang.url === 'https://www.themoviedb.org/tv/7', mitAn.kurz?.anhang)
pruefe('Anhang: seite der Wikipedia-Liste bleibt', mitAn.kurz?.seite === 'Test (Anime)/Episodenliste', mitAn.kurz?.seite)
pruefe('Anhang: gleich lange Liste bleibt ohne Anhang (gleiche Zeiger, kein anhang)', mitAn.gleich === wikiAn.gleich && mitAn.gleich?.anhang === undefined)
pruefe('Anhang: TMDB zählt Halbfolgen (Bereich bis 4 trifft 2 von 4): kein Anhang', mitAn.halb === wikiAn.halb, nrDt('halb'))
pruefe('Anhang: TMDB zählt um zwei versetzt (Bereich bis 3 trifft 2 von 3): kein Anhang', mitAn.versetzt === wikiAn.versetzt, nrDt('versetzt'))
pruefe('Anhang: Wikipedia zählt franchiseweit (beginnt nicht bei 1): kein Anhang', mitAn.franchise === wikiAn.franchise, nrDt('franchise'))
pruefe('Anhang: Kennung ohne TMDB-Liste bleibt unverändert', wikiMitTmdbAnhang({ x: wikiAn.kurz }, {}).x === wikiAn.kurz)

// Aufteilen auf die Staffel-Kennungen (Super Wings): Liste unter Staffel 1 zählt franchiseweit, jede Kennung bekommt ihren Ausschnitt ab Folge 1.
const staffeln = (groessen: number[]) => ({ tmdbId: 9, folgen: groessen.flatMap((n, s) => Array.from({ length: n }, (_, e) => ({ s: s + 1, e: e + 1, titel: `S${s + 1}E${e + 1}` }))) })
const staffelTitel = (franchise: number, ...folgen: number[]) =>
  new Map<number, Title>(folgen.map((episodes, i) => [franchise + i, { id: franchise + i, franchiseId: franchise, format: 'TV', episodes, jpYear: 2014 + i } as Title]))
const liste3 = (...anzahl: number[]) => anzahl.flatMap((n, s) => Array.from({ length: n }, (_, e) => ({ nr: 0, dt: `S${s + 1}E${e + 1}` }))).map((f, i) => ({ ...f, nr: i + 1 }))
const teilen = (id: number, titelListe: Map<number, Title>, groessen: number[], wiki: ReturnType<typeof liste3>, ab: number) =>
  staffelListenAusAnhang({ [id]: { seite: 'Test (Anime)/Episodenliste', folgen: wiki, anhang: { ab, url: 'https://www.themoviedb.org/tv/9' } } }, titelListe, { [id]: staffeln(groessen) })
const nrDtListe = (l: WikiListen[string] | undefined) => l?.folgen.map((f) => `${f.nr}:${f.dt}`).join()
// staffelReihe: TV-Staffeln der eigenen Reihe nach Jahr, ohne Film und ohne fremde Reihe.
const gemischt = staffelTitel(100, 3, 2, 2)
gemischt.set(105, { id: 105, franchiseId: 100, format: 'MOVIE', episodes: 1, jpYear: 2015 } as Title)
gemischt.set(900, { id: 900, franchiseId: 900, format: 'TV', episodes: 12, jpYear: 2013 } as Title)
pruefe('staffelReihe: Reihe 100 = Staffeln 100, 101, 102 nach Jahr, ohne Film 105 und fremde Reihe 900', staffelReihe(gemischt.get(101)!, gemischt).map((t) => t.id).join() === '100,101,102', staffelReihe(gemischt.get(101)!, gemischt).map((t) => t.id))
pruefe('staffelReihe: fremde Reihe 900 allein', staffelReihe(gemischt.get(900)!, gemischt).map((t) => t.id).join() === '900')
// Reihe 100: Staffeln 3 + 2 + 2 Folgen, Liste 1 bis 9 (Wikipedia 1 bis 5, TMDB ab 6); Nr. 8 und 9 gehören keiner Kennung.
const geteilt = teilen(100, staffelTitel(100, 3, 2, 2), [3, 2, 2, 5], liste3(3, 2, 2, 2), 6)
pruefe('Aufteilen: Staffel 1 behält Nr. 1 bis 3, Wikipedia-Seite, kein Anhang', nrDtListe(geteilt['100']) === '1:S1E1,2:S1E2,3:S1E3' && geteilt['100']?.seite === 'Test (Anime)/Episodenliste' && geteilt['100'].anhang === undefined, geteilt['100'])
pruefe('Aufteilen: Staffel 2 (Nr. 4, 5 der Liste) zählt ab 1, Wikipedia-Seite', nrDtListe(geteilt['101']) === '1:S2E1,2:S2E2' && geteilt['101']?.seite === 'Test (Anime)/Episodenliste' && geteilt['101'].url === undefined, geteilt['101'])
pruefe('Aufteilen: Staffel 3 (Nr. 6, 7, nur TMDB) zählt ab 1, Seite TMDB mit Adresse', nrDtListe(geteilt['102']) === '1:S3E1,2:S3E2' && geteilt['102']?.seite === 'TMDB' && geteilt['102'].url === 'https://www.themoviedb.org/tv/9', geteilt['102'])
pruefe('Aufteilen: Nr. 8 und 9 ohne Kennung entfallen, keine vierte Liste', geteilt['103'] === undefined && Object.keys(geteilt).join() === '100,101,102', Object.keys(geteilt))
// Zweite Reihe 200: Staffeln 3 + 3, Wikipedia 1 bis 4, TMDB ab 5: Staffel 2 enthält den Übergang (Wikipedia Folge 1, TMDB Folge 2 und 3).
const grenzfall = teilen(200, staffelTitel(200, 3, 3), [3, 3], liste3(4, 2), 5)
pruefe('Aufteilen (Übergang): Staffel 2 nennt Wikipedia-Seite und den Anhang ab Folge 2', nrDtListe(grenzfall['201']) === '1:S1E4,2:S2E1,3:S2E2' && grenzfall['201']?.anhang?.ab === 2 && grenzfall['201'].seite === 'Test (Anime)/Episodenliste', grenzfall['201'])
const eigeneListe = { seite: 'RTL+', url: 'https://plus.rtl.de/x', folgen: [{ nr: 1, dt: 'Eigen' }] }
const mitEigener = staffelListenAusAnhang({ 100: { seite: 'Test (Anime)/Episodenliste', folgen: liste3(3, 2, 2, 2), anhang: { ab: 6, url: 'https://www.themoviedb.org/tv/9' } }, 101: eigeneListe }, staffelTitel(100, 3, 2, 2), { 100: staffeln([3, 2, 2, 5]) })
pruefe('Aufteilen: eine Staffel mit eigener Liste behält sie', mitEigener['101'] === eigeneListe, mitEigener['101'])
const ohneAnhang = { 100: { seite: 'Test (Anime)/Episodenliste', folgen: liste3(3, 2, 2) } }
pruefe('Aufteilen: Liste ohne Anhang bleibt unverändert (gleicher Zeiger)', staffelListenAusAnhang(ohneAnhang, staffelTitel(100, 3, 2, 2), { 100: staffeln([3, 2, 2]) }) [100] === ohneAnhang[100])
const falscheGroessen = teilen(100, staffelTitel(100, 3, 2, 2), [3, 3, 1, 5], liste3(3, 2, 2, 2), 6)
pruefe('Aufteilen: TMDB-Staffelgrößen (3, 3, 1) passen nicht zu den Kennungen (3, 2, 2): keine Aufteilung', falscheGroessen['100']?.folgen.length === 9 && falscheGroessen['101'] === undefined, Object.keys(falscheGroessen))
const zweite = teilen(101, staffelTitel(100, 3, 2, 2), [3, 2, 2, 5], liste3(3, 2, 2, 2), 6)
pruefe('Aufteilen: Liste unter der zweiten Staffel (nicht der ersten der Reihe): keine Aufteilung', zweite['101']?.folgen.length === 9 && zweite['102'] === undefined, Object.keys(zweite))
const einzelne = teilen(300, staffelTitel(300, 9), [9, 5], liste3(9, 2), 10)
pruefe('Aufteilen: Reihe mit nur einer Staffel: keine Aufteilung', einzelne['300']?.folgen.length === 11 && einzelne['301'] === undefined, Object.keys(einzelne))

const folge = (nr: number, de: string) => ({ nr, de })
const dateien: Record<string, unknown> = {
  'data/anisearch.json': { '1': { anisearchId: 101 }, '2': { anisearchId: 102 } },
  'data/anisearch-folgen.json': {
    '101': { folgen: [folge(1, 'Eins'), folge(2, 'Zwei')] },
    '102': { folgen: [folge(1, 'Alt A'), folge(2, 'Alt B')] },
  },
  'data/tmdb-folgen.json': roh,
}
const lies = ((pfad: string, rueck: unknown) => {
  if (pfad in dateien) return dateien[pfad]
  if (['data/rtlplus-folgen.json', 'data/wikipedia-folgen.json', 'data/anisearch-mal-verworfen.json', 'data/adn-catalog.json'].includes(pfad)) return rueck
  throw new Error(`unerwarteter Pfad ${pfad}`)
}) as never
const kennungen = () => new Map<number, number>([[1, 101], [2, 102]])
const titles = new Map<number, Title>([1, 2].map((id) => [id, { id } as Title]))
const bau = folgenListen(titles, { lies, kennungen })
pruefe('Bau: Platzhalter-TMDB lässt aniSearch führen (Titel 1)', bau['1']?.seite === 'aniSearch' && bau['1'].folgen.length === 2, bau['1'])
pruefe('Bau: echte TMDB-Liste überschreibt aniSearch weiter (Titel 2)', bau['2']?.seite === 'TMDB' && bau['2'].folgen.length === 2, bau['2'])

// Bau und Termin: Wikipedia-Liste (3 Folgen) gegen TMDB-Liste (6, Platzhalter an Stelle 5) und gleich lange Liste.
const wikiDatei = { titel: { '3': wikiAn.kurz, '4': wikiAn.gleich } }
const rohDatei = { '3': rohAn.kurz, '4': rohAn.gleich }
const bauAn = folgenListen(new Map<number, Title>([3, 4].map((id) => [id, { id } as Title])), {
  lies: ((pfad: string, rueck: unknown) => (pfad === 'data/wikipedia-folgen.json' ? wikiDatei : pfad === 'data/tmdb-folgen.json' ? rohDatei : ['data/rtlplus-folgen.json', 'data/anisearch-mal-verworfen.json', 'data/adn-catalog.json'].includes(pfad) ? rueck : dateien[pfad] ?? rueck)) as never,
  kennungen: () => new Map<number, number>(),
})
pruefe('Bau: Wikipedia (3) mit TMDB-Anhang (4, 6), Platzhalter fehlt (Titel 3)', bauAn['3']?.folgen.map((f) => f.nr).join() === '1,2,3,4,6' && bauAn['3'].seite === 'Test (Anime)/Episodenliste', bauAn['3'])
pruefe('Bau: gleich lange Wikipedia- und TMDB-Liste (Titel 4) bleibt Wikipedia, ohne Anhang', bauAn['4']?.anhang === undefined && bauAn['4']?.folgen.length === 3, bauAn['4'])
const sendung = (titleId: number, folge: string, tag: string) => ({ titleId, titel: `Reihe ${titleId}`, folge, sender: 'KiKA', start: `2026-09-${tag}T06:10:00+02:00`, ende: `2026-09-${tag}T06:30:00+02:00`, gesehenAm: '2026-09-01' })
const termine = releasesAusTvProgramm(
  [sendung(3, 'Gamma drei', '20'), sendung(3, 'Delta vier', '21'), sendung(3, 'Zeta sechs', '22')],
  new Map<number, Title>([[3, { id: 3, episodes: 20 } as Title]]),
  [],
  bauAn,
)
pruefe('Termin: Sendungen aus Wikipedia (Gamma drei) und Anhang (Delta vier, Zeta sechs) bekommen Folge 3, 4, 6', Object.keys(termine[0]?.schedule?.observed ?? {}).join() === '3,4,6', termine[0]?.schedule)
pruefe('Termin: Herkunft und Quellen nennen Wikipedia und den TMDB-Anhang', !!termine[0]?.herkunft?.includes('ab Folge 4 aus TMDB') && !!termine[0].sources?.includes('https://www.themoviedb.org/tv/7'), [termine[0]?.herkunft, termine[0]?.sources])
const nurKopf = releasesAusTvProgramm([sendung(3, 'Beta zwei', '20'), sendung(3, 'Gamma drei', '21')], new Map<number, Title>([[3, { id: 3, episodes: 20 } as Title]]), [], bauAn)
pruefe('Termin: Sendungen nur aus der Wikipedia-Liste nennen keinen TMDB-Anhang als Quelle', !nurKopf[0]?.herkunft?.includes('TMDB') && !nurKopf[0]?.sources?.some((q) => q.includes('themoviedb')), [nurKopf[0]?.herkunft, nurKopf[0]?.sources])
const grenze = releasesAusTvProgramm([sendung(3, 'Gamma drei', '20'), sendung(3, 'Delta vier', '21')], new Map<number, Title>([[3, { id: 3, episodes: 20 } as Title]]), [], bauAn)
pruefe('Termin: schon die erste Anhang-Folge (Nr. 4 = anhang.ab) nennt TMDB als Quelle', !!grenze[0]?.herkunft?.includes('ab Folge 4 aus TMDB') && !!grenze[0].sources?.some((q) => q.includes('themoviedb')), [grenze[0]?.herkunft, grenze[0]?.sources])

// Bau und Termin über die Staffel-Kennungen (Super Wings): drei Kennungen 5, 6, 7 einer Reihe (3 + 2 + 2 Folgen), Liste 1 bis 5 aus der Wikipedia, 6 bis 12 aus TMDB.
const namen = ['Sonnenaufgang im Hafen', 'Der rote Ballon', 'Mondschein Expreß', 'Wolken über Wien', 'Die stille Bucht', 'Gartenfest der Eulen', 'Tauchgang am Riff', 'Zirkus im Schnee', 'Brücke aus Glas', 'Das kleine Orchester', 'Vulkan Picknick', 'Pinguin Parade']
const reiheTitel = new Map<number, Title>([[5, 3], [6, 2], [7, 2]].map(([id, n], i) => [id!, { id, franchiseId: 5, format: 'TV', episodes: n, jpYear: 2014 + i } as Title]))
const stDatei = {
  'data/wikipedia-folgen.json': { titel: { '5': { seite: 'Reihe (Anime)/Episodenliste', folgen: namen.slice(0, 5).map((dt, i) => ({ nr: i + 1, dt })) } } },
  'data/tmdb-folgen.json': { '5': { tmdbId: 55, folgen: [3, 2, 2, 5].flatMap((n, s) => Array.from({ length: n }, (_, e) => ({ s: s + 1, e: e + 1 }))).map((f, i) => ({ ...f, titel: namen[i] })) } },
}
const bauSt = folgenListen(reiheTitel, {
  lies: ((pfad: string, rueck: unknown) => (pfad in stDatei ? stDatei[pfad as keyof typeof stDatei] : ['data/rtlplus-folgen.json', 'data/anisearch-mal-verworfen.json', 'data/adn-catalog.json', 'data/anisearch-folgen.json'].includes(pfad) ? rueck : dateien[pfad] ?? rueck)) as never,
  kennungen: () => new Map<number, number>(),
})
pruefe('Bau: Staffel 1 (5) führt nur Nr. 1 bis 3, Staffel 2 (6) Nr. 1, 2 der Wikipedia, Staffel 3 (7) Nr. 1, 2 aus TMDB', [5, 6, 7].map((id) => bauSt[String(id)]?.folgen.map((f) => f.nr).join('/')).join(' ') === '1/2/3 1/2 1/2' && bauSt['7']?.seite === 'TMDB', bauSt)
const stSendung = (folge: string, tag: string) => sendung(5, folge, tag)
const stTermine = releasesAusTvProgramm(
  [stSendung('Der rote Ballon', '20'), stSendung('Die stille Bucht', '21'), stSendung('Wolken über Wien', '22'), stSendung('Tauchgang am Riff', '23'), stSendung('Gartenfest der Eulen', '24')],
  reiheTitel,
  [],
  bauSt,
)
const jeTitel = (id: number) => stTermine.find((r) => r.titleId === id)
pruefe('Termin: Sendungen ordnen sich der Staffel ihres Folgentitels zu, Nummern zählen je Staffel (5: 2; 6: 1, 2; 7: 1, 2)', [5, 6, 7].map((id) => Object.keys(jeTitel(id)?.schedule?.observed ?? {}).join('/')).join(' ') === '2 1/2 1/2' && stTermine.length === 3, stTermine.map((r) => [r.titleId, r.schedule?.observed]))
pruefe('Termin: Staffel 2 nennt die Wikipedia, Staffel 3 TMDB als Quelle der Nummern', !!jeTitel(6)?.herkunft?.includes('Wikipedia') && !!jeTitel(7)?.herkunft?.includes('TMDB') && !!jeTitel(7)?.sources?.some((q) => q.includes('themoviedb')), [jeTitel(6)?.herkunft, jeTitel(7)?.herkunft])
const ohneKennung = releasesAusTvProgramm([stSendung('Zirkus im Schnee', '20'), stSendung('Der rote Ballon', '21')], reiheTitel, [], bauSt)
pruefe('Termin: Folgentitel hinter der letzten Kennung (Nr. 8) bekommt keine Staffel und keine Nummer; Staffel 1 behält Nr. 2', ohneKennung.length === 1 && ohneKennung[0]?.titleId === 5 && !Object.keys(ohneKennung[0].schedule.observed ?? {}).includes('8'), ohneKennung.map((r) => [r.titleId, r.schedule?.observed]))

// Folgen vor der ersten Sendung (Super Wings Staffel 3: Sendungen ab Nr. 12, für 1 bis 11 kein Beleg): ohne Beleg bleibt die Sendung bei Staffel 1, mit Beleg wird umgehängt.
const heute = '2026-12-19'
const haltenFuer = (sendungen: TvSendung[], titelMap: Map<number, Title>) => sendungenHalten(sendungen, titelMap, [], heute, bauSt)
const spaet: TvSendung[] = [stSendung('Die stille Bucht', '20')]
const gehalten = haltenFuer(spaet, reiheTitel)
pruefe('Halten: Staffel 2 (6) beginnt bei Folge 2, Folge 1 ohne Beleg: die Sendung bleibt', gehalten[0]?.bleibt === true && gehalten[0].titleId === 5, gehalten)
const ohneUmhaengen = releasesAusTvProgramm(gehalten, reiheTitel, [], bauSt)
pruefe('Termin: gehaltene Sendung bekommt keinen Staffel-2-Termin, sie bleibt bei Staffel 1 ohne Nummer 2', ohneUmhaengen.length === 1 && ohneUmhaengen[0]?.titleId === 5 && !ohneUmhaengen[0].schedule.firstEpisodeNumber && !Object.keys(ohneUmhaengen[0].schedule.observed ?? {}).includes('2'), ohneUmhaengen.map((r) => [r.titleId, r.schedule]))
pruefe('Halten: ohne Markierung hängt dieselbe Sendung an Staffel 2 (Nr. 2) um', releasesAusTvProgramm(spaet, reiheTitel, [], bauSt).map((r) => `${r.titleId}:${r.schedule.firstEpisodeNumber}`).join() === '6:2')
pruefe('Halten: die Eingabe bleibt unverändert', spaet[0]!.bleibt === undefined)
const belegt = new Map(reiheTitel).set(6, { ...reiheTitel.get(6)!, deErstausgabe: { von: '2020-01-01', bis: '2020-03-01', synchro: true } })
pruefe('Halten: abgeschlossene deutsche Ausstrahlung belegt Folge 1: nicht gehalten', haltenFuer(spaet, belegt)[0]?.bleibt === undefined)
pruefe('Halten: Staffel 3 (7) beginnt bei Folge 1: nicht gehalten', haltenFuer([stSendung('Gartenfest der Eulen', '20')], reiheTitel)[0]?.bleibt === undefined)
const zugeordnetSpaet = sendungNeuZuordnen(spaet, reiheTitel, bauSt)
pruefe('Ziele: staffelZieleOhneBeleg nennt Staffel 2 (6) als Ziel ohne Beleg für Folge 1, nicht Staffel 1', [...staffelZieleOhneBeleg(spaet, zugeordnetSpaet, reiheTitel, releasesAusTvProgramm(zugeordnetSpaet, reiheTitel, [], bauSt), heute, bauSt)].join() === '6')
const ohneMarke = Object.fromEntries(Object.entries(bauSt).map(([id, l]) => [id, { ...l, aufgeteilt: undefined }])) as WikiListen
pruefe('Halten: Liste ohne Aufteilung (schon vor der Aufteilung umgehängt, Beleg entsteht später im Bau): nicht gehalten', sendungenHalten(spaet, reiheTitel, [], heute, ohneMarke)[0]?.bleibt === undefined)
pruefe('Bau: nur die umgehängten Staffeln (6, 7) tragen die Marke der Aufteilung, Staffel 1 (5) nicht', ['5', '6', '7'].map((id) => bauSt[id]?.aufgeteilt === true).join() === 'false,true,true', bauSt)
const gemischtHalten = haltenFuer([stSendung('Die stille Bucht', '20'), sendung(6, 'Die stille Bucht', '21')], reiheTitel)
pruefe('Halten: nur die umzuhängende Sendung wird markiert, die schon bei Staffel 2 liegende nicht', gemischtHalten.map((s) => s.bleibt === true).join() === 'true,false', gemischtHalten)
pruefe('Halten: Sendung ohne Umhängen (Staffel 1, Nr. 2) bleibt unmarkiert', haltenFuer([stSendung('Der rote Ballon', '20')], reiheTitel)[0]?.bleibt === undefined)

if (verletzt) process.exit(1)
