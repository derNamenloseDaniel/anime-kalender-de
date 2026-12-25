/**
 * Zusicherung (25.12.2026, Lauf 51721021348, Titel 213131 / Zeile 10021731): Führt aniSearch einen Titel als vertont, dessen japanischer Start noch aussteht,
 * liegt er genau einmal hinter dem Toggle, und keine der drei Prüfungen darüber bricht ab: DD-06 (`synchroHinterToggle`), Bestandswache (`widerspruechlich`),
 * Riegel (`anisearchUmgezogenInBestand`). Das gilt vor und nach dem nächsten AniList-Abruf und an jedem Tag bis zum Start, auch wenn die Quelle nur Monat oder
 * Jahr kennt. Echter Weg: `baueTitel`, `verschiebeHinterToggle`, `schreibeOhneSynchro` gegen eine Kulisse unter `AK_ROOT`, Kennungen ab 900000, feste Uhr.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const BASIS = 10_000_000
const wurzel = mkdtempSync(join(tmpdir(), 'ak-vor-start-'))
/* Ohne „data/“-Literal: `check-workflows` hielte sie für Schreibziele der Pipeline. */
const schreibe = (name: string, inhalt: unknown) => {
  const ziel = join(wurzel, 'data', name)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
/** Titel mit aniSearch-Seite (Titel + 100): Marke, Start laut AniList-Katalog und laut aniSearch. */
const TRAEGER = [
  { id: 900001, marke: 'd', start: '2027-04', status: 'NOT_YET_RELEASED', von: '2027-00-00' }, // der Anlassfall
  { id: 900002, marke: 'c', start: '2027-02-04', status: 'NOT_YET_RELEASED', von: '2027-02-00' }, // wie The One Piece: AniList kennt den Tag, aniSearch den Monat
  { id: 900003, marke: 'd', start: '2026-11-06', status: 'FINISHED', von: '2026-11-06' }, // schon gestartet
  { id: 900004, marke: '-', start: '2027-04', status: 'NOT_YET_RELEASED', von: '2027-00-00' }, // ohne Deutsch
  { id: 900005, marke: 'd', start: '2027-04', status: 'RELEASING', von: '2027-04-02' }, // läuft laut AniList, dort fehlt nur der Tag
  { id: 900006, marke: 'd', start: '2027-02-10', status: 'NOT_YET_RELEASED', von: '2027-02-03' }, // aniSearch nennt einen früheren Tag als AniList
]
/** Seiten ohne AniList-Titel: Sie bekommen eine eigene Zeile (`BASIS` + Seite). */
const ZEILEN = [
  { seite: 900201, marke: 'd', von: '2027-00-00' },
  { seite: 900202, marke: 'c', von: '2027-02-00' },
  { seite: 900203, marke: 'd', von: '2027-03-05' },
  { seite: 900204, marke: 'd', von: '2026-11-06' },
  { seite: 900205, marke: 'p', von: '2027-04-00' },
]
const seiteVon = (id: number) => id + 100
const seiten = [...TRAEGER.map((t) => ({ seite: seiteVon(t.id), marke: t.marke, von: t.von })), ...ZEILEN]
schreibe('anisearch.json', Object.fromEntries(TRAEGER.map(({ id }) => [id, { anisearchId: seiteVon(id) }])))
schreibe('anisearch-dubs.json', Object.fromEntries(TRAEGER.map(({ id, marke }) => [id, marke])))
schreibe('anisearch-dub-ids.json', Object.fromEntries(seiten.filter((s) => s.marke !== '-').map((s) => [s.seite, s.marke])))
schreibe('anisearch-eintraege.json', Object.fromEntries(seiten.map((s) => [s.seite, { t: `Seite ${s.seite}`, ty: 'TV-Serie', y: Number(s.von.slice(0, 4)), f: 12, von: s.von, dub: s.marke }])))
schreibe('cache/anilist-katalog.json', { eintraege: TRAEGER.map(({ id, start, status }) => ({ id, mal: id - 100_000, t: [`Titel ${id}`, null, null], format: 'TV', jahr: Number(start.slice(0, 4)), folgen: null, start, status, genres: [], score: null, cover: null, rel: [] })) })
schreibe('ankuendigungen.yaml', 'eintraege: []\n')
for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'synchro-von-hand.yaml', 'ohne-synchro-von-hand.yaml']) schreibe(leer, '[]\n')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const { baueTitel } = await import('./bau/02-titel.ts')
const { verschiebeHinterToggle } = await import('./bau/hinter-toggle.ts')
const { schreibeOhneSynchro } = await import('./bau/nebendateien.ts')
const { anisearchUmgezogenInBestand } = await import('./bau/anisearch-titel.ts')
const { synchroHinterToggle } = await import('./lib/invarianten-auslieferung.ts')
const { widerspruechlich } = await import('./lib/synchro-widerspruch.ts')
const { dubIdsNachAnisearch, dubsNachTitel } = await import('./lib/anisearch-marke.ts')

