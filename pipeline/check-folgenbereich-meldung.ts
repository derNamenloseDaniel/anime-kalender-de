/**
 * Zusicherungen zu „Episode N bis M“ bei Titeln ohne Folgenzahl (Detektiv Conan, Anime2You 1082980, 09.12.2026): die Meldung wird ein Termin mit
 * Folgenbereich, wo der Titel eindeutig ist und der Bereich zu ihm passt; sonst bleibt sie offen wie bisher. Der Handtermin und eine zweite Meldung
 * desselben Bereichs erzeugen keinen zweiten Termin. Läuft in `check:logic` (reine Funktionen und `releasesAus` mit Fixtures, kein Netz, kein `data/`).
 * Die Zeilen „Detektiv Conan“ (151–235, 484–486) und „Black Clover“ sind wörtlich aus `data/proposals/anime2you.json` (Artikel 1082980, 1077111, 1068729);
 * Titel und Kennungen (ab 900000) sind erfunden.
 */
import type { Release, Title } from '../shared/types.ts'
import { releasesAus, leereVerluste, type Vorschlag } from './lib/meldungen.ts'
import { bereichBelegtVermerkt, bereichPasst, folgenbereichAusZusatz, folgenbereichDesEintrags, mitFolgenbereich } from './lib/folgenbereich-meldung.ts'
import { leseSammelartikel, sammelVerwurf, vorschlaegeAusAllenSammelartikeln, type SammelEintrag } from './lib/sammelartikel.ts'
import { unzugeordnet } from './lib/sammel-unzugeordnet.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

const URL_A = 'https://www.anime2you.de/news/1082980/crunchyroll-spirit-circle-und-mehr/'
const URL_B = 'https://www.anime2you.de/news/1077111/crunchyroll-detektiv-conan-rueckkehr-und-mehr/'
const URL_C = 'https://www.anime2you.de/news/900001/crunchyroll-weitere-folgen/'

/* Die Zeilen, wie die Extraktion sie ablegt (anime2you.json). */
const CONAN_151: SammelEintrag = { titel: 'Detektiv Conan', zusatz: 'Episode 151 bis 235', deutsch: true, woechentlich: false, stream: ['Crunchyroll', 'Prime Video'], datum: '2026-12-09' }
const CONAN_484: SammelEintrag = { titel: 'Detektiv Conan', zusatz: 'Episode 484 bis 486', deutsch: true, woechentlich: false, stream: ['Crunchyroll', 'Prime Video'], datum: '2026-11-27', datumGeschaetzt: true }
const BLACK_CLOVER: SammelEintrag = { titel: 'Black Clover', zusatz: 'Episode 36 bis 51', deutsch: true, woechentlich: false, stream: ['Pluto TV'], folgen: 51, datum: '2026-11-20' }

const artikel = (url: string, sammel: SammelEintrag[], publishedAt = '2026-12-09'): Vorschlag =>
  ({ articleTitle: 'Crunchyroll ergänzt Katalogtitel', articleUrl: url, publishedAt, category: 'streaming', platforms: ['crunchyroll'], dates: [], dub: 'ja', sammel }) as Vorschlag

const titel = (id: number, name: string, episodes?: number): Title =>
  ({ id, franchiseId: id, titleEn: name, titleDe: name, format: 'TV', jpYear: 1996, ...(episodes ? { episodes } : {}) }) as unknown as Title
const MISCH_ANIME = titel(900243, 'Mischname', 100)
const MISCH_CARTOON = { ...titel(-900243, 'Mischname', 20), jpYear: 2026 }
/* Conan: ein Titel ohne Folgenzahl; „Serie Zwei“ ebenso; „Lange Serie“ hat 300 Folgen (mehr als M); „Kurze Serie“ 12 (weniger als M). */
const KATALOG = [MISCH_ANIME, titel(900235, 'Detektiv Conan'), titel(900236, 'Serie Zwei'), titel(900237, 'Lange Serie', 300), titel(900238, 'Kurze Serie', 12), titel(900239, 'Doppelgänger'), titel(900240, 'Doppelgänger'), { ...titel(900241, 'Schwesterserie'), franchiseId: 900241 }, { ...titel(900242, 'Schwesterserie'), franchiseId: 900241, jpYear: 2005 }]

