/**
 * Verdrahtung (02.12.2026, The Mighty Nein): Für einen Titel ohne aniSearch-Folgenliste (Cartoon) entsteht eine Detaildatei mit `s` aus seinen
 * belegten Terminen, im Verzeichnis `folgen/index.json`, ohne Zeile in `zaehlung.json`. Geprüft über den echten Aufrufer im Bau
 * (`schreibeZusatzdateien`, Cartoon nur in `cartoons.json`) und direkt über `schreibeFolgenDateien`. Kulisse über `AK_ROOT`.
 *
 * Aufruf: npx tsx pipeline/check-folgen-staffeln-aus-releases.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Cartoon mit erster Staffel `folgen`; `bereiche`: deutsch belegt 1–`folgen` (sonst `dub: true` ohne Bereiche, deutsch auf Serienebene). */
const cartoon = (id: number, folgen: number, bereiche = true): Title =>
  ({ id, episodes: 16, format: 'TV', jpYear: 2025, staffeln: [{ nr: 1, folgen }], streams: [{ platform: 'primevideo', url: 'https://example.invalid/', dub: true, ...(bereiche ? { dubRanges: [{ from: 1, to: folgen, dub: true }] } : {}) }] }) as never
/** Komplettveröffentlichung (`batch`): `hoechsteFolgeJeAnbieter` zählt sie nicht, der Deutsch-Bereich hängt dann allein an `hoechste`. */
const termin = (titleId: number, ab: number): Release => ({ slug: `t${titleId}`, titleId, releaseType: 'batch', platform: 'primevideo', schedule: { firstEpisodeDate: '2027-03-24', firstEpisodeNumber: ab, episodeCount: 8 } }) as never
/** Anime mit eigener aniSearch-Folgenliste (10 Folgen) und demselben Staffel-2-Termin: seine Datei bleibt die aus der Liste. */
const ANIME = 900_003
const anime = { id: ANIME, jpYear: 2020, jpEnd: '2020-12-31', staffeln: [{ nr: 1, folgen: 8 }], streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] } as unknown as Title

const wurzel = mkdtempSync(join(tmpdir(), 'folgen-staffeln-'))
process.env.AK_ROOT = wurzel
try {
  mkdirSync(join(wurzel, 'data/cache'), { recursive: true })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data/curated'), { recursive: true })
  const liste = Array.from({ length: 10 }, (_, i) => ({ nr: i + 1, de: `Folge ${i + 1}`, datum: '2020-01-01' }))
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify({ [ANIME]: { anisearchId: 777 } }))
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify({ 777: { folgen: liste } }))
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n') // liest `grundlagen.ts` beim Import
  const { schreibeFolgenDateien } = await import('./bau/folgen-dateien.ts')
  const { schreibeZusatzdateien } = await import('./bau/13-4-zusatzdateien.ts')
  /** Fehlende Datei: `{}` (der Fall wird rot, der Lauf geht weiter). */
  const lies = (datei: string): unknown => {
    const pfad = join(wurzel, 'public/data/folgen', datei)
    return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : {}
  }
  type Datei = { s?: unknown; de?: unknown; f?: unknown[] }

  console.log('Echter Aufrufer: schreibeZusatzdateien, Cartoon nur in cartoons.json')
  writeFileSync(join(wurzel, 'public/data/cartoons.json'), JSON.stringify([cartoon(-900_006, 8), cartoon(-900_004, 8), cartoon(-900_007, 8)]))
  schreibeZusatzdateien({ titles: new Map([[ANIME, anime]]), anisearch: {}, slim: [], verschoben: [], releases: [termin(-900_004, 9), termin(ANIME, 9)], synopses: {}, jpStartAnzeige: new Map() })
  const ausBau = lies('index.json') as number[]
  pruefe('Bau: Cartoon mit Staffel-2-Termin bekommt seine Datei, Cartoons ohne Termin nicht', JSON.stringify(ausBau) === `[-900004,${ANIME}]`, ausBau)
  pruefe('Bau: Staffel 1 (1–8) und 2 (9–16) des Cartoons', JSON.stringify((lies('-900004.json') as Datei).s) === '[[1,1,8],[2,9,16]]', lies('-900004.json'))

  console.log('Direkt: schreibeFolgenDateien')
  schreibeFolgenDateien([cartoon(-900_001, 8), cartoon(-900_002, 8), cartoon(-900_005, 5, false), anime], [termin(-900_001, 9), termin(-900_005, 6), termin(ANIME, 9)])
  const datei = lies('-900001.json') as Datei
  pruefe('Cartoon mit Staffel-2-Termin: Datei mit Staffel 1 (1–8) und 2 (9–16)', JSON.stringify(datei.s) === '[[1,1,8],[2,9,16]]', datei.s)
  pruefe('deutsche Folgen aus dem belegten Bereich (1–8), keine Folgenliste', JSON.stringify(datei.de) === '[[1,8]]' && JSON.stringify(datei.f) === '[]', datei)
  /* A3 (Prüfer 5710): `dub: true` ohne Bereiche deckt nur Erschienenes, nie die abgeleitete Staffel 2 (Termin erst 2027). */
  const ohneBereiche = lies('-900005.json') as Datei
  pruefe('ohne dubRanges: deutsch nur Staffel 1 (1–5), Staffel 2 (6–13) nicht', JSON.stringify(ohneBereiche.de) === '[[1,5]]' && JSON.stringify(ohneBereiche.s) === '[[1,1,5],[2,6,13]]', ohneBereiche)
  const zaehlung = lies('zaehlung.json') as Record<string, unknown>
  pruefe('Cartoons im Verzeichnis, aber nicht in der Zählung (der Kopf zählt wie bisher)', JSON.stringify(lies('index.json')) === `[-900005,-900001,${ANIME}]` && !('-900001' in zaehlung) && !('-900005' in zaehlung), [lies('index.json'), zaehlung])
  const liste10 = lies(`${ANIME}.json`) as Datei
  pruefe('Titel mit eigener Folgenliste bleibt unverändert (10 Folgen, Zählung, kein abgeleitetes s)', liste10.f?.length === 10 && liste10.s === undefined && String(ANIME) in zaehlung, liste10)

  /* A2 (Prüfer 5710): Bestandsleser des Ordners (`check-logic-bestand` u. a.) zählen negative Kennungen mit, sonst „N Dateien, N+1 im Verzeichnis“. */
  const { istFolgenDatei } = await import('./lib/folgen-dateiname.ts')
  const imOrdner = readdirSync(join(wurzel, 'public/data/folgen')).filter(istFolgenDatei).map((f) => Number(f.slice(0, -5))).sort((a, b) => a - b)
  pruefe('Ordner: jede Folgendatei (auch negative Kennung) steht im Verzeichnis und umgekehrt', JSON.stringify(imOrdner) === JSON.stringify(lies('index.json')), imOrdner)
  const namen = ['-219080.json', '219080.json', 'index.json', 'zaehlung.json', '-.json', '1-2.json', '-219080.json.tmp']
  pruefe('Dateiname: negative und positive Kennung ja, Verzeichnis, Zählung und Fremdes nein', JSON.stringify(namen.map(istFolgenDatei)) === '[true,true,false,false,false,false,false]', namen.map(istFolgenDatei))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK — 9 Fälle')
