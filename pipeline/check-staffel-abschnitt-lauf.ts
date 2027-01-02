/**
 * Anbieter-Staffeln, deren Liste als Ganzes nicht zu uns passt (02.01.2027), durch den echten Abholer `fetch-pruefungen.ts`, als Prozess
 * gegen eine Wegwerf-Wurzel (`AK_ROOT`) und die Attrappe `tools/anbieterstaffeln-mock.mjs`. Namen, Folgenzahlen und Folgentitel sind die
 * der echten Fälle, die Kennungen Testkennungen. Die Regeln für sich prüft `check-staffel-abschnitt.ts`.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/anbieterstaffeln-mock.mjs')).href
const LISTE = 'daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'
const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const netflix = (n: number) => `https://www.netflix.com/title/${n}`
const DISNEY = 'https://www.disneyplus.com/browse/entity-'
const WELPEN = `${DISNEY}00900500`
const staffeln = (...folgen: number[]) => folgen.map((n, i) => ({ nr: i + 1, folgen: n }))
const cartoon = (id: number, titleDe: string, url: string, ...folgen: number[]) => ({ id, titleDe, format: 'TV', jpYear: 2000, episodes: folgen.reduce((a, b) => a + b, 0), staffeln: staffeln(...folgen), staffelnQuelle: 'handbeleg', streams: [{ platform: url.startsWith(DISNEY) ? 'disneyplus' : 'netflix', url }] })
const SPONGE = -900001
const SAM = -900002
const STADT = -900003
const EMILY = -900004
const WELPENSPASS = -900005
const WELPENSERIE = -900006
const RAINBOW = -900007
const PAW = -900008
const GUMBALL = -900009
const SCOOBY = -900010
const BUGS = -900012
const YAKARI = -900013
const BIBI = -900014
const MAUS = -900015
const LOUDS = -900016
const SCHNITT = -900018
const CARTOONS = [
  cartoon(SCOOBY, 'Mission Scooby-Doo', netflix(900811), 20, 6),
  cartoon(SCHNITT, 'Anders geschnitten', `${DISNEY}00900831`, 10, 30),
  cartoon(BUGS, 'Beat Bugs', netflix(900830), 26, 26, 26),
  cartoon(YAKARI, 'Yakari', netflix(900813), 52, 26, 26, 26, 26),
  cartoon(BIBI, 'Bibi Blocksberg', netflix(900814), 16, 10, 13, 13, 8),
  cartoon(MAUS, 'Danger Mouse', netflix(900815), 50, 50),
  cartoon(LOUDS, 'Willkommen bei den Louds', netflix(900816), 52, 49, 48),
  cartoon(SPONGE, 'SpongeBob Schwammkopf', netflix(900801), 41, 36, 40, 40, 36, 47, 52, 52, 47, 20, 51),
  cartoon(SAM, 'Feuerwehrmann Sam', netflix(900802), 8, 8, 9, 8, 26, 51, 41, 26, 25, 25, 15, 13, 26, 26, 26),
  cartoon(STADT, 'Emily Erdbeer in der großen Stadt', netflix(900803), 20, 40, 40),
  cartoon(EMILY, 'Emily Erdbeer', netflix(900803), 4, 40, 15),
  cartoon(WELPENSPASS, 'Spielspaß mit den Welpen-Freunden', WELPEN, 8, 8),
  cartoon(WELPENSERIE, 'Welpen Freunde', WELPEN, 50, 60),
  cartoon(RAINBOW, 'Rainbow High', netflix(900807), 18, 15, 18),
  cartoon(PAW, 'Paw Patrol: Helfer auf vier Pfoten', netflix(900808), 47, 47, 50, 45, 49, 47, 47, 47),
  cartoon(GUMBALL, 'Die fantastische Welt von Gumball', netflix(900809), 36, 40, 40),
]
/* JustWatch schneidet PAW Patrol anders als TMDB (`data/cartoons.json`); die Belege zählen wie TMDB. */
Object.assign(CARTOONS.find((c) => c.id === PAW)!, { staffeln: staffeln(60, 49, 50, 47, 50, 50, 51, 22), staffelnQuelle: 'justwatch' })
/* Der Bau hat den Weg schon auf Staffeln verteilt: zwei Verweise an derselben Adresse. */
CARTOONS.at(-1)!.streams.push({ platform: 'netflix', url: netflix(900809) })
const TITIPO = [
  { id: 900011, titleDe: 'Titipo: Der kleine Zug', format: 'TV', episodes: 26, jpYear: 2018, streams: [{ platform: 'netflix', url: netflix(900810) }] },
  { id: 900012, titleDe: 'Titipo Titipo 2', format: 'TV', episodes: 26, jpYear: 2019, streams: [{ platform: 'netflix', url: netflix(900810) }] },
  { id: 900021, titleDe: 'Aggretsuko', format: 'ONA', episodes: 10, jpYear: 2018, streams: [{ platform: 'netflix', url: netflix(900820) }] },
  { id: 900022, titleDe: 'Aggretsuko: Staffel 4', format: 'ONA', episodes: 10, jpYear: 2021, streams: [{ platform: 'netflix', url: netflix(900820) }] },
  { id: 900023, titleDe: 'Langer Anime', format: 'TV', episodes: 100, jpYear: 2010, streams: [{ platform: 'netflix', url: netflix(900823) }] },
]
/* Zwei Titel an einer Adresse, der erste trägt dort zwei Verweise: Seine Folgenzahl allein ist nicht die der Seite. */
const PAAR = [12, 13].map((episodes, i) => ({ id: 900013 + i, titleDe: `Paarprobe ${i + 1}`, format: 'TV', episodes, jpYear: 2018 + i, streams: Array.from({ length: 2 - i }, () => ({ platform: 'netflix', url: netflix(900812) })) }))
/** Folgentitel einer Staffel; die Folgen `davor` führt unsere Liste nur englisch. */
const FOLGEN: Record<number, { davor: number; de: string[] }> = {
  [STADT]: { davor: 20, de: ['Ein perfekter Beeren-Tag', 'Es gibt kein Freundschaftsrezept', 'Die Schwindel Allee', 'Der Wettstreit', 'Grusel-Karaoke', 'Frühjahrsputz'] },
  [YAKARI]: { davor: 130, de: Array.from({ length: 26 }, (_, i) => `Abenteuer am Fluss${'abcdefghijklmnopqrstuvwxyz'[i]}`) },
  [MAUS]: { davor: 24, de: Array.from({ length: 26 }, (_, i) => `Geheimauftrag${'abcdefghijklmnopqrstuvwxyz'[i]}`) },
  [PAW]: { davor: 332, de: ['Hühner auf Abwegen', 'Kuhrettung im Schneesturm', 'Die Schildkröteninsel', 'Die Lavafels-Insel', 'Doppelter Rubble', 'Ein Clown zu viel'] },
  [SCOOBY]: { davor: 20, de: ['Das Herz des Bösen', 'Das Theater der Verdammten', 'Außerirdische unter uns', 'Die fürchterliche Herde', 'Totentanz und Schatten', 'Das große Fressen'] },
}

