/**
 * Zusicherungen zum schnellen Start der Reiter (26.12.2026): Saison, News, „Verpasst?“, Entdecken und Abo zeichnen ohne den vollen Datensatz, auch unter ihrer
 * echten Adresse (`/saison/`), und zeigen dasselbe wie mit ihm.
 * 1. Schnitt (`shared/start-koepfe.ts`): Karussell und Ausblendung der News rechnen aus der Kopfdatei wie aus dem vollen Bestand; das Mosaik von „Entdecken“ trägt
 *    dieselben Cover in derselben Reihenfolge. Der Seitenbau schreibt die Dateien nur, wenn ihre Quellen da sind.
 * 2. Vorladen (`tools/vite-vorladen.ts`): Das Skript läuft in einer Kulisse; Pfad und Raute ergeben dieselbe Wahl. Pakete und größtes Bild kommen mit.
 * 3. Weiche (`web/src/lib/ansicht-start.ts`): wer aus der Kopfdatei startet, was ein Fehler bewirkt, wie lange Daten auf ihr Paket warten.
 * 4. Saison: Kopfdatei und voller Bestand ergeben dieselbe Reihenfolge, auch wenn jede Stufe vorkommt.
 * Die echte Anzeige prüft `check-ansicht-start-anzeige.ts`. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-ansicht-start.ts`.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import type { EmpfehlungsDatei } from '../shared/empfehlung-pool.ts'
import { einstiegeOhneEcchi } from '../shared/entdecken-mosaik.ts'
import { kinoFilmeAus } from '../shared/kino-filme.ts'
import { NEWS_TAGE, newsAussage, newsFenster } from '../shared/news-fenster.ts'
import { baueSaisonKopf } from '../shared/saison-kopf-bau.ts'
import { baueEntdeckenKopf, baueNewsKopf } from '../shared/start-koepfe.ts'
import type { NewsEintrag, Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { eigeneKennungen, uebersetzteKopie } from '../tools/vite-kennungen.ts'
import { ansichtPakete, type Paket } from '../tools/vite-vorladen-pakete.ts'
import { kopfAnsichtBilder } from '../tools/vite-vorladen-bilder.ts'
import { BANNER_KACHEL_SIZES } from '../web/src/lib/news-bild.ts'
import { ohneReiterListen, vorladeSkript } from '../tools/vite-vorladen.ts'
import { TITEL_BLOCK } from '../tools/vite-vorladen-titel.ts'
import { aufmacherAus } from '../shared/news-aufmacher.ts'
import { erstReicht, fuegeEin, zaehleErst } from '../shared/news-teil.ts'
import { teileNewsKopf } from './lib/news-kopf-teilen.ts'
import { ergaenzeStartKoepfe } from './lib/start-koepfe.ts'

const g = globalThis as Record<string, unknown>
const speicher = new Map<string, string>()
g.localStorage = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }
const fenster: Record<string, unknown> = { localStorage: g.localStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true, setTimeout, clearTimeout }
g.window = fenster

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const { baueDataset } = await import('../web/src/lib/data.ts')
const { kinoFilme } = await import('../web/src/lib/kino-filme.ts')
const { ohneAusgeblendete } = await import('../web/src/lib/ecchi.ts')
const { ohneEingeordnete, verlaeufeAus } = await import('../web/src/lib/news-verlauf.ts')
const { ansichtLage, ansichtStartFuer, listeBrauchtVoll, mitPaket, PAKET_GEDULD_MS } = await import('../web/src/lib/ansicht-start.ts')
const { zeilenDerSaison } = await import('../web/src/lib/saison.ts')
const { EMPTY_FILTERS, titelFuerAnsichtGen } = await import('../web/src/lib/filters.ts')

const HEUTE = '2026-12-26'
const MORGEN = '2026-12-27'
const tmdb = (n: string): string => `https://image.tmdb.org/t/p/w500/${n}.jpg`
const titel = (id: number, mehr: object = {}): Title => ({ id, slug: String(id), titleDe: `Titel ${id}`, format: 'TV', genres: ['Action'], keywords: [], streams: [], coverImage: tmdb(String(id)), ...mehr }) as unknown as Title
const release = (titleId: number, platform: string, firstEpisodeDate: string, mehr: object = {}): Release => ({ slug: `r-${titleId}-${firstEpisodeDate}`, titleId, name: `R ${titleId}`, platform, releaseType: 'movie', sources: [], schedule: { firstEpisodeDate }, ...mehr }) as unknown as Release
const META = { genres: ['Action', 'Ecchi'], titleCount: 9 } as never

/* 900001 läuft im Kino, 900002 startet morgen, 900003 lief vor Monaten, 900004 Ecchi im Kino, 900005 Ecchi mit Meldung, 900006 Ecchi ohne Meldung, 900007 mit Meldung, kein Kino. */
const KERN = [titel(900007), titel(900002), titel(900005, { genres: ['Ecchi'] }), titel(900001), titel(900006, { genres: ['Ecchi'] }), titel(900003), titel(900004, { genres: ['Ecchi'] })]
const RELEASES = [release(900007, 'netflix', '2026-12-20'), release(900003, 'kino', '2026-06-01'), release(900002, 'kino', MORGEN), release(900001, 'kino', '2026-12-10'), release(900004, 'kino', '2026-12-15'), release(900099, 'kino', '2026-12-25')]
const meldung = (titelId: number, am: string, ...meldungen: object[]): NewsEintrag => ({ titelId, am, titel: `Titel ${titelId}`, slug: String(titelId), meldungen }) as unknown as NewsEintrag
const NEWS = [meldung(900007, HEUTE), meldung(900005, HEUTE), meldung(900098, '2026-12-20')]
const STAND = { generatedAt: `${HEUTE}T03:00:00Z` }
const newsKopf = baueNewsKopf(KERN, RELEASES, NEWS, STAND)

