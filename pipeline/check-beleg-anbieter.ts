/**
 * Zusicherungen zu „Je Aussage und Anbieter nur der stärkste Beleg" (Daniel, 10.10.2026, Fall YAIBA).
 * Läuft hinter `check:logic`; prüft Typ-Ableitung, Stärke-Reihenfolge und die Bau-Zusicherung an Beispielen.
 */
import type { NewsBeleg, NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { belegTyp } from '../shared/beleg-anbieter.ts'
import { belegFehler, eintraegeOhneSlug, entdoppeleBelege, entdoppeleUndMelde } from './lib/beleg-anbieter.ts'
import { baueNews } from './lib/news.ts'
import { belegeFuerAlle } from './lib/beleg-lesung.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const A2Y = 'https://www.anime2you.de/news'
const YAIBA = `${A2Y}/1059480/yaiba-samurai-legend-prosieben-maxx-termin/`
const NEBENSATZ = `${A2Y}/1059541/`
const beleg = (url: string, extra: Partial<NewsBeleg> = {}): NewsBeleg => ({ url, name: 'x', ...extra })
const eintrag = (...belege: NewsBeleg[]): NewsEintrag => ({
  am: '2026-10-10',
  titelId: 1,
  titel: 'YAIBA: Samurai Legend',
  slug: 'yaiba-samurai-legend-177476',
  meldungen: [{ art: 'angekuendigt', belege } as NewsMeldung],
})
const urls = (es: NewsEintrag[]) => es[0]!.meldungen[0]!.belege!.map((b) => b.url)

console.log('\nBelege je Anbieter: Typ aus dem Pfad')
pruefe('anime2you-Artikel', belegTyp(YAIBA) === 'artikel')
pruefe('Crunchyroll-News', belegTyp('https://www.crunchyroll.com/de/news/latest/2026/10/1/x') === 'artikel')
pruefe('Crunchyroll-Kalender', belegTyp('https://www.crunchyroll.com/simulcastcalendar') === 'kalender')
pruefe('Crunchyroll-Serie', belegTyp('https://www.crunchyroll.com/series/GXXX/x') === 'katalog')
pruefe('ADN-Kalender-Endpunkt', belegTyp('https://gw.api.animationdigitalnetwork.com/video/calendar?date=2026-10-10') === 'kalender')
pruefe('ADN-Folgenliste einer Katalog-Serie', belegTyp('https://gw.api.animationdigitalnetwork.com/video/show/1318') === 'katalog')
pruefe('ADN-Folgenliste mit Zusatzpfad bleibt Kalender (nur die genaue Form zählt)', belegTyp('https://gw.api.animationdigitalnetwork.com/video/show/1318/x') === 'kalender')
pruefe('Folgenliste unter fremdem Vorpfad bleibt Kalender', belegTyp('https://gw.api.animationdigitalnetwork.com/x/video/show/1318') === 'kalender')
pruefe('Feed', belegTyp('https://www.anime2you.de/feed/') === 'feed')
pruefe('Netflix-Titelseite', belegTyp('https://www.netflix.com/title/82647303') === 'katalog')
const SIMULCAST_ARTIKEL = [
  `${A2Y}/1047200/seven-knights-of-marronnier-kingdom-prime-video-simulcast/`,
  `${A2Y}/1056092/dragon-ball-super-beerus-simulcast/`,
  `${A2Y}/1056867/disney-plus-tokyo-revengers-simulcast-und-mehr/`,
]
pruefe('„simulcast" im Artikelpfad macht keinen Kalender', SIMULCAST_ARTIKEL.every((u) => belegTyp(u) === 'artikel'), SIMULCAST_ARTIKEL.map(belegTyp))

console.log('\nBelege je Anbieter: der stärkste bleibt')
{
  const r = entdoppeleBelege([eintrag(beleg(NEBENSATZ), beleg(YAIBA))])
  pruefe('YAIBA: der dem Titel gewidmete Artikel bleibt, der Nebensatz entfällt', urls(r.eintraege).join() === YAIBA && r.entfallen.length === 1, urls(r.eintraege))
}
{
  const a = beleg(`${A2Y}/1/yaiba-erste-meldung/`, { veroeffentlichtAm: '2026-10-08' })
  const b = beleg(`${A2Y}/2/yaiba-zweite-meldung/`, { veroeffentlichtAm: '2026-10-09' })
  pruefe('Gleichstand: die Erstmeldung bleibt', urls(entdoppeleBelege([eintrag(b, a)]).eintraege).join() === a.url)
}
{
  const ohne = beleg(`${A2Y}/1/yaiba-eins/`, { veroeffentlichtAm: '2026-10-08' })
  const mit = beleg(`${A2Y}/2/yaiba-zwei/`, { veroeffentlichtAm: '2026-10-09', markierung: [0, 0, 1, 1], bild: 'k' })
  pruefe('mehr Nachweisfelder schlagen das ältere Datum', urls(entdoppeleBelege([eintrag(ohne, mit)]).eintraege).join() === mit.url)
}
{
  const artikel = beleg('https://www.crunchyroll.com/de/news/latest/2026/10/1/yaiba')
  const kalender = beleg('https://www.crunchyroll.com/simulcastcalendar')
  const serie = beleg('https://www.crunchyroll.com/series/GXXX/yaiba')
  const r = entdoppeleBelege([eintrag(artikel, kalender, serie)])
  pruefe('verschiedene Typen desselben Anbieters bleiben getrennt', urls(r.eintraege).length === 3 && r.entfallen.length === 0)
}
{
  const r = entdoppeleBelege([eintrag(beleg(YAIBA), beleg('https://www.manime.de/news/yaiba/1/'), beleg(NEBENSATZ))])
  pruefe('verschiedene Anbieter bleiben getrennt', urls(r.eintraege).length === 2 && r.vorher === 3)
}
{
  const [a, b] = [`${A2Y}/1047200/marronnier-prime-video-simulcast/`, `${A2Y}/1057464/prime-video-marronniers-und-mehr/`].map((u) => beleg(u))
  pruefe('zwei anime2you-Artikel, einer mit „simulcast" im Pfad: nur einer bleibt', urls(entdoppeleBelege([eintrag(a!, b!)]).eintraege).length === 1)
}
{
  const CR = 'https://www.crunchyroll.com/de/news/seasonal-lineup/2026/9/15'
  const lineup = beleg(`${CR}/crunchyroll-anime-lineup-herbst-2026`)
  const synchros = beleg(`${CR}/crunchyroll-deutsche-synchros-herbst-2026`)
  const mitArt = (art: NewsMeldung['art']) => [{ ...eintrag(lineup, synchros), meldungen: [{ art, belege: [lineup, synchros] } as NewsMeldung] }]
  pruefe('Synchro-Aussage: der Artikel mit „synchros" im Pfad bleibt', urls(entdoppeleBelege(mitArt('neu')).eintraege).join() === synchros.url)
  pruefe('andere Aussage: die Reihenfolge entscheidet (kein Synchro-Vorrang)', urls(entdoppeleBelege(mitArt('folgen')).eintraege).join() === lineup.url)
}

console.log('\nBelege je Anbieter: Zusicherung des Baus')
{
  const [weg, bleibt] = [beleg(NEBENSATZ), beleg(YAIBA)]
  const e = { ...eintrag(weg, bleibt), meldungen: [{ art: 'angekuendigt', quelle: NEBENSATZ, belege: [weg, bleibt] } as NewsMeldung] }
  const r = entdoppeleBelege([e])
  pruefe('quelle rückt vom entfallenen auf den behaltenen Beleg', r.eintraege[0]!.meldungen[0]!.quelle === YAIBA, r.eintraege[0]!.meldungen[0]!.quelle)
  pruefe('quelle auf behaltenem Beleg: keine Meldung dazu', !belegFehler([e], r).some((f) => f.includes('Quelle')))
  const alt = { ...r, eintraege: [{ ...r.eintraege[0]!, meldungen: [{ ...r.eintraege[0]!.meldungen[0]!, quelle: NEBENSATZ }] }] }
  pruefe('quelle auf entfallenem Beleg wird gemeldet', belegFehler([e], alt).some((f) => f.includes('Quelle')))
}
{
  const fremd = ['https://www.manime.de/news/yaiba/1/', 'https://www.netflix.com/title/1', 'https://www.joyn.de/serien/yaiba', 'https://www.tv.de/yaiba/']
  const vorher = [eintrag(beleg(NEBENSATZ), beleg(YAIBA), ...fremd.map((u) => beleg(u)))]
  pruefe('stimmige Entdoppelung: kein Fehler', belegFehler(vorher, entdoppeleBelege(vorher)).length === 0)
  const doppelt = { ...entdoppeleBelege(vorher), eintraege: vorher, entfallen: [] }
  pruefe('ein doppelter Anbieter im Ergebnis wird gemeldet', belegFehler(vorher, doppelt).some((f) => f.includes('doppelt')))
  const leer = { ...entdoppeleBelege(vorher), eintraege: [eintrag()] }
  pruefe('eine Meldung ohne Belege wird gemeldet', belegFehler(vorher, leer).some((f) => f.includes('verlor alle')))
  const viele = [eintrag(beleg(`${A2Y}/1/yaiba-a/`), beleg(`${A2Y}/2/yaiba-b/`), beleg(`${A2Y}/3/yaiba-c/`))]
  pruefe('zu hoher Anteil entfallener Belege wird gemeldet', belegFehler(viele, entdoppeleBelege(viele)).some((f) => f.includes('mehr als')))
}

console.log('\nBelege je Anbieter: Eintrag ohne slug (Titel aus dem Bestand entfallen, Verweis im Verlauf bleibt; N-462)')
{
  const ohneSlug = (titel: string, ...belege: NewsBeleg[]): NewsEintrag => {
    const { slug: _s, ...rest } = { ...eintrag(...belege), titel, titelId: 999 }
    return rest as unknown as NewsEintrag
  }
  const mitSlug = eintrag(beleg(NEBENSATZ), beleg(YAIBA))
  const weg = ohneSlug('YAIBA: Samurai Legend', beleg(NEBENSATZ), beleg(YAIBA))
  let r: ReturnType<typeof entdoppeleBelege> | undefined
  let wurf = ''
  try {
    r = entdoppeleBelege([weg, mitSlug])
  } catch (e) {
    wurf = (e as Error).message
  }
  pruefe('entdoppeleBelege: Eintrag ohne slug wirft nicht', r !== undefined, wurf)
  pruefe('ohne slug zählt der Titel: der gewidmete Artikel bleibt, der Nebensatz entfällt', r !== undefined && urls([r.eintraege[0]!]).join() === YAIBA && r.entfallen.length === 2, r && urls([r.eintraege[0]!]))
  pruefe('mit slug wie bisher: der Eintrag daneben verliert nichts', r !== undefined && urls([r.eintraege[1]!]).join() === YAIBA)
  const anders = { ...eintrag(beleg(NEBENSATZ), beleg(YAIBA)), titel: 'Ein ganz anderer Anzeigename' }
  const andersOhne = { ...anders, slug: undefined } as unknown as NewsEintrag
  pruefe('mit slug entscheidet die Kennung ohne Nummer, wo der Anzeigename nichts trifft', urls(entdoppeleBelege([anders]).eintraege).join() === YAIBA)
  pruefe('ohne slug fällt diese Namensform weg: Gleichstand, die Reihenfolge entscheidet (gezählt gemeldet)', urls(entdoppeleBelege([andersOhne]).eintraege).join() === NEBENSATZ)
  const gezaehlt = eintraegeOhneSlug([weg, mitSlug, { ...mitSlug, slug: '' }, ohneSlug('Zweiter', beleg(YAIBA))])
  pruefe('eintraegeOhneSlug: zählt fehlenden und leeren slug, nicht den vorhandenen', gezaehlt.length === 3 && gezaehlt.every((e) => !e.slug), gezaehlt.map((e) => e.titel))
  pruefe('eintraegeOhneSlug: Bestand mit slug ergibt 0', eintraegeOhneSlug([mitSlug, eintrag(beleg(YAIBA))]).length === 0)

  const warnEcht = console.warn
  const gewarnt: string[] = []
  console.warn = (...a: unknown[]) => void gewarnt.push(a.join(' '))
  let nachBau: NewsEintrag[] | undefined
  try {
    nachBau = entdoppeleUndMelde([ohneSlug('Erster', beleg(YAIBA)), ohneSlug('Zweiter', beleg(YAIBA)), mitSlug])
  } catch (e) {
    wurf = (e as Error).message
  } finally {
    console.warn = warnEcht
  }
  pruefe('entdoppeleUndMelde: Eintrag ohne slug bricht den Bau nicht ab', nachBau?.length === 3, wurf)
  pruefe('entdoppeleUndMelde: meldet Zahl, Titel und Kennung (nicht still)', gewarnt.length === 1 && gewarnt[0]!.includes('WARNUNG') && gewarnt[0]!.includes(': 2 von 3,') && gewarnt[0]!.includes('Zweiter') && gewarnt[0]!.includes('999'), gewarnt)
  const still: string[] = []
  console.warn = (...a: unknown[]) => void still.push(a.join(' '))
  try {
    entdoppeleUndMelde([eintrag(beleg(YAIBA))])
  } finally {
    console.warn = warnEcht
  }
  pruefe('entdoppeleUndMelde: ohne fehlenden slug keine Meldung', still.length === 0, still)
  const fuenf: string[] = []
  console.warn = (...a: unknown[]) => void fuenf.push(a.join(' '))
  try {
    entdoppeleUndMelde(Array.from({ length: 5 }, (_, i) => ohneSlug(`Titel ${i}`, beleg(YAIBA))))
  } finally {
    console.warn = warnEcht
  }
  pruefe('entdoppeleUndMelde: genau fünf ohne slug, alle genannt, kein „…“', fuenf.length === 1 && (fuenf[0]!.match(/, Kennung \d+\)/g) ?? []).length === 5 && !fuenf[0]!.endsWith('…'), fuenf)
  const viele: string[] = []
  console.warn = (...a: unknown[]) => void viele.push(a.join(' '))
  try {
    entdoppeleUndMelde(Array.from({ length: 7 }, (_, i) => ohneSlug(`Titel ${i}`, beleg(YAIBA))))
  } finally {
    console.warn = warnEcht
  }
  pruefe('entdoppeleUndMelde: sieben ohne slug, genannt werden fünf, der Rest als „…“', viele.length === 1 && viele[0]!.includes(': 7 von 7,') && (viele[0]!.match(/, Kennung \d+\)/g) ?? []).length === 5 && viele[0]!.endsWith('; …'), viele)

  console.log('  Kette des Baus: Verlauf-Eintrag zu einem Titel, den der Bestand nicht mehr kennt')
  const zurueck = festeUhr('2026-12-17T12:00:00Z')
  const gewarnt2: string[] = []
  console.warn = (...a: unknown[]) => void gewarnt2.push(a.join(' '))
  let kette: NewsEintrag[] | undefined
  let roh: NewsEintrag[] = []
  try {
    const alt = { datum: '2026-12-30', art: 'angekuendigt', titelId: 999, name: 'Verschwundener Titel', wurzel: 999, am: '2026-12-10', quelle: `${A2Y}/1/verschwundener-titel/` }
    const zweiter = { ...alt, titelId: 998, wurzel: 998, name: 'Zweiter Verschwundener', am: '2026-12-11' }
    roh = baueNews([], [], [], [], { zuerst: {}, vergangen: { 'r-weg': [alt, zweiter] } } as never, [], [], new Set(), undefined, [])
    kette = entdoppeleUndMelde(belegeFuerAlle(roh, {}))
  } catch (e) {
    wurf = (e as Error).message
  } finally {
    console.warn = warnEcht
    zurueck()
  }
  pruefe('Ausgangslage: der Verlauf liefert Einträge ohne slug', roh.length === 2 && roh.every((e) => !e.slug), roh)
  pruefe('Kette: baueNews → belegeFuerAlle → entdoppeleUndMelde läuft durch', kette?.length === 2, wurf)
  pruefe('Kette: beide Einträge gezählt gemeldet', gewarnt2.length === 1 && gewarnt2[0]!.includes(': 2 von 2,') && gewarnt2[0]!.includes('Verschwundener Titel') && gewarnt2[0]!.includes('998'), gewarnt2)
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nBelege je Anbieter: alles grün')
