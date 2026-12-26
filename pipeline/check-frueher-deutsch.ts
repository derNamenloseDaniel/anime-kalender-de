/**
 * „Auf Deutsch seit“ ist nicht der Tag einer Disc, wenn die deutsche Fassung vorher lief (25.12.2026): Kaiju No. 8 zeigte den 03.04.2026 (Vol. 1/2),
 * Crunchyroll führt die Folgen seit 2024 auf Deutsch. Ausgaben ohne deutschen Ton (OmU, OwS, AU) sind kein Beginn. Läuft über die echte Übernahme
 * (`uebernehmeAnisearchErstausgabe`) und einmal über die ganze Synchro-Phase (`pruefeSynchroJePlattform`) gegen eine Kulisse (`AK_ROOT`).
 * Aufruf: `npx tsx pipeline/check-frueher-deutsch.ts`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'frueher-deutsch-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const DISC = '2024-03-01'
const UEBERNAECHSTE = '2026-01-10'
/** Wochentakt: `n` Folgen ab `ab`; `zugabe` ist der Tag einer Sonderfolge danach. */
type Block = { name: string; ab: string; n: number; zugabe?: string }
type Disc = { edition: string; datum: string; ton?: string[] }
type Fall = {
  name: string
  von: string | undefined
  bloecke?: Block[]
  episodes?: number
  japan?: string
  jpEnd?: string
  /** Japanischer Start der nächsten Staffel derselben Crunchyroll-Serie; eine übernächste (`UEBERNAECHSTE`) kommt immer dazu. */
  naechste?: string
  /** Folgen dieser nächsten Staffel; sonst so viele wie der Titel. */
  naechsteFolgen?: number
  titel?: string
  weg?: Record<string, unknown>
  discs?: Disc[]
  termine?: { tag: string; sprache?: string }[]
  wiki?: string
  /** aniSearchs deutsche Verlage; sonst Crunchyroll und KSM. */
  verlage?: string[]
}
const EIGEN: Block = { name: 'Season 1', ab: '2022-10-22', n: 12 }
const FAELLE: Fall[] = [
  { name: 'Crunchyroll deutsch im Wochentakt vor der Disc (Kaiju No. 8): kein Tag', von: undefined, bloecke: [EIGEN] },
  { name: 'keine deutschen Folgentage: der Disc-Tag bleibt', von: DISC },
  { name: 'Crunchyroll erst nach der Disc deutsch: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2024-03-02' }] },
  { name: 'Crunchyroll am Tag der Disc: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: DISC }] },
  { name: 'einen Tag vor der Disc: kein Tag', von: undefined, bloecke: [{ ...EIGEN, ab: '2024-02-29' }] },
  { name: 'der Block endet mit dem japanischen Ende (Tag der Untertitelfassung): der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2022-10-01' }] },
  { name: 'dasselbe einen Tag versetzt: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2022-10-02' }] },
  { name: 'zwei Tage versetzt: ein deutscher Verlauf, kein Tag', von: undefined, bloecke: [{ ...EIGEN, ab: '2022-10-03' }] },
  { name: 'Untertiteltage und eine spätere Sonderfolge (Villainess X): der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2022-10-01', zugabe: '2023-01-31' }] },
  { name: 'eine Sonderfolge vorweg, dann Untertiteltage: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2022-10-01', zugabe: '2022-09-30' }] },
  { name: 'ohne bekanntes japanisches Ende: kein Tag', von: undefined, jpEnd: '', bloecke: [{ ...EIGEN, ab: '2022-10-01' }] },
  { name: 'der Block beginnt vor dem japanischen Start (Vorgänger): der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2022-09-20' }] },
  { name: 'Tage vor dem ersten Express-Dub belegen nichts: der Disc-Tag bleibt', von: DISC, japan: '2020-10-01', jpEnd: '2020-12-20', bloecke: [{ ...EIGEN, ab: '2021-05-28' }] },
  { name: 'ab dem 29.05.2021 schon: kein Tag', von: undefined, japan: '2020-10-01', jpEnd: '2020-12-20', bloecke: [{ ...EIGEN, ab: '2021-05-29' }] },
  { name: 'nur die nächste Staffel ist vor der Disc deutsch: der Disc-Tag bleibt', von: DISC, naechste: '2023-10-01', bloecke: [{ name: 'Season 2', ab: '2023-10-21', n: 12 }] },
  { name: 'der eigene Block neben dem der nächsten Staffel: kein Tag', von: undefined, naechste: '2023-10-01', bloecke: [{ name: 'Season 2', ab: '2023-10-21', n: 12 }, EIGEN, { name: 'OVAs', ab: '2023-01-05', n: 2 }] },
  { name: 'dazwischen kam nur ein Special: es begrenzt nichts, kein Tag', von: undefined, naechste: '2022-10-15', naechsteFolgen: 1, bloecke: [EIGEN] },
  { name: 'der Block beginnt am japanischen Starttag der nächsten Staffel: der Disc-Tag bleibt', von: DISC, naechste: '2022-10-22', bloecke: [EIGEN] },
  { name: 'nur ein Block mit dem Namen der Serie, erst nach dem Start der nächsten Staffel (Tsukimichi): kein Tag', von: undefined, naechste: '2023-10-01', titel: 'Kulisse: Mondlicht', bloecke: [{ name: 'KULISSE -Mondlicht-', ab: '2023-12-01', n: 12 }] },
  { name: 'die Staffelnummer passt, Beginn nach dem Start der nächsten Staffel: kein Tag', von: undefined, naechste: '2023-10-01', titel: 'Kulisse Staffel 2', bloecke: [{ name: 'Season 2', ab: '2023-12-01', n: 12 }] },
  { name: 'der eigene Block kam nach der Disc, Staffel 1 davor (Demon Lord Ω): der Disc-Tag bleibt', von: DISC, titel: 'Kulisse Omega', bloecke: [{ name: 'Kulisse', ab: '2023-10-21', n: 12 }, { name: 'Kulisse Omega', ab: '2024-11-21', n: 12 }] },
  { name: 'der Block trägt eine andere Staffelnummer als der Titel, dessen Block kam nach der Disc: der Disc-Tag bleibt', von: DISC, titel: 'Kulisse Staffel 2', bloecke: [{ name: 'Season 1', ab: '2023-10-21', n: 12 }, { name: 'Season 2', ab: '2024-11-21', n: 12 }] },
  { name: 'der Block ohne Nummer heißt wie die Reihe, der eigene kam nach der Disc: der Disc-Tag bleibt', von: DISC, titel: 'Kulisse Staffel 2', bloecke: [{ name: 'Kulisse', ab: '2023-10-21', n: 12 }, { name: 'Season 2', ab: '2024-11-21', n: 12 }] },
  { name: 'eine Folge zu wenig: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, n: 11 }] },
  { name: 'zwei Cours und eine Sonderfolge in einem Block (25): kein Tag', von: undefined, bloecke: [{ ...EIGEN, n: 25 }] },
  { name: 'mehr als zwei Cours und eine Folge (26): anderer Block, der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, n: 26 }] },
  { name: 'zwei Cours, die zweite Hälfte beginnt nach der Disc: der Disc-Tag bleibt', von: DISC, bloecke: [{ ...EIGEN, ab: '2024-01-06', n: 24 }] },
  { name: 'drei Folgen (OVA): die Folgenzahl trägt keine Zuordnung, der Disc-Tag bleibt', von: DISC, episodes: 3, bloecke: [{ ...EIGEN, n: 3 }] },
  { name: 'vier Folgen: kein Tag', von: undefined, episodes: 4, bloecke: [{ ...EIGEN, n: 4 }] },
  { name: 'Crunchyrolls Deutsch ist nur abgeleitet: der Disc-Tag bleibt', von: DISC, weg: { dub: true, dubAbgeleitet: 'kanal-erbt' }, bloecke: [EIGEN] },
  { name: 'Crunchyrolls Weg ohne belegtes Deutsch: der Disc-Tag bleibt', von: DISC, weg: {}, bloecke: [EIGEN] },
  { name: 'eigener deutscher Termin vor der Disc (ADN): kein Tag', von: undefined, termine: [{ tag: '2023-02-01' }] },
  { name: 'mehrere eigene Termine, der früheste vorn: kein Tag', von: undefined, termine: [{ tag: '2023-02-01' }, { tag: '2024-06-01' }] },
  { name: 'mehrere eigene Termine, der früheste hinten: kein Tag', von: undefined, termine: [{ tag: '2024-06-01' }, { tag: '2023-02-01' }] },
  { name: 'eigener Termin am Tag der Disc: der Disc-Tag bleibt', von: DISC, termine: [{ tag: DISC }] },
  { name: 'eigener Termin nur mit Untertiteln: der Disc-Tag bleibt', von: DISC, termine: [{ tag: '2023-02-01', sprache: 'omu' }] },
  { name: 'Wikipedia nennt eine frühere deutsche Ausstrahlung (My Hero Academia): deren Tag gilt', von: '2024-02-14', wiki: '2024-02-14' },
  { name: 'Wikipedia nennt eine spätere: der Disc-Tag bleibt', von: DISC, wiki: '2024-04-14' },
  { name: 'nur eine Ausgabe ohne deutsche Untertitel (SAC_2045): kein Tag', von: undefined, discs: [{ edition: 'Kulisse - Collector’s Edition (OwS) [Blu-ray]', datum: DISC }] },
  { name: 'nur eine australische Ausgabe: kein Tag', von: undefined, discs: [{ edition: 'Kulisse [Blu-ray] (AU)', datum: DISC }] },
  { name: 'OmU-Ausgabe zuerst, deutsche danach: der Tag der deutschen', von: '2024-05-01', discs: [{ edition: 'Kulisse - Gesamtausgabe (OmU)', datum: DISC }, { edition: 'Kulisse - Gesamtausgabe', datum: '2024-05-01' }] },
  { name: 'die Tonspur schlägt den Zusatz im Namen: OmU mit deutschem Ton zählt', von: DISC, discs: [{ edition: 'Kulisse + Film (OmU)', datum: DISC, ton: ['Deutsch', 'Japanisch'] }] },
  { name: 'ohne Zusatz, aber nur japanischer Ton: die nächste mit Deutsch', von: '2024-05-01', discs: [{ edition: 'Kulisse - Komplettset', datum: DISC, ton: ['Japanisch'] }, { edition: 'Kulisse - Gesamtausgabe', datum: '2024-05-01', ton: ['Deutsch'] }] },
  { name: 'leere Tonspurliste: der Name entscheidet', von: DISC, discs: [{ edition: 'Kulisse - Komplettset', datum: DISC, ton: [] }] },
  { name: 'Viewster zuerst genannt, Disc später: der Disc-Tag', von: DISC, verlage: ['Viewster AG', 'KSM Anime'] },
  { name: 'Viewster zuerst genannt, keine Disc: der Tag am japanischen Start ist keiner', von: undefined, verlage: ['Viewster AG', 'KSM Anime'], discs: [] },
  { name: 'nur Viewster, keine Disc: nichts', von: undefined, verlage: ['Viewster AG'], discs: [] },
]
const kennung = (i: number): number => 900501 + i
const deutschTag = (iso: string): string => iso.split('-').reverse().join('.')
const woche = (ab: string, i: number): string => `${new Date(Date.parse(ab) + i * 7 * 864e5).toISOString().slice(0, 10)}T10:00:00Z`
const adresse = (i: number): string => `https://www.crunchyroll.com/de/series/KULISSE${i}/kulisse`
const je = <T>(wert: (f: Fall, i: number) => T | undefined) => Object.fromEntries(FAELLE.flatMap((f, i) => { const w = wert(f, i); return w === undefined ? [] : [[kennung(i), w]] }))
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, 'data', name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))

