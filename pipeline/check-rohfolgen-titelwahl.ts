/**
 * Zusicherung: **Welcher Titel zu einer gemeldeten Amazon-Adresse gehört, entscheidet `waehleTitel` in fester Stufenfolge — und im Zweifel
 * bleibt die Adresse offen** (`pipeline/lib/rohfolgen-titelwahl.ts`). Stufen: gemeldete Kennung (mit Jahres-Korrektur), Bestandsadresse,
 * Suchadresse, Name (genau vor Anfang, nur eindeutig), Folgentitel (mindestens drei, mehr als die Hälfte, Gleichstand über aniSearch
 * und Menge). Dazu `baueFolgenKarten` (Mindestlänge 5, aniSearch und TMDB getrennt). Alle Soll-Werte sind Literale, Titel und Meldungen
 * erfunden, Kennungen ab 900000. Läuft in `check:logic`.
 */
import type { Title } from '../shared/types.ts'
import type { AsFolgeRoh } from '../shared/folgen-zuordnung.ts'
import type { Rohfolge, TmdbEintrag } from './lib/rohfolgen-zeile.ts'
import { baueFolgenKarten, waehleTitel, type FolgenKarten, type TitelKontext } from './lib/rohfolgen-titelwahl.ts'

const fehler: string[] = []
let zahl = 0
const pruefe = (name: string, ok: boolean, wert?: unknown) => {
  zahl++
  if (!ok) fehler.push(`${name}: ${JSON.stringify(wert)}`)
}

const titel = (id: number, p: Partial<Title> = {}): Title => ({ id, streams: [], watchLinks: [], ...p }) as unknown as Title
const strom = (url: string, seite?: string): Title['streams'] => [{ platform: 'primevideo', url, ...(seite ? { seite } : {}) }] as unknown as Title['streams']
const roh = (url: string, p: Partial<Rohfolge> = {}): Rohfolge => ({ id: 1, url, titel: null, erschienen: null, titel_id: null, serientitel: null, ...p }) as unknown as Rohfolge
const keineKarten: FolgenKarten = { jeTitel: new Map(), nurAniSearch: new Map() }
const kontext = (titles: Title[], suchZuTitel = new Map<string, Set<number>>(), karten = keineKarten): TitelKontext => ({ titles, suchZuTitel, karten })
const ids = (t: Title[]) => JSON.stringify(t.map((x) => x.id))

const URL_A = 'https://www.amazon.de/dp/B0AAAAAAA1'
const URL_B = 'https://www.amazon.de/dp/B0BBBBBBB2'

/* --- Stufe 1 und 2: Kennung vor Adresse --- */
{
  const a = titel(900001, { streams: strom(URL_A) })
  const b = titel(900002, { streams: strom(URL_B) })
  const mitId = waehleTitel([roh(URL_A, { titel_id: 900002 })], kontext([a, b]))
  pruefe('gemeldete Kennung gewinnt gegen die Adresse', ids(mitId.treffer) === '[900002]' && mitId.ausBestand === true && !mitId.nameGenau && !mitId.ueberFolgentitel, mitId)
  const ersteId = waehleTitel([roh(URL_A), roh(URL_A, { titel_id: 900002 })], kontext([a, b]))
  pruefe('die erste Zeile mit Kennung zählt, Zeilen ohne werden übersprungen (Adresse gehörte zu 900001)', ids(ersteId.treffer) === '[900002]', ersteId)
  const nurAdresse = waehleTitel([roh(URL_B)], kontext([a, b]))
  pruefe('ohne Kennung: Bestandsadresse', ids(nurAdresse.treffer) === '[900002]' && nurAdresse.ausBestand === true, nurAdresse)
  const ueberSeite = waehleTitel([roh(URL_A)], kontext([titel(900003, { streams: strom('https://x.example/', URL_A) })]))
  pruefe('Adresse zählt auch über das Feld `seite`', ids(ueberSeite.treffer) === '[900003]', ueberSeite)
  const unbekannt = waehleTitel([roh('https://www.amazon.de/dp/B0ZZZZZZZZ')], kontext([a, b]))
  pruefe('unbekannte Adresse ohne Name: offen', ids(unbekannt.treffer) === '[]' && unbekannt.ausBestand === false, unbekannt)
  const zwei = titel(900004, { streams: strom(URL_A) })
  const geteilt = waehleTitel([roh(URL_A)], kontext([a, zwei, b]))
  pruefe('zwei Titel teilen die Adresse, nichts entscheidet: beide bleiben Kandidaten, nicht aus Bestand', ids(geteilt.treffer) === '[900001,900004]' && geteilt.ausBestand === false, geteilt)
  const geteiltMitName = waehleTitel([roh(URL_A, { serientitel: 'Dritter Titel' })], kontext([a, zwei, b, titel(900005, { titleDe: 'Dritter Titel' })]))
  pruefe('zwei Titel teilen die Adresse: ein Name im Bestand ergänzt keinen dritten', ids(geteiltMitName.treffer) === '[900001,900004]' && geteiltMitName.nameGenau === false, geteiltMitName)
  const unbekannteId = waehleTitel([roh(URL_A, { titel_id: 999999 })], kontext([a, b]))
  pruefe('gemeldete Kennung ohne Titel: kein Rückfall auf die Adresse', ids(unbekannteId.treffer) === '[]', unbekannteId)
}