let naechste = 960000
const liste = (...folgen: [number, number][]) => JSON.stringify(folgen.map(([seq, n]) => ({ seq, name: `St. ${seq}`, folgen: n, erste: 1 })))
type Titel = (i: number) => string | null
const LEER = { sprachen: '["de|Deutsch"]', befund: 'dub', titel: null, serientitel: null, folgen: null, teil_von: null, teil_bis: null, gemeldet_am: '2026-12-27T10:00:00Z', seiten_kennung: null, titel_id: null, folge: null }
/** Eine gemeldete Staffel: je Folge eine Meldung, der Folgentitel in der Notiz. */
const meldungen = (url: string, staffel: number, n: number, staffelliste: string, titel: Titel = () => null, dazu: object = {}) =>
  Array.from({ length: n }, (_, i) => ({
    ...LEER,
    id: ++naechste,
    plattform: url.startsWith(DISNEY) ? 'disneyplus' : 'netflix',
    url,
    folge_nr: i + 1,
    staffel,
    staffeln: staffelliste,
    notiz: titel(i) ? `gemessen — Folge ${i + 1}: ${titel(i)}` : '',
    ...dazu,
  }))
const doppelt = (...einzeln: number[]): Titel => (i) => (einzeln.includes(i) ? `Lange Folge ${i}x` : `Erster Teil ${i}x/Zweiter Teil ${i}x`)
const ausListe = (titel: string[]): Titel => (i) => (titel[2 * i] ? `${titel[2 * i]} / ${titel[2 * i + 1]}` : `Erster Teil ${i}x / Zweiter Teil ${i}x`)
const beeren = FOLGEN[STADT]!.de
const loks = [['Völlig verirrt', 'Nächster Halt, Großtöffingen!', 'Großtöffingen ist in Gefahr', 'Auf Wiedersehen Titipo'], ['Chi Chi, der Frechdachs', 'Willkommen, Jenny!', 'Eric ist der Beste', 'Jobtausch']]
const SPONGE_LISTE = liste([8, 26], [9, 26], [11, 26])
const sponge = [meldungen(netflix(900801), 8, 26, SPONGE_LISTE, doppelt(3, 6, 10, 15, 25)), meldungen(netflix(900801), 9, 26, SPONGE_LISTE, doppelt(6, 9, 22)), meldungen(netflix(900801), 11, 26, SPONGE_LISTE, doppelt(4, 21))]
const sam = [14, 15].map((nr) => meldungen(netflix(900802), nr, 26, liste([14, 26], [15, 26])))
const name = { serientitel: 'Emily Erdbeer in der großen Stadt' }
const emily = [meldungen(netflix(900803), 1, 20, liste([1, 20], [2, 20]), undefined, name), meldungen(netflix(900803), 2, 20, liste([1, 20], [2, 20]), ausListe(beeren), name)]
const welpen = [1, 2].map((nr) => meldungen(WELPEN, nr, 8, liste([1, 8], [2, 8]), undefined, { serientitel: 'Welpen Freunde' }))
const rainbow = [2, 3].map((nr) => meldungen(netflix(900807), nr, 5, liste([2, 5], [3, 5]), (i) => `Teil ${i + 1}`))
/* Netflix führt nur die Staffeln 1, 7 und 8 und sortiert anders: Die Folgentitel nennen keinen gemeinsamen Versatz, aber alle Staffel 8. */
const pfoten: Record<number, string> = { 0: 'Hühner auf Abwegen / Kuhrettung im Schneesturm', 2: 'Doppelter Rubble / Ein Clown zu viel', 5: 'Die Schildkröteninsel / Die Lavafels-Insel' }
const paw = meldungen(netflix(900808), 8, 26, liste([1, 26], [7, 26], [8, 26]), (i) => pfoten[i] ?? doppelt(3, 14, 17)(i), { serientitel: 'PAW Patrol: Helfer auf vier Pfoten' })
const gumball = [meldungen(netflix(900809), 1, 18, liste([1, 18], [2, 20]), doppelt()), meldungen(netflix(900809), 2, 20, liste([1, 18], [2, 20]), doppelt())]
/* Die ersten zwei Folgen stammen aus einer anderen Serie, der Rest liegt in Staffel 2. */
const scooby = meldungen(netflix(900811), 2, 6, liste([1, 20], [2, 6]), (i) => (i < 2 ? ['Die Armflosser-List', 'Plaqueentfernung'][i]! : FOLGEN[SCOOBY]!.de[i]!))
const titipo = loks.map((titel, i) => meldungen(netflix(900810), i + 1, 13, liste([1, 13], [2, 13]), ausListe(titel), { serientitel: 'Titipo: Der kleine Zug' }))

