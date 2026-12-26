/**
 * „Weitere Ausgaben von …“ auf den Titelseiten (N59, 25.12.2026): Die Zeilen verlinkten `/r/<slug>/`, Seiten, die es seit dem 05.10.2026
 * nicht mehr gibt (249 Links, alle 404). Alle Ausgaben stehen auf derselben Titelseite; verlinkt wird darum nur eine belegte
 * Adresse beim Anbieter oder Shop (dieselbe Regel wie die Pille, `shared/pillen-ziel.ts`), sonst steht der Name als Text.
 * Feste Daten, kein echter Titel. Läuft in `check:logic`.
 */
import type { PlatformId, Release, Title } from '../shared/types.ts'
import { body } from './lib/termin-seite.ts'
import type { Umfeld } from './lib/titel-umfeld.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) fehler++
}

function release(slug: string, name: string, platform: PlatformId, rest: Partial<Release> = {}): Release {
  const schedule = { firstEpisodeDate: '2026-11-20', lastEpisodeDate: '2026-11-20', episodeCount: 1 }
  return { slug, titleId: 900001, name, platform, releaseType: 'disc', schedule, sources: ['https://example.org/meldung'], ...rest } as unknown as Release
}

const titel = { id: 900001, slug: 'probe', titleDe: 'Probe Titel', titleRomaji: 'Probe Titel', genres: [], streams: [] } as unknown as Title
const umfeld = { aehnlichHtml: '', krumenHtml: '', krumenJsonLd: '' } as unknown as Umfeld

const geschwister = [
  release('probe-netflix', 'Ausgabe Anbieter', 'netflix', { releaseType: 'weekly', platformUrl: 'https://www.netflix.com/title/900001' }),
  release('probe-vol1', 'Ausgabe Shop', 'disc', { buyUrl: 'https://shop.example/vol1?a=1&b=2', platformUrl: 'https://anbieter.example/seite' }),
  release('probe-vol2', 'Ausgabe ohne Adresse', 'disc', { edition: 'Sammelbox' }),
  release('probe-suche', 'Ausgabe nur Suche', 'disc', { buyUrl: 'https://shop.example/suche?q=probe' }),
  release('probe-tv', 'Ausgabe im TV', 'tv'),
]
const html = body(release('probe-joyn', 'Probe Titel', 'joyn'), titel, undefined, '2026-11-13', geschwister, 7, '7', umfeld)
const liste = html.slice(html.indexOf('Weitere Ausgaben von Probe Titel'))
const zeilen = [...liste.slice(0, liste.indexOf('</ul>')).matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!)
const links = (z: string | undefined) => [...(z ?? '').matchAll(/<a href="([^"]*)"/g)].map((m) => m[1])

pruefe('fünf Ausgaben stehen in der Liste', zeilen.length === 5, zeilen)
pruefe('nirgends eine /r/-Adresse', !html.includes('anime-kalender.de/r/'), html.match(/href="[^"]*\/r\/[^"]*"/g))
pruefe('Anbieterseite ist verlinkt', links(zeilen[0]).join() === 'https://www.netflix.com/title/900001', zeilen[0])
pruefe('die Kaufadresse geht vor, Adresse maskiert', links(zeilen[1]).join() === 'https://shop.example/vol1?a=1&amp;b=2', zeilen[1])
pruefe('fremde Links tragen rel=nofollow', [zeilen[0], zeilen[1]].every((z) => z?.includes('rel="nofollow"')), zeilen)
pruefe('ohne Adresse: Text ohne Link', links(zeilen[2]).length === 0 && !!zeilen[2]?.startsWith('Ausgabe ohne Adresse — '), zeilen[2])
pruefe('eine Suchadresse wird nie verlinkt', links(zeilen[3]).length === 0, zeilen[3])
pruefe('bei TV führt die Zeile nicht auf die Meldung als „Ausgabe“', links(zeilen[4]).length === 0, zeilen[4])
pruefe('Ort und Tag stehen in jeder Zeile', zeilen.every((z) => z.includes(' bei ') && z.includes('20.11.2026')), zeilen)

pruefe('die Ausgabe nennt ihre Edition, ohne Edition kein Anhängsel', !!zeilen[2]?.endsWith('20.11.2026 · Sammelbox') && !!zeilen[0]?.endsWith('20.11.2026'), zeilen)
pruefe('zwischen den Zeilen steht kein Zeichen', !/<\/li>\s*,/.test(liste))

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : 'Weitere Ausgaben: nur belegte Adressen.')
process.exit(fehler ? 1 : 0)
