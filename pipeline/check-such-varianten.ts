/**
 * Zusatzwörter, Staffeln, Filme, Kürzel und Verlag in der Suche (28.12.2026): „naruto deutsch“ fand nichts, „mha“ zeigte zuerst „Baumhausdetektive“,
 * „steelbook“ nur ähnlich klingende Namen. Feste Fixtures, kein Datenbestand; die echten Suchen prüft `check-suche-rang-bestand.ts`.
 * Aufruf: npx tsx pipeline/check-such-varianten.ts
 */
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { EMPTY_FILTERS, filterEvents, filterTitles } from '../web/src/lib/filters.ts'
import { ladeSuchVarianten, sucheMitFundstellen, woerter, type Fundstelle } from '../web/src/lib/search.ts'
import { kuerzelVon, passtZusatz, zerlegeEingabe } from '../web/src/lib/such-varianten.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

const titel = (id: number, titleDe: string, mehr: Partial<Title> = {}): Title =>
  ({ id, titleDe, genres: [], keywords: [], streams: [], dubConfidence: 'high', format: 'TV', ...mehr }) as unknown as Title

const bestand: Title[] = [
  titel(900001, 'Baumhausdetektive'),
  titel(900002, 'My Hero Academia: Two Heroes', { format: 'MOVIE' }),
  titel(900003, 'My Hero Academia'),
  titel(900004, 'My Hero Academia 2'),
  titel(900005, 'Naruto Shippuden'),
  titel(900006, 'Naruto'),
  titel(900007, 'Boruto: Naruto the Movie', { format: 'MOVIE' }),
  titel(900008, 'Steel Ball Run'),
  titel(900009, 'Frieren', { titleEn: 'Frieren' }),
  titel(900010, 'Frieren', { titleEn: 'Frieren Season 2' }),
  titel(900011, 'Overlord'),
  titel(900012, 'Overlord IV'),
  titel(900013, 'One Punch Man Season 2 OVA', { format: 'OVA' }),
  titel(900014, 'One Punch Man'),
  titel(900015, 'One Punch Man 2'),
  titel(900016, 'Pokémon 2: Die Macht des Einzelnen', { format: 'MOVIE' }),
  titel(900017, 'Pokémon', { titleEn: 'Pokemon Black Season 2' }),
  titel(900018, 'The Walking Dead'),
  titel(900019, 'The Walking Dead Anime'),
  titel(900020, 'Chainsaw Man'),
  titel(900021, 'Demon Slayer: Kimetsu no Yaiba'),
  titel(900022, 'Spy × Family'),
  titel(900023, 'Die Simpsons gegen die Zukunft: Der Film', { format: 'MOVIE' }),
  titel(900024, 'Die Simpsons'),
  titel(900025, 'Tarzan'),
  titel(900026, 'Tarzan of the Apes'),
  titel(900027, 'Dschungelkind'),
]
const steelbook = { slug: 'r-1', titleId: 900011, name: 'Overlord Vol. 1', publisher: 'KSM Anime', edition: 'Limited Steelbook', platform: 'disc', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-10-01' } } as unknown as Release
const imKino = { ...steelbook, slug: 'r-2', titleId: 900007, name: 'Boruto: Naruto the Movie', publisher: undefined, edition: undefined } as unknown as Release
const imFernsehen = { ...imKino, slug: 'r-3', titleId: 900006, name: 'Naruto' } as unknown as Release
const daten = {
  releases: [steelbook, imFernsehen, imKino],
  releasesByTitle: new Map([[900011, [steelbook]]]),
  titleById: new Map(bestand.map((t) => [t.id, t])),
  events: ['r-1', 'r-2', 'r-3'].map((releaseSlug) => ({ releaseSlug, platform: 'disc', releaseType: 'batch' }) as unknown as ReleaseEvent),
} as unknown as Dataset
const suche = (q: string, stellen?: Map<string, Fundstelle[]>): number[] =>
  filterTitles(bestand, daten, { ...EMPTY_FILTERS, search: q }, '2026-12-28', new Set(), stellen).map((t) => t.id)
const kurz = (q: string): number[] => suche(q).map((id) => id - 900000)

/** Sucht in einer kleinen Liste; je Eintrag alle Namen, der erste ist der sichtbare. Heraus kommen die sichtbaren Namen. */
const inListe = (liste: string[][], q: string, format?: (n: string[]) => string): string[] =>
  sucheMitFundstellen(liste, q, (n) => n.map((text) => ({ art: 'titel' as const, text })), (n) => n, (n) => n[0]!, format).map((t) => t.item[0]!)

/* Vor dem Paket zählt die Eingabe wörtlich, nichts geht kaputt. */
pruefe('ohne Paket: wörtliche Suche', [kurz('naruto'), kurz('naruto deutsch'), kurz('mha')], [[6, 5, 7], [], [1]])
pruefe('das Paket lädt', await ladeSuchVarianten(), true)

/* Nebenwörter schränken nichts ein. */
const naruto = kurz('naruto')
pruefe('naruto', naruto, [6, 5, 7])
for (const wort of ['deutsch', 'german', 'synchro', 'ger dub', 'anime', 'stream']) pruefe(`naruto ${wort} zeigt dasselbe wie naruto`, kurz(`naruto ${wort}`), naruto)
pruefe('das Nebenwort darf vorn stehen', kurz('deutsch naruto'), naruto)
pruefe('Tippfehler neben einem Nebenwort', kurz('narutto deutsch'), naruto)
pruefe('das Wort im Namen geht vor', kurz('the walking dead anime'), [19, 18])
pruefe('ohne das Wort bleibt die Reihenfolge', kurz('the walking dead'), [18, 19])
pruefe('nur Nebenwörter: alle Titel', kurz('german dub').length, bestand.length)
pruefe('nur ein Nebenwort, das ein Name trägt: dieser Name', kurz('anime'), [19, 11])
pruefe('nur eine Staffel, die es nicht gibt: nichts', kurz('staffel 7'), [])
pruefe('unbekannter Name bleibt leer', kurz('qqxxyyzz deutsch'), [])

/* Film */
pruefe('naruto film zeigt den Film', kurz('naruto film'), [7])
pruefe('ohne Film bleibt das Werk', kurz('frieren film'), kurz('frieren'))

/* Staffel */
pruefe('Staffel 2 steht nur im englischen Namen', kurz('frieren staffel 2'), [10])
pruefe('die bloße Zahl führt zur Staffel', kurz('frieren 2'), [10])
pruefe('Staffel mit Nebenwort dahinter', kurz('frieren staffel 2 deutsch'), [10])
pruefe('römische Zahl', kurz('overlord staffel 4'), [12])
pruefe('die Zugabe steht hinter der Staffel', kurz('one punch man staffel 2'), [15, 13])
pruefe('Kürzel und Staffel', kurz('mha staffel 2'), [4])
pruefe('Staffel gibt es nicht: das Werk', kurz('overlord staffel 7'), kurz('overlord'))
pruefe('Zahl gibt es nicht: nichts dazuerfinden', kurz('overlord 7'), [])
pruefe('„2“ am Anfang eines Filmnamens gehört zum Namen', kurz('pokemon 2')[0], 16)
pruefe('„Staffel 2“ meint dort die Serie', kurz('pokemon staffel 2'), [17])

/* Kürzel */
pruefe('mha: Kürzel vor Bruchstück, kürzester Name zuerst', kurz('mha'), [3, 4, 2, 1])
pruefe('kny: Kürzel des hinteren Namensteils', kurz('kny'), [21])
pruefe('sxf: das Malzeichen zählt als x', kurz('sxf'), [22])
pruefe('csm: Kürzel von Hand', kurz('csm'), [20])
pruefe('ds: Kürzel von Hand auch neben einem Wortanfang', kurz('ds')[0], 21)
pruefe('ein Wortanfang ist kein Kürzel', kurz('over'), [11, 12])
const stellen = new Map<string, Fundstelle[]>()
suche('mha', stellen)
pruefe('die Fundstelle nennt den abgekürzten Namen', stellen.get('900003')?.map((f) => [f.art, f.feld, f.teil, f.suchwort]), [['titel', 'My Hero Academia', 'My Hero Academia', 'mha']])
suche('frieren staffel 2', stellen)
pruefe('die Fundstelle nennt auch die Staffel', stellen.get('900010')?.map((f) => [f.feld, f.suchwort]), [['Frieren', 'frieren'], ['Frieren Season 2', '2']])
pruefe('kuerzelVon: je Namensteil, ohne Artikel und Staffel', ['The Seven Deadly Sins', 'Demon Slayer: Kimetsu no Yaiba', 'Attack on Titan Season 3', 'JoJo’s Bizarre Adventure', 'Film Noir Club'].map((n) => kuerzelVon(n).map((k) => k.kurz)), [['tsds', 'sds'], ['ds', 'kny'], ['aot'], ['jba'], ['fnc']])

/* Genaue Namen */
pruefe('Die Simpsons: der ganze Name vor dem Bruchstück', kurz('die simpsons')[0], 24)
pruefe('tarzan of: „Tarzan“ ist nicht genau das Getippte', kurz('tarzan of')[0], 26)
pruefe('tarzan', kurz('tarzan'), [25, 26])
pruefe('zusammengeschrieben ist genau, auch wenn ein anderer Name so beginnt', inListe([['Sandland Abenteuer'], ['Sand Land']], 'sandland'), ['Sand Land', 'Sandland Abenteuer'])
pruefe('zusammengeschrieben mit Satzzeichen am Anfang', inListe([['Hacker'], ['.hack//SIGN']], 'hacksign'), ['.hack//SIGN'])
pruefe('Kürzel nur, wenn kein Wort so beginnt', [inListe([['Made in Abyss'], ['Mia and Me']], 'mia'), inListe([['Made in Abyss'], ['Monster Mia']], 'mia'), inListe([['Made in Abyss'], ['Damian']], 'mia')], [['Mia and Me'], ['Monster Mia'], ['Made in Abyss', 'Damian']])
pruefe('Kürzel: der kürzeste Name zuerst, nicht der alphabetisch erste', inListe([['Zeta Kino Oberwelten'], ['Zeta Kino Omega']], 'zko'), ['Zeta Kino Omega', 'Zeta Kino Oberwelten'])
pruefe('Kürzel: der kürzere Name geht auch dem sichtbaren vor', inListe([['Zeta Kino Oberwelten'], ['Sieben Sünden X', 'Zeta Kino Omega']], 'zko'), ['Sieben Sünden X', 'Zeta Kino Oberwelten'])
pruefe('Kürzel: die Fundstelle nennt den kürzesten Namen', sucheMitFundstellen([['Zeta Kino Omega: Zwei', 'Zeta Kino Omega', 'Zeta Kino Omega: Drei']], 'zko', () => [], (n) => n)[0]?.fundstellen.map((f) => f.feld), ['Zeta Kino Omega'])
pruefe('Name und Kürzel zusammen', inListe([['Bleach'], ['Bleach: Thousand-Year Blood War'], ['The Year Blue Wood']], 'bleach tybw'), ['Bleach: Thousand-Year Blood War'])
pruefe('ein Treffer steht nur einmal da', inListe([['My Hero Academia', 'Xmha'], ['Baumhaus']], 'mha'), ['My Hero Academia', 'Baumhaus'])
pruefe('nur eine Staffel in der Eingabe: der Name, der sie trägt, der sichtbare zuerst', inListe([['Anderer', 'Serie Staffel 2'], ['Serie Staffel 2'], ['Nichts']], 'staffel 2'), ['Serie Staffel 2', 'Anderer'])
pruefe('Kürzel von Hand', ['bc', 'tg', 'sds', 'ygo', 'csm'].map((k) => inListe([['Blaue Chroniken'], ['Turm Garten'], ['Sieben der Sieben'], ['Yes Good Old'], ['Cool Super Mix'], ['Black Clover'], ['Tokyo Ghoul'], ['The Seven Deadly Sins'], ['Yu-Gi-Oh!'], ['Chainsaw Man']], k)), [['Black Clover'], ['Tokyo Ghoul'], ['The Seven Deadly Sins'], ['Yu-Gi-Oh!'], ['Chainsaw Man']])
pruefe('römische Zahlen zwei bis sechs', [2, 3, 4, 6].map((nr) => inListe([['Reihe'], ['Reihe II'], ['Reihe III'], ['Reihe IV'], ['Reihe VI']], `reihe staffel ${nr}`)), [['Reihe II'], ['Reihe III'], ['Reihe IV'], ['Reihe VI']])
pruefe('Füllwörter in Name und Eingabe zählen bei Staffeln nicht', inListe([['Haus der Lichter', 'Haus Lichter Staffel 2 Neu'], ['Ein Haus der Lichter Staffel 2']], 'haus der lichter staffel 2'), ['Ein Haus der Lichter Staffel 2', 'Haus der Lichter'])
pruefe('ein genauer Zweitname schlägt einen sichtbaren Namen, der so beginnt', inListe([['Eva Abenteuer'], ['Neon Genesis Evangelion', 'EVA']], 'eva'), ['Neon Genesis Evangelion', 'Eva Abenteuer'])
pruefe('ein genauer Zweitname schlägt ein Wort im sichtbaren Namen', inListe([['Eule Eva'], ['Neon Genesis Evangelion', 'EVA']], 'eva'), ['Neon Genesis Evangelion', 'Eule Eva'])

/* Verlag und Ausgabe */
pruefe('steelbook: die Ausgabe vor ähnlichen Namen', kurz('steelbook'), [11, 8])
pruefe('ksm: der Verlag', kurz('ksm'), [11])
suche('steelbook', stellen)
pruefe('die Fundstelle nennt die Ausgabe', stellen.get('900011')?.map((f) => [f.art, f.wort]), [['ausgabe', 'Steelbook']])
pruefe('Name und Ausgabe zusammen', kurz('overlord steelbook'), [11])
pruefe('Kalender: Nebenwort, Verlag, Film', ['overlord deutsch', 'ksm', 'naruto film', 'overlord film'].map((q) => filterEvents(daten, { ...EMPTY_FILTERS, search: q }, '2026-12-28', new Set()).map((e) => e.releaseSlug)), [['r-1'], ['r-1'], ['r-2'], ['r-1']])
pruefe('ein Bruchstück der Ausgabe schlägt den ähnlichen Namen nicht', kurz('steelb'), [8, 11])

/* Zerlegen */
const z = (q: string) => zerlegeEingabe(woerter(q))
pruefe('ein bloßer Name wird nicht zerlegt', [z('naruto'), z('kaiju no 8'), z('attack on titan teil 2'), z('86'), z('mob psycho 100'), z('naruto 1')], [undefined, undefined, undefined, undefined, undefined, undefined].map(() => null))
pruefe('Film 3: die Zahl zählt Filme', z('naruto film 3'), { rest: ['naruto', '3'], film: true })
pruefe('Staffel und Teil', z('attack on titan staffel 3 teil 2'), { rest: ['attack', 'on', 'titan', 'teil', '2'], staffel: 3, film: false })
pruefe('zweistellige Staffel', z('detektiv conan 12'), { rest: ['detektiv', 'conan'], staffel: 12, blosseZahl: true, film: false })

/* Stufen */
const staffel2 = { rest: ['x'], staffel: 2, film: false }
const stufe = (name: string, format?: string, zusatz: Parameters<typeof passtZusatz>[0] = staffel2, eingabe = 'x staffel 2') => passtZusatz(zusatz, woerter(eingabe), [woerter(name)], format) ?? null
pruefe('Staffel 2: genau · beginnt · trägt · nennt · Zugabe', [stufe('X Staffel 2'), stufe('X Staffel 2 Neu'), stufe('Der X Staffel 2'), stufe('X 2nd Season'), stufe('X Season 2 OVA', 'OVA')], [0, 1, 2, 3, 5])
pruefe('ohne Belang: andere Staffel, Teil 2, Zahl an einer Zugabe, nur die Zahl', [stufe('X Staffel 3'), stufe('X Finale Staffel Teil 2'), stufe('X 2', 'OVA'), stufe('2')], [null, null, null, null])
pruefe('Formate einer Staffel', ['TV', 'TV_SHORT', 'ONA', 'SPECIAL'].map((f) => stufe('X 2', f)), [3, 3, 3, null])
const film = { rest: ['x'], film: true }
pruefe('ein angefangenes Wort genügt für den Namen, nicht für „Film“', [stufe('Xanadu Der Film Special', 'SPECIAL', { rest: ['xan'], film: true }, 'xan film'), stufe('Xanadu Filmmusik', 'SPECIAL', { rest: ['xan'], film: true }, 'xan film')], [4, null])
pruefe('„Haus: Der Film“ ist genau „haus film“', inListe([['Haus Film Zwei'], ['Haus: Der Film']], 'haus film', () => 'MOVIE'), ['Haus: Der Film', 'Haus Film Zwei'])
pruefe('Film: Format stimmt · nur das Wort im Namen · weder noch', [stufe('X Zwei', 'MOVIE', film, 'x film'), stufe('Der X Film Special', 'SPECIAL', film, 'x film'), stufe('X', 'TV', film, 'x film')], [3, 4, null])

console.log(`${fehler ? '✖' : '✓'} Suche mit Zusatzwörtern und Kürzeln: ${faelle} Fälle, ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
