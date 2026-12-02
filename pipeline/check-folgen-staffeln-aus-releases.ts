/**
 * Verdrahtung (02.12.2026, The Mighty Nein): `schreibeFolgenDateien` schreibt für einen Titel ohne aniSearch-Folgenliste (Cartoon) eine Detaildatei mit
 * `s` aus seinen belegten Terminen, trägt ihn in `folgen/index.json` ein und lässt `zaehlung.json` unberührt. Kulisse über `AK_ROOT`, echter Aufrufer.
 *
 * Aufruf: npx tsx pipeline/check-folgen-staffeln-aus-releases.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'folgen-staffeln-'))
process.env.AK_ROOT = wurzel
try {
  mkdirSync(join(wurzel, 'data/cache'), { recursive: true })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  writeFileSync(join(wurzel, 'data/anisearch.json'), '{}')
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), '{}')
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n') // liest `grundlagen.ts` beim Import
  mkdirSync(join(wurzel, 'data/curated'), { recursive: true })
  const { schreibeFolgenDateien } = await import('./bau/folgen-dateien.ts')
  const cartoon = (id: number, staffeln: number) =>
    ({ id, episodes: 16, format: 'TV', jpYear: 2025, staffeln: [{ nr: 1, folgen: staffeln }], streams: [{ platform: 'primevideo', url: 'https://example.invalid/', dub: true, dubRanges: [{ from: 1, to: staffeln, dub: true }] }] }) as never
  const termin = (titleId: number, ab: number) => ({ slug: `t${titleId}`, titleId, schedule: { firstEpisodeDate: '2027-03-24', firstEpisodeNumber: ab, episodeCount: 8 } }) as never
  schreibeFolgenDateien([cartoon(-900_001, 8), cartoon(-900_002, 8)], [termin(-900_001, 9)])
  const lies = (datei: string): unknown => JSON.parse(readFileSync(join(wurzel, 'public/data/folgen', datei), 'utf8'))
  const datei = lies('-900001.json') as { s?: unknown; de?: unknown; f?: unknown }
  pruefe('Cartoon mit Staffel-2-Termin: Datei mit Staffel 1 (1–8) und 2 (9–16)', JSON.stringify(datei.s) === '[[1,1,8],[2,9,16]]', datei.s)
  pruefe('deutsche Folgen aus dem belegten Bereich (1–8), keine Folgenliste', JSON.stringify(datei.de) === '[[1,8]]' && JSON.stringify(datei.f) === '[]', datei)
  pruefe('im Verzeichnis, aber nicht in der Zählung (der Kopf zählt wie bisher)', JSON.stringify(lies('index.json')) === '[-900001]' && !('-900001' in (lies('zaehlung.json') as object)), lies('index.json'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK — 3 Fälle')