console.log('\nSchnitt: News')
{
  const voll = baueDataset(KERN, RELEASES, [], META)
  const klein = baueDataset(newsKopf.titles, newsKopf.releases, [], META)
  for (const [tag, soll] of [[HEUTE, [900001, 900002]], [MORGEN, [900001, 900002]], ['2027-01-20', [900002]], ['2026-06-10', [900003, 900001, 900002]]] as const) {
    const ids = kinoFilme(klein, tag).map((f) => f.titelId)
    pruefe(`Karussell am ${tag}: dieselben Filme in derselben Reihenfolge wie aus dem vollen Bestand`, gleich(ids, soll) && gleich(kinoFilme(klein, tag), kinoFilme(voll, tag)), ids)
  }
  const sichtbar = ohneAusgeblendete(NEWS, klein.titleById).map((n) => n.titelId)
  pruefe('Meldungen zu ausgeblendeten Titeln (Ecchi) fehlen, alle anderen stehen da', gleich(sichtbar, [900007, 900098]) && gleich(sichtbar, ohneAusgeblendete(NEWS, voll.titleById).map((n) => n.titelId)), sichtbar)
  pruefe('mit: Kinotitel und gemeldete Ecchi-Titel, ohne: alles Übrige', gleich(newsKopf.titles.map((t) => t.id), [900002, 900005, 900001, 900003, 900004]), newsKopf.titles.map((t) => t.id))
  const beleg = { url: 'https://x.test/a', name: 'x.test', veroeffentlichtAm: '2026-12-24' }
  const mitBeleg = baueNewsKopf(KERN, [], [meldung(900007, HEUTE, { art: 'neu', quelle: 'q', belege: [{ ...beleg, bild: 'b.webp', markierung: [1], erstGeprueftAm: 'x' }] }, { art: 'disc' })], STAND).news![0]!
  pruefe('Belege ohne Bild und Prüfdaten, alles andere bleibt', gleich(mitBeleg.meldungen, [{ art: 'neu', quelle: 'q', belege: [{ url: beleg.url, name: beleg.name, veroeffentlichtAm: beleg.veroeffentlichtAm }] }, { art: 'disc' }]), mitBeleg.meldungen)
  const ohneTag = baueNewsKopf(KERN, [], [meldung(900007, HEUTE, { art: 'disc', belege: [{ ...beleg, tagOffen: true, bild: 'b.webp' }] })], STAND).news![0]!
  pruefe('ein Beleg ohne den Tag bleibt als solcher kenntlich (sonst stünde „laut …“ beim Öffnen)', gleich(ohneTag.meldungen, [{ art: 'disc', belege: [{ ...beleg, tagOffen: true }] }]), ohneTag.meldungen)
  pruefe('nur Kino-Releases', newsKopf.releases.length === 5 && newsKopf.releases.every((r) => r.platform === 'kino'))
  const reich = titel(900001, { slug: 'film-1', titleEn: 'En', titleRomaji: 'Ro', studios: ['S'], watchLinks: [{ url: 'https://x' }], bannerImage: 'b.jpg' })
  const klein1 = baueNewsKopf([reich], [release(900001, 'kino', HEUTE, { sources: ['https://x'], quellen: [{ url: 'https://x' }], cinemaUntil: MORGEN, sprache: 'de', year: 2026 })], [], STAND)
  pruefe('ein Kinotitel trägt nur Cover, Namen und Genres', gleich(klein1.titles, [{ id: 900001, slug: 'film-1', genres: ['Action'], keywords: [], streams: [], dubConfidence: 'low', coverImage: tmdb('900001'), titleDe: 'Titel 900001', titleEn: 'En', titleRomaji: 'Ro' }]), klein1.titles)
  pruefe('… sein Release Start, letzten Spieltag und Sprache, ohne Belege', gleich(klein1.releases, [{ slug: `r-900001-${HEUTE}`, titleId: 900001, name: 'R 900001', year: 2026, platform: 'kino', releaseType: 'movie', sources: [], schedule: { firstEpisodeDate: HEUTE }, cinemaUntil: MORGEN, sprache: 'de' }]), klein1.releases)
}

console.log('\nSchnitt: Meldungen (`shared/news-fenster.ts`)')
{
  const verschoben = (datum: string, neu?: string) => ({ art: 'angekuendigt', release: 'r', datum, ...(neu ? { ersetzt: { datum: neu } } : {}) })
  /* 900011: heute gemeldet, löst eine alte Meldung ab, die ihrerseits eine noch ältere ablöste. 900012: alt, ohne Bezug. 900013: dieselbe Aussage bei einem anderen Titel. 900014 und 900017: am ersten Tag des Fensters (900017 ohne Release, nur sein Tag hält ihn), 900015 am Tag davor; ohne Release löst nichts etwas ab, die alte Meldung zu 900014 zählt nicht. Eine andere Art zum selben Titel und Release (Disc) auch nicht. */
  const alle = [
    meldung(900011, HEUTE, verschoben('2027-03-01')), meldung(900014, '2026-12-12', { art: 'neu', platform: 'netflix' }, { art: 'angekuendigt', release: 's', datum: '2027-04-01' }), meldung(900017, '2026-12-12', { art: 'neu', platform: 'joyn' }), meldung(900015, '2026-12-11', { art: 'neu', platform: 'netflix' }),
    meldung(900011, '2026-11-20', verschoben('2027-02-01', '2027-03-01')), meldung(900012, '2026-11-10', verschoben('2027-01-01')), meldung(900011, '2026-10-01', verschoben('2027-01-01', '2027-02-01')),
    meldung(900013, '2026-10-01', { art: 'disc', release: 'r' }), meldung(900016, '2026-09-01', { art: 'neu', platform: 'joyn' }), meldung(900014, '2026-09-01', { art: 'neu', platform: 'joyn' }),
    meldung(900014, '2026-08-01', { art: 'angekuendigt', release: 's', datum: '2027-03-15', ersetzt: { datum: '2027-04-01' } }), meldung(900011, '2026-08-01', { art: 'disc', release: 'r' }),
  ]
  const auswahl = newsFenster(alle, HEUTE)
  pruefe('14 Tage, der erste Tag eingeschlossen, dazu die Vorgänger einer gezeigten Meldung', gleich(auswahl.map((e) => `${e.titelId} ${e.am}`), [`900011 ${HEUTE}`, '900014 2026-12-12', '900017 2026-12-12', '900011 2026-11-20', '900011 2026-10-01', '900014 2026-08-01']), auswahl.map((e) => `${e.titelId} ${e.am}`))
  for (const tag of [HEUTE, '2027-01-02']) {
    const ab = tag === HEUTE ? '2026-12-12' : '2026-12-19'
    const seite = (liste: NewsEintrag[]) => {
      const v = verlaeufeAus(liste)
      const sichtbar = ohneEingeordnete(liste.filter((e) => e.am >= ab), v.eingeordnet)
      return sichtbar.map((e) => ({ e, verlauf: e.meldungen.map((m) => v.vorgaenger.get(m)) }))
    }
    pruefe(`am ${tag} zeigt die Seite aus dem Ausschnitt dieselben Meldungen mit demselben Verlauf wie aus allen`, gleich(seite(auswahl), seite(alle)) && gleich(seite(alle)[0]?.verlauf[0]?.map((v) => [v.m.datum, v.am, v.ueberholtAm]), [['2027-02-01', '2026-11-20', HEUTE], ['2027-01-01', '2026-10-01', '2026-11-20']]), seite(auswahl))
  }
  pruefe('dieselbe Aussage: Teil (sonst Titel), Release und Art', NEWS_TAGE === 14 && newsAussage({ titelId: 7 }, { art: 'disc', release: 'r' } as never) === '7|r|disc' && newsAussage({ titelId: 7 }, { art: 'neu', teilId: 8 } as never) === '8||neu')
  const kopf = baueNewsKopf([titel(900012, { genres: ['Ecchi'] }), titel(900014, { genres: ['Ecchi'] })], [], alle, STAND)
  pruefe('die Kopfdatei trägt den Ausschnitt bis zum Stand der Daten und nur dessen Ecchi-Titel', gleich(kopf.news, auswahl) && kopf.titles.map((t) => t.id).join() === '900014', [kopf.news?.length, kopf.titles.map((t) => t.id)])
}