/* --- Stufe 3: Suchadresse nur bei genau einem Titel --- */
{
  const such = 'https://www.amazon.de/s?k=Frei%20Name&i=instant-video'
  const a = titel(900011)
  const b = titel(900012)
  const eins = waehleTitel([roh(such)], kontext([a, b], new Map([[such, new Set([900012])]])))
  pruefe('Suchadresse mit einem Titel: zugeordnet, aber nicht „aus Bestand“', ids(eins.treffer) === '[900012]' && eins.ausBestand === false, eins)
  const zwei = waehleTitel([roh(such)], kontext([a, b], new Map([[such, new Set([900011, 900012])]])))
  pruefe('Suchadresse mit zwei Titeln: offen', ids(zwei.treffer) === '[]', zwei)
  const andere = waehleTitel([roh(URL_A)], kontext([a, b], new Map([[such, new Set([900012])]])))
  pruefe('Suchadresse einer anderen Adresse greift nicht', ids(andere.treffer) === '[]', andere)
  const imBestand = titel(900013, { streams: strom(such) })
  const bestandVorSuche = waehleTitel([roh(such)], kontext([a, b, imBestand], new Map([[such, new Set([900012])]])))
  pruefe('Bestandsadresse vor Suchadresse: der Bestandstitel bleibt allein', ids(bestandVorSuche.treffer) === '[900013]' && bestandVorSuche.ausBestand === true, bestandVorSuche)
}

