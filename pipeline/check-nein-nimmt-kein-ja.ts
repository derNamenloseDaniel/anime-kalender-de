/**
 * Zusicherung: **Ein Nein gilt für die Folgen, die es nennt, und nimmt kein Ja für andere Folgen weg** (02.01.2027), bei Anime und Cartoons gleich.
 * Anlass Neo Yokio (-74044, Netflix): „Folgen 1–6 mit deutschem Ton“, dann „Folge 7 ohne“; der Weg stand ohne Deutsch da. One Piece (21) verlor
 * seinen Netflix-Weg am 02.01.2027 ganz, weil die letzten drei Meldungen die Folgen ab 1089 verneinen.
 * Geprüft wird der echte Weg: Handbeleg-Datei einer Kulisse (`AK_ROOT`) → Lader → Anime über `sammleBelege` und `werteLinkpruefungAus`,
 * Cartoons über `wendeCartoonBelegeAn`.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-nein-nimmt-kein-ja.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PlatformId, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'ak-nein-kein-ja-'))
process.env.AK_ROOT = kulisse
let fehler = 0
let faelle = 0
function pruefe(name: string, ist: string, soll: string): void {
  faelle++
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}: „${ist}“ statt „${soll}“`)
}

type Bereich = [von: number, bis: number, dub: boolean]
type Zeile = { anilistId: number; platform: PlatformId; url: string; checkedAt: string; note?: string } & Record<string, unknown>
const NETFLIX = 'https://www.netflix.com/title/'
const AMAZON = 'https://www.amazon.de/gp/video/detail/'
const kurz = (url: string): string => url.replace(NETFLIX, '').replace(AMAZON, '')
/** Eine Meldung mit Folgenbereichen, wie `pruefungen-eintrag.ts` sie schreibt: `dub` ist Ja, sobald eine genannte Folge deutsch ist. */
const meldung = (id: number, url: string, checkedAt: string, bereiche: Bereich[], note?: string): Zeile => ({
  anilistId: id,
  platform: url.startsWith(AMAZON) ? 'primevideo' : 'netflix',
  url,
  checkedAt,
  dub: bereiche.some((b) => b[2]),
  dubRanges: bereiche.map(([from, to, dub]) => ({ from, to, dub })),
  ...(note ? { note } : {}),
})
/** Ein Urteil zur ganzen Seite, ohne Bereiche. */
const ganz = (id: number, url: string, checkedAt: string, urteil: Record<string, unknown>, note = ''): Zeile => ({ ...meldung(id, url, checkedAt, []), dub: undefined, dubRanges: undefined, ...urteil, note })
const gelesen = (seite: string, folgen: number): string => `Tonspuren: Deutsch — Amazon-Seite ${seite}: alle ${folgen} Folgen geprüft, Abos: Prime, zugang=abo`