console.log('\nSchnitt: der Anfang der News (`pipeline/lib/news-kopf-teilen.ts`)')
{
  const kino = (datum: string, mehr: object = {}) => ({ art: 'kino', platform: 'kino', datum, ...mehr })
  const e = (id: number, am: string, beliebt: number, ...m: object[]) => ({ ...meldung(id, am, ...m), beliebt }) as NewsEintrag
  const ECCHI = [900021, 900022]
  /* Neueste Ausgabe ist der 25.12.: Vom 26. gibt es nur einen Ecchi-Titel (900021). Groß stehen 900031 bis 900034 aus älteren Tagen; am 27. ist der Termin von 900031 vorbei, 900035 rückt nach. 900022 (Ecchi) steht nur groß, wenn jemand Ecchi zeigt.
     900036 löst am 25.12. eine Meldung vom 14.12. ab, die am 14. nicht mehr mitzählt. 900037 liegt vor dem Fenster und gehört zu nichts. */
  const alle = [
    e(900021, '2026-12-26', 40, kino('2027-01-05')), e(900040, '2026-12-25', 0, { art: 'disc' }, { art: 'neu', platform: 'joyn', weiterer: true }), e(900036, '2026-12-25', 0, { art: 'folgen', release: 'r', datum: '2027-02-01' }),
    e(900041, '2026-12-24', 0, { art: 'disc' }), e(900031, '2026-12-23', 40, kino(HEUTE)), e(900032, '2026-12-23', 39, kino('2027-01-06')), e(900022, '2026-12-22', 40, { art: 'angekuendigt', platform: 'netflix', datum: '2027-01-06' }, { art: 'disc' }),
    e(900033, '2026-12-20', 38, { art: 'angekuendigt', platform: 'netflix', datum: '2027-01-07' }), e(900034, '2026-12-19', 37, { art: 'angekuendigt', platform: 'netflix', datum: '2027-01-08' }), e(900035, '2026-12-18', 36, kino('2027-01-09')),
    e(900036, '2026-12-14', 0, { art: 'folgen', release: 'r', datum: '2027-01-01', ersetzt: { datum: '2027-02-01' } }), e(900042, '2026-12-12', 0, { art: 'disc' }), e(900037, '2026-11-01', 0, { art: 'disc' }),
  ]
  const ganz = { titles: [titel(900001), ...[...ECCHI, 900023].map((id) => titel(id, { genres: ['Ecchi'] })), titel(900002)], releases: [release(900001, 'kino', '2026-12-20'), release(900002, 'kino', MORGEN), release(900021, 'kino', MORGEN), release(900099, 'kino', MORGEN)], news: alle }
  const { kopf, rest } = teileNewsKopf(ganz, HEUTE)
  const erst = kopf.erst!
  pruefe('im Anfang: ab der neuesten sichtbaren Ausgabe alles, die großen Kacheln beider Tage, der Verlauf', gleich(kopf.news!.map((n) => `${n.titelId} ${n.am.slice(8)}`), ['900021 26', '900040 25', '900036 25', '900031 23', '900032 23', '900022 22', '900033 20', '900034 19', '900035 18', '900036 14']), kopf.news!.map((n) => `${n.titelId} ${n.am.slice(8)}`))
  pruefe('… und nur die Ecchi-Titel davon, kein Release', gleich(kopf.titles.map((t) => t.id), [900021, 900022]) && kopf.releases.length === 0, kopf.titles.map((t) => t.id))
  pruefe('… der Rest trägt alles andere, beides zusammen ist die ganze Liste in ihrer Reihenfolge', gleich(rest!.news!.map((n) => n.titelId), [900041, 900042, 900037]) && gleich(fuegeEin(kopf.news!, rest!.news!, erst.plaetze), alle) && gleich(rest!.titles, ganz.titles) && gleich(rest!.releases, ganz.releases), rest!.news!.map((n) => n.titelId))
  pruefe('gilt am Tag des Baus und am Tag danach', [erst.von, erst.bis, erst.ab].join() === '2026-12-26,2026-12-27,2026-12-25' && gleich(['2026-12-25', HEUTE, MORGEN, '2026-12-28'].map((t) => erstReicht(erst, t)), [false, true, true, false]))
  pruefe('zählt die Filme des Karussells ohne Ecchi und ohne unbekannte Titel', erst.kino === 2, erst.kino)
  for (const tag of [HEUTE, MORGEN]) for (const weg of [new Set<number>(), new Set(ECCHI)]) {
    const grosse = (liste: NewsEintrag[]) => aufmacherAus(liste, tag, (id) => weg.has(id)).map((a) => a.e.titelId)
    pruefe(`dieselben großen Kacheln wie aus allen Meldungen (${tag}, Ecchi ${weg.size ? 'aus' : 'an'})`, gleich(grosse(kopf.news!), grosse(alle)) && grosse(alle).length === 4, [grosse(kopf.news!), grosse(alle)])
  }
  pruefe('… und sie unterscheiden sich zwischen den Tagen', !gleich(aufmacherAus(alle, HEUTE).map((a) => a.e.titelId), aufmacherAus(alle, MORGEN).map((a) => a.e.titelId)))
  const zahl = (grenze: string, mitEcchi: boolean) => Object.fromEntries([...zaehleErst(erst, grenze, mitEcchi)].sort())
  pruefe('Zahlen an den Filtern: jede Meldung im Fenster, ohne die abgelöste und ohne Ecchi', gleich(zahl('2026-12-12', false), { angekuendigt: 2, disc: 3, folgen: 1, kino: 3, neuBei: 1 }), zahl('2026-12-12', false))
  pruefe('… mit Ecchi deren dazu', gleich(zahl('2026-12-12', true), { angekuendigt: 3, disc: 4, folgen: 1, kino: 4, neuBei: 1 }), zahl('2026-12-12', true))
  pruefe('… am Tag danach fällt der älteste Tag heraus', gleich(zahl('2026-12-13', false), { angekuendigt: 2, disc: 2, folgen: 1, kino: 3, neuBei: 1 }), zahl('2026-12-13', false))
  const nurEcchi = { ...ganz, news: alle.filter((n) => ECCHI.includes(n.titelId)) }
  pruefe('ohne sichtbare Meldung bleibt die Datei ganz', teileNewsKopf(nurEcchi, HEUTE).kopf === nurEcchi && teileNewsKopf(nurEcchi, HEUTE).rest === undefined && teileNewsKopf({ ...ganz, news: [] }, HEUTE).rest === undefined)
}

console.log('\nAuswahl der Kinofilme (`shared/kino-filme.ts`)')
{
  const filme = (...r: Release[]) => kinoFilmeAus(r, HEUTE).map((f) => `${f.titelId} ${f.start}${f.bis ? ` bis ${f.bis}` : ''}`)
  const k = (id: number, tag: string, cinemaUntil?: string) => release(id, 'kino', tag, { cinemaUntil })
  pruefe('28 Tage nach dem Start noch dabei, am 29. nicht mehr', gleich(filme(k(1, '2026-11-28'), k(2, '2026-11-27')), ['1 2026-11-28']), filme(k(1, '2026-11-28'), k(2, '2026-11-27')))
  pruefe('ein belegter letzter Spieltag geht vor: heute noch dabei, gestern vorbei', gleich(filme(k(1, '2026-01-01', HEUTE), k(2, '2026-12-20', '2026-12-25')), [`1 2026-01-01 bis ${HEUTE}`]))
  pruefe('laufende zuerst, der jüngste vorn; dann kommende, der nächste vorn; ein Start heute zählt als kommend', gleich(filme(k(5, '2027-02-01'), k(1, '2026-12-05'), k(4, HEUTE), k(2, '2026-12-20'), k(6, '2027-01-02')), ['2 2026-12-20', '1 2026-12-05', `4 ${HEUTE}`, '6 2027-01-02', '5 2027-02-01']))
  pruefe('mehrere Termine: der laufende vor dem kommenden, gleich in welcher Reihenfolge', gleich(filme(k(1, '2027-01-09'), k(1, '2026-12-20')), ['1 2026-12-20']) && gleich(filme(k(1, '2026-12-20'), k(1, '2027-01-09')), ['1 2026-12-20']))
  pruefe('zwei laufende: der jüngere; zwei kommende: der nähere', gleich(filme(k(1, '2026-12-05'), k(1, '2026-12-20'), k(1, '2026-12-10')), ['1 2026-12-20']) && gleich(filme(k(1, '2027-02-01'), k(1, '2027-01-09'), k(1, '2027-01-20')), ['1 2027-01-09']))
  pruefe('… auch wenn die Datei andersherum steht', gleich(filme(k(2, '2026-12-20'), k(1, '2026-12-05'), k(6, '2027-01-02'), k(5, '2027-02-01')), ['2 2026-12-20', '1 2026-12-05', '6 2027-01-02', '5 2027-02-01']))
  pruefe('ein Start heute ist noch kein laufender Film: der laufende gewinnt, gleich in welcher Reihenfolge', gleich(filme(k(1, HEUTE), k(1, '2026-12-20')), ['1 2026-12-20']) && gleich(filme(k(1, '2026-12-20'), k(1, HEUTE)), ['1 2026-12-20']))
  pruefe('bei gleichem Start bleibt der erste Eintrag', gleich(filme(k(1, '2026-12-20', '2027-01-10'), k(1, '2026-12-20')), ['1 2026-12-20 bis 2027-01-10']) && gleich(filme(k(1, '2027-01-09', '2027-01-10'), k(1, '2027-01-09')), ['1 2027-01-09 bis 2027-01-10']))
  pruefe('ohne Datum und außerhalb des Kinos: nichts', filme(release(1, 'netflix', '2026-12-20'), { ...k(2, HEUTE), schedule: undefined } as never).length === 0)
}