/* --- Stufe 4: Name, erst genau, dann als Anfang, nur eindeutig --- */
{
  const sakura = titel(900021, { titleEn: 'Cardcaptor Sakura' })
  const sakuraFilm = titel(900022, { titleEn: 'Cardcaptor Sakura: The Movie' })
  const gantz = titel(900023, { titleRomaji: 'Gantz' })
  const gantzO = titel(900024, { titleRomaji: 'Gantz:O' })
  const dschungel = titel(900025, { titleDe: 'Das Dschungelbuch: Die Serie' })
  const genau = waehleTitel([roh(URL_A, { serientitel: 'Cardcaptor Sakura — Kauftitel (FSK 16, mit OVA)' })], kontext([sakura, sakuraFilm]))
  pruefe('Name genau gewinnt gegen einen Namen, der damit anfängt; Zusatz nach „ — “ fällt weg', ids(genau.treffer) === '[900021]' && genau.nameGenau === true, genau)
  const anfang = waehleTitel([roh(URL_A, { serientitel: 'Das Dschungelbuch' })], kontext([dschungel, gantz]))
  pruefe('Name nur als Anfang, eindeutig: zugeordnet, aber nicht genau', ids(anfang.treffer) === '[900025]' && anfang.nameGenau === false, anfang)
  const mehrdeutig = waehleTitel([roh(URL_A, { serientitel: 'Cardcaptor' })], kontext([sakura, sakuraFilm]))
  pruefe('zwei Titel beginnen mit dem Namen: offen', ids(mehrdeutig.treffer) === '[]', mehrdeutig)
  const gantzGenau = waehleTitel([roh(URL_A, { serientitel: 'GANTZ' })], kontext([gantz, gantzO]))
  pruefe('„Gantz“ trifft genau den Titel „Gantz“, nicht „Gantz:O“', ids(gantzGenau.treffer) === '[900023]' && gantzGenau.nameGenau === true, gantzGenau)
  const zweiGenau = waehleTitel([roh(URL_A, { serientitel: 'Gantz' })], kontext([gantz, titel(900026, { titleEn: 'Gantz' }), gantzO]))
  pruefe('zwei genaue Treffer: offen, nicht auf Anfang zurückgefallen', ids(zweiGenau.treffer) === '[]', zweiGenau)
  const mitten = waehleTitel([roh(URL_A, { serientitel: 'Sakura' })], kontext([sakura]))
  pruefe('Name steckt nur mitten im Titel: kein Treffer', ids(mitten.treffer) === '[]', mitten)
  const ersteMitName = waehleTitel([roh(URL_A), roh(URL_A, { serientitel: 'Gantz' })], kontext([gantz]))
  pruefe('der Name kommt aus der ersten Zeile, die einen hat', ids(ersteMitName.treffer) === '[900023]', ersteMitName)
  const mitKennung = waehleTitel([roh(URL_A, { serientitel: 'Gantz', titel_id: 900022 })], kontext([gantz, sakuraFilm]))
  pruefe('mit Kennung wird der Name nicht gefragt', ids(mitKennung.treffer) === '[900022]' && mitKennung.nameGenau === false, mitKennung)
}

/* --- Kennungs-Korrektur über das Jahr der Folgen (Takagi-san, 04.09.2026) --- */
{
  const zwoelf = (jahr: string): Rohfolge[] => Array.from({ length: 12 }, (_, i) => roh(URL_A, { id: i + 1, titel_id: 900032, erschienen: `${i + 1}. Jan. ${jahr}` }))
  const s1 = titel(900031, { franchiseId: 900030, jpYear: 2018, episodes: 12 })
  const s2 = titel(900032, { franchiseId: 900030, jpYear: 2019, episodes: 12 })
  const korrigiert = waehleTitel(zwoelf('2018'), kontext([s1, s2]))
  pruefe('Folgen tragen 2018, gemeldet ist 2019: der Teil von 2018 mit zwölf Folgen', ids(korrigiert.treffer) === '[900031]' && korrigiert.ausBestand === true, korrigiert)
  const gleichesJahr = waehleTitel(zwoelf('2019'), kontext([s1, s2]))
  pruefe('Folgen tragen das gemeldete Jahr: keine Korrektur', ids(gleichesJahr.treffer) === '[900032]', gleichesJahr)
  const zweiteHaelfte = titel(900033, { franchiseId: 900030, jpYear: 2018, episodes: 12 })
  const zweiKandidaten = waehleTitel(zwoelf('2018'), kontext([s1, s2, zweiteHaelfte]))
  pruefe('zwei Teile mit dem Jahr: keine Korrektur', ids(zweiKandidaten.treffer) === '[900032]', zweiKandidaten)
  const andereZahl = waehleTitel(zwoelf('2018'), kontext([titel(900031, { franchiseId: 900030, jpYear: 2018, episodes: 13 }), s2]))
  pruefe('abweichende Folgenzahl: keine Korrektur', ids(andereZahl.treffer) === '[900032]', andereZahl)
  const zweiJahre = zwoelf('2018')
  zweiJahre[11] = roh(URL_A, { id: 12, titel_id: 900032, erschienen: '12. Dez. 2017' })
  const gemischt = waehleTitel(zweiJahre, kontext([s1, s2]))
  pruefe('Folgen aus zwei Jahren: keine Korrektur', ids(gemischt.treffer) === '[900032]', gemischt)
  const ohneJahr = waehleTitel(zwoelf('2018').map((f) => ({ ...f, erschienen: null })), kontext([s1, s2]))
  pruefe('kein Jahr in den Folgen: keine Korrektur', ids(ohneJahr.treffer) === '[900032]', ohneJahr)
  const andereReihe = waehleTitel(zwoelf('2018'), kontext([titel(900031, { franchiseId: 900099, jpYear: 2018, episodes: 12 }), s2]))
  pruefe('Teil mit dem Jahr aus einer anderen Reihe: keine Korrektur', ids(andereReihe.treffer) === '[900032]', andereReihe)
  const ohneReihe = waehleTitel(zwoelf('2018'), kontext([s1, titel(900032, { jpYear: 2019, episodes: 12 })]))
  pruefe('gemeldeter Titel ohne Reihe: keine Korrektur', ids(ohneReihe.treffer) === '[900032]', ohneReihe)
  const beideOhneReihe = waehleTitel(zwoelf('2018'), kontext([titel(900031, { jpYear: 2018, episodes: 12 }), titel(900032, { jpYear: 2019, episodes: 12 })]))
  pruefe('beide Teile ohne Reihenkennung: „gleiche Reihe“ gilt nicht, keine Korrektur', ids(beideOhneReihe.treffer) === '[900032]', beideOhneReihe)
  const anderesJahrGleicheZahl = waehleTitel(zwoelf('2018'), kontext([s1, s2, titel(900034, { franchiseId: 900030, jpYear: 2020, episodes: 12 })]))
  pruefe('ein weiterer Teil mit gleicher Folgenzahl, aber anderem Jahr, hindert die Korrektur nicht', ids(anderesJahrGleicheZahl.treffer) === '[900031]', anderesJahrGleicheZahl)
}