const lauf = (proposals: Vorschlag[], vorhanden: Release[] = [], cartoons: Title[] = []) => {
  const verluste = leereVerluste()
  const abgedeckt: Vorschlag[] = []
  const sammelV = vorschlaegeAusAllenSammelartikeln(proposals)
  const releases = releasesAus([...proposals, ...sammelV], KATALOG, vorhanden, '2026-12-12', [], abgedeckt, cartoons, verluste)
  return { releases, verluste, abgedeckt, sammelV }
}
const eintragFuer = (e: Partial<SammelEintrag>, titelName: string): SammelEintrag => ({ ...CONAN_151, titel: titelName, ...e })

function reineFunktionen(): void {
  pruefe('Zusatz „Episode 151 bis 235“ ist der Bereich 151–235', JSON.stringify(folgenbereichAusZusatz('Episode 151 bis 235')) === '{"von":151,"bis":235}')
  pruefe('Zusatz „Folgen 3-5“ ist der Bereich 3–5', JSON.stringify(folgenbereichAusZusatz('Folgen 3-5')) === '{"von":3,"bis":5}')
  pruefe('„Staffel 4 bis 8“ ist kein Folgenbereich', folgenbereichAusZusatz('Staffel 4 bis 8') === undefined)
  pruefe('Anfang hinter dem Ende ist kein Bereich', folgenbereichAusZusatz('Episode 20 bis 10') === undefined)
  pruefe('Anfang 0 ist kein Bereich', folgenbereichAusZusatz('Episode 0 bis 10') === undefined)
  pruefe('Ein Eintrag mit Folgenzahl („komplett“) trägt keinen Bereich', folgenbereichDesEintrags(BLACK_CLOVER) === undefined)
  pruefe('Ein Eintrag mit „ersten N Folgen“ trägt keinen Bereich', folgenbereichDesEintrags({ ...CONAN_151, erste: 6 }) === undefined)
  pruefe('Ein Wochentakt trägt keinen Bereich', folgenbereichDesEintrags({ ...CONAN_151, woechentlich: true }) === undefined)
  pruefe('Verwurf: der Bereich ist keine unklare Staffel', sammelVerwurf(CONAN_151) === undefined && sammelVerwurf(CONAN_484) === undefined)
  pruefe('Verwurf: Bereich mit Folgenzahl bleibt „Staffel unklar“', sammelVerwurf(BLACK_CLOVER) === 'Staffel unklar')
  pruefe('Verwurf: Bereich mit Anfang hinter dem Ende bleibt „Staffel unklar“', sammelVerwurf({ ...CONAN_151, zusatz: 'Episode 20 bis 10' }) === 'Staffel unklar')
  const b = { von: 151, bis: 235 }
  pruefe('Titel ohne Folgenzahl passt', bereichPasst(titel(1, 'A'), b, []))
  pruefe('Titel mit mehr Folgen als M passt', bereichPasst(titel(1, 'A', 300), b, []))
  pruefe('Titel mit genau M Folgen passt', bereichPasst(titel(1, 'A', 235), b, []))
  pruefe('Titel mit weniger Folgen als M passt nicht', !bereichPasst(titel(1, 'A', 234), b, []))
  pruefe('Ein Film hat keine Folgen', !bereichPasst({ ...titel(1, 'A'), format: 'MOVIE' }, b, []))
  pruefe('Ein zweiter Titel gleichen Namens: der Bereich passt zu keinem', !bereichPasst(titel(1, 'A'), b, [titel(1, 'A'), titel(2, 'a')]))
  pruefe('Ein zweiter Titel, der sich nur in Satzzeichen und Schreibweise unterscheidet, zählt als gleichnamig', !bereichPasst(titel(1, 'A B'), b, [titel(2, 'a-b!')]))
  pruefe('Verwurf: ein einzelnes „Part 2“ ist kein Folgenbereich und bleibt wie bisher ein Vorschlag', sammelVerwurf({ ...CONAN_151, zusatz: 'Part 2' }) === undefined)
  pruefe('Verwurf: „Part 1 und 2“ bleibt „Staffel unklar“', sammelVerwurf({ ...CONAN_151, zusatz: 'Part 1 und 2' }) === 'Staffel unklar')
  pruefe('Ein zweiter Titel anderen Namens stört nicht', bereichPasst(titel(1, 'A'), b, [titel(1, 'A'), titel(2, 'B')]))
  pruefe('Ein einzelner Tag „Episode 5 bis 5“ ist ein Bereich', JSON.stringify(folgenbereichAusZusatz('Episode 5 bis 5')) === '{"von":5,"bis":5}')
  const belegt = new Set<string>()
  const vermerkt: Vorschlag[] = []
  const meldung = { articleTitle: 'x', articleUrl: URL_A, publishedAt: '2026-12-09', folgenBereich: b } as Vorschlag
  pruefe('Beleg: der erste Bereich ist frei und wird gemerkt', !bereichBelegtVermerkt(meldung, { id: 1 }, 'crunchyroll', [], belegt, vermerkt) && belegt.size === 1 && vermerkt.length === 0, [...belegt])
  pruefe('Beleg: derselbe Bereich beim selben Titel und Anbieter ist belegt und abgedeckt', bereichBelegtVermerkt(meldung, { id: 1 }, 'crunchyroll', [], belegt, vermerkt) && vermerkt[0] === meldung)
  pruefe('Beleg: ein anderer Anbieter ist frei', !bereichBelegtVermerkt(meldung, { id: 1 }, 'netflix', [], belegt, vermerkt) && vermerkt.length === 1)
  const r = { slug: 'auto-1-x', schedule: { firstEpisodeDate: '2026-12-09', episodeCount: 13, episodeCountAssumed: true, episodeCountSource: 'anisearch' } } as unknown as Release
  const m = mitFolgenbereich(r, { folgenBereich: { von: 1, bis: 150 } })
  pruefe('Bereich ab Folge 1: Anzahl, keine Startnummer, keine Annahme', m.schedule.episodeCount === 150 && m.schedule.firstEpisodeNumber === undefined && m.schedule.episodeCountAssumed === undefined && m.schedule.episodeCountSource === undefined, m.schedule)
  pruefe('Ohne Bereich bleibt der Termin', mitFolgenbereich(r, {}) === r)
}