/** Der AniList-Eintrag, wie ihn der nächste Abruf in den Cache legt. */
const medium = ({ id, start }: { id: number; start: string }) => {
  const [year, month, day] = start.split('-').map(Number)
  return { id, idMal: id - 100_000, episodes: null, title: { romaji: `Titel ${id}` }, isAdult: false, startDate: { year, month: month ?? null, day: day ?? null } } as never
}
type Lage = { haupt: number[]; hinten: Map<number, Title>; dd06: number[]; wache: number[]; riegel: string }

/** Baut die Titel am Tag `heute`; `abgerufen`: mit den AniList-Einträgen aller Vertonten im Cache, also nach dem nächsten Abruf. */
function lage(heute: string, abgerufen: boolean): Lage {
  const uhrZurueck = festeUhr(`${heute}T09:00:00Z`)
  const echt = { log: console.log, warn: console.warn }
  console.log = console.warn = () => {}
  try {
    const { titles, jpStart } = baueTitel({ byMal: {}, confidenceRaw: {}, byAniId: abgerufen ? Object.fromEntries(TRAEGER.filter((t) => t.marke !== '-').map((t) => [t.id, medium(t)])) : {} })
    const verschoben = verschiebeHinterToggle({ titles, releases: [], jpStart, mitStimmen: new Set(), heuteIso: heute })
    schreibeOhneSynchro(new Map([...titles.keys()].map((id) => [id, id])), verschoben)
    const ohneSynchro = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'ohne-synchro.json'), 'utf8')) as Title[]
    const marken = { dubsAnilist: dubsNachTitel(), dubIds: dubIdsNachAnisearch(), handbelegteIds: new Set<number>(), handKeine: new Set<number>(), heute }
    let riegel = 'durch'
    try {
      anisearchUmgezogenInBestand(new Set(titles.keys()), new Set(verschoben.map((t) => t.id)))
    } catch (e) {
      riegel = (e as Error).message
    }
    return {
      haupt: [...titles.keys()].sort((a, b) => a - b),
      hinten: new Map(ohneSynchro.map((t) => [t.id, t])),
      dd06: synchroHinterToggle({ titles: [...titles.values()], ohneSynchro }, marken).map((t) => t.titel.id),
      wache: widerspruechlich(ohneSynchro, { nachAnisearch: marken.dubIds, nachTitel: marken.dubsAnilist, handJa: new Set(), heute }).map((t) => t.titel.id),
      riegel,
    }
  } finally {
    uhrZurueck()
    Object.assign(console, echt)
  }
}
const [Z1, Z2, Z3, Z4, Z5] = ZEILEN.map((z) => BASIS + z.seite) as [number, number, number, number, number]
const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

