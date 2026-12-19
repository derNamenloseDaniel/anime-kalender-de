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
writeFileSync(join(wurzel, 'data', 'freenet-sprache.json'), JSON.stringify({ items: { mo43752638: eintrag('de', ['Deutsch']), mo900002: eintrag('de', ['Deutsch']), mo900004: eintrag('offen', ['Japanisch']), mo900005: eintrag('de', ['Deutsch']) } }))
process.env.AK_ROOT = wurzel
delete process.env.BAU_VERGLEICH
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
const mehrfolgig2 = film(900005, 'https://freenet-video.meinvod.de/noch-ein-film-mo900005', 2)
const zeilen: string[] = []
const echt = console.log
console.log = (...a: unknown[]) => { zeilen.push(a.join(' ')) }
try {
  kennzeichneFreenetLautSchwester(new Map([[900001, mitBefund], [900002, mehrfolgig], [900003, ohneBefund], [900004, offen], [900005, mehrfolgig2]]))
} finally {
  console.log = echt
}
pruefe('Bau-Log: Zahl der belegten Filme', zeilen.some((z) => z.includes('freenet-Filme: 1 mit Deutsch aus dem Katalog belegt')), zeilen)
pruefe('Bau-Log: mehrfolgige Titel mit Titel-ID und Kennung', zeilen.some((z) => z.includes('mehr als eine Folge') && z.includes('Anime 900002 (mo900002)')), zeilen)
pruefe('Bau-Log: zwei mehrfolgige Titel, getrennt durch Komma und Leerzeichen', zeilen.some((z) => z.includes('Anime 900002 (mo900002), Anime 900005 (mo900005)')), zeilen)
pruefe('Bau-Log: Zahl der gekennzeichneten Wege (ohne Befund und „offen“)', zeilen.some((z) => z.includes('2 freenet-Wege')), zeilen)

pruefe('Befund Deutsch: dubRanges, keine Schwester-Shop-Ableitung', JSON.stringify(mitBefund.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]) && !mitBefund.watchLinks![0].dubAbgeleitet, mitBefund.watchLinks![0])
pruefe('Befund Deutsch an Titel mit 3 Folgen: kein dubRanges, aber auch kein Marker (Befund sperrt ihn)', !mehrfolgig.watchLinks![0].dubRanges && !mehrfolgig.watchLinks![0].dubAbgeleitet, mehrfolgig.watchLinks![0])
pruefe('Befund „offen“: alter Zustand „laut Schwester-Shop“, kein dub false', offen.watchLinks![0].dubAbgeleitet === 'schwester-shop' && !offen.watchLinks![0].dubRanges, offen.watchLinks![0])
pruefe('ohne Befund: alter Zustand „laut Schwester-Shop“', ohneBefund.watchLinks![0].dubAbgeleitet === 'schwester-shop' && !ohneBefund.watchLinks![0].dubRanges, ohneBefund.watchLinks![0])

/* Widerspruch im Ergebnis bricht den Bau ab: ein Marker „laut Schwester-Shop“ an einem Weg, der nicht freenet ist (zwei Titel), Exit 1 mit Meldung je Titel und Schlusszeile. */
{
  const fremd = (id: number): Title =>
    ({ id, episodes: 1, watchLinks: [{ name: 'maxdome', url: 'https://x.example/m', kind: 'buy', dubAbgeleitet: 'schwester-shop' }] }) as unknown as Title
  const fehlerZeilen: string[] = []
  const echtFehler = console.error
  const echtExit = process.exit
  let exitCode: number | undefined
  console.error = (...a: unknown[]) => { fehlerZeilen.push(a.join(' ')) }
  process.exit = ((c?: number) => { exitCode = c; throw new Error('exit') }) as never
  try {
    kennzeichneFreenetLautSchwester(new Map([[900011, fremd(900011)], [900012, fremd(900012)]]))
  } catch { /* der Bau bricht ab: process.exit wirft hier */ } finally {
    console.error = echtFehler
    process.exit = echtExit
  }
  pruefe('Widerspruch: Bau bricht mit Exit 1 ab', exitCode === 1, exitCode)
  pruefe('Widerspruch: eine Meldung je betroffenem Titel', fehlerZeilen.some((z) => z.includes('Anime 900011: „maxdome" trägt')) && fehlerZeilen.some((z) => z.includes('Anime 900012: „maxdome" trägt')), fehlerZeilen)
  pruefe('Widerspruch: Schlusszeile mit Anzahl', fehlerZeilen.some((z) => z.includes('2 freenet-Wege mit unzulässiger Schwester-Shop-Kennzeichnung — nichts geschrieben.')), fehlerZeilen)
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache-bau: ok')
