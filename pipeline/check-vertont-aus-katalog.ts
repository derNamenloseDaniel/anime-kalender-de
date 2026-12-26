/**
 * Zusicherung (24.12.2026, Lauf 51505192322, Titel 202282): Führt aniSearch einen Titel seit heute als vertont, kommt er aus dem Katalog in den Bestand, auch wenn
 * `data:fetch` seinen AniList-Eintrag noch nicht geholt hat; DD-06 (`synchroHinterToggle`) findet dann nichts mehr. Echter Weg: `baueTitel`, danach
 * `verschiebeHinterToggle`, gegen eine Kulisse unter `AK_ROOT` mit erfundenen Kennungen ab 900000 und festem Heute.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const HEUTE = '2026-12-24'
const BASIS = 10_000_000
const wurzel = mkdtempSync(join(tmpdir(), 'ak-vertont-'))
/* Ohne „data/“-Literal: `check-workflows` hielte sie für Schreibziele der Pipeline. */
const schreibe = (name: string, inhalt: unknown) => {
  const ziel = join(wurzel, 'data', name)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
/** Titel, aniSearch-Seite (Titel + 100), Marke und japanischer Start laut Katalog. */
const FAELLE: { id: number; marke: string; start?: string }[] = [
  { id: 900001, marke: '-', start: '2026-12-23' }, // nicht genannt
  { id: 900002, marke: 'd', start: '2026-12-23' }, // der Anlassfall: Start gestern
  { id: 900003, marke: 'd', start: '2026-12-24' }, // Start heute
  { id: 900004, marke: 'd', start: '2026-12-25' }, // Start morgen
  { id: 900005, marke: 'c', start: '2024-04' }, // abgebrochen, nur der Monat bekannt
  { id: 900006, marke: 'p', start: '2026-12-23' }, // geplant
  { id: 900007, marke: 'd', start: '2026-12-23' }, // die Seite steht in der Eintragsdatei: Der Träger kommt, die Seite bekommt keine eigene Zeile
  { id: 900008, marke: 'd', start: '2026-12-23' }, // schon über AniList abgerufen
  { id: 900009, marke: 'd', start: '2026-12-23' }, // ab 18 im Abruf: kommt seit F194 über den Abruf selbst, nicht aus dem Katalog
  { id: 900010, marke: 'd' }, // Katalog ohne Start
  { id: 900011, marke: 'd', start: '2026-12-23' }, // Handurteil „keine Synchro“
  { id: 900013, marke: 'd', start: '2026-12-23' }, // die Seite steht noch auf „geplant“, holeTraegerGeplanterSynchro holt ihn vorher
]
const seiteVon = (id: number) => id + 100
const katalogEintrag = ({ id, start }: { id: number; start?: string }) => ({ id, mal: id - 100_000, t: [`Probe ${id}`, null, null], format: 'TV', jahr: 2026, folgen: 8, start: start ?? null, genres: ['Drama'], score: null, cover: null, rel: [] })
schreibe('anisearch.json', Object.fromEntries(FAELLE.map(({ id }) => [id, { anisearchId: seiteVon(id) }])))
schreibe('anisearch-dubs.json', { ...Object.fromEntries(FAELLE.map(({ id, marke }) => [id, marke])), 900012: 'd' }) // 900012 kennt der Katalog nicht
schreibe('anisearch-dub-ids.json', Object.fromEntries(FAELLE.filter((f) => f.marke !== '-').map(({ id, marke }) => [seiteVon(id), marke])))
schreibe('anisearch-eintraege.json', { [seiteVon(900007)]: { t: 'Probe 900007', ty: 'TV-Serie', y: 2026, f: 8, von: '2026-12-23', dub: 'd' }, [seiteVon(900013)]: { t: 'Probe 900013', ty: 'TV-Serie', y: 2026, f: 8, von: '2026-12-23', dub: 'p' } })
schreibe('cache/anilist-katalog.json', { eintraege: FAELLE.map(katalogEintrag) })
schreibe('ohne-synchro-von-hand.yaml', '- anilistId: 900011\n  sources:\n    - https://example.org/probe\n')
schreibe('ankuendigungen.yaml', 'eintraege: []\n')
for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'synchro-von-hand.yaml']) schreibe(leer, '[]\n')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
/** Fängt die Protokollzeilen eines Aufrufs ab. */
function mitProtokoll<T>(lauf: () => T): { ergebnis: T; zeilen: string[] } {
  const original = console.log
  const zeilen: string[] = []
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { ergebnis: lauf(), zeilen }
  } finally {
    console.log = original
  }
}