const beleg = (id: number, url: string, dazu: string) => `- anilistId: ${id}\n  platform: ${url.startsWith(DISNEY) ? 'disneyplus' : 'netflix'}\n  url: ${url}\n  dub: true\n${dazu}  checkedAt: '2026-12-01'\n`
const BELEGE = beleg(SAM, netflix(900802), '  dubRanges:\n    - from: 282\n      to: 333\n      dub: true\n') + beleg(WELPENSPASS, WELPEN, '')

function lauf(offen: unknown[], belege = BELEGE, bekannt: Record<string, unknown> = { 900801: { staffeln: JSON.parse(SPONGE_LISTE) } }) {
  const tmp = mkdtempSync(join(tmpdir(), 'staffel-abschnitt-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    const schreibe = (datei: string, inhalt: unknown) => writeFileSync(join(tmp, datei), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
    schreibe('public/data/titles.json', [...TITIPO, ...PAAR])
    schreibe('public/data/cartoons.json', CARTOONS)
    schreibe('public/data/franchises.json', { 1: [{ id: LOUDS, name: 'Willkommen bei den Louds', format: 'TV', jpStart: '2016-05-02' }, { id: -900017, name: 'Die Casagrandes', format: 'TV', jpStart: '2019-10-14' }] })
    for (const datei of ['ohne-synchro', 'ohne-synchro-namen']) schreibe(`public/data/${datei}.json`, [])
    schreibe(join('data', 'pruefliste-regeln.json'), { erweitert: true })
    schreibe('data/cartoon-folgen.json', Object.fromEntries(Object.entries(FOLGEN).map(([id, { davor, de }]) => [id, { folgen: [...Array.from({ length: davor }, (_, i) => ({ s: 1, e: i + 1, en: `Episode title ${i + 1}` })), ...de.map((t, i) => ({ s: 2, e: i + 1, de: t, en: `Second title ${i + 1}` }))] }])))
    schreibe('data/cartoons.json', { [PAW]: { staffeln: staffeln(47, 47, 50, 45, 49, 47, 47, 47) } })
    schreibe('data/anisearch.json', { 900011: { anisearchId: 1 }, 900012: { anisearchId: 2 }, 900023: { anisearchId: 3 } })
    schreibe('data/anisearch-folgen.json', { 1: { folgen: loks[0]!.map((de, i) => ({ nr: i + 1, de })) }, 2: { folgen: loks[1]!.map((de, i) => ({ nr: i + 1, de })) }, 3: { folgen: [{ nr: 15, de: 'Die lange Reise' }] } })
    schreibe('data/anbieter-staffeln.json', bekannt)
    schreibe('data/dub-confirmed.yaml', belege || '# leer\n')
    schreibe('meldungen.json', { offen, alle: [] })
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
    })
    const ausgabe = `${r.stdout}\n${r.stderr}`
    if (r.status !== 0 || !ausgabe.includes('Prüfungen abgeholt')) fehler.push(`Lauf endete mit ${r.status}: ${ausgabe.slice(-800)}`)
    const lies = (datei: string): string => (existsSync(join(tmp, datei)) ? readFileSync(join(tmp, datei), 'utf8') : '')
    return {
      belege: lies('data/dub-confirmed.yaml').slice(belege.length).split('\n- ').slice(1),
      erledigt: new Set(JSON.parse(lies('data/cache/quittung-offen/pruefungen-abhaken.json') || '[]') as number[]),
      liegt: (JSON.parse(lies('data/meldungen-liegen.json') || '{"liegt":{}}') as { liegt: Record<string, number[]> }).liegt,
      liste: lies(LISTE),
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
type Lauf = ReturnType<typeof lauf>
const zahl = (erg: Lauf, menge: { id: number }[]) => menge.filter((m) => erg.erledigt.has(m.id)).length
/** Je Beleg des Titels: Urteil und Bereiche; „ganz“ ohne Bereiche. */
const belegt = (erg: Lauf, id: number) =>
  erg.belege.filter((b) => b.startsWith(`anilistId: ${id}\n`)).map((b) => `${/\n {2}dub: (\w+)/.exec(b)?.[1]} ${[...b.matchAll(/from: (\d+)\s+to: (\d+)/g)].map((m) => `${m[1]}–${m[2]}`).join(', ') || 'ganz'}`)
const grund = (erg: Lauf, m: { id: number }) => Object.entries(erg.liegt).find(([, ids]) => ids.includes(m.id))?.[0]

const paar = [12, 13].map((n, i) => meldungen(netflix(900812), i + 1, n, liste([1, 12], [2, 13])))
const erg = lauf([paar, sponge, sam, emily, welpen, rainbow, [paw], gumball, titipo, [scooby]].flat(2))
gleich('SpongeBob: Netflix beginnt bei Staffel 8', [zahl(erg, sponge.flat()), belegt(erg, SPONGE)], [78, ['true 293–344', 'true 345–391', 'true 412–462']])
gleich('Feuerwehrmann Sam: steht schon am Titel, nur abgehakt', [zahl(erg, sam.flat()), belegt(erg, SAM)], [52, []])
gleich('Emily Erdbeer: die Serie von 2021, nicht die von 2003', [zahl(erg, emily.flat()), belegt(erg, STADT), belegt(erg, EMILY)], [40, ['true 1–20', 'true 21–60'], []])
gleich('Welpen-Freunde: 8 und 8 sind der Spielspaß, sein Beleg steht schon', [zahl(erg, welpen.flat()), belegt(erg, WELPENSPASS), belegt(erg, WELPENSERIE)], [16, [], []])
gleich('Titipo: beide Titel in Doppelfolgen ganz deutsch', [zahl(erg, titipo.flat()), belegt(erg, 900011), belegt(erg, 900012)], [26, ['true ganz'], ['true ganz']])
gleich('Zwei Titel an einer Adresse: Die Staffelliste ordnet zu, die Folgensumme nur eines Titels hält sie nicht auf', [zahl(erg, paar.flat()), belegt(erg, 900013), belegt(erg, 900014)], [25, ['true ganz'], ['true ganz']])
gleich('Gumball: 18 und 20 Doppelfolgen sind 36 und 40', [zahl(erg, gumball.flat()), belegt(erg, GUMBALL)], [38, ['true 1–36', 'true 37–76']])
gleich('PAW Patrol 8: gezählt wird wie bei TMDB, nicht wie bei JustWatch', [zahl(erg, paw), belegt(erg, PAW)], [26, ['true 333–379']])
gleich('Der Beleg vermerkt die Umrechnung, sonst hielte ihn die Prüfung für Netflix-Nummern', [SPONGE, STADT].map((id) => erg.belege.filter((b) => b.startsWith(`anilistId: ${id}\n`)).at(-1)?.split('Umrechnung: ')[1]?.replace(/"[^]*$/, '')), ['Staffel 11 des Anbieters (26 Folgen) sind unsere Folgen 412–462, bestimmt durch Staffelnummer und Folgenzahl', 'Staffel 2 des Anbieters (20 Folgen) sind unsere Folgen 21–60, bestimmt durch Folgentitel und Folgenzahl'])
gleich('Rainbow High: bleibt offen, der Grund nennt Staffel und Zahlen', [zahl(erg, rainbow.flat()), ...rainbow.map((m) => grund(erg, m[0]!))], [0, 'Staffel 2 (5 Folgen) von „Rainbow High“: unsere Staffel 2 hat 15', 'Staffel 3 (5 Folgen) von „Rainbow High“: unsere Staffel 3 hat 18'])
gleich('Die Arbeitsliste nennt beides: woran die Liste scheiterte und die Staffel', erg.liste.split('\n').filter((z) => z.includes('beginnt bei Staffel 2: die Folgen davor sind unbekannt — Staffel') && z.includes('unsere Staffel')).length, 2)
gleich('Mission Scooby-Doo: die passenden Folgen kommen an, die fremden stehen zur Prüfung in der Liste', [belegt(erg, SCOOBY), erg.liste.split('\n').filter((z) => z.includes('Folgentitel widersprechen sich — Staffel 2') && z.includes('Folge 1, 2') && z.endsWith('| Meldung des Blocks prüfen |')).length], [['true 23–26'], 1])
gleich('Der Beleg nennt jede geprüfte Folge in unserer Zählung', erg.belege.filter((b) => b.includes(`${SPONGE}\n`) && b.includes('checked: [293, 294,')).length, 1)

/* Gegenproben mit denselben Meldungen: Je Lauf fehlt das Merkmal, das oben entschieden hat. */
const anders = (menge: object[], dazu: object | ((i: number) => object)) => menge.map((m, i) => ({ ...m, ...(typeof dazu === 'function' ? dazu(i) : dazu) })) as { id: number }[]
const ohneTitel = lauf([...anders(sponge.flat(), { notiz: '' }), ...anders(titipo.flat(), { notiz: '' }), ...anders(emily[1]!, { notiz: '' })])
gleich('Ohne Folgentitel: keine Doppelfolge belegt, alles bleibt offen', [ohneTitel.erledigt.size, ohneTitel.belege.length, Object.keys(ohneTitel.liegt).length > 0], [0, 0, true])
const nein = lauf([...anders(sam[0]!, { befund: 'kein_dub' }), ...anders(welpen[0]!, { befund: 'kein_dub' }), ...anders(paw, { befund: 'kein_dub' })], BELEGE + beleg(PAW, netflix(900808), ''))
gleich('Kein Deutsch gegen ein Ja: offen, kein Beleg', [nein.erledigt.size, nein.belege.length, [sam[0]!, welpen[0]!, paw].map((m) => grund(nein, m[0]!)?.split('“: ')[1])], [0, 0, [`widerspräche dem Beleg am Titel ${SAM}`, `widerspräche dem Beleg am Titel ${WELPENSPASS}`, `widerspräche dem Beleg am Titel ${PAW}`]])
const gemischt = lauf([...anders(sponge[0]!, (i) => ({ befund: i === 12 ? 'kein_dub' : 'dub' })), ...anders(gumball[1]!, (i) => ({ befund: i ? 'dub' : 'weg' }))])
gleich('Eine Folge anders oder nicht verfügbar: die Staffel bleibt offen', [gemischt.erledigt.size, gemischt.belege.length], [0, 0])
const schon = lauf(paw, beleg(PAW, netflix(900808), '  dubRanges:\n    - from: 333\n      to: 379\n      dub: true\n'))
gleich('PAW Patrol 8 steht schon: abgehakt ohne zweiten Beleg', [zahl(schon, paw), schon.belege.length], [26, 0])

/* Passt die Folgensumme nicht, gilt die Nummer des Anbieters nur mit belegtem Versatz (Beat Bugs 3: 26 Folgen, unsere 53–78, nicht 1–26). */
const BUGS_LISTE = liste([1, 13], [2, 13], [3, 26])
const bugs = [2, 3].map((nr) => meldungen(netflix(900830), nr, nr === 3 ? 26 : 13, BUGS_LISTE))
const buero = meldungen(netflix(900820), 4, 10, liste([1, 10], [2, 10], [3, 10], [4, 10], [5, 10]), undefined, { titel_id: 900021 })
const yakari = meldungen(netflix(900813), 1, 13, '', (i) => `${FOLGEN[YAKARI]!.de[2 * i]}/${FOLGEN[YAKARI]!.de[2 * i + 1]}`)
const bibi = meldungen(netflix(900814), 5, 8, '')
const maus = meldungen(netflix(900815), 2, 26, liste([1, 24], [2, 26]), (i) => FOLGEN[MAUS]!.de[i]!)
const louds = meldungen(netflix(900816), 3, 26, liste([2, 26], [3, 26]), doppelt(6, 19, 20, 23))
const lang = [1, 2].map((nr) => meldungen(netflix(900823), nr, 12, liste([1, 12], [2, 12]), (i) => (nr === 2 && i === 2 ? 'Die lange Reise' : null)))
const schnitt = [1, 2].map((nr) => meldungen(`${DISNEY}00900831`, nr, 20, liste([1, 20], [2, 20])))
const ohneSumme = lauf([bugs, schnitt, [buero, yakari, bibi, maus, louds], lang].flat(2), '')
gleich('Disney+ schneidet 20 + 20, wir 10 + 30: Die Summe passt, also folgen die Staffeln aufeinander', [belegt(ohneSumme, SCHNITT), zahl(ohneSumme, schnitt.flat())], [['true ganz'], 40])
gleich('Beat Bugs: Staffel 3 hat so viele Folgen wie unsere, Staffel 2 ohne Folgentitel bleibt offen', [belegt(ohneSumme, BUGS), zahl(ohneSumme, bugs[1]!), zahl(ohneSumme, bugs[0]!), grund(ohneSumme, bugs[0]![0]!)], [['true 53–78'], 26, 0, 'Staffel 2 (13 Folgen) von „Beat Bugs“: unsere Staffel 2 hat 26'])
gleich('Aggretsuko: Staffel 4 geht nicht an den genannten Titel der ersten', [belegt(ohneSumme, 900021), belegt(ohneSumme, 900022), zahl(ohneSumme, buero)], [[], [], 0])
gleich('Yakari ohne Staffelliste: Die Folgentitel nennen den Ort', [belegt(ohneSumme, YAKARI), zahl(ohneSumme, yakari)], [['true 131–156'], 13])
gleich('Bibi Blocksberg ohne Staffelliste und Folgentitel: offen, auch bei gleicher Folgenzahl', [belegt(ohneSumme, BIBI), zahl(ohneSumme, bibi), grund(ohneSumme, bibi[0]!)], [[], 0, 'Staffel 5 (8 Folgen) von „Bibi Blocksberg“: der Anbieter nennt seine Staffeln nicht, und die Folgentitel reichen nicht'])
gleich('Die Louds: Staffel 3 ist die der Serie, nicht der dritte Titel der Reihe', [belegt(ohneSumme, LOUDS), zahl(ohneSumme, louds)], [['true 102–149'], 26])
gleich('Danger Mouse: Netflix teilt unsere Staffel 1, die Folgentitel tragen trotz anderer Summe', [belegt(ohneSumme, MAUS), zahl(ohneSumme, maus)], [['true 25–50'], 26])
gleich('Langer Anime: Staffel 1 beginnt bei Folge 1; aus Staffel 2 kommt nur an, was ein Folgentitel nennt, der Rest bleibt liegen', [belegt(ohneSumme, 900023), zahl(ohneSumme, lang[0]!), zahl(ohneSumme, lang[1]!), grund(ohneSumme, lang[1]![0]!)], [['true 1–12', 'true 15–15'], 12, 1, 'Staffelaufteilung der Seite klären'])

const teils = meldungen(netflix(900823), 2, 12, liste([1, 120], [2, 12]), (i) => (i === 2 ? 'Die lange Reise' : null))
const geteilt = meldungen(netflix(900810), 1, 3, liste([1, 40], [2, 40]), (i) => loks[0]![i]!)
const ohnePaar = lauf([teils, geteilt].flat(), '')
gleich('Passt keine Staffel: Ein einzelner Folgentitel oder zwei Titel an der Seite lassen alles offen', [belegt(ohnePaar, 900023), belegt(ohnePaar, 900011), ohnePaar.erledigt.size], [[], [], 0])

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Staffel und Abschnitt, Lauf: alle Fälle grün')