const crSerien = FAELLE.map((f, i) => ({
  url: adresse(i),
  seriesId: `KULISSE${i}`,
  katalog: 'de',
  geprueftAm: '2026-12-22',
  staffeln: (f.bloecke ?? []).map((b, k) => ({
    name: b.name,
    folgen: b.n,
    kacheln: b.n,
    deutsch: b.n,
    fremd: 0,
    deutscheFolgen: [
      ...Array.from({ length: b.n }, (_, n) => ({ nummer: n + 1, guid: `K${i}-${k}-${n}`, verfuegbarAb: woche(b.ab, n) })),
      ...(b.zugabe ? [{ guid: `K${i}-${k}-x`, verfuegbarAb: `${b.zugabe}T10:00:00Z` }] : []),
    ],
  })),
}))
const blockJapan = (tag: string) => ({ info: { languages: [{ language: 'Japanisch', released: deutschTag(tag) }] } })

function schreibeKulisse(): void {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  schreibe('anisearch.json', {
    ...je((f) => ({ info: { languages: [
      { language: 'Japanisch', released: deutschTag(f.japan ?? '2022-10-01') },
      { language: 'Deutsch', released: `${deutschTag(f.japan ?? '2022-10-01')} - 17.12.2022`, publisher: f.verlage ?? ['Crunchyroll', 'KSM Anime'], dubbed: true },
    ] } })),
    ...Object.fromEntries(FAELLE.flatMap((f, i) => (f.naechste ? [[kennung(i) + 200, blockJapan(f.naechste)], [kennung(i) + 400, blockJapan(UEBERNAECHSTE)]] : []))),
  })
  const discs = (f: Fall): Disc[] => f.discs ?? [{ edition: 'Kulisse - Vol. 2/2', datum: '2024-05-01' }, { edition: 'Kulisse - Vol. 1/2', datum: DISC }]
  const nummer = (i: number, k: number): number => 5000 + i * 10 + k
  schreibe('disc-ausgaben.json', je((f, i) => discs(f).map((d, k) => ({ edition: d.edition, datum: d.datum, url: `https://www.anisearch.de/article/${nummer(i, k)},kulisse` }))))
  schreibe('anisearch-artikel.json', Object.fromEntries(FAELLE.flatMap((f, i) => discs(f).flatMap((d, k) => (d.ton ? [[nummer(i, k), { audio: d.ton, enthalten: [] }]] : [])))))
  schreibe('wikipedia-folgen.json', { titel: je((f) => (f.wiki ? { folgen: [{ ead: '2024-06-01' }, {}, { ead: f.wiki }] } : undefined)) })
  schreibe('anisearch-dubs.json', je(() => 'd'))
  schreibe('anisearch-ids-hand.yaml', '')
  schreibe('crunchyroll-dub.json', { scrapedAt: '2026-12-22', serien: crSerien })
  for (const leer of ['kino-ankuendigungen.yaml', 'ankuendigungen.yaml', 'offizielle-meldungen.yaml', 'folgen-hinweise.yaml', 'dub-confirmed.yaml']) schreibe(leer, '[]\n')
}