/* --- Stufe 5: Folgentitel (Kerne: klein, ohne Zeichen; nur ab fünf Zeichen) --- */
{
  const kern = ['alphafolge', 'betafolge', 'gammafolge', 'deltafolge', 'epsilonfolge', 'zetafolge']
  const folgen = (namen: string[]): Rohfolge[] => namen.map((n, i) => roh(URL_A, { id: i + 1, titel: n }))
  const meldung = folgen(['Alpha Folge', 'Beta Folge!', 'Gamma Folge', 'Delta Folge'])
  const A = titel(900041)
  const B = titel(900042)
  const C = titel(900043)
  const karten = (je: Array<[number, string[]]>, nurAs: Array<[number, string[]]> = []): FolgenKarten => ({
    jeTitel: new Map(je.map(([i, k]) => [i, new Set(k)])),
    nurAniSearch: new Map(nurAs.map(([i, k]) => [i, new Set(k)])),
  })
  const klar = waehleTitel(meldung, kontext([A, B, C], undefined, karten([[900041, kern.slice(0, 4)], [900042, kern.slice(0, 2)], [900043, ['fremdefolge']]])))
  pruefe('vier von vier Folgentiteln treffen A, B nur zwei: A', ids(klar.treffer) === '[900041]' && klar.ueberFolgentitel === true && klar.ausBestand === false, klar)
  const dreiVonVier = waehleTitel(meldung, kontext([A, B], undefined, karten([[900041, kern.slice(0, 3)]])))
  pruefe('drei von vier (Schwelle erreicht): A', ids(dreiVonVier.treffer) === '[900041]', dreiVonVier)
  const zweiVonVier = waehleTitel(meldung, kontext([A], undefined, karten([[900041, kern.slice(0, 2)]])))
  pruefe('zwei von vier (unter drei): offen', ids(zweiVonVier.treffer) === '[]' && zweiVonVier.ueberFolgentitel === false, zweiVonVier)
  const sechs = folgen(['Alpha Folge', 'Beta Folge', 'Gamma Folge', 'Delta Folge', 'Epsilon Folge', 'Zeta Folge'])
  const dreiVonSechs = waehleTitel(sechs, kontext([A], undefined, karten([[900041, kern.slice(0, 3)]])))
  pruefe('drei von sechs (nicht mehr als die Hälfte): offen', ids(dreiVonSechs.treffer) === '[]', dreiVonSechs)
  const vierVonSechs = waehleTitel(sechs, kontext([A], undefined, karten([[900041, kern.slice(0, 4)]])))
  pruefe('vier von sechs: A', ids(vierVonSechs.treffer) === '[900041]', vierVonSechs)
  const zweiGemeldet = waehleTitel(folgen(['Alpha Folge', 'Beta Folge']), kontext([A], undefined, karten([[900041, kern]])))
  pruefe('nur zwei Folgen gemeldet: nie eine Auskunft', ids(zweiGemeldet.treffer) === '[]', zweiGemeldet)
  const kurze = waehleTitel(folgen(['Abcd', 'Efgh', 'Ijkl!', 'Alpha Folge']), kontext([A], undefined, karten([[900041, ['abcd', 'efgh', 'ijkl', 'alphafolge']]])))
  pruefe('Kerne mit vier Zeichen zählen nicht mit (nur einer von vier zählt)', ids(kurze.treffer) === '[]', kurze)
  const fuenf = waehleTitel(folgen(['Abcde', 'Fghij!', 'Klmno']), kontext([A], undefined, karten([[900041, ['abcde', 'fghij', 'klmno']]])))
  pruefe('Kerne mit genau fünf Zeichen zählen: drei von drei', ids(fuenf.treffer) === '[900041]', fuenf)
  const zweiVonDrei = waehleTitel(folgen(['Alpha Folge', 'Beta Folge', 'Fremd Folge']), kontext([A], undefined, karten([[900041, kern.slice(0, 2)]])))
  pruefe('zwei von drei: unter der Mindestzahl drei, offen', ids(zweiVonDrei.treffer) === '[]', zweiVonDrei)
  /* Ohne aniSearch-Eintrag zählt 0 Treffer; die Menge entscheidet (B führt weniger Folgen), nicht ein Fehlen als Vorsprung. */
  const ohneAsEintrag = waehleTitel(meldung, kontext([A, B], undefined, karten([[900041, [...kern.slice(0, 4), 'extraeins', 'extrazwei']], [900042, kern.slice(0, 4)]], [[900042, ['fremdefolge']]])))
  pruefe('Gleichstand, A ohne aniSearch-Eintrag, B ohne aniSearch-Treffer: die Menge entscheidet für B', ids(ohneAsEintrag.treffer) === '[900042]', ohneAsEintrag)
  const gleich = karten([[900041, kern.slice(0, 4)], [900042, kern.slice(0, 4)]])
  const volleGleichheit = waehleTitel(meldung, kontext([A, B], undefined, gleich))
  pruefe('Gleichstand ohne Unterschied in aniSearch und Menge: offen', ids(volleGleichheit.treffer) === '[]', volleGleichheit)
  const ueberAs = waehleTitel(meldung, kontext([A, B], undefined, karten([[900041, kern.slice(0, 4)], [900042, kern.slice(0, 4)]], [[900042, kern.slice(0, 4)]])))
  pruefe('Gleichstand: der Titel mit aniSearch-Treffern gewinnt', ids(ueberAs.treffer) === '[900042]' && ueberAs.ueberFolgentitel === true, ueberAs)
  const ueberMenge = waehleTitel(meldung, kontext([A, B], undefined, karten([[900041, [...kern.slice(0, 4), 'extraeins', 'extrazwei']], [900042, kern.slice(0, 4)]])))
  pruefe('Gleichstand: der Titel mit der kleineren Menge gewinnt', ids(ueberMenge.treffer) === '[900042]', ueberMenge)
  const mehrPunkte = waehleTitel(meldung, kontext([A, B], undefined, karten([[900041, kern.slice(0, 3)], [900042, kern.slice(0, 4)]], [[900041, kern.slice(0, 3)]])))
  pruefe('mehr Treffer schlagen aniSearch und Menge', ids(mehrPunkte.treffer) === '[900042]', mehrPunkte)
  /* Gemeinsame Adresse: nur die beiden Kandidaten zählen, C mit allen Folgen bleibt außen vor. */
  const gemeinsam = [titel(900041, { streams: strom(URL_A) }), titel(900042, { streams: strom(URL_A) }), C]
  const unterKandidaten = waehleTitel(meldung, kontext(gemeinsam, undefined, karten([[900041, kern.slice(0, 3)], [900042, kern.slice(0, 4)], [900043, kern.slice(0, 4)]])))
  pruefe('zwei Titel teilen die Adresse: die Folgentitel entscheiden unter beiden, ein Dritter zählt nicht', ids(unterKandidaten.treffer) === '[900042]' && unterKandidaten.ueberFolgentitel === true && unterKandidaten.ausBestand === false, unterKandidaten)
}

