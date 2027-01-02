/**
 * Zusicherung (24.12.2026, Anlass PR 7850): Jede dieser Bestandsprüfungen nennt den fehlerhaften Titel in der Form, die die Quarantäne liest
 * (`QUARANTAENE {…}`, `tools/quarantaene.mjs`), und nur ihn. Ohne die Kennung hält ein einziger Titel den ganzen Tagesfund auf: Bei 7850 lagen
 * 135 neue Aussagen und der Lesestand wegen eines Cartoons.
 *
 * Jede Prüfung läuft als eigener Prozess gegen eine Kulisse (`AK_ROOT`, Wegwerf-Ordner) mit guten Titeln und fehlerhaften dazwischen; verlangt sind Exit 1
 * und genau die Kennungen der fehlerhaften, je mit Namen der Prüfung und lesbarem Grund (beides steht im Text des Sammel-PR). Dass jede neue Prüfung überhaupt eine Marke druckt, verlangt `tools/bestand-marken.test.mjs` am Syntaxbaum.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { liesMarken } from './quarantaene.mjs'
import { SERIE_VON_HAND } from '../pipeline/lib/cartoon-aufnahme.ts'

/** Ein Cartoon, der laut Handliste in einem anderen aufgegangen ist und nicht mehr ausgeliefert werden darf. */
const DOPPELT = Number(Object.keys(SERIE_VON_HAND)[0])

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TSX = pathToFileURL(createRequire(join(WURZEL, 'package.json')).resolve('tsx')).href
/* Mittwoch in der Herbstsaison 2026: Die Prüfung der Saisonliste rechnet mit „heute“. */
const JETZT = '2026-11-18T12:00:00Z'
const UHR = `data:text/javascript,${encodeURIComponent(`import { festeUhr } from ${JSON.stringify(pathToFileURL(join(WURZEL, 'tools/feste-uhr.ts')).href)}; festeUhr('${JETZT}')`)}`

/** `args`: Pfade im Kulissen-Ordner für eine Prüfung, die ihre Eingaben als Argumente nimmt. */
type Fall = { pruefung: string; dateien: Record<string, unknown>; marken: number[]; args?: string[] }
/* Handdateien, die beim Laden der Bau-Module gelesen werden; in jeder Kulisse leer. */
const LEER = { 'data/kino-ankuendigungen.yaml': [], 'data/ankuendigungen.yaml': [], 'data/curated/leer.yaml': [] }

const BASIS = 10_000_000
const D = 'public/data/'
const titel = (id: number, rest: object = {}) => ({ id, slug: `t${id}`, titleRomaji: `Werk ${id}`, streams: [], ...rest })
const weg = (platform: string, rest: object = {}) => ({ platform, url: `https://${platform}.example/serie`, ...rest })
const deutsch = (from: number, to: number) => ({ from, to, dub: true })
const release = (titleId: number, slug: string, rest: object = {}) => ({ slug, titleId, name: `Werk ${titleId}`, platform: 'netflix', sources: ['https://quelle.example/1'], schedule: { firstEpisodeDate: '2026-11-04' }, ...rest })
const staffeln = [{ nr: 1, folgen: 11 }, { nr: 2, folgen: 10 }]
const TEIL = weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, dub: true, dubRanges: [deutsch(1, 11)] })
const TEIL_2 = { ...weg('disneyplus'), url: 'https://disneyplus.example/teil-2' }
const JUSTWATCH = { dubQuelle: 'justwatch', dubStand: '2026-12-01', dubHintOnly: true }