type Welt = { titles: Map<number, { deErstausgabe?: { von?: string; synchro?: boolean; publisher?: string; quelle?: string } }>; releases: object[] }
function baueWelt(): Welt {
  const titel = (id: number, i: number, f: Fall, mehr: object) => ({
    id,
    titleRomaji: f.titel ?? 'Kulisse',
    format: 'TV',
    episodes: f.episodes ?? 12,
    jpYear: 2020,
    keywords: [],
    genres: [],
    streams: [{ platform: 'crunchyroll', url: adresse(i), ...(f.weg ?? { dub: true }) }],
    ...mehr,
  })
  const titles = FAELLE.flatMap((f, i) => [
    titel(kennung(i), i, f, f.jpEnd === '' ? {} : { jpEnd: f.jpEnd ?? '2022-12-17' }),
    ...(f.naechste ? [titel(kennung(i) + 200, i, { ...f, titel: 'Kulisse Staffel 9', episodes: f.naechsteFolgen ?? f.episodes }, {}), titel(kennung(i) + 400, i, { ...f, titel: 'Kulisse Staffel 10' }, {})] : []),
  ])
  const termin = (id: number, { tag, sprache }: { tag: string; sprache?: string }) =>
    ({ slug: `k-${id}-${tag}`, titleId: id, platform: 'adn', releaseType: 'batch', sources: [], schedule: { firstEpisodeDate: tag }, ...(sprache ? { sprache } : {}) })
  const releases = FAELLE.flatMap((f, i) => (f.termine ?? []).map((t) => termin(kennung(i), t)))
  return { titles: new Map(titles.map((t) => [t.id, t])) as Welt['titles'], releases }
}

