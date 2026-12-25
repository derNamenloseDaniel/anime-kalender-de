/**
 * „Auf Deutsch seit“ kommt nicht aus einem späten Disc-Band (Issue 7875, 23.12.2026): Boruto steht bei aniSearch erst ab „Vol. 09“ (20.04.2023), und
 * dieser Tag galt als deutsche Erstausgabe. Fehlt der Liste der Beginn, entfällt der Tag, die Synchro bleibt belegt; ein anderer belegter Start gilt.
 * Läuft über die echte Übernahme (`uebernehmeAnisearchErstausgabe`, `ergaenzeErstausgabeAusWikiUndHand`) gegen einen Wegwerf-Ordner (`AK_ROOT`).
 * Aufruf: `npx tsx pipeline/check-erstausgabe-ohne-band-1.ts`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { discBeginn, discReihen, istReihenbeginn, vorgaengerReichtHeran } from './lib/disc-beginn.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'erstausgabe-ohne-band-1-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

type Disc = { edition: string; datum: string; kurz?: string }
type Fall = { name: string; discs: Disc[]; von: string | undefined; format?: string; deutsch?: string; verlage?: string[]; wiki?: string; wikiGilt?: boolean; teil?: boolean; publisher?: string; vor?: { discs?: Disc[]; japan?: string } }

const disc = (kurz: string, datum: string, reihe = 'Reihe'): Disc => ({ edition: `${reihe} - ${kurz}`, datum, kurz })
/** Simulcast: der deutsche Block nennt den japanischen Start und einen Streamingdienst, der hier keine Synchro führt. */
const FAELLE: Fall[] = [
  { name: 'Liste erst ab Vol. 09 (Boruto): kein „seit“', discs: [disc('Vol. 11', '2023-09-21'), disc('Vol. 09', '2023-04-20'), disc('Vol. 10', '2023-06-22')], von: undefined },
  { name: 'dieselbe Liste mit Vol. 01: dessen Tag', discs: [disc('Vol. 02', '2019-06-01'), disc('Vol. 01', '2019-04-01'), disc('Vol. 09', '2023-04-20')], von: '2019-04-01' },
  { name: 'Komplettbox statt Band 1: ihr Tag', discs: [disc('Komplettbox', '2020-02-01')], von: '2020-02-01' },
  { name: 'Gesamtausgabe neben Band 2: Regel greift nicht, frühester Tag', discs: [disc('Gesamtausgabe', '2021-02-01'), disc('Vol. 2/2', '2020-02-01')], von: '2020-02-01' },
  { name: 'Teil 2 mit eigener Zählung (Vol. 1/2): gültig', discs: [disc('Teil 2 - Vol. 2/2', '2022-05-01'), disc('Teil 2 - Vol. 1/2', '2022-03-01')], von: '2022-03-01' },
  { name: 'Teil 2 mit fortlaufender Zählung (Vol. 3/4): kein „seit“', discs: [disc('Vol. 4/4', '2021-12-02'), disc('Vol. 3/4', '2021-10-21')], von: undefined },
  { name: 'Film mit einer Disc: bleibt', format: 'MOVIE', discs: [{ edition: 'Der Film', datum: '2019-08-01' }], von: '2019-08-01' },
  { name: 'Ausgabe ohne Kurznamen, nur Bandnummer in der Bezeichnung: kein „seit“', discs: [{ edition: 'Reihe - Vol. 5', datum: '2019-08-01' }], von: undefined },
  { name: 'nur „2/2“ ohne Wort davor: kein „seit“', discs: [disc('2/2', '2021-10-21')], von: undefined },
  { name: '„1/2“ ohne Wort davor: gültig', discs: [disc('1/2', '2021-10-21')], von: '2021-10-21' },
  { name: 'Sammelpack „Box 1-5“ belegt keinen Beginn (Black Clover)', discs: [disc('Set: Box 1-5', '2026-06-05'), disc('Box 11/17', '2023-02-23')], von: undefined },
  { name: 'Band 1 ohne Tag belegt den Tag von Band 2 nicht', discs: [disc('Vol. 1/2', ''), disc('Vol. 2/2', '2021-10-21')], von: undefined },
  { name: 'Band 1 mit Tag, Band 2 ohne: der Tag von Band 1', discs: [disc('Vol. 1/2', '2021-10-21'), disc('Vol. 2/2', '')], von: '2021-10-21' },
  { name: 'ohne Disc-Verlag: Synchro bleibt, kein Verlag', verlage: ['Crunchyroll'], publisher: undefined, discs: [disc('Box 2/2', '2025-02-07')], von: undefined },
  { name: 'Disc-Verlag dicht am japanischen Start (kein Dienst genannt): kein „seit“', verlage: ['KSM Anime'], discs: [disc('Vol. 3/4', '2021-10-21')], von: undefined },
  { name: 'aniSearch nennt einen eigenen deutschen Start: der gilt', deutsch: '25.01.2019', verlage: ['KSM Anime'], discs: [disc('Box 7/7', '2019-05-01')], von: '2019-01-25' },
  { name: 'aniSearch nennt denselben Tag wie der späte Band: aniSearchs Angabe gilt', deutsch: '10.04.2017', verlage: ['KSM Anime'], discs: [disc('Vol. 3/4', '2017-04-10')], von: '2017-04-10' },
  { name: 'Wikipedia nennt die deutsche TV-Premiere: die gilt', discs: [disc('Vol. 09', '2023-04-20')], wiki: '2018-10-01', wikiGilt: true, publisher: undefined, von: '2018-10-01' },
  { name: 'dasselbe mit abgebrochener Synchro: die Marke „nur ein Teil“ bleibt', discs: [disc('Vol. 09', '2023-04-20')], wiki: '2018-10-01', wikiGilt: true, teil: true, publisher: undefined, von: '2018-10-01' },
  { name: 'belegter Band 1: eine spätere Wikipedia-Premiere überschreibt ihn nicht', discs: [disc('Vol. 01', '2018-04-01')], wiki: '2018-10-01', von: '2018-04-01' },
  { name: 'aniSearch nennt nur ein Jahr: Wikipedia überschreibt es nicht', deutsch: '2018', verlage: ['KSM Anime'], discs: [], wiki: '2018-10-01', von: undefined },
  /* Durchgezählte Bände (Auflage vom 23.12.2026): `vor` ist der Vorgänger, ohne `japan` lief er am 05.04.2016. */
  { name: 'Vorgänger führt Vol. 1–2, dieser ab Vol. 3 (Haikyu!! Cour 2): der Tag bleibt', discs: [disc('Vol. 4/4', '2021-12-02', 'A'), disc('Vol. 3/4', '2021-10-21', 'A')], vor: { discs: [disc('Vol. 1/4', '2021-04-15', 'A'), disc('Vol. 2/4', '2021-06-17', 'A')] }, von: '2021-10-21' },
  { name: 'Lücke vor dem ersten Band (Vorgänger nur Vol. 1): kein „seit“', discs: [disc('Vol. 3/4', '2021-10-21', 'B')], vor: { discs: [disc('Vol. 1/4', '2021-04-15', 'B')] }, von: undefined },
  { name: 'Lücke am Anfang (Vorgänger nur Vol. 2): kein „seit“', discs: [disc('Vol. 3/4', '2021-10-21', 'C')], vor: { discs: [disc('Vol. 2/4', '2021-06-17', 'C')] }, von: undefined },
  { name: 'Vorgänger ohne Disc-Liste: kein „seit“', discs: [disc('Vol. 3/4', '2021-10-21', 'D')], vor: {}, von: undefined },
  { name: 'Vorgänger führt den Band selbst (Zugabe auf Vol. 2/2): kein „seit“', discs: [disc('Vol. 2/2', '2026-08-28', 'E')], vor: { discs: [disc('Vol. 1/2', '2026-07-17', 'E'), disc('Vol. 2/2', '2026-08-28', 'E')] }, von: undefined },
  { name: 'die Bände davor gehören einem späteren Titel: kein „seit“', discs: [disc('Box 2/2', '2025-02-07', 'F')], vor: { discs: [disc('Box 1/2', '2024-12-06', 'F')], japan: '05.04.2018' }, von: undefined },
  { name: 'die Bände davor gehören einem Titel mit demselben Starttag: kein „seit“', discs: [disc('Box 2/2', '2025-02-07', 'K')], vor: { discs: [disc('Box 1/2', '2024-12-06', 'K')], japan: '05.04.2017' }, von: undefined },
  { name: 'Vorgänger ohne bekannten Japan-Start: kein „seit“', discs: [disc('Box 2/2', '2025-02-07', 'G')], vor: { discs: [disc('Box 1/2', '2024-12-06', 'G')], japan: '?' }, von: undefined },
  { name: 'Vorgänger mit anderer Bandzahl (1/3 gegen 2/2): kein „seit“', discs: [disc('Box 2/2', '2025-02-07', 'H')], vor: { discs: [disc('Box 1/3', '2024-12-06', 'H')] }, von: undefined },
  { name: 'Vorgänger mit anderem Reihennamen: kein „seit“', discs: [disc('Box 2/2', '2025-02-07', 'I')], vor: { discs: [disc('Box 1/2', '2024-12-06', 'I Extra')] }, von: undefined },
  { name: 'nur der spätere Band schließt an, der früheste nicht (Part 3/4 vor Box 2): kein „seit“', discs: [disc('Part 3/4', '2026-07-13', 'J'), disc('Box 2', '2027-12-31', 'J')], vor: { discs: [disc('Box 1', '2024-08-08', 'J')] }, von: undefined },
]
const kennung = (i: number): number => 900901 + i
const kennungVor = (i: number): number => 901901 + i
const verlageVon = (f: Fall): string[] => f.verlage ?? ['Crunchyroll', 'KSM Anime']

