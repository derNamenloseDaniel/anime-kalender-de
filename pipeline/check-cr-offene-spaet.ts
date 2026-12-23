/**
 * Zusicherung: **Ein Crunchyroll-Befund `dub: true` aus `data/crunchyroll-offene.json` kommt auch an Wegen an, die erst nach der Bauphase 09-4-3-3
 * entstehen** (JustWatch-Wege, Wege aus Terminen) — N-414, Folge aus N-411: der Sammler hatte K-On!! und K-On! The Movie belegt, die Streams
 * im Bestand trugen kein `dub`. Bei einer Adresse, die mehrere Titel teilen, nur wenn der Befund genau einem Titel zuzuordnen ist; sonst
 * wird gezählt und gemeldet. Ein Nein, ein `tot` und ein Befund vor dem Startdatum der Ankündigung setzen nichts.
 *
 * Fixture: Ausschnitte aus der gespeicherten Datei, mit ihrer echten Form (Stand 14.12.2026). Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'cr-offene-spaet-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const CR = (kennung: string) => `https://www.crunchyroll.com/watch/${kennung}`
const GIVEN = `${CR('GE00266947DEDE')}/given-the-movie-to-the-sea`
const AOASHI = 'https://www.crunchyroll.com/de/aoashi'
const SERIE = 'https://www.crunchyroll.com/de/series/GG5H5XQMD/as-a-reincarnated-aristocrat-ill-use-my-appraisal-skill-to-rise-in-the-world'
const DORO = 'https://www.crunchyroll.com/series/GT00371893/dorohedoro'
const VERSPRECHEN = 'https://www.crunchyroll.com/series/GG5H5XQMD/as-a-reincarnated-aristocrat-ill-use-my-appraisal-skill-to-rise-in-the-world'
/** Ausschnitt der gespeicherten Datei (Adresse -> Befund), Felder und Werte unverändert. */
const offene = {
  [CR('GG1U2EX49')]: { herkunft: 'video', dub: true, titel: 'K-On! The Movie', seriesId: 'GMTE00102661', geprueftAm: '2026-12-14' },
  [CR('G9DUEPQM4')]: { herkunft: 'video', dub: true, titel: 'DanMachi - Is It Wrong to Try to Pick Up Girls in a Dungeon?: Arrow of the Orion', seriesId: 'G79H23VGQ', geprueftAm: '2026-12-14' },
  [CR('GG1U2DWX5')]: { herkunft: 'video', dub: true, titel: '3. Klasse!', seriesId: 'GXJHM3N2E', geprueftAm: '2026-12-14' },
  [VERSPRECHEN]: { herkunft: 'video', dub: true, titel: 'Versprechen', seriesId: 'GG5H5XQMD', geprueftAm: '2026-10-05' },
  [SERIE]: { herkunft: 'katalog', dub: true, seriesId: 'GG5H5XQMD', titel: 'Staffel 3', audio: ['ja-JP', 'en-US', 'de-DE'], geprueftAm: '2026-10-19', grund: 'Staffel „Staffel 3" mit 4 Folgen' },
  [AOASHI]: { herkunft: 'katalog', dub: true, seriesId: 'G4PH0WX5J', titel: 'Staffel 2', audio: ['ja-JP', 'de-DE'], geprueftAm: '2026-10-26', grund: 'Staffel „Staffel 2" mit 4 Folgen' },
  [DORO]: { herkunft: 'katalog', dub: true, seriesId: 'GT00371893', titel: 'Season 2', audio: ['ja-JP', 'de-DE'], geprueftAm: '2026-11-23', grund: 'Staffel „Season 2" mit 11 Folgen' },
  [CR('GK9U35DG2')]: { herkunft: 'video', dub: true, titel: 'Missing Link des Annullators', seriesId: 'GYWE7W5GY', geprueftAm: '2026-12-14' },
  [CR('GEVUZE9V9')]: { herkunft: 'video', dub: true, titel: 'Ratzefummel / Klassendienst / Lustige Fratze / 100 Yen', seriesId: 'G6X0P133Y', geprueftAm: '2026-12-14' },
  [CR('G7PU41GQN')]: { herkunft: 'video', dub: true, titel: 'Abwehrspezialisierung und der erste Kampf', seriesId: 'GKEH2G428', geprueftAm: '2026-12-14' },
  [GIVEN]: { herkunft: 'video', dub: true, titel: 'given The Movie: To the Sea', seriesId: 'GRG5WWD4R', geprueftAm: '2026-12-14' },
  [CR('G50UZQE0Z')]: { herkunft: 'video', dub: false, titel: 'Die Zwölf Tempel', seriesId: 'GVDHX8JKG', audio: ['ja-JP'], geprueftAm: '2026-12-14' },
  [CR('GWDU8DXE9')]: { herkunft: 'tot', geprueftAm: '2026-12-14', grund: 'Videokennung GWDU8DXE9 gibt es nicht mehr' },
  [CR('GWDU8ED5Q')]: { herkunft: 'offen', seriesId: 'GR751KNZY', geprueftAm: '2026-12-14', grund: 'Video ja-JP, aber die Serie führt Deutsch' },
}

