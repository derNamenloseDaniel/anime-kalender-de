/**
 * Filmreihen der westlichen Animationsfilme (Anlass 27.12.2026, „Spider-Man: Beyond the Spider-Verse“ ohne Nummern): Bildung aus der TMDB-Reihe,
 * Reihenfolge, Zwilling im Anime-Bestand, künftiger Teil, und was die Leser daraus machen (Panel, Datenbank, Suche, News, eigene Kennungen).
 * Feste, erfundene Fälle; der Bauschritt läuft in `check-film-reihen-bau.ts`, der Bestand in `check-film-reihen-bestand.ts`.
 */
import { isDeepStrictEqual } from 'node:util'
import { bildeFilmReihen, filmReihenFehler, mitFilmGliedern, zwillingeJeTmdb } from './lib/film-reihen.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { ohneCover } from './lib/cover-luecken.ts'
import { baueNews } from './lib/news.ts'
import { buendelKennung, filmKennung } from '../shared/film-kennung.ts'
import { nachKinostart, reihenOrdnungVon } from '../shared/film-reihe.ts'
import type { FranchiseMember, Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { reihenTeileVon } from '../web/src/components/detail/reihen-daten.ts'
import { reihenOrdnung } from '../web/src/components/detail/reihen-inhalt.tsx'
import { kopfNameVon, reihenNameVon, teilNameVon } from '../web/src/components/detail/reihen-namen.ts'
import { reihenReiterVon } from '../web/src/components/detail/reihen-reiter-liste.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { groupByFranchise } from '../web/src/lib/db-gruppen.ts'
import { reihenKopf } from '../web/src/lib/filters.ts'

const HEUTE = '2026-12-27'
festeUhr(`${HEUTE}T12:00:00Z`)

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const id = filmKennung
const ids = (l: { id: number }[]): number[] => l.map((m) => m.id)
type Teil = { id: number; jpStart?: string; jpYear?: number; franchiseId?: number }
const film = (tmdb: number, jpStart?: string, jpYear = jpStart ? Number(jpStart.slice(0, 4)) : undefined): Teil => ({ id: id(tmdb), jpStart, jpYear })
const roh = (tmdbId: number, reihe?: number) => ({ id: id(tmdbId), tmdbId, ...(reihe ? { reihe: { id: reihe, name: `Reihe ${reihe}` } } : {}) })
const alsRoh = (l: ReturnType<typeof roh>[]) => Object.fromEntries(l.map((f) => [String(f.id), f]))

function pruefeReihenfolge(): void {
  console.log('Reihenfolge:')
  /* Vier Filme eines Jahres in verdrehter Kennungsfolge wie Monster High 2012; der Jahresfilm ohne Tag kommt hinter alle Tage dieses Jahres. */
  const teile = [film(900004), film(900009, undefined, 2026), film(900001, '2026-11-22'), film(900007, '2012-02-12'), film(900003, '2012-10-09'), film(900008, '2012-02-16'), film(900002, '2027-06-16')]
  pruefe('nach Kinostart, nur Jahr hinter den Tagen des Jahres, ohne Datum am Ende', ids([...teile].sort(nachKinostart)), [900007, 900008, 900003, 900001, 900009, 900002, 900004].map(id))
  pruefe('gleicher Tag: ältere TMDB-Kennung zuerst', ids([film(900012, '2019-01-13'), film(900010, '2019-01-13'), film(900011, '2019-01-13')].sort(nachKinostart)), [900010, 900011, 900012].map(id))
  const anime = [{ id: 900020, jpYear: 2012, jpStart: '2012-05-01' }, { id: 900019, jpYear: 2012, jpStart: '2012-09-01' }, { id: 900021, jpYear: 2011 }]
  pruefe('Reihe ohne westlichen Film: weiter Jahr und Kennung', ids([...anime].sort(reihenOrdnungVon(anime))), [900021, 900019, 900020])
  const gemischt = [...anime, film(900001, '2012-06-01')]
  pruefe('gemischte Reihe: alle nach Kinostart', ids([...gemischt].sort(reihenOrdnungVon(gemischt))), [900021, 900020, id(900001), 900019])
}

function pruefeBildung(): void {
  console.log('Bildung:')
  const bestand = [film(900002, '2023-05-31'), film(900003, '2027-06-16'), film(900001, '2018-12-06'), film(900010, '2020-01-01'), film(900011, '2021-01-01'), film(900012, '2022-01-01')]
  const rohe = alsRoh([roh(900003, 50), roh(900001, 50), roh(900002, 50), roh(900004, 50), roh(900010, 60), roh(900011), roh(900012), roh(900013, 60)])
  pruefe('drei Filme nach Kinostart, kleinste Kennung als Reihe; nicht ausgelieferter vierter fehlt; einzelner Film und Filme ohne Reihe bleiben allein', bildeFilmReihen(bestand, rohe, new Map()), [
    { id: id(900003), tmdb: 50, filme: [900001, 900002, 900003].map(id), zwillinge: [] },
  ])

  const zweiReihen = bildeFilmReihen(bestand, alsRoh([roh(900001, 50), roh(900002, 50), roh(900010, 60), roh(900011, 60)]), new Map())
  pruefe('mehrere Reihen, geordnet nach ihrer Kennung', zweiReihen.map((r) => r.id), [id(900011), id(900002)])

  const tmdb = { 900101: { tmdbId: 900013, kind: 'movie' }, 900102: { tmdbId: 900004, kind: 'tv' }, 900103: { tmdbId: 900020, kind: 'movie' }, 900104: { tmdbId: 900020, kind: 'movie' }, 900105: { kind: 'movie' } }
  const anime: Teil[] = [{ id: 900101, franchiseId: 900100, jpStart: '2019-01-01' }, { id: 900102 }, { id: 900103 }, { id: 900104 }, { id: 900105 }]
  const zwillinge = zwillingeJeTmdb(anime, tmdb)
  pruefe('Zwilling nur über eine eindeutige TMDB-Filmkennung: Serie, doppelte und fehlende zählen nicht', [...zwillinge.keys()], [900013])
  pruefe('ein Film und ein Anime-Zwilling: der Film tritt der Reihe des Anime bei', bildeFilmReihen(bestand, rohe, zwillinge).filter((r) => r.tmdb === 60), [
    { id: 900100, tmdb: 60, filme: [id(900010)], zwillinge: [900101] },
  ])
  const zwei = (a: Teil, b: Teil) => bildeFilmReihen(bestand, alsRoh([roh(900010, 60), roh(900013, 60), roh(900014, 60)]), new Map([[900013, a], [900014, b]]))
  pruefe('Zwilling ohne eigene Reihe stiftet sie mit seiner Kennung', zwei({ id: 900110, jpStart: '2015-01-01' }, { id: 900111, franchiseId: 900110, jpStart: '2016-01-01' })[0], { id: 900110, tmdb: 60, filme: [id(900010)], zwillinge: [900110, 900111] })
  pruefe('Zwillinge aus zwei Reihen: die des früheren gilt, der andere bleibt in seiner', zwei({ id: 900112, franchiseId: 900200, jpStart: '2017-01-01' }, { id: 900113, franchiseId: 900300, jpStart: '2016-01-01' })[0], { id: 900300, tmdb: 60, filme: [id(900010)], zwillinge: [900113] })
  pruefe('nur Zwillinge, kein ausgelieferter Film: keine Reihe', bildeFilmReihen([], rohe, new Map([[900010, { id: 900120 }], [900013, { id: 900121 }]])), [])
  const doppelt = bildeFilmReihen(bestand, rohe, new Map([[900001, { id: 900130, jpStart: '2000-01-01' }]]))
  pruefe('ein ausgelieferter Film zählt nicht noch einmal als Zwilling', [doppelt[0]!.id, doppelt[0]!.zwillinge], [id(900003), []])
}

const glied = (m: Teil, mehr: Partial<FranchiseMember> = {}): FranchiseMember => ({ name: `Film ${Math.abs(m.id)}`, format: 'MOVIE', ...m, ...mehr })

function pruefeGlieder(): void {
  console.log('Glieder in franchises.json:')
  const reihen = mitFilmGliedern({
    [-1]: [glied(film(900004)), glied(film(900002, '2024-03-01'), { ohneSynchro: true }), glied({ id: 900050, jpYear: 2023, jpStart: '2023-01-01' }, { ohneSynchro: true }), glied(film(900009, undefined, 2028))],
    7: [glied({ id: 900061 }, { ohneSynchro: true }), glied({ id: 900060, jpYear: 2001 })],
  })
  pruefe('nach Kinostart; die Marke „ohne Synchro“ fällt nur am westlichen Film', reihen[-1]!.map((m) => [m.id, m.ohneSynchro ?? false]), [[900050, true], [id(900002), false], [id(900009), false], [id(900004), false]])
  pruefe('ohne jedes Datum: noch nicht erschienen; mit Jahr oder Tag kein erfundener Status', reihen[-1]!.map((m) => m.jpStatus ?? null), [null, null, null, 'NOT_YET_RELEASED'])
  const bild = { cover: 'x.jpg' }
  const cover = mitFilmGliedern({ [-2]: [glied(film(900001, '2020-01-01'), bild), glied(film(900002, '2021-01-01'))] })[-2]!
  pruefe('das Cover bleibt am Glied: Aus dem Kalender geöffnet kennt das Panel die übrigen Filme nur hieraus', cover.map((m) => m.cover ?? null), ['x.jpg', null])
  pruefe('Cover-Lücken zählen keine westlichen Filme', [...ohneCover({ [-2]: cover }, [{ id: 900080 }])], [900080])
  pruefe('Reihe ohne westlichen Film bleibt, wie sie ist', reihen[7], [glied({ id: 900061 }, { ohneSynchro: true }), glied({ id: 900060, jpYear: 2001 })])
}

function pruefeWaechter(): void {
  console.log('Wächter:')
  const R = id(900003)
  const filme = [900001, 900002, 900003].map((t) => ({ ...film(t, '2020-01-01'), franchiseId: R }))
  const rohe = alsRoh([roh(900001, 50), roh(900002, 50), roh(900003, 50), roh(900005, 70)])
  const alle = new Set(ids(filme))
  const reihe = { [R]: filme.map((f) => glied(f)) }
  const funde = (f: Teil[], fr = reihe, bekannt = alle) => filmReihenFehler(f, rohe, fr, bekannt).map((x) => x.id)
  pruefe('vollständige Reihe: kein Fund', funde(filme), [])
  pruefe('ein Film ohne Reihe (Stand vor dieser Änderung: alle)', [funde(filme.map((f, i) => (i === 1 ? { ...f, franchiseId: undefined } : f))), funde(filme.map((f) => ({ ...f, franchiseId: undefined }))).length], [[id(900002)], 3])
  pruefe('ein Film in einer anderen Reihe', funde(filme.map((f, i) => (i === 2 ? { ...f, franchiseId: -5 } : f))), [id(900003)])
  pruefe('ein Film fehlt in franchises.json', funde(filme, { [R]: reihe[R]!.slice(1) }), [id(900001)])
  pruefe('die Reihe fehlt ganz', funde(filme, {}).length, 3)
  pruefe('Glied ohne ausgelieferten Titel', funde(filme, { [R]: [...reihe[R]!, glied(film(900099))] }), [id(900099)])
  const paar = filme.slice(0, 2)
  const texte = (f: Teil[], fr: Record<number, FranchiseMember[]>) => filmReihenFehler(f, rohe, fr, alle).map((x) => x.text)
  pruefe('schon zwei Filme genügen; die Meldung nennt Film, TMDB-Reihe und Lage', texte(paar.map((f) => ({ ...f, franchiseId: undefined })), {}), paar.map((f) => `Film ${f.id}: TMDB-Reihe 50 mit 2 Filmen, aber keine gemeinsame Reihe (keine statt keiner)`))
  pruefe('Meldung bei Lücke in franchises.json und bei einer Nummer ohne Titel', texte(paar, { [R]: [glied(paar[0]!), glied(film(900099))] }), [`Film ${id(900002)}: fehlt in franchises.json unter ${R}`, `Reihe ${R}: „Film 100900099“ (${id(900099)}) ist kein ausgelieferter Titel`])
  pruefe('eine Reihe ohne westlichen Film prüft DD-15, nicht dieser Wächter', funde(filme, { ...reihe, 7: [glied({ id: 900077 })] } as typeof reihe), [])
  pruefe('ein einzelner Film seiner TMDB-Reihe braucht keine', funde([...filme, film(900005)]), [])
}

const NAMEN: Record<number, string> = { 900001: 'Netzheld: Ein neues Universum', 900002: 'Netzheld: Part 2', 900003: 'Netzheld: Part 3' }
const alsTitel = (m: Teil & { titleDe?: string }): Title => ({ slug: 'x', format: 'MOVIE', westlich: true, genres: [], keywords: [], streams: [], dubConfidence: 'low', titleDe: NAMEN[Math.abs(m.id) - 100_000_000], ...m }) as unknown as Title

function pruefePanel(): void {
  console.log('Panel:')
  const R = id(900003)
  /* Drei Filme eines Jahres, die Kennungen laufen gegen die Zeit; der dritte kommt erst. */
  const filme = [film(900002, '2026-03-01'), film(900003, '2026-12-30'), film(900001, '2026-01-05')].map((f) => alsTitel({ ...f, franchiseId: R }))
  const reihe = mitFilmGliedern({ [R]: filme.map((t) => glied(t, { name: t.titleDe! })) })[R]!
  const data = { titleById: new Map(filme.map((t) => [t.id, t])) } as unknown as Dataset
  const offen = data.titleById.get(id(900002))!
  const teile = reihenTeileVon(offen, reihe, data)
  const soll = [900001, 900002, 900003].map(id)
  pruefe('Teile nach Kinostart, auch aus dem geladenen Bestand allein', [ids(teile), ids(reihenTeileVon(offen, [], data))], [soll, soll])
  const reiter = reihenReiterVon(offen, teile, reihenNameVon(offen, reihe, data), filme, HEUTE)
  pruefe('Nummern 1, 2, 3 öffnen die Filme in dieser Folge; der künftige ist gekennzeichnet', reiter.map((r) => [r.label, r.id, r.nochNichtErschienen]), [['1', soll[0], false], ['2', soll[1], false], ['3', soll[2], true]])
  /* Derselbe Tag, und ein künftiger Film nur mit Jahr neben einem erschienenen desselben Jahres. */
  const knapp = [film(900031, undefined, 2026), film(900033, '2026-05-01'), film(900032, '2026-05-01')].map((f) => alsTitel({ ...f, titleDe: `Film ${f.id}`, ...(f.jpStart ? {} : { jpStatus: 'NOT_YET_RELEASED' }) }))
  const knappTeile = knapp.map((t) => glied(t, { name: t.titleDe! }))
  pruefe('Nummern bei gleichem Tag nach Kennung, der künftige Film ohne Tag zuletzt', reihenReiterVon(knapp[0]!, knappTeile, 'Reihe', knapp, HEUTE).map((r) => [r.id, r.nochNichtErschienen]), [[id(900032), false], [id(900033), false], [id(900031), true]])
  const gruppen = reihenOrdnung(teile, 'Reihe', (k) => k).gruppen // uhr-echt: die Uhr steht über festeUhr
  pruefe('Reihenliste in derselben Folge', gruppen.map((g) => ids(g.teile)), [soll])
  const kopf = kopfNameVon(offen, reihe, reihenNameVon(offen, reihe, data))
  pruefe('der Kopf nennt den Film selbst, ohne Unterzeile', [kopf, teilNameVon(offen, kopf, teile)], ['Netzheld: Teil 2', 'Netzheld: Teil 2'])
}

function pruefeBuendel(): void {
  console.log('Datenbank, Suche, News:')
  const R = id(900003)
  const filme = [900001, 900002, 900003].map((t) => alsTitel({ ...film(t, '2020-01-01'), franchiseId: R }))
  const serie = [{ id: 900301, titleDe: 'Serie', format: 'TV', jpYear: 2001 }, { id: 900302, franchiseId: 900301, titleDe: 'Serie 2', format: 'TV', jpYear: 2003 }] as unknown as Title[]
  const beigetreten = alsTitel({ ...film(900008, '2021-01-01'), franchiseId: 900301, titleDe: 'Film zur Serie' })
  const alle = [...filme, ...serie, beigetreten]
  pruefe('je Film eine eigene Karte, die Serie bleibt gebündelt', groupByFranchise(alle).map((g) => ids(g.members)), [...filme.map((t) => [t.id]), [900301, 900302], [beigetreten.id]])
  pruefe('die Suche misst den Namen des Films, nicht den des ersten Teils', alle.map(reihenKopf(alle)), [NAMEN[900001], 'Netzheld: Teil 2', 'Netzheld: Teil 3', 'Serie', 'Serie', 'Film zur Serie'])
  pruefe('Kennung ohne Reihe und Cartoon-Reihe', [buendelKennung({ id: 900400 }), buendelKennung({ id: -900401, franchiseId: -900402 })], [900400, -900402])
  const kino = (t: Title): Release => ({ slug: `kino-${t.id}`, titleId: t.id, name: t.titleDe!, platform: 'kino', releaseType: 'movie', schedule: { firstEpisodeDate: '2027-02-04' }, sources: ['https://www.themoviedb.org/movie/1'], sprache: 'offen' }) as unknown as Release
  const news = baueNews(filme, filme.map(kino), [], [], { zuerst: {} }, [], [], new Set(), [], [])
  pruefe('News: drei Filme einer Reihe am selben Tag bleiben drei Einträge', news.map((n) => n.titelId).sort(), ids(filme).sort())
  const nurZweite = baueNews(serie.map((t) => ({ ...t, streams: [] })), [kino(serie[1]!)], [], [], { zuerst: {} }, [], [], new Set(), [], [])
  pruefe('News: der zweite Teil einer Serie steht weiter unter ihrem Kopf', nurZweite.map((n) => [n.titelId, n.titel, n.meldungen[0]?.teilId]), [[900301, 'Serie', 900302]])
}

function pruefeKennung(): void {
  console.log('Eigene Kennungen:')
  const ak = (n: number): number => (n < 0 ? n : n - 900_000 + 5)
  const zeilen = [{ id: id(900008), franchiseId: 900301 }, { id: id(900001), franchiseId: id(900003) }, { id: id(900002) }, { id: 900301, franchiseId: 900301 }]
  const soll = [{ id: id(900008), franchiseId: 306 }, { id: id(900001), franchiseId: id(900003) }, { id: id(900002) }, { id: 306, franchiseId: 306, al: 900301 }]
  for (const datei of ['animationsfilme.json', 'titles-core.json']) pruefe(`${datei}: die Reihe eines Anime läuft auf unsere Kennung, der Film behält seine`, uebersetzeDatei(datei, zeilen, ak), soll)
}

pruefeReihenfolge()
pruefeBildung()
pruefeGlieder()
pruefeWaechter()
pruefePanel()
pruefeBuendel()
pruefeKennung()
if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