/* 48 Einstiege, jeder zweite kommt ins Mosaik (24); der erste ist Ecchi und zählt nicht mit. */
const einstieg = (id: number, g_: number[]) => ({ id, n: `T ${id}`, g: g_, k: [], p: [['netflix']] })
const POOL = { pool: 49, genres: ['Ecchi', 'Action'], keywords: [], einstiege: [einstieg(900100, [0]), ...Array.from({ length: 48 }, (_, i) => einstieg(900101 + i, [1]))], reihe: {} } as unknown as EmpfehlungsDatei
const SOLL_MOSAIK = Array.from({ length: 24 }, (_, i) => 900101 + 2 * i)
/* `titles.json` in anderer Reihenfolge; 900103 trägt im Kern ein anderes Cover, 900105 fehlt dort ganz (nur im Kern), 900107 hat keins. */
const TITEL = SOLL_MOSAIK.filter((id) => id !== 900105).reverse().map((id) => titel(id, id === 900107 ? { coverImage: undefined } : {}))
const entdeckenKopf = baueEntdeckenKopf([titel(900103, { coverImage: tmdb('kern') }), titel(900105)], TITEL, POOL)

console.log('\nSchnitt: Entdecken')
{
  pruefe('24 Titel in der Reihenfolge des Mosaiks, ohne den Ecchi-Einstieg', gleich(entdeckenKopf.titles.map((t) => t.id), SOLL_MOSAIK), entdeckenKopf.titles.map((t) => t.id))
  const cover = (id: number) => entdeckenKopf.titles.find((t) => t.id === id)?.coverImage
  pruefe('Cover aus titles.json, der Kern geht vor', cover(900101) === tmdb('900101') && cover(900103) === tmdb('kern'), [cover(900101), cover(900103)])
  pruefe('ein Titel, den titles.json nicht führt, behält seinen Platz ohne Cover (wie nach dem vollen Laden)', cover(900105) === undefined && cover(900107) === undefined, [cover(900105), cover(900107)])
  pruefe('ein Kurz-Titel ist vollständig genug zum Rechnen', gleich(entdeckenKopf.titles[0], { id: 900101, slug: '900101', genres: [], keywords: [], streams: [], dubConfidence: 'low', coverImage: tmdb('900101') }), entdeckenKopf.titles[0])
  const ohne = einstiegeOhneEcchi(POOL)
  pruefe('ohne Ecchi fehlt nur der eine Einstieg, der Rest der Datei bleibt', ohne.einstiege.length === 48 && gleich({ ...ohne, einstiege: [] }, { ...POOL, einstiege: [] }))
  pruefe('nur Kennung und Cover: die Datei bleibt klein', entdeckenKopf.titles.every((t) => t.streams.length + t.keywords.length + t.genres.length === 0 && t.titleDe === undefined) && entdeckenKopf.releases.length === 0)
}

/* Die App rechnet ihre Titelliste in jeder Ansicht über `data.titles` (`useTitelAnsicht`): Ein Titel ohne `streams` warf dort (26.12.2026, nur in der Konsole zu sehen). */
for (const [name, kopf] of [['News', newsKopf], ['Entdecken', entdeckenKopf]] as const) {
  const data = baueDataset(kopf.titles, kopf.releases, [], META)
  let zahl = -1
  try {
    const lauf = titelFuerAnsichtGen(data.titles, data, EMPTY_FILTERS, HEUTE, new Set(), false, undefined)
    for (let s = lauf.next(); ; s = lauf.next()) if (s.done) { zahl = s.value.liste.length; break }
  } catch (e) { console.error((e as Error).message) }
  pruefe(`${name}: die Hintergrundrechnung der App läuft über den Ausschnitt durch`, zahl === data.titles.length, zahl)
}