const weg = (url: string, mehr: object = {}) => ({ platform: 'crunchyroll', url, zugang: 'abo', ...mehr })
const titel = (id: number, name: string, streams: object[], mehr: object = {}) =>
  ({ id, slug: `spaet-${id}`, titleDe: name, episodes: 12, streams, ...mehr }) as unknown as Title
const JW_HINWEIS = { dubQuelle: 'justwatch', dubStand: '2026-12-15', dubHintOnly: true }
const JW = { dubQuelle: 'justwatch', dubStand: '2026-12-08' }
const titles: Title[] = [
  /* Film-Adresse (zwei Glieder): ein Weg aus JustWatch, ein Weg ohne Hinweis. */
  titel(9617, 'K-On! The Movie', [weg(CR('GG1U2EX49'), JW)]),
  titel(101166, 'DanMachi - Is It Wrong to Try to Pick Up Girls in a Dungeon?: Arrow of the Orion', [weg(CR('G9DUEPQM4'), JW)]),
  /* Geteilte Adresse, mehrdeutig (zwei Adressen, je zwei Titel): der Befund nennt eine Folge, keine Staffel. */
  titel(5680, 'K-On!', [weg(CR('GG1U2DWX5'), { sharedWith: 2 })]),
  titel(7791, 'K-On!!', [weg(CR('GG1U2DWX5'), { sharedWith: 2 })]),
  titel(960001, 'As a Reincarnated Aristocrat Season 2', [weg(VERSPRECHEN, { sharedWith: 2 })]),
  titel(960002, 'As a Reincarnated Aristocrat Season 3', [weg(VERSPRECHEN, { sharedWith: 2 })]),
  /* Geteilte Adresse, eindeutig (zwei Adressen): der Befund nennt die Staffel, genau ein Titel trägt sie im Namen. */
  titel(960003, 'As a Reincarnated Aristocrat Season 2', [weg(SERIE, { sharedWith: 2 })]),
  titel(960004, 'As a Reincarnated Aristocrat Season 3', [weg(SERIE, { sharedWith: 2 })]),
  titel(960005, 'Dorohedoro', [weg(DORO, { sharedWith: 2 })]),
  titel(960007, 'Aoashi', [weg(AOASHI, { sharedWith: 2 })]),
  /* Der deutsche Name nennt die Staffel nicht, der englische schon: ein Name genügt. */
  titel(960008, 'Aoashi', [weg(AOASHI, { sharedWith: 2 })], { titleEn: 'Aoashi Season 2' }),
  /* Geteilte Adresse, zwei Titel tragen dieselbe Staffel im Namen: nicht eindeutig (mit 960003 und 960004 an SERIE). */
  titel(960009, 'As a Reincarnated Aristocrat Season 3 Part 2', [weg(SERIE, { sharedWith: 3 })]),
  titel(960006, 'Dorohedoro Season 2', [weg(DORO, { sharedWith: 2 })]),
  /* Normalfall (zwei Glieder). */
  titel(21127, 'Steins;Gate 0', [weg(CR('GK9U35DG2'), JW_HINWEIS)]),
  titel(107068, 'Karakai Jozu no Takagi-san: Staffel 2', [weg(CR('GEVUZE9V9'))]),
  /* Keine Wirkung: Nein, tot, offen ohne Urteil, schon beurteilt, Befund vor dem Startdatum. */
  titel(960010, 'Nein-Titel', [weg(CR('G50UZQE0Z'))]),
  titel(960011, 'Tot-Titel', [weg(CR('GWDU8DXE9'))]),
  titel(960012, 'Offen-Titel', [weg(CR('GWDU8ED5Q'))]),
  titel(960013, 'Schon-nein-Titel', [weg(CR('G7PU41GQN'), { dub: false })]),
  titel(960015, 'Netflix-Titel', [{ platform: 'netflix', url: CR('GEVUZE9V9'), zugang: 'abo' }]),
  titel(960014, 'Vor-dem-Start-Titel', [weg(GIVEN)], { ankuendigung: { omuAb: '2026-12-20', synchro: 'offen' } }),
]
const dubVon = (id: number) => titles.find((t) => t.id === id)!.streams[0]!.dub
const streamVon = (id: number) => titles.find((t) => t.id === id)!.streams[0]! as unknown as Record<string, unknown>

