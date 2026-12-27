/**
 * Zusicherungen zu `lib/titel-link.ts`: Berichte und Listen verlinken die eigene Kennung, nie die AniList-Kennung (25.12.2026:
 * Listen und Daten-Detektiv führten ins Leere oder auf fremde Anime). Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'titel-link-'))
process.env.AK_ROOT = wurzel
const schreibe = (pfad: string, daten: unknown): void => writeFileSync(join(wurzel, pfad), JSON.stringify(daten))
mkdirSync(join(wurzel, 'data'))
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { akKarte, animeSlugs, leseAkKarte, mitTitelseite, panelAdresse, seitenOrt, titelVerweis } = await import('./lib/titel-link.ts')
const ohneDateien = [leseAkKarte().size, animeSlugs().size]
/* [ak, AniList, aniSearch, zuAk?]: AniList 223 liegt auf 193, AniList 490 ist in 193 aufgegangen. */
schreibe('data/kennungen.json', { titel: [[193, 223, 1], [254, 1100, 2], [390, 490, 3, 193]] })
schreibe('public/data/titles.json', [{ id: 223, slug: 'dragon-ball-223' }, { id: 7 }])

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name}\n  ist  ${JSON.stringify(ist)}\n  soll ${JSON.stringify(soll)}`)
}

const karte = akKarte()
const slugs = animeSlugs()
const S = 'https://anime-kalender.de'
gleich('akKarte: AniList → eigene Kennung, Zusammengeführtes geht auf den Nachfolger', [...karte], [[223, 193], [1100, 254], [490, 193]])
gleich('ohne Dateien: keine Karte, keine Slugs, kein Abbruch', ohneDateien, [0, 0])
gleich('akKarte liest einmal', akKarte() === karte, true)
gleich('panelAdresse: 0 ist kein Cartoon', panelAdresse(0, karte), undefined)
gleich('titelVerweis: ohne Seite und ohne Angabe die Datenbank', titelVerweis('Hare+Guu', 1100, karte), `[Hare+Guu](${S}/#/datenbank?t=254)`)
gleich('animeSlugs: nur Titel mit Slug', [...slugs], [['dragon-ball-223', 223]])
gleich('mitTitelseite: der Hauptbestand, einmal gelesen', [[...mitTitelseite()], mitTitelseite() === mitTitelseite()], [[223], true])
gleich('panelAdresse: Titel des Hauptbestands, seine Seite', panelAdresse(223, karte), `${S}/t/193/`)
gleich('panelAdresse: ohne Seite das Panel in der Datenbank', panelAdresse(1100, karte), `${S}/#/datenbank?t=254`)
gleich('panelAdresse: ohne Seite das Panel in der Wochenansicht', panelAdresse(1100, karte, 'woche'), `${S}/#/woche?t=254`)
gleich('panelAdresse: ohne Zeile kein Link', panelAdresse(193, karte), undefined)
gleich('panelAdresse: Cartoon behält seine Kennung', panelAdresse(-12, karte), `${S}/#/datenbank?t=-12`)
gleich('titelVerweis: Markdown mit Adresse', titelVerweis('Dragon Ball', 223, karte, 'woche'), `[Dragon Ball](${S}/t/193/)`)
gleich('titelVerweis: ohne Seite die genannte Ansicht', titelVerweis('Hare+Guu', 1100, karte, 'woche'), `[Hare+Guu](${S}/#/woche?t=254)`)
gleich('titelVerweis: ohne Kennung nur der Name', titelVerweis('Unbekannt', 5, karte), 'Unbekannt')
gleich('seitenOrt: Anime-Slug wird Titelseite der eigenen Kennung', seitenOrt('/t/dragon-ball-223/', slugs, karte), `${S}/t/193/`)
gleich('seitenOrt: Cartoon-Slug bleibt, auch wenn die Zahl am Ende eine AniList-Kennung wäre', seitenOrt('/t/showtime-223/', slugs, karte), `${S}/t/showtime-223/`)
gleich('seitenOrt: nackte AniList-Kennung (ohne Titelseite) öffnet das Panel', seitenOrt('/t/1100/', slugs, karte), `${S}/#/datenbank?t=254`)
gleich('seitenOrt: nackte Zahl ohne Kennung bleibt', seitenOrt('/t/5/', slugs, karte), `${S}/t/5/`)
gleich('seitenOrt: Slug im Bestand ohne Kennung bleibt', seitenOrt('/t/x/', new Map([['x', 5]]), karte), `${S}/t/x/`)
gleich('seitenOrt: Terminseite und fremde Adresse', [seitenOrt('/r/black-torch/', slugs, karte), seitenOrt('https://x.example/t/1/', slugs, karte)], [`${S}/r/black-torch/`, 'https://x.example/t/1/'])

const { markdown } = await import('../tools/daten-detektiv/bericht.ts')
const regel = { id: 'DD-1', name: 'n', folge: 'f', geprueft: 1, treffer: [{ schluessel: 'a', text: 'Fund', ort: '/t/dragon-ball-223/' }, { schluessel: 'b', text: 'Ohne Ort' }] }
const zeilen = markdown([regel] as never, '2026-12-25', '2026-12-25').split('\n')
gleich('Daten-Detektiv: der Bericht verlinkt die eigene Kennung', zeilen.filter((z) => z.startsWith('- ')), [`- Fund [↗](${S}/t/193/)`, '- Ohne Ort'])

rmSync(wurzel, { recursive: true, force: true })
if (fehler > 0) process.exit(1)