console.log('\nSeitenbau: Dateien')
{
  const ordner = mkdtempSync(join(tmpdir(), 'start-koepfe-'))
  try {
    pruefe('ohne Quellen entsteht nichts', ergaenzeStartKoepfe(ordner).length === 0)
    for (const [n, d] of Object.entries({ 'titles-core': KERN, releases: RELEASES, news: NEWS, meta: STAND })) writeFileSync(join(ordner, `${n}.json`), JSON.stringify(d))
    pruefe('mit den Quellen der News entsteht nur deren Kopfdatei', gleich(ergaenzeStartKoepfe(ordner), ['news']) && !existsSync(join(ordner, 'entdecken-kopf.json')))
    for (const [n, d] of Object.entries({ titles: TITEL, empfehlung: POOL })) writeFileSync(join(ordner, `${n}.json`), JSON.stringify(d))
    pruefe('mit allen Quellen beide', gleich(ergaenzeStartKoepfe(ordner), ['news', 'entdecken']))
    const lies = (n: string) => JSON.parse(readFileSync(join(ordner, `${n}.json`), 'utf8'))
    const { kopf, rest } = teileNewsKopf(newsKopf, HEUTE)
    pruefe('geschrieben ist der Schnitt, bei den News in zwei Dateien', gleich(lies('news-kopf'), kopf) && gleich(lies('news-rest'), rest) && lies('entdecken-kopf').titles.length === 24)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

console.log('\nSeitenbau: beide Kopien tragen die Kopfdateien mit unseren Kennungen')
{
  const wurzel = mkdtempSync(join(tmpdir(), 'start-koepfe-bau-'))
  const vorher = process.cwd()
  try {
    const quelle = join(wurzel, 'public/data')
    for (const d of [quelle, join(wurzel, 'data'), join(wurzel, 'dist')]) mkdirSync(d, { recursive: true })
    for (const [n, d] of Object.entries({ 'titles-core': [titel(5)], releases: [release(5, 'kino', HEUTE)], news: [{ titelId: 5, am: HEUTE, meldungen: [] }], meta: STAND })) writeFileSync(join(quelle, `${n}.json`), JSON.stringify(d))
    writeFileSync(join(wurzel, 'data/kennungen.json'), JSON.stringify({ titel: [[1, 5, 0]] }))
    const lies = (ordner: string, name = 'news-kopf') => (existsSync(join(ordner, `${name}.json`)) ? readFileSync(join(ordner, `${name}.json`), 'utf8') : '{}')
    const kopie = uebersetzteKopie(wurzel)
    const kopf = JSON.parse(lies(kopie)) as { titles?: Title[]; releases?: Release[]; news?: NewsEintrag[] }
    const rest = JSON.parse(lies(kopie, 'news-rest')) as typeof kopf
    pruefe('die Kopie, an der die Kennungen gerechnet werden', rest.titles?.[0]?.id === 1 && rest.releases?.[0]?.titleId === 1 && kopf.news?.[0]?.titelId === 1, [kopf, rest])
    cpSync(quelle, join(wurzel, 'dist/data'), { recursive: true })
    process.chdir(wurzel)
    const liefereAus = eigeneKennungen(kopie).closeBundle as () => void
    liefereAus()
    pruefe('die ausgelieferte Fassung ist dieselbe', ['news-kopf', 'news-rest'].every((n) => lies(join(wurzel, 'dist/data'), n) === lies(kopie, n) && lies(kopie, n) !== '{}'))
  } finally {
    process.chdir(vorher)
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const KENNUNGEN = Object.fromEntries(['meta', 'titles-core', 'releases', 'events', 'woche-start', 'datenbank-kopf', 'saison-kopf', 'saison', 'news-kopf', 'news', 'entdecken-kopf', 'empfehlung', 'ak-umleitung'].map((n) => [`${n}.json`, 'v']))
const HEUTE_BIS_MORGEN = { von: HEUTE, bis: MORGEN }
const BILDER = { news: [[HEUTE, { src: 'heute.jpg', srcSet: 'heute.jpg 92w', sizes: '150px' }], [MORGEN, { src: 'morgen.jpg' }]], entdecken: [['', { src: 'eins.jpg' }], ['', { src: 'zwei.jpg' }]] } as never
const PAKETE: [string[], string[]][] = [[['', 'woche', 'agenda', 'favoriten', 'monat'], ['/assets/Kalender.js', '/assets/Werkzeug.js']], [['datenbank'], ['/assets/Datenbank.js']], [['news'], ['/assets/News.js', '/assets/News.css']], [['abo', 'quellen'], ['/assets/Seiten.js']]]
type Link = { rel: string; as?: string; href: string; crossOrigin?: string }

/** Ein Element, das sich seine Attribute merkt. */
function neuesElement() {
  const attribute: Record<string, string> = {}
  return { attribute, setAttribute: (k: string, v: string) => void (attribute[k] = v) }
}

/** Fährt das Skript mit Adresse, Tag, Speicher und den Tagen der geteilten News-Kopfdatei; liefert die Dateien, die übrigen Links und die Marken am Fenster. */
function lauf(pfad: string, hash: string, opt: { titelseite?: boolean; heute?: string; lager?: Record<string, string> | null; base?: string; kennungen?: Record<string, string>; newsErst?: { von: string; bis: string } } = {}) {
  const { titelseite = false, heute = HEUTE, lager = {}, base = '/', kennungen = KENNUNGEN, newsErst } = opt
  const seite = vorladeSkript({ base, kennungen, ersatz: 'ersatz', woche: { von: '2026-12-21', bis: '2026-12-27' }, datenbank: HEUTE_BIS_MORGEN, saison: HEUTE_BIS_MORGEN, pakete: PAKETE, kopfBilder: BILDER, newsErst })
  const skript = titelseite ? ohneReiterListen(seite) : seite
  const links: (Link & { attribute: Record<string, string> })[] = []
  const marken: Record<string, unknown> = {}
  vm.runInNewContext(skript.replace(/^<script>/, '').replace(/<\/script>$/, ''), {
    location: { pathname: pfad, hash },
    document: { createElement: neuesElement, head: { appendChild: (l: never) => links.push(l) } },
    window: marken,
    localStorage: { getItem: (k: string) => { if (lager === null) throw new Error('gesperrt'); return lager[k] ?? null } },
    URLSearchParams,
    Date: class { toLocaleDateString() { return heute } },
  })
  const dateien = links.filter((l) => l.as === 'fetch').map((l) => l.href.replace(/^.*\/data\/|\.json.*$/g, ''))
  return { dateien: dateien.join(), sonst: links.filter((l) => l.as !== 'fetch'), marken }
}
const VOLL = 'meta,titles-core,releases,events'

console.log('\nVorladen: Pfad und Raute')
{
  const soll: [string, string][] = [
    ['saison', 'meta,saison-kopf,saison'], ['news', 'meta,news-kopf'], ['entdecken', 'meta,entdecken-kopf'], ['verpasst', 'meta'], ['abo', 'meta'], ['quellen', 'meta'],
    ['impressum', 'meta'], ['datenschutz', 'meta'], ['datenbank', 'meta,datenbank-kopf'], ['monat', VOLL], ['newsletter', VOLL],
  ]
  for (const [ansicht, dateien] of soll) {
    const [a, b, c] = [lauf(`/${ansicht}/`, ''), lauf('/', `#/${ansicht}`), lauf(`/${ansicht}`, '')]
    pruefe(`/${ansicht}/ und #/${ansicht} laden ${dateien}`, a.dateien === dateien && b.dateien === dateien && c.dateien === dateien && gleich(a.marken, b.marken), [a.dateien, b.dateien, c.dateien])
  }
  pruefe('die Startseite bleibt bei der Woche', lauf('/', '').dateien === 'meta,woche-start' && lauf('/', '').marken.__akWoche === true)
  pruefe('die Raute geht dem Pfad vor (`parseHash`)', lauf('/saison/', '#/news').dateien === 'meta,news-kopf' && lauf('/news/', '#/woche').dateien === 'meta,woche-start')
  pruefe('ein Zusatz ohne Ansicht gilt für den Reiter im Pfad', lauf('/saison/', '#?s=zuletzt').dateien === VOLL && lauf('/saison/', '#?s=jetzt').dateien === 'meta,saison-kopf,saison')
  pruefe('ein Titel in der Adresse braucht alles', ['/saison/', '/news/', '/entdecken/', '/verpasst/', '/abo/'].every((p) => lauf(p, '#?t=21').dateien === `ak-umleitung,${VOLL}`), lauf('/news/', '#?t=21').dateien)
  pruefe('ein unbekannter Pfad ist kein Reiter', lauf('/xyz/', '').dateien === 'meta,woche-start')
  pruefe('mit Basis-Pfad zählt nur, was dahinter steht', lauf('/kal/saison/', '', { base: '/kal/' }).dateien === 'meta,saison-kopf,saison')
  pruefe('ohne geschriebene Kopfdatei: volle Dateien, kein Link auf sie, die App erfährt es', (() => {
    const { 'news-kopf.json': _, ...ohne } = KENNUNGEN
    const l = lauf('/news/', '', { kennungen: ohne })
    return l.dateien === VOLL && l.marken.__akKopf === '' && !vorladeSkript({ base: '/', kennungen: ohne, ersatz: 'ersatz' }).includes('news-kopf')
  })())
}

console.log('\nVorladen: was im Browser gemerkt ist')
{
  const mit = (ansicht: string, lager: Record<string, string> | null) => lauf(`/${ansicht}/`, '', { lager })
  pruefe('„Verpasst?“ mit Favoriten: alles', mit('verpasst', { favorites: '[21]' }).dateien === `ak-umleitung,${VOLL}`, mit('verpasst', { favorites: '[21]' }).dateien)
  pruefe('„Verpasst?“ mit geleerter Merkliste: nur meta.json', mit('verpasst', { favorites: '[]' }).dateien === 'ak-umleitung,meta', mit('verpasst', { favorites: '[]' }).dateien)
  pruefe('Favoriten ändern an den Textseiten nichts', mit('abo', { favorites: '[21]' }).dateien === 'ak-umleitung,meta')
  pruefe('„Entdecken“ mit gemerkten Vorschlägen: alles, und die App erfährt es', mit('entdecken', { 'empfehlung:reise': '{}' }).dateien === VOLL && mit('entdecken', { 'empfehlung:reise': '{}' }).marken.__akKopf === '')
  pruefe('„Entdecken“ mit eingeschaltetem Ecchi: alles', mit('entdecken', { ecchiZeigen: '1' }).dateien === VOLL)
  pruefe('beides berührt die News nicht', mit('news', { ecchiZeigen: '1', 'empfehlung:reise': '{}' }).dateien === 'meta,news-kopf')
  pruefe('gesperrter Speicher: News aus der Kopfdatei, Entdecken aus den vollen Dateien', mit('news', null).dateien === 'meta,news-kopf' && mit('entdecken', null).dateien === VOLL)
  {
    const geteilt = (heute: string, lager: Record<string, string> | null = {}, ansicht = 'news') => lauf(`/${ansicht}/`, '', { heute, lager, newsErst: HEUTE_BIS_MORGEN }).dateien
    pruefe('geteilte News am Tag des Baus und danach: nur der Anfang', geteilt(HEUTE) === 'meta,news-kopf' && geteilt(MORGEN) === 'meta,news-kopf' && geteilt(HEUTE, null) === 'meta,news-kopf', [geteilt(HEUTE), geteilt(MORGEN), geteilt(HEUTE, null)])
    pruefe('… an jedem anderen Tag auch der Rest', geteilt('2026-12-28') === 'meta,news-kopf,news-rest' && geteilt('2026-12-25') === 'meta,news-kopf,news-rest', [geteilt('2026-12-28'), geteilt('2026-12-25')])
    pruefe('… mit Favoriten auch, mit geleerter Merkliste nicht', geteilt(HEUTE, { favorites: '[21]' }) === 'ak-umleitung,meta,news-kopf,news-rest' && geteilt(HEUTE, { favorites: '[]' }) === 'ak-umleitung,meta,news-kopf', geteilt(HEUTE, { favorites: '[21]' }))
    pruefe('… andere Ansichten nie', geteilt('2026-12-28', { favorites: '[21]' }, 'abo') === 'ak-umleitung,meta' && !geteilt('2026-12-28', {}, 'entdecken').includes('news-rest'))
  }
  pruefe('die Marke nennt die Ansicht der Kopfdatei', mit('news', {}).marken.__akKopf === 'news' && mit('entdecken', {}).marken.__akKopf === 'entdecken' && mit('saison', {}).marken.__akKopf === '' && mit('saison', {}).marken.__akSaison === true)
}

console.log('\nVorladen: Paket und größtes Bild')
{
  const sonst = (pfad: string, heute = HEUTE) => lauf(pfad, '', { heute }).sonst
  const pakete = sonst('/news/').filter((l) => l.as !== 'image').map((l) => [l.rel, l.as, l.href, l.crossOrigin])
  pruefe('Skript als modulepreload, CSS als preload, beide mit crossorigin wie der Bau sie später anfragt', gleich(pakete, [['modulepreload', undefined, '/assets/News.js', ''], ['preload', 'style', '/assets/News.css', '']]), pakete)
  pruefe('zwei Ansichten teilen ein Paket, andere bekommen keins', sonst('/quellen/').map((l) => l.href).join() === '/assets/Seiten.js' && sonst('/saison/').length === 0)
  pruefe('die Datenbank lädt ihr Paket neben dem Bündel, mit und ohne Filter in der Adresse', [lauf('/datenbank/', ''), lauf('/', '#/datenbank'), lauf('/', '#/datenbank?genre=Action')].every((l) => l.sonst.map((x) => `${x.rel} ${x.href}`).join() === 'modulepreload /assets/Datenbank.js') && lauf('/', '#/datenbank?t=21').sonst.length === 0, sonst('/datenbank/'))
  const kalender = (pfad: string, hash = '') => lauf(pfad, hash).sonst.map((l) => `${l.rel} ${l.href}`).join()
  const KALENDER = 'modulepreload /assets/Kalender.js,modulepreload /assets/Werkzeug.js'
  pruefe('der Kalender lädt sein Paket auf der Startseite, unter jedem seiner Namen und im Monat', [kalender('/'), kalender('/', '#/woche?d=2026-12-24'), kalender('/', '#/agenda'), kalender('/', '#/favoriten'), kalender('/monat/'), kalender('/news/', '#/woche')].every((k) => k === KALENDER), kalender('/'))
  pruefe('… und kein anderer Reiter lädt es mit', ['news', 'saison', 'entdecken', 'verpasst', 'abo', 'datenbank'].every((a) => !kalender(`/${a}/`).includes('Kalender')))
  pruefe('unter einem geöffneten Titel kein Paket: Dort zählt das Bild des Panels', lauf('/news/', '#?t=21').sonst.length === 0 && lauf('/', '#/abo?t=21').sonst.length === 0 && lauf('/', '#/monat?t=21').sonst.length === 0)
  const bilder = (pfad: string, heute?: string) => sonst(pfad, heute).filter((l) => l.as === 'image')
  pruefe('News: das Bild des Tages, am Tag danach das andere, später keins', bilder('/news/').map((b) => b.href).join() === 'heute.jpg' && bilder('/news/', MORGEN).map((b) => b.href).join() === 'morgen.jpg' && bilder('/news/', '2026-12-28').length === 0)
  pruefe('Entdecken: Bilder ohne Tag gelten immer', bilder('/entdecken/', '2027-03-01').map((b) => b.href).join() === 'eins.jpg,zwei.jpg')
  const b = bilder('/news/')[0]!
  pruefe('mit Vorrang, srcset und sizes der Karte', b.attribute.fetchpriority === 'high' && b.attribute.imagesrcset === 'heute.jpg 92w' && b.attribute.imagesizes === '150px', b.attribute)
  const heikel = vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'e', kopfBilder: { news: [['', { src: 'https://x/</script>.jpg' }]] } })
  pruefe('ein `<` in einer Bildadresse schließt das Skript nicht und kommt unverändert an', !heikel.slice(8, -9).includes('</script>') && heikel.includes('https://x/\\u003c/script>.jpg'))
  pruefe('kein Bild ohne Kopfdatei', bilder('/saison/').length === 0 && lauf('/entdecken/', '', { lager: { ecchiZeigen: '1' } }).sonst.length === 0)
}

console.log('\nTitelseite: ohne die Listen der Reiter')
{
  const voll = vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'ersatz', pakete: PAKETE, kopfBilder: BILDER })
  const kurz = ohneReiterListen(voll)
  const ohneTitelBlock = voll.replace(TITEL_BLOCK, '')
  pruefe('Kopfdateien, Bilder, Pakete und das Holen einer fremden Titelseite sind weg, sonst nichts', kurz.includes('koepfe = {}, kopfBilder = {}, pakete = [], nimm = voll') && !/News\.js|Kalender\.js|heute\.jpg/.test(kurz) && !kurz.includes('__akTitelSeite') && gleich(ohneTitelBlock.split('\n').filter((z, i) => z !== kurz.split('\n')[i]).length, 1) && ohneTitelBlock.split('\n').length === kurz.split('\n').length)
  const t = (pfad: string, hash: string) => lauf(pfad, hash, { titelseite: true })
  pruefe('Titel und Woche laden wie zuvor', t('/t/21/', '').dateien === lauf('/t/21/', '').dateien && t('/', '').dateien === lauf('/', '').dateien && gleich(t('/', '').marken, lauf('/', '').marken), t('/t/21/', '').dateien)
  pruefe('ein Reiter in der Raute startet dort aus den vollen Dateien, die App erfährt es', t('/', '#/news').dateien === VOLL && t('/', '#/news').marken.__akKopf === '')
}