const conan0 = () => lauf([artikel(URL_A, [CONAN_151])]).releases[0]

function terminFaelle(): void {
  /* Passend: Conan (ohne Folgenzahl), Serie Zwei (ohne Folgenzahl), Lange Serie (300 ≥ 235). */
  const passend = lauf([artikel(URL_A, [CONAN_151, eintragFuer({}, 'Serie Zwei'), eintragFuer({}, 'Lange Serie')])])
  const namen = passend.releases.map((r) => r.name).sort()
  pruefe('Passend: Conan, Serie Zwei und Lange Serie bekommen je einen Termin', namen.join() === 'Detektiv Conan,Lange Serie,Serie Zwei', namen)
  const conan = passend.releases.find((r) => r.name === 'Detektiv Conan')
  pruefe(
    'Conan: Crunchyroll, Stapel „im Angebot ab“, Folge 151, 85 Folgen, Tag des Artikels, Quelle der Meldung',
    conan?.platform === 'crunchyroll' && conan.releaseType === 'batch' && conan.dateMeaning === 'available-from' && conan.schedule.firstEpisodeNumber === 151 && conan.schedule.episodeCount === 85 &&
      conan.schedule.firstEpisodeDate === '2026-12-09' && conan.sources.join() === URL_A && conan.titleId === 900235,
    conan,
  )
  pruefe('Conan: der Slug nennt den Bereich, keine geschätzte Folgenzahl', conan?.slug.endsWith('-folge-151-235') === true && conan.schedule.episodeCountAssumed === undefined, conan?.slug)
  pruefe('Conan: der Vorschlag trägt den Bereich, nicht „folgen“', passend.sammelV[0]?.folgenBereich?.von === 151 && passend.sammelV[0].folgenBereich.bis === 235 && passend.sammelV[0].folgen === undefined, passend.sammelV[0])
  const geschaetzt = lauf([artikel(URL_B, [CONAN_484])]).releases[0]
  pruefe('Geschätzter Tag bleibt geschätzt, Folge 484, 3 Folgen', geschaetzt?.schedule.estimated === true && geschaetzt.schedule.firstEpisodeNumber === 484 && geschaetzt.schedule.episodeCount === 3, geschaetzt?.schedule)
}

