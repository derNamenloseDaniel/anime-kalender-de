/**
 * Zusicherungen zu **„Zwei Teile einer Reihe zeigen nie denselben Namen“** (28.12.2026: „Frieren: Nach dem Ende der Reise“ hieß in Datenbank, Kalender,
 * News und Abo für Staffel 1 und 2 gleich), mit festen Titeln und einer Wegwerf-Wurzel:
 * 1. Die Regel (`lib/namens-zusatz.ts`): Staffel, Teil, Nummer oder Untertitel aus dem Originalnamen, sonst das Jahr; nie eine gezählte Staffel.
 * 2. Der Bauschritt (`bau/13-5-namens-zusatz.ts`) erreicht Titeldateien, Saison, Termine und den Speicher; `titleDe` und der Name des Release bleiben.
 * 3. Die Anzeigen: Kachel, Kalender, News, Mail, Teilen-Seite, Discs. Zählung, Suchadresse und Suchnamen bleiben beim Namen aus den Daten.
 * Den echten Bestand prüft `check-namens-zusatz-bestand.ts`. Aufruf: `npx tsx pipeline/check-namens-zusatz.ts`
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expandEvents } from '../shared/logic.ts'
import { weitereAusNews } from '../shared/news-weitere.ts'
import { kartenZusatz, zusatzTrenner } from '../shared/staffel-zusatz.ts'
import { baueNewsKopf } from '../shared/start-koepfe.ts'
import { anzeigeName, grundName } from '../shared/titles.ts'
import type { FranchiseMember, NewsEintrag, Release, ReleaseEvent, Title } from '../shared/types.ts'
import { KachelName } from '../web/src/components/NameMitStaffel.tsx'
import { discAusgabenVon } from '../web/src/components/detail/disc-ausgaben.ts'
import { variantenVon } from '../web/src/components/detail/disc-varianten.ts'
import { kopfTextVon } from '../web/src/components/detail/reihen-namen.ts'
import { EMPTY_FILTERS, titelFuerAnsichtGen } from '../web/src/lib/filters.ts'
import { treibe } from '../web/src/lib/search.ts'
import { staffelMarken } from '../web/src/lib/db-staffel-marke.ts'
import { eigeneNamen } from '../web/src/lib/eigene-namen.ts'
import { gleicheAnzeige, namensZusaetze, terminAnzeige } from './lib/namens-zusatz.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'namens-zusatz-'))
process.env.AK_ROOT = wurzel
const aus = join(wurzel, 'public/data')
mkdirSync(aus, { recursive: true })
symlinkSync(join(process.cwd(), 'data'), join(wurzel, 'data'), 'junction')
const { ergaenzeNamensZusatz } = await import('./bau/13-5-namens-zusatz.ts')
const { offeneTerminSuchen } = await import('./bau/13-3-termin-suchen.ts')
const { baueNews } = await import('./lib/news.ts')
const { titelName, wieImKalender } = await import('./lib/titel-seite.ts')
const { body, head } = await import('./lib/termin-seite.ts')
const { namensIndex } = await import('./bau/ohne-synchro-namen.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const titel = (id: number, titleDe: string | undefined, titleEn: string | undefined, titleRomaji: string | undefined, jpYear: number | undefined, mehr: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, format: 'TV', episodes: 12, genres: [], keywords: [], streams: [], watchLinks: [], dubConfidence: 'low', titleDe, titleEn, titleRomaji, jpYear, franchiseId: 900400, ...mehr }) as Title
/** Der angezeigte Name je Teil, in der Reihenfolge der Eingabe. */
function namen(...teile: Title[]): string[] {
  const zusatz = namensZusaetze(teile)
  return teile.map((t) => anzeigeName({ ...t, namensZusatz: zusatz.get(t.id) }))
}

