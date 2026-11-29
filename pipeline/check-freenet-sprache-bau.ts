/**
 * Bauschritt `kennzeichneFreenetLautSchwester` mit echter Datei `data/freenet-sprache.json` (Wegwerf-Wurzel über AK_ROOT, F166 A, 29.11.2026):
 * Ein Film mit Befund „Deutsch“ trägt den eigenen Beleg und verliert „laut Schwester-Shop“; ein Film ohne Befund behält die Ableitung.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'freenet-sprache-bau-'))
mkdirSync(join(wurzel, 'data'))
writeFileSync(join(wurzel, 'data', 'freenet-sprache.json'), JSON.stringify({ items: { mo43752638: { sprache: 'de', am: '2026-11-29', sprachen: ['Deutsch'] }, mo900002: { sprache: 'ohne-deutsch', am: '2026-11-29', sprachen: ['Japanisch'] } } }))
process.env.AK_ROOT = wurzel
const { kennzeichneFreenetLautSchwester } = await import('./bau/11-8-schwester-shop.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const film = (id: number, url: string): Title =>
  ({ id, episodes: 1, watchLinks: [{ name: 'freenet meinVOD', url, kind: 'buy' }, { name: 'maxdome', url: 'https://x.example/m', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] }) as unknown as Title
const mitBefund = film(900001, 'https://freenet-video.meinvod.de/aura-koga-maryuins-last-war-mo43752638')
const verneint = film(900002, 'https://freenet-video.meinvod.de/ein-film-mo900002')
const ohneBefund = film(900003, 'https://freenet-video.meinvod.de/anderer-film-mo900003')
kennzeichneFreenetLautSchwester(new Map([[900001, mitBefund], [900002, verneint], [900003, ohneBefund]]))

pruefe('Befund Deutsch: dubRanges, keine Schwester-Shop-Ableitung', JSON.stringify(mitBefund.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]) && !mitBefund.watchLinks![0].dubAbgeleitet, mitBefund.watchLinks![0])
pruefe('Befund ohne Deutsch: dub false und keine Ableitung trotz Deutsch beim Schwester-Shop', verneint.watchLinks![0].dubRanges?.[0].dub === false && !verneint.watchLinks![0].dubAbgeleitet, verneint.watchLinks![0])
pruefe('ohne Befund: alter Zustand „laut Schwester-Shop“', ohneBefund.watchLinks![0].dubAbgeleitet === 'schwester-shop' && !ohneBefund.watchLinks![0].dubRanges, ohneBefund.watchLinks![0])

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache-bau: ok')