/* „Im Angebot seit“: je Zusicherung ein eigener Titel, dazwischen einer ohne Fehler. */
const angebot = (titleId: number, rest: object = {}) => release(titleId, `motn-${titleId}-netflix`, { dateMeaning: 'available-from', ...rest })
const angebotTermin = (titleId: number, rest: object = {}) => ({ id: `e${titleId}`, releaseSlug: `motn-${titleId}-netflix`, titleId, date: '2026-11-04', imAngebot: true, ...rest })
const ANGEBOT: Fall = {
  pruefung: 'pipeline/check-angebot-bestand.ts',
  dateien: {
    [`${D}releases.json`]: [
      angebot(900001),
      angebot(900002),
      angebot(900003, { sprache: 'omu' }),
      angebot(900004),
      angebot(900005),
      angebot(900006),
      angebot(900007, { schedule: { firstEpisodeDate: '2026-11-05' } }),
      angebot(900008),
      release(900008, 'disc-900008', { schedule: { firstEpisodeDate: '2026-10-01' } }),
      angebot(900009),
      angebot(900010, { sources: [] }),
      angebot(900011, { schedule: { firstEpisodeDate: '2025-11-04' } }),
      angebot(900012),
    ],
    [`${D}events.json`]: [
      angebotTermin(900001),
      angebotTermin(900003),
      angebotTermin(900004, { imAngebot: false }),
      angebotTermin(900005, { erstausgabe: true }),
      angebotTermin(900006, { imAngebot: false, erstausgabe: true }),
      ...[900007, 900009, 900010, 900011, 900012].map((id) => angebotTermin(id)),
      angebotTermin(900008, { imAngebot: false, erstausgabe: true }),
    ],
    [`${D}titles.json`]: [
      ...[900001, 900002, 900003, 900004, 900006, 900009, 900010, 900011, 900012].map((id) => titel(id)),
      titel(900005, { deErstausgabe: { von: '2026-11-04' } }),
      titel(900007, { deErstausgabe: { von: '2026-10-01', publisher: 'Netflix', synchro: true } }),
      titel(900008, { deErstausgabe: { von: '2026-11-04' } }),
    ],
    [`${D}titles-core.json`]: [900001, 900002, 900003, 900004, 900005, 900006, 900007, 900008, 900010, 900011, 900012].map((id) => titel(id)),
  },
  marken: [900002, 900003, 900004, 900005, 900006, 900007, 900008, 900009, 900010, 900011],
}

/* Der Sammelblock über den Bestand: je Zusicherung mit Titelbezug ein eigener Titel. */
const LOGIK: Fall = {
  pruefung: 'pipeline/check-logic-bestand.ts',
  dateien: {
    'data/tmdb-von-hand.yaml': [],
    'data/tmdb-titles.json': {},
    'data/tmdb-poster.json': {},
    [`${D}meta.json`]: {},
    'data/dub-confirmed.yaml': [],
    'data/anisearch-eintraege.json': { '900020': { mal: 77 }, '900021': { mal: 78 } },
    'data/kennungen.json': { titel: [] },
    'data/titel-de.yaml': [{ id: 900003, titleDe: 'Von Hand' }, { id: 900001, titleDe: 'Gut' }, { id: -900009, titleDe: 'Film von Hand' }, { id: -900010, titleDe: 'Guter Film' }],
    'data/ohne-synchro-von-hand.yaml': [{ anilistId: 900004, sources: ['https://quelle.example/1'] }, { anilistId: 900007, sources: ['https://quelle.example/1'] }],
    'data/curated/a.yaml': [{ slug: 'kuratiert-5', titleDe: 'Reihe – Staffel 2' }, { slug: 'kuratiert-1', titleDe: 'Reihe – Staffel 3' }],
    [`${D}folgen/index.json`]: [],
    [`${D}franchises.json`]: {},
    [`${D}titles-core.json`]: [],
    [`${D}releases.json`]: [release(900005, 'kuratiert-5', { name: 'Reihe' }), release(900001, 'kuratiert-1', { name: 'Reihe – Staffel 3' }), release(900006, 'ohne-titel')],
    [`${D}titles.json`]: [
      titel(900001, { titleDe: 'Gut', malId: 77 }),
      titel(900002, { titleDe: 'Reihe – Staffel 3' }),
      titel(900003, { titleDe: 'Aus der Datenbank' }),
      titel(900004),
      titel(900005),
      titel(900008, { ausgabenOhneDe: [weg('primevideo')] }),
      titel(BASIS + 900020),
      titel(BASIS + 900021),
    ],
    [`${D}ohne-synchro.json`]: [titel(900007, { ohneSynchro: true })],
    [`${D}animationsfilme.json`]: [titel(-900009, { titleDe: 'Aus der Datenbank' }), titel(-900010, { titleDe: 'Guter Film' })],
  },
  marken: [900002, 900003, 900004, 900005, 900006, 900008, BASIS + 900020, -900009],
}