console.log('\nDie Regel: abgelesen aus dem Originalnamen')
pruefe('Staffel aus dem englischen Namen, der erste Teil bleibt; mit Doppelpunkt im Namen trennt ein Strich', namen(
  titel(900401, 'Frieren: Ende', 'Frieren: End', 'Sousou no Frieren', 2023), titel(900402, 'Frieren: Ende', 'Frieren: End Season 2', 'Sousou no Frieren 2nd Season', 2026),
), ['Frieren: Ende', 'Frieren: Ende - Staffel 2'])
pruefe('Staffel 3 neben einer eigens benannten Staffel 2 heißt Staffel 3, nicht 2', namen(
  titel(900401, 'Miete', 'Rent', 'Kanojo', 2020), titel(900402, 'Miete Staffel 2', 'Rent Season 2', 'Kanojo 2nd Season', 2022), titel(900403, 'Miete', undefined, 'Kanojo 3rd Season', 2023),
), ['Miete', 'Miete Staffel 2', 'Miete: Staffel 3'])
pruefe('Teil 2 einer Staffel: die Staffel steht nicht doppelt da', namen(
  titel(900401, 'Schleim: Staffel 2', 'Slime Season 2', 'Suraimu 2nd Season', 2021), titel(900402, 'Schleim: Staffel 2', 'Slime Season 2 Part 2', 'Suraimu 2nd Season Part 2', 2021),
), ['Schleim: Staffel 2', 'Schleim: Staffel 2 - Teil 2'])
pruefe('eine Staffel im deutschen Namen, die der Originalname anders zählt („II Part 2“): nur der Teil kommt dazu', namen(
  titel(900401, 'Rekord: Staffel 2', 'Record II', undefined, 2023), titel(900402, 'Rekord: Staffel 2', 'Record II Part 2', undefined, 2023),
), ['Rekord: Staffel 2', 'Rekord: Staffel 2 - Teil 2'])
pruefe('ein Teil in Klammern verliert sie', namen(titel(900401, 'Hanako', 'Hanako', undefined, 2024), titel(900402, 'Hanako', 'Hanako (Part 2)', undefined, 2025)), ['Hanako', 'Hanako: Teil 2'])
pruefe('Akzente trennen gleiche Namen nicht', namen(titel(900401, 'Café', 'Cafe', undefined, 2024), titel(900402, 'Café', 'Cafe 2', undefined, 2025)), ['Café', 'Café 2'])
pruefe('der Trenner', [zusatzTrenner('Shy'), zusatzTrenner('Re:Zero')], [': ', ' - '])
pruefe('Teile mit Buchstaben', namen(
  titel(900401, 'Garten: Mord', 'garden Chapter 2 (Murder Part A)', undefined, 2008), titel(900402, 'Garten: Mord', 'garden Chapter 7 (Murder Part B)', undefined, 2009),
), ['Garten: Mord - Teil A', 'Garten: Mord - Teil B'])
pruefe('Nummer am Originalnamen; fremder Name mit Nummer zählt nicht', namen(
  titel(900401, 'Ghoul:re', 'Ghoul:re', 'Guru', 2018), titel(900402, 'Ghoul:re', 'Ghoul:re 2', 'Guru 2', 2018), titel(900403, 'Ghoul:re', undefined, 'Anders 7', 2019),
), ['Ghoul:re (2018)', 'Ghoul:re 2', 'Ghoul:re (2019)'])
pruefe('Untertitel nach genau unserem Namen, Staffel geht vor', namen(
  titel(900401, 'Bleach: Krieg', 'BLEACH: Krieg', undefined, 2022), titel(900402, 'Bleach: Krieg', 'BLEACH: Krieg - The Conflict', undefined, 2024), titel(900403, 'Bleach: Krieg', 'BLEACH: Krieg: Ende', 'Burichi Season 4', 2026),
), ['Bleach: Krieg', 'Bleach: Krieg - The Conflict', 'Bleach: Krieg - Staffel 4'])