console.log('\nStart der News aus der geteilten Kopfdatei')
{
  const erst = { von: HEUTE, bis: MORGEN, ab: HEUTE, zahlen: [], kino: 1, plaetze: [0] }
  const n = (id: number, cover: string) => ({ ...meldung(id, HEUTE), cover })
  const DATEIEN: Record<string, unknown> = { 'news-kopf.json': { titles: [], releases: [], news: [n(900001, 'a.jpg')], erst }, 'meta.json': META, 'news-rest.json': { titles: [titel(900007)], releases: [release(900007, 'kino', HEUTE)], news: [n(900002, 'b.jpg')] } }
  let gefragt: string[] = []
  let fehlt = 'news-rest.json'
  g.fetch = async (adresse: string) => {
    const name = String(adresse).split('/').pop()!.split('?')[0]!
    gefragt.push(name)
    return { ok: name !== fehlt, status: name === fehlt ? 404 : 200, json: async () => structuredClone(DATEIEN[name]) }
  }
  const { newsZumStart, ladeAnsichtStart } = await import('../web/src/lib/ansicht-start.ts')
  const anfang = () => ({ ...baueDataset([], [], [], META), teil: true as const, news: [n(900001, 'https://x/a.jpg')], newsErst: erst })
  const am = async (tag: string, data = anfang()) => {
    festeUhr(`${tag}T12:00:00Z`)
    gefragt = []
    const d = await newsZumStart(data)
    return [gefragt.join(), d.news?.map((x) => x.titelId).join(), d.newsErst !== undefined].join(' ')
  }
  pruefe('am Tag des Baus und danach ohne Favoriten: der Anfang, nichts angefragt', (await am(HEUTE)) === ' 900001 true' && (await am(MORGEN)) === ' 900001 true')
  speicher.set('favorites', '[21]')
  pruefe('fehlt der Rest, startet die Seite trotzdem', (await am(HEUTE)) === 'news-rest.json 900001 true', await am(HEUTE))
  fehlt = ''
  pruefe('mit Favoriten: gleich alle Meldungen', (await am(HEUTE)) === 'news-rest.json 900001,900002 false')
  speicher.clear()
  pruefe('an einem späteren Tag auch, die Datei ist gemerkt', (await am('2026-12-28')) === ' 900001,900002 false')
  const { newsErst: _, ...ungeteilt } = anfang()
  pruefe('eine ungeteilte Kopfdatei bleibt, wie sie ist', (await am('2026-12-28', ungeteilt as never)) === ' 900001 false')
  const { data } = await ladeAnsichtStart('news')
  pruefe('der Start selbst geht diesen Weg, mit Kino, Covern und als Ausschnitt', data.news?.length === 2 && data.releases[0]?.titleId === 900007 && data.titleById.has(900007) && data.news[1]!.cover?.startsWith('https://s4.anilist.co/') === true && data.teil === true, data.news)
  const uhr = festeUhr(`${HEUTE}T12:00:00Z`)
  void uhr
}

