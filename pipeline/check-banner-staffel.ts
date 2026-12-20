/**
 * Banner je Hauptstaffel (`bau/banner-staffel.ts`, Daniel, 20.12.2026): nur Unterteile derselben Staffel teilen ein Banner; Film, OVA und
 * Special spenden nie an eine Hauptstaffel. Fall: JoJo, zehn Teile trugen das Bild der OVA „Kishibe Rohan“.
 * Aufruf: `npx tsx pipeline/check-banner-staffel.ts` (`check:logic`); `--bestand` prüft `public/data/titles.json` (Wächter am Ergebnis).
 */
import { readFileSync } from 'node:fs'
import { ersetzeAnilistBanner, uebernehmeFranchiseBanner } from './bau/banner-franchise.ts'
import { schliesseWegeAb } from './bau/11-wege-abschluss.ts'
import { suchadressenInTemp } from './lib/suchadressen-temp.ts'
import { bannerStaffelFehler, dieselbeStaffel, entferneGeteilteStaffelBanner, hauptstaffelNummern, ueberStaffelnGeteilt } from './bau/banner-staffel.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const tmdb = (p: string): string => `https://image.tmdb.org/t/p/w1280/${p}.jpg`
const anilist = (p: string): string => `https://s4.anilist.co/file/anilistcdn/media/anime/banner/${p}.jpg`
const titel = (id: number, o: Partial<Title> & { staffelQuelle?: number; staffelTeil?: number }): Title => ({ id, format: 'TV', franchiseId: 14719, titleEn: `JoJo ${id}`, streams: [], watchLinks: [], keywords: [], genres: [], ...o }) as unknown as Title
const karte = (...t: Title[]): Map<number, Title> => new Map(t.map((x) => [x.id, x]))

/** Die JoJo-Reihe wie im Bestand (20.12.2026): TV 2012, 2014 (+ Battle in Egypt 2015), 2016, 2018, ONA 2021/2022, OVA Rohan 2017 (Beiwerk). */
function jojo(): Title[] {
  return [
    titel(14719, { jpYear: 2012, episodes: 26, staffelQuelle: 1, titleEn: "JoJo's Bizarre Adventure (TV)", bannerImage: anilist('14719') }),
    titel(20474, { jpYear: 2014, episodes: 24, staffelQuelle: 2, staffelTeil: 1, titleEn: "JoJo's Bizarre Adventure: Stardust Crusaders", bannerImage: anilist('20474') }),
    titel(20799, { jpYear: 2015, episodes: 24, staffelQuelle: 2, staffelTeil: 2, titleEn: "JoJo's Bizarre Adventure: Stardust Crusaders - Battle in Egypt" }),
    titel(21450, { jpYear: 2016, episodes: 39, staffelQuelle: 3, titleEn: "JoJo's Bizarre Adventure: Diamond is Unbreakable", bannerImage: anilist('21450') }),
    titel(21778, { format: 'OVA', jpYear: 2017, episodes: 4, titleEn: 'Thus Spoke Rohan Kishibe', beiwerk: true, bannerImage: tmdb('rohan') }),
    titel(102883, { jpYear: 2018, episodes: 39, staffelQuelle: 4, titleEn: "JoJo's Bizarre Adventure: Golden Wind", bannerImage: anilist('102883') }),
  ]
}

const nummern = hauptstaffelNummern(jojo())
pruefe('JoJo: Teile 1 bis 4 haben eigene Staffelnummern', new Set([14719, 20474, 21450, 102883].map((i) => nummern.get(i))).size === 4, [...nummern])
pruefe('JoJo: die OVA ist keine Hauptstaffel', !nummern.has(21778))
pruefe('Battle in Egypt ist ein Unterteil von Stardust Crusaders', dieselbeStaffel(nummern, 20474, 20799), [...nummern])
pruefe('verschiedene Staffeln teilen nicht', !dieselbeStaffel(nummern, 14719, 20474))

/* Der Fall von Daniel: der einzige eigene TMDB-Banner der Reihe gehört der OVA; jede Staffel behält ihr eigenes AniList-Banner. */
{
  const m = karte(...jojo())
  m.get(20799)!.bannerImage = undefined
  ersetzeAnilistBanner(m)
  uebernehmeFranchiseBanner(m)
  const ausgang = [...m.values()].filter((t) => t.id !== 21778)
  pruefe('JoJo: keine Hauptstaffel bekommt das Banner der OVA', ausgang.every((t) => t.bannerImage !== tmdb('rohan')), ausgang.map((t) => [t.id, t.bannerImage]))
  pruefe('JoJo: jede Staffel behält ihr eigenes AniList-Banner', [14719, 20474, 21450, 102883].every((i) => m.get(i)!.bannerImage === anilist(String(i))))
  pruefe('JoJo: Battle in Egypt übernimmt das Banner von Stardust Crusaders (Unterteil) mit bannerVon', m.get(20799)!.bannerImage === anilist('20474') && m.get(20799)!.bannerVon === 20474, m.get(20799))
  pruefe('JoJo: die OVA behält ihr Banner', m.get(21778)!.bannerImage === tmdb('rohan') && m.get(21778)!.bannerVon === undefined)
}