console.log('\nDie Regel: Jahr, wo der Originalname nichts nennt')
pruefe('eigenständige Werke bekommen beide das Jahr, keine Staffel', namen(titel(900401, 'Baki', 'Baki the Grappler', 'Grappler Baki (TV)', 2001), titel(900402, 'Baki', 'BAKI', 'Baki', 2018, { format: 'ONA' })), ['Baki (2001)', 'Baki (2018)'])
pruefe('ein späterer Teil ohne Zusatz bleibt nicht nackt neben Staffel 2', namen(titel(900401, 'Shy', 'SHY Season 2', undefined, 2024), titel(900402, 'Shy', 'SHY', undefined, 2025)), ['Shy: Staffel 2', 'Shy (2025)'])
pruefe('gleiches Jahr: Format dazu', namen(titel(900401, undefined, 'Hamelin', undefined, 1996), titel(900402, undefined, 'Hamelin', undefined, 1996, { format: 'MOVIE' })), ['Hamelin (TV, 1996)', 'Hamelin (Film, 1996)'])
pruefe('gleiches Jahr und Format: Untertitel, sonst der ganze Originalname', namen(
  titel(900401, 'Digimon: Der Film', 'Digimon: Our War Game', undefined, 2000), titel(900402, 'Digimon: Der Film', 'Hurricane', undefined, 2000), titel(900403, 'Digimon: Der Film', 'Digimon (Movie)', undefined, 1999),
), ['Digimon: Der Film - Our War Game', 'Digimon: Der Film - Hurricane', 'Digimon: Der Film (1999)'])
pruefe('ein Zusatz ergibt nie den Namen eines dritten Teils', namen(titel(900401, 'Chibi', undefined, 'Chibi', 1990), titel(900402, 'Chibi', undefined, 'Chibi', 1995), titel(900403, 'Chibi (1990)', undefined, undefined, 1990, { format: 'MOVIE' })), ['Chibi (TV, 1990)', 'Chibi (1995)', 'Chibi (1990)'])
pruefe('ohne Jahr kein erfundenes', namen(titel(900401, 'A', undefined, undefined, undefined), titel(900402, 'A', undefined, undefined, undefined, { format: 'MOVIE' })), ['A', 'A'])
pruefe('zwei Stufen vergeben nie denselben Namen', namen(titel(900401, 'Foo', 'Foo: Krieg', undefined, 2001), titel(900402, 'Foo', 'Anders: Krieg', undefined, undefined)), ['Foo: Krieg', 'Foo'])
pruefe('Jahr aus dem Japan-Start, wo `jpYear` fehlt', namen(titel(900401, 'A', undefined, undefined, undefined, { jpStart: '1991-08' }), titel(900402, 'A', undefined, undefined, 2003)), ['A (1991)', 'A (2003)'])
pruefe('ohne jeden Unterschied bleibt der Name (nichts erfunden) und die Prüfung meldet das Paar', [
  namen(titel(900401, 'A', undefined, undefined, 2024), titel(900402, 'A', undefined, undefined, 2024)), gleicheAnzeige([titel(900401, 'A', undefined, undefined, 2024), titel(900402, 'a', undefined, undefined, 2024)]).map((g) => g.map((t) => t.id)),
], [['A', 'A'], [[900401, 900402]]])
pruefe('gleicher Name in verschiedenen Reihen und verschiedene Namen einer Reihe bleiben', namen(titel(900401, 'A', undefined, undefined, 2001), titel(900402, 'A', undefined, undefined, 2002, { franchiseId: 900499 }), titel(900403, 'B', 'B Season 2', undefined, 2003)), ['A', 'A', 'B'])

console.log('\nTermine')
const zweite = titel(900402, 'Fate/Zero', 'Fate/Zero Season 2', undefined, 2012, { namensZusatz: ': Staffel 2' })
const termin = (name: string) => terminAnzeige(name, zweite)
pruefe('gleicher Name bekommt den Zusatz, ein Band behält seine Nummer', [termin('FATE/Zero'), termin('Fate/Zero – Vol. 1')], ['Fate/Zero: Staffel 2', 'Fate/Zero: Staffel 2 – Vol. 1'])
pruefe('nennt der Termin selbst Staffel oder Teil, bleibt er; ein längeres Wort und ein fremder Name auch', ['Fate/Zero – Staffel 2, Vol. 1', 'Fate/Zero Season 2', 'Fate/Zero (2012)', 'Fate/Zero – Teil 2', 'Fate/Zeros', 'Fate/Zero Kai', 'Fate'].map(termin), Array(7).fill(undefined))
pruefe('ein Titel ohne Zusatz ändert keinen Termin', terminAnzeige('Fate/Zero', { ...zweite, namensZusatz: undefined }), undefined)
pruefe('ein Untertitel, den der Termin schon nennt, kommt nicht doppelt', terminAnzeige('Bleach – The Conflict (Box)', titel(900402, 'Bleach', undefined, undefined, 2024, { namensZusatz: ': The Conflict' })), undefined)