try {
  mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
  const { sammleBelege } = await import('./bau/09-1-belege.ts')
  const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')
  const { wendeCartoonBelegeAn } = await import('./bau/cartoon-belege.ts')
  const { loadDubChecks } = await import('./lib/dub-confirmed.ts')

  const zeig = (t: Title): string =>
    t.streams.map((s) => `${kurz(s.url)} ${s.dub === undefined ? 'offen' : s.dub ? 'ja' : 'nein'}${(s.dubRanges ?? []).map((r) => ` ${r.dub ? '+' : '-'}${r.from}–${r.to}`).join('')}`).join(' | ')
  const schreibe = (zeilen: Zeile[]): void => writeFileSync(join(kulisse, 'data', 'dub-confirmed.yaml'), JSON.stringify(zeilen))
  const titel = (id: number, wege: string[]): Title =>
    ({ id, slug: `t${id}`, streams: wege.map((url) => ({ platform: url.startsWith(AMAZON) ? 'primevideo' : 'netflix', url })) }) as unknown as Title
  /** Wege des Anime nach der Linkprüfung; `wege` sind die, die der Titel aus anderen Quellen hat. */
  const anime = (zeilen: Zeile[], wege: string[] = []): string => {
    schreibe(zeilen)
    const t = titel(zeilen[0]!.anilistId, wege)
    const titles = new Map([[t.id, t]])
    const belege = sammleBelege({ releases: [], titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), crDub: { scrapedAt: '', serien: [] } as never })
    werteLinkpruefungAus({ ...belege, titles, vorherTitles: [] })
    return zeig(t)
  }
  const cartoon = (zeilen: Zeile[], wege: string[] = []): string => {
    schreibe(zeilen)
    const t = titel(zeilen[0]!.anilistId, wege)
    wendeCartoonBelegeAn([t], loadDubChecks())
    return zeig(t)
  }

  console.log('\nDie echten Fälle')
  const NEO = `${NETFLIX}80152350`
  const neo = (id: number): Zeile[] => [
    ganz(id, NEO, '2026-10-12', { dub: true }, 'Folgen 1–6 mit deutschem Ton — Tonspuren: en|Englisch [Original], de|Deutsch'),
    meldung(id, NEO, '2026-10-12', [[7, 7, false]], 'Folge 7 ohne deutschen Ton — Netflix: Rosa Weihnachten'),
  ]
  pruefe('Neo Yokio: 1–6 deutsch, 7 nicht', cartoon(neo(-74044), [NEO]), '80152350 ja +1–6 -7–7')
  pruefe('… ohne Weg aus TMDB legt der Beleg ihn an', cartoon(neo(-74044)), '80152350 ja +1–6 -7–7')
  pruefe('… Zeilen getauscht: dasselbe', cartoon(neo(-74044).reverse(), [NEO]), '80152350 ja +1–6 -7–7')
  pruefe('… als Anime gerechnet: dasselbe', anime(neo(74044), [NEO]), '80152350 ja +1–6 -7–7')
  const OP = `${NETFLIX}80107103`
  const onePiece = (id: number): Zeile[] => [
    meldung(id, OP, '2026-12-25', [[1, 130, true], [1089, 1180, false]]),
    meldung(id, OP, '2027-01-02', [[62, 77, true]]),
    meldung(id, OP, '2027-01-02', [[93, 130, true]]),
    meldung(id, OP, '2027-01-02', [[1089, 1122, false]]),
    meldung(id, OP, '2027-01-02', [[1123, 1155, false]]),
  ]
  pruefe('One Piece: 1–130 bleiben deutsch', anime(onePiece(21), [OP]), '80107103 ja +1–130 -1089–1180')
  pruefe('… als Cartoon gerechnet: dasselbe', cartoon(onePiece(-21), [OP]), '80107103 ja +1–130 -1089–1180')
  const OGGY = `${NETFLIX}81105561`
  const oggy = [meldung(-131721, OGGY, '2026-10-13', [[127, 195, false]]), meldung(-131721, OGGY, '2026-10-13', [[49, 87, true]]), meldung(-131721, OGGY, '2026-10-13', [[1, 48, false]])]
  for (const [wie, zeilen] of [['Ja in der Mitte', oggy], ['Ja zuerst', [oggy[1]!, oggy[0]!, oggy[2]!]], ['Ja zuletzt', [oggy[0]!, oggy[2]!, oggy[1]!]]] as const)
    pruefe(`Oggy Oggy, ${wie}`, cartoon([...zeilen]), '81105561 ja -1–48 +49–87 -127–195')

  console.log('\nDas jüngere Urteil zu derselben Folge')
  const X = `${NETFLIX}1`
  const beide = (name: string, zeilen: (id: number) => Zeile[], soll: string, cartoonSoll = soll): void => {
    pruefe(`${name} (Anime)`, anime(zeilen(900001), [X]), soll)
    pruefe(`${name} (Cartoon)`, cartoon(zeilen(-900001), [X]), cartoonSoll)
  }
  beide('jüngeres Nein zu einer Folge von dreien', (id) => [meldung(id, X, '2026-10-01', [[1, 3, true]]), meldung(id, X, '2026-10-02', [[2, 2, false]])], '1 ja +1–1 -2–2 +3–3')
  beide('älteres Nein, jüngeres Ja', (id) => [meldung(id, X, '2026-10-02', [[2, 3, true]]), meldung(id, X, '2026-10-01', [[1, 3, false]])], '1 ja -1–1 +2–3')
  beide('jüngeres Nein nennt alle Folgen des Ja: kein Deutsch', (id) => [meldung(id, X, '2026-10-01', [[1, 3, true]]), meldung(id, X, '2026-10-02', [[1, 4, false]])], '1 nein -1–4', '')
  beide('nur Nein bleibt Nein', (id) => [meldung(id, X, '2026-10-01', [[1, 3, false]]), meldung(id, X, '2026-10-02', [[4, 6, false]])], '1 nein -1–6', '')
  beide('älteres Ja zu anderen Folgen steht hinter Ja und Nein in der Datei', (id) => [meldung(id, X, '2026-10-01', [[1, 3, true]]), meldung(id, X, '2026-10-02', [[1, 3, false]]), meldung(id, X, '2026-10-01', [[4, 6, true]])], '1 ja -1–3 +4–6')

  console.log('\nEin Nein zur ganzen Seite')
  const neinGanz = (id: number, am: string) => ganz(id, X, am, { dub: false })
  beide('jüngeres Nein zur ganzen Seite nimmt alles (Babylon)', (id) => [meldung(id, X, '2026-08-25', [[1, 12, true]]), neinGanz(id, '2026-11-15')], '1 nein', '')
  beide('… ein Nein zu einer Folge danach holt die übrigen nicht zurück', (id) => [meldung(id, X, '2026-08-25', [[1, 12, true]]), neinGanz(id, '2026-11-15'), meldung(id, X, '2026-12-01', [[3, 3, false]])], '1 nein -3–3', '')
  beide('… ein Ja zu einer Folge danach gilt nur für sie', (id) => [meldung(id, X, '2026-08-25', [[1, 12, true]]), neinGanz(id, '2026-11-15'), meldung(id, X, '2026-12-01', [[3, 3, true]])], '1 ja +3–3')
  beide('älteres Nein zur ganzen Seite zählt nicht gegen jüngere Folgen', (id) => [neinGanz(id, '2026-08-25'), meldung(id, X, '2026-11-15', [[1, 2, true]])], '1 ja +1–2')
  beide('„nicht verfügbar“ danach: kein Weg', (id) => [meldung(id, X, '2026-08-25', [[1, 12, true]]), ganz(id, X, '2026-11-15', { available: false })], '')
  beide('„nicht verfügbar“, danach Ja zu zwei Folgen: nur die zwei', (id) => [meldung(id, X, '2026-08-25', [[1, 12, true]]), ganz(id, X, '2026-11-15', { available: false }), meldung(id, X, '2026-12-01', [[1, 2, true]])], '1 ja +1–2')
  beide('Ja ohne bekannte Folgen, jüngeres Nein mit Folgen: das Nein gilt', (id) => [ganz(id, X, '2026-08-25', { dub: true }), meldung(id, X, '2026-11-15', [[1, 12, false]])], '1 nein -1–12', '')

  console.log('\nJüngeres Ja zur ganz gelesenen Amazon-Seite')
  const GQ = `${AMAZON}B0CY9PY3VC`
  const seite = (id: number, alt: Bereich[], folgen: number, am = '2026-12-21') => [meldung(id, GQ, '2026-08-25', alt), ganz(id, GQ, am, { dub: true }, gelesen('B0CY9PY3VC', folgen))]
  pruefe('Gundam GQuuuuuuX: 5–12 sind seit Dezember deutsch', anime(seite(185213, [[1, 4, true], [5, 12, false]], 12), [GQ]), 'B0CY9PY3VC ja +1–12')
  pruefe('Infinite Dendrogram: 12 und 13 fehlten', anime(seite(107420, [[1, 11, true]], 13), [GQ]), 'B0CY9PY3VC ja +1–13')
  pruefe('Yu-Gi-Oh! Zexal: Die Seite beginnt bei unserer Folge 50, ihre Zahl sagt nichts über 1–49', anime(seite(10015, [[50, 73, true]], 49), [GQ]), 'B0CY9PY3VC ja +50–73')
  pruefe('Seite kürzer als der Bereich: bleibt', anime(seite(900002, [[1, 24, false]], 12), [GQ]), 'B0CY9PY3VC ja -1–24')
  pruefe('am selben Tag: bleibt', anime(seite(900002, [[1, 4, true], [5, 12, false]], 12, '2026-08-25'), [GQ]), 'B0CY9PY3VC ja +1–4 -5–12')
  pruefe('… auch ohne Nein: nur eine jüngere Lesung ergänzt', anime(seite(900002, [[1, 4, true]], 12, '2026-08-25'), [GQ]), 'B0CY9PY3VC ja +1–4')
  pruefe('Bereich beginnt nicht bei 1, die Seite ist lang genug: bleibt', anime(seite(900002, [[5, 8, true]], 12), [GQ]), 'B0CY9PY3VC ja +5–8')
  pruefe('Cartoon: Die Seite zählt nur ihre Staffel, bleibt', cartoon(seite(-900002, [[1, 4, true]], 12), [GQ]), 'B0CY9PY3VC ja +1–4')

  console.log('\nMehrere Seiten: dieselbe Wahl wie bei den Anime')
  const [A, B] = [`${AMAZON}B0SEITE001`, `${AMAZON}B0SEITE002`]
  const voll = (id: number, url: string, folgen: number, am = '2026-10-12') => ganz(id, url, am, { dub: true }, gelesen(kurz(url), folgen))
  const mehrere = (name: string, zeilen: (id: number) => Zeile[], soll: string): void => {
    pruefe(`${name} (Anime)`, anime(zeilen(900003)), soll)
    pruefe(`${name} (Cartoon)`, cartoon(zeilen(-900003)), soll)
  }
  mehrere('gleicher Tag: die Seite mit mehr Folgen (Bianca Zauberkind: 26 statt 7)', (id) => [voll(id, A, 26), voll(id, B, 7)], 'B0SEITE001 ja')
  mehrere('die jüngere Seite', (id) => [voll(id, A, 7, '2026-12-26'), voll(id, B, 26)], 'B0SEITE001 ja')
  mehrere('Adresse und Folgen aus derselben Zeile (Lost in Oz)', (id) => [{ ...meldung(id, A, '2026-10-12', [[1, 13, true]]), note: gelesen('B0SEITE001', 13) }, voll(id, B, 14)], 'B0SEITE002 ja')
  const kanal = (id: number): Zeile => ganz(id, B, '2026-12-26', { dub: true }, `${gelesen('B0SEITE002', 40)} — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg`)
  pruefe('Cartoon: jüngere Kanal-Seite ohne Urteil nimmt dem Ja den Weg nicht', cartoon([voll(-900004, A, 7), kanal(-900004)]), 'B0SEITE001 ja')
  pruefe('Cartoon: nur die Kanal-Seite: Sprache offen', cartoon([kanal(-900004)]), 'B0SEITE002 offen')
  pruefe('Cartoon: zwei Kanal-Seiten: die jüngere', cartoon([{ ...kanal(-900004), url: A, checkedAt: '2026-10-12' }, kanal(-900004), { ...kanal(-900004), url: `${AMAZON}B0SEITE003`, checkedAt: '2026-10-13' }]), 'B0SEITE002 offen')
  const weg = { ...voll(-900004, A, 7), available: false }
  pruefe('Cartoon: „nicht verfügbar“ zählt nicht als Weg mit Ja', String(wendeCartoonBelegeAn([titel(-900004, [])], [weg])), '0')
  const suche = { ...ganz(-900004, 'https://www.amazon.de/s?k=x', '2026-12-26', { dub: true }), platform: 'primevideo' as const }
  const ohneAdresse = { ...suche, url: undefined } as unknown as Zeile
  pruefe('Cartoon: Ja ohne Adresse, dann Ja an der Suche: deren Adresse bleibt', cartoon([ohneAdresse, suche]), 'https://www.amazon.de/s?k=x ja')
  const [eins, zwei] = [titel(-900005, []), titel(-900006, [])]
  const zahl = wendeCartoonBelegeAn([eins, zwei], [voll(-900005, A, 7), meldung(-900005, X, '2026-10-12', [[1, 2, true]]), voll(-900006, B, 7), kanal(-900006)])
  pruefe('Cartoons: je Titel und Anbieter ein Weg, gezählt werden die mit Ja', `${zeig(eins)} / ${zeig(zwei)} / ${zahl}`, 'B0SEITE001 ja | 1 ja +1–2 / B0SEITE002 ja / 3')
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (faelle !== 53) {
  fehler++
  console.error(`  ✖ ${faelle} Fälle gelaufen, 53 erwartet`)
}
console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