console.log('\nPakete aus dem Bündel')
{
  const chunk = (fileName: string, wurzel: string | null, imports: string[] = [], css: string[] = [], isEntry = false): [string, Paket] => [fileName, { type: 'chunk', fileName, facadeModuleId: wurzel && `/x/web/src/${wurzel}`, imports, isEntry, viteMetadata: { importedCss: new Set(css) } }]
  const WURZELN = ['components/kalender/KalenderBereich.tsx', 'components/DatenbankBereich.tsx', 'components/SaisonView.tsx', 'components/verpasst/VerpasstLeer.tsx', 'components/empfehlung/EmpfehlungView.tsx', 'components/SeitenAnsicht.tsx']
  const buendel = Object.fromEntries([
    chunk('index.js', null, ['kern.js'], ['index.css'], true), chunk('kern.js', null), chunk('texte.js', null, ['kern.js', 'tief.js', 'fremd.js']), chunk('tief.js', null, ['texte.js'], ['tief.css']),
    chunk('News.js', 'components/NewsView.tsx', ['index.js', 'tief.js'], ['News.css', 'index.css']), ...WURZELN.map((w, i) => chunk(`p${i}.js`, w, ['index.js'])),
    ['bild.png', { type: 'asset', fileName: 'bild.png' }] as [string, Paket],
  ])
  const p = ansichtPakete(buendel, '/')
  const von = (a: string) => p.find(([ansichten]) => ansichten.includes(a))?.[1]
  pruefe('Paket, mittelbare Importe (auch im Kreis) und ihr CSS, ohne Fremdes und ohne alles aus dem Start-Bündel', gleich(von('news'), ['/News.js', '/News.css', '/tief.js', '/tief.css', '/texte.js']), von('news'))
  /* „Entdecken“ teilt Module mit den Schritten, die es selbst nachlädt, den Kalender legt `vite-buendel-schnitt.ts` zusammen: Rollup nennt dann keine Fassade. Ein statisches Paket mit derselben Datei zählt nicht. */
  const geteilt = { ...buendel, 'p4.js': { ...buendel['p4.js']!, facadeModuleId: null, isDynamicEntry: true, moduleIds: ['/x/web/src/lib/fremd.ts', '/x/web/src/components/empfehlung/EmpfehlungView.tsx'] } }
  const statisch: Paket = { type: 'chunk', fileName: 'a.js', facadeModuleId: null, moduleIds: ['/x/web/src/components/empfehlung/EmpfehlungView.tsx'] }
  pruefe('ein Paket ohne Fassade wird an seiner Wurzel erkannt, wenn es nachgeladen ist', gleich(ansichtPakete({ 'a.js': statisch, ...geteilt }, '/').find(([a]) => a.includes('entdecken'))?.[1], ['/p4.js']), ansichtPakete({ 'a.js': statisch, ...geteilt }, '/'))
  pruefe('jeder Reiter hat eins, die Textseiten teilen sich eins, Woche und Monat auch', ['', 'woche', 'agenda', 'favoriten', 'monat'].every((a) => von(a)?.join() === '/p0.js') && von('datenbank')?.join() === '/p1.js' && ['news', 'saison', 'abo', 'newsletter', 'quellen', 'verpasst', 'entdecken', 'impressum', 'datenschutz'].every((a) => von(a)?.length) && von('abo') === von('impressum') && p.length === 7, p.length)
  pruefe('der Kalender steht vorn: Dort suchen ihn der Service Worker und `daten-adressen-pruefen.mjs`', p[0]?.[0].join() === ',woche,agenda,favoriten,monat', p[0])
  const { 'News.js': _, ...ohne } = buendel
  let fehler = ''
  try { ansichtPakete(ohne, '/') } catch (e) { fehler = (e as Error).message }
  pruefe('fehlt das Paket einer Ansicht, bricht der Bau ab und nennt sie', fehler.includes('NewsView.tsx'), fehler)
}

console.log('\nDas größte Bild')
{
  const kino = (titelId: number, datum: string, mehr: object = {}) => ({ ...meldung(titelId, HEUTE, { art: 'kino', platform: 'kino', datum }), beliebt: 30, banner: tmdb(`banner-${titelId}`), ...mehr }) as NewsEintrag
  const kopfMit = (...news: NewsEintrag[]) => ({ ...newsKopf, news })
  /* 900005 (Ecchi) wäre die wichtigste Meldung, die Seite blendet sie aus: vorgeladen wird die erste sichtbare. */
  const b = kopfAnsichtBilder({ news: kopfMit(kino(900005, '2027-01-10', { beliebt: 40 }), kino(900007, '2027-01-10')), entdecken: entdeckenKopf }, HEUTE)
  pruefe('News: dieselbe große Kachel an beiden Tagen steht einmal, ohne Tag, mit den Breiten der Kachel', b.news?.length === 1 && b.news[0]![0] === '' && b.news[0]![1].src.endsWith('/w500/banner-900007.jpg') && b.news[0]![1].srcSet?.includes('/w780/banner-900007.jpg 780w') === true && b.news[0]![1].sizes === BANNER_KACHEL_SIZES, b.news)
  const wechsel = kopfAnsichtBilder({ news: kopfMit(kino(900001, HEUTE), kino(900002, '2027-06-05')) }, HEUTE)
  pruefe('News: steht morgen eine andere groß, hat jeder Tag sein Bild', gleich(wechsel.news?.map(([tag, x]) => [tag, x.src.slice(-10)]), [[HEUTE, '900001.jpg'], [MORGEN, '900002.jpg']]), wechsel.news?.map(([tag, x]) => [tag, x.src]))
  pruefe('… ohne Banner das Cover, ohne beides und ohne Meldungen keins', kopfAnsichtBilder({ news: kopfMit(kino(900001, MORGEN, { banner: undefined, cover: tmdb('c1') })) }, HEUTE).news?.[0]?.[1].src.endsWith('/c1.jpg') === true && [kopfMit(kino(900001, MORGEN, { banner: undefined })), kopfMit(), { ...newsKopf, news: undefined }].every((news) => gleich(kopfAnsichtBilder({ news }, HEUTE), { news: [] })))
  pruefe('Entdecken: das siebte und achte Cover des Mosaiks', gleich(b.entdecken?.map(([tag, x]) => [tag, x.src.slice(-10), x.sizes]), [['', '900113.jpg', '92px'], ['', '900115.jpg', '92px']]), b.entdecken)
  pruefe('… in der kleinsten Breite, ohne größere zur Auswahl', gleich(b.entdecken?.map(([, x]) => x.srcSet), [900113, 900115].map((id) => `https://image.tmdb.org/t/p/w92/${id}.jpg 92w`)) && b.entdecken!.every(([, x]) => x.srcSet === `${x.src} 92w`), b.entdecken)
  pruefe('ohne Kopfdateien keine Bilder', gleich(kopfAnsichtBilder({}, HEUTE), {}))
}