console.log('\nBauschritt mit Wegwerf-Wurzel')
const erste = titel(900401, 'Fate/Zero', 'Fate/Zero', undefined, 2011)
const roh = { ...zweite, namensZusatz: undefined }
delete roh.namensZusatz
const dritte = titel(900403, undefined, 'Fate/Zero', undefined, 2030, { ohneSynchro: true })
const schreibe = (datei: string, wert: unknown): void => writeFileSync(join(aus, datei), JSON.stringify(wert))
const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(aus, datei), 'utf8')) as T
schreibe('titles.json', [erste, roh])
schreibe('ohne-synchro.json', [dritte, ...[900411, 900412].map((id) => titel(id, 'Doppelt', undefined, undefined, 2024, { franchiseId: 900410, ohneSynchro: true }))])
schreibe('cartoons.json', [titel(-5, 'Rugrats', undefined, undefined, 1991, { franchiseId: -5 }), titel(-6, 'Rugrats', undefined, undefined, 2021, { franchiseId: -5 })])
schreibe('saison.json', { jp: {}, katalog: [{ id: 900403, titleEn: 'Fate/Zero' }, { id: 900402, titleDe: 'Fate/Zero: Staffel 2' }] })
schreibe('saison-ausblick.json', { katalog: [{ id: 900402, titleDe: 'Fate/Zero' }] })
const release = (slug: string, titleId: number, name: string, mehr: Partial<Release> = {}): Release =>
  ({ slug, titleId, name, platform: 'netflix', releaseType: 'batch', schedule: { firstEpisodeDate: '2999-11-05' }, year: 2999, sources: ['https://example.org/a'], ...mehr }) as Release
const releases = [release('eins', 900401, 'Fate/Zero'), release('zwei', 900402, 'Fate/Zero'), release('fremd', 900499, 'Fate/Zero')]
const events: ReleaseEvent[] = releases.flatMap((r) => expandEvents(r))
const speicher = new Map([[900401, { ...erste }], [900402, { ...roh }]])
const protokoll: string[] = []
const echtesLog = console.log
console.log = (...teile: unknown[]) => void protokoll.push(teile.join(' '))
ergaenzeNamensZusatz({ titles: speicher, releases, events })
console.log = echtesLog
pruefe('Protokoll: Zahlen und das Paar, das nichts Belegtes trennt', protokoll.map((z) => z.replace('[pipeline] ', '')), ['5 gleichnamige Reihenteile mit Zusatz, 2 Release(s) danach benannt', '  ⚠ gleicher Name ohne belegten Unterschied: Doppelt (900411, 900412)'])
pruefe('eine fehlende Titeldatei entsteht nicht', existsSync(join(aus, 'animationsfilme.json')), false)
const gezeigt = (datei: string): string[] => lies<Title[]>(datei).map((t) => anzeigeName(t))
pruefe('titles.json, ohne-synchro.json und cartoons.json tragen den Zusatz, über die Dateien hinweg gerechnet', ['titles.json', 'ohne-synchro.json', 'cartoons.json'].map(gezeigt), [['Fate/Zero (2011)', 'Fate/Zero: Staffel 2'], ['Fate/Zero (2030)', 'Doppelt', 'Doppelt'], ['Rugrats (1991)', 'Rugrats (2021)']])
pruefe('der deutsche Titel in den Daten bleibt', lies<Title[]>('titles.json').map((t) => t.titleDe), ['Fate/Zero', 'Fate/Zero'])
pruefe('Saison: Zusatz am gleichen Namen, ein schon benannter Eintrag bekommt ihn nicht doppelt', [lies<{ katalog: Title[] }>('saison.json'), lies<{ katalog: Title[] }>('saison-ausblick.json')].map((s) => s.katalog.map((t) => anzeigeName(t))), [['Fate/Zero (2030)', 'Fate/Zero: Staffel 2'], ['Fate/Zero: Staffel 2']])
pruefe('die Titel im Speicher (News) tragen ihn auch', [...speicher.values()].map((t) => anzeigeName(t)), ['Fate/Zero (2011)', 'Fate/Zero: Staffel 2'])
pruefe('Termine im Kalender heißen wie der Titel, ein Termin eines anderen Titels bleibt', events.map((e) => e.name), ['Fate/Zero (2011)', 'Fate/Zero: Staffel 2', 'Fate/Zero'])
pruefe('der Name des Release bleibt, `anzeige` trägt den neuen; daraus entstehen dieselben Termine', [releases.map((r) => r.name), releases.flatMap((r) => expandEvents(r)).map((e) => e.name)], [['Fate/Zero', 'Fate/Zero', 'Fate/Zero'], events.map((e) => e.name)])