/* Film, OVA und Special stehen außerhalb der Staffeln: kein Banner von einer Hauptstaffel, nur von einem Teil gleichen Formats. */
{
  const m = karte(...jojo(), titel(21779, { format: 'OVA', jpYear: 2018, beiwerk: true }), titel(21780, { format: 'MOVIE', jpYear: 2019 }))
  m.get(14719)!.bannerImage = undefined
  uebernehmeFranchiseBanner(m)
  pruefe('OVA ohne Banner nimmt das Banner der anderen OVA', m.get(21779)!.bannerImage === tmdb('rohan') && m.get(21779)!.bannerVon === 21778, m.get(21779))
  pruefe('Film ohne Banner nimmt weder das einer OVA noch das einer Staffel', m.get(21780)!.bannerImage === undefined, m.get(21780))
  pruefe('Staffel ohne Banner nimmt nicht das einer OVA', m.get(14719)!.bannerImage === undefined, m.get(14719))
}


/* Ein kurzes ONA (keine Staffel) nimmt nichts von einem langen ONA, das als Staffel zählt, obwohl das Format gleich ist. */
{
  const m = karte(...jojo(), titel(21782, { format: 'ONA', jpYear: 2021, episodes: 12, bannerImage: anilist('21782') }), titel(21783, { format: 'ONA', jpYear: 2021, episodes: 2 }))
  uebernehmeFranchiseBanner(m)
  pruefe('kurzes ONA nimmt nicht das Banner eines Staffel-ONA', !hauptstaffelNummern(m.values()).has(21783) && m.get(21783)!.bannerImage === undefined, m.get(21783))
}

/* Eine Neuverfilmung zählt für sich (Yaiba 2025 gegen das Original 1993, `data/remake-von-hand.yaml`): kein Banner des Originals. */
{
  const m = karte(titel(2335, { franchiseId: 2335, jpYear: 1993, bannerImage: anilist('2335') }), titel(177476, { franchiseId: 2335, jpYear: 2025 }))
  uebernehmeFranchiseBanner(m)
  pruefe('Neuverfilmung nimmt nicht das Banner des Originals', m.get(177476)!.bannerImage === undefined, m.get(177476))
}

/* Eine Staffel ohne eigenes Banner und ohne Unterteil bleibt leer, statt ein fremdes zu nehmen. */
{
  const m = karte(...jojo())
  m.get(21450)!.bannerImage = undefined
  uebernehmeFranchiseBanner(m)
  pruefe('Staffel ohne Banner und ohne Unterteil: kein Banner einer anderen Staffel', m.get(21450)!.bannerImage === undefined && m.get(21450)!.bannerVon === undefined, m.get(21450))
}

/* Ein AniList-Banner weicht dem TMDB-Banner nur innerhalb der Staffel. */
{
  const m = karte(...jojo())
  m.get(14719)!.bannerImage = tmdb('s1')
  ersetzeAnilistBanner(m)
  pruefe('TMDB-Banner einer Staffel ersetzt kein AniList-Banner einer anderen', m.get(20474)!.bannerImage === anilist('20474') && m.get(20474)!.bannerVon === undefined, m.get(20474))
}

/* Der Wächter am Ergebnis: ein Bild über Staffeln hinweg wird erkannt, entfernt und gemeldet. */
{
  const gleich = jojo().map((t) => ({ ...t, bannerImage: tmdb('serie'), bannerVon: 1 }))
  const m = karte(...gleich)
  const fehlerListe = bannerStaffelFehler(m)
  pruefe('Wächter: ein Bild über vier Staffeln und eine OVA ergibt Fehler mit Liste', fehlerListe.length >= 5 && fehlerListe.every((f) => f.includes('Anime')), fehlerListe)
  const weg = entferneGeteilteStaffelBanner(m)
  pruefe('letzte Sicherung entfernt das geteilte Bild (und bannerVon)', weg.length >= 5 && [...m.values()].every((t) => t.bannerImage === undefined && t.bannerVon === undefined), weg)
  pruefe('danach keine Fehler mehr', bannerStaffelFehler(m).length === 0)
}
pruefe('Unterteile 4.1 / 4.2 mit gleichem Bild sind kein Fehler', (() => {
  const m = karte(...jojo().map((t) => ({ ...t, bannerImage: t.id === 20474 || t.id === 20799 ? tmdb('s2') : anilist(String(t.id)) })))
  return bannerStaffelFehler(m).length === 0
})())
pruefe('zwei Filme mit gleichem Bild: nicht Sache dieser Regel', ueberStaffelnGeteilt([titel(1, { format: 'MOVIE', franchiseId: 1 }), titel(2, { format: 'MOVIE', franchiseId: 1 })], () => 'x.jpg', new Map()).size === 0)


/* Verdrahtung: der Wege-Abschluss entfernt zuletzt ein Bild, das zwei Staffeln teilen. */
{
  suchadressenInTemp()
  const a = titel(9000070, { franchiseId: 9000070, jpYear: 2010, staffelQuelle: 1, bannerImage: tmdb('serie') })
  const b = titel(9000071, { franchiseId: 9000070, jpYear: 2012, staffelQuelle: 2, bannerImage: tmdb('serie') })
  schliesseWegeAb({
    titles: new Map([[a.id, a], [b.id, b]]),
    anisearch: {},
    releases: [],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
  pruefe('Wege-Abschluss: Bild zweier Staffeln fällt weg', a.bannerImage === undefined && b.bannerImage === undefined, [a.bannerImage, b.bannerImage])
}

if (process.argv.includes('--bestand')) {
  const titles = new Map((JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as Title[]).map((t) => [t.id, t]))
  const liste = bannerStaffelFehler(titles)
  console.log(`Bestand: ${liste.length} Titel mit einem Banner über Staffeln hinweg`)
  for (const z of liste.slice(0, 40)) console.log(`  ${z}`)
  if (liste.length) fehler++
}

if (fehler) {
  console.error(`${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('Banner je Hauptstaffel stimmen.')
