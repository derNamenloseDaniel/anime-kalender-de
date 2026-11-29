/**
 * Bauschritt `kennzeichneFreenetLautSchwester` mit echter Datei `data/freenet-sprache.json` (Wegwerf-Wurzel über AK_ROOT, F166 A, 29.11.2026):
 * Ein Film mit Befund „Deutsch“ trägt den eigenen Beleg und verliert „laut Schwester-Shop“, auch an einem Titel mit mehreren Folgen (dort ohne Beleg,
 * aber ohne Marker); ein Film ohne Befund oder mit Befund „offen“ behält die Ableitung. Fehlt die Datei, bleibt alles beim alten Zustand
 * (zweiter Lauf in einer Wurzel ohne `data/freenet-sprache.json`, Rückfall von `readJson`).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'freenet-sprache-bau-'))
mkdirSync(join(wurzel, 'data'))
const eintrag = (sprache: string, sprachen: string[]) => ({ sprache, am: '2026-11-29', sprachen })
writeFileSync(join(wurzel, 'data', 'freenet-sprache.json'), JSON.stringify({ items: { mo43752638: eintrag('de', ['Deutsch']), mo900002: eintrag('de', ['Deutsch']), mo900004: eintrag('offen', ['Japanisch']) } }))
process.env.AK_ROOT = wurzel
const { kennzeichneFreenetLautSchwester } = await import('./bau/11-8-schwester-shop.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const film = (id: number, url: string, episodes = 1): Title =>
  ({ id, episodes, watchLinks: [{ name: 'freenet meinVOD', url, kind: 'buy' }, { name: 'maxdome', url: 'https://x.example/m', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] }) as unknown as Title
const mitBefund = film(900001, 'https://freenet-video.meinvod.de/aura-koga-maryuins-last-war-mo43752638')
const mehrfolgig = film(900002, 'https://freenet-video.meinvod.de/ein-film-mo900002', 3)
const ohneBefund = film(900003, 'https://freenet-video.meinvod.de/anderer-film-mo900003')
const offen = film(900004, 'https://freenet-video.meinvod.de/nur-japanisch-mo900004')
const zeilen: string[] = []
const echt = console.log
console.log = (...a: unknown[]) => { zeilen.push(a.join(' ')) }
try {
  kennzeichneFreenetLautSchwester(new Map([[900001, mitBefund], [900002, mehrfolgig], [900003, ohneBefund], [900004, offen]]))
} finally {
  console.log = echt
}
pruefe('Bau-Log: Zahl der belegten Filme', zeilen.some((z) => z.includes('freenet-Filme: 1 mit Deutsch aus dem Katalog belegt')), zeilen)
pruefe('Bau-Log: mehrfolgige Titel mit Titel-ID und Kennung', zeilen.some((z) => z.includes('mehr als eine Folge') && z.includes('Anime 900002 (mo900002)')), zeilen)
pruefe('Bau-Log: Zahl der gekennzeichneten Wege (ohne Befund und „offen“)', zeilen.some((z) => z.includes('2 freenet-Wege')), zeilen)

pruefe('Befund Deutsch: dubRanges, keine Schwester-Shop-Ableitung', JSON.stringify(mitBefund.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]) && !mitBefund.watchLinks![0].dubAbgeleitet, mitBefund.watchLinks![0])
pruefe('Befund Deutsch an Titel mit 3 Folgen: kein dubRanges, aber auch kein Marker (Befund sperrt ihn)', !mehrfolgig.watchLinks![0].dubRanges && !mehrfolgig.watchLinks![0].dubAbgeleitet, mehrfolgig.watchLinks![0])
pruefe('Befund „offen“: alter Zustand „laut Schwester-Shop“, kein dub false', offen.watchLinks![0].dubAbgeleitet === 'schwester-shop' && !offen.watchLinks![0].dubRanges, offen.watchLinks![0])
pruefe('ohne Befund: alter Zustand „laut Schwester-Shop“', ohneBefund.watchLinks![0].dubAbgeleitet === 'schwester-shop' && !ohneBefund.watchLinks![0].dubRanges, ohneBefund.watchLinks![0])

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache-bau: ok')