try {
  for (const abgerufen of [false, true]) {
    const wann = abgerufen ? 'nach dem nächsten Abruf' : 'vor dem nächsten Abruf'
    console.log(`\nTag des Funds, ${wann}:`)
    const fund = lage('2026-12-25', abgerufen)
    pruefe('im Hauptbestand stehen nur die schon gestarteten', gleich(fund.haupt, [900003, Z4]), fund.haupt)
    pruefe('die übrigen liegen je einmal hinter dem Toggle, keine Seite mit Träger hat eine zweite Zeile', gleich([...fund.hinten.keys()].sort((a, b) => a - b), [900001, 900002, 900004, 900005, 900006, Z1, Z2, Z3, Z5]), [...fund.hinten.keys()])
    pruefe('die Titel tragen den Start so genau wie die Quelle', gleich([900001, 900002, Z1, Z2, Z3].map((id) => fund.hinten.get(id)?.jpStart), ['2027-04', '2027-02-04', '2027', '2027-02', '2027-03-05']), [...fund.hinten.values()].map((t) => [t.id, t.jpStart]))
    pruefe('eine geplante Synchro (p) ohne Träger bleibt, wie sie war', fund.hinten.has(Z5) && fund.hinten.get(Z5)?.jpStart === undefined, fund.hinten.get(Z5))

    console.log(`\nJeder Tag bis zum Start, ${wann}:`)
    for (const [heute, haupt] of [
      ['2026-12-25', [900003, Z4]],
      ['2027-01-01', [900003, Z4]],
      ['2027-02-03', [900003, Z4]],
      ['2027-02-04', [900002, 900003, Z4]],
      ['2027-02-09', [900002, 900003, Z4]],
      ['2027-02-28', [900002, 900003, 900006, Z4]],
      ['2027-03-05', [900002, 900003, 900006, Z2, Z3, Z4]],
    ] as [string, number[]][]) {
      const l = lage(heute, abgerufen)
      pruefe(`${heute}: Hauptbestand ${haupt.join(', ')}`, gleich(l.haupt, haupt), l.haupt)
      pruefe(`${heute}: DD-06, Bestandswache und Riegel ohne Befund`, l.dd06.length === 0 && l.wache.length === 0 && l.riegel === 'durch', [l.dd06, l.wache, l.riegel])
    }

    console.log(`\nIm Monat des Starts, ${wann}:`)
    const april = lage('2027-04-10', abgerufen)
    pruefe('ohne bekannten Tag bleibt 900001 hinter dem Toggle, ohne Befund', april.hinten.has(900001) && !april.dd06.includes(900001) && !april.wache.includes(900001), [april.dd06, april.wache])
    pruefe('läuft der Titel laut AniList schon, melden ihn alle drei weiter, und nur ihn', gleich([april.dd06, april.wache], [[900005], [900005]]) && april.riegel.endsWith(`keinen Grund: ${seiteVon(900005)}`), [april.dd06, april.wache, april.riegel])
    const mai = lage('2027-05-01', abgerufen)
    pruefe('nach dem Monat stehen beide im Hauptbestand', gleich(mai.haupt, [900001, 900002, 900003, 900005, 900006, Z2, Z3, Z4, Z5]) && mai.riegel === 'durch', [mai.haupt, mai.riegel])
  }
  console.log('\nGeplante Synchro am Riegel:')
  const warnt = (angekuendigt: number[]) => {
    const zeilen: string[] = []
    const uhrZurueck = festeUhr('2027-05-01T09:00:00Z')
    const echt = console.warn
    console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
    try {
      anisearchUmgezogenInBestand(new Set([900001, 900002, 900003, 900005, 900006, Z1, Z2, Z3, Z4]), new Set(), new Set(angekuendigt))
    } finally {
      console.warn = echt
      uhrZurueck()
    }
    return zeilen.filter((z) => z.includes('geplantem Deutsch') && z.includes('900205')).length
  }
  pruefe('fehlt die Seite 900205 nach dem Start im Hauptbestand, warnt der Riegel einmal; mit Ankündigung nicht', warnt([]) === 1 && warnt([Z5]) === 0, [warnt([]), warnt([Z5])])
  console.log('\nNur das Jahr bekannt:')
  pruefe('am vorletzten Tag des Jahres noch hinter dem Toggle, am letzten im Hauptbestand', !lage('2027-12-30', true).haupt.includes(Z1) && lage('2027-12-31', true).haupt.includes(Z1))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nVERSTÖSSE: 0')
process.exit(verletzt ? 1 : 0)