/* Cartoons: negative Kennungen; der Bestandsbau stellt sie nicht zurück, der Sammel-PR hält ihren neuen Stand draußen (`tools/pr-quarantaene-probe.mjs`). */
const CARTOONS: Fall[] = [
  {
    pruefung: 'pipeline/check-cartoon-aufnahme-bestand.ts',
    dateien: {
      'data/cartoons.json': { '-900001': { anbieterDe: ['Netflix'] }, '-900002': { anbieterDe: [] }, '-900003': { anbieterDe: [], studios: ['Studio'] } },
      [`${D}cartoons.json`]: [titel(-900001), titel(-900002), titel(-900003)],
    },
    marken: [-900002],
  },
  {
    pruefung: 'pipeline/check-cartoon-staffeln-bestand.ts',
    dateien: {
      'data/cartoon-staffeln-pruefliste.json': [{ titleId: -900005 }],
      [`${D}cartoons.json`]: [
        titel(-900001, { staffeln, staffelnQuelle: 'tmdb', episodes: 21 }),
        titel(-900002, { staffeln: [staffeln[1], staffeln[0]], staffelnQuelle: 'tmdb', episodes: 21 }),
        titel(-900003, { staffeln, episodes: 21 }),
        titel(-900004, { staffeln, staffelnQuelle: 'justwatch', episodes: 25 }),
        titel(-900005, { staffeln, staffelnQuelle: 'justwatch', episodes: 25 }),
      ],
    },
    marken: [-900002, -900003, -900004],
  },
  {
    pruefung: 'pipeline/check-cartoon-wege-bestand.ts',
    dateien: {
      'data/cartoons.json': {},
      /* 3, 7 und 10 bis 13 sind belegt; 3 fehlt eine Staffel (Zählung nicht aus JustWatch), der Bereich von 7 reicht über die Staffel hinaus. */
      'data/dub-confirmed.yaml': [-900003, -900007, -900010, -900011, -900012, -900013].map((anilistId) => ({ anilistId, platform: 'disneyplus', url: 'https://disneyplus.example/serie', dub: true, checkedAt: '2026-11-01' })),
      'data/cartoon-staffeln-pruefliste.json': [{ titleId: -900002 }],
      [`${D}cartoons.json`]: [
        titel(-900001, { staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, ...JUSTWATCH }), weg('disneyplus', { teilBereich: { von: 12, bis: 21 } })] }),
        titel(-900002, { staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, ...JUSTWATCH }), weg('disneyplus', { teilBereich: { von: 12, bis: 21 } })] }),
        titel(-900003, { staffeln, streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, dub: true, dubRanges: [deutsch(1, 11)] })] }),
        titel(-900004, { staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 } }), weg('disneyplus', { teilBereich: { von: 12, bis: 21 } })] }),
        titel(-900005, { streams: [weg('netflix', { dub: true })] }),
        titel(-900006, { streams: [weg('netflix', { dubQuelle: 'justwatch', dubStand: 'gestern', dubHintOnly: true })] }),
        titel(-900007, { staffeln, streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, dub: true, dubRanges: [deutsch(1, 12)] }), weg('disneyplus', { teilBereich: { von: 12, bis: 21 } })] }),
        titel(-900008, { streams: [weg('netflix')] }),
        titel(-900009, { staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, ...JUSTWATCH })] }),
        /* Die Seite eines Teils: gut, wenn eine zweite Adresse desselben Anbieters andere Folgen nennt (10), sonst fehlt eine Staffel (11 bis 13). */
        titel(-900010, { staffeln, streams: [TEIL, { ...TEIL_2, dubRanges: [deutsch(12, 20)] }] }),
        titel(-900011, { staffeln, streams: [TEIL, TEIL_2] }),
        titel(-900012, { staffeln, streams: [TEIL, weg('netflix', { dubRanges: [deutsch(12, 20)] })] }),
        titel(-900013, { staffeln: [...staffeln, { nr: 3, folgen: 5 }], streams: [TEIL, { ...TEIL, teilBereich: { von: 12, bis: 21 }, dubRanges: [deutsch(12, 21)] }, { ...TEIL_2, dubRanges: [deutsch(22, 26)] }] }),
      ],
    },
    marken: [-900002, -900003, -900004, -900005, -900006, -900007, -900011, -900012, -900013],
  },
  {
    pruefung: 'pipeline/check-cartoon-wege-falten-bestand.ts',
    dateien: {
      [`${D}cartoons.json`]: [
        titel(-900001, { episodes: 21, staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 } })] }),
        titel(-900002, { episodes: 21, staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 1, bis: 11 }, zugang: 'unbekannte-art' })] }),
        titel(-900003, { episodes: 21, staffeln, staffelnQuelle: 'justwatch', streams: [weg('disneyplus', { teilBereich: { von: 12, bis: 21 } })] }),
      ],
    },
    marken: [-900002],
  },
  {
    pruefung: 'pipeline/check-cartoon-zwilling-bestand.ts',
    dateien: {
      'data/tmdb-titles.json': {},
      'data/cartoon-umzug.json': [[-900010, 900010]],
      'data/kennungen.json': { titel: [[1, 900010]] },
      'data/dub-confirmed.yaml': [],
      'data/cartoons.json': { '-900010': { id: -900010, tmdbId: 900010, titleEn: 'Umzug', episodes: 5, genres: [], anbieterDe: ['Netflix'] } },
      [`${D}cartoons.json`]: [
        titel(-900001, { titleEn: 'Einzelwerk', jpYear: 2020 }),
        titel(-900002, { titleEn: 'Zwillingswerk', jpYear: 2020, episodes: 12 }),
        titel(-900003, { titleEn: 'Mit Kennung', malId: 5 }),
        titel(-900004, { titleEn: 'Gleichnamig', jpYear: 1990 }),
        titel(DOPPELT, { titleEn: 'Zweitname' }),
      ],
      [`${D}titles.json`]: [
        titel(900002, { titleRomaji: 'Zwillingswerk', jpYear: 2020, episodes: 12 }),
        titel(900004, { titleRomaji: 'Gleichnamig', jpYear: 2020 }),
        titel(900010, { titleRomaji: 'Umgezogen' }),
        titel(900011, { streams: [weg('netflix', { herkunft: 'tmdb', dub: true })] }),
        titel(900012, { streams: [weg('netflix', { herkunft: 'tmdb' })] }),
        titel(900013, { streams: [weg('netflix', { herkunft: 'tmdb' }), weg('netflix')] }),
      ],
      [`${D}ohne-synchro.json`]: [],
    },
    marken: [DOPPELT, -900004, -900003, -900002, 900010, 900011, 900013],
  },
]