rmSync(join(aus, 'saison-ausblick.json'))
console.log = () => undefined
ergaenzeNamensZusatz({ titles: speicher, releases: [], events: [] })
console.log = echtesLog
pruefe('zweiter Lauf: nichts doppelt, ohne Saison-Datei kein Abbruch', [gezeigt('titles.json'), existsSync(join(aus, 'saison-ausblick.json'))], [['Fate/Zero (2011)', 'Fate/Zero: Staffel 2'], false])

console.log('\nAnzeigen')
const ohne = (t: Title): Title => ({ ...t, namensZusatz: undefined })
const [a, b] = lies<Title[]>('titles.json') as [Title, Title]
const teileVon = (titles: Title[], von: number[]): [string, (string | undefined)[]][] =>
  baueNews(titles, von.map((id) => release(`n${id}`, id, 'Probe', { platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'weekly' })), [], [], { zuerst: {} }).map((e) => [e.titel, e.meldungen.map((m) => m.teil)])
const kopf = titel(900400, 'Baki', undefined, undefined, 2001, { namensZusatz: ' (2001)' })
const neu = titel(900402, 'Baki', undefined, undefined, 2018, { namensZusatz: ' (2018)' })
const staffel2 = { ...neu, namensZusatz: ': Staffel 2' }
const ganz = baueNews([kopf, neu], [900400, 900402].map((id) => release(`n${id}`, id, 'Probe', { platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'weekly' })), [], [], { zuerst: {} })[0]!
pruefe('News: jeder Teil trägt Kennung und Art, der Kopf allein keine Kennung', [ganz.meldungen.map((m) => [m.art, m.teilId]), baueNews([kopf], [release('n1', 900400, 'Probe', { platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'weekly' })], [], [], { zuerst: {} })[0]!.meldungen.map((m) => 'teilId' in m)], [[['angekuendigt', 900400], ['angekuendigt', 900402]], [false]])
pruefe('News: Eintrag der Reihe nennt den Teil', teileVon([{ ...kopf, namensZusatz: undefined }, staffel2], [900402]), [['Baki', ['Staffel 2']]])
pruefe('News: ein Jahr allein ist kein Teilname', teileVon([kopf, neu], [900402]), [['Baki', ['Baki (2018)']]])
pruefe('News: Meldung nur zum Kopf heißt wie er', teileVon([kopf, neu], [900400]), [['Baki (2001)', [undefined]]])
pruefe('News: Meldungen zu beiden nennen beide', teileVon([kopf, neu], [900400, 900402]), [['Baki', ['Baki (2001)', 'Baki (2018)']]])
const auchBei = (teil?: string) => weitereAusNews([{ am: '2026-12-28', titelId: 1, titel: 'Baki', slug: 'b', meldungen: [{ art: 'neu', weiterer: true, platform: 'netflix', teil }] }] as unknown as NewsEintrag[])[0]!.name
pruefe('Mail und Push: Reihe und Teil, mit Jahr nur der Name', [auchBei(), auchBei('Staffel 2'), auchBei('Baki (2018)')], ['Baki', 'Baki – Staffel 2', 'Baki (2018)'])
pruefe('Karte: Jahr und Format am Ende gehören zum Zusatz, eine andere Klammer nicht', ['Baki (2018)', 'A (Film, 1996)', 'A: Staffel 2', 'A (Teil)'].map((n) => kartenZusatz(n).zusatz), ['(2018)', '(Film, 1996)', 'Staffel 2', ''])
/** Die Stücke, aus denen die Kachel den Namen zeigt; nur das erste wird gekürzt. */
const stuecke = (name: string): string[] => [...renderToStaticMarkup(createElement(KachelName, { name, zeige: (text) => `[${text}]` })).matchAll(/\[([^\]]*)\]/g)].map((m) => m[1]!)
const lang = 'x'.repeat(30)
pruefe('Kachel: ein langer Name kürzt nur den Kopf, Staffel und Jahr bleiben', [stuecke(`${lang}: Staffel 2`), stuecke(`${lang} Reihe (2018)`)], [[`${lang}:`, 'Staffel 2'], [`${lang} Reihe`, '(2018)']])
pruefe('Kachel: bis 40 Zeichen und ohne Zusatz ein Stück', [stuecke(`${lang.slice(1)}: Staffel 2`), stuecke(`${lang} ohne einen Zusatz`)], [[`${lang.slice(1)}: Staffel 2`], [`${lang} ohne einen Zusatz`]])
pruefe('Titel der Teilen-Seite', titelName(b), 'Fate/Zero: Staffel 2')
const [ersterTermin, zweiterTermin] = wieImKalender([releases[2]!, releases[1]!]) as [Release, Release]
pruefe('Teilen-Seite: ein Release ohne eigenen Namen im Kalender bleibt', ersterTermin, releases[2])
const umfeld = { aehnlichHtml: '', brotkrumen: '', daten: '' } as unknown as Parameters<typeof head>[5]
const mitDeutsch = { ...b, streams: [{ platform: 'netflix', url: 'https://example.org/n', dub: true }] } as Title
const kopfHtml = head(zweiterTermin, mitDeutsch, '2999-01-01', 7, '7', umfeld)
const seite = body(zweiterTermin, mitDeutsch, undefined, '2999-01-01', [releases[1]!], 7, '7', umfeld)
pruefe('Teilen-Seite mit Termin: Titel, Überschrift und Zwischenzeilen nennen den Teil', [
  /<title>(Fate.Zero: Staffel 2)/.exec(kopfHtml)?.[1], /<h1[^>]*>([^<]*)/.exec(seite)?.[1], /Weitere Ausgaben von ([^<]*)/.exec(seite)?.[1], /Wo ([^<]*) auf Deutsch läuft/.exec(seite)?.[1],
], Array(4).fill('Fate/Zero: Staffel 2'))
pruefe('Kino-Karussell der News und Namensindex tragen den Zusatz', [baueNewsKopf([b], [release('k', 900402, 'x', { platform: 'kino' })], [], { generatedAt: '2026-12-28' }).titles[0]?.namensZusatz, namensIndex([b])[0]!.namensZusatz], [': Staffel 2', ': Staffel 2'])
/** Der Kopf des Panels („Reihe · Teil“) zum ersten Titel; die Reihe besteht aus allen. */
function panel(...reihe: Title[]): string {
  const teile = reihe.map((t): FranchiseMember => ({ id: t.id, name: grundName(t), format: t.format, jpYear: t.jpYear }))
  return kopfTextVon(reihe[0]!, teile, teile, { titleById: new Map(reihe.map((t) => [t.id, t])) })
}
const film = (id: number, name: string, jahr: number, namensZusatz?: string): Title => titel(id, name, undefined, undefined, jahr, { format: 'MOVIE', namensZusatz })
pruefe('Panel: nur das Jahr trennt, es steht am Namen', panel(film(900402, 'Spriggan', 1998, ' (1998)'), film(900403, 'Spriggan', 2022, ' (2022)')), 'Spriggan (1998)')
pruefe('Panel: eigenständige Serien heißen mit Jahr, nicht „Staffel 2“', panel(titel(900402, 'Rugrats', undefined, undefined, 2021, { namensZusatz: ' (2021)' }), titel(900401, 'Rugrats', undefined, undefined, 1991)), 'Rugrats (2021)')
const mitQuelle = [titel(900402, 'Baki', undefined, undefined, 2018, { namensZusatz: ' (2018)' }), titel(900403, 'Baki Saga', undefined, undefined, 2020)]
const gezaehlt = mitQuelle.map((t, k): FranchiseMember => ({ id: t.id, name: grundName(t), format: 'TV', jpYear: t.jpYear, staffelQuelle: k + 1 }))
const imKopf = (t: Title): string => kopfTextVon(t, gezaehlt, gezaehlt, { titleById: new Map(mitQuelle.map((x) => [x.id, x])) })
pruefe('Panel: das Jahr löst eine abgezählte Staffel ab', [imKopf(mitQuelle[0]!), imKopf(ohne(mitQuelle[0]!))], ['Baki (2018)', 'Baki · Staffel 1'])
pruefe('Panel: heißt der Teil wie die Reihe, steht der Zusatz als Teilname', panel(film(900402, 'Bleach', 2024, ': The Conflict'), film(900401, 'Bleach', 2022)), 'Bleach · The Conflict')
pruefe('Panel: eine bloße Nummer bleibt beim Namen', panel(film(900402, 'Gantz', 2024, ' 2'), film(900401, 'Gantz', 2022)), 'Gantz · Gantz 2')
pruefe('Panel: Zusatz hinter einem eigenen Teilnamen', panel(film(900402, 'Fate: Blade', 2010, ' (2010)'), film(900401, 'Fate', 2006), film(900403, 'Fate: Blade', 2014)), 'Fate · Blade (2010)')
pruefe('Panel: ohne Zusatz wie bisher', panel(film(900402, 'Fate: Blade', 2010), film(900401, 'Fate', 2006)), 'Fate · Blade')
const disc = release('d', 900402, 'Fate/Zero – Vol. 2', { platform: 'disc', releaseType: 'disc', edition: 'Blu-ray' })
pruefe('Disc-Zeile im Panel: der Reihenname fällt weiter weg', [discAusgabenVon([], [disc], b).map((x) => x.name), variantenVon(discAusgabenVon([], [disc], b), grundName(b)).map((v) => v.name)], [['Vol. 2'], ['Vol. 2']])