try {
  const { baueTitel } = await import('./bau/02-titel.ts')
  const { verschiebeHinterToggle } = await import('./bau/hinter-toggle.ts')
  const { synchroHinterToggle } = await import('./lib/invarianten-auslieferung.ts')
  const { dubIdsNachAnisearch, dubsNachTitel } = await import('./lib/anisearch-marke.ts')
  const medium = (id: number, isAdult: boolean) => ({ id, idMal: id - 100_000, episodes: 1, title: {}, isAdult, startDate: { year: 2026, month: 12, day: 23 } }) as never
  const { ergebnis, zeilen } = mitProtokoll(() => baueTitel({ byMal: { 800009: medium(900009, true), 899999: null as never }, confidenceRaw: {}, byAniId: { 900008: medium(900008, false) } }))
  const { titles, jpStart, jpStartAnzeige } = ergebnis
  const geholt = [900002, 900003, 900004, 900005, 900007, 900010, 900011]

  console.log('\nAufnahme aus dem Katalog:')
  const imBestand = [...titles.keys()].filter((id) => id < BASIS).sort()
  pruefe('genau die vertonten ohne Abruf kommen dazu (900008 und 900009 stammen aus dem Abruf, 900013 vom geplanten Träger)', JSON.stringify(imBestand) === JSON.stringify([...geholt.slice(0, 5), 900008, 900009, 900010, 900011, 900013]), imBestand)
  const t = titles.get(900002)
  pruefe('der Titel trägt MAL-Kennung, Vertrauen normal und den Starttag', t?.malId === 800002 && t.dubConfidence === 'normal' && jpStart.get(900002) === '2026-12-23' && jpStartAnzeige.get(900002) === '2026-12-23', t)
  pruefe('kein Weg und keine Erstausgabe ohne Quelle', t?.streams.length === 0 && t.deErstausgabe === undefined, t)
  pruefe('der genaue Starttag steht am Titel, ein bloßer Monat nicht', t?.jpStartTag === '2026-12-23' && titles.get(900005)?.jpStartTag === undefined, [t?.jpStartTag, titles.get(900005)?.jpStartTag])
  pruefe('ein bloßer Monat zählt im Bau bis zum letzten Tag, die Anzeige bleibt beim Monat', jpStart.get(900005) === '2024-04-31' && jpStartAnzeige.get(900005) === '2024-04', [jpStart.get(900005), jpStartAnzeige.get(900005)])
  pruefe('ohne Start im Katalog bleibt der Start unbekannt', !jpStart.has(900010) && !jpStartAnzeige.has(900010))
  pruefe('die Seite mit Eintrag bekommt keine eigene Zeile, ihr Träger steht im Bestand', !titles.has(BASIS + seiteVon(900007)) && titles.has(900007))
  pruefe('der abgerufene Titel bleibt unüberschrieben (eine Folge, nicht acht)', titles.get(900008)?.episodes === 1, titles.get(900008)?.episodes)
  const zeile = zeilen.find((z) => z.includes('Vertont laut aniSearch'))
  pruefe('das Protokoll nennt Zahl und Kennungen', zeile?.includes(`7 Titel aus dem Katalog geholt (${geholt.join(', ')})`) === true, zeile)

  console.log('\nNach dem Verschieben hinter den Toggle:')
  const { ergebnis: verschoben } = mitProtokoll(() => verschiebeHinterToggle({ titles, releases: [], jpStart, mitStimmen: new Set(), heuteIso: HEUTE }))
  pruefe('Start gestern, heute und unbekannt sowie die Teilsynchro bleiben im Hauptbestand', [900002, 900003, 900005, 900007, 900010, 900013].every((id) => titles.has(id)), [...titles.keys()])
  pruefe('Start morgen und Handurteil „keine Synchro“ gehen zurück', JSON.stringify(verschoben.map((v) => v.id).sort()) === '[900004,900011]', verschoben.map((v) => v.id))
  const ohneSynchro = FAELLE.filter((f) => !titles.has(f.id) && f.id !== 900009).map((f) => ({ id: f.id, titleRomaji: `Probe ${f.id}`, anisearchId: seiteVon(f.id), jpStart: f.start }) as unknown as Title)
  const dd06 = synchroHinterToggle({ titles: [...titles.values()], ohneSynchro }, { dubsAnilist: dubsNachTitel(), dubIds: dubIdsNachAnisearch(), handbelegteIds: new Set(), handKeine: new Set([900011]), heute: HEUTE })
  pruefe('DD-06 findet keinen vertonten Titel hinter dem Toggle', dd06.length === 0, dd06.map((d) => d.titel.id))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nVERSTÖSSE: 0')
process.exit(verletzt ? 1 : 0)