/* Bereiche geteilter Seiten: außerhalb der Folgenzahl (2) und zugleich auf der Prüfliste (3). */
const geteilt = (platform: string, liste: string, extra: Record<string, unknown> = {}): Fall => ({
  pruefung: `pipeline/check-${platform === 'crunchyroll' ? 'cr' : 'prime'}-teilseiten-bestand.ts`,
  dateien: {
    ...extra,
    [liste]: [{ titleId: 900003, titel: 'x', url: `https://${platform}.example/serie`, grund: ['g'] }],
    [`${D}titles.json`]: [900001, 900002, 900003].map((id) => titel(id, { episodes: 12, streams: [weg(platform, { sharedWith: 2, dubRanges: [deutsch(1, id === 900002 ? 13 : 12)] })] })),
  },
  marken: [900002, 900003],
})

const saisonTitel = (id: number, rest: object) => titel(id, { format: 'TV', jpYear: 2026, jpSeason: 'FALL', ...rest })
const mitTon = { streams: [weg('netflix', { dub: true, dubRanges: [deutsch(1, 3)] })] }
const ANGEKUENDIGT = { synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2099', quelle: 'https://example.invalid/a', stand: '2026-12-15' } }

/* Ein Weg und ein Termin auf fremdem Rechner; Aniverse hat keine eigene Seite und darf bei Amazon liegen. */
const AMAZON = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.0'
const FREMDER_RECHNER: Fall = {
  pruefung: 'pipeline/check-weg-fremder-rechner-bestand.ts',
  dateien: {
    [`${D}titles.json`]: [titel(900001, { streams: [weg('aniverse', { url: AMAZON })] }), titel(900002, { streams: [weg('crunchyroll', { url: AMAZON })] })],
    [`${D}cartoons.json`]: [titel(-900003, { streams: [weg('rtlplus', { url: AMAZON })] }), titel(-900004, { streams: [weg('rtlplus', { url: '' })] })],
    [`${D}animationsfilme.json`]: [titel(-900005, { streams: [weg('primevideo', { url: AMAZON, kanal: 'RTL+ Max' })] })],
    [`${D}ohne-synchro.json`]: [titel(900006)],
    [`${D}releases.json`]: [release(900007, 'r7', { platformUrl: 'https://www.netflix.com/title/1' }), release(900008, 'r8', { platformUrl: AMAZON })],
  },
  marken: [900002, -900003, 900008],
}

const ANIME: Fall[] = [
  FREMDER_RECHNER,
  {
    pruefung: 'pipeline/check-adn-film-bestand.ts',
    dateien: { [`${D}titles.json`]: [titel(900001, { format: 'MOVIE', titleEn: 'Alpha' }), titel(900002, { format: 'MOVIE', titleEn: 'Beta', titleNative: 'Beta Movie 2' }), titel(900003, { format: 'TV', titleEn: 'Gamma' })] },
    marken: [900002],
  },
  {
    /* Dieselbe Kennung (1), gleiche MAL hinter dem Schalter (2) oder mit der Zeile im Hauptbestand (3, dann weicht der Katalogtitel 900006); 4 ist allein. */
    pruefung: 'pipeline/check-anisearch-dubletten-bestand.ts',
    dateien: {
      'data/anisearch-eintraege.json': Object.fromEntries([1, 2, 3, 4].map((n) => [900000 + n, { mal: 900070 + n, ty: 'TV-Serie', dub: '-' }])),
      [`${D}titles.json`]: [titel(BASIS + 900003), titel(900005, { anisearchId: 900001 })],
      [`${D}ohne-synchro.json`]: [...[900001, 900002, 900004].map((n) => titel(BASIS + n)), titel(900006, { malId: 900073, format: 'TV' }), titel(900007, { malId: 900072, format: 'TV' })],
    },
    marken: [BASIS + 900001, BASIS + 900002, 900006],
  },
  {
    pruefung: 'pipeline/check-belegstaerke-bestand.ts',
    dateien: {
      'data/synchron-forum-treffer.yaml': [{ anilistId: 900001, liste: 'Liste 2020' }, { anilistId: 900002, liste: 'Liste 2020' }, { anilistId: 900003, liste: 'Liste 2020' }],
      [`${D}titles.json`]: [titel(900001, { jpYear: 2018 }), titel(900002, { jpYear: 2017 })],
      [`${D}ohne-synchro.json`]: [titel(900003, { jpYear: 2022 })],
    },
    marken: [900002],
  },
  geteilt('crunchyroll', 'data/cr-teilseiten-pruefliste.json', { 'data/crunchyroll-dub.json': { scrapedAt: '', serien: [] } }),
  geteilt('primevideo', 'data/prime-teilseiten-pruefliste.json'),
  {
    pruefung: 'pipeline/check-deutsche-folgenzahl-bestand.ts',
    dateien: {
      'data/erstausgabe-von-hand.yaml': [900001, 900002, 900003].map((id) => ({ anilistId: id, title: `T${id}`, deFolgen: { n: 5, name: 'q', url: 'u', zitat: 'z' } })),
      [`${D}titles.json`]: [titel(900001, { episodes: 12 }), titel(900002)],
    },
    marken: [900002],
  },
  {
    pruefung: 'pipeline/check-folgentitel-sprache-bestand.ts',
    dateien: {
      'data/anisearch-folgen.json': {},
      'data/kitsu-folgen.json': {},
      'data/tmdb-folgen.json': {},
      'data/rtlplus-folgen.json': {},
      'data/anisearch.json': {},
      [`${D}titles.json`]: [],
      [`${D}folgen/900001.json`]: { f: [[1, 'Ein Anfang']] },
      [`${D}folgen/900002.json`]: { f: [[1, 'Ohne Titel']] },
      [`${D}folgen/900003.json`]: { f: [[1, 'Das Ende']] },
    },
    marken: [900002],
  },
  {
    pruefung: 'pipeline/check-herkunftsland-bestand.ts',
    dateien: { [`${D}titles.json`]: [titel(900001, { land: 'KR' }), titel(900002, { land: 'JP' }), titel(900003), titel(BASIS + 900004, { land: 'CN' }), titel(900005, { land: 'CN' })] },
    marken: [900002, BASIS + 900004],
  },
  {
    pruefung: 'pipeline/check-ja-hat-weg-bestand.ts',
    dateien: {
      'data/dub-confirmed.yaml': [900001, 900002, -900003, -900004].map((id) => ({ anilistId: id, platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true, checkedAt: '2026-11-01' })),
      [`${D}titles.json`]: [titel(900001, { streams: [weg('netflix')] }), titel(900002)],
      [`${D}ohne-synchro.json`]: [titel(900005)],
      [`${D}cartoons.json`]: [titel(-900003), titel(-900004, { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] })],
    },
    marken: [900002, -900003],
  },
  {
    /* Zwei Namen an einer Cartoon-Kennung ergeben zwei Kacheln; Anime bündelt die Kennung. */
    pruefung: 'pipeline/check-kachel-buendel-bestand.ts',
    dateien: {
      [`${D}releases.json`]: [],
      [`${D}events.json`]: [[900001, 'Alpha'], [900001, 'Alpha 2'], [-900002, 'Beta'], [-900002, 'Beta 2'], [-900003, 'Gamma']].map(([titleId, name], i) => ({ id: `e${i}`, releaseSlug: `r${i}`, titleId, name, platform: 'netflix', releaseType: 'weekly', date: '2026-11-04' })),
    },
    marken: [-900002],
  },
  {
    pruefung: 'pipeline/check-katalog-release-bestand.ts',
    dateien: {
      'data/katalog-release-von-hand.yaml': ['r1', 'r2', 'r3', 'r4'].map((slug) => ({ slug, art: 'teil', url: 'https://quelle.example/1', zitat: 'x' })),
      [`${D}releases.json`]: [release(900001, 'r1'), release(900002, 'r2', { sources: [] }), release(900003, 'r3')],
    },
    marken: [900002],
  },
  {
    pruefung: 'pipeline/check-netflix-umleitung-bestand.ts',
    args: [`${D}titles.json`, 'data/anbieter-staffeln.json'],
    dateien: {
      'data/anbieter-staffeln.json': {},
      [`${D}titles.json`]: [['81171925', 900001], ['81301833', 900002], ['70216227', 900003]].map(([k, id]) => titel(id as number, { streams: [weg('netflix', { url: `https://www.netflix.com/title/${k}` })] })),
    },
    marken: [900002],
  },
  {
    pruefung: 'pipeline/check-reihen-namen-bestand.ts',
    dateien: {
      [`${D}titles.json`]: [titel(900001, { titleEn: 'Langname', franchiseId: 900001 }), titel(900002, { titleEn: 'Langname Zwei', franchiseId: 900001 }), titel(BASIS + 900003, { titleEn: 'Langname – Der Zug' }), titel(BASIS + 900004, { titleEn: 'Anderes Werk' })],
      [`${D}ohne-synchro.json`]: [],
    },
    marken: [BASIS + 900003],
  },
  {
    pruefung: 'pipeline/check-reihen-teilname-bestand.ts',
    dateien: {
      [`${D}franchises.json`]: { a: [900001, 900002, 900003].map((id) => ({ id, name: id === 900002 ? '86' : `Reihe ${id}`, format: 'TV' })) },
      [`${D}titles.json`]: [titel(900001, { titleDe: 'Reihe Eins', format: 'TV' }), titel(900002, { titleDe: '86', titleRomaji: '86', format: 'TV' })],
      [`${D}ohne-synchro.json`]: [titel(900003, { titleDe: 'Reihe Drei', format: 'TV' })],
    },
    marken: [900002],
  },
  {
    /* 900002 hat Ton, steht aber mangels Termin unter „Kommt noch“; 900003 ist erschienen, und der Kern kennt den belegten Ton nicht. */
    pruefung: 'pipeline/check-saison-deutsch-bestand.ts',
    dateien: {
      [`${D}titles-core.json`]: [saisonTitel(900001, mitTon), saisonTitel(900002, mitTon), saisonTitel(900003, {}), saisonTitel(900004, {})],
      [`${D}titles.json`]: [saisonTitel(900001, mitTon), saisonTitel(900002, mitTon), saisonTitel(900003, mitTon), saisonTitel(900004, {})],
      [`${D}releases.json`]: [release(900001, 'r1'), release(900003, 'r3')],
      [`${D}saison.json`]: { jp: {}, katalog: [] },
    },
    marken: [900002, 900003],
  },
  {
    /* Zu 900002 gilt die Meldung „Synchro angekündigt“, der Titel trägt die Ankündigung nicht; 900001 hat sie, 900003 weder noch. */
    pruefung: 'pipeline/check-saison-ankuendigung-bestand.ts',
    dateien: {
      [`${D}titles-core.json`]: [saisonTitel(900001, ANGEKUENDIGT), saisonTitel(900002, {}), saisonTitel(900003, {})],
      [`${D}titles.json`]: [saisonTitel(900001, ANGEKUENDIGT), saisonTitel(900002, {}), saisonTitel(900003, {})],
      [`${D}ohne-synchro.json`]: [],
      [`${D}releases.json`]: [],
      [`${D}franchises.json`]: {},
      [`${D}saison.json`]: { jp: {}, katalog: [] },
      [`${D}news.json`]: [900001, 900002].map((titelId) => ({ am: '2026-12-15', titelId, meldungen: [{ art: 'angekuendigt', omu: 'synchro-angekuendigt', zeitraum: '2099' }] })),
    },
    marken: [900002],
  },
  {
    pruefung: 'tools/sprache-netz-bestand-pruefen.mjs',
    dateien: {
      'data/dub-confirmed.yaml': [{ anilistId: 900001, platform: 'netflix' }],
      'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {}',
      'extension/offene-amazon-suche.js': 'globalThis.AK_PRIME_SUCHE = {}',
      'extension/offene-netflix.js': 'globalThis.AK_OFFENE_TITEL = {}',
      'extension/offene-disney.js': 'globalThis.AK_OFFENE_DISNEY = {}',
      [`${D}releases.json`]: [],
      [`${D}titles.json`]: [900001, 900002, 900003].map((id) => titel(id, { streams: [weg(id === 900003 ? 'crunchyroll' : 'netflix', { url: `https://www.netflix.com/title/${id}` })] })),
      [`${D}cartoons.json`]: [],
    },
    marken: [900002],
  },
]