console.log('\nUnverändert: Zählung, Suchadresse, Suche')
pruefe('Staffelmarken zählen wie ohne Zusatz', [...staffelMarken([kopf, neu])], [...staffelMarken([ohne(kopf), ohne(neu)])])
const suche = (t: Title) => offeneTerminSuchen([release('p', 900402, 'x', { platform: 'primevideo' })], [t])
pruefe('die Suchadresse bei Prime bleibt', suche(b), suche(ohne(b)))
pruefe('die Suche kennt den alten Namen weiter und den gezeigten dazu', [eigeneNamen(b), eigeneNamen(a)[0]], [['Fate/Zero', 'Fate/Zero Season 2', 'Fate/Zero: Staffel 2'], 'Fate/Zero'])

const datensatz = { titleById: new Map(), releasesByTitle: new Map(), releases: [], events: [] } as unknown as Parameters<typeof titelFuerAnsichtGen>[1]
const gesucht = (titles: Title[], search: string, gruppiert: boolean): number[] => treibe(titelFuerAnsichtGen(titles, datensatz, { ...EMPTY_FILTERS, search }, '2026-12-28', new Set(), gruppiert)).liste.map((t) => t.id)
const reihe = [titel(900401, 'Arena', undefined, undefined, 2001, { namensZusatz: ' (2001)' }), titel(900402, 'Arena', undefined, undefined, 2018, { namensZusatz: ' (2018)' }), titel(900403, 'Arena Kai', undefined, undefined, 2019)]
for (const gruppiert of [false, true]) pruefe(`Suche nach dem alten Namen: dieselben Treffer in derselben Reihenfolge (${gruppiert ? 'Reihen' : 'einzeln'})`, gesucht(reihe, 'arena', gruppiert), gesucht(reihe.map(ohne), 'arena', gruppiert))
pruefe('Suche nach dem gezeigten Namen findet genau ihn', gesucht(reihe, 'Arena (2018)', false), [900402])

rmSync(wurzel, { recursive: true, force: true })
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nGleichnamige Reihenteile sind unterscheidbar.')
