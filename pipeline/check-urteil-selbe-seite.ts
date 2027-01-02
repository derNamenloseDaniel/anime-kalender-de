/**
 * Zusicherung: **Ein Urteil gilt für jede belegte Adresse derselben Amazon-Seite, sonst für keine** (02.01.2027).
 * Anlass acht Ghibli-Filme (431, 512, 513, 572, 1030, 7711, 10029, 16662): Das Ja stand unter der einen Adresse des Films, der Weg unter der
 * anderen. Dort lag nur eine Kanal-Meldung ohne Urteil, und der Weg stand auf „Sprache offen“.
 * Geprüft wird der echte Weg: Handbeleg-Datei und gti-Tabelle einer Kulisse (`AK_ROOT`) → `sammleBelege` → `werteLinkpruefungAus`.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-urteil-selbe-seite.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PlatformId, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'ak-selbe-seite-'))
process.env.AK_ROOT = kulisse
const { suchadressenInTemp } = await import('./lib/suchadressen-temp.ts')
suchadressenInTemp()
let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const AMAZON = 'https://www.amazon.de/gp/video/detail/'
const KANAL = 'ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
const gti = (n: number): string => `amzn1.dv.gti.${String(n).padStart(8, '0')}-0000-0000-0000-000000000000`
type Zeile = { anilistId: number; platform: PlatformId; url: string; checkedAt: string; note: string } & Record<string, unknown>
const zeile = (id: number, seite: string, checkedAt: string, mehr: Record<string, unknown>, notiz: string): Zeile => ({
  anilistId: id,
  platform: 'primevideo',
  url: seite.startsWith('http') ? seite : AMAZON + seite,
  checkedAt,
  note: `Amazon-Seite ${seite}: ${notiz}`,
  ...mehr,
})
/** Ein Film, unter der Adresse `auch` geöffnet; die Seite selbst nennt sich `seite` (Notizen wie aus der Erweiterung). */
const film = (id: number, seite: string, auch: string, am: string, urteil: Record<string, unknown> = { dub: true }, rest = 'zugang=kauf_oder_leihe') =>
  zeile(id, seite, am, urteil, `Film geprüft, Abos: keine Angabe, Seitenadresse: ${auch}, ${rest}`)
const serie = (id: number, seite: string, am: string, urteil: Record<string, unknown>, rest = 'zugang=kauf') => zeile(id, seite, am, urteil, `alle 11 Folgen geprüft, Abos: keine Angabe, ${rest}`)
/** Eine Kanal-Meldung ohne zweite Quelle: Der Lader nimmt ihr das Ja, übrig bleibt die Messung. */
const kanal = (id: number, seite: string, am: string, messung: 'ja' | 'nein' = 'ja') =>
  zeile(id, seite, am, messung === 'ja' ? { dub: true, kanalMessung: 'ja' } : { kanalMessung: 'nein' }, `alle 1 Folge geprüft, Abos: prosiebenfun, prosiebende, zugang=abo_und_kauf — ${KANAL}`)