/* --- baueFolgenKarten --- */
{
  const as = (nr: number, de?: string, en?: string): AsFolgeRoh => ({ nr, de, en }) as AsFolgeRoh
  const tm = (titelText: string | null): TmdbEintrag['folgen'][number] => ({ s: 1, e: 1, titel: titelText, datum: null, minuten: null }) as TmdbEintrag['folgen'][number]
  const titles = [titel(900051), titel(900052), titel(900053), titel(900054), titel(900055)]
  const karte = baueFolgenKarten(
    titles,
    { '900051': { anisearchId: 100 }, '900052': {}, '900053': { anisearchId: 300 }, '900055': { anisearchId: 500 } },
    { '100': { folgen: [as(1, 'Der Anfang vom Ende', 'The Beginning'), as(2, 'Ab', 'Zeit'), as(3, 'Fünf5', 'Vier')] }, '500': { folgen: [as(1)] } },
    { '900051': { tmdbId: 1, folgen: [tm('Tmdb Folge Eins'), tm(null), tm('Kurz'), tm('Abcde')] }, '900052': { tmdbId: 2, folgen: [tm('Nur Tmdb!')] } },
  )
  const alsListe = (m: Map<number, Set<string>>, id: number) => JSON.stringify([...(m.get(id) ?? [])].sort())
  pruefe('aniSearch (de und en) und TMDB zusammen; Kerne unter fünf Zeichen fehlen, genau fünf zählen', alsListe(karte.jeTitel, 900051) === '["abcde","deranfangvomende","fünf5","thebeginning","tmdbfolgeeins"]', alsListe(karte.jeTitel, 900051))
  pruefe('aniSearch allein ohne TMDB-Folgen', alsListe(karte.nurAniSearch, 900051) === '["deranfangvomende","fünf5","thebeginning"]', alsListe(karte.nurAniSearch, 900051))
  pruefe('nur TMDB: in jeTitel, nicht in nurAniSearch', alsListe(karte.jeTitel, 900052) === '["nurtmdb"]' && !karte.nurAniSearch.has(900052), [...karte.nurAniSearch.keys()])
  pruefe('aniSearch-Kennung ohne Folgenliste: Titel fehlt in beiden Karten', !karte.jeTitel.has(900053) && !karte.nurAniSearch.has(900053))
  pruefe('Titel ohne Kennung: fehlt in beiden Karten', !karte.jeTitel.has(900054) && !karte.nurAniSearch.has(900054))
  pruefe('Folge ohne Namen: Titel fehlt in beiden Karten', !karte.jeTitel.has(900055) && !karte.nurAniSearch.has(900055))
  pruefe('genau zwei Titel in jeTitel, einer in nurAniSearch', karte.jeTitel.size === 2 && karte.nurAniSearch.size === 1, [karte.jeTitel.size, karte.nurAniSearch.size])
  const leer = baueFolgenKarten([], {}, {}, {})
  pruefe('keine Titel: leere Karten', leer.jeTitel.size === 0 && leer.nurAniSearch.size === 0)
}

if (fehler.length) {
  console.error(`check-rohfolgen-titelwahl: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log(`check-rohfolgen-titelwahl: ${zahl} Zusicherungen grün, die Titelwahl folgt Kennung, Adresse, Suchadresse, Name und Folgentiteln und lässt Zweifelsfälle offen.`)
