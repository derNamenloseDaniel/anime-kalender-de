/**
 * Restliste der Disc-Kauflinks ohne ASIN (`asinOffen`, `pipeline/disc-asin-offen.ts`): Disc-Termine ohne Kauflink mit der EAN
 * ihrer Ausgabe und Titel, deren deutsche Ausgabe eine EAN, aber keine ASIN hat. `public/data` trägt die Kennung `ak`, die
 * Ausgaben sind nach AniList (`al`) geordnet: ohne Umrechnung fände die Liste keine EAN. Kulisse, kein Bestand.
 */
import { asinOffen } from './disc-asin-offen.ts'
import type { DiscIndex } from './lib/disc-ean.ts'
import type { Release, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const TAG = '2026-12-18'
const de = ['Deutsch (DTS-HD 2.0)']
const index: DiscIndex = {
  ausgaben: {
    '501': [{ datum: TAG, url: 'https://www.anisearch.de/article/11,x', format: 'Blu-ray', kurz: 'Box 1' }],
    '502': [{ datum: TAG, url: 'https://www.anisearch.de/article/12,x', format: 'Blu-ray', kurz: 'Box 1' }],
  },
  artikel: { '11': { ean: '4020628000011', publisher: 'A', umfang: 'Box', audio: de }, '12': { ean: '4020628000012', publisher: 'A', umfang: 'Box', audio: de } },
  asin: { '4020628000012': 'B0OFFEN012' },
}
const disc = (slug: string, titleId: number, extra: object = {}) =>
  ({ slug, titleId, name: `Name ${slug}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: TAG }, sources: [], ...extra }) as unknown as Release
const releases = [
  disc('ohne-link', 1),
  disc('ohne-link-ohne-ean', 3),
  disc('mit-link', 2, { buyUrl: 'https://www.amazon.de/dp/B0OFFEN012' }),
  { ...disc('stream', 1), releaseType: 'weekly', platform: 'netflix' } as Release,
]
const titel = (id: number, al: number, extra: object = {}) =>
  ({ id, al, slug: `t${id}`, titleDe: `Titel ${id}`, streams: [], watchLinks: [{ name: 'aniSearch', url: 'https://www.anisearch.de/anime/1', kind: 'buy' }], ...extra }) as unknown as Title
const titles = [titel(1, 501), titel(2, 502), titel(3, 503), titel(4, 501, { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }] })]

const o = asinOffen(releases, titles, index, '2026-12-17')
pruefe('Termine ohne Kauflink, mit EAN der Ausgabe über `al` (501)', JSON.stringify(o.termine) === JSON.stringify([
  { slug: 'ohne-link', titel: 'Name ohne-link', datum: TAG, ean: '4020628000011' },
  { slug: 'ohne-link-ohne-ean', titel: 'Name ohne-link-ohne-ean', datum: TAG },
]), o.termine)
pruefe('Titel mit EAN ohne ASIN (nur aniSearch-Weg); mit ASIN, ohne Ausgabe oder mit Stream nicht', JSON.stringify(o.titel) === JSON.stringify([{ al: 501, titel: 'Titel 1', ean: '4020628000011' }]), o.titel)
pruefe('Stand wie übergeben', o.stand === '2026-12-17')
pruefe('Bestand bleibt unverändert (Wege nur an Kopien)', titles[1]!.watchLinks!.length === 1, titles[1]!.watchLinks)

console.log(`\nDisc-ASIN-Restliste: ${verletzt ? `${verletzt} verletzt` : 'alle Prüfungen bestanden'}`)
if (verletzt) process.exit(1)