type Erstausgabe = { von?: string; publisher?: string; synchro?: boolean; teil?: boolean; quelle?: string }

function schreibeKulisse(): void {
  const je = <T>(wert: (f: Fall) => T | undefined, vor: (f: Fall) => T | undefined = () => undefined) =>
    JSON.stringify(Object.fromEntries(FAELLE.flatMap((f, i) => [[kennung(i), wert(f)], [kennungVor(i), vor(f)]].filter(([, w]) => w !== undefined))))
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch.json'), je((f) => ({ info: { languages: [
    { language: 'Japanisch', released: '05.04.2017' },
    { language: 'Deutsch', released: f.deutsch ?? '05.04.2017', publisher: verlageVon(f), dubbed: true },
  ] } }), (f) => (f.vor ? { info: { languages: [{ language: 'Japanisch', released: f.vor.japan ?? '05.04.2016' }] } } : undefined)))
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), je((f) => f.discs, (f) => f.vor?.discs))
  writeFileSync(join(wurzel, 'data', 'wikipedia-folgen.json'), `{"titel":${je((f) => (f.wiki ? { folgen: [{ ead: '2018-10-08' }, { ead: f.wiki }] } : undefined))}}`)
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  writeFileSync(join(wurzel, 'data', 'anisearch-dubs.json'), je((f) => (f.teil ? 'c' : 'd')))
}

