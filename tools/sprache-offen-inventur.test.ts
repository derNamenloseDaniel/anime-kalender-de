/** Tests für tools/sprache-offen-inventur.ts: Zuordnung offener Zeilen zu den Ursachen A/B/C/S (Black Clover Staffel 2 als Fall). */
import type { Title } from '../shared/types.ts'
import { messeOffene } from './sprache-offen-inventur.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NETFLIX = 'https://www.netflix.com/title/80238012'
const PLUTO = 'http://pluto.tv/on-demand/series/black-clover/season/1/episode/x-2017-1-1'
const AMAZON = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.b36dfcee-e024-4127-9eae-bc9ace201a9f'
const basis = { format: 'TV', franchiseId: 1, genres: [], keywords: [] }
const staffel1 = {
  ...basis,
  id: 1,
  titleDe: 'Black Clover',
  streams: [{ platform: 'netflix', url: NETFLIX, dub: true, zugang: 'abo', dubBeleg: 'hand@2026-08-31', dubRanges: [{ from: 1, to: 155, dub: true }] }],
  watchLinks: [],
} as unknown as Title
const staffel2 = {
  ...basis,
  id: 2,
  titleDe: 'Black Clover: Staffel 2',
  streams: [{ platform: 'plutotv', url: 'https://pluto.tv/gsa/shows/other/', zugang: 'kostenlos' }],
  watchLinks: [
    { name: 'Netflix', url: NETFLIX, kind: 'stream', zugang: 'abo' },
    { name: 'Pluto TV', url: PLUTO, kind: 'stream', zugang: 'kostenlos' },
    { name: 'Amazon Video', url: AMAZON, kind: 'stream', zugang: 'kauf' },
    { name: 'Amazon Prime (Aniverse)', url: 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA', kind: 'stream', zugang: 'abo' },
  ],
} as unknown as Title

const { zeilen, alle } = messeOffene([staffel1, staffel2], [])
const von = (anbieter: string) => zeilen.find((z) => z.anbieter === anbieter)
pruefe('Staffel 1 trägt keine offene Zeile (Netflix belegt)', !zeilen.some((z) => z.titel === 1), zeilen)
pruefe('Netflix an Staffel 2: A, Grund adresse', von('Netflix')?.ursache === 'A' && von('Netflix')?.grund === 'adresse', von('Netflix'))
pruefe('Pluto TV an Staffel 2: A, Grund staffel', von('Pluto TV')?.ursache === 'A' && von('Pluto TV')?.grund === 'staffel', von('Pluto TV'))
pruefe('Amazon Video ohne Hinweis: C', von('Amazon Video')?.ursache === 'C' && von('Amazon Video')?.grund === undefined, von('Amazon Video'))
pruefe('Prime-Kanal: B', von('Amazon Prime (Aniverse)')?.ursache === 'B', von('Amazon Prime (Aniverse)'))
pruefe('eigener Verweis ohne Beleg: S', zeilen.some((z) => z.titel === 2 && z.ursache === 'S' && z.anbieter === 'plutotv'), zeilen)
pruefe('Zeilen gezählt: 1 belegt + 5 an Staffel 2', alle === 6, alle)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