try {
  schreibeKulisse()
  const { uebernehmeAnisearchErstausgabe, ergaenzeErstausgabeAusWikiUndHand } = await import('./bau/09-5-0-erstausgabe.ts')
  const welt = baueWelt()
  const meldungen: string[] = []
  const echt = console.log
  console.log = (...t: unknown[]) => void meldungen.push(t.join(' '))
  try {
    uebernehmeAnisearchErstausgabe({ ...welt, crSerien } as never)
  } finally {
    console.log = echt
  }
  ergaenzeErstausgabeAusWikiUndHand({ titles: welt.titles } as never)
  FAELLE.forEach((f, i) => pruefe(f.name, welt.titles.get(kennung(i))?.deErstausgabe?.von, f.von))
  const erster = welt.titles.get(kennung(0))?.deErstausgabe
  const entfallen = /(\d+) Disc-Tage entfallen, die deutsche Fassung lief vorher: (\d+), (\d+)/.exec(meldungen.join('\n'))?.slice(1)
  pruefe('die Baumeldung zählt und nennt die Titel', entfallen, ['15', String(kennung(0)), String(kennung(4))])
  pruefe('mit dem Tag entfällt der Disc-Verlag, die Synchro bleibt', erster, { synchro: true })
  pruefe('gilt der Disc-Tag, steht der Verlag dabei', welt.titles.get(kennung(1))?.deErstausgabe, { von: DISC, publisher: 'KSM Anime', synchro: true })
  const viewster = FAELLE.flatMap((f, i) => (f.verlage ? [welt.titles.get(kennung(i))?.deErstausgabe] : []))
  pruefe('Viewster steht nie als Disc-Verlag', viewster, [{ von: DISC, publisher: 'KSM Anime', synchro: true }, { publisher: 'KSM Anime', synchro: true }, undefined])
  /* Yaiba: Samurai Legend (25.12.2026): Joyn lief ab 05.11., die Disc kam am 04.12. Ohne Disc-Tag fand der spätere Schritt nichts, „spätestens seit“ ging verloren. */
  const { entfalleneDiscTage, setzeSpaetestensSeit } = await import('./bau/erstausgabe-spaetestens.ts')
  const adn = FAELLE.findIndex((f) => f.name.startsWith('eigener deutscher Termin vor der Disc'))
  const mitBeleg = (checkedAt: string) => {
    const t = { ...welt.titles.get(kennung(adn))! }
    setzeSpaetestensSeit([t] as never, [{ anilistId: kennung(adn), platform: 'crunchyroll', dub: true, checkedAt }])
    return t.deErstausgabe
  }
  pruefe('gestrichener Disc-Tag, Beleg davor: „spätestens seit“ dem Beleg', mitBeleg('2023-02-15'), { von: '2023-02-15', spaetestens: true, quelle: 'beleg', synchro: true })
  pruefe('gestrichener Disc-Tag, Beleg erst danach: kein Tag', mitBeleg('2024-03-02'), { synchro: true })
  uebernehmeAnisearchErstausgabe({ releases: [], titles: new Map() } as never)
  pruefe('jede Übernahme beginnt ohne gestrichene Tage', entfalleneDiscTage.size, 0)
  const { eigenerTerminVerdraengt } = await import('./lib/anisearch-termine.ts')
  const jahr = (zeitraum: string | undefined, publisher: string | undefined = 'LEONINE Anime') => eigenerTerminVerdraengt('2026-12-22', { zeitraum, publisher, zitat: '' })
  pruefe('nur das Jahr 1986, Termin 2026 (Nausicaä): die Angabe bleibt', jahr('1986'), false)
  pruefe('das Vorjahr bleibt', jahr('2025'), false)
  pruefe('dasselbe Jahr: der eigene Termin gewinnt', jahr('2026'), true)
  pruefe('Jahre von bis, beide vorher (Evangelion, „1998 - 2000“): die Angabe bleibt', jahr('1998 - 2000'), false)
  pruefe('Jahre bis ins Jahr des Termins: der eigene Termin gewinnt', jahr('2025 - 2026'), true)
  pruefe('Monatsangabe (Log Horizon 2, Viewsters Simulcast): der eigene Termin gewinnt', [jahr('11.2014 - 08.04.2015', 'Viewster AG'), jahr('11.2014'), jahr('2014 - 03.2015')], [true, true, true])
  pruefe('nur das Jahr, Verlag ist ein Streamingdienst: der eigene Termin gewinnt', jahr('1986', 'Crunchyroll'), true)
  pruefe('weder Tag noch Jahr: der eigene Termin gewinnt', [jahr(undefined), jahr('unbekannt')], [true, true])
  const { ersteAusstrahlung } = await import('./lib/frueher-deutsch.ts')
  pruefe('ersteAusstrahlung: früheste vor späterer, ohne Liste keine', [ersteAusstrahlung({ folgen: [{ ead: '2020-02-01' }, {}, { ead: '2020-01-01' }] }), ersteAusstrahlung(undefined)], ['2020-01-01', undefined])
  pruefe('der Wikipedia-Tag nennt seine Quelle', welt.titles.get(kennung(FAELLE.findIndex((f) => f.wiki)))?.deErstausgabe, { von: '2024-02-14', quelle: 'wikipedia', synchro: true })

  console.log('\nDie Synchro-Phase reicht Crunchyrolls Folgentage durch')
  const { pruefeSynchroJePlattform } = await import('./bau/09-synchro.ts')
  const phase = baueWelt()
  const ergebnis = pruefeSynchroJePlattform({
    ...phase,
    crBySeriesId: new Map(),
    tmdbMehrdeutig: new Set(),
    tmdbTitles: {},
    tvJeTmdb: new Set(),
    toteAdressen: new Set(),
    anisearch: {},
    verweiseEntfernt: [],
    katalogEintraege: [],
    adnKatalog: { scrapedAt: '', shows: [] },
    adnVerweiseErgaenzt: 0,
    vorherTitles: [],
    schreibWurzel: wurzel,
  } as never)
  /* Der eigene Block steht hier zwischen zwei anderen, die Terminableitung verwirft die Serie („Blöcke und Titel verschieden viele“). */
  pruefe('die Phase gibt Belege, Linkprüfung und Tonspuren weiter', [ergebnis.motnBelege, ergebnis.motnTon instanceof Set, ergebnis.checksJePlattform instanceof Map, typeof ergebnis.lautPruefungTot], [0, true, true, 'function'])
  const mitte = FAELLE.findIndex((f) => f.name.startsWith('der eigene Block neben'))
  pruefe('verworfene Serie: kein Disc-Tag', phase.titles.get(kennung(mitte))?.deErstausgabe?.von, undefined)
  pruefe('ohne Folgentage: der Disc-Tag', phase.titles.get(kennung(1))?.deErstausgabe?.von, DISC)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nFrüher deutsch als die Disc: ${verletzt} Fälle rot` : '\nFrüher deutsch als die Disc: alle Fälle grün')
if (verletzt) process.exit(1)
