/**
 * Jeder Name, den die Seite anzeigt, wird gefunden (Seiten-Detektiv DD-36, 22.12.2026): Die Kachel deutscht ein („Part 1" → „Teil 1",
 * „Final Season" → „Finale Staffel"), die Suche las nur den gespeicherten Namen und meldete 0 Ergebnisse. Dazu Namen ohne ihre
 * Satzzeichen („Yugioh"). Feste Fixtures, kein Datenbestand. Aufruf: npx tsx pipeline/check-eigene-namen.ts
 */
import type { Title } from '../shared/types.ts'
import { EMPTY_FILTERS, filterEvents, filterTitles } from '../web/src/lib/filters.ts'
import { ladeSuchVarianten, trifftGenau, type Fundstelle } from '../web/src/lib/search.ts'
import { passtGenau } from '../web/src/lib/suchhinweis-zaehlen.ts'
import { eigeneNamen } from '../web/src/lib/eigene-namen.ts'

await ladeSuchVarianten()

const titel = (id: number, namen: Partial<Title>): Title =>
  ({ id, genres: [], keywords: [], streams: [], dubConfidence: 'high', format: 'TV', ...namen }) as unknown as Title

const lupin = titel(900001, { titleDe: 'Lupin III.: Part 1', titleRomaji: 'Lupin Sansei', titleNative: 'ルパン三世' })
const titan = titel(900002, { titleDe: 'Attack on Titan: Final Season', titleEn: 'Attack on Titan Final Season', genres: ['Action'] })
const orient = titel(900003, { titleEn: 'Orient Cour 2' })
const yugioh = titel(900004, { titleDe: 'Yu-Gi-Oh! Der Film' })
const log = titel(900005, { titleDe: 'Magi: The Labyrinth of Magic' })
const alle = [log, lupin, titan, orient, yugioh]

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

const HEUTE = '2026-12-22'
const f = (search: string) => ({ ...EMPTY_FILTERS, search })
const suche = (q: string, stellen?: Map<string, Fundstelle[]>): number[] =>
  filterTitles(alle, { releasesByTitle: new Map() } as never, f(q), HEUTE, new Set(), stellen).map((t) => t.id)

pruefe('Part 1 heißt auf der Kachel „Teil 1"', suche('Lupin III.: Teil 1'), [900001])
pruefe('Final Season heißt „Finale Staffel"', suche('Attack on Titan: Finale Staffel'), [900002])
pruefe('nur englischer Name: Cour 2 heißt „Teil 2"', suche('Orient Teil 2'), [900003])
pruefe('der gespeicherte Name trifft weiter', [suche('Lupin III. Part 1'), suche('Attack on Titan Final Season'), suche('Orient Cour 2')], [[900001], [900002], [900003]])
pruefe('Umschrift und Originalschrift treffen weiter', [suche('Lupin Sansei'), suche('ルパン三世')], [[900001], [900001]])
pruefe('andere Satzzeichen: „Attack on Titan - Finale Staffel!"', suche('Attack on Titan - Finale Staffel!'), [900002])
pruefe('ohne Satzzeichen, Wörter vertauscht: „Film Yugioh"', suche('Film Yugioh'), [900004])
/* Je ein Fall für die zwei Stellen, an denen die Namen in die Suche gehen: Tippfehler liest nur `namen`, Name plus Genre nur `suchfelder`. */
pruefe('Tippfehler im angezeigten Namen: „Orint Teil 2"', suche('Orint Teil 2'), [900003])
pruefe('angezeigter Name plus Genre: „Finale Staffel Action"', suche('Finale Staffel Action'), [900002])

const stellen = new Map<string, Fundstelle[]>()
suche('Finale Staffel', stellen)
pruefe('die Fundstelle steht im angezeigten Namen', stellen.get('900002')?.map((s) => [s.art, s.feld]), [['titel', 'Attack on Titan: Finale Staffel'], ['titel', 'Attack on Titan: Finale Staffel']])

pruefe('Satzzeichen im Wort fallen weg', trifftGenau(['yugioh'], ['Yu-Gi-Oh! Der Film']), true)
pruefe('Leerzeichen trennt weiter: „ohder" ist kein Wort', trifftGenau(['ohder'], ['Yu-Gi-Oh! Der Film']), false)
pruefe('fremdes Wort trifft nicht', trifftGenau(['yugioh', 'serie'], ['Yu-Gi-Oh! Der Film']), false)
pruefe('zweiter Aufruf (Merker) bleibt gleich', trifftGenau(['yugioh'], ['Yu-Gi-Oh! Der Film']), true)

pruefe('angezeigter Name zuerst, Rohname dahinter, nichts doppelt', eigeneNamen(titan), ['Attack on Titan: Finale Staffel', 'Attack on Titan: Final Season', 'Attack on Titan Final Season'])
pruefe('gleicher Name nur einmal', eigeneNamen(log), ['Magi: The Labyrinth of Magic'])
pruefe('Suchhinweis: angezeigter Name zählt als exakt', [passtGenau(titan, 'attack on titan: finale staffel', []), passtGenau(titan, 'Attack on Titan', [])], [true, false])
pruefe('Suchhinweis: Synonym zählt als exakt', passtGenau(titan, 'AoT', ['AoT']), true)

/* Kalender: Der Termin heißt anders als der Titel, gesucht wird der Name auf der Titelseite. */
const termine = {
  releases: [{ slug: 'lupin-box', titleId: 900001, name: 'Lupin the Third Box', platform: 'disc', releaseType: 'disc', year: 2026, schedule: { firstEpisodeDate: '2026-12-30' } }],
  titleById: new Map([[900001, lupin]]),
  events: [{ releaseSlug: 'lupin-box', titleId: 900001, platform: 'disc', date: '2026-12-30' }],
} as never
pruefe('Kalender findet den Termin über den angezeigten Namen', filterEvents(termine, f('Lupin III.: Teil 1'), HEUTE, new Set()).length, 1)

console.log(`${fehler ? '✖' : '✓'} Suche nach dem angezeigten Namen: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