pruefe('Regel direkt: Vol. 09 ist kein Beginn, Vol. 01 und eine Ausgabe ohne Nummer schon', !istReihenbeginn(disc('Vol. 09', '')) && istReihenbeginn(disc('Vol. 01', '')) && istReihenbeginn({ edition: 'Der Film' }))
pruefe('Regel direkt: leere Liste und Liste ohne Tag ergeben nichts', discBeginn([]) === undefined && discBeginn([disc('Vol. 01', '')]) === undefined)
const spaet = discBeginn([disc('Vol. 10', '2023-06-22'), disc('Vol. 09', '2023-04-20')])
pruefe('Regel direkt: frühester Tag, nicht als Beginn belegt', spaet?.tag === '2023-04-20' && spaet.belegt === false, spaet)
const reihen = discReihen({ 1: [disc('Vol. 1/3: Limited', ''), disc('Vol. 2/3', '')], 2: [disc('Vol. 3/3', '')] })
pruefe('Regel direkt: Vol. 3/3 schließt an Titel 1 an, ohne dessen Vorgängerschaft nicht', vorgaengerReichtHeran(disc('Vol. 3/3', ''), reihen, (t) => t === '1') && !vorgaengerReichtHeran(disc('Vol. 3/3', ''), reihen, () => false))
const schliesst = (davor: string[], band: string): boolean => vorgaengerReichtHeran(disc(band, ''), discReihen({ 1: davor.map((k) => disc(k, '')) }), () => true)
pruefe('Regel direkt: Vol. 1 und 3 vor Vol. 3 haben eine Lücke, Vol. 0 und 1 auch', !schliesst(['Vol. 1/4', 'Vol. 3/4'], 'Vol. 3/4') && !schliesst(['Vol. 0/4', 'Vol. 1/4'], 'Vol. 3/4'))
pruefe('Regel direkt: die letzte Bandangabe zählt („Teil 2 - Vol. 3/4“)', schliesst(['Teil 2 - Vol. 1/4', 'Teil 2 - Vol. 2/4'], 'Teil 2 - Vol. 3/4'))
pruefe('Regel direkt: eine Ausgabe ohne Bandnummer schließt an nichts an', !vorgaengerReichtHeran({ edition: 'Der Film' }, reihen, () => true))

try {
  schreibeKulisse()
  const { uebernehmeAnisearchErstausgabe, ergaenzeErstausgabeAusWikiUndHand } = await import('./bau/09-5-0-erstausgabe.ts')
  const titles = new Map(FAELLE.map((f, i) => [kennung(i), { id: kennung(i), jpYear: 2017, format: f.format ?? 'TV', episodes: 12, streams: [], keywords: [], genres: [] }]))
  const meldungen: string[] = []
  const echt = console.log
  console.log = (...t: unknown[]) => void meldungen.push(t.join(' '))
  try {
    uebernehmeAnisearchErstausgabe({ releases: [], titles: titles as never })
  } finally {
    console.log = echt
  }
  const zahlen = meldungen.join(' ').match(/\d+ (?=deutsche|vor|Simulcast|durch|ohne Tag)/g)?.map(Number)
  pruefe('die Baumeldung zählt: 32 übernommen, 0 vor Japan, 0 Simulcast, 9 aus der Disc-Liste, 20 ohne Tag', JSON.stringify(zahlen) === '[32,0,0,9,20]', meldungen)
  ergaenzeErstausgabeAusWikiUndHand({ titles: titles as never })
  FAELLE.forEach((f, i) => {
    const e = (titles.get(kennung(i)) as unknown as { deErstausgabe?: Erstausgabe }).deErstausgabe
    const publisher = 'publisher' in f ? f.publisher : 'KSM Anime'
    pruefe(f.name, e?.von === f.von && e?.synchro === true && e?.publisher === publisher && (e?.quelle === 'wikipedia') === Boolean(f.wikiGilt) && Boolean(e?.teil) === Boolean(f.teil), e)
  })
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nErstausgabe ohne Band 1: ${verletzt} Fälle rot` : '\nErstausgabe ohne Band 1: alle Fälle grün')
if (verletzt) process.exit(1)