function offeneFaelle(): void {
  /* Bereich über der Folgenzahl: Kurze Serie (12 < 235) und eine zweite Serie mit 100 Folgen — kein Termin, die Meldung bleibt offen. */
  const zuKurz = lauf([artikel(URL_A, [eintragFuer({}, 'Kurze Serie'), eintragFuer({}, 'Lange Serie'), eintragFuer({ zusatz: 'Episode 101 bis 235' }, 'Kurze Serie')])])
  pruefe('Bereich über der Folgenzahl: nur die lange Serie bekommt einen Termin', zuKurz.releases.map((r) => r.name).join() === 'Lange Serie', zuKurz.releases.map((r) => r.name))
  pruefe('Bereich über der Folgenzahl: beide Zeilen der kurzen Serie sind „ohneTeil“', zuKurz.verluste.ohneTeil.length === 2, zuKurz.verluste.ohneTeil.length)
  const offen = unzugeordnet(zuKurz.sammelV, zuKurz.releases, zuKurz.abgedeckt).map((e) => e.titel)
  pruefe('Bereich über der Folgenzahl: die Meldung steht auf der Liste „nicht zugeordnet“', offen.filter((t) => t === 'Kurze Serie').length === 2, offen)

  /* Mehrdeutig: zwei Titel gleichen Namens, und der Bereich mit Folgenzahl (Form von Black Clover): kein Termin. */
  const mitZahl = { zusatz: 'Episode 36 bis 51', folgen: 51 }
  const mehrdeutig = lauf([artikel(URL_A, [eintragFuer({}, 'Doppelgänger'), eintragFuer({ zusatz: 'Episode 1 bis 10' }, 'Doppelgänger'), eintragFuer(mitZahl, 'Serie Zwei'), eintragFuer(mitZahl, 'Lange Serie')])])
  pruefe('Mehrdeutig: kein Termin für zwei gleichnamige Titel, keiner für Bereich mit Folgenzahl', mehrdeutig.releases.length === 0, mehrdeutig.releases.map((r) => r.name))
  pruefe('Mehrdeutig: beide Doppelgänger-Zeilen bleiben offen (verschiedene Reihen: „mehrdeutig“, nicht mehr „ohneTeil“ durch den ersten der Liste), die Zeilen mit Folgenzahl sind kein Bereichs-Vorschlag', mehrdeutig.verluste.mehrdeutig.length === 2 && mehrdeutig.verluste.ohneTeil.length === 0 && mehrdeutig.sammelV.filter((v) => v.folgenBereich).length === 2, [mehrdeutig.verluste.mehrdeutig.length, mehrdeutig.verluste.ohneTeil.length, mehrdeutig.sammelV.length])
  const eineReihe = lauf([artikel(URL_A, [eintragFuer({}, 'Schwesterserie'), eintragFuer({ zusatz: 'Episode 1 bis 10' }, 'Schwesterserie')])])
  pruefe('Eine Reihe: zwei Titel gleichen Namens in einer Reihe sind nicht mehrdeutig, Regel 4 ordnet zu, der Bereich bleibt wegen des zweiten Titels offen (ohneTeil, kein Termin)', eineReihe.verluste.mehrdeutig.length === 0 && eineReihe.verluste.ohneTeil.length === 2 && eineReihe.releases.length === 0, [eineReihe.verluste.mehrdeutig.length, eineReihe.verluste.ohneTeil.length, eineReihe.releases.length])
  /* Gleichnamiger Cartoon: findeTitel löst per Regel 1 auf den Anime auf, aber ein zweiter Titel trägt den Namen — der Bereich passt zu keinem (Wache in bereichPasst). */
  const mitCartoon = lauf([artikel(URL_A, [eintragFuer({ zusatz: 'Episode 1 bis 10' }, 'Mischname')])], [], [MISCH_CARTOON])
  pruefe('Gleichnamiger Cartoon: der Bereich bekommt keinen Termin, die Zeile bleibt „ohneTeil“ (nicht mehrdeutig)', mitCartoon.releases.length === 0 && mitCartoon.verluste.ohneTeil.length === 1 && mitCartoon.verluste.mehrdeutig.length === 0, [mitCartoon.releases.length, mitCartoon.verluste.ohneTeil.length, mitCartoon.verluste.mehrdeutig.length])
  const ohneCartoon = lauf([artikel(URL_A, [eintragFuer({ zusatz: 'Episode 1 bis 10' }, 'Mischname')])])
  pruefe('Gleichnamiger Cartoon, Gegenfall: ohne Cartoon bekommt derselbe Bereich seinen Termin', ohneCartoon.releases.length === 1, ohneCartoon.releases.length)
}