try {
  mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(kulisse, 'data', leer), '[]\n')
  writeFileSync(join(kulisse, 'data', 'anisearch-ids-hand.yaml'), '')
  const { sammleBelege } = await import('./bau/09-1-belege.ts')
  const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')
  const { ladeHandbelege } = await import('./lib/dub-confirmed.ts')
  const schreibe = (zeilen: Zeile[], gtis: Record<string, number>): void => {
    writeFileSync(join(kulisse, 'data', 'dub-confirmed.yaml'), JSON.stringify(zeilen))
    writeFileSync(join(kulisse, 'data', 'amazon-gti-belegt.json'), JSON.stringify(Object.fromEntries(Object.entries(gtis).map(([a, n]) => [`amazon:${a.toLowerCase()}`, gti(n)]))))
  }
  /** Baut wie `09-synchro` bis zur Linkprüfung; liefert je Titel „Adresse:Urteil“ der Wege. */
  const baue = (zeilen: Zeile[], start: Record<number, string[]>, gtis: Record<string, number> = {}): { wege: Record<number, string[]>; kanalJeAdresse: Map<string, string | undefined> } => {
    schreibe(zeilen, gtis)
    const titles = new Map(Object.entries(start).map(([id, s]) => [Number(id), { id: Number(id), slug: `t-${id}`, streams: s.map((a) => ({ platform: 'primevideo', url: AMAZON + a })) } as unknown as Title]))
    const belege = sammleBelege({ releases: [], titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), crDub: { scrapedAt: '', serien: [] } as never })
    werteLinkpruefungAus({ ...belege, titles, vorherTitles: [] })
    return { wege: Object.fromEntries([...titles].map(([id, t]) => [id, t.streams.map((s) => `${s.url.replace(AMAZON, '')}:${String(s.dub)}`)])), kanalJeAdresse: belege.kanalJeAdresse }
  }
  const A = 900001
  /** Der einzige Weg des Titels steht unter WEG. */
  const weg = (zeilen: Zeile[], gtis?: Record<string, number>): string => baue(zeilen, { [A]: ['B0WEGSEITE'] }, gtis).wege[A]!.join()
  const OFFEN = 'B0WEGSEITE:undefined'
  const JA = 'B0WEGSEITE:true'

  console.log('\nDie echten Fälle')
  const ghibli = baue(
    [
      film(431, 'B0CXXJ73ND', 'B0CXXG53QX', '2026-08-24'),
      film(16662, 'B0CVR42YDL', 'B0CVRTQBWV', '2026-08-25'),
      kanal(431, 'B0CXXG53QX', '2026-12-26'),
      kanal(16662, 'B0CVRTQBWV', '2026-12-26'),
    ],
    { 431: ['B0CXXG53QX'], 16662: ['B0CVRTQBWV'] },
  )
  pruefe('Das wandelnde Schloss: das Ja vom August gilt unter der zweiten Adresse, die Adresse bleibt', ghibli.wege[431], ['B0CXXG53QX:true'])
  pruefe('Wie der Wind sich hebt: ebenso', ghibli.wege[16662], ['B0CVRTQBWV:true'])
  pruefe('… und der Kanal der gezeigten Seite bleibt am Weg', ghibli.kanalJeAdresse.get('amazon:b0cxxg53qx'), 'ProSieben FUN')
  const slayer = baue(
    [
      { ...serie(145139, 'B0FD7YTKWK', '2026-10-16', { dub: true, dubRanges: [{ from: 1, to: 11, dub: true }] }, KANAL), zweiteQuelle: 'Anime2You 10.10.2026' },
      kanal(145139, 'B0G58HZ8PY', '2026-12-28'),
      { ...serie(166240, 'B0DVL9GK6H', '2026-10-16', { dub: true }, KANAL), zweiteQuelle: 'Anime2You 10.10.2026' },
      kanal(166240, 'B0DTQDMQSS', '2026-12-27'),
      kanal(166240, 'B0CYGQ9WSF', '2026-10-16'),
    ],
    { 145139: ['B0G58HZ8PY'], 166240: ['B0DTQDMQSS', 'B0CYGQ9WSF'] },
    { B0FD7YTKWK: 7, B0G58HZ8PY: 7, B0DVL9GK6H: 69, B0CYGQ9WSF: 69, B0DTQDMQSS: 70 },
  )
  pruefe('Swordsmith Village Arc: gleiche gti, das Ja gilt', slayer.wege[145139], ['B0G58HZ8PY:true'])
  pruefe('Hashira Training Arc: andere gti bleibt offen, gleiche gti bekommt das Ja', slayer.wege[166240], ['B0DTQDMQSS:undefined', 'B0CYGQ9WSF:true'])
  pruefe('… die Folgenbereiche kommen mit', ladeHandbelege().find((c) => c.url?.endsWith('B0G58HZ8PY'))?.dubRanges, [{ from: 1, to: 11, dub: true }])
  const herz = baue([zeile(585, `https://watch.amazon.de/detail?gti=${gti(585)}`, '2026-10-31', { dub: true }, 'alle 1 Folge geprüft'), kanal(585, '0RY2PY40LFJORLE5NIXEH1SFCX', '2026-12-26')], { 585: ['0RY2PY40LFJORLE5NIXEH1SFCX', 'B0CWFDF9FT'] }, { '0RY2PY40LFJORLE5NIXEH1SFCX': 585 })
  pruefe('Stimme des Herzens: Ja an der gti-Adresse, zweiter Weg daneben bleibt offen', herz.wege[585], ['0RY2PY40LFJORLE5NIXEH1SFCX:true', 'B0CWFDF9FT:undefined'])
  const clannad = { ...serie(4181, 'B0CJQF3729', '2026-08-24', { dub: true }, `Seitenadresse: B0D956JD5Y, laut Adresse Staffel 1 — ${KANAL}`), zweiteQuelle: 'Anime2You 29.11.2023' }
  pruefe('Clannad After Story: die zweite Adresse einer Serie ist Staffel 1, sie bleibt offen', baue([clannad, kanal(4181, 'B0D956JD5Y', '2026-10-13')], { 4181: ['B0D956JD5Y'] }).wege[4181], ['B0D956JD5Y:undefined'])

  console.log('\nWann zwei Adressen dieselbe Seite sind')
  const jaFilm = film(A, 'B0URTEIL01', 'B0WEGSEITE', '2026-08-24')
  const stumm = kanal(A, 'B0WEGSEITE', '2026-12-26')
  pruefe('Film, gti beider Adressen gleich', weg([jaFilm, stumm], { B0URTEIL01: 1, B0WEGSEITE: 1 }), JA)
  pruefe('Film, gti beider Adressen verschieden: offen', weg([jaFilm, stumm], { B0URTEIL01: 1, B0WEGSEITE: 2 }), OFFEN)
  pruefe('Film, gti nur einer Adresse bekannt: die Notiz zählt', weg([jaFilm, stumm], { B0WEGSEITE: 2 }), JA)
  pruefe('Film nennt eine dritte Adresse: offen', weg([film(A, 'B0URTEIL01', 'B0DRITTE01', '2026-08-24'), stumm]), OFFEN)
  const stummerFilm = zeile(A, 'B0WEGSEITE', '2026-08-24', { dub: true }, `Film geprüft, Abos: prosiebenfun, Seitenadresse: B0URTEIL01, zugang=abo — ${KANAL}`)
  pruefe('die stumme Zeile nennt die Adresse des Ja (Appleseed: Alpha)', weg([stummerFilm, serie(A, 'B0URTEIL01', '2026-10-13', { dub: true }), serie(A, 'B0ANDERE01', '2026-10-13', { dub: false })]), JA)
  pruefe('Serie ohne gti, ohne zweite Adresse: offen', weg([serie(A, 'B0URTEIL01', '2026-10-13', { dub: true }), stumm]), OFFEN)
  pruefe('dieselbe Seite bei einem anderen Titel: offen', weg([{ ...jaFilm, anilistId: 900002 }, stumm], { B0URTEIL01: 1, B0WEGSEITE: 1 }), OFFEN)

  console.log('\nWelches Urteil gilt')
  const nein = (am: string, rest?: string) => film(A, 'B0URTEIL02', 'B0WEGSEITE', am, { dub: false }, rest)
  pruefe('ein Nein gilt ebenso, auch wenn es jünger ist als die Kanal-Messung', weg([kanal(A, 'B0WEGSEITE', '2026-10-01'), nein('2026-12-26')]), 'B0WEGSEITE:false')
  pruefe('„nicht verfügbar“ nimmt den Weg', weg([kanal(A, 'B0WEGSEITE', '2026-10-01'), film(A, 'B0URTEIL02', 'B0WEGSEITE', '2026-12-26', { available: false })]), '')
  pruefe('ein älteres Nein gegen eine jüngere Kanal-Messung mit Deutsch: offen', weg([nein('2026-08-24'), stumm]), OFFEN)
  /* Mit nur einem Weg berichtigt das Ja die Adresse (`belegOhneGenaueAdresse`); hier steht ein zweiter daneben. */
  const zuZweit = (zeilen: Zeile[]): string => baue(zeilen, { [A]: ['B0WEGSEITE', 'B0ZWEITERW'] }).wege[A]![0]!
  pruefe('ein älteres Ja gegen eine jüngere Kanal-Messung ohne Deutsch: offen', zuZweit([jaFilm, kanal(A, 'B0WEGSEITE', '2026-12-26', 'nein')]), OFFEN)
  pruefe('… auch am selben Tag', zuZweit([jaFilm, kanal(A, 'B0WEGSEITE', '2026-08-24', 'nein')]), OFFEN)
  pruefe('… ein Ja einen Tag danach gilt', zuZweit([jaFilm, kanal(A, 'B0WEGSEITE', '2026-08-23', 'nein')]), JA)
  pruefe('… die Gegenmessung an einer dritten Adresse derselben Seite zählt auch', weg([jaFilm, stumm, kanal(A, 'B0DRITTE01', '2026-12-27', 'nein')], { B0URTEIL01: 1, B0WEGSEITE: 1, B0DRITTE01: 1 }), OFFEN)
  pruefe('von Ja und Nein derselben Seite gilt das jüngere (Ja)', weg([nein('2026-08-01'), jaFilm, stumm]), JA)
  pruefe('von Ja und Nein derselben Seite gilt das jüngere (Nein)', weg([jaFilm, nein('2026-09-01'), kanal(A, 'B0WEGSEITE', '2026-08-30')], { B0URTEIL01: 1, B0URTEIL02: 1, B0WEGSEITE: 1 }), 'B0WEGSEITE:false')
  pruefe('Ja und Nein am selben Tag: offen', weg([jaFilm, nein('2026-08-24'), kanal(A, 'B0WEGSEITE', '2026-08-01')]), OFFEN)
  pruefe('hat die gezeigte Adresse ein jüngeres eigenes Nein, gilt es der ganzen Seite', weg([jaFilm, serie(A, 'B0WEGSEITE', '2026-12-26', { dub: false })]), 'B0WEGSEITE:false')
  pruefe('… ein älteres eigenes Nein überholt das Ja', weg([jaFilm, serie(A, 'B0WEGSEITE', '2026-08-23', { dub: false })]), JA)
  pruefe('… am selben Tag bleibt jede Adresse bei ihrem Urteil', zuZweit([jaFilm, serie(A, 'B0WEGSEITE', '2026-08-24', { dub: false })]), 'B0WEGSEITE:false')
  pruefe('„0 von 24 Folgen geladen“ ist kein Nein', weg([zeile(A, 'B0URTEIL02', '2026-12-28', { dub: false }, 'nur 0 von 24 Folgen geladen — Rest ungeprüft'), stumm, jaFilm], { B0URTEIL01: 1, B0URTEIL02: 1, B0WEGSEITE: 1 }), JA)

  console.log('\nSperren')
  const SPERRE = 'zugang=abo, regionsperre=laut Seite nicht mehr im Abo'
  const gesperrt = nein('2026-12-26', SPERRE)
  pruefe('die Sperre der Seite gilt unter der zweiten Adresse', weg([kanal(A, 'B0WEGSEITE', '2026-10-01'), gesperrt]), 'B0WEGSEITE:false')
  pruefe('… aber nicht an einer anderen Seite (Fairy Tail)', baue([kanal(A, 'B0WEGSEITE', '2026-10-01'), gesperrt], { [A]: ['B0KAUFSEIT'] }).wege[A], ['B0KAUFSEIT:undefined'])
  const staffelSperre = zeile(A, 'B0STAFFEL3', '2026-12-27', { staffelseiteGesperrt: true }, 'in Deutschland gesperrt')
  pruefe('eine gesperrte Staffelseite derselben gti, jünger als das Ja: offen', weg([jaFilm, stumm, staffelSperre], { B0URTEIL01: 1, B0WEGSEITE: 1, B0STAFFEL3: 1 }), OFFEN)
  pruefe('… älter als das Ja: das Ja gilt', weg([jaFilm, stumm, { ...staffelSperre, checkedAt: '2026-08-01' }], { B0URTEIL01: 1, B0WEGSEITE: 1, B0STAFFEL3: 1 }), JA)

  console.log('\nEin Urteil der Seite wählt keinen Weg')
  const GLEICH = { B0URTEIL01: 1, B0WEGSEITE: 1, B0OHNETON1: 2 }
  const nachher = (wege: string[], zeilen: Zeile[] = [jaFilm, stumm]): string[] => baue(zeilen, { [A]: wege }, GLEICH).wege[A]!
  pruefe('ein Weg ohne eigenen Beleg wechselt zur Adresse des Ja, nicht zur jüngeren Kanal-Adresse', nachher(['B0UNBEKANN']), ['B0URTEIL01:true'])
  pruefe('neben einem Weg ohne deutschen Ton kommt die Seite des Ja einmal dazu', nachher(['B0OHNETON1'], [stumm, jaFilm, serie(A, 'B0OHNETON1', '2026-12-26', { dub: false })]), ['B0OHNETON1:false', 'B0URTEIL01:true'])
  const { kanalSeiteOhneAussage } = await import('./lib/kanal-wissen.ts')
  schreibe([jaFilm, serie(A, 'B0WEGSEITE', '2026-08-23', { dub: false })], {})
  pruefe('eine Seite mit überholtem eigenem Urteil hat eine Aussage', kanalSeiteOhneAussage(ladeHandbelege(), A, AMAZON + 'B0WEGSEITE'), false)
  schreibe([jaFilm, stumm], GLEICH)
  const belege = ladeHandbelege()
  pruefe('die Kanal-Seite gilt weiter als Seite ohne eigene Aussage, die des Ja nicht', [kanalSeiteOhneAussage(belege, A, AMAZON + 'B0WEGSEITE'), kanalSeiteOhneAussage(belege, A, AMAZON + 'B0URTEIL01')], [true, false])

  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  /** Der echte Abschluss führt Wege gleicher gti zusammen; liefert die Adressen, die bleiben. */
  const abschluss = (id: number, adressen: string[]): string[] => {
    const t = { id, slug: `t-${id}`, titleRomaji: `T ${id}`, format: 'MOVIE', episodes: 1, streams: adressen.map((a) => ({ platform: 'primevideo', url: AMAZON + a, dub: true, zugang: 'abo' })) } as unknown as Title
    const leer = { anisearch: {}, releases: [], zugangJeAdresse: new Map(), tmdbMehrdeutig: new Set<string>(), toteAdressen: new Set<string>(), linkBefunde: {}, verweiseEntfernt: [], crAdresseZu: () => undefined, beantworteteSuchen: new Set<string>(), suchOffen: [] }
    schliesseWegeAb({ ...leer, titles: new Map([[id, t]]), alleChecks: belege, lautPruefungTot: () => false, checksJePlattform: new Map(), belegFuer: () => undefined })
    return t.streams.map((s) => s.url.replace(AMAZON, ''))
  }
  pruefe('zwei Wege derselben Seite: der mit eigenem Urteil bleibt (Kokoro Connect)', abschluss(A, ['B0WEGSEITE', 'B0URTEIL01']), ['B0URTEIL01'])
  pruefe('… in umgekehrter Reihenfolge', abschluss(A, ['B0URTEIL01', 'B0WEGSEITE']), ['B0URTEIL01'])
  const { fuehrePrimeSeitenZusammen } = await import('./bau/aniverse-wird-kanal.ts')
  const anderer = { id: 900002, streams: ['B0WEGSEITE', 'B0URTEIL01'].map((a) => ({ platform: 'primevideo', url: AMAZON + a, dub: true })) } as unknown as Title
  fuehrePrimeSeitenZusammen([anderer], [], { 'amazon:b0wegseite': gti(1), 'amazon:b0urteil01': gti(1) }, belege)
  pruefe('… beim anderen Titel bleibt der erste', anderer.streams.map((s) => s.url), [AMAZON + 'B0WEGSEITE'])

  console.log('\nDer Lader')
  const netflix = 'https://www.netflix.com/title/1'
  schreibe([jaFilm, { ...stumm, platform: 'netflix', url: netflix }, stumm], {})
  const geladen = ladeHandbelege()
  pruefe('ein Adressbeleg bei Netflix bleibt ohne Urteil', geladen.find((c) => c.url === netflix)?.dub, undefined)
  const zweite = geladen.find((c) => c.url === AMAZON + 'B0WEGSEITE')
  pruefe('die Zeile behält Adresse, Notiz und Datum', [zweite?.dub, zweite?.note, zweite?.checkedAt], [true, stumm.note, '2026-12-26'])
  const einigeAlt = film(A, 'B0URTEIL02', 'B0URTEIL01', '2026-08-01', { dub: true }, 'zugang=kauf, aelter')
  schreibe([jaFilm, einigeAlt, stumm], {})
  const einig = ladeHandbelege()[1]
  pruefe('sind sich zwei Zeilen einig, bleibt jede, wie sie ist', [einig?.checkedAt, einig?.note], ['2026-08-01', einigeAlt.note])
  schreibe([jaFilm, serie(A, 'B0WEGSEITE', '2026-08-23', { dub: false }, 'regionsperre=weg')], {})
  const ueberholt = ladeHandbelege()[1]
  pruefe('eine überholte Zeile nimmt die Notiz des jüngeren Urteils', [ueberholt?.dub, ueberholt?.note], [true, jaFilm.note])
  schreibe([kanal(A, 'B0WEGSEITE', '2026-10-01'), gesperrt], {})
  pruefe('eine Sperre bringt ihre Notiz mit', ladeHandbelege().map((c) => c.note), [gesperrt.note, gesperrt.note])
  schreibe([jaFilm, { ...staffelSperre, anilistId: 900002 }, stumm], {})
  pruefe('eine Sperre bei einem anderen Titel ändert nichts', ladeHandbelege().map((c) => c.dub), [true, true])
  pruefe('keine Zeile kommt dazu, das Ja bleibt an seiner Adresse', [geladen.length, geladen[0]?.url, geladen[0]?.checkedAt], [3, jaFilm.url, '2026-08-24'])

  console.log('\nBausteine')
  const { uebertrageUrteile, urteilStammtVonDerSeite } = await import('./lib/selbe-seite.ts')
  const [eigen, leer] = [{ anilistId: A, platform: 'primevideo', url: AMAZON + 'B0URTEIL01', dub: true, checkedAt: '2026-08-24' } as const, { anilistId: A, platform: 'primevideo', url: AMAZON + 'B0WEGSEITE', checkedAt: '2026-12-26' } as const]
  const gleicheGti = { 'amazon:b0urteil01': gti(1), 'amazon:b0wegseite': gti(1) }
  const ergebnis = uebertrageUrteile([leer, eigen], [], gleicheGti)
  pruefe('nur die Zeile ohne Urteil ist ersetzt, die Reihenfolge bleibt', [ergebnis[0]?.dub, ergebnis[0]?.urteilDerSeite, ergebnis[1] === eigen], [true, true, true])
  pruefe('ohne belegte gti bleibt alles, wie es war', uebertrageUrteile([leer, eigen], [], {}).map((c, i) => c === [leer, eigen][i]), [true, true])
  const stammt = urteilStammtVonDerSeite(ergebnis)
  pruefe('die Marke gilt je Titel und Adresse, in jeder Schreibweise', [stammt(A, 'https://www.amazon.de/dp/B0WEGSEITE'), stammt(A, eigen.url), stammt(900002, leer.url)], [true, false, false])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler) {
  console.error(`\n${fehler} von ${faelle} Fällen rot`)
  process.exit(1)
}
console.log(`\ncheck-urteil-selbe-seite: ${faelle} Fälle ok`)