const FAELLE = [ANGEBOT, LOGIK, ...CARTOONS, ...ANIME]

/** Name der Prüfung, wie ihn der Sammel-PR hinter dem Titel nennt. */
const nameVon = (pruefung: string): string => (pruefung.includes('check-logic-') ? 'logic-bestand' : /(?:check-|tools\/)(.+?)-bestand/.exec(pruefung)![1]!)

/** Fährt eine Prüfung in ihrer Kulisse; `null` bei grün, sonst der Unterschied als Text. */
function fahre({ pruefung, dateien, marken, args = [] }: Fall): Promise<string | null> {
  const wo = mkdtempSync(join(tmpdir(), 'bestand-nennt-titel-'))
  for (const [pfad, inhalt] of Object.entries({ ...LEER, ...dateien })) {
    mkdirSync(dirname(join(wo, pfad)), { recursive: true })
    /* JSON ist gültiges YAML. */
    writeFileSync(join(wo, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  const env = { ...process.env, AK_ROOT: wo, TSX_TSCONFIG_PATH: join(WURZEL, 'tsconfig.json') }
  const kind = spawn(process.execPath, ['--import', TSX, '--import', UHR, join(WURZEL, pruefung), ...args], { cwd: wo, env, timeout: 120_000, windowsHide: true })
  let aus = ''
  kind.stdout.on('data', (d) => (aus += d))
  kind.stderr.on('data', (d) => (aus += d))
  return new Promise((fertig) => {
    kind.on('close', (code) => {
      rmSync(wo, { recursive: true, force: true })
      const gelesen = liesMarken(aus)
      const ist = [...new Set(gelesen.map((m) => m.titleId))].sort((a, b) => a - b)
      const lesbar = gelesen.every((m) => m.pruefung === nameVon(pruefung) && m.grund.includes(' '))
      const soll = [...marken].sort((a, b) => a - b)
      fertig(code === 1 && lesbar && ist.join() === soll.join() ? null : `Exit ${code}, Name und Grund ${lesbar ? 'stimmen' : 'falsch'}, genannt [${ist.join(', ')}], erwartet [${soll.join(', ')}]\n${aus.slice(-2500)}`)
    })
  })
}

const ergebnisse: (string | null)[] = []
const offen = FAELLE.entries()
await Promise.all(
  Array.from({ length: Math.max(2, Math.min(6, availableParallelism())) }, async () => {
    for (const [i, fall] of offen) ergebnisse[i] = await fahre(fall)
  }),
)
FAELLE.forEach((f, i) => {
  if (ergebnisse[i] === null) console.log(`  ✓ ${f.pruefung} nennt genau ${f.marken.length} Titel`)
  else console.error(`  ✖ ${f.pruefung}: ${ergebnisse[i]}`)
})
const rot = ergebnisse.filter((e) => e !== null).length
if (rot) {
  console.error(`\n${rot} von ${FAELLE.length} Bestandsprüfungen nennen nicht genau die fehlerhaften Titel`)
  process.exit(1)
}
console.log(`\n${FAELLE.length} Bestandsprüfungen nennen je genau die fehlerhaften Titel`)