/** Ein Handtermin von Crunchyroll, Stapel „im Angebot ab“, ab Folge `von` mit `anzahl` Folgen. */
const hand = (url: string, von: number, anzahl: number, titleId = 900235): Release =>
  ({ slug: `hand-${von}`, titleId, name: 'Detektiv Conan', platform: 'crunchyroll', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-12-09', estimated: true, firstEpisodeNumber: von, episodeCount: anzahl }, sources: [url], year: 2026 }) as unknown as Release

function doppeltFaelle(): void {
  /* Doppelt: der Handtermin (gleicher Artikel) und eine zweite Meldung desselben Bereichs. */
  const mitHand = lauf([artikel(URL_A, [CONAN_151, eintragFuer({}, 'Serie Zwei')])], [hand(URL_A, 151, 85)])
  pruefe('Handtermin gleicher Artikel: kein zweiter Conan-Termin, Serie Zwei bekommt ihren', mitHand.releases.map((r) => r.name).join() === 'Serie Zwei', mitHand.releases.map((r) => r.name))
  const andereQuelle = lauf([artikel(URL_C, [CONAN_151, eintragFuer({}, 'Serie Zwei')])], [hand(URL_A, 151, 85)])
  pruefe('Handtermin, andere Quelle, gleicher Bereich: Conan abgedeckt, nicht verloren', !andereQuelle.releases.some((r) => r.name === 'Detektiv Conan') && andereQuelle.abgedeckt.some((v) => v.articleTitle.includes('Detektiv Conan')), andereQuelle.releases.map((r) => r.name))
  /* Was nicht deckt: ein kürzerer Bereich, ein späterer Bereich, ein anderer Anbieter, ein anderer Titel — der Termin der Meldung entsteht. */
  const nichtDeckend: [string, Release][] = [
    ['kürzerer Handtermin 151–200', hand(URL_B, 151, 50)],
    ['späterer Handtermin 200–300', hand(URL_B, 200, 101)],
    ['anderer Anbieter', { ...hand(URL_B, 151, 85), platform: 'netflix' }],
    ['anderer Titel', hand(URL_B, 151, 85, 900236)],
    ['eine Folge zu kurz 151–234', hand(URL_B, 151, 84)],
  ]
  for (const [was, h] of nichtDeckend) {
    const l = lauf([artikel(URL_C, [CONAN_151])], [h])
    pruefe(`Nicht deckend (${was}): der Termin 151–235 entsteht`, l.releases.length === 1 && l.releases[0]?.schedule.episodeCount === 85, l.releases.map((r) => r.slug))
  }
  const ohneNummer = { ...hand(URL_B, 1, 150), schedule: { firstEpisodeDate: '2026-11-12', episodeCount: 150 } } as Release
  const ab1 = lauf([artikel(URL_C, [eintragFuer({ zusatz: 'Episode 1 bis 150' }, 'Detektiv Conan'), eintragFuer({ zusatz: 'Episode 1 bis 150' }, 'Serie Zwei')])], [ohneNummer])
  pruefe('Handtermin ohne Startnummer gilt als ab Folge 1: Bereich 1–150 abgedeckt, ohne Startnummer kein neuer Termin', ab1.releases.map((r) => r.name).join() === 'Serie Zwei' && ab1.releases[0]?.schedule.firstEpisodeNumber === undefined && ab1.releases[0]?.schedule.episodeCount === 150, ab1.releases)
  const zweiBereiche = lauf([artikel(URL_A, [CONAN_151]), artikel(URL_C, [eintragFuer({ zusatz: 'Episode 151 bis 300' }, 'Detektiv Conan')])])
  pruefe('Zwei Bereiche mit gleichem Anfang im Lauf: beide Termine', zweiBereiche.releases.length === 2 && new Set(zweiBereiche.releases.map((r) => r.slug)).size === 2, zweiBereiche.releases.map((r) => r.slug))
  const mitEinzel = lauf([artikel(URL_A, [CONAN_151, eintragFuer({ zusatz: undefined, folgen: 12, datum: '2026-12-10' }, 'Detektiv Conan')])])
  pruefe('Ein Bereichstermin sperrt keinen gewöhnlichen Termin desselben Titels beim Anbieter', mitEinzel.releases.length === 2 && mitEinzel.releases.some((r) => !r.slug.includes('-folge-')), mitEinzel.releases.map((r) => r.slug))
  const zweiMal = lauf([artikel(URL_A, [CONAN_151, eintragFuer({}, 'Serie Zwei')]), artikel(URL_C, [CONAN_151, eintragFuer({}, 'Serie Zwei')])])
  pruefe('Zweimal derselbe Bereich im Lauf: je Titel ein Termin', zweiMal.releases.length === 2, zweiMal.releases.map((r) => `${r.name} ${r.slug}`))

  /* Der nächste Bereich nach dem Handtermin und der nächste im selben Lauf: eigener Termin, eigener Slug. */
  const folge = lauf([artikel(URL_C, [eintragFuer({ zusatz: 'Episode 236 bis 300', datum: '2026-12-20' }, 'Detektiv Conan'), eintragFuer({ zusatz: 'Episode 236 bis 300', datum: '2026-12-20' }, 'Serie Zwei')]), artikel(URL_B, [CONAN_484])], [hand(URL_A, 151, 85), hand(URL_A, 1, 150)])
  const folgeNamen = folge.releases.map((r) => `${r.name} ${r.schedule.firstEpisodeNumber}-${(r.schedule.firstEpisodeNumber ?? 1) + (r.schedule.episodeCount ?? 0) - 1}`).sort()
  pruefe('Nächster Bereich 236–300 trotz Handterminen: Conan und Serie Zwei, dazu 484–486', folgeNamen.join() === 'Detektiv Conan 236-300,Detektiv Conan 484-486,Serie Zwei 236-300', folgeNamen)
  pruefe('Mehrere Bereiche desselben Titels: eigene Slugs', new Set(folge.releases.map((r) => r.slug)).size === folge.releases.length, folge.releases.map((r) => r.slug))
}

function gewoehnlicherWeg(): void {
  /* Der gewöhnliche Weg (ohne Bereich) bleibt: ein Handtermin des Titels beim Anbieter belegt, im Lauf gewinnt die erste Meldung, eine Disc belegt der Tag. */
  const gewoehnlich = (url: string, titelName: string, datum: string) => artikel(url, [eintragFuer({ zusatz: undefined, folgen: 12, datum }, titelName)])
  const belegtVonHand = lauf([gewoehnlich(URL_C, 'Serie Zwei', '2026-12-10')], [hand(URL_B, 1, 12, 900236)])
  pruefe('Gewöhnlich: ein Handtermin des Titels beim Anbieter belegt, die Meldung ist abgedeckt', belegtVonHand.releases.length === 0 && belegtVonHand.abgedeckt.some((v) => v.articleUrl === URL_C), belegtVonHand.releases.map((r) => r.slug))
  const zweiGewoehnlich = lauf([gewoehnlich(URL_A, 'Serie Zwei', '2026-12-10'), gewoehnlich(URL_C, 'Serie Zwei', '2026-12-11')])
  pruefe('Gewöhnlich: zwei Meldungen desselben Titels im Lauf, nur die erste wird ein Termin', zweiGewoehnlich.releases.length === 1 && zweiGewoehnlich.releases[0]?.sources[0] === URL_A, zweiGewoehnlich.releases.map((r) => r.sources))
  const discMeldung = { articleTitle: '»Serie Zwei« Blu-ray', articleUrl: URL_C, publishedAt: '2026-12-09', category: 'disc', platforms: ['disc'], dates: [{ iso: '2027-01-20', context: 'Die Box erscheint am 20.1.' }], dub: 'zugesagt' } as Vorschlag
  const discHand = { ...hand(URL_B, 1, 12, 900236), platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-01-20' } } as unknown as Release
  const discGleich = lauf([discMeldung], [discHand])
  pruefe('Disc am selben Tag wie der Handtermin: belegt und abgedeckt', discGleich.releases.length === 0 && discGleich.abgedeckt.includes(discMeldung), discGleich.releases.map((r) => r.slug))
  const discAnders = lauf([discMeldung], [{ ...discHand, schedule: { firstEpisodeDate: '2027-02-20' } } as Release])
  pruefe('Disc an einem anderen Tag: ein zweiter Termin entsteht', discAnders.releases.length === 1 && discAnders.releases[0]?.platform === 'disc', discAnders.releases.map((r) => r.slug))
  const ohneDub = { articleTitle: '»Detektiv Conan« – Episode 151 bis 235', articleUrl: URL_C, publishedAt: '2026-12-09', category: 'streaming', platforms: ['crunchyroll'], dates: [{ iso: '2026-12-09', context: 'Sammelartikel' }], folgenBereich: { von: 151, bis: 235 } } as Vorschlag
  const unklar = lauf([ohneDub]).releases[0]
  pruefe('Sprache der Meldung offen: der Termin trägt den Vermerk „ob mit deutscher Synchro“', unklar?.sprache === 'offen' && unklar.hinweis?.includes('deutscher Synchro') === true, unklar)
  pruefe('Quelle: Sichtungstag ist der Bautag, „sagt“ der Termintag', conan0()?.quellen?.[0]?.gesehenAm === '2026-12-12' && conan0()?.quellen?.[0]?.sagt === '2026-12-09', conan0()?.quellen)
}

/* Kopfzeilen und Felder wörtlich wie in Anime2You 1070797 (ohne Tag), 1082980 („Ab sofort“) und 1077111 (ohne „(OmU)“). */
function kopfNurOmu(): void {
  const lies = (kopf: string, bereich: string) =>
    leseSammelartikel([kopf, `Episoden: ${bereich}`, 'Sprache: Deutsch, Japanisch (UT)', 'Stream: Crunchyroll'].join('\n'), '2026-12-09')[0]!
  const omu = [lies('»Detektiv Conan« – Episode 1 bis 150 (OmU)', '1 bis 150'), lies('Ab sofort: »Detektiv Conan« – Episode 151 bis 235 (OmU)', '151 bis 235')]
  pruefe('Kopfzeile „(OmU)“: kein neuer deutscher Ton, trotz „Sprache: Deutsch“', omu.every((e) => !e.deutsch && sammelVerwurf(e, 'crunchyroll') === 'kein deutscher Ton'), omu)
  const deutsch = [lies('»Detektiv Conan« – Episode 484 bis 486', '484 bis 486'), lies('Ab sofort: »Detektiv Conan« – Episode 151 bis 235 (OmU & Dub)', '151 bis 235')]
  pruefe('Ohne Klammer oder mit „OmU & Dub“: deutsch wie in der Zeile „Sprache“', deutsch.every((e) => e.deutsch), deutsch)
}

kopfNurOmu()
reineFunktionen()
terminFaelle()
offeneFaelle()
doppeltFaelle()
gewoehnlicherWeg()
if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('ok')