console.log('\nWeiche der App')
{
  const r = (view: string, title?: number) => ({ view, title }) as never
  pruefe('News und Entdecken starten aus der Kopfdatei, sonst niemand', ansichtStartFuer(r('news')) === 'news' && ansichtStartFuer(r('entdecken')) === 'entdecken' && ['saison', 'verpasst', 'woche', 'abo'].every((v) => ansichtStartFuer(r(v)) === undefined))
  pruefe('ein Titel in der Adresse nicht', ansichtStartFuer(r('news', 21)) === undefined)
  fenster.__akKopf = ''
  pruefe('hat das Skript die vollen Dateien geholt, bleibt es dabei', ansichtStartFuer(r('news')) === undefined)
  fenster.__akKopf = 'news'
  pruefe('hat es die Kopfdatei geholt, gilt sie nur für diese Ansicht', ansichtStartFuer(r('news')) === 'news' && ansichtStartFuer(r('entdecken')) === undefined)
  delete fenster.__akKopf
  speicher.set('ecchiZeigen', '1')
  pruefe('Ecchi eingeschaltet: Entdecken aus den vollen Dateien, News nicht', ansichtStartFuer(r('entdecken')) === undefined && ansichtStartFuer(r('news')) === 'news')
  speicher.clear()
  speicher.set('empfehlung:reise', '{}')
  pruefe('gemerkte Vorschläge: Entdecken aus den vollen Dateien', ansichtStartFuer(r('entdecken')) === undefined)
  speicher.clear()
  const teil = (view: string) => ({ view, data: { titles: [] }, stand: '' }) as never
  const lage = (view: string, adresse: never, fehler = false) => { const l = ansichtLage(teil(view), adresse, fehler); return [l.data !== undefined, l.gueltig] }
  pruefe('die eigene Ansicht: Datensatz da, er reicht', gleich(lage('news', r('news')), [true, true]))
  pruefe('ein offenes Panel: die Ansicht bleibt stehen, verlangt aber alles', gleich(lage('news', r('news', 21)), [true, false]))
  pruefe('eine andere Ansicht: nichts', gleich(lage('news', r('entdecken')), [false, false]) && gleich(ansichtLage(undefined, r('news'), false), { gueltig: false }))
  pruefe('scheitern die vollen Dateien, bleibt News stehen, Entdecken zeigt den Fehler', gleich(lage('news', r('news'), true), [true, true]) && gleich(lage('entdecken', r('entdecken'), true), [false, false]))
  pruefe('„Verpasst?“ braucht alles nur mit Favoriten, andere Ansichten nie über diesen Weg', !listeBrauchtVoll(r('verpasst')) && (speicher.set('favorites', '[21]'), listeBrauchtVoll(r('verpasst'))) && !listeBrauchtVoll(r('abo')))
  speicher.clear()
}

console.log('\nDaten und Paket kommen zusammen an')
{
  const fristen: { f: () => void; ms: number }[] = []
  fenster.setTimeout = (f: () => void, ms: number) => fristen.push({ f, ms })
  const runde = () => new Promise((r) => setImmediate(r))
  const probe = async (paket: Promise<void>) => {
    const ereignis: string[] = []
    fristen.length = 0
    void mitPaket(async () => { ereignis.push('geladen'); return 7 }, 'news', (v) => { ereignis.push(`paket ${v}`); return paket })().then((x) => ereignis.push(`da ${x}`))
    await runde()
    return ereignis
  }
  let los = () => {}
  const warten = await probe(new Promise((r) => (los = r)))
  pruefe('beides startet sofort, die Daten warten auf das Paket', gleich(warten, ['paket news', 'geladen']), warten)
  los()
  await runde()
  pruefe('mit dem Paket kommen sie an', warten.at(-1) === 'da 7', warten)
  const haengt = await probe(new Promise(() => {}))
  pruefe('hängt das Paket, kommen sie nach 300 ms trotzdem', haengt.at(-1) === 'geladen' && fristen.length === 1 && fristen[0]!.ms === 300 && PAKET_GEDULD_MS === 300, [haengt, fristen.map((x) => x.ms)])
  fristen[0]!.f()
  await runde()
  pruefe('… und nur einmal', haengt.filter((x) => x === 'da 7').length === 1, haengt)
  fenster.setTimeout = setTimeout
}

console.log('\nSaison: Reihenfolge aus der Kopfdatei wie aus dem vollen Bestand')
{
  const s = (id: number, mehr: object = {}) => titel(id, { jpYear: 2026, jpSeason: 'FALL', ...mehr })
  const DEUTSCH = { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] }
  /* Je Stufe zwei Titel, die Reihenfolge der Datei ist absichtlich eine andere; dazwischen fremde Saisons. */
  const kern = [s(900216), titel(900290, { jpYear: 2026, jpSeason: 'SUMMER' }), s(900211, { ankuendigung: { synchro: 'angekuendigt' } }), s(900203, DEUTSCH), s(900201, DEUTSCH), s(900215), titel(900291, { jpYear: 2025, jpSeason: 'FALL' }), s(900212), s(900202, DEUTSCH), s(900213)]
  const releases = [release(900201, 'netflix', '2026-11-20'), release(900203, 'netflix', '2026-10-10'), release(900202, 'netflix', '2027-02-01'), release(900212, 'netflix', '2027-01-15'), release(900213, 'netflix', '2027-01-20', { schedule: { firstEpisodeDate: '2027-01-20', estimated: true } }), release(900290, 'netflix', '2026-07-01')]
  const datei = { jp: { 900215: '2026-10-08', 900216: '2026-10-03', 900211: '2026-10-05' }, katalog: [{ id: 900230, jpSeason: 'FALL', jpYear: 2026, jpStart: '2026-10-01' }, { id: 900231, jpSeason: 'FALL', jpYear: 2026, jpStart: '2026-10-02', angekuendigt: true }] } as never
  const kopf = baueSaisonKopf(kern, releases, HEUTE)
  const zeilen = (t: Title[], r: Release[]) => zeilenDerSaison(t, baueDataset(t, r, [], META).releasesByTitle, { jahr: 2026, saison: 'FALL' }, datei, HEUTE)
  const [klein, voll] = [zeilen(kopf.titles, kopf.releases), zeilen(kern, releases)]
  pruefe('dieselben Zeilen in derselben Reihenfolge', gleich(klein, voll) && klein.length === 10, klein.map((z) => `${z.id} ${z.stufe}`))
  pruefe('fünf der sechs Stufen kommen vor: Die Probe unterscheidet Sortierungen nach Stufe', new Set(klein.map((z) => z.stufe)).size === 5, [...new Set(klein.map((z) => z.stufe))])
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-ansicht-start: ok (Schnitt, Seitenbau, Vorladen, Pakete, Bilder, Weiche, Saison)')