try {
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  writeFileSync(join(kulisse, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
  const { befundAnSpaetenWegen } = await import('./bau/offene-befunde-spaet.ts')
  const ergebnis = befundAnSpaetenWegen(titles, offene)

  for (const id of [9617, 101166]) erwarte(`Film-Adresse ${id}: der Befund kommt an`, dubVon(id), true)
  erwarte('Film-Adresse: der JustWatch-Hinweis weicht dem gemessenen Ja', [streamVon(9617).dubQuelle, streamVon(9617).dubStand], [undefined, undefined])
  for (const id of [21127, 107068]) erwarte(`Normalfall ${id}: der Befund kommt an`, dubVon(id), true)
  for (const id of [5680, 7791, 960001, 960002]) erwarte(`geteilte Adresse, mehrdeutig (${id}): kein Urteil`, dubVon(id), undefined)
  for (const id of [960003, 960004, 960009]) erwarte(`geteilte Adresse, zwei Titel tragen Staffel 3 (${id}): kein Urteil`, dubVon(id), undefined)
  erwarte('geteilte Adresse, eindeutig (Season 2 von zwei): nur der Titel mit Season 2', [dubVon(960005), dubVon(960006)], [undefined, true])
  erwarte('geteilte Adresse, eindeutig (Staffel 2 von zwei): nur der Titel mit Season 2', [dubVon(960007), dubVon(960008)], [undefined, true])
  erwarte('ein anderer Anbieter mit gleicher Adresse bekommt nichts', dubVon(960015), undefined)
  erwarte('der Hinweis „nur Hinweis“ weicht dem gemessenen Ja', [streamVon(21127).dubQuelle, streamVon(21127).dubStand, streamVon(21127).dubHintOnly], [undefined, undefined, undefined])
  erwarte('ein Nein setzt nichts', dubVon(960010), undefined)
  erwarte('ein tot setzt nichts', dubVon(960011), undefined)
  erwarte('ein offener Befund ohne Urteil setzt nichts', dubVon(960012), undefined)
  erwarte('ein gesetztes Urteil bleibt', dubVon(960013), false)
  erwarte('ein Befund vor dem Startdatum der Ankündigung setzt nichts', dubVon(960014), undefined)
  erwarte('Zahl der übernommenen Wege', ergebnis.uebernommen, 6)
  erwarte('mehrdeutig gemeldet (Titel)', ergebnis.mehrdeutig.map((m) => m.titleId).sort((a, b) => a - b), [5680, 7791, 960001, 960002, 960003, 960004, 960009])
  erwarte('ein Nein wird gezählt, nicht angewandt', ergebnis.neinOffen, 1)

  /* Eine Seite, zwei Schreibweisen: mit und ohne `/de/`, mit und ohne `www.` (Serien- und Kurzadresse). Die Titel teilen sich die Adresse. */
  const PP = 'https://www.crunchyroll.com/series/GEXH3W414/princess-principal'
  const PP_DE = 'https://www.crunchyroll.com/de/series/GEXH3W414/princess-principal'
  const HQ = 'https://www.crunchyroll.com/haikyu'
  const HQ_DE = 'http://crunchyroll.com/de/haikyu'
  const TG = 'https://www.crunchyroll.com/de/series/G000000AA/tokyo-ghoul'
  const TG_OHNE = 'https://www.crunchyroll.com/series/G000000AA/tokyo-ghoul'
  const befund = (titelName: string) => ({ herkunft: 'katalog', dub: true, titel: titelName, geprueftAm: '2026-12-14' })
  const zweiSchreibweisen = [
    titel(960020, 'Princess Principal', [weg(PP)]),
    titel(960021, 'Princess Principal Season 2', [weg(PP_DE)]),
    titel(960022, 'Haikyu!!', [weg(HQ)]),
    titel(960023, 'Haikyu!! To the Top', [weg(HQ_DE)]),
    /* Ein Titel mit beiden Schreibweisen teilt mit niemandem. */
    titel(960024, 'Tokyo Ghoul', [weg(TG), weg(TG_OHNE)]),
  ]
  const je = befundAnSpaetenWegen(zweiSchreibweisen, { [PP]: befund('Season 2'), [PP_DE]: befund('Season 2'), [HQ]: befund('Der erste Kampf'), [HQ_DE]: befund('Der erste Kampf'), [TG]: befund('Folge'), [TG_OHNE]: befund('Folge') })
  const urteile = (id: number) => zweiSchreibweisen.find((t) => t.id === id)!.streams.map((s) => s.dub)
  erwarte('/de/ und ohne: der Staffelname entscheidet, nur Season 2 bekommt das Ja', [urteile(960020), urteile(960021)], [[undefined], [true]])
  erwarte('/de/ und ohne, Kurzadresse: passt auf keinen eindeutig, kein Urteil', [urteile(960022), urteile(960023)], [[undefined], [undefined]])
  erwarte('ein Titel mit beiden Schreibweisen: beide Wege bekommen das Ja', urteile(960024), [true, true])
  erwarte('mehrdeutig gemeldet über die Schreibweisen hinweg', je.mehrdeutig.map((m) => m.titleId), [960022, 960023])

  /* Befund nur unter anderer Schreibweise: er zählt, wenn er nachweislich diesem Titel gehört. */
  const MIT_DE = (kennung: string) => `https://www.crunchyroll.com/de/watch/${kennung}`
  const OHNE = (kennung: string) => CR(kennung)
  const video = (name: string, mehr: object = {}) => ({ herkunft: 'video', dub: true, titel: name, geprueftAm: '2026-12-14', ...mehr })
  const zwilling = [
    titel(960030, 'DanMachi: Arrow of the Orion', [weg(MIT_DE('FILM1'), JW)]),
    titel(960031, 'Deutscher Name', [weg('http://crunchyroll.com/de/watch/FILM2')], { titleEn: 'given The Movie: To the Sea' }),
    titel(960032, 'Karakai Jozu no Takagi-san: Staffel 2', [weg(MIT_DE('FOLGE'))]),
    titel(960033, 'Aoashi', [weg(MIT_DE('STAFFEL'))], { titleEn: 'Aoashi Season 2' }),
    titel(960034, 'Geteilter Film', [weg(MIT_DE('GETEILT'))]),
    titel(960035, 'Geteilter Film: Recap', [weg(MIT_DE('GETEILT'))]),
    titel(960036, 'Juenger ist Nein', [weg(MIT_DE('ALT'))]),
    titel(960037, 'Juenger ist Ja', [weg(MIT_DE('NEU'))]),
    titel(960038, 'Genauer Befund offen', [weg(MIT_DE('GENAU'))]),
    titel(960039, 'Ohne Befundname', [weg(MIT_DE('NAMENLOS'))]),
  ]
  const zw = befundAnSpaetenWegen(zwilling, {
    [OHNE('FILM1')]: video('DanMachi: Arrow of the Orion'),
    [OHNE('FILM2')]: video('given The Movie: To the Sea'),
    [OHNE('FOLGE')]: video('Ratzefummel / Klassendienst'),
    [OHNE('STAFFEL')]: video('Season 2'),
    [OHNE('GETEILT')]: video('Geteilter Film'),
    [OHNE('ALT')]: video('Juenger ist Nein'),
    'https://crunchyroll.com/watch/ALT': video('Juenger ist Nein', { dub: false, geprueftAm: '2026-12-20' }),
    [OHNE('NEU')]: video('Juenger ist Ja', { dub: false }),
    'https://crunchyroll.com/watch/NEU': video('Juenger ist Ja', { geprueftAm: '2026-12-21' }),
    'http://crunchyroll.com/de/watch/NEU': { herkunft: 'offen', geprueftAm: '2026-12-22' },
    [MIT_DE('GENAU')]: { herkunft: 'offen', geprueftAm: '2026-12-22' },
    [OHNE('GENAU')]: video('Genauer Befund offen'),
    [OHNE('NAMENLOS')]: { herkunft: 'video', dub: true, geprueftAm: '2026-12-14' },
  })
  /* Fremdes Werk: der Name des Befunds oder der Block der Folge gehört einem anderen Titel. */
  const fremdTitel = [
    titel(960060, 'Jagd Staffel 2', [weg(MIT_DE('FREMDNAME'))]),
    titel(960061, 'Lupin Jagd Staffel 2', [weg(MIT_DE('NEBEN'))]),
    titel(960062, 'Steins Film', [weg(MIT_DE('FREMDBLOCK'))]),
    titel(960063, 'Grancrest', [weg(MIT_DE('NEBEN2'))]),
    titel(960064, 'Eigener Film', [weg(MIT_DE('EIGENBLOCK'))]),
  ]
  const fremd = befundAnSpaetenWegen(
    fremdTitel,
    { [OHNE('FREMDNAME')]: video('Lupin Jagd Staffel 2'), [OHNE('FREMDBLOCK')]: video('Steins Film'), [OHNE('EIGENBLOCK')]: video('Eigener Film') },
    () => [{ staffeln: [{ name: 'Grancrest', deutscheFolgen: [{ guid: 'FREMDBLOCK' }] }, { name: 'Eigener Film', deutscheFolgen: [{ guid: 'EIGENBLOCK' }] }] }],
  )
  erwarte('andere Schreibweise: fremder Befundname und fremder Block bleiben ohne Urteil, der eigene Block nicht', fremdTitel.map((t) => t.streams[0]!.dub), [undefined, undefined, undefined, undefined, true])
  erwarte('fremdes Werk, gemeldet', fremd.ungeprueft.map((m) => m.titleId), [960060, 960062])

  const zwDub = (id: number) => zwilling.find((t) => t.id === id)!.streams[0]!.dub
  erwarte('andere Schreibweise, Name des Werks: das Ja kommt an', [960030, 960031, 960037].map(zwDub), [true, true, true])
  erwarte('andere Schreibweise: Folgenname, nur Staffelnummer, ohne Name, genauer Befund offen: kein Urteil', [960032, 960033, 960039, 960038].map(zwDub), [undefined, undefined, undefined, undefined])
  erwarte('andere Schreibweise, geteilte Seite: kein Urteil, auch bei passendem Namen', [960034, 960035].map(zwDub), [undefined, undefined])
  erwarte('andere Schreibweise: das jüngere Nein gilt', [zwDub(960036), zw.neinOffen], [undefined, 1])
  erwarte('nicht belegt, gemeldet', (zw.ungeprueft ?? []).map((m) => m.titleId), [960032, 960033, 960034, 960035, 960039])
  erwarte('nicht belegt, gemeldet mit Adresse des Wegs', zw.ungeprueft[0]?.url, MIT_DE('FOLGE'))

  /* Gleicher Prüftag unter zwei Schreibweisen: das Nein gilt, in jeder Reihenfolge; ohne Prüftag zählt ein Befund auch. */
  const gleichtag = [titel(960040, 'Nein zuerst', [weg(MIT_DE('TAG1'))]), titel(960041, 'Ja zuerst', [weg(MIT_DE('TAG2'))]), titel(960042, 'Ohne Prueftag', [weg(MIT_DE('TAG3'))])]
  befundAnSpaetenWegen(gleichtag, {
    [OHNE('TAG1')]: video('Nein zuerst', { dub: false }),
    'https://crunchyroll.com/watch/TAG1': video('Nein zuerst'),
    [OHNE('TAG2')]: video('Ja zuerst'),
    'https://crunchyroll.com/watch/TAG2': video('Ja zuerst', { dub: false }),
    [OHNE('TAG3')]: { herkunft: 'video', dub: true, titel: 'Ohne Prueftag' },
  })
  erwarte('gleicher Prüftag: das Nein gilt; ein Befund ohne Prüftag zählt', gleichtag.map((t) => t.streams[0]!.dub), [undefined, undefined, true])

  /* Der Bau liest die Datei selbst: gleiche Fälle, frische Titel, Befund aus der Kulisse. */
  writeFileSync(join(kulisse, 'data', 'crunchyroll-offene.json'), JSON.stringify(offene))
  const { uebernehmeSpaeteBefunde } = await import('./bau/offene-befunde-spaet.ts')
  const frisch = [titel(9617, 'K-On! The Movie', [weg(CR('GG1U2EX49'), JW)]), titel(107068, 'Takagi', [weg(CR('GEVUZE9V9'))])]
  erwarte('Bau liest data/crunchyroll-offene.json und belegt beide Wege', [uebernehmeSpaeteBefunde(frisch), frisch.map((t) => t.streams[0]!.dub)], [2, [true, true]])

  /* Das Bau-Protokoll nennt die Titel, deren Ja nur unter anderer Schreibweise steht und nicht belegt ist. */
  const zeilen: string[] = []
  const vorher = console.log
  console.log = (...teile: unknown[]) => void zeilen.push(teile.join(' '))
  try {
    uebernehmeSpaeteBefunde([titel(960050, 'Fremd eins', [weg('https://www.crunchyroll.com/de/watch/GEVUZE9V9')]), titel(960051, 'Fremd zwei', [weg('https://www.crunchyroll.com/de/watch/G7PU41GQN')])])
  } finally {
    console.log = vorher
  }
  erwarte('Protokoll nennt Zahl und Titel ohne Zugehörigkeit', zeilen.filter((z) => z.includes('nicht belegt')).map((z) => /(\d+) spät.*\((.*)\)$/.exec(z)?.slice(1)), [['2', '960050, 960051']])

  /* Der Bau liest die Blöcke aus data/crunchyroll-dub.json: eine Folge im Block eines anderen Titels bleibt ohne Urteil. */
  writeFileSync(join(kulisse, 'data', 'crunchyroll-offene.json'), JSON.stringify({ [CR('BLOCK1')]: { herkunft: 'video', dub: true, titel: 'Steins Film', geprueftAm: '2026-12-14' } }))
  writeFileSync(join(kulisse, 'data', 'crunchyroll-dub.json'), JSON.stringify({ serien: [{ staffeln: [{ name: 'Grancrest', deutscheFolgen: [{ guid: 'BLOCK1' }] }] }] }))
  const geblockt = [titel(960070, 'Steins Film', [weg('https://www.crunchyroll.com/de/watch/BLOCK1')]), titel(960071, 'Grancrest', [])]
  erwarte('Bau liest data/crunchyroll-dub.json: fremder Block, kein Urteil', [uebernehmeSpaeteBefunde(geblockt), geblockt[0]!.streams[0]!.dub], [0, undefined])

  /* Ohne die Datei gibt es keine Blöcke; der Bau läuft weiter. */
  rmSync(join(kulisse, 'data', 'crunchyroll-dub.json'))
  const ohneBloecke = [titel(960072, 'Steins Film', [weg('https://www.crunchyroll.com/de/watch/BLOCK1')])]
  erwarte('ohne data/crunchyroll-dub.json: Name des Werks genügt', [uebernehmeSpaeteBefunde(ohneBloecke), ohneBloecke[0]!.streams[0]!.dub], [1, true])

  /* Verdrahtung: unbedingt, mit allen Titeln, nach dem späten Urteil und vor dem Kanal-Erbe. */
  const aufrufe = unbedingteAufrufe(readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8'), 'schreibeDatensatz')
  const stelle = (name: string) => aufrufe.find((a) => a.name === name)?.stelle ?? -1
  erwarte('13-schreiben ruft uebernehmeSpaeteBefunde(allTitles) unbedingt auf', aufrufe.find((a) => a.name === 'uebernehmeSpaeteBefunde')?.args.join('|'), 'allTitles')
  erwarte(
    '13-schreiben: nach dem späten Urteil, vor Kanal-Wegen und Auslieferung',
    stelle('schliesseSpaeteLuecken') >= 0 && stelle('uebernehmeSpaeteBefunde') > stelle('schliesseSpaeteLuecken') && stelle('uebernehmeSpaeteBefunde') < stelle('tonDerKanalWege') && stelle('tonDerKanalWege') < stelle('baueAuslieferung'),
    true,
  )
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-cr-offene-spaet: ${fehler.length} von ${pruefungen} Prüfungen rot`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(`check-cr-offene-spaet: ${pruefungen} Prüfungen grün`)
